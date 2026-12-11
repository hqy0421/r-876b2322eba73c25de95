import assert from 'node:assert/strict';
import test from 'node:test';
import { box } from '../drawing/geometry.js';
import { TileCache } from '../raster/cache.js';
import { composite } from '../raster/compositor.js';
import { coveringTiles, fallbackTileKey, LEVELS, rasterLevel } from '../raster/grid.js';
import { RasterQueue } from '../raster/queue.js';
import { compareSamples, frameSample } from '../observe/trial.js';

test('tile boundaries are exclusive at the viewport bottom and right', () => {
  const paper = box(0, 0, 512, 512);
  const task = coveringTiles(box(-40, -10, 296, 266), paper, 0.5, 4);
  assert.deepEqual(task.map(item => item.key), ['4/0.5/0/0']);
  assert.equal(task[0].bytes, 128 * 128 * 4);
  assert.equal(rasterLevel(0.45, 2), 1);
});

test('cache evicts the least recently used surfaces and frees them once', () => {
  const released = [];
  const cache = new TileCache(12);
  const task = key => ({ key, bytes: 6 });
  for (const key of ['a', 'b']) {
    cache.retain(task(key), { release: () => released.push(key) });
  }
  assert.equal(cache.lookup('a').key, 'a');
  cache.retain(task('c'), { release: () => released.push('c') });
  assert.deepEqual(released, ['b']);
  assert.equal(cache.report().peak, 12);
  cache.resizeBudget(6);
  assert.deepEqual(released, ['b', 'a']);
  cache.clear();
  assert.equal(cache.bytes, 0);
  assert.deepEqual(released, ['b', 'a', 'c']);
});

test('new viewport requests preserve distinct tile coordinates and mark origin', () => {
  const cache = new TileCache(8);
  const queue = new RasterQueue();
  queue.reconcile([{ key: 'old' }, { key: 'shared' }], cache);
  queue.reconcile([{ key: 'shared' }, { key: 'new' }], cache);
  const work = queue.take(20);
  assert.deepEqual(work.map(item => [item.task.key, item.current]).sort(), [
    ['new', true], ['old', false], ['shared', true]
  ]);
});

test('trials reject distinct drawings and repeated frame references', () => {
  assert.equal(compareSamples(null, null).status, 'waiting');
  assert.equal(compareSamples({ drawing: 'a', frame: 4 }, { drawing: 'b', frame: 4 }).notes.length, 2);
});

test('fallback keys keep the same world cell and only switch the raster level', () => {
  const task = { col: 3, row: 5, level: 1, edition: 7 };
  assert.equal(fallbackTileKey(task, 0.5, 7), '7/0.5/3/5');
  assert.equal(fallbackTileKey(task, 0.25, 7), '7/0.25/3/5');
  assert.equal(fallbackTileKey(task, 2, 7), '7/2/3/5');
  // 同档不兜底，跨版次不兜底（防止换卷/改图后呈现过期线图）
  assert.equal(fallbackTileKey(task, 1, 7), null);
  assert.equal(fallbackTileKey(task, 0.5, 8), null);
});

test('cache fallback prefers the nearest level and ignores other editions', () => {
  const cache = new TileCache(1024);
  const surface = { release() {} };
  // 同一世界格 (3,5) 上驻留了更粗的 0.5 与更细的 2 两个档位
  cache.retain({ key: '9/0.5/3/5', bytes: 10, level: 0.5, bounds: box(768, 1280, 256, 256) }, surface);
  cache.retain({ key: '9/2/3/5', bytes: 10, level: 2, bounds: box(768, 1280, 256, 256) }, surface);
  const task = { key: '9/1/3/5', col: 3, row: 5, level: 1, edition: 9 };
  const found = cache.findFallback(task, LEVELS);
  // 同距离时粗档优先
  assert.equal(found.level, 0.5);
  assert.equal(found.key, '9/0.5/3/5');
  // 版次不同的块不得参与兜底
  assert.equal(cache.findFallback({ ...task, edition: 10 }, LEVELS), null);
  // 当前已是最粗档时，同格更细档块仍可兜底（缩小后再放大的场景）
  assert.equal(cache.findFallback({ ...task, level: 0.125 }, LEVELS).level, 0.5);
  // 只存在更细档块时也能兜底（缩小场景）
  const zoomOutCache = new TileCache(1024);
  zoomOutCache.retain({ key: '9/2/3/5', bytes: 10, level: 2, bounds: box(768, 1280, 256, 256) }, surface);
  const fineOnly = zoomOutCache.findFallback(task, LEVELS);
  assert.equal(fineOnly.level, 2);
});

test('frame samples separate transition evidence from complete new-level frames', () => {
  const base = {
    sequence: 12,
    reason: '缩放',
    drawing: 'exchange',
    edition: 1,
    backend: 'offscreen',
    level: 1,
    needed: 4,
    visible: 2,
    pending: 1,
    cache: { bytes: 0 },
    stageBytes: 1024,
    camera: {}
  };
  const transition = frameSample({
    ...base,
    frameState: 'transition',
    fallbackCount: 1,
    missingCount: 1,
    fallback: [{ key: '1/1/0/0', source: '1/0.5/0/0', level: 1, fallbackLevel: 0.5 }],
    missing: ['1/1/1/1']
  }, { summary: {} });
  assert.equal(transition.frameState, 'transition');
  assert.match(transition.stateLabel, /不可判定/);
  assert.equal(transition.fallback.length, 1);
  assert.deepEqual(transition.missing, ['1/1/1/1']);

  const complete = frameSample({
    ...base,
    sequence: 15,
    frameState: 'complete',
    visible: 4,
    pending: 0,
    fallbackCount: 0,
    missingCount: 0,
    fallback: [],
    missing: []
  }, { summary: {} });
  assert.equal(complete.frameState, 'complete');
  assert.match(complete.stateLabel, /可判定/);
});

function fakeContext(canvas) {
  const calls = [];
  const target = {
    calls,
    canvas,
    drawImage(...args) { calls.push(['drawImage', args[0].name, ...args.slice(1)]); }
  };
  // 未显式实现的画布方法一律记录为空操作，覆盖 overlay 等可选绘制。
  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) {
        return obj[prop];
      }
      return (...args) => calls.push([String(prop), ...args]);
    },
    set(obj, prop, value) {
      obj[prop] = value;
      return true;
    }
  });
}

function fakeCamera() {
  // 1:1 世界到屏幕，视野覆盖纸面 0..512
  return {
    ratio: 1,
    zoom: 1,
    viewport: () => box(0, 0, 512, 512),
    fromWorldRect: rect => ({ ...rect })
  };
}

test('compositor keeps old-level linework readable and only swaps in ready new tiles', () => {
  const paper = box(0, 0, 512, 512);
  const camera = fakeCamera();
  const tasks = coveringTiles(camera.viewport(), paper, 1, 3);
  assert.equal(tasks.length, 4);
  const cache = new TileCache(4 * 1024 * 1024);
  const tileSurface = name => ({ canvas: { name }, release() {} });

  // 当前档（level 1）只有 (0,0) 成图；粗档（level 0.5）驻留覆盖全视野的四块
  cache.retain(tasks[0], tileSurface('fine-0-0'));
  const coarseTasks = coveringTiles(camera.viewport(), paper, 0.5, 3);
  for (const task of coarseTasks) {
    cache.retain(task, tileSurface('coarse-' + task.col + '-' + task.row));
  }

  const canvas = { width: 512, height: 512 };
  const context = fakeContext(canvas);
  const result = composite(context, camera, paper, tasks, cache, { selected: null, plan: null, measurement: { first: null } });

  // 1 个精确块 + 3 个旧档兜底块，没有纸色空块
  assert.equal(result.count, 1);
  assert.equal(result.fallback.length, 3);
  assert.deepEqual(result.missing, []);
  const drawnImages = context.calls.filter(call => call[0] === 'drawImage').map(call => call[1]);
  // coveringTiles 按行优先排列；精确块先合成，其余格由同格粗档块兜底
  assert.deepEqual(drawnImages, [
    'fine-0-0',
    'coarse-1-0',
    'coarse-0-1',
    'coarse-1-1'
  ]);
  // 兜底明细可追溯到实际来源块
  const pendingKeys = tasks.slice(1).map(task => task.key);
  assert.deepEqual(result.fallback.map(item => item.key).sort(), [...pendingKeys].sort());
  assert.ok(result.fallback.every(item => item.fallbackLevel === 0.5 && item.source.startsWith('3/0.5/')));
});

test('compositor reports uncovered regions as missing when no other-level tile exists', () => {
  const paper = box(0, 0, 512, 512);
  const camera = fakeCamera();
  const tasks = coveringTiles(camera.viewport(), paper, 1, 3);
  const cache = new TileCache(4 * 1024 * 1024);
  const canvas = { width: 512, height: 512 };
  const context = fakeContext(canvas);
  const result = composite(context, camera, paper, tasks, cache, { selected: null, plan: null, measurement: { first: null } });
  assert.equal(result.count, 0);
  assert.equal(result.fallback.length, 0);
  assert.deepEqual(result.missing.sort(), tasks.map(task => task.key).sort());
});

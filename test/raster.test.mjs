import assert from 'node:assert/strict';
import test from 'node:test';
import { box } from '../drawing/geometry.js';
import { TileCache } from '../raster/cache.js';
import { coveringTiles, rasterLevel } from '../raster/grid.js';
import { RasterQueue } from '../raster/queue.js';
import { compareSamples } from '../observe/trial.js';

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

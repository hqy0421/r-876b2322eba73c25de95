import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { startServer } from '../tools/static.mjs';
import { click, choose, loadInputFile, openChromium, stageReady, until } from './chromium.mjs';

test('Chromium draws real paper, changes backend, and downloads verifiable artifacts', { timeout: 40000 }, async t => {
  const requests = [];
  const server = await startServer(0, pathname => requests.push(pathname));
  t.after(() => server.close());
  const browser = await openChromium();
  t.after(() => browser.close());
  await browser.navigate(server.url + '/');
  assert.ok(await stageReady(browser));
  const info = await browser.evaluate(`({
    pixels: document.querySelector('#sheet-stage').width,
    backend: document.querySelector('#frame-marker').textContent,
    marks: performance.getEntriesByName('raster-tile-press:frame').length
  })`);
  assert.ok(info.pixels > 600 && info.marks > 0);
  assert.match(info.backend, /OffscreenCanvas/);

  await choose(browser, 'backend', 'dom');
  await until(() => browser.evaluate("document.querySelector('#frame-marker').textContent.includes('HTML Canvas')"));
  await click(browser, 'select-active');
  await until(() => browser.evaluate("document.querySelector('#frame-marker').textContent.includes('定位活动线')"));
  await stageReady(browser);
  assert.match(await browser.evaluate("document.querySelector('#selection').textContent"), /J-04/);
  await click(browser, 'nudge');
  await until(() => browser.evaluate("document.querySelector('#frame-marker').textContent.includes('移动')"));
  await stageReady(browser);
  assert.match(await browser.evaluate("document.querySelector('#view-state').textContent"), /R2/);

  await click(browser, 'sample-frame');
  await click(browser, 'trace');
  const samplePath = await browser.getDownload(name => name === 'raster-frames.json');
  const sample = JSON.parse(await readFile(samplePath, 'utf8'));
  assert.equal(sample.savedFrame.edition, 2);
  assert.ok(sample.savedFrame.trail.frames.some(value => value.tiles.length > 0));

  await choose(browser, 'scope', 'drawing');
  await click(browser, 'print');
  const pngPath = await browser.getDownload(name => name === 'press-exchange-r2-field.png');
  const png = await readFile(pngPath);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 800);
  await click(browser, 'receipt');
  const receiptPath = await browser.getDownload(name => name.endsWith('-proof.json'));
  const receipt = JSON.parse(await readFile(receiptPath, 'utf8'));
  assert.equal(receipt.sheet.edition, 2);
  assert.equal(receipt.image.bytes, png.length);

  await browser.navigate(server.url + '/?station=inspection');
  await until(() => browser.evaluate("Boolean(document.querySelector('#proof-file'))"));
  await loadInputFile(browser, '#proof-file', pngPath);
  const inspected = await until(() => browser.evaluate("document.querySelector('#inspection-result').textContent"));
  assert.match(inspected, /press-exchange-r2-field\.png/);
  assert.match(inspected, /1200 × 800 px/);
  assert.equal(await browser.evaluate("document.querySelector('#inspection-status').textContent"), '尺寸相符');
  assert.ok(requests.includes('/raster/engine.js'));
  assert.deepEqual(browser.exceptions, []);
  t.diagnostic(browser.revision.product + ', ' + info.pixels + ' px stage, proof PNG ' + png.length + ' bytes');
});

test('zoom across raster levels keeps old linework via fallback and separates frame evidence', { timeout: 40000 }, async t => {
  const server = await startServer(0, () => {});
  t.after(() => server.close());
  const browser = await openChromium();
  t.after(() => browser.close());
  await browser.navigate(server.url + '/');
  await stageReady(browser);

  // 放大到 level 1：该视野需要 20 个块，超过每帧 8 块的批量，
  // 第一帧必然有当前档块尚未成图，应由旧档（0.25）同格块兜底。
  await browser.evaluate(`(() => {
    const bench = window.workbench;
    bench.goToStation(bench.drawing.specimen.stations[0].id);
    bench.camera.focus(bench.camera.center, 0.9);
    bench.cameraChanged('调试定位');
  })()`);
  const fallbackFrame = await until(() => browser.evaluate(`(() => {
    const frame = window.workbench.log.recent.find(f => f.fallbackCount > 0 && f.missingCount === 0);
    return frame ? {
      level: frame.level,
      frameState: frame.frameState,
      fallbackCount: frame.fallbackCount,
      missingCount: frame.missingCount,
      needed: frame.needed
    } : null;
  })()`));
  assert.equal(fallbackFrame.frameState, 'transition');
  assert.ok(fallbackFrame.fallbackCount > 0);
  assert.equal(fallbackFrame.missingCount, 0);
  assert.ok(fallbackFrame.needed > 8);

  // 等队列排空、当前档全部成图。
  await until(() => browser.evaluate(
    "window.workbench.log.last.frameState === 'complete' && window.workbench.log.last.pending === 0"));

  // 记一帧并下载采样：过渡证据与可判定帧必须分清，且含兜底/空块明细字段。
  await click(browser, 'sample-frame');
  await click(browser, 'trace');
  const samplePath = await browser.getDownload(name => name === 'raster-frames.json');
  const packet = JSON.parse(await readFile(samplePath, 'utf8'));
  assert.equal(packet.format, 'raster-tile-press/frames-2');
  const saved = packet.savedFrame;
  assert.equal(saved.frameState, 'complete');
  assert.match(saved.stateLabel, /可判定/);
  assert.equal(saved.fallbackCount, 0);
  assert.equal(saved.missingCount, 0);
  assert.deepEqual(saved.fallback, []);
  assert.deepEqual(saved.missing, []);

  // 再制造一次跨档过渡，并在过渡帧上记录，核对过渡采样被明确标记为不可判定。
  await browser.evaluate(`(() => {
    const bench = window.workbench;
    bench.camera.focus(bench.camera.center, 0.75);
    bench.cameraChanged('回到旧档');
  })()`);
  await until(() => browser.evaluate(
    "window.workbench.log.last.frameState === 'complete' && window.workbench.log.last.pending === 0"));
  await browser.evaluate(`(() => {
    const bench = window.workbench;
    bench.camera.focus(bench.camera.center, 0.9);
    bench.cameraChanged('再跨一档');
  })()`);
  await until(() => browser.evaluate(
    "window.workbench.log.recent.some(f => f.fallbackCount > 0 && f.missingCount === 0)"));
  const recorded = await browser.evaluate(`(() => {
    const bench = window.workbench;
    const frame = bench.log.recent.find(f => f.fallbackCount > 0 && f.missingCount === 0);
    bench.trials.recordFrame('frame', frame, bench.log);
    return bench.trials.savedFrame;
  })()`);
  assert.ok(recorded, 'expected to capture a transition frame sample');
  assert.equal(recorded.frameState, 'transition');
  assert.match(recorded.stateLabel, /不可判定/);
  assert.ok(recorded.fallback.length > 0);
  assert.ok(recorded.fallback.every(item => item.key && item.source && item.fallbackLevel < item.level));
  assert.deepEqual(browser.exceptions, []);
});

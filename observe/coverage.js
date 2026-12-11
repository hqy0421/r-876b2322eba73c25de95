import { coveringTiles } from '../raster/grid.js';

function observedTiles(frame) {
  const fresh = new Map();
  let foreign = 0;
  for (const tile of frame.tiles) {
    if (tile.current) {
      fresh.set(tile.key, tile.ms);
    } else {
      foreign += 1;
    }
  }
  return { fresh, foreign };
}

export function tileCoverage(frame, paper) {
  const { camera, level, edition } = frame;
  if (!level) {
    return null;
  }
  const desired = coveringTiles(camera.viewport, paper, level, edition);
  if (!desired.length) {
    return null;
  }
  const rows = [...new Set(desired.map(tile => tile.row))];
  const cols = [...new Set(desired.map(tile => tile.col))];
  const visible = new Set(frame.drawn);
  const { fresh, foreign } = observedTiles(frame);
  return {
    startCol: cols[0],
    startRow: rows[0],
    cols: cols.length,
    rows: rows.length,
    visible: visible.size,
    rendered: fresh.size,
    foreign,
    tiles: desired.map(({ col, row, key }) => ({
      col,
      row,
      visible: visible.has(key),
      fresh: fresh.has(key),
      time: fresh.get(key) ?? null
    }))
  };
}

export function timingRange(history, property) {
  const samples = history.map(frame => frame[property]).filter(Number.isFinite);
  if (samples.length === 0) {
    return [null, null];
  }
  return [Math.min(...samples), Math.max(...samples)];
}

export function selectFrame(log, hint) {
  return log.recent.find(record => record.sequence === hint) ?? log.last;
}

export function sampleReadyLabel(frame) {
  if (frame.pending > 0) {
    return '待绘队列 ' + frame.pending + ' 块';
  }
  if (frame.needed !== frame.visible) {
    return '当前仍有 ' + (frame.needed - frame.visible) + ' 个空块';
  }
  return '本视野已合成';
}

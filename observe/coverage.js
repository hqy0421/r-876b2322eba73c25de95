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
  // 过渡帧里由旧档块兜底的区域：键为当前档块键，值为实际来源块。
  const fallback = new Map((frame.fallback ?? []).map(item => [item.key, item]));
  const missing = new Set(frame.missing ?? []);
  const { fresh, foreign } = observedTiles(frame);
  return {
    startCol: cols[0],
    startRow: rows[0],
    cols: cols.length,
    rows: rows.length,
    visible: visible.size,
    fallback: fallback.size,
    missing: missing.size,
    rendered: fresh.size,
    foreign,
    tiles: desired.map(({ col, row, key }) => ({
      col,
      row,
      visible: visible.has(key),
      fallback: fallback.has(key),
      fallbackLevel: fallback.get(key)?.fallbackLevel ?? null,
      missing: missing.has(key),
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

// 把过渡画面与可判定新档成图的采样分清：
// 只要还有旧档兜底块、纸色空块或待绘队列，该帧就不能算作新档成图。
export function sampleReadyLabel(frame) {
  if (frame.frameState === 'complete') {
    return '当前档已全部成图（可判定）';
  }
  const parts = [];
  if (frame.pending > 0) {
    parts.push('待绘队列 ' + frame.pending + ' 块');
  }
  if (frame.fallbackCount > 0) {
    parts.push('旧档兜底 ' + frame.fallbackCount + ' 块');
  }
  if (frame.missingCount > 0) {
    parts.push('纸色空块 ' + frame.missingCount + ' 块');
  }
  return '过渡画面 · ' + (parts.join('，') || '等待下一帧');
}

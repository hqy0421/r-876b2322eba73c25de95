import { box, bottomOf, intersection, rightOf } from '../drawing/geometry.js';

export const TILE_UNITS = 256;
export const LEVELS = [0.125, 0.25, 0.5, 1, 2, 4];

export function rasterLevel(zoom, ratio) {
  const sampleRate = zoom * ratio;
  return LEVELS.find(level => level >= sampleRate) ?? LEVELS.at(-1);
}

export function levelIndex(level) {
  const index = LEVELS.indexOf(level);
  return index === -1 ? LEVELS.length - 1 : index;
}

export function tileBounds(col, row) {
  return box(col * TILE_UNITS, row * TILE_UNITS, TILE_UNITS, TILE_UNITS);
}

export function tileId(col, row, level, edition) {
  return edition + '/' + level + '/' + col + '/' + row;
}

export function coveringTiles(viewport, paper, level, edition) {
  const visible = intersection(viewport, paper);
  if (!visible) {
    return [];
  }
  const startCol = Math.floor(visible.x / TILE_UNITS);
  const startRow = Math.floor(visible.y / TILE_UNITS);
  const endCol = Math.ceil(rightOf(visible) / TILE_UNITS);
  const endRow = Math.ceil(bottomOf(visible) / TILE_UNITS);
  const tilePixels = Math.ceil(TILE_UNITS * level);
  const tasks = [];
  for (let row = startRow; row < endRow; row += 1) {
    for (let col = startCol; col < endCol; col += 1) {
      tasks.push({
        key: tileId(col, row, level, edition),
        col,
        row,
        level,
        edition,
        bounds: tileBounds(col, row),
        pixels: tilePixels,
        bytes: tilePixels * tilePixels * 4
      });
    }
  }
  return tasks;
}

// 各档位共用同一套世界坐标网格：同 (col, row) 的块在任意档位覆盖的纸面区域
// 完全相同，差别只在栅格像素密度。因此当前档块尚未成图时，兜底块就是同格、
// 同版次的其他档位块，缩放在合成时由 drawImage 完成。
export function fallbackTileKey(task, level, edition) {
  if (level === task.level || edition !== task.edition) {
    return null;
  }
  return tileId(task.col, task.row, level, edition);
}

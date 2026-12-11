import { LEVELS } from './grid.js';
import { PAPER_COLOR } from './ink.js';
import { drawOverlay } from '../view/overlay.js';

function snappedDestination(camera, bounds) {
  const rect = camera.fromWorldRect(bounds);
  const ratio = camera.ratio;
  const snap = dimension => Math.round(dimension * ratio) / ratio;
  const x = snap(rect.x);
  const y = snap(rect.y);
  return [x, y, snap(rect.x + rect.width) - x, snap(rect.y + rect.height) - y];
}

export function composite(context, camera, paper, tasks, cache, overlay) {
  const ratio = camera.ratio;
  const surface = context.canvas;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = '#e5ebea';
  context.fillRect(0, 0, surface.width, surface.height);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const rect = camera.fromWorldRect(paper);
  context.save();
  context.beginPath();
  context.rect(rect.x, rect.y, rect.width, rect.height);
  context.clip();
  context.fillStyle = PAPER_COLOR;
  context.fillRect(rect.x, rect.y, rect.width, rect.height);
  context.imageSmoothingEnabled = true;

  let count = 0;
  const drawn = [];
  const fallback = [];
  const missing = [];

  // 先合成已就绪的当前档块；新档只在实际可用后覆盖其对应区域。
  const pending = [];
  for (const task of tasks) {
    const tile = cache.peek(task.key);
    if (tile) {
      context.drawImage(tile.surface.canvas, ...snappedDestination(camera, task.bounds));
      count += 1;
      drawn.push(task.key);
    } else {
      pending.push(task);
    }
  }

  // 跨档期间用最接近的已驻留旧档块保持原线图可读；
  // 没有任何兜底块的区域才保留纸色，并作为空块上报。
  for (const task of pending) {
    const found = cache.findFallback(task, LEVELS);
    if (found) {
      cache.lookup(found.key);
      // 兜底块与当前块覆盖同一纸面区域，仅分辨率档位不同，按当前块范围缩放贴入。
      context.drawImage(found.entry.surface.canvas, ...snappedDestination(camera, task.bounds));
      fallback.push({
        key: task.key,
        source: found.key,
        level: task.level,
        fallbackLevel: found.level
      });
    } else {
      missing.push(task.key);
    }
  }

  context.restore();
  drawOverlay(context, camera, overlay);
  return {
    count,
    drawn,
    fallback,
    missing,
    stageBytes: surface.width * surface.height * 4
  };
}

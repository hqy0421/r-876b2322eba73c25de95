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
  for (const task of tasks) {
    const tile = cache.peek(task.key);
    if (tile) {
      context.drawImage(tile.surface.canvas, ...snappedDestination(camera, task.bounds));
      count += 1;
      drawn.push(task.key);
    }
  }
  context.restore();
  drawOverlay(context, camera, overlay);
  return { count, drawn, stageBytes: surface.width * surface.height * 4 };
}

import { newSurface, pngBlob } from '../raster/surface.js';
import { paintObjects, PAPER_COLOR } from '../raster/ink.js';

const EDGE_COLOR = '#839091';

function clipAndPaint(context, drawing, plan) {
  const { crop, scale, marginX, marginY } = plan;
  const contentWidth = crop.width * scale;
  const contentHeight = crop.height * scale;
  context.save();
  context.beginPath();
  context.rect(marginX, marginY, contentWidth, contentHeight);
  context.clip();
  context.fillStyle = PAPER_COLOR;
  context.fillRect(marginX, marginY, contentWidth, contentHeight);
  context.setTransform(scale, 0, 0, scale, marginX - crop.x * scale, marginY - crop.y * scale);
  const objects = drawing.index.candidates(crop);
  const count = paintObjects(context, objects, drawing.layers);
  context.restore();
  context.strokeStyle = EDGE_COLOR;
  context.lineWidth = 1;
  context.strokeRect(marginX + 0.5, marginY + 0.5, contentWidth - 1, contentHeight - 1);
  return count;
}

function drawRegistration(context, plan) {
  const { marginX, marginY, width, height } = plan;
  if (marginX <= 18 && marginY <= 18) {
    return;
  }
  const block = Math.min(width, height) * 0.028;
  context.strokeStyle = EDGE_COLOR;
  context.lineWidth = Math.max(1, block / 16);
  for (const [x, y] of [
    [block, block],
    [width - block, block],
    [block, height - block],
    [width - block, height - block]
  ]) {
    context.beginPath();
    context.moveTo(x - block / 3, y);
    context.lineTo(x + block / 3, y);
    context.moveTo(x, y - block / 3);
    context.lineTo(x, y + block / 3);
    context.stroke();
  }
}

export async function printProof(drawing, plan) {
  const start = performance.now();
  const surface = newSurface(plan.width, plan.height, 'dom');
  const { context } = surface;
  try {
    context.fillStyle = '#fffefa';
    context.fillRect(0, 0, plan.width, plan.height);
    const objects = clipAndPaint(context, drawing, plan);
    drawRegistration(context, plan);
    const painted = performance.now();
    const blob = await pngBlob(surface);
    return {
      blob,
      rasterWork: {
        objects,
        paintMs: painted - start,
        encodeWaitMs: performance.now() - painted,
        estimatedBytes: plan.bytes
      }
    };
  } finally {
    surface.release();
  }
}

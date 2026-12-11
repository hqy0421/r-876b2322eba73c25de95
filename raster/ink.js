export const PAPER_COLOR = '#faf8ef';

function applyStroke(context, object) {
  context.lineWidth = object.width ?? 1;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.setLineDash(object.dash ?? []);
}

function beginPath(context, object) {
  context.beginPath();
  if (object.kind === 'circle') {
    context.arc(object.x, object.y, object.radius, 0, 2 * Math.PI);
  } else {
    const [first, ...rest] = object.points;
    context.moveTo(first.x, first.y);
    for (const { x, y } of rest) {
      context.lineTo(x, y);
    }
    if (object.closed) {
      context.closePath();
    }
  }
}

export function drawObject(context, object, layer) {
  const ink = object.ink ?? layer.ink;
  context.globalAlpha = layer.opacity;
  if (object.kind === 'label') {
    context.font = object.fontSize + 'px ui-monospace, monospace';
    context.fillStyle = ink;
    context.fillText(object.text, object.x, object.y);
    return;
  }
  beginPath(context, object);
  if (object.fill) {
    context.fillStyle = object.fill;
    context.fill();
  }
  applyStroke(context, object);
  context.strokeStyle = ink;
  context.stroke();
}

export function paintObjects(context, objects, layers) {
  let painted = 0;
  context.save();
  for (const object of objects) {
    const layer = layers.get(object.layer);
    if (layer?.visible && layer.opacity > 0) {
      drawObject(context, object, layer);
      painted += 1;
    }
  }
  context.restore();
  return painted;
}

export function paintTile(surface, task, drawing) {
  const { context } = surface;
  const { level, bounds } = task;
  context.setTransform(level, 0, 0, level, -bounds.x * level, -bounds.y * level);
  const objects = drawing.index.candidates(bounds);
  return paintObjects(context, objects, drawing.layers);
}

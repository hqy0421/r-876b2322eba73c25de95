import { chooseRuler } from './camera.js';

function pointMark(context, point, color) {
  context.fillStyle = '#fffdf5';
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(point.x, point.y, 4, 0, 2 * Math.PI);
  context.fill();
  context.stroke();
}

function textFlag(context, x, y, text, color) {
  context.font = '12px system-ui';
  const width = context.measureText(text).width + 14;
  context.fillStyle = '#fffdf5';
  context.fillRect(x, y - 17, width, 20);
  context.fillStyle = color;
  context.fillText(text, x + 7, y - 3);
}

export function drawSelection(context, camera, object) {
  if (!object) {
    return;
  }
  const rect = camera.fromWorldRect(object.bounds);
  context.save();
  context.strokeStyle = '#0f6bba';
  context.lineWidth = 1.4;
  context.setLineDash([5, 4]);
  context.strokeRect(rect.x - 6, rect.y - 6, rect.width + 12, rect.height + 12);
  context.restore();
}

export function drawProofGuide(context, camera, plan) {
  if (!plan) {
    return;
  }
  const rect = camera.fromWorldRect(plan.crop);
  const style = '#894393';
  context.save();
  context.lineWidth = 1;
  context.strokeStyle = style;
  context.setLineDash([8, 5]);
  context.strokeRect(rect.x, rect.y, rect.width, rect.height);
  context.setLineDash([]);
  const title = plan.stock.title + ' · ' + plan.width + ' × ' + plan.height + ' px';
  if (rect.y - 4 > 20 && rect.x < camera.width - 150) {
    textFlag(context, Math.max(rect.x + 6, 8), rect.y - 4, title, style);
  }
  context.restore();
}

export function drawMeasurement(context, camera, state) {
  if (!state.first) {
    return;
  }
  const color = '#a63e20';
  const from = camera.toScreen(state.first);
  const measurement = state.segment();
  context.save();
  if (measurement) {
    const to = camera.toScreen(measurement.to);
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.setLineDash(measurement.complete ? [] : [5, 4]);
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    context.setLineDash([]);
    pointMark(context, to, color);
    textFlag(
      context,
      (from.x + to.x) / 2 + 6,
      (from.y + to.y) / 2 - 8,
      measurement.distance.toFixed(1) + ' u',
      color
    );
  }
  pointMark(context, from, color);
  context.restore();
}

export function drawRuler(context, camera) {
  if (camera.width < 180 || camera.height < 105) {
    return;
  }
  const ruler = chooseRuler(camera.zoom);
  const x = 18;
  const y = camera.height - 23;
  context.save();
  const text = ruler.units + ' u';
  context.fillStyle = '#fffdf5';
  context.fillRect(x - 7, y - 21, ruler.pixels + 27, 32);
  context.fillStyle = '#3e5255';
  context.font = '11px system-ui';
  context.fillText(text, x, y - 7);
  context.strokeStyle = '#3e5255';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x, y - 3);
  context.lineTo(x, y + 3);
  context.lineTo(x + ruler.pixels, y + 3);
  context.lineTo(x + ruler.pixels, y - 3);
  context.stroke();
  context.restore();
}

export function drawOverlay(context, camera, overlay) {
  drawSelection(context, camera, overlay.selected);
  drawProofGuide(context, camera, overlay.plan);
  drawMeasurement(context, camera, overlay.measurement);
  drawRuler(context, camera);
}

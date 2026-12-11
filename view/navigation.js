import { box, centerOf, clamp, encloses, intersection } from '../drawing/geometry.js';
import { paintObjects, PAPER_COLOR } from '../raster/ink.js';

const GAP = 6;

export function overviewLayout(width, height, paper) {
  const scale = Math.min((width - GAP * 2) / paper.width, (height - GAP * 2) / paper.height);
  const middle = centerOf(paper);
  const x = width / 2 - (middle.x - paper.x) * scale;
  const y = height / 2 - (middle.y - paper.y) * scale;
  return {
    scale,
    world: paper,
    paper: box(x, y, paper.width * scale, paper.height * scale)
  };
}

export function pointOnPaper(point, layout) {
  if (!encloses(layout.paper, point)) {
    return null;
  }
  const { scale, world, paper } = layout;
  return {
    x: world.x + (point.x - paper.x) / scale,
    y: world.y + (point.y - paper.y) / scale
  };
}

function toMap(rect, layout) {
  return box(
    layout.paper.x + (rect.x - layout.world.x) * layout.scale,
    layout.paper.y + (rect.y - layout.world.y) * layout.scale,
    rect.width * layout.scale,
    rect.height * layout.scale
  );
}

function toMapPoint(point, layout) {
  return {
    x: layout.paper.x + (point.x - layout.world.x) * layout.scale,
    y: layout.paper.y + (point.y - layout.world.y) * layout.scale
  };
}

export function renderMapBase(map, drawing, layout) {
  const context = map.getContext('2d');
  const policy = new Map();
  for (const [key, layer] of drawing.layers) {
    policy.set(key, { ...layer, opacity: layer.opacity * 0.68 });
  }
  context.clearRect(0, 0, map.width, map.height);
  context.save();
  const { paper, world, scale } = layout;
  context.beginPath();
  context.rect(paper.x, paper.y, paper.width, paper.height);
  context.fillStyle = PAPER_COLOR;
  context.fill();
  context.clip();
  context.setTransform(scale, 0, 0, scale, paper.x - world.x * scale, paper.y - world.y * scale);
  paintObjects(context, drawing.objects.filter(object => object.kind !== 'label'), policy);
  context.restore();
}

export function paintLocator(canvas, base, layout, viewport, stations, nearest) {
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(base, 0, 0);
  const projected = intersection(viewport, layout.world);
  if (projected) {
    const extent = toMap(projected, layout);
    context.fillStyle = '#2593ae27';
    context.fillRect(extent.x, extent.y, extent.width, extent.height);
    context.strokeStyle = '#006b82';
    context.lineWidth = 1.5;
    context.strokeRect(extent.x, extent.y, extent.width, extent.height);
  }
  for (const station of stations) {
    const marker = toMapPoint(station, layout);
    context.beginPath();
    context.arc(marker.x, marker.y, station.id === nearest?.id ? 3 : 2, 0, 2 * Math.PI);
    context.fillStyle = station.id === nearest?.id ? '#a13918' : '#264044';
    context.fill();
  }
}

export function nearestStation(point, stations) {
  let nearest = null;
  let best = Infinity;
  for (const station of stations) {
    const distance = Math.hypot(point.x - station.x, point.y - station.y);
    if (distance < best) {
      nearest = station;
      best = distance;
    }
  }
  return nearest;
}

export function pointFromLocator(canvas, target, paper) {
  const rect = canvas.getBoundingClientRect();
  const local = {
    x: clamp((target.clientX - rect.left) * canvas.width / rect.width, 0, canvas.width),
    y: clamp((target.clientY - rect.top) * canvas.height / rect.height, 0, canvas.height)
  };
  return pointOnPaper(local, overviewLayout(canvas.width, canvas.height, paper));
}

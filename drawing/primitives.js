import {
  boundingBox, box, centerOf, clamp, encloses, inflate, segmentDistance, translateBox
} from './geometry.js';

export function polyline(id, layer, vertices, style = {}) {
  const points = vertices.map(([x, y]) => ({ x, y }));
  return {
    id,
    layer,
    kind: 'path',
    points,
    closed: Boolean(style.closed),
    bounds: boundingBox(points),
    ink: style.ink,
    fill: style.fill ?? null,
    width: style.width ?? 3,
    dash: style.dash ?? [],
    title: style.title ?? id,
    editable: Boolean(style.editable)
  };
}

export function circle(id, layer, x, y, radius, style = {}) {
  return {
    id,
    layer,
    kind: 'circle',
    x,
    y,
    radius,
    bounds: box(x - radius, y - radius, radius * 2, radius * 2),
    ink: style.ink,
    fill: style.fill ?? null,
    width: style.width ?? 3,
    dash: style.dash ?? [],
    title: style.title ?? id,
    editable: Boolean(style.editable)
  };
}

export function label(id, layer, x, y, text, style = {}) {
  const fontSize = style.fontSize ?? 24;
  return {
    id,
    layer,
    kind: 'label',
    x,
    y,
    text,
    fontSize,
    bounds: box(x, y - fontSize, text.length * fontSize * 0.73, fontSize * 1.3),
    ink: style.ink,
    title: text,
    editable: false
  };
}

export function rectangle(id, layer, x, y, width, height, style = {}) {
  return polyline(id, layer, [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height]
  ], { ...style, closed: true });
}

export function shifted(object, dx, dy) {
  const next = { ...object, bounds: translateBox(object.bounds, dx, dy) };
  if (object.kind === 'path') {
    next.points = object.points.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
  } else {
    next.x += dx;
    next.y += dy;
  }
  return next;
}

function pointInPolygon(point, vertices) {
  let inside = false;
  let a = vertices.at(-1);
  for (const b of vertices) {
    if ((a.y > point.y) !== (b.y > point.y)) {
      const crossing = (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x;
      if (point.x < crossing) {
        inside = !inside;
      }
    }
    a = b;
  }
  return inside;
}

export function inkDistance(object, point, tolerance) {
  const width = object.width ?? 0;
  if (!encloses(inflate(object.bounds, tolerance + width / 2), point)) {
    return Infinity;
  }
  if (object.kind === 'label') {
    return encloses(object.bounds, point) ? 0 : Infinity;
  }
  if (object.kind === 'circle') {
    const radiusAtPoint = Math.hypot(point.x - object.x, point.y - object.y);
    if (object.fill && radiusAtPoint < object.radius) {
      return 0;
    }
    return Math.max(0, Math.abs(radiusAtPoint - object.radius) - width / 2);
  }
  if (object.fill && object.closed && pointInPolygon(point, object.points)) {
    return 0;
  }
  const vertices = object.points;
  let distance = Infinity;
  for (let i = 1; i < vertices.length; i += 1) {
    distance = Math.min(distance, segmentDistance(point, vertices[i - 1], vertices[i]));
  }
  if (object.closed) {
    distance = Math.min(distance, segmentDistance(point, vertices.at(-1), vertices[0]));
  }
  return Math.max(0, distance - width / 2);
}

export function translatedWithin(object, dx, dy, paper) {
  const halfWidth = (object.width ?? 0) / 2;
  const extent = inflate(object.bounds, halfWidth);
  const offsetX = clamp(dx, paper.x - extent.x, paper.x + paper.width - extent.x - extent.width);
  const offsetY = clamp(dy, paper.y - extent.y, paper.y + paper.height - extent.y - extent.height);
  if (offsetX === 0 && offsetY === 0) {
    return object;
  }
  return shifted(object, offsetX, offsetY);
}

export function shapeReference(object) {
  if (object.kind === 'circle') {
    return { x: object.x, y: object.y };
  }
  return centerOf(object.bounds);
}

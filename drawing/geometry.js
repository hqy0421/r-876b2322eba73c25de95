export function box(x, y, width, height) {
  return { x, y, width, height };
}

export function boxFromEdges(left, top, right, bottom) {
  return box(left, top, Math.max(0, right - left), Math.max(0, bottom - top));
}

export function rightOf(rect) {
  return rect.x + rect.width;
}

export function bottomOf(rect) {
  return rect.y + rect.height;
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function inflate(rect, amount) {
  return box(
    rect.x - amount,
    rect.y - amount,
    rect.width + amount * 2,
    rect.height + amount * 2
  );
}

export function translateBox(rect, dx, dy) {
  return box(rect.x + dx, rect.y + dy, rect.width, rect.height);
}

export function centerOf(rect) {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

export function encloses(rect, point) {
  return point.x >= rect.x && point.x <= rightOf(rect)
    && point.y >= rect.y && point.y <= bottomOf(rect);
}

export function touches(a, b) {
  return a.x <= rightOf(b) && b.x <= rightOf(a)
    && a.y <= bottomOf(b) && b.y <= bottomOf(a);
}

export function intersection(a, b) {
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(rightOf(a), rightOf(b));
  const bottom = Math.min(bottomOf(a), bottomOf(b));
  if (right <= left || bottom <= top) {
    return null;
  }
  return boxFromEdges(left, top, right, bottom);
}

export function boundingBox(points) {
  if (points.length === 0) {
    throw new Error('A line must have at least one coordinate');
  }
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const { x, y } of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return boxFromEdges(left, top, right, bottom);
}

export function edgeCells(rect, cellSize) {
  return {
    colFrom: Math.floor(rect.x / cellSize),
    colTo: Math.floor(rightOf(rect) / cellSize),
    rowFrom: Math.floor(rect.y / cellSize),
    rowTo: Math.floor(bottomOf(rect) / cellSize)
  };
}

export function segmentDistance(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  if (length2 === 0) {
    return Math.hypot(point.x - a.x, point.y - a.y);
  }
  const t = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / length2, 0, 1);
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

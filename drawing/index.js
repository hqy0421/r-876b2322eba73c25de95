import { box, edgeCells, inflate, touches } from './geometry.js';
import { inkDistance } from './primitives.js';

const BIN_SIZE = 384;

function binKey(col, row) {
  return row + ':' + col;
}

function binsFor(rect) {
  const { colFrom, colTo, rowFrom, rowTo } = edgeCells(rect, BIN_SIZE);
  const keys = [];
  for (let row = rowFrom; row <= rowTo; row += 1) {
    for (let col = colFrom; col <= colTo; col += 1) {
      keys.push(binKey(col, row));
    }
  }
  return keys;
}

export class DrawingIndex {
  constructor(objects) {
    this.objects = objects;
    this.bins = new Map();
    this.byId = new Map();
    this.widest = 0;
    objects.forEach((object, order) => {
      this.byId.set(object.id, object);
      this.widest = Math.max(this.widest, object.width ?? 0);
      for (const key of binsFor(object.bounds)) {
        const bin = this.bins.get(key);
        if (bin) {
          bin.push(order);
        } else {
          this.bins.set(key, [order]);
        }
      }
    });
  }

  get(id) {
    return this.byId.get(id) ?? null;
  }

  candidates(rect) {
    const found = new Set();
    for (const key of binsFor(rect)) {
      for (const order of this.bins.get(key) ?? []) {
        found.add(order);
      }
    }
    return [...found].sort((left, right) => left - right)
      .map(order => this.objects[order])
      .filter(object => touches(rect, object.bounds));
  }

  pick(point, tolerance, layers) {
    const area = inflate(box(point.x, point.y, 0, 0), tolerance + this.widest / 2);
    let best = null;
    let bestDistance = tolerance;
    for (const object of this.candidates(area)) {
      const layer = layers.get(object.layer);
      if (!layer?.visible || layer.opacity === 0) {
        continue;
      }
      const distance = inkDistance(object, point, tolerance);
      if (distance <= bestDistance) {
        best = object;
        bestDistance = distance;
      }
    }
    return best;
  }
}

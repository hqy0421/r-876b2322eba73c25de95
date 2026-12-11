import { box, centerOf, clamp, intersection } from '../drawing/geometry.js';

const MIN_ZOOM = 0.055;
const MAX_ZOOM = 4;

export class Camera {
  constructor(paper) {
    this.paper = paper;
    this.center = centerOf(paper);
    this.zoom = 1;
    this.width = 1;
    this.height = 1;
    this.ratio = 1;
    this.mode = 'fit';
  }

  resize(width, height, ratio) {
    const next = [Math.max(1, width), Math.max(1, height), clamp(ratio, 1, 3)];
    if (next[0] === this.width && next[1] === this.height && next[2] === this.ratio) {
      return false;
    }
    [this.width, this.height, this.ratio] = next;
    if (this.mode === 'fit') {
      this.fit();
    }
    return true;
  }

  fit() {
    this.center = centerOf(this.paper);
    this.zoom = clamp(Math.min(
      (this.width - 48) / this.paper.width,
      (this.height - 48) / this.paper.height
    ), MIN_ZOOM, MAX_ZOOM);
    this.mode = 'fit';
  }

  focus(point, zoom = this.zoom) {
    this.center = this.constrain(point);
    this.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    this.mode = 'field';
  }

  pan(dx, dy) {
    this.focus({
      x: this.center.x - dx / this.zoom,
      y: this.center.y - dy / this.zoom
    });
  }

  zoomAt(point, factor) {
    const anchor = this.toWorld(point);
    const zoom = clamp(this.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    this.focus({
      x: anchor.x - (point.x - this.width / 2) / zoom,
      y: anchor.y - (point.y - this.height / 2) / zoom
    }, zoom);
  }

  constrain(point) {
    return {
      x: clamp(point.x, this.paper.x, this.paper.x + this.paper.width),
      y: clamp(point.y, this.paper.y, this.paper.y + this.paper.height)
    };
  }

  midpoint() {
    return { x: this.width / 2, y: this.height / 2 };
  }

  toWorld(point) {
    return {
      x: this.center.x + (point.x - this.width / 2) / this.zoom,
      y: this.center.y + (point.y - this.height / 2) / this.zoom
    };
  }

  toScreen(point) {
    return {
      x: this.width / 2 + (point.x - this.center.x) * this.zoom,
      y: this.height / 2 + (point.y - this.center.y) * this.zoom
    };
  }

  fromWorldRect(rect) {
    const point = this.toScreen(rect);
    return box(point.x, point.y, rect.width * this.zoom, rect.height * this.zoom);
  }

  viewport() {
    const topLeft = this.toWorld({ x: 0, y: 0 });
    return box(topLeft.x, topLeft.y, this.width / this.zoom, this.height / this.zoom);
  }

  visiblePaper() {
    return intersection(this.viewport(), this.paper);
  }

  snapshot() {
    return {
      center: { ...this.center },
      zoom: this.zoom,
      width: this.width,
      height: this.height,
      ratio: this.ratio,
      mode: this.mode,
      viewport: this.viewport()
    };
  }
}

export function chooseRuler(zoom, width = 112) {
  const ideal = width / zoom;
  const power = 10 ** Math.floor(Math.log10(ideal));
  const step = [5, 2, 1].find(value => value * power <= ideal) ?? 1;
  return { units: step * power, pixels: step * power * zoom };
}

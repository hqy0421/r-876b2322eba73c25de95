import { encloses } from '../drawing/geometry.js';

export class Measurement {
  constructor() {
    this.enabled = false;
    this.first = null;
    this.second = null;
    this.pointer = null;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.pointer = null;
    }
    return this.enabled;
  }

  clear() {
    this.first = null;
    this.second = null;
    this.pointer = null;
  }

  place(point, paper) {
    if (!this.enabled || !encloses(paper, point)) {
      return false;
    }
    if (!this.first || this.second) {
      this.first = point;
      this.second = null;
    } else {
      this.second = point;
      this.pointer = null;
    }
    return true;
  }

  hover(point, paper) {
    if (!this.enabled || !this.first || this.second) {
      return false;
    }
    const next = point && encloses(paper, point) ? point : null;
    if (!next && !this.pointer) {
      return false;
    }
    this.pointer = next;
    return true;
  }

  segment() {
    const end = this.second ?? this.pointer;
    if (!this.first || !end) {
      return null;
    }
    return {
      from: this.first,
      to: end,
      complete: Boolean(this.second),
      distance: Math.hypot(end.x - this.first.x, end.y - this.first.y)
    };
  }

  describe() {
    const segment = this.segment();
    if (segment) {
      const prefix = segment.complete ? '已测 ' : '暂测 ';
      return prefix + segment.distance.toFixed(1) + ' 图面单位';
    }
    if (this.enabled) {
      return this.first ? '落定第二点' : '落定第一点';
    }
    return '未启用测距';
  }
}

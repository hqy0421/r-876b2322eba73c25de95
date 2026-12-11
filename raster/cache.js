import { fallbackTileKey, levelIndex } from './grid.js';

export class TileCache {
  constructor(budget) {
    this.budget = budget;
    this.entries = new Map();
    this.bytes = 0;
    this.highWater = 0;
    this.evictions = 0;
  }

  has(key) {
    return this.entries.has(key);
  }

  lookup(key) {
    const tile = this.entries.get(key);
    if (!tile) {
      return null;
    }
    this.entries.delete(key);
    this.entries.set(key, tile);
    return tile;
  }

  peek(key) {
    return this.entries.get(key) ?? null;
  }

  // 为尚未成图的当前档块寻找同格、同版次的已驻留块：
  // 按与当前档的距离从近到远搜索，同距离时粗档优先（缩小场景更省内存）；
  // 跨版次（换卷、改图后）的旧块不得作为兜底，避免呈现过期线图。
  findFallback(task, levels) {
    const current = levelIndex(task.level);
    for (let distance = 1; distance < levels.length; distance += 1) {
      const coarser = current - distance;
      if (coarser >= 0) {
        const key = fallbackTileKey(task, levels[coarser], task.edition);
        const entry = key && this.entries.get(key);
        if (entry) {
          return { entry, key, level: levels[coarser] };
        }
      }
      const finer = current + distance;
      if (finer < levels.length) {
        const key = fallbackTileKey(task, levels[finer], task.edition);
        const entry = key && this.entries.get(key);
        if (entry) {
          return { entry, key, level: levels[finer] };
        }
      }
    }
    return null;
  }

  retain(task, surface) {
    this.remove(task.key, false);
    if (task.bytes > this.budget) {
      surface.release();
      return false;
    }
    this.evictTo(this.budget - task.bytes);
    this.entries.set(task.key, { ...task, surface });
    this.bytes += task.bytes;
    this.highWater = Math.max(this.bytes, this.highWater);
    return true;
  }

  remove(key, countEviction) {
    const entry = this.entries.get(key);
    if (!entry) {
      return;
    }
    entry.surface.release();
    this.entries.delete(key);
    this.bytes -= entry.bytes;
    if (countEviction) {
      this.evictions += 1;
    }
  }

  evictTo(bytes) {
    for (const key of this.entries.keys()) {
      if (this.bytes <= bytes) {
        break;
      }
      this.remove(key, true);
    }
  }

  resizeBudget(bytes) {
    this.budget = bytes;
    this.evictTo(bytes);
  }

  clear() {
    for (const key of this.entries.keys()) {
      this.remove(key, false);
    }
  }

  report() {
    return {
      count: this.entries.size,
      bytes: this.bytes,
      budget: this.budget,
      peak: this.highWater,
      evictions: this.evictions
    };
  }
}

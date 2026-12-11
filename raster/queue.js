export class RasterQueue {
  constructor() {
    this.pending = new Map();
    this.active = new Set();
  }

  reconcile(tasks, cache) {
    this.active = new Set(tasks.map(task => task.key));
    for (const task of tasks) {
      if (cache.has(task.key)) {
        cache.lookup(task.key);
        this.pending.delete(task.key);
      } else if (!this.pending.has(task.key)) {
        this.pending.set(task.key, task);
      }
    }
  }

  take(count) {
    const batch = [];
    for (const [key, task] of this.pending) {
      this.pending.delete(key);
      batch.push({ task, current: this.active.has(key) });
      if (batch.length >= count) {
        break;
      }
    }
    return batch;
  }

  clear() {
    this.pending.clear();
    this.active.clear();
  }

  get size() {
    return this.pending.size;
  }
}

function watchLongTasks(sink) {
  if (typeof PerformanceObserver !== 'function'
      || !PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    return null;
  }
  const observer = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      sink({
        startMs: entry.startTime,
        durationMs: entry.duration,
        category: entry.name
      });
    }
  });
  observer.observe({ type: 'longtask', buffered: false });
  return observer;
}

function limitHistory(history, count) {
  if (history.length > count) {
    history.splice(0, history.length - count);
  }
}

function quantile(values, fraction) {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(fraction * sorted.length) - 1];
}

export class FrameLog {
  constructor(onFrame) {
    this.onFrame = onFrame;
    this.recent = [];
    this.longTasks = [];
    this.total = 0;
    this.last = null;
    this.observer = watchLongTasks(record => {
      this.longTasks.push(record);
      limitHistory(this.longTasks, 60);
    });
  }

  frame(value) {
    this.total += 1;
    const record = {
      sequence: this.total,
      intervalMs: this.last ? value.timestamp - this.last.timestamp : null,
      ...value
    };
    this.last = record;
    this.recent.push(record);
    limitHistory(this.recent, 100);
    if (this.total % 12 === 1 && typeof performance.mark === 'function') {
      performance.clearMarks('raster-tile-press:frame');
      performance.mark('raster-tile-press:frame', { detail: { sequence: this.total } });
    }
    this.onFrame(record);
  }

  window(count = 18) {
    const frames = this.recent.slice(-count);
    const time = frames[0]?.timestamp ?? 0;
    const ms = frames.map(frame => frame.workMs);
    const visible = frames.at(-1)?.visible ?? 0;
    return {
      frames,
      longTasks: this.longTasks.filter(task => task.startMs >= time),
      summary: {
        count: frames.length,
        workMedianMs: quantile(ms, 0.5),
        workP90Ms: quantile(ms, 0.9),
        newlyDrawn: frames.reduce((sum, frame) => sum + frame.tiles.length, 0),
        fromOtherViews: frames.reduce((sum, frame) => sum + frame.tiles.filter(tile => !tile.current).length, 0),
        displayed: visible
      }
    };
  }

  destroy() {
    this.observer?.disconnect();
    this.recent.length = 0;
    this.longTasks.length = 0;
  }
}

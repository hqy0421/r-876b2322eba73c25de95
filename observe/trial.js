const LABELS = { cold: '冷样', warm: '暖样' };

export function frameSample(frame, trail) {
  if (!frame) {
    return null;
  }
  return {
    frame: frame.sequence,
    reason: frame.reason,
    drawing: frame.drawing,
    edition: frame.edition,
    backend: frame.backend,
    level: frame.level,
    needed: frame.needed,
    displayed: frame.visible,
    queued: frame.pending,
    cache: frame.cache,
    canvasBytes: frame.stageBytes,
    camera: frame.camera,
    trail
  };
}

function readableDelta(next, previous) {
  if (typeof next !== 'number' || typeof previous !== 'number') {
    return null;
  }
  return next - previous;
}

export function compareSamples(cold, warm) {
  if (!cold || !warm) {
    return { status: 'waiting', notes: ['分别记录冷样与暖样后可对照'] };
  }
  const notes = [];
  if (cold.drawing !== warm.drawing) {
    notes.push('两条记录来自不同纸样');
  }
  if (warm.frame === cold.frame) {
    notes.push('两条记录引用了同一帧');
  }
  if (notes.length) {
    return { status: 'incompatible', notes };
  }
  return {
    status: 'comparable',
    notes: ['可对照'],
    medianMs: readableDelta(warm.trail.summary.workMedianMs, cold.trail.summary.workMedianMs),
    newTiles: readableDelta(warm.trail.summary.newlyDrawn, cold.trail.summary.newlyDrawn),
    retainedBytes: readableDelta(warm.cache.bytes, cold.cache.bytes)
  };
}

export class TrialBook {
  constructor() {
    this.slots = { cold: null, warm: null };
    this.savedFrame = null;
  }

  record(kind, log) {
    const sample = frameSample(log.last, log.window());
    if (!sample) {
      return null;
    }
    if (kind === 'frame') {
      this.savedFrame = sample;
      return { sample, message: '已记录帧 #' + sample.frame };
    }
    if (!Object.hasOwn(this.slots, kind)) {
      return null;
    }
    this.slots[kind] = sample;
    return { sample, message: '已记录' + LABELS[kind] + ' #' + sample.frame };
  }

  comparison() {
    return compareSamples(this.slots.cold, this.slots.warm);
  }

  packet() {
    return {
      format: 'raster-tile-press/frames-1',
      savedFrame: this.savedFrame,
      trials: { ...this.slots },
      comparison: this.comparison()
    };
  }
}

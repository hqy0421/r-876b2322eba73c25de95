import { composite } from './compositor.js';
import { coveringTiles, rasterLevel } from './grid.js';
import { paintTile } from './ink.js';
import { RasterQueue } from './queue.js';
import { newSurface, resizeStage } from './surface.js';
import { TileCache } from './cache.js';

const BATCH_SIZE = 8;
const MIB = 1024 * 1024;

export class RasterEngine {
  constructor(canvas, camera, drawing, observer, getOverlay) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: false, willReadFrequently: false });
    this.camera = camera;
    this.drawing = drawing;
    this.observer = observer;
    this.getOverlay = getOverlay;
    this.cache = new TileCache(48 * MIB);
    this.queue = new RasterQueue();
    this.tasks = [];
    this.backend = 'auto';
    this.activeBackend = null;
    this.frameHandle = null;
    this.needsCoverage = true;
    this.reason = '开卷';
    this.frame = timestamp => this.draw(timestamp);
  }

  request(reason, coverage = false) {
    this.reason = reason;
    this.needsCoverage ||= coverage;
    if (this.frameHandle === null) {
      this.frameHandle = requestAnimationFrame(this.frame);
    }
  }

  invalidate(reason) {
    this.cache.clear();
    this.queue.clear();
    this.request(reason, true);
  }

  setDrawing(drawing, camera) {
    this.drawing = drawing;
    this.camera = camera;
    this.invalidate('换卷');
  }

  setBackend(backend) {
    if (this.backend !== backend) {
      this.backend = backend;
      this.activeBackend = null;
      this.invalidate('换栅格后端');
    }
  }

  setBudget(mib) {
    this.cache.resizeBudget(mib * MIB);
    this.request('设置驻留容量', true);
  }

  resize() {
    resizeStage(this.canvas, this.camera);
    this.request('视窗尺寸', true);
  }

  cover() {
    const level = rasterLevel(this.camera.zoom, this.camera.ratio);
    this.tasks = coveringTiles(this.camera.viewport(), this.drawing.paper, level, this.drawing.edition);
    this.queue.reconcile(this.tasks, this.cache);
    this.needsCoverage = false;
  }

  raster(timestamp) {
    const started = performance.now();
    const work = this.queue.take(BATCH_SIZE);
    const tiles = [];
    for (const { task, current } of work) {
      const start = performance.now();
      const surface = newSurface(task.pixels, task.pixels, this.backend);
      const objects = paintTile(surface, task, this.drawing);
      const retained = this.cache.retain(task, surface);
      this.activeBackend = surface.backend;
      tiles.push({
        key: task.key,
        col: task.col,
        row: task.row,
        level: task.level,
        current,
        objects,
        retained,
        ms: performance.now() - start
      });
    }
    return { timestamp, tiles, rasterMs: performance.now() - started };
  }

  draw(timestamp) {
    this.frameHandle = null;
    const start = performance.now();
    if (this.needsCoverage) {
      this.cover();
    }
    const work = this.raster(timestamp);
    const formed = performance.now();
    const composition = composite(
      this.context, this.camera, this.drawing.paper, this.tasks, this.cache, this.getOverlay()
    );
    const end = performance.now();
    const fallbackCount = composition.fallback.length;
    const missingCount = composition.missing.length;
    const transition = fallbackCount > 0 || missingCount > 0 || this.queue.size > 0;
    this.observer.frame({
      ...work,
      reason: this.reason,
      backend: this.activeBackend,
      requestedBackend: this.backend,
      edition: this.drawing.edition,
      drawing: this.drawing.id,
      paper: { ...this.drawing.paper },
      level: this.tasks[0]?.level ?? null,
      needed: this.tasks.length,
      visible: composition.count,
      drawn: composition.drawn,
      fallback: composition.fallback,
      missing: composition.missing,
      fallbackCount,
      missingCount,
      // complete：当前视野全部由当前档块成图，可用于判定新档是否成图；
      // transition：仍含旧档兜底块、空块或待绘队列，只代表过渡画面。
      frameState: transition ? 'transition' : 'complete',
      pending: this.queue.size,
      stageBytes: composition.stageBytes,
      cache: this.cache.report(),
      compositeMs: end - formed,
      workMs: end - start,
      camera: this.camera.snapshot()
    });

    if (this.queue.size > 0 && this.frameHandle === null) {
      this.frameHandle = requestAnimationFrame(this.frame);
    }
  }

  destroy() {
    if (this.frameHandle !== null) {
      cancelAnimationFrame(this.frameHandle);
    }
    this.frameHandle = null;
    this.queue.clear();
    this.cache.clear();
  }
}

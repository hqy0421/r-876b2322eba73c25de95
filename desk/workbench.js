import { createSpecimen } from '../drawing/catalog.js';
import { Drawing } from '../drawing/document.js';
import { encloses } from '../drawing/geometry.js';
import { shapeReference } from '../drawing/primitives.js';
import { FrameLog } from '../observe/timing.js';
import { TrialBook } from '../observe/trial.js';
import { currentDraft, ProofJobs } from '../proof/jobs.js';
import { planProof } from '../proof/plan.js';
import { printProof } from '../proof/press.js';
import { basename, jsonBlob, makeReceipt, saveBlob } from '../proof/receipt.js';
import { RasterEngine } from '../raster/engine.js';
import { Camera } from '../view/camera.js';
import { Measurement } from '../view/measurement.js';
import { connectPointer } from '../view/pointer.js';
import { element } from './elements.js';
import { FrameMonitor } from './frame-monitor.js';
import { Navigator } from './navigator.js';
import { ProofTray } from './proof-tray.js';
import { sidebarLayout, renderFrame, renderLayers, renderPlan, renderTrials } from './sidebar.js';
import { renderCamera, renderSelection, renderSheet, stageLayout } from './stage.js';

export class Workbench {
  constructor(host) {
    this.stage = stageLayout();
    this.side = sidebarLayout();
    this.layout = element('main', { className: 'desk' }, [this.stage.root, this.side.root]);
    host.append(this.layout);
    this.drawing = new Drawing(createSpecimen(this.side.specimen.value));
    this.camera = new Camera(this.drawing.paper);
    this.measurement = new Measurement();
    this.trials = new TrialBook();
    this.log = new FrameLog(frame => {
      renderFrame(this.side, frame);
      this.monitor.refresh(this.drawing.paper);
    });
    this.monitor = new FrameMonitor(this.log);
    this.navigator = new Navigator(point => {
      this.camera.focus(point);
      this.cameraChanged('定位图');
    });
    this.jobs = new ProofJobs();
    this.tray = new ProofTray(this.jobs);
    this.side.root.append(this.navigator.root, this.monitor.root, this.tray.root);
    this.selectedId = null;
    this.guide = false;
    this.receipt = null;
    this.printing = false;
    this.engine = new RasterEngine(
      this.stage.canvas, this.camera, this.drawing, this.log, () => this.overlay()
    );
    this.events = new AbortController();
    this.bind();
    this.showDrawing();
    this.resize();
    renderTrials(this.side, this.trials);
  }

  bind() {
    const { signal } = this.events;
    const controls = this.commands();
    this.layout.addEventListener('click', event => {
      const control = event.target.closest('[data-action]');
      if (control && Object.hasOwn(controls, control.dataset.action)) {
        controls[control.dataset.action](control);
      }
    }, { signal });
    this.layout.addEventListener('change', event => this.change(event.target), { signal });

    connectPointer(this.stage.canvas, {
      place: point => this.place(point),
      hover: point => this.hover(point),
      zoom: (point, factor) => this.zoom(point, factor),
      pan: (x, y) => this.pan(x, y),
      cancel: () => this.clearMarks()
    }, signal);

    this.sizeObserver = new ResizeObserver(() => this.resize());
    this.sizeObserver.observe(this.stage.wrap);
    window.addEventListener('resize', () => this.resize(), { signal });
  }

  commands() {
    return {
      fit: () => this.fit(),
      'zoom-out': () => this.zoom(null, 1 / 1.35),
      'zoom-in': () => this.zoom(null, 1.35),
      station: control => this.goToStation(control.dataset.station),
      'select-active': () => this.selectPrimary(),
      nudge: () => this.nudge(),
      undo: () => this.undo(),
      measure: () => this.toggleMeasurement(),
      'clear-measure': () => this.clearMeasure(),
      guide: control => this.toggleGuide(control),
      print: () => this.print(),
      receipt: () => this.saveReceipt(),
      'sample-frame': () => this.saveSample('frame'),
      'sample-cold': () => this.saveSample('cold'),
      'sample-warm': () => this.saveSample('warm'),
      trace: () => this.saveTrace()
    };
  }

  change(input) {
    const layer = input.dataset.layer;
    const attribute = input.dataset.attribute;
    if (layer && attribute === 'visible') {
      this.changeLayer(layer, { visible: input.checked });
    } else if (layer && attribute === 'opacity') {
      this.changeLayer(layer, { opacity: Number(input.value) });
    } else if (input === this.side.specimen) {
      this.open(input.value);
    } else if (input === this.side.raster.backend) {
      this.engine.setBackend(input.value);
    } else if (input === this.side.raster.budget) {
      this.engine.setBudget(Number(input.value));
    } else if ([this.side.paper.stock, this.side.paper.scope, this.side.paper.density].includes(input)) {
      this.updatePlan();
      if (this.guide) {
        this.engine.request('调整出纸设定');
      }
    }
  }

  open(id) {
    this.drawing = new Drawing(createSpecimen(id));
    this.camera = new Camera(this.drawing.paper);
    this.selectedId = null;
    this.measurement.clear();
    this.engine.setDrawing(this.drawing, this.camera);
    this.showDrawing();
    this.resize();
  }

  showDrawing() {
    renderSheet(this.stage, this.drawing);
    renderLayers(this.side, this.drawing);
    this.showCamera();
    this.showSelection();
  }

  selection() {
    const found = this.drawing.index.get(this.selectedId);
    return found && this.drawing.layers.get(found.layer).visible ? found : null;
  }

  config() {
    return {
      stock: this.side.paper.stock.value,
      scope: this.side.paper.scope.value,
      density: Number(this.side.paper.density.value)
    };
  }

  updatePlan() {
    this.proof = planProof(this.drawing, this.camera, this.config(), this.selection());
    renderPlan(this.side, this.proof);
    this.tray.refresh(this.draft());
  }

  draft() {
    return currentDraft(this.drawing, this.proof, this.selection());
  }

  overlay() {
    return {
      selected: this.selection(),
      plan: this.guide ? this.proof : null,
      measurement: this.measurement
    };
  }

  resize() {
    const rect = this.stage.wrap.getBoundingClientRect();
    if (this.camera.resize(rect.width, rect.height, window.devicePixelRatio)) {
      this.showCamera();
      this.engine.resize();
    }
  }

  showCamera() {
    renderCamera(this.stage, this.camera, this.drawing);
    this.navigator.refresh(this.drawing, this.camera);
    this.updatePlan();
  }

  showSelection() {
    renderSelection(this.stage, this.selection(), this.drawing, this.measurement);
    this.updatePlan();
  }

  fit() {
    this.camera.fit();
    this.cameraChanged('适配全卷');
  }

  zoom(point, factor) {
    this.camera.zoomAt(point ?? this.camera.midpoint(), factor);
    this.cameraChanged('缩放');
  }

  pan(x, y) {
    this.camera.pan(x, y);
    this.cameraChanged('平移');
  }

  goToStation(id) {
    const found = this.drawing.specimen.stations.find(station => station.id === id);
    if (found) {
      this.camera.focus(found, 0.75);
      this.cameraChanged('工位 ' + found.title);
    }
  }

  cameraChanged(reason) {
    this.showCamera();
    this.engine.request(reason, true);
  }

  place(screenPoint) {
    const point = this.camera.toWorld(screenPoint);
    if (this.measurement.enabled) {
      if (this.measurement.place(point, this.drawing.paper)) {
        this.showSelection();
        this.engine.request('落定测点');
      }
      return;
    }
    const tolerance = 5 / this.camera.zoom;
    const found = encloses(this.drawing.paper, point)
      ? this.drawing.index.pick(point, tolerance, this.drawing.layers)
      : null;
    this.selectedId = found?.id ?? null;
    this.showSelection();
    this.engine.request('纸面选线');
  }

  hover(screenPoint) {
    if (this.measurement.hover(screenPoint && this.camera.toWorld(screenPoint), this.drawing.paper)) {
      this.stage.selectionNote.textContent = this.measurement.describe();
      this.engine.request('测点预览');
    }
  }

  selectPrimary() {
    const object = this.drawing.index.get(this.drawing.specimen.primaryObject);
    if (object) {
      this.selectedId = object.id;
      this.camera.focus(shapeReference(object), 0.9);
      this.showSelection();
      this.cameraChanged('定位活动线');
    }
  }

  clearMarks() {
    this.selectedId = null;
    this.clearMeasure();
  }

  clearMeasure() {
    this.measurement.clear();
    this.showSelection();
    this.engine.request('清除测距');
  }

  toggleMeasurement() {
    this.measurement.toggle();
    this.showSelection();
    this.engine.request('测距模式');
  }

  changedDrawing() {
    this.showCamera();
    this.showSelection();
    this.engine.invalidate(this.drawing.lastChange);
  }

  nudge() {
    const object = this.selection();
    if (object && this.drawing.move(object.id, 320, 0)) {
      this.changedDrawing();
    }
  }

  undo() {
    if (this.drawing.undo()) {
      renderLayers(this.side, this.drawing);
      this.changedDrawing();
    }
  }

  changeLayer(layer, changes) {
    if (this.drawing.changeLayer(layer, changes)) {
      this.changedDrawing();
    }
  }

  toggleGuide(control) {
    this.guide = !this.guide;
    control.setAttribute('aria-pressed', String(this.guide));
    this.engine.request('出纸框线');
  }

  async print() {
    if (this.printing) {
      return;
    }
    this.printing = true;
    const control = this.side.root.querySelector('[data-action=print]');
    control.disabled = true;
    const { status } = this.side.paper;
    status.textContent = '正在拼版与编码';
    const job = this.proof;
    const sheet = this.drawing.snapshot();
    try {
      const result = await printProof(sheet, job);
      const name = basename(sheet, job) + '.png';
      saveBlob(result.blob, name);
      this.receipt = makeReceipt(this.drawing.snapshot(), job, result, this.selection());
      this.tray.append(result.blob, this.receipt, name, this.draft());
      this.side.root.querySelector('[data-action=receipt]').disabled = false;
      status.textContent = '已生成 ' + job.width + ' × ' + job.height + ' PNG';
    } catch (error) {
      status.textContent = '未生成印样。' + error.message;
    } finally {
      this.printing = false;
      control.disabled = false;
    }
  }

  saveReceipt() {
    if (this.receipt) {
      const name = this.receipt.image.name.replace(/\.png$/, '-proof.json');
      saveBlob(jsonBlob(this.receipt), name);
    }
  }

  saveSample(kind) {
    const saved = this.trials.record(kind, this.log);
    if (saved) {
      this.side.raster.status.textContent = saved.message;
      this.side.root.querySelector('[data-action=trace]').disabled = false;
      renderTrials(this.side, this.trials);
    }
  }

  saveTrace() {
    saveBlob(jsonBlob(this.trials.packet()), 'raster-frames.json');
  }

  destroy() {
    this.events.abort();
    this.sizeObserver.disconnect();
    this.engine.destroy();
    this.log.destroy();
    this.jobs.dispose();
    this.layout.remove();
  }
}

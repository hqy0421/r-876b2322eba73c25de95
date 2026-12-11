import { box, centerOf } from './geometry.js';
import { DrawingIndex } from './index.js';
import { translatedWithin } from './primitives.js';

function layersById(layers) {
  return new Map(layers.map(layer => [layer.id, {
    ...layer,
    visible: layer.visible ?? true,
    opacity: layer.opacity ?? 1
  }]));
}

export class Drawing {
  constructor(specimen) {
    this.specimen = specimen;
    this.id = specimen.id;
    this.edition = 1;
    this.paper = box(0, 0, specimen.width, specimen.height);
    this.layers = layersById(specimen.layers);
    this.objects = specimen.objects;
    this.index = new DrawingIndex(this.objects);
    this.lastChange = '开卷';
    this.undoItems = [];
  }

  get paperCenter() {
    return centerOf(this.paper);
  }

  move(id, dx, dy) {
    const object = this.index.get(id);
    if (!object?.editable) {
      return false;
    }
    const next = translatedWithin(object, dx, dy, this.paper);
    if (next === object) {
      return false;
    }
    this.undoItems.push({ kind: 'objects', value: this.objects, title: object.title });
    this.objects = this.objects.map(item => item.id === id ? next : item);
    this.index = new DrawingIndex(this.objects);
    this.changed('移动 ' + object.title);
    return true;
  }

  changeLayer(id, changes) {
    const current = this.layers.get(id);
    if (!current) {
      return false;
    }
    const next = { ...current, ...changes };
    if (current.opacity === next.opacity && current.visible === next.visible) {
      return false;
    }
    this.undoItems.push({ kind: 'layers', value: this.layers, title: current.title });
    this.layers = new Map(this.layers).set(id, next);
    this.changed('调整 ' + current.title);
    return true;
  }

  changed(description) {
    this.edition += 1;
    this.lastChange = description;
    if (this.undoItems.length > 24) {
      this.undoItems.shift();
    }
  }

  undo() {
    const item = this.undoItems.pop();
    if (!item) {
      return false;
    }
    if (item.kind === 'objects') {
      this.objects = item.value;
      this.index = new DrawingIndex(this.objects);
    } else {
      this.layers = item.value;
    }
    this.changed('撤销 ' + item.title);
    return true;
  }

  snapshot() {
    return {
      id: this.id,
      title: this.specimen.title,
      edition: this.edition,
      paper: this.paper,
      millimeters: this.specimen.millimeters,
      objects: this.objects,
      index: this.index,
      layers: this.layers
    };
  }
}

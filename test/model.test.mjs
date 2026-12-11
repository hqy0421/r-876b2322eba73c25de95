import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpecimen } from '../drawing/catalog.js';
import { Drawing } from '../drawing/document.js';
import { box, intersection } from '../drawing/geometry.js';
import { Camera, chooseRuler } from '../view/camera.js';
import { Measurement } from '../view/measurement.js';

test('both engineering specimens have distinct local paper and stations', () => {
  const hall = createSpecimen('exchange');
  const gallery = createSpecimen('gallery');
  assert.ok(hall.objects.length > 2000);
  assert.ok(gallery.objects.length > 1200);
  assert.notEqual(hall.width, gallery.width);
  assert.notEqual(hall.stations[1].id, gallery.stations[1].id);
});

test('moving and undoing a drawing preserves the captured edition', () => {
  const document = new Drawing(createSpecimen('exchange'));
  const snapshot = document.snapshot();
  const id = document.specimen.primaryObject;
  assert.equal(document.move(id, 320, 0), true);
  assert.equal(document.index.get(id).bounds.x, 3100);
  assert.equal(snapshot.index.get(id).bounds.x, 2780);
  assert.equal(document.undo(), true);
  assert.equal(document.index.get(id).bounds.x, 2780);
  assert.equal(document.edition, 3);
});

test('layer changes use a new map and respect undo', () => {
  const document = new Drawing(createSpecimen('exchange'));
  const original = document.snapshot();
  assert.equal(document.changeLayer('review', { opacity: 0.5 }), true);
  assert.equal(document.layers.get('review').opacity, 0.5);
  assert.equal(original.layers.get('review').opacity, 1);
  assert.equal(document.changeLayer('review', { opacity: 0.5 }), false);
  assert.equal(document.undo(), true);
  assert.equal(document.layers.get('review').opacity, 1);
});

test('camera zoom keeps the cursor point anchored inside the paper', () => {
  const camera = new Camera(box(0, 0, 6000, 4000));
  camera.resize(890, 600, 2);
  const anchor = { x: 640, y: 480 };
  const before = camera.toWorld(anchor);
  camera.zoomAt(anchor, 1.6);
  const after = camera.toWorld(anchor);
  assert.ok(Math.abs(after.x - before.x) < 1e-8);
  assert.ok(Math.abs(after.y - before.y) < 1e-8);
  assert.ok(chooseRuler(camera.zoom).pixels <= 112);
  assert.deepEqual(intersection(box(0, 0, 1, 1), box(1, 1, 2, 2)), null);
});

test('distance reports a preview until a valid second point is set', () => {
  const measure = new Measurement();
  const area = box(0, 0, 1000, 1000);
  measure.toggle();
  assert.equal(measure.place({ x: 0, y: 0 }, area), true);
  assert.equal(measure.hover({ x: 3, y: 4 }, area), true);
  assert.equal(measure.segment().complete, false);
  assert.equal(measure.place({ x: 3000, y: 5 }, area), false);
  assert.equal(measure.place({ x: 3, y: 4 }, area), true);
  assert.equal(measure.segment().complete, true);
  assert.equal(measure.segment().distance, 5);
});

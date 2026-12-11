import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpecimen } from '../drawing/catalog.js';
import { Drawing } from '../drawing/document.js';
import { planProof } from '../proof/plan.js';
import { makeReceipt } from '../proof/receipt.js';
import { Camera } from '../view/camera.js';

test('whole drawing fits centered on a tall sheet', () => {
  const drawing = new Drawing(createSpecimen('exchange'));
  const camera = new Camera(drawing.paper);
  camera.resize(900, 600, 1);
  const plan = planProof(drawing, camera, { stock: 'portrait', scope: 'drawing', density: 4 }, null);
  assert.deepEqual(plan.crop, drawing.paper);
  assert.equal(plan.width, 800);
  assert.equal(plan.height, 1200);
  assert.ok(plan.marginY > 0 && plan.marginX === 0);
});

test('selected proof contains selected center and a clipped paper rectangle', () => {
  const drawing = new Drawing(createSpecimen('exchange'));
  const camera = new Camera(drawing.paper);
  const selected = drawing.index.get(drawing.specimen.primaryObject);
  const plan = planProof(drawing, camera, { stock: 'field', scope: 'object', density: 16 }, selected);
  assert.equal(plan.width, 4000);
  assert.equal(plan.bytes, plan.width * plan.height * 4);
  assert.ok(plan.crop.x <= selected.bounds.x);
  assert.equal(plan.requestedObject, selected.id);
  assert.equal(plan.reduced, true);
});

test('receipt describes provided proof dimensions and work', () => {
  const drawing = new Drawing(createSpecimen('gallery'));
  const camera = new Camera(drawing.paper);
  const plan = planProof(drawing, camera, { stock: 'field', scope: 'drawing', density: 4 }, null);
  const result = { blob: new Blob(['png']), rasterWork: {
    objects: 1500,
    paintMs: 2,
    encodeWaitMs: 2,
    estimatedBytes: plan.bytes
  } };
  const receipt = makeReceipt(drawing.snapshot(), plan, result, null);
  assert.equal(receipt.image.name, 'press-gallery-r1-field.png');
  assert.equal(receipt.image.bytes, 3);
  assert.equal(receipt.ink.length, 4);
});

import { SPECIMENS } from '../drawing/catalog.js';
import { STOCKS, SCOPES } from '../proof/plan.js';
import { bytesText, comparisonFields, frameFields } from '../observe/format.js';
import { button, element, panel, readout, row, select, setReadout } from './elements.js';

function paperControls() {
  const stock = select('stock', '纸型', STOCKS.map(value => [value.id, value.title]));
  const scope = select('scope', '出样范围', SCOPES.map(value => [value.id, value.title]));
  const density = select('density', '像素密度', [[4, '4 px/mm'], [8, '8 px/mm'], [16, '16 px/mm']]);
  const plan = readout('paper-plan');
  const status = element('p', { className: 'notice', attrs: { id: 'print-status', role: 'status' } });
  return {
    stock: stock.control,
    scope: scope.control,
    density: density.control,
    plan,
    status,
    section: panel('纸面交付', 'proof-controls', [
      element('div', { className: 'field-grid' }, [stock.wrap, scope.wrap, density.wrap]),
      plan,
      row([
        button('框线', 'guide', { pressed: 'false' }),
        button('下载 PNG', 'print', { primary: true }),
        button('下载签样单', 'receipt', { disabled: true })
      ]),
      status
    ])
  };
}

function rasterControls() {
  const backend = select('backend', '栅格后端', [
    ['auto', '浏览器自动'],
    ['dom', 'HTML Canvas']
  ]);
  const budget = select('memory', '图块驻留上限', [
    [48, '48 MiB'],
    [24, '24 MiB'],
    [8, '8 MiB']
  ]);
  const counters = readout('frame-counts');
  const marker = element('p', { className: 'marker', attrs: { id: 'frame-marker' } });
  const status = element('p', { className: 'notice', attrs: { id: 'trace-status', role: 'status' } });
  return {
    backend: backend.control,
    budget: budget.control,
    counters,
    marker,
    status,
    section: panel('画面与图块', 'raster-controls', [
      element('div', { className: 'field-grid' }, [backend.wrap, budget.wrap]),
      marker,
      counters,
      row([button('记一帧', 'sample-frame'), button('下载采样', 'trace', { disabled: true })]),
      status
    ])
  };
}

function trialControls() {
  const result = readout('trial-result');
  const slots = readout('trial-slots');
  return {
    result,
    slots,
    section: panel('冷暖对照', 'trial-controls', [
      row([button('记冷样', 'sample-cold'), button('记暖样', 'sample-warm')]),
      slots,
      result
    ])
  };
}

export function sidebarLayout() {
  const specimen = select('specimen', '工程纸样', SPECIMENS.map(item => [item.id, item.title]));
  const layers = element('div', { attrs: { id: 'layer-controls' } });
  const raster = rasterControls();
  const paper = paperControls();
  const trial = trialControls();
  const root = element('aside', { className: 'sidebar', attrs: { 'aria-label': '纸样设置和结果' } }, [
    panel('纸样与图层', 'drawing-controls', [specimen.wrap, layers]),
    raster.section,
    paper.section,
    trial.section
  ]);
  return { root, specimen: specimen.control, layers, raster, paper, trial };
}

function layerRow(layer) {
  const toggle = element('input', {
    attrs: {
      type: 'checkbox',
      id: 'visibility-' + layer.id,
      checked: layer.visible
    },
    data: { layer: layer.id, attribute: 'visible' }
  });
  const swatch = element('span', {
    className: 'swatch',
    attrs: { 'aria-hidden': 'true' }
  });
  swatch.style.backgroundColor = layer.ink;
  const title = element('label', {
    className: 'layer-name',
    attrs: { for: toggle.id }
  }, [toggle, swatch, layer.title]);
  const opacity = element('select', {
    attrs: { 'aria-label': layer.title + '透明度' },
    data: { layer: layer.id, attribute: 'opacity' }
  });
  for (const value of [1, 0.5, 0.25]) {
    opacity.append(element('option', {
      text: Math.round(value * 100) + '%',
      attrs: { value, selected: value === layer.opacity }
    }));
  }
  return element('div', { className: 'layer-row' }, [title, opacity]);
}

export function renderLayers(sidebar, drawing) {
  sidebar.layers.replaceChildren(...[...drawing.layers.values()].map(layerRow));
}

export function renderPlan(sidebar, plan) {
  const crop = plan.crop;
  const location = Math.round(crop.x) + ', ' + Math.round(crop.y);
  const extent = Math.round(crop.width) + ' × ' + Math.round(crop.height);
  setReadout(sidebar.paper.plan, [
    ['纸面', plan.stock.width + ' × ' + plan.stock.height + ' mm'],
    ['图像', plan.width + ' × ' + plan.height + ' px'],
    ['图面裁域', location + ' / ' + extent + ' u'],
    ['拼版画布估计', bytesText(plan.bytes)],
    ...(plan.reduced ? [['密度', '按单边像素上限缩放']] : [])
  ]);
}

export function renderFrame(sidebar, frame) {
  const marker = sidebar.raster.marker;
  const backend = frame.backend === 'offscreen' ? 'OffscreenCanvas' : 'HTML Canvas';
  marker.textContent = '帧 ' + frame.sequence + ' · ' + backend + ' · ' + frame.reason;
  marker.dataset.sequence = String(frame.sequence);
  setReadout(sidebar.raster.counters, frameFields(frame));
}

function slotLabel(slot) {
  if (!slot) {
    return '空';
  }
  return '#' + slot.frame + ' · R' + slot.edition + ' · ' + slot.level + ' px/u';
}

export function renderTrials(sidebar, book) {
  setReadout(sidebar.trial.slots, [
    ['冷样', slotLabel(book.slots.cold)],
    ['暖样', slotLabel(book.slots.warm)]
  ]);
  setReadout(sidebar.trial.result, comparisonFields(book.comparison()));
}

import { button, element, readout, row, setReadout } from './elements.js';
import { percent } from '../observe/format.js';

function commandRibbon() {
  const fit = button('适配全卷', 'fit');
  const zoomOut = button('−', 'zoom-out', { ariaLabel: '缩小' });
  const zoomIn = button('+', 'zoom-in', { ariaLabel: '放大' });
  const stations = element('div', {
    className: 'stations',
    attrs: { id: 'station-list', 'aria-label': '图纸工位' }
  });
  const controls = element('div', { className: 'ribbon' }, [
    row([fit, zoomOut, zoomIn], { 'aria-label': '镜头' }),
    stations
  ]);
  return { controls, stations };
}

function information() {
  const sheet = element('div', { className: 'sheet-name' }, [
    element('h2', { attrs: { id: 'sheet-name' } }),
    element('p', { attrs: { id: 'sheet-description' } })
  ]);
  const status = element('dl', { className: 'view-state', attrs: { id: 'view-state' } });
  return { sheet, status };
}

function canvasElements() {
  const canvas = element('canvas', {
    attrs: {
      id: 'sheet-stage',
      tabindex: 0,
      'aria-label': '工程纸面。拖动平移，滚轮缩放，点击选线；方向键移动，正负号缩放'
    }
  });
  const wrap = element('div', { className: 'stage-wrap' }, [canvas]);
  return { canvas, wrap };
}

export function stageLayout() {
  const { controls, stations } = commandRibbon();
  const { sheet, status } = information();
  const { canvas, wrap } = canvasElements();
  const selected = readout('selection');
  const selectionNote = element('p', {
    className: 'selection-note',
    attrs: { id: 'measurement-readout', 'aria-live': 'polite' }
  });
  const tools = row([
    button('定位活动线', 'select-active'),
    button('右移 320', 'nudge'),
    button('撤销', 'undo'),
    button('测距', 'measure', { pressed: 'false' }),
    button('清除测距', 'clear-measure')
  ], { 'aria-label': '纸面调整' });
  const statusLine = element('div', { className: 'view-summary' }, [sheet, status]);
  const editBar = element('div', { className: 'edit-bar' }, [
    tools,
    selected,
    selectionNote
  ]);
  const root = element('section', { className: 'work-surface', attrs: { 'aria-label': '工程纸面' } }, [
    statusLine,
    controls,
    wrap,
    editBar
  ]);
  return { root, canvas, wrap, stations, selected, status, selectionNote };
}

export function renderSheet(stage, drawing) {
  stage.root.querySelector('#sheet-name').textContent = drawing.specimen.title;
  stage.root.querySelector('#sheet-description').textContent = drawing.specimen.description;
  stage.stations.replaceChildren(...drawing.specimen.stations.map(station => {
    return button(station.title, 'station', { data: { station: station.id } });
  }));
}

export function renderCamera(stage, camera, drawing) {
  const status = [
    ['倍率', percent(camera.zoom)],
    ['中心', Math.round(camera.center.x) + ', ' + Math.round(camera.center.y)],
    ['图版', 'R' + drawing.edition]
  ];
  setReadout(stage.status, status);
}

export function renderSelection(stage, object, drawing, measure) {
  const layer = object && drawing.layers.get(object.layer);
  setReadout(stage.selected, object ? [
    ['选中', object.title],
    ['图层', layer.title],
    ['位置', Math.round(object.bounds.x) + ', ' + Math.round(object.bounds.y)]
  ] : [['选中', '无']]);
  stage.selectionNote.textContent = measure.describe();
  stage.root.querySelector('[data-action=nudge]').disabled = !object?.editable;
  stage.root.querySelector('[data-action=undo]').disabled = drawing.undoItems.length === 0;
  stage.root.querySelector('[data-action=measure]').setAttribute('aria-pressed', String(measure.enabled));
}

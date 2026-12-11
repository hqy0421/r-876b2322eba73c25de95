import { sampleReadyLabel, selectFrame, tileCoverage, timingRange } from '../observe/coverage.js';
import { msText } from '../observe/format.js';
import { element, panel, readout, setReadout } from './elements.js';

function describeCell(tile) {
  const coordinate = '(' + tile.col + ', ' + tile.row + ')';
  if (tile.fresh) {
    return coordinate + (tile.visible ? ' 新绘入屏 ' : ' 新绘未入屏 ') + msText(tile.time);
  }
  if (tile.fallback) {
    return coordinate + ' 旧档兜底（' + tile.fallbackLevel + ' px/u）';
  }
  if (tile.missing) {
    return coordinate + ' 无兜底空块';
  }
  return coordinate + (tile.visible ? ' 复用' : ' 未入屏');
}

function tileClass(tile) {
  if (tile.fresh && tile.visible) {
    return 'map-cell raster-new';
  }
  if (tile.fallback) {
    return 'map-cell raster-fallback';
  }
  if (tile.missing) {
    return 'map-cell raster-empty';
  }
  if (tile.visible) {
    return 'map-cell raster-retained';
  }
  return 'map-cell raster-empty';
}

function legend() {
  const items = [
    ['raster-new', '本帧新绘入屏'],
    ['raster-retained', '沿用已驻留图块'],
    ['raster-fallback', '旧档兜底区域'],
    ['raster-empty', '无兜底空块']
  ];
  return element('div', { className: 'raster-legend' }, items.map(([kind, caption]) => {
    return element('span', { className: kind, text: caption });
  }));
}

export class FrameMonitor {
  constructor(log) {
    this.log = log;
    this.chosen = null;
    this.paper = null;
    this.list = element('select', { attrs: { 'aria-label': '浏览帧', id: 'recent-frame' } });
    this.grid = element('div', { className: 'raster-map', attrs: { 'aria-label': '入屏图块坐标图' } });
    this.stats = readout('frame-map-stats');
    this.details = element('details', {}, [
      element('summary', { text: '展开入屏图块与近帧时序' }),
      this.list,
      this.grid,
      legend(),
      this.stats
    ]);
    this.root = panel('栅格记录', 'frame-monitor', [this.details]);
    this.details.addEventListener('toggle', () => this.refresh(this.paper));
    this.list.addEventListener('change', () => {
      this.chosen = this.list.value === 'latest' ? null : Number(this.list.value);
      this.refresh(this.paper);
    });
  }

  refresh(paper) {
    this.paper = paper;
    if (!this.details.open || !paper || !this.log.last) {
      return;
    }
    const shown = selectFrame(this.log, this.chosen);
    if (shown.sequence !== this.chosen && this.chosen !== null) {
      this.chosen = null;
    }
    const frames = this.log.recent.filter(record => record.drawing === shown.drawing).slice(-25);
    this.renderOptions(frames);
    const tiles = tileCoverage(shown, shown.paper);
    this.renderGrid(tiles);
    const [short, long] = timingRange(frames, 'workMs');
    setReadout(this.stats, [
      ['帧', '#' + shown.sequence + ' · ' + shown.reason],
      ['完成情况', sampleReadyLabel(shown)],
      ['图块原点', tiles ? tiles.startCol + ', ' + tiles.startRow : '—'],
      ['旧档兜底', tiles?.fallback ?? 0],
      ['无兜底空块', tiles?.missing ?? 0],
      ['非当前视野新绘', tiles?.foreign ?? 0],
      ['近帧工作范围', msText(short) + ' 至 ' + msText(long)]
    ]);
  }

  renderOptions(frames) {
    if (this.list.matches(':focus')) {
      return;
    }
    const latest = element('option', { text: '跟随最近帧', attrs: { value: 'latest' } });
    const options = [...frames].reverse().map(frame => element('option', {
      text: '#' + frame.sequence + ' · ' + frame.reason,
      attrs: { value: frame.sequence, selected: this.chosen === frame.sequence }
    }));
    this.list.replaceChildren(latest, ...options);
  }

  renderGrid(coverage) {
    if (!coverage) {
      this.grid.replaceChildren();
      return;
    }
    this.grid.style.gridTemplateColumns = 'repeat(' + coverage.cols + ', minmax(6px, 1fr))';
    this.grid.replaceChildren(...coverage.tiles.map(tile => {
      const text = describeCell(tile);
      return element('span', {
        className: tileClass(tile),
        attrs: { title: text, 'aria-label': text, role: 'img' }
      });
    }));
  }
}

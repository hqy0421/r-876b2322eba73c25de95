import { encloses } from '../drawing/geometry.js';
import {
  nearestStation, overviewLayout, paintLocator, pointFromLocator, renderMapBase
} from '../view/navigation.js';
import { element, panel, readout, setReadout } from './elements.js';

export class Navigator {
  constructor(focus) {
    this.focus = focus;
    this.map = element('canvas', {
      attrs: { width: 300, height: 138, 'aria-label': '当前视野定位图。点击可平移', id: 'locator' }
    });
    this.base = document.createElement('canvas');
    this.base.width = this.map.width;
    this.base.height = this.map.height;
    this.stats = readout('locator-readout');
    this.error = element('p', { className: 'notice', attrs: { role: 'status' } });
    this.coordinates = element('input', {
      attrs: {
        type: 'text',
        id: 'goto-coordinate',
        placeholder: '例 3198, 2000',
        autocomplete: 'off',
        'aria-label': '图面坐标 X 和 Y'
      }
    });
    const go = element('button', { text: '定位', attrs: { type: 'submit' } });
    const form = element('form', { className: 'locator-form' }, [this.coordinates, go]);
    this.root = panel('图面导航', 'navigation-panel', [this.map, form, this.stats, this.error]);
    this.map.addEventListener('click', event => this.navigateMap(event));
    form.addEventListener('submit', event => {
      event.preventDefault();
      this.navigateCoordinates();
    });
  }

  refresh(drawing, camera) {
    const editionChanged = drawing !== this.drawing || drawing.edition !== this.edition;
    this.drawing = drawing;
    this.edition = drawing.edition;
    const stations = drawing.specimen.stations;
    const closest = nearestStation(camera.center, stations);
    const layout = overviewLayout(this.map.width, this.map.height, drawing.paper);
    if (editionChanged) {
      renderMapBase(this.base, drawing, layout);
    }
    const view = camera.visiblePaper();
    paintLocator(this.map, this.base, layout, camera.viewport(), stations, closest);
    setReadout(this.stats, [
      ['最近工位', closest?.title],
      ['可见图面', view ? Math.round(view.width) + ' × ' + Math.round(view.height) + ' u' : '—']
    ]);
  }

  navigateMap(event) {
    const point = pointFromLocator(this.map, event, this.drawing.paper);
    if (point) {
      this.error.textContent = '';
      this.focus(point);
    }
  }

  navigateCoordinates() {
    const text = this.coordinates.value.trim();
    const tokens = text.split(/[,，\s]+/);
    const [x, y] = tokens.map(Number);
    if (tokens.length !== 2 || !Number.isFinite(x) || !Number.isFinite(y)) {
      this.error.textContent = '请输入纸面上的横、纵坐标。';
      return;
    }
    if (!encloses(this.drawing.paper, { x, y })) {
      this.error.textContent = '坐标在图纸范围外。';
      return;
    }
    this.error.textContent = '';
    this.focus({ x, y });
  }
}

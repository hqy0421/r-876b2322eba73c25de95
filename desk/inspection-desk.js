import { STOCKS } from '../proof/plan.js';
import { inspectPng, inspectionSummary } from '../proof/inspection.js';
import { element, panel, readout, select, setReadout } from './elements.js';
import { InspectionPreview } from './inspection-preview.js';

function inspectionFields() {
  const stock = select('inspection-stock', '比对纸型', STOCKS.map(item => [item.id, item.title]));
  const density = select('inspection-density', '比对密度', [
    [4, '4 px/mm'],
    [8, '8 px/mm'],
    [16, '16 px/mm']
  ]);
  const file = element('input', {
    attrs: { type: 'file', id: 'proof-file', accept: 'image/png,.png' }
  });
  return { stock, density, file };
}

function expectation(stockValue, densityValue) {
  const stock = STOCKS.find(option => option.id === stockValue);
  const density = Number(densityValue);
  const scale = Math.min(1, 4000 / (Math.max(stock.width, stock.height) * density));
  return {
    width: Math.round(stock.width * density * scale),
    height: Math.round(stock.height * density * scale)
  };
}

export function mountInspection(host) {
  const { stock, density, file } = inspectionFields();
  const status = element('p', {
    text: '选取本地纸样 PNG 后可复核像素规格。',
    className: 'notice',
    attrs: { id: 'inspection-status', role: 'status' }
  });
  const result = readout('inspection-result');
  const preview = new InspectionPreview();
  const chooser = element('label', {
    className: 'field',
    attrs: { for: file.id }
  }, [element('span', { text: '本地印样' }), file]);
  const shell = element('main', { className: 'inspection' }, [
    panel('交付复核', 'inspection-panel', [
      element('div', { className: 'field-grid' }, [stock.wrap, density.wrap]),
      chooser,
      status,
      result,
      preview.root
    ])
  ]);
  host.append(shell);
  let request = 0;
  async function revise() {
    const current = file.files[0];
    const attempt = ++request;
    if (!current) {
      status.textContent = '选取本地纸样 PNG 后可复核像素规格。';
      result.replaceChildren();
      preview.reset();
      return;
    }
    try {
      const report = await inspectPng(current, expectation(stock.control.value, density.control.value));
      if (attempt !== request) {
        return;
      }
      const summary = inspectionSummary(report);
      status.textContent = summary.title;
      setReadout(result, summary.details);
      preview.show(current, report);
    } catch (error) {
      if (attempt === request) {
        status.textContent = error.message;
        result.replaceChildren();
        preview.reset();
      }
    }
  }
  file.addEventListener('change', revise);
  stock.control.addEventListener('change', revise);
  density.control.addEventListener('change', revise);
}

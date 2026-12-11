import { element, sectionLink } from './elements.js';
import { mountInspection } from './inspection-desk.js';
import { Workbench } from './workbench.js';

const host = document.querySelector('#press');
const route = new URL(window.location.href);
const checking = route.searchParams.get('station') === 'inspection';

function masthead() {
  const logo = element('span', { text: 'RT', className: 'brand-symbol', attrs: { 'aria-hidden': 'true' } });
  const labels = element('div', {}, [
    element('h1', { text: 'RasterTilePress' }),
    element('p', { text: '工程纸样工作台' })
  ]);
  const home = sectionLink('制样台', './');
  const proof = sectionLink('交付复核', './?station=inspection');
  (checking ? proof : home).setAttribute('aria-current', 'page');
  return element('header', { className: 'masthead' }, [
    element('div', { className: 'brand' }, [logo, labels]),
    element('nav', { attrs: { 'aria-label': '工作台入口' } }, [home, proof])
  ]);
}

host.append(masthead());
if (checking) {
  mountInspection(host);
} else {
  const bench = new Workbench(host);
  // 本机回环工作台：暴露实例便于 DevTools 与自动化测试驱动镜头和读取帧记录。
  window.workbench = bench;
  window.addEventListener('pagehide', event => {
    if (!event.persisted) {
      bench.destroy();
    }
  });
}

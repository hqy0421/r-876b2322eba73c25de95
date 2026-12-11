import { bytesText } from '../observe/format.js';
import { densityLabel } from '../proof/png-profile.js';
import { button, element, readout, setReadout } from './elements.js';

export class InspectionPreview {
  constructor() {
    this.url = null;
    this.file = null;
    this.image = element('img', { attrs: { alt: '上传印样内容' } });
    this.figure = element('figure', {
      className: 'proof-preview',
      attrs: { hidden: true }
    }, [this.image]);
    this.meta = readout('inspection-encoding');
    this.toggle = button('适合容器', 'inspection-fit', { pressed: 'false' });
    this.status = element('p', { className: 'notice', attrs: { role: 'status' } });
    this.root = element('section', { className: 'inspection-preview', attrs: { hidden: true } }, [
      this.meta,
      this.toggle,
      this.figure,
      this.status
    ]);
    this.zoom = false;
    this.toggle.addEventListener('click', () => {
      this.zoom = !this.zoom;
      this.syncZoom();
    });
    this.image.addEventListener('load', () => {
      this.figure.hidden = false;
      this.status.textContent = '';
    });
    this.image.addEventListener('error', () => {
      if (this.file) {
        this.figure.hidden = true;
        this.status.textContent = '该印样预览未能打开。';
      }
    });
  }

  show(file, report) {
    this.root.hidden = false;
    setReadout(this.meta, [
      ['编码分段数', report.profile.chunks],
      ['图像数据段', report.profile.dataChunks],
      ['栅格压缩数据', bytesText(report.profile.rasterBytes)],
      ['实物密度', densityLabel(report.profile.density)]
    ]);
    if (this.file === file) {
      return;
    }
    this.clearImage();
    this.file = file;
    this.url = URL.createObjectURL(file);
    this.image.src = this.url;
    this.zoom = false;
    this.syncZoom();
  }

  syncZoom() {
    this.figure.classList.toggle('actual-size', this.zoom);
    this.toggle.textContent = this.zoom ? '恢复适合容器' : '显示原像素';
    this.toggle.setAttribute('aria-pressed', String(this.zoom));
  }

  clearImage() {
    if (this.url) {
      URL.revokeObjectURL(this.url);
    }
    this.image.removeAttribute('src');
    this.file = null;
    this.url = null;
    this.figure.hidden = true;
  }

  reset() {
    this.clearImage();
    this.root.hidden = true;
    this.meta.replaceChildren();
    this.status.textContent = '';
  }
}

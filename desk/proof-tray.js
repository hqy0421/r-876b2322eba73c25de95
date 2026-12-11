import { bytesText, msText } from '../observe/format.js';
import { jsonBlob, saveBlob } from '../proof/receipt.js';
import { button, element, panel, readout, row, setReadout } from './elements.js';

function imageControl() {
  const image = element('img', { attrs: { alt: '所选已制纸样', hidden: true } });
  const caption = element('figcaption', { className: 'notice' });
  const root = element('figure', { className: 'proof-preview' }, [image, caption]);
  return { image, caption, root };
}

function entryLabel(entry) {
  const { sheet, paper } = entry.receipt;
  const suffix = paper.scope === 'drawing' ? '整卷' : paper.scope === 'object' ? '选中线' : '视野';
  return '#' + entry.id + ' · ' + sheet.title + ' R' + sheet.edition + ' · ' + suffix;
}

export class ProofTray {
  constructor(jobs) {
    this.jobs = jobs;
    this.entry = element('select', {
      attrs: { 'aria-label': '最近印样', disabled: true, id: 'recent-proofs' }
    });
    this.preview = imageControl();
    this.info = readout('archive-proof');
    this.status = element('p', { className: 'notice', attrs: { role: 'status' } });
    this.getImage = button('重取 PNG', 'archive-image', { disabled: true });
    this.getSlip = button('取对应签单', 'archive-receipt', { disabled: true });
    this.details = element('details', { className: 'proof-details' }, [
      element('summary', { text: '查看成图' }),
      this.preview.root,
      this.info
    ]);
    this.root = panel('本次制样', 'proof-tray', [
      this.entry,
      row([this.getImage, this.getSlip]),
      this.status,
      this.details
    ]);
    this.entry.addEventListener('change', () => {
      this.jobs.select(Number(this.entry.value));
      this.refresh(this.draft);
    });
    this.getImage.addEventListener('click', () => this.download('image'));
    this.getSlip.addEventListener('click', () => this.download('receipt'));
    this.details.addEventListener('toggle', () => this.renderImage());
    this.renderList();
  }

  append(blob, receipt, name, draft) {
    this.jobs.add(blob, receipt, name);
    this.renderList();
    this.refresh(draft);
  }

  renderList() {
    const active = this.jobs.selected();
    this.entry.disabled = !active;
    this.entry.replaceChildren(...(active ? this.jobs.entries.map(entry => {
      return element('option', {
        text: entryLabel(entry),
        attrs: { value: entry.id, selected: entry.id === active.id }
      });
    }) : [element('option', { text: '尚未制出印样' })]));
  }

  refresh(draft) {
    this.draft = draft;
    const active = this.jobs.selected();
    this.getImage.disabled = !active;
    this.getSlip.disabled = !active;
    if (!active) {
      return;
    }
    const { image, paper, work } = active.receipt;
    const notes = this.jobs.compare(draft);
    this.status.textContent = notes.length
      ? notes.join('，') + '。可重取已制印样。'
      : '当前设定与所选印样的版次、纸型和范围相符。';
    setReadout(this.info, [
      ['签单文件名', image.name],
      ['出图尺寸', image.width + ' × ' + image.height + ' px'],
      ['图面原点', paper.crop.x + ', ' + paper.crop.y + ' u'],
      ['PNG 大小', bytesText(image.bytes)],
      ['着墨对象', work.objects],
      ['画布估计', bytesText(work.estimatedRgbaBytes)],
      ['绘制时间', msText(work.drawMs)],
      ['编码等待', msText(work.encodeWaitMs)]
    ]);
    this.renderImage();
  }

  renderImage() {
    const active = this.jobs.selected();
    const shown = this.details.open && active;
    this.preview.image.hidden = !shown;
    if (shown) {
      this.preview.image.src = active.url;
      this.preview.caption.textContent = active.originalName;
    } else {
      this.preview.image.removeAttribute('src');
      this.preview.caption.textContent = '';
    }
  }

  download(kind) {
    const selected = this.jobs.selected();
    if (!selected) {
      return;
    }
    if (kind === 'image') {
      saveBlob(selected.blob, selected.originalName);
    } else {
      const name = selected.receipt.image.name.replace(/\.png$/, '-proof.json');
      saveBlob(jsonBlob(selected.receipt), name);
    }
  }
}

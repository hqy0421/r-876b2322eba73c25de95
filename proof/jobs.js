function compareDraft(draft, receipt) {
  const messages = [];
  if (draft.drawing !== receipt.sheet.id || draft.edition !== receipt.sheet.edition) {
    messages.push('图版已改变');
  }
  if (draft.stock !== receipt.paper.stock
      || draft.imageWidth !== receipt.image.width || draft.imageHeight !== receipt.image.height) {
    messages.push('纸型或密度已改变');
  }
  if (draft.scope !== receipt.paper.scope || draft.selected !== receipt.paper.object) {
    messages.push('出样范围已改变');
  }
  return messages;
}

export function currentDraft(drawing, plan, selected) {
  return {
    drawing: drawing.id,
    edition: drawing.edition,
    stock: plan.stock.id,
    scope: plan.scope,
    selected: selected?.id ?? null,
    imageWidth: plan.width,
    imageHeight: plan.height
  };
}

export class ProofJobs {
  constructor(limit = 6) {
    this.limit = limit;
    this.entries = [];
    this.chosen = null;
    this.sequence = 0;
  }

  add(blob, receipt, originalName) {
    const id = ++this.sequence;
    const entry = {
      id,
      blob,
      receipt,
      originalName,
      url: URL.createObjectURL(blob)
    };
    this.chosen = id;
    this.entries.unshift(entry);
    if (this.entries.length > this.limit) {
      const dropped = this.entries.pop();
      URL.revokeObjectURL(dropped.url);
    }
    return entry;
  }

  select(id) {
    const found = this.entries.find(entry => entry.id === id);
    if (found) {
      this.chosen = id;
    }
    return found ?? null;
  }

  selected() {
    return this.entries.find(entry => entry.id === this.chosen) ?? null;
  }

  compare(draft) {
    const active = this.selected();
    return active ? compareDraft(draft, active.receipt) : [];
  }

  dispose() {
    for (const entry of this.entries) {
      URL.revokeObjectURL(entry.url);
    }
    this.entries.length = 0;
    this.chosen = null;
  }
}

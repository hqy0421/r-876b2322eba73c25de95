function round(value, digits = 2) {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function paperRect(rect) {
  return {
    x: round(rect.x),
    y: round(rect.y),
    width: round(rect.width),
    height: round(rect.height)
  };
}

function safePart(value) {
  return value.toString().replace(/[^a-z0-9_-]+/gi, '-');
}

export function basename(drawing, plan) {
  return ['press', drawing.id, 'r' + drawing.edition, plan.stock.id].map(safePart).join('-');
}

export function makeReceipt(drawing, plan, result, selected) {
  return {
    format: 'raster-tile-press/proof-1',
    sheet: { id: drawing.id, title: drawing.title, edition: drawing.edition },
    image: {
      name: basename(drawing, plan) + '.png',
      width: plan.width,
      height: plan.height,
      bytes: result.blob.size
    },
    paper: {
      stock: plan.stock.id,
      widthMm: plan.stock.width,
      heightMm: plan.stock.height,
      crop: paperRect(plan.crop),
      scope: plan.scope,
      object: selected?.id ?? null
    },
    ink: [...drawing.layers.values()].filter(layer => layer.visible)
      .map(layer => ({ id: layer.id, opacity: layer.opacity })),
    work: {
      objects: result.rasterWork.objects,
      drawMs: round(result.rasterWork.paintMs),
      encodeWaitMs: round(result.rasterWork.encodeWaitMs),
      estimatedRgbaBytes: result.rasterWork.estimatedBytes
    }
  };
}

export function jsonBlob(object) {
  return new Blob([JSON.stringify(object, null, 2) + '\n'], { type: 'application/json' });
}

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

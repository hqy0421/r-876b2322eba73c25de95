const MAX_INSPECTION_BYTES = 52 * 1024 * 1024;

function chunkText(bytes, offset) {
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

function densityInfo(view, payload) {
  const x = view.getUint32(payload);
  const y = view.getUint32(payload + 4);
  return {
    x,
    y,
    unit: view.getUint8(payload + 8) === 1 ? 'meter' : 'aspect'
  };
}

function describeChunks(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const report = { chunks: 0, dataChunks: 0, rasterBytes: 0, density: null };
  let position = 8;
  let ended = false;
  while (position + 12 <= bytes.byteLength) {
    const length = view.getUint32(position);
    const type = chunkText(bytes, position + 4);
    const payload = position + 8;
    const next = payload + length + 4;
    if (next > bytes.byteLength) {
      throw new Error('PNG 分段在文件结束前未读完');
    }
    report.chunks += 1;
    if (type === 'pHYs' && length === 9) {
      report.density = densityInfo(view, payload);
    } else if (type === 'IDAT') {
      report.dataChunks += 1;
      report.rasterBytes += length;
    } else if (type === 'IEND') {
      ended = true;
      break;
    }
    position = next;
  }
  if (!ended || report.dataChunks === 0) {
    throw new Error('文件没有可复核的完整 PNG 图像段');
  }
  return report;
}

export async function profilePng(file, header) {
  if (file.size > MAX_INSPECTION_BYTES) {
    throw new Error('文件超出本地印样检查的 52 MiB 上限');
  }
  if (header.width * header.height > 20_000_000) {
    throw new Error('像素数超出本地预览上限');
  }
  const profile = describeChunks(await file.arrayBuffer());
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width !== header.width || bitmap.height !== header.height) {
      throw new Error('浏览器解码后的尺寸与文件头不同');
    }
    return profile;
  } finally {
    bitmap.close();
  }
}

export function densityLabel(density) {
  if (!density) {
    return '无文件内实物密度声明';
  }
  if (density.unit !== 'meter') {
    return density.x + ' : ' + density.y + '（比例）';
  }
  return (density.x / 1000).toFixed(2) + ' × ' + (density.y / 1000).toFixed(2) + ' px/mm';
}

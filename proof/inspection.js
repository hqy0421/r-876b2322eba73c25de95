import { profilePng } from './png-profile.js';

const PNG_MAGIC = [137, 80, 78, 71, 13, 10, 26, 10];

function parseHeader(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 33 || !PNG_MAGIC.every((byte, index) => byte === bytes[index])) {
    throw new Error('文件缺少可读的 PNG 文件头');
  }
  const view = new DataView(buffer);
  if (view.getUint32(8) !== 13 || String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR') {
    throw new Error('无法读取 PNG 的 IHDR');
  }
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width === 0 || height === 0) {
    throw new Error('PNG 尺寸必须大于零');
  }
  return {
    width,
    height,
    bitDepth: view.getUint8(24),
    colorType: view.getUint8(25)
  };
}

export async function inspectPng(file, expected) {
  const header = parseHeader(await file.slice(0, 33).arrayBuffer());
  const flags = [];
  if (header.width !== expected.width || header.height !== expected.height) {
    flags.push('像素尺寸与当前纸面设定不同');
  }
  if (header.bitDepth !== 8) {
    flags.push('位深不是当前工作台使用的 8 位');
  }
  return {
    ...header,
    profile: await profilePng(file, header),
    name: file.name,
    bytes: file.size,
    reference: { width: expected.width, height: expected.height },
    flags
  };
}

export function inspectionSummary(report) {
  const color = new Map([[2, 'RGB'], [3, '索引色'], [4, '灰度和透明度'], [6, 'RGBA']]);
  return {
    title: report.flags.length ? '需另行核对' : '尺寸相符',
    details: [
      ['文件', report.name],
      ['图像', report.width + ' × ' + report.height + ' px'],
      ['来源设定', report.reference.width + ' × ' + report.reference.height + ' px'],
      ['像素', report.bitDepth + ' 位 ' + (color.get(report.colorType) ?? '灰度')],
      ['文件字节', report.bytes.toLocaleString('zh-CN')],
      ...report.flags.map(flag => ['提示', flag])
    ]
  };
}

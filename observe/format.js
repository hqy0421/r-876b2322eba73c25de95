const MIB = 1024 * 1024;

export function bytesText(bytes) {
  if (!Number.isFinite(bytes)) {
    return '—';
  }
  if (bytes < 1024) {
    return bytes + ' B';
  }
  if (bytes < MIB) {
    return (bytes / 1024).toFixed(1) + ' KiB';
  }
  return (bytes / MIB).toFixed(2) + ' MiB';
}

export function msText(ms) {
  return Number.isFinite(ms) ? ms.toFixed(2) + ' ms' : '—';
}

export function percent(value) {
  return Number.isFinite(value) ? Math.round(value * 100) + '%' : '—';
}

export function frameFields(frame) {
  return [
    ['帧状态', frame.frameState === 'complete' ? '当前档已成图' : '过渡画面'],
    ['进度', frame.visible + ' / ' + frame.needed + ' 块'],
    ['分辨率档', frame.level === null ? '—' : frame.level + ' px/u'],
    ['本帧栅格', frame.tiles.length + ' 块'],
    ['队列', frame.pending + ' 块'],
    ['旧档兜底', (frame.fallbackCount ?? 0) + ' 块'],
    ['无兜底空块', (frame.missingCount ?? 0) + ' 块'],
    ['缓存估计', bytesText(frame.cache.bytes) + ' / ' + bytesText(frame.cache.budget)],
    ['画布估计', bytesText(frame.stageBytes)],
    ['光栅耗时', msText(frame.rasterMs)],
    ['合成耗时', msText(frame.compositeMs)]
  ];
}

export function comparisonFields(report) {
  if (report.status !== 'comparable') {
    return [['状态', report.notes.join('，')]];
  }
  return [
    ['状态', report.notes[0]],
    ['中位帧工作差', msText(report.medianMs)],
    ['新绘图块差', report.newTiles],
    ['缓存差', (report.retainedBytes < 0 ? '−' : '+') + bytesText(Math.abs(report.retainedBytes))]
  ];
}

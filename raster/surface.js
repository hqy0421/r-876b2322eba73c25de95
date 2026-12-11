export function newSurface(width, height, backend = 'auto') {
  const canOffscreen = typeof OffscreenCanvas === 'function';
  const useOffscreen = backend !== 'dom' && canOffscreen;
  const canvas = useOffscreen
    ? new OffscreenCanvas(width, height)
    : document.createElement('canvas');
  if (!useOffscreen) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext('2d', { alpha: true });
  if (!context) {
    throw new Error('浏览器无法分配 Canvas 2D');
  }
  return {
    canvas,
    context,
    backend: useOffscreen ? 'offscreen' : 'dom',
    release() {
      canvas.width = 0;
      canvas.height = 0;
    }
  };
}

export function resizeStage(canvas, camera) {
  const width = Math.max(1, Math.round(camera.width * camera.ratio));
  const height = Math.max(1, Math.round(camera.height * camera.ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    return true;
  }
  return false;
}

export async function pngBlob(surface) {
  if (typeof surface.canvas.convertToBlob === 'function') {
    return surface.canvas.convertToBlob({ type: 'image/png' });
  }
  return new Promise((resolve, reject) => {
    surface.canvas.toBlob(blob => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Canvas 未能编码 PNG'));
      }
    }, 'image/png');
  });
}

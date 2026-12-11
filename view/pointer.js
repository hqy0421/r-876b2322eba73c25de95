function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function usesPanKey(event) {
  return event.key === 'ArrowLeft' || event.key === 'ArrowRight'
    || event.key === 'ArrowUp' || event.key === 'ArrowDown';
}

function keyboardPan(key, step) {
  switch (key) {
    case 'ArrowLeft':
      return { x: step, y: 0 };
    case 'ArrowRight':
      return { x: -step, y: 0 };
    case 'ArrowUp':
      return { x: 0, y: step };
    default:
      return { x: 0, y: -step };
  }
}

export function connectPointer(canvas, handlers, signal) {
  let drag = null;

  function release(event, select) {
    if (!drag || drag.id !== event.pointerId) {
      return;
    }
    if (canvas.hasPointerCapture(drag.id)) {
      canvas.releasePointerCapture(drag.id);
    }
    canvas.classList.remove('dragging');
    if (select && !drag.moved && drag.button === 0) {
      handlers.place(canvasPoint(canvas, event));
    }
    drag = null;
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button > 1 || drag) {
      return;
    }
    const point = canvasPoint(canvas, event);
    drag = {
      id: event.pointerId,
      button: event.button,
      last: point,
      first: point,
      moved: false
    };
    canvas.setPointerCapture(event.pointerId);
  }, { signal });

  canvas.addEventListener('pointermove', event => {
    const point = canvasPoint(canvas, event);
    if (!drag || drag.id !== event.pointerId) {
      handlers.hover(point);
      return;
    }
    if (!drag.moved && Math.hypot(point.x - drag.first.x, point.y - drag.first.y) < 5) {
      return;
    }
    drag.moved = true;
    const deltaX = point.x - drag.last.x;
    const deltaY = point.y - drag.last.y;
    drag.last = point;
    canvas.classList.add('dragging');
    handlers.pan(deltaX, deltaY);
  }, { signal });

  canvas.addEventListener('pointerup', event => release(event, true), { signal });
  canvas.addEventListener('pointercancel', event => release(event, false), { signal });
  canvas.addEventListener('pointerleave', () => handlers.hover(null), { signal });

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const mode = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const factor = Math.exp(-event.deltaY * mode * 0.0016);
    handlers.zoom(canvasPoint(canvas, event), factor);
  }, { signal, passive: false });

  canvas.addEventListener('keydown', event => {
    if (usesPanKey(event)) {
      const delta = keyboardPan(event.key, event.shiftKey ? 150 : 46);
      handlers.pan(delta.x, delta.y);
    } else if (event.key === '+' || event.key === '=') {
      handlers.zoom(null, 1.35);
    } else if (event.key === '-') {
      handlers.zoom(null, 1 / 1.35);
    } else if (event.key === 'Escape') {
      handlers.cancel();
    } else {
      return;
    }
    event.preventDefault();
  }, { signal });
}

/**
 * 全站唯一共享指针源（引用计数挂载/卸载，避免粒子层与鼠标光影层重复叠监听）：
 * - 桌面监听 pointermove / pointerdown / mouseleave / blur。
 * - 触屏监听 touchstart / touchmove / touchend / touchcancel（供触屏粒子排斥）。
 */

export interface SharedPointerState {
  x: number;
  y: number;
  active: boolean;
  pointerType: 'mouse' | 'touch' | 'none';
  downAt: number;
}

type PointerListener = (state: SharedPointerState) => void;

const state: SharedPointerState = {
  x: -9999,
  y: -9999,
  active: false,
  pointerType: 'none',
  downAt: 0,
};

const listeners = new Set<PointerListener>();
let attached = false;

function notify() {
  for (const fn of listeners) {
    fn(state);
  }
}

function onPointerMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  state.x = e.clientX;
  state.y = e.clientY;
  state.active = true;
  state.pointerType = 'mouse';
  notify();
}

function onPointerDown(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  state.x = e.clientX;
  state.y = e.clientY;
  state.active = true;
  state.pointerType = 'mouse';
  state.downAt = performance.now();
  notify();
}

function onPointerLeave() {
  if (state.pointerType === 'mouse') {
    state.active = false;
    notify();
  }
}

function onTouchMove(e: TouchEvent) {
  const t = e.touches[0];
  if (!t) return;
  state.x = t.clientX;
  state.y = t.clientY;
  state.active = true;
  state.pointerType = 'touch';
  notify();
}

function onTouchStart(e: TouchEvent) {
  const t = e.touches[0];
  if (!t) return;
  state.x = t.clientX;
  state.y = t.clientY;
  state.active = true;
  state.pointerType = 'touch';
  state.downAt = performance.now();
  notify();
}

function onTouchEnd() {
  if (state.pointerType === 'touch') {
    state.active = false;
    notify();
  }
}

function attach() {
  if (attached || typeof window === 'undefined') return;
  attached = true;
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.documentElement.addEventListener('mouseleave', onPointerLeave, { passive: true });
  window.addEventListener('blur', onPointerLeave, { passive: true });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', onTouchEnd, { passive: true });
}

function detach() {
  if (!attached || typeof window === 'undefined') return;
  attached = false;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerdown', onPointerDown);
  document.documentElement.removeEventListener('mouseleave', onPointerLeave);
  window.removeEventListener('blur', onPointerLeave);
  window.removeEventListener('touchstart', onTouchStart);
  window.removeEventListener('touchmove', onTouchMove);
  window.removeEventListener('touchend', onTouchEnd);
  window.removeEventListener('touchcancel', onTouchEnd);
}

export function getSharedPointer(): SharedPointerState {
  return state;
}

export function subscribeSharedPointer(listener: PointerListener): () => void {
  listeners.add(listener);
  attach();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      detach();
    }
  };
}

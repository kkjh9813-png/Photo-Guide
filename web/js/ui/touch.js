// 카메라 화면 손동작: 톡(밝기+표시), 꾹(고정), 위아래로 밀기(밝기), 두 손가락 벌리기와 오므리기(줌)
import { S } from '../state.js';
import { $ } from '../dom.js';
import { LONG_PRESS_MS } from '../config.js';
import { hasPicture } from '../camera/camera.js';
import { meterAt, drag, adjusting } from '../camera/exposure.js';
import { tapMark } from './marks.js';
import { setZoom } from './zoom.js';
export function setupTouch() {
  const frame = $('frame');
  let id = null,
    start = null,
    timer = 0,
    did = '';
  const fingers = new Map();
  let pinch = null;
  const gap = () => {
    const [a, b] = [...fingers.values()];
    return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
  };
  // 손가락을 떼거나 취소됐을 때. 줌이었다면 마무리하고 true
  const lift = (e) => {
    fingers.delete(e.pointerId);
    if (!pinch) return false;
    if (!pinch.done) {
      pinch.done = true;
      setZoom(S.zoom);
    }
    if (!fingers.size) pinch = null;
    return true;
  };
  const at = (e) => {
    const r = frame.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const end = () => {
    clearTimeout(timer);
    id = null;
  };
  frame.addEventListener('pointerdown', (e) => {
    if (S.view === 'start' || e.target.closest('#zoom, button')) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2 && S.view === 'live' && hasPicture()) {
      end();
      pinch = { gap: gap(), zoom: S.zoom };
    }
    if (pinch || id !== null) return;
    id = e.pointerId;
    did = '';
    start = { y: e.clientY, x: e.clientX, gain: S.gain, p: at(e) };
    try {
      frame.setPointerCapture(id);
    } catch {}
    if (S.view === 'live' && hasPicture())
      timer = setTimeout(() => {
        did = 'hold';
        meterAt(start.p, true);
        start.gain = S.gain;
      }, LONG_PRESS_MS);
  });
  frame.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) {
      if (!pinch.done && fingers.size > 1) setZoom((pinch.zoom * gap()) / pinch.gap, false);
      return;
    }
    if (e.pointerId !== id || S.view !== 'live') return;
    const dy = e.clientY - start.y;
    if (!did && Math.hypot(dy, e.clientX - start.x) > 10) {
      clearTimeout(timer);
      did = adjusting() ? 'drag' : 'none';
    }
    if (did === 'drag' || (did === 'hold' && Math.abs(dy) > 10)) drag(start.gain, dy);
  });
  frame.addEventListener('pointerup', (e) => {
    if (lift(e)) return;
    if (e.pointerId !== id) return;
    end();
    if (did) return;
    if (S.view === 'live' && hasPicture()) meterAt(start.p, false);
    tapMark(start.p);
  });
  frame.addEventListener('pointercancel', (e) => {
    lift(e);
    if (e.pointerId === id) end();
  });
  frame.addEventListener('contextmenu', (e) => e.preventDefault());
  // 사파리가 페이지 전체를 확대하지 않게 막는다
  for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, (e) => e.preventDefault());
}

// 줌: 손가락 벌리기와 오므리기, 버튼 누르기, 버튼 줄을 옆으로 밀기
import { S } from '../state.js';
import { $ } from '../dom.js';
import { ZOOMS } from '../config.js';
import { applyZoom, zoomRange } from '../camera/camera.js';
import { afterZoom } from '../camera/exposure.js';
import { forgetMotion } from '../detect/look.js';
import { refreshText } from './message.js';
const near = (a, b) => Math.abs(a - b) < 0.05;
const name = (z) => String(Math.round(z * 10) / 10).replace(/^0/, '') + '×';
export function drawZoom() {
  const list = [...(zoomRange()[0] < 1 ? [0.5] : []), ...ZOOMS],
    on = list.filter((z) => S.zoom >= z - 0.05).pop() ?? list[0],
    rec = S.guide && !S.zooming && S.rec && !near(S.rec, S.zoom) ? S.rec : null;
  const button = (z, text, pressed, cls = '') =>
    `<button data-z="${z}" aria-label="${text}" aria-pressed="${pressed}" class="${cls}"><span>${text}</span></button>`;
  const html =
    list
      .map((z) => (z === on ? button(z, name(S.zoom), true) : button(z, String(z).replace(/^0/, ''), false)))
      .join('') + (rec ? button(rec, '추천 ' + name(rec), false, 'rec') : '');
  if ($('zoom').innerHTML !== html) $('zoom').innerHTML = html;
}
// 배율 바꾸기. settle이 false면 아직 손가락을 움직이는 중
export function setZoom(z, settle = true) {
  const [lo, hi] = zoomRange(),
    next = Math.max(lo, Math.min(hi, z)),
    k = next / S.zoom;
  S.zoom = next;
  S.zooming = !settle;
  for (const list of [S.marks, S.taps])
    for (const m of list) {
      m.x = 0.5 + (m.x - 0.5) * k;
      m.y = 0.5 + (m.y - 0.5) * k;
      m.t = null;
    } // 표시한 곳도 같이 확대
  afterZoom(k);
  S.rec = null;
  S.st = {};
  forgetMotion();
  refreshText();
  applyZoom(settle);
  drawZoom();
}
export function setupZoom() {
  const bar = $('zoom');
  let from = null,
    slid = false;
  bar.addEventListener('pointerdown', (e) => {
    from = { x: e.clientX, y: e.clientY, z: S.zoom, id: e.pointerId };
    slid = false;
  });
  // 버튼 줄을 옆(가로 화면에서도 옆)으로 밀면 조금씩 바뀐다. 100px에 두 배
  addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x;
    if (!slid && Math.abs(dx) < 8) return;
    if (!slid)
      try {
        bar.setPointerCapture(from.id); // 버튼이 새로 그려져도 손가락을 놓치지 않게
      } catch {}
    slid = true;
    setZoom(from.z * Math.pow(2, dx / 100), false);
  });
  const end = (e) => {
    if (!from || e.pointerId !== from.id) return;
    from = null;
    if (slid) setZoom(S.zoom);
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b && !slid) setZoom(+b.dataset.z);
    slid = false;
  });
}

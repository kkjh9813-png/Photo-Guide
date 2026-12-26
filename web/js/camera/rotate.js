// 폰을 돌렸을 때 화면과 안내를 맞춘다
import { S, resetGuide } from '../state.js';
import { $ } from '../dom.js';
import { aspect, hasPicture, sideways } from './camera.js';
import { start } from './live.js';
import { layout } from '../ui/layout.js';
import { draw } from '../ui/overlay.js';
import { drawModes } from '../ui/modes.js';
let shape = 0,
  timer = 0;
function turned() {
  const a = screen.orientation?.angle ?? window.orientation ?? 0;
  document.body.classList.toggle('rev', a === 270 || a === -90);
  requestAnimationFrame(() => {
    if (S.view === 'live') drawModes();
  });
  clearTimeout(timer);
  if (!/iPhone|iPad/.test(navigator.userAgent)) return;
  timer = setTimeout(() => {
    if (S.view === 'live' && hasPicture() && innerWidth > innerHeight !== sideways()) start();
  }, 900); // 영상이 같이 돌지 않으면 다시 연다
}
let size = null;
export function setupRotate() {
  $('cam').addEventListener('resize', () => {
    if (!hasPicture() || aspect() === shape) return;
    shape = aspect();
    if (S.view !== 'live') return;
    resetGuide(true);
    layout();
    draw(null);
  });
  screen.orientation?.addEventListener?.('change', turned);
  addEventListener('orientationchange', turned);
  turned();
  size = new ResizeObserver(() => {
    if (S.view !== 'start' && S.guide) draw(S.last);
  });
  size.observe($('frame'));
}

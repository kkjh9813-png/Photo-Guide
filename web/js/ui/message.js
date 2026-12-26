// 안내 문구
import { S, onReset } from '../state.js';
import { $, show } from '../dom.js';
import { TEXT_HOLD_MS } from '../config.js';
import { percent, status } from '../detect/models.js';
import { draw } from './overlay.js';
import { drawZoom } from './zoom.js';
import { point } from './arrow.js';
let aim,
  shown = '',
  cand = '',
  candAt = 0,
  holdUntil = 0;
onReset(() => {
  shown = '';
  cand = '';
});
export const refreshText = () => {
  shown = '';
};
const good = (on) => {
  $('frame').classList.toggle('ok', on);
  document.body.classList.toggle('good', on);
};
export function say(text, tip = '', ok = false) {
  $('say').textContent = text;
  $('tip').textContent = tip;
  show('say', !!text);
  show('tip', !!tip);
  good(ok);
}
export function brief(text, tip = '', ms = 1800) {
  holdUntil = performance.now() + ms;
  say(text, tip);
} // 잠깐 보여 주는 알림
export function clear() {
  say('');
  point(null);
  if (S.rec) {
    S.rec = null;
    drawZoom();
  }
}
const asPhoto = (t) => (/세요$/.test(t) ? t.replace(/세요$/, '면 더 좋아요') : t + ' 옮기면 더 좋아요');
export function present(a, now) {
  S.st.ok = a.ok;
  S.last = a;
  draw(a);
  show('wipe', S.marks.length > 0);
  if (!S.guide) return clear();
  if (S.zooming) return point(null);
  if (now < holdUntil) return;
  if (S.view === 'still') {
    S.rec = null;
    point(a.act);
    return say(a.ok ? '구도가 잘 맞아요' : a.raw ? a.text : asPhoto(a.text), a.tip, a.ok);
  }
  if (!S.settled)
    return status.broken
      ? say('')
      : say('구도 안내 준비 중 ' + percent() + '%', '사진은 지금 바로 찍을 수 있어요');
  if (!a.ok) good(false);
  if (!a.act || a.act.type === aim) point(a.act); // 남은 거리는 매번 새로 그린다
  if (a.text !== cand) {
    cand = a.text;
    candAt = now;
  }
  if (a.text === shown || now - candAt > TEXT_HOLD_MS || !shown) {
    shown = a.text;
    say(a.text, a.tip, a.ok);
    aim = a.act?.type;
    if (S.rec !== a.zoom) {
      S.rec = a.zoom;
      drawZoom();
    }
  }
}

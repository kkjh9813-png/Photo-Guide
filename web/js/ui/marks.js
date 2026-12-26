// 화면을 톡 눌러 주인공이나 물건을 표시하기
import { S } from '../state.js';
import { $, show } from '../dom.js';
import { refreshText } from './message.js';
let study = () => {};
const after = () => {
  S.st = {};
  refreshText();
  show('wipe', S.marks.length > 0);
  if (S.view === 'still') study();
};
export function setupMarks(onStill) {
  study = onStill;
  $('wipe').onclick = () => {
    S.marks = [];
    after();
  };
}
export function tapMark(p) {
  if (S.scene === 'person' || !S.guide) return;
  const i = S.marks.findIndex((k) => Math.hypot(k.x - p.x, k.y - p.y) < 0.07);
  const known =
    S.scene === 'cafe' && S.items.some((o) => p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h);
  if (i < 0 && known) return; // 이미 찾은 물건이면 밝기만 맞춘다
  if (i >= 0) S.marks.splice(i, 1);
  else {
    if (S.scene !== 'cafe') S.marks = [];
    else if (S.marks.length > 2) S.marks.shift();
    S.taps = [p];
  }
  after();
}

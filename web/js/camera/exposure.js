// 누른 곳에 밝기 맞추기, 꾹 눌러 고정, 위아래로 밀어 조절
// 아이폰은 웹 앱에 초점과 노출 조절을 열어 주지 않는다. 그래서 밝기는 화면과 사진에 직접 적용하고,
// 초점은 조절을 지원하는 기기(일부 안드로이드)에서만 바꾼다. 아이폰의 초점은 카메라가 자동으로 맞춘다
import { S, onReset } from '../state.js';
import { $, show } from '../dom.js';
import { GAIN_RANGE } from '../config.js';
import { track, showGain } from './camera.js';
import { work, fromCamera } from '../detect/frame.js';
let locked = false,
  active = false,
  hideAt = 0,
  sign = null,
  far = 0;
const clamp = (v, [a, b]) => Math.max(a, Math.min(b, v));
export const adjusting = () => active || locked;

function set(gain) {
  S.gain = clamp(gain, GAIN_RANGE);
  showGain();
  const t = Math.log2(S.gain) / Math.log2(S.gain > 1 ? GAIN_RANGE[1] : 1 / GAIN_RANGE[0]);
  $('sun').style.transform = `translateY(${-t * 44}px)`;
}
// 화면을 8x8 칸으로 나눈 밝기. 장면이 바뀌었는지 볼 때 쓴다
const tiny = document.createElement('canvas');
tiny.width = tiny.height = 8;
const tx = tiny.getContext('2d', { willReadFrequently: true });
function signature() {
  tx.drawImage(work, 0, 0, 8, 8);
  const d = tx.getImageData(0, 0, 8, 8).data,
    out = [];
  for (let i = 0; i < 64; i++) out.push(0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]);
  return out;
}
function meter(p) {
  const n = Math.round(work.width * 0.12),
    x = Math.round(p.x * work.width - n / 2),
    y = Math.round(p.y * work.height - n / 2);
  const d = work.getContext('2d').getImageData(x, y, n, n).data;
  let sum = 0,
    c = 0;
  for (let i = 0; i < d.length; i += 4)
    if (d[i + 3]) {
      sum += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      c++;
    }
  return c ? sum / c : 118;
}
async function hardware(p, lock) {
  const t = track(),
    cap = t?.getCapabilities?.() || {};
  if (!cap.focusMode?.length) return false;
  const mode =
    lock && cap.focusMode.includes('manual')
      ? 'manual'
      : cap.focusMode.includes('single-shot')
        ? 'single-shot'
        : 'continuous';
  try {
    await t.applyConstraints({ advanced: [{ focusMode: mode, ...(p && { pointsOfInterest: [p] }) }] });
    return true;
  } catch {
    return false;
  }
}
export function meterAt(p, lock) {
  fromCamera();
  const g = Math.pow(118 / Math.max(12, meter(p)), 0.7);
  set(Math.abs(g - 1) < 0.1 ? 1 : clamp(g, [0.65, 1.7]));
  sign = signature();
  far = 0;
  active = true;
  locked = !!lock;
  const box = $('focus');
  box.style.left = p.x * 100 + '%';
  box.style.top = p.y * 100 + '%';
  box.classList.toggle('flip', p.x > 0.7);
  box.classList.remove('dim', 'pop');
  void box.offsetWidth;
  box.classList.add('pop');
  show('focus', true);
  show('lock', locked);
  hideAt = performance.now() + 3000;
  hardware(p, locked).then((ok) => ($('lock').textContent = ok ? '초점·밝기 고정' : '밝기 고정'));
}
export function drag(from, dy) {
  set(from * Math.pow(2, -dy / 160));
  $('focus').classList.remove('dim');
  hideAt = performance.now() + 3000;
}
// 줌을 바꾸면 밝기는 두고 네모 위치만 맞춘다
export function afterZoom(k) {
  if (!active && !locked) return;
  const box = $('focus'),
    f = (v) => 50 + (parseFloat(v) - 50) * k + '%';
  box.style.left = f(box.style.left);
  box.style.top = f(box.style.top);
  sign = null; // 다음에 볼 때 새로 기억한다
  far = 0;
}
export function release() {
  if (locked) hardware(null, false);
  locked = active = false;
  set(1);
  show('focus', false);
  show('lock', false);
}
// 카메라를 살펴볼 때마다 불린다: 표시를 흐리게 하고, 고정하지 않았으면 장면이 바뀔 때 원래 밝기로
export function watchExposure(now) {
  if (!active && !locked) return;
  if (now > hideAt) $('focus').classList.add('dim');
  if (locked || S.zooming) return;
  sign ??= signature();
  const s = signature(),
    diff = s.reduce((v, x, i) => v + Math.abs(x - sign[i]), 0) / 64;
  far = diff > 34 ? far + 1 : 0;
  if (far > 8) release();
}
onReset((all) => {
  if (all) release();
});

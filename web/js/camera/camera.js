// 카메라 켜기, 끄기, 확대, 화면에 보이는 만큼 잘라 내기
import { S } from '../state.js';
import { $ } from '../dom.js';
import { ZOOM_MAX, ZOOM_LIMIT, CAMERA_ZOOM } from '../config.js';
let stream = null;
const cam = () => $('cam');
export const alive = () => stream?.getVideoTracks()[0]?.readyState === 'live';
export const track = () => stream?.getVideoTracks()[0];
export const hasPicture = () => cam().videoWidth > 0;
export const aspect = () => (cam().videoWidth > cam().videoHeight ? 4 / 3 : 0.75);
export const sideways = () => cam().videoWidth > cam().videoHeight;
export function stop() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  cam().srcObject = null;
}
export const resume = () =>
  cam()
    .play()
    .catch(() => {});
export async function open() {
  if (!navigator.mediaDevices?.getUserMedia)
    throw Object.assign(Error('no camera'), { name: 'NotFoundError' });
  stop();
  stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: S.facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
  });
  cam().srcObject = stream;
  await resume();
  readZoom();
}
// 줌은 두 단계다: 카메라 자체 줌(hw)이 되면 그것부터 쓰고, 모자란 만큼만 화면을 잘라 키운다
let hw = 1, // 카메라에 실제로 적용된 배율
  range = null, // 카메라가 지원하는 범위
  sending = false;
const cut = () => Math.max(1, S.zoom / hw);
export const zoomRange = () =>
  range
    ? [range.min < 1 ? Math.max(0.5, range.min) : 1, Math.min(ZOOM_LIMIT, Math.max(range.max, ZOOM_MAX))]
    : [1, ZOOM_MAX];
function readZoom() {
  const t = track(),
    c = CAMERA_ZOOM && t?.getCapabilities?.().zoom;
  range = c && c.max > 1 ? { min: c.min, max: c.max } : null;
  hw = (range && t.getSettings?.().zoom) || 1;
}
async function send() {
  if (!range || sending) return;
  sending = true;
  try {
    for (;;) {
      const t = track(),
        want = Math.max(range.min, Math.min(range.max, S.zoom));
      if (!t || Math.abs(want - hw) < 0.01) break;
      await t.applyConstraints({ advanced: [{ zoom: want }] });
      if (t !== track()) break;
      hw = want;
      paint();
    }
  } catch (e) {
    console.warn(e.name);
    range = null; // 지원하지 않으면 잘라 키우기만 쓴다
  }
  sending = false;
}
function paint() {
  const k = cut();
  cam().style.transform = `scale(${S.facing === 'user' ? -k : k},${k})`;
}
// settle: 손가락을 뗐을 때. 확대하는 동안에는 화면만 키워 부드럽게 보이고, 떼면 카메라 줌으로 바꿔 선명해진다
export function applyZoom(settle = true) {
  paint();
  if (settle || S.zoom < hw) send();
}
export const showGain = () => (cam().style.filter = S.gain === 1 ? '' : `brightness(${S.gain})`);
// w는 짧은 쪽 크기. bright면 화면에서 조절한 밝기까지 입힌다
export function crop(canvas, x, w, bright) {
  const v = cam(),
    vw = v.videoWidth,
    vh = v.videoHeight,
    ar = aspect();
  let cw = vw,
    ch = vw / ar;
  if (ch > vh) {
    ch = vh;
    cw = vh * ar;
  }
  if (ar > 1) w = Math.round(w * ar);
  cw /= cut();
  ch /= cut();
  w = Math.min(w, Math.round(cw));
  canvas.width = w;
  canvas.height = Math.round(w / ar);
  x.save();
  if (S.facing === 'user') {
    x.translate(canvas.width, 0);
    x.scale(-1, 1);
  }
  x.drawImage(v, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
  x.restore();
  if (bright && S.gain !== 1) brighten(canvas, x, S.gain);
}
// 화면의 brightness() 와 같은 계산: 어둡게는 검정을 덮고, 밝게는 같은 그림을 더한다
function brighten(canvas, x, gain) {
  x.save();
  if (gain < 1) {
    x.fillStyle = `rgba(0,0,0,${1 - gain})`;
    x.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    x.globalCompositeOperation = 'lighter';
    x.globalAlpha = Math.min(1, gain - 1);
    x.drawImage(copy, 0, 0);
    copy.width = copy.height = 1;
  }
  x.restore();
}

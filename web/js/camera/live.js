// 카메라 화면: 켜기, 계속 살펴보기, 셔터, 앞뒤 전환
import { S, resetGuide } from '../state.js';
import { $ } from '../dom.js';
import { LOOP_MS, PHOTO_WIDTH, PHOTO_QUALITY } from '../config.js';
import * as camera from './camera.js';
import { watchExposure, adjusting } from './exposure.js';
import { load } from '../detect/models.js';
import { fromCamera } from '../detect/frame.js';
import { look } from '../detect/look.js';
import { watch, forget } from '../detect/scene.js';
import { layout } from '../ui/layout.js';
import { say, clear, refreshText } from '../ui/message.js';
import { draw } from '../ui/overlay.js';
import { drawZoom } from '../ui/zoom.js';
import { drawModes } from '../ui/modes.js';
import { keep } from '../album/album.js';
let timer = 0,
  busy = false;
export function pause() {
  clearTimeout(timer);
}
export function golive() {
  S.view = 'live';
  S.open = null;
  forget();
  resetGuide(true);
  camera.applyZoom();
  layout();
  drawModes();
  drawZoom();
  draw(null);
  say('');
  camera.resume();
  load();
  loop();
}
export async function start() {
  if (busy) return;
  busy = true;
  $('open').textContent = '카메라 여는 중';
  try {
    await camera.open();
    S.zoom = 1;
    golive();
  } catch (e) {
    console.warn(e.name);
    camera.stop();
    S.view = 'start';
    layout();
    say('카메라를 열 수 없어요');
    $('note').textContent =
      e.name === 'NotAllowedError'
        ? '"카메라 켜기"를 누르고 허용을 골라주세요. 계속 안 되면 아이폰 설정에서 사파리의 카메라 권한을 확인하세요.'
        : '이 기기에서 카메라를 찾지 못했어요. 오른쪽 위 버튼으로 사진을 골라 살펴볼 수 있어요.';
  }
  busy = false;
  $('open').textContent = '카메라 켜기';
}
export const back = () => (camera.alive() ? golive() : start());
async function loop() {
  clearTimeout(timer);
  if (S.view !== 'live') return;
  const t = performance.now();
  try {
    if ((S.guide || adjusting()) && camera.hasPicture() && !document.hidden) {
      fromCamera();
      watchExposure(t);
      if (S.guide) await look(t);
      if (S.guide && S.view === 'live') await watch();
    }
  } catch (e) {
    console.error(e);
  }
  clearTimeout(timer);
  if (S.view === 'live') timer = setTimeout(loop, Math.max(40, LOOP_MS - (performance.now() - t)));
}
function shoot() {
  if (!camera.hasPicture()) return;
  const c = document.createElement('canvas'),
    f = $('flash');
  camera.crop(c, c.getContext('2d'), PHOTO_WIDTH, true);
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
  c.toBlob(
    (b) => {
      c.width = c.height = 1;
      if (b) keep(b, S.settled ? S.scene : null);
    },
    'image/jpeg',
    PHOTO_QUALITY,
  );
}
export function setupLive() {
  $('open').onclick = start;
  $('shut').onclick = shoot;
  $('flip').onclick = () => {
    S.facing = S.facing === 'user' ? 'environment' : 'user';
    start();
  };
  $('guide').onclick = (e) => {
    S.guide = !S.guide;
    e.currentTarget.setAttribute('aria-pressed', S.guide);
    refreshText();
    draw(null);
    if (!S.guide) clear();
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && S.view === 'live') camera.alive() ? camera.resume() : start();
  });
}

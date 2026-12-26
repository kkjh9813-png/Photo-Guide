// 찍은 사진 보기, 저장, 삭제
import { S, resetGuide } from '../state.js';
import { $ } from '../dom.js';
import { SHARE_LIMIT } from '../config.js';
import * as storage from './storage.js';
import { save, askClaude, strip } from './share.js';
import { pause, back } from '../camera/live.js';
import { load, has } from '../detect/models.js';
import { fromImage, wipe } from '../detect/frame.js';
import { look } from '../detect/look.js';
import { once } from '../detect/scene.js';
import { layout } from '../ui/layout.js';
import { say, brief } from '../ui/message.js';
import { draw } from '../ui/overlay.js';
export const shots = [];
const withUrl = (s) => ({ ...s, url: URL.createObjectURL(s.blob) });
function thumb() {
  const s = shots[0],
    n = shots.filter((x) => !x.saved).length,
    t = $('thumb');
  t.style.backgroundImage = s ? `url(${s.url})` : '';
  t.innerHTML = n ? `<b>${n}</b>` : '';
}
export function keep(blob, scene) {
  let id = Date.now();
  while (shots.some((x) => x.id === id)) id++;
  const s = withUrl({ id, blob, scene, saved: false });
  shots.unshift(s);
  storage.put(s);
  thumb();
}
function film() {
  $('film').replaceChildren(
    ...shots.map((s) => {
      const b = document.createElement('button');
      b.dataset.i = s.id;
      b.setAttribute('aria-label', '사진');
      if (s === S.open) b.setAttribute('aria-current', 'true');
      b.style.backgroundImage = `url(${s.url})`;
      return b;
    }),
  );
}
async function view(s) {
  const img = $('still');
  img.src = s.url;
  try {
    await img.decode();
  } catch {
    return brief('이 사진은 열 수 없어요', 'JPG나 PNG 사진을 골라주세요', 2500);
  }
  if (S.open && !S.open.id && S.open !== s) URL.revokeObjectURL(S.open.url);
  pause();
  S.open = s;
  S.view = 'still';
  resetGuide(true);
  S.mode = 'auto';
  $('frame').style.setProperty('--ar', img.naturalWidth / img.naturalHeight);
  layout();
  film();
  draw(null);
  say('사진 살펴보는 중');
  await load();
  if (S.open === s) await study(true);
}
export async function study(fresh) {
  if (S.view !== 'still') return;
  const s = S.open;
  try {
    fromImage($('still'));
    if (fresh) {
      const found = await once();
      if (S.open !== s || S.view !== 'still') return;
      S.scene = s.scene || found;
      S.settled = true;
      S.mode = 'auto';
      resetGuide();
    }
    if ((S.scene === 'person' && !has('pose')) || (S.scene === 'cafe' && !has('things'))) S.scene = 'free';
    await look(performance.now());
  } catch (e) {
    console.error(e);
  }
}
function leave() {
  const s = S.open;
  $('still').removeAttribute('src');
  wipe();
  if (s && !s.id) URL.revokeObjectURL(s.url);
  back();
}
async function saveList(list) {
  if (await save(list)) {
    for (const s of list)
      if (s.id) {
        s.saved = true;
        storage.put(s);
      }
    thumb();
  }
}
// 한 번 더 눌러야 실행되는 버튼
function twice(id, label, run) {
  let t = 0;
  const off = () => {
    clearTimeout(t);
    t = 0;
    $(id).textContent = label;
  };
  $(id).onclick = () => {
    if (t) {
      off();
      run();
    } else {
      $(id).textContent = '한 번 더 누르기';
      t = setTimeout(off, 2500);
    }
  };
}
export async function setupAlbum() {
  $('thumb').onclick = () => (shots[0] ? view(shots[0]) : brief('아직 찍은 사진이 없어요'));
  $('film').onclick = (e) => {
    const b = e.target.closest('button'),
      s = b && shots.find((x) => x.id == b.dataset.i);
    if (s && s !== S.open) view(s);
  };
  $('back').onclick = leave;
  $('save').onclick = () => saveList([S.open]);
  $('all').onclick = () => saveList(shots.slice(0, SHARE_LIMIT));
  $('ask').onclick = () => askClaude(S.open);
  twice('del', '삭제', () => {
    const i = shots.indexOf(S.open);
    if (i < 0) return;
    const [s] = shots.splice(i, 1);
    storage.remove(s.id);
    thumb();
    const n = shots[Math.min(i, shots.length - 1)];
    n ? view(n) : leave();
    URL.revokeObjectURL(s.url);
  });
  twice('clear', '모두 삭제', () => {
    storage.clear();
    shots.splice(0).forEach((s) => URL.revokeObjectURL(s.url));
    thumb();
    leave();
  });
  $('file').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const blob = await strip(f);
    blob
      ? view(withUrl({ blob, scene: null }))
      : brief('이 사진은 열 수 없어요', 'JPG나 PNG 사진을 골라주세요', 2500);
  };
  const old = await storage.all();
  if (old?.length) shots.push(...old.sort((a, b) => b.id - a.id).map(withUrl));
  thumb();
}

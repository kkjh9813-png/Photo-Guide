// 장면 자동 인식: 사람, 물건, 바깥 풍경을 번갈아 살펴보고 장면을 바꾼다
import { S, resetGuide, withPeople } from '../state.js';
import { forgetAuto } from '../guide/auto.js';
import { SCENE_SWITCH_MS, SWAP_MS } from '../config.js';
import { FOOD, INDOOR, FURNITURE } from '../guide/cafe.js';
import { measure } from '../guide/person.js';
import { decide } from './decide.js';
import { readPlace } from './place.js';
import { hints } from './kinds.js';
let seen = {},
  shape = {}, // 알아본 것들이 말해 주는 곳 (kinds.js)
  sight = null, // 사람이 최근에 보인 비율 0~1
  sightAt = 0,
  tall = 0, // 보인 사람의 크기
  swapAt = 0,
  tick = 0,
  turn = 0,
  want = '',
  wantAt = 0;
const SEES = { pose: 'person', things: 'cafe', out: 'hor' },
  PROBES = Object.keys(SEES),
  HOME = { person: 'pose', wild: 'pose', urban: 'pose', cafe: 'things' };
// 카메라 화면에서 순서대로 안내할 때는 단서를 여러 번 본 평균으로 본다. 한 번 잘못 본 것에 장면이 바뀌지 않게
const blend = (now) => {
  for (const [k, v] of Object.entries(now)) seen[k] = (S.aiming || S.lock) && typeof v === 'number' && typeof seen[k] === 'number' ? seen[k] + (v - seen[k]) * 0.3 : v;
};
export const note = {
  pose(l) {
    const m = measure(l, S.ar);
    if (!(S.aiming || S.lock)) return void (seen.person = m ? m.h : 0);
    // 멀리 있는 사람은 자주 놓친다. 최근 몇 초에 얼마나 자주 보였는지로 있는지 없는지를 정한다
    const share = sight === null ? 1 : 1 - Math.exp(-Math.max(0, S.now - sightAt) / 4000);
    sight = (sight ?? 0) + ((m ? 1 : 0) - (sight ?? 0)) * share;
    sightAt = S.now;
    if (m) tall += (m.h - tall) * (tall ? 0.3 : 1);
    seen.person = sight > (seen.person ? 0.2 : S.lock ? 0.5 : 0.3) ? tall : 0;
  },
  things(D) {
    let cafe = 0;
    seen.indoor = D.some((d) => INDOOR.has(d.key));
    seen.furniture = D.some((d) => FURNITURE.has(d.key) && d.score >= 0.4);
    for (const d of D) {
      if (FOOD.has(d.key) && d.score >= 0.4 && d.w * d.h > 0.008) cafe += d.score;
      else if (d.key === 'dining table' && d.score >= 0.5) cafe += 0.5;
    }
    blend({ cafe });
  },
  place(p) {
    blend(readPlace(p));
  },
  kinds() {
    for (const [k, v] of Object.entries(hints())) shape[k] = shape[k] === undefined || S.view === 'still' ? v : shape[k] + (v - shape[k]) * 0.3;
  },
  out(c, l) {
    blend({ vert: c.roll === null ? 0 : c.vert, loose: c.vert, hor: l.horizon?.sure || 0 });
    seen.top = !!c.top;
  },
};
// 사진 분류의 단서에 알아본 물건의 단서를 더한다
function clues() {
  if (seen.inside === undefined && !Object.values(shape).some((v) => v >= 0.3)) return seen;
  const all = { ...seen };
  for (const k of ['inside', 'outside', 'nature', 'urban', 'street', 'building']) all[k] = Math.max(seen[k] || 0, shape[k] || 0);
  all.thing = shape.thing || 0;
  return all;
}
export function forget() {
  seen = {};
  shape = {};
  sight = null;
  tall = 0;
  want = '';
  swapAt = 0;
  S.settled = false;
}
// 이번에 추가로 살펴볼 것 (pose, things, out 가운데 하나 또는 없음)
export function nextProbe() {
  if (S.picked || S.front || S.scene === 'selfie') return null; // 직접 고른 장면만 본다
  const calm = withPeople(S.scene) ? seen.person : S.scene === 'cafe' ? seen.cafe : S.scene !== 'free',
    every = !S.settled ? 1 : calm ? 3 : 2;
  if (++tick % every) return null;
  const L = PROBES.filter((k) => k !== HOME[S.scene]);
  return L[turn++ % L.length];
}
function change(s) {
  if (s === S.scene) return;
  S.scene = s;
  S.mode = 'auto';
  forgetAuto();
  resetGuide();
}
// late면 아직 못 본 것이 있어도 본 것만으로 정한다
export function choose(now, late = false) {
  if (S.picked) return;
  if (S.front) {
    // 앞 카메라는 나를 찍는 것이므로 바로 셀카로 안내한다
    S.settled = true;
    return change('selfie');
  }
  if (S.scene === 'selfie') {
    forget();
    return change('free');
  }
  if (!S.settled) {
    if (!late && PROBES.some((k) => seen[SEES[k]] === undefined)) return;
    S.settled = true;
    change(decide(clues(), S.scene));
    return;
  }
  if (S.marks.length || S.taps.length || S.scene === 'now') return; // 직접 누른 곳이 있으면 장면을 바꾸지 않는다
  const s = decide(clues(), S.scene);
  if (s === S.scene) {
    want = '';
    return;
  }
  if (s !== want) {
    want = s;
    wantAt = now;
    return;
  }
  if (now - wantAt > SCENE_SWITCH_MS) {
    want = '';
    change(s);
  }
}
// 구도를 정한 뒤에 사람이 들어오거나 나간 채로 이어지면 true. 그때는 다시 살펴본다
export function swapped(now) {
  if (S.picked) return false;
  if (S.front || S.scene === 'selfie') return S.front !== (S.scene === 'selfie');
  if (withPeople(decide(clues(), S.scene)) === withPeople(S.scene) || S.marks.length) swapAt = 0;
  else swapAt ||= now;
  return swapAt > 0 && now - swapAt > SWAP_MS;
}
// 이 장면에서 권할 것이 없어 지금 화면의 선과 빈 곳으로 구도를 만들 때
export const improvise = (scene = 'now') => change(scene);
export const guess = () => decide(clues(), '');

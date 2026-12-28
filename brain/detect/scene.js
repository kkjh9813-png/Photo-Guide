// 장면 자동 인식: 사람, 물건, 바깥 풍경을 번갈아 살펴보고 장면을 바꾼다
import { S, resetGuide, withPeople } from '../state.js';
import { forgetAuto } from '../guide/auto.js';
import { SCENE_SWITCH_MS, SWAP_MS } from '../config.js';
import { FOOD, INDOOR, FURNITURE } from '../guide/cafe.js';
import { measure } from '../guide/person.js';
import { decide } from './decide.js';
import { readPlace } from './place.js';
let seen = {},
  swapAt = 0,
  tick = 0,
  turn = 0,
  want = '',
  wantAt = 0;
const SEES = { pose: 'person', things: 'cafe', out: 'hor' },
  PROBES = Object.keys(SEES),
  HOME = { person: 'pose', wild: 'pose', urban: 'pose', cafe: 'things' };
export const note = {
  pose(l) {
    const m = measure(l, S.ar);
    seen.person = m ? m.h : 0;
  },
  things(D) {
    seen.cafe = 0;
    seen.indoor = D.some((d) => INDOOR.has(d.key));
    seen.furniture = D.some((d) => FURNITURE.has(d.key) && d.score >= 0.4);
    for (const d of D) {
      if (FOOD.has(d.key) && d.score >= 0.4 && d.w * d.h > 0.008) seen.cafe += d.score;
      else if (d.key === 'dining table' && d.score >= 0.5) seen.cafe += 0.5;
    }
  },
  place(p) {
    Object.assign(seen, readPlace(p));
  },
  out(c, l) {
    seen.vert = c.roll === null ? 0 : c.vert;
    seen.loose = c.vert;
    seen.top = !!c.top;
    seen.hor = l.horizon?.sure || 0;
  },
};
export function forget() {
  seen = {};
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
    change(decide(seen, S.scene));
    return;
  }
  if (S.marks.length || S.taps.length) return; // 직접 누른 곳이 있으면 장면을 바꾸지 않는다
  const s = decide(seen, S.scene);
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
  if (withPeople(decide(seen, S.scene)) === withPeople(S.scene) || S.marks.length) swapAt = 0;
  else swapAt ||= now;
  return swapAt > 0 && now - swapAt > SWAP_MS;
}
export const guess = () => decide(seen, '');

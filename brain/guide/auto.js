// 자동: 지금 화면에 가장 어울리는 구도 하나를 골라 계속 쓴다. 사진을 찍어도 바꾸지 않는다
// 점수는 화면에 보이는 것(물, 창문, 나무 …), 사람 크기, 폰 각도, 줌이 그 구도와 얼마나 맞는지로 매긴다
import { S, withPeople } from '../state.js';
import { STORIES, fits } from './stories.js';
import { SNAP } from './snap.js';
import { modes as PERSON } from './person.js';
import { needs, visible } from './ideas.js';
const TELL_MS = 6000, // 고른 구도 이름을 보여 주는 시간
  WAIT_MS = 2500, // 더 어울리는 구도가 이만큼 이어져야 바꾼다
  MARGIN = 0.15; // 점수 차이가 이보다 작으면 그대로 둔다
let tally = {}, // 살펴보는 동안 모은 점수
  best = null,
  since = 0,
  toldAt = 0;
export function forgetAuto() {
  best = S.hold = null;
  toldAt = 0;
  tally = {};
}
export const forgetTally = () => (tally = {});
// 화면을 눌러 줘야 시작하는 구도
const TAP = new Set(['room-corner', 'room-window', 'room-door', 'room-detail', 'room-thirds']);
// 폰 각도나 줌이 이미 그 구도에 가까운지. [맞는지, 얼마나 맞는지 모를 때]
const POSE = {
  tele: () => S.zoom >= 1.8, detail: () => S.zoom >= 1.8, close: () => S.zoom >= 1.8, wide: () => S.zoom < 0.7,
  top: () => S.down !== null && S.down > 60, side: () => S.down !== null && S.down < 15, up: () => S.down !== null && S.down < -35,
};
// 구도 하나의 점수. m은 찾은 사람의 크기와 위치
export function rate(key, m) {
  const id = S.scene + '-' + key,
    own = STORIES[S.scene]?.[key],
    M = own || (withPeople(S.scene) ? SNAP[key] || PERSON[key] : null),
    need = needs[id];
  let v = 0.8;
  if (need) v += visible(id) ? (S.scene === 'cafe' ? 0.3 : 0.5) : -0.3;
  const asks = S.scene === 'cafe' ? own?.point : own?.ask || TAP.has(id);
  if (asks && !S.marks.length) {
    if (!own || !S.star || !fits(own, S.star)) v -= 0.6;
    else if (own.star !== true) v += 0.4; // 이 구도에 꼭 맞는 주제를 찾았다
  }
  if (m && M?.size) {
    const big = M.by === 'head' ? m.head : m.h,
      [lo, hi] = M.size;
    v += 0.35 * (big < lo ? Math.pow(big / lo, 1.5) : big > hi ? Math.pow(hi / big, 1.5) : 1);
  }
  if (M?.down && S.down !== null) {
    const off = Math.max(M.down[0] - S.down, S.down - M.down[1], 0);
    v += off ? -0.35 * Math.min(1, off / 30) : S.down > 28 || S.down < -14 ? 0.4 : 0.1; // 일부러 숙이거나 든 각도면 그 뜻을 살린다
  }
  if (own?.turned && m) v += Math.abs(m.turn) >= 0.18 ? 0.3 : -0.1;
  if (own?.tele) v += S.zoom >= own.tele - 0.3 ? 0.2 : -0.35;
  if (own?.wide) v += S.zoom < 0.7 ? 0.2 : -0.35;
  if (!M && POSE[key]) v += POSE[key]() ? 0.4 : -0.35;
  return v;
}
// list의 첫 번째는 그 장면의 기본 구도다. usual이면 기본을 조금 유리하게 본다
export function nextAuto(list, m, usual = true) {
  if (S.view === 'still') return list[0];
  if (S.lock) return (S.hold = S.lock.use || list[0]);
  const all = list.map((k, i) => ({ k, v: rate(k, m) - i * 0.01 + (usual && !i ? 0.15 : 0) }));
  // 5초 살펴보는 동안에는 점수를 모아 가장 꾸준히 높은 것을 고른다
  if (S.aiming) for (const c of all) c.v = tally[c.k] = (tally[c.k] || 0) + c.v;
  const marks = all.sort((a, b) => b.v - a.v),
    top = marks[0],
    now = marks.find((c) => c.k === best);
  if (!now || (S.aiming && top.k !== best)) {
    if (best !== null) S.st = {};
    best = top.k;
    since = S.now;
  } else if (top.k === best || S.st.ok || top.v < now.v + MARGIN) since = S.now;
  else if (S.now - since > WAIT_MS) {
    best = top.k;
    since = S.now;
    S.st = {};
    toldAt = 0;
  }
  S.hold = best === list[0] ? null : best;
  return best;
}
// 기본이 아닌 구도를 골랐으면 이름을 알려 준다
export function announce(a, name, now) {
  if (S.view !== 'live' || S.mode !== 'auto' || !S.hold) return a;
  toldAt ||= now;
  return now - toldAt < TELL_MS ? { ...a, tip: `지금은 '${name}' 구도가 잘 어울려요` } : a;
}

// 한 장면을 읽어 안내를 만든다: 인식 결과 → 흔들림 줄이기 → guide 폴더의 판단
import { S, onReset, withPeople } from '../state.js';
import * as personGuide from '../guide/person.js';
import * as snapGuide from '../guide/snap.js';
import { MORE } from '../guide/coach.js';
import * as cafeGuide from '../guide/cafe.js';
import * as landGuide from '../guide/landscape.js';
import * as cityGuide from '../guide/building.js';
import * as roomGuide from '../guide/room.js';
import * as freeGuide from '../guide/free.js';
import * as composeGuide from '../guide/compose.js';
import * as stories from '../guide/stories.js';
import * as selfieGuide from '../guide/selfie.js';
import { visible } from '../guide/ideas.js';
import { track, starBox, suit } from './star.js';
import { isTall } from './kinds.js';
import { nextAuto, TAP } from '../guide/auto.js';
import { mark, follow } from './lines.js';
const { measure } = personGuide,
  { THINGS, tidy } = cafeGuide;
let seenH = null, // 최근에 본 수평선
  smooth = null,
  held = null,
  lost = 9;
export function forgetMotion() {
  smooth = null;
  held = null;
  lost = 9;
  S.items = [];
}

// 선, 수평, 손으로 표시한 곳 읽기
function lines(f) {
  S.marks = S.marks.filter((k) => k.x > 0 && k.x < 1 && k.y > 0 && k.y < 1);
  S.marks.forEach((k, i) => {
    if (!k.t || k.w !== f.w || S.view !== 'live') S.marks[i] = Object.assign(mark(f, k.x, k.y), { w: f.w });
    else follow(f, k);
  });
  if (S.marks.some((k) => k.lost > 8)) {
    S.marks = S.marks.filter((k) => k.lost <= 8);
    S.st = {};
  }
  for (const p of S.taps) S.marks.push(Object.assign(mark(f, p.x, p.y), { w: f.w }));
  S.taps = [];
  track(f);
  return f;
}
const ease = (o, n, ks) => {
  if (o && S.view === 'live') for (const k of ks) n[k] = o[k] + (n[k] - o[k]) * 0.4;
  return n;
};
// 자동에서 견줄 인물 구도: 크기에 맞는 것, 폰 각도로 정하는 것, 필요한 것이 화면에 보이는 것
const personList = (m) => {
  const list = personGuide.autoList(m);
  return [...list, ...Object.keys(personGuide.modes).filter((k) => !list.includes(k) && (k === 'high' || k === 'low' || visible('person-' + k)))];
};
function person(l, now) {
  let m = measure(l, S.ar);
  if (!m) {
    if (++lost < 4 && S.last && S.view === 'live') return null;
    smooth = null;
    S.body = null;
    const tap = ['person', 'selfie'].includes(S.scene) ? null : S.marks[0];
    if (tap) { // 너무 작아 못 찾은 사람은 누른 곳으로 안내한다
      const use = S.mode === 'auto' ? S.hold || Object.keys(stories.STORIES[S.scene])[0] : S.mode,
        M = stories.STORIES[S.scene][use];
      return { ...stories.story({}, { ...M, to: [M.x ?? 'third', M.y] }, tap, S.st, known()), use };
    }
    S.st = {};
    return {
      raw: true,
      ok: false,
      boxes: [],
      pairs: [],
      lines: [],
      text: S.scene === 'selfie' ? selfieGuide.LOST : '사람이 화면에 들어오게 해주세요',
      tip: ['person', 'selfie'].includes(S.scene) ? '' : '멀리 있어 못 찾으면 사람을 톡 눌러주세요',
      zoom: null,
    };
  }
  lost = 0;
  smooth = m = ease(smooth, m, ['top', 'bottom', 'h', 'left', 'right', 'cx', 'eyeY', 'turn', 'head']);
  const selfie = S.scene === 'selfie',
    n = selfie ? selfieGuide.people(S.faces, now) : 0;
  let use = S.mode;
  if (S.mode === 'auto') {
    const list = selfie ? selfieGuide.autoList(n) : S.scene === 'person' ? personList(m) : Object.keys(stories.STORIES[S.scene]);
    use = S.autoMode = nextAuto(list, m, selfie || S.scene === 'person');
  }
  S.body = m;
  const zoom = S.view === 'live' ? S.zoom : 1;
  if (selfie) return { ...selfieGuide.advise(m, use, S.st, S.faces), use };
  const own = stories.STORIES[S.scene]?.[use];
  if (own) return { ...snapGuide.advise(m, own, zoom, S.st, S, own.tips[0]), use };
  if (snapGuide.SNAP[use]) return { ...snapGuide.advise(m, use, zoom, S.st, S, MORE['person-' + use][0]), use };
  const a = personGuide.advise(m, use, zoom, S.st);
  return { ...a, use, boxes: [m], pairs: [{ a: a.anchor, t: a.target }], lines: [] };
}
// 줌과 폰 각도. 이미 찍은 사진에서는 모른다. 더 확대할 수 없으면 확대하라고 되풀이하지 않게 충분한 것으로 본다
const known = () => (S.view === 'live' ? { zoom: S.zoom >= S.high - 0.05 ? 99 : S.zoom, low: S.low, down: S.down, roll: S.roll } : null);
// 자동에서 기본보다 더 어울리는 구도를 골랐으면 그 구도를 쓴다
function pickAuto(list, usual) {
  if (S.mode !== 'auto') return S.mode;
  nextAuto(list, null, usual);
  return (S.autoMode = S.hold) || 'auto';
}
function cafe(res) {
  const D = tidy(res.filter((d) => THINGS[d.key]).map((d) => ({ ...d, name: THINGS[d.key] })));
  if (S.view !== 'live') S.items = D;
  else {
    const next = [],
      left = [...D];
    for (const o of S.items) {
      let k = -1,
        bd = 0.2;
      left.forEach((d, i) => {
        const e =
          Math.hypot(d.x + d.w / 2 - o.x - o.w / 2, d.y + d.h / 2 - o.y - o.h / 2) +
          (d.key === o.key ? 0 : 0.08);
        if (e < bd) {
          bd = e;
          k = i;
        }
      });
      if (k >= 0) {
        const d = left.splice(k, 1)[0];
        next.push({ ...ease(o, d, ['x', 'y', 'w', 'h']), key: o.key, name: o.name, miss: 0, age: o.age + 1 });
      } else if (++o.miss < 5) next.push(o);
    }
    left.forEach((d) => next.push({ ...d, miss: 0, age: 0 }));
    S.items = next;
  }
  const seen = S.items.filter((i) => S.view !== 'live' || i.age > 0).sort((a, b) => b.w * b.h - a.w * a.h);
  const mine = S.marks.map((k) => ({
    tap: true,
    key: 'tap',
    name: '표시한 물건',
    x: k.x - 0.09,
    y: k.y - 0.07,
    w: 0.18,
    h: 0.14,
  }));
  const all = [
    ...mine,
    ...seen.filter(
      (i) =>
        !S.marks.some(
          (k) => k.x > i.x - 0.05 && k.x < i.x + i.w + 0.05 && k.y > i.y - 0.05 && k.y < i.y + i.h + 0.05,
        ),
    ),
  ];
  const mode = pickAuto(cafeGuide.autoList(all.length)),
    own = stories.STORIES.cafe[mode];
  if (own) {
    // 누른 곳이 먼저고, 없으면 가장 크게 보이는 것이 주인공. 의자처럼 음식이 아닌 것은 눌러야 한다
    const main = S.marks[0] || (own.point ? null : all[0] && { x: all[0].x + all[0].w / 2, y: all[0].y + all[0].h / 2, box: all[0] }),
      a = stories.story({}, own, main, S.st, known()),
      b = main?.box;
    if (b) a.boxes = [{ left: b.x, right: b.x + b.w, top: b.y, bottom: b.y + b.h, name: b.name }];
    return { ...a, use: mode };
  }
  return cafeGuide.advise(all, mode, S.view === 'live' ? S.zoom : 1, S.st, known());
}
// 구도를 정한 뒤 폰은 그대로인데 선만 사라지거나 건너뛰었으면 잘못 본 것이다. 한동안 앞의 것을 믿는다
const TRUST_MS = 8000;
const still = (o) => S.lock && S.down !== null && o.down !== null && Math.abs(S.down - o.down) < 5 && S.now - o.at < TRUST_MS;
function outdoors(f) {
  if (S.view === 'live') {
    held ??= {};
    for (const [k, ks] of [
      ['horizon', ['y', 'deg']],
      ['top', ['left', 'right', 'cx', 'top', 'bottom']],
    ]) {
      const o = held[k];
      if (f[k]) {
        const jump = o && Math.abs((f[k].y ?? f[k].cx) - (o.v.y ?? o.v.cx)) > 0.12;
        if (jump && (still(o) || ++o.j < 4)) f[k] = o.v;
        else {
          f[k] = jump ? f[k] : ease(o?.v, f[k], ks);
          held[k] = { v: f[k], n: 0, j: 0, at: S.now, down: S.down };
        }
      } else if (o && (still(o) || ++o.n < 6)) f[k] = o.v;
      else held[k] = null;
    }
    if (f.roll !== null) {
      f.roll = held.roll == null ? f.roll : held.roll + (f.roll - held.roll) * 0.35;
      f.lean = held.lean == null ? f.lean : held.lean + (f.lean - held.lean) * 0.35;
      held.roll = f.roll;
      held.lean = f.lean;
    } else held.roll = held.lean = null;
  }
  // 솟은 것이 알아본 건물이나 나무면 그 상자에 맞춰 너비를 좁힌다
  const s = S.star;
  const tight = f.top && isTall(s) && Math.abs(s.x - f.top.cx) < 0.2 && s.w < f.top.right - f.top.left;
  if (tight) f.top = { ...f.top, left: s.x - s.w / 2, right: s.x + s.w / 2, cx: s.x };
  const guide = { free: freeGuide, city: cityGuide, land: landGuide, room: roomGuide, view: stories.view, mix: stories.mix }[S.scene],
    list = guide.autoList(),
    picked = pickAuto(list, !!guide.advise),
    mode = picked === 'auto' && !guide.advise ? list[0] : picked,
    own = stories.STORIES[S.scene]?.[mode],
    names = own ? own.star : TAP[S.scene + '-' + mode] || true,
    // 누른 곳이 없으면 스스로 찾은 주제를 쓴다. 자동에서는 다른 단서(솟은 것, 방 전체)가 없을 때만
    star = !S.marks.length && !(mode === 'auto' && (f.top || S.scene === 'room')) ? suit(names) : null,
    tap = S.marks[0] || star,
    a = own ? stories.story(f, own, tap, S.st, known()) : guide.advise(f, mode, tap, S.st, known());
  if (tight && a.boxes[0] === f.top) a.boxes = [starBox(s)];
  if (star) {
    a.boxes = [starBox(star)];
    a.star = true;
  }
  return mode === S.mode ? a : { ...a, use: mode };
}
// got: { body, things, city, land } 가운데 이번에 살펴본 것
export const horizonNow = () => seenH && S.now >= seenH.at && S.now - seenH.at < 3000 ? seenH.v : null;
export function look(got, now) {
  if (got.land?.horizon) seenH = { v: got.land.horizon, at: now };
  if (withPeople(S.scene)) {
    if (got.land && S.scene !== 'person') lines(got.land); // 작은 사람을 누른 곳 따라가기
    return person(got.body, now);
  }
  if (S.scene === 'cafe') {
    if (got.land) lines(got.land);
    return cafe(got.things || []);
  }
  if (S.scene === 'now') {
    if (!got.city) return null;
    composeGuide.choose(got, now);
    return composeGuide.advise(lines(got.city), got, now);
  }
  const f = ['city', 'room', 'view'].includes(S.scene) ? got.city : got.land;
  return f ? outdoors(lines(f)) : null;
}
onReset(forgetMotion);

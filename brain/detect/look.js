// 한 장면을 읽어 안내를 만든다: 인식 결과 → 흔들림 줄이기 → guide 폴더의 판단
import { S, onReset } from '../state.js';
import * as personGuide from '../guide/person.js';
import * as snapGuide from '../guide/snap.js';
import { MORE } from '../guide/coach.js';
import * as cafeGuide from '../guide/cafe.js';
import * as landGuide from '../guide/landscape.js';
import * as cityGuide from '../guide/building.js';
import * as roomGuide from '../guide/room.js';
import * as freeGuide from '../guide/free.js';
import { nextAuto } from '../guide/auto.js';
import { ask } from '../guide/common.js';
import { mark, follow } from './lines.js';
const { measure } = personGuide,
  { THINGS, tidy } = cafeGuide;
let smooth = null,
  held = null,
  lost = 9,
  autoSince = 0;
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
  return f;
}
const ease = (o, n, ks) => {
  if (o && S.view === 'live') for (const k of ks) n[k] = o[k] + (n[k] - o[k]) * 0.4;
  return n;
};
function person(l, now) {
  let m = measure(l, S.ar);
  if (!m) {
    if (++lost < 4 && S.last && S.view === 'live') return null;
    smooth = null;
    S.st = {};
    return {
      raw: true,
      ok: false,
      boxes: [],
      pairs: [],
      lines: [],
      text: '사람이 화면에 들어오게 해주세요',
      tip: '',
      zoom: null,
    };
  }
  lost = 0;
  smooth = m = ease(smooth, m, ['top', 'bottom', 'h', 'left', 'right', 'cx', 'eyeY', 'turn', 'head']);
  let use = S.mode;
  if (S.mode === 'auto') {
    const p = nextAuto(personGuide.autoList(m));
    if (!S.autoMode || S.view === 'still') {
      S.autoMode = p;
    } else if (p === S.autoMode) autoSince = now;
    else if (now - autoSince > 1500) {
      S.autoMode = p;
      S.st = {};
      autoSince = now;
    }
    use = S.autoMode;
  }
  S.body = m;
  const zoom = S.view === 'live' ? S.zoom : 1;
  if (snapGuide.SNAP[use]) return { ...snapGuide.advise(m, use, zoom, S.st, S, MORE['person-' + use][0]), use };
  const a = personGuide.advise(m, use, zoom, S.st);
  return { ...a, use, boxes: [m], pairs: [{ a: a.anchor, t: a.target }], lines: [] };
}
// 줌과 폰 각도. 이미 찍은 사진에서는 모른다
const known = () => (S.view === 'live' ? { zoom: S.zoom, low: S.low, down: S.down } : null);
// 자동에서 다른 구도를 권하는 중이면 그 구도를 쓴다
function pickAuto(list) {
  if (S.mode !== 'auto') return S.mode;
  nextAuto(list, true);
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
  return cafeGuide.advise(all, pickAuto(cafeGuide.autoList(all.length)), S.view === 'live' ? S.zoom : 1, S.st, known());
}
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
        if (jump && ++o.j < 4) f[k] = o.v;
        else {
          f[k] = jump ? f[k] : ease(o?.v, f[k], ks);
          held[k] = { v: f[k], n: 0, j: 0 };
        }
      } else if (o && ++o.n < 6) f[k] = o.v;
      else held[k] = null;
    }
    if (f.roll !== null) {
      f.roll = held.roll == null ? f.roll : held.roll + (f.roll - held.roll) * 0.35;
      f.lean = held.lean == null ? f.lean : held.lean + (f.lean - held.lean) * 0.35;
      held.roll = f.roll;
      held.lean = f.lean;
    } else held.roll = held.lean = null;
  }
  const guide = { free: freeGuide, city: cityGuide, land: landGuide, room: roomGuide }[S.scene],
    mode = pickAuto(guide.autoList()),
    a = guide.advise(f, mode, S.marks[0], S.st, known());
  // 확대 구도 다음에 넓은 구도를 권할 때는 줌부터 되돌린다
  if (S.hold && ['sky', 'ground', 'corner', 'window', 'door'].includes(mode) && S.zoom > 1.5) ask(Object.assign(a, { raw: false, ok: false }), '1배로 되돌려 넓게 담아보세요', 1);
  return mode === S.mode ? a : { ...a, use: mode };
}
// got: { body, things, city, land } 가운데 이번에 살펴본 것
export function look(got, now) {
  if (S.scene === 'person') return person(got.body, now);
  if (S.scene === 'cafe') {
    if (got.land) lines(got.land);
    return cafe(got.things || []);
  }
  const f = S.scene === 'city' || S.scene === 'room' ? got.city : got.land;
  return f ? outdoors(lines(f)) : null;
}
onReset(forgetMotion);

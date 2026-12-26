// 한 장면을 읽어 안내를 만든다: 인식 결과 → 흔들림 줄이기 → guide 폴더의 판단 → 화면 표시
import { S } from '../state.js';
import * as personGuide from '../guide/person.js';
import * as cafeGuide from '../guide/cafe.js';
import * as landGuide from '../guide/landscape.js';
import * as cityGuide from '../guide/building.js';
import * as freeGuide from '../guide/free.js';
import { area, read, mark, follow } from './lines.js';
import { work, ratio, shrink } from './frame.js';
import { sense } from './models.js';
import { note } from './scene.js';
import { present } from '../ui/message.js';
import { drawModes } from '../ui/modes.js';
const { measure, pickMode } = personGuide,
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
function lines() {
  const f = read(...shrink(S.scene === 'city' ? area.city : area.land), S.scene === 'city');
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
  let m = measure(l, ratio());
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
  smooth = m = ease(smooth, m, ['top', 'bottom', 'h', 'left', 'right', 'cx', 'eyeY', 'turn']);
  let use = S.mode;
  if (S.mode === 'auto') {
    const p = pickMode(m);
    if (!S.autoMode || S.view === 'still') {
      if (S.autoMode !== p) {
        S.autoMode = p;
        drawModes();
      }
    } else if (p === S.autoMode) autoSince = now;
    else if (now - autoSince > 1500) {
      S.autoMode = p;
      S.st = {};
      autoSince = now;
      drawModes();
    }
    use = S.autoMode;
  }
  const a = personGuide.advise(m, use, S.view === 'live' ? S.zoom : 1, S.st);
  return { ...a, use, boxes: [m], pairs: [{ a: a.anchor, t: a.target }], lines: [] };
}
function cafe(res) {
  const w = work.width,
    h = work.height,
    D = tidy(
      res.detections.map((d) => {
        const c = d.categories[0],
          b = d.boundingBox;
        return {
          key: c.categoryName,
          name: THINGS[c.categoryName],
          score: c.score,
          x: b.originX / w,
          y: b.originY / h,
          w: b.width / w,
          h: b.height / h,
        };
      }),
    );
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
  return cafeGuide.advise(all, S.mode, S.view === 'live' ? S.zoom : 1, S.st);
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
  return S.scene === 'free'
    ? freeGuide.advise(f, S.mode, S.marks[0], S.st)
    : (S.scene === 'city' ? cityGuide : landGuide).advise(f, S.mode, S.marks[0], S.st);
}
export async function look(now) {
  const sc = S.scene,
    md = S.mode;
  let a, r;
  if (sc === 'person') {
    r = await sense('pose', work);
    note.pose(r);
    a = () => person(r.landmarks[0], now);
  } else if (sc === 'cafe') {
    r = await sense('things', work);
    note.things(r);
    a = () => {
      lines();
      return cafe(r);
    };
  } else a = () => outdoors(lines());
  if (sc !== S.scene || md !== S.mode || S.view === 'start') return;
  a = a();
  if (a) present(a, now);
}

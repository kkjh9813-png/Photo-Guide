// 인물: 몸의 관절 좌표(0~1)로 크기와 위치를 맞춘다
import { move, phone, step, done, betterZoom, byZoom, sizing, before, slackOf } from './common.js';
import { S } from '../state.js';
import { SNAP } from './snap.js';
import { names } from './stories.js';
export const modes = {
  auto: { name: '자동' },
  thirds: { name: '삼분할', size: [0.5, 0.92], tip: '바라보는 쪽에 여백을 남기면 사진이 편안해 보여요' },
  center: { name: '중앙', size: [0.5, 0.9], tip: '좌우가 대칭인 배경에서 특히 잘 어울려요' },
  full: { name: '전신', size: [0.58, 0.78], tip: '폰을 허리 높이로 낮추면 다리가 길어 보여요' },
  bg: { name: '배경 속 인물', size: [0.22, 0.42], tip: '사람은 작게, 배경은 넓게 담아요' },
  ...SNAP, // 스냅 구도 (snap.js)
  ...names('person'),
};
const PEOPLE = modes;
const seen = (p) => p && (p.visibility ?? 1) > 0.5 && p.x > -0.02 && p.x < 1.02 && p.y > -0.02 && p.y < 1.01;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function measure(l, ar = 0.75) {
  const k = ar / 0.75; // 가로 화면에서는 같은 폭이 더 작은 숫자로 나온다
  if (!l || !(seen(l[0]) || (seen(l[11]) && seen(l[12])))) return null;
  const sh = mid(l[11], l[12]),
    hip = mid(l[23], l[24]),
    ear = mid(l[7], l[8]),
    nose = l[0];
  const neck = Math.max(0.01, sh.y - nose.y);
  const top = nose.y - neck * 0.8;
  const feet = [27, 28, 29, 30, 31, 32].map((i) => l[i]).filter(seen);
  const full = seen(l[27]) || seen(l[28]);
  const bottom = full ? Math.min(1, Math.max(...feet.map((p) => p.y)) + 0.01) : 1;
  const xs = l.filter(seen).map((p) => p.x),
    pad = (neck * 0.35) / k;
  const turn = ((nose.x - ear.x) * k) / neck;
  return {
    top,
    bottom,
    full,
    h: bottom - Math.max(0, top),
    left: Math.max(0, Math.min(...xs) - pad),
    right: Math.min(1, Math.max(...xs) + pad),
    cx: seen(l[23]) || seen(l[24]) ? (sh.x + hip.x) / 2 : sh.x,
    eyeY: (l[2].y + l[5].y) / 2,
    turn,
    head: neck, // 코에서 어깨까지. 얼굴이 얼마나 크게 보이는지 잴 때 쓴다
    kneeCut: !full && [25, 26].some((i) => l[i].y > 0.95 && l[i].y < 1.06),
  };
}
export const pickMode = (m) => (m.full ? (m.h < 0.45 ? 'bg' : 'full') : m.head > 0.27 ? 'close' : 'thirds');
// 자동에서 차례로 권할 구도. 첫 번째가 지금 화면에 가장 어울리는 것
export const autoList = (m) => [
  pickMode(m),
  ...(m.full ? (m.h < 0.45 ? ['line', 'step', 'back', 'sit', 'full', 'low', 'toward', 'below'] : ['low', 'wind', 'back', 'sit', 'bg', 'close', 'dutch', 'toward', 'below', 'cast']) : ['close', 'half', 'gaze', 'window', 'high', 'center', 'thirds', 'glance', 'cradle', 'rain']),
];

// st: 직전 상태(흔들림 방지용) {side, ok}
export function advise(m, mode, zoom, st) {
  const M = PEOPLE[mode],
    slack = slackOf(st);
  let anchor, target;
  if ((mode === 'thirds' || mode === 'bg') && !(S.lock && st.side)) {
    if (Math.abs(m.turn) > 0.3) st.side = m.turn > 0 ? 1 / 3 : 2 / 3;
    else if (!st.side || Math.abs(m.cx - st.side) > 0.24) st.side = m.cx < 0.5 ? 1 / 3 : 2 / 3;
  }
  if (mode === 'thirds') {
    anchor = { x: m.cx, y: m.eyeY };
    target = { x: st.side, y: 1 / 3 };
  }
  if (mode === 'center') {
    anchor = { x: m.cx, y: m.eyeY };
    target = { x: 0.5, y: 0.36 };
  }
  if (mode === 'full') {
    anchor = { x: m.cx, y: m.bottom };
    target = { x: 0.5, y: 0.87 };
  }
  if (mode === 'bg') {
    anchor = { x: m.cx, y: (m.top + m.bottom) / 2 };
    target = { x: st.side, y: 0.62 };
  }
  const out = { anchor, target, ok: false, tip: M.tip, zoom: null };
  const [lo, hi] = M.size,
    want = (lo + hi) / 2;
  const sized = (dir, text, known = true) => {
    out.zoom = betterZoom(zoom, dir, known ? m.h / want : 1.5);
    if (S.stage === 'lens') return byZoom(out, zoom);
    return step(out, dir < 0 ? 'back' : 'near', text, known && m.h / want);
  };
  const cut = (mode === 'full' || mode === 'bg') && !m.full;
  out.r = cut ? 1.5 : m.h > hi ? m.h / hi : m.h < lo ? m.h / lo : 1;
  if (sizing() && mode === 'full' && !m.full) return sized(-1, '발끝까지 나오게 뒤로 물러나세요', false);
  if (sizing() && mode === 'bg' && !m.full) return sized(-1, '배경이 넓게 보이게 뒤로 물러나세요', false);
  if (sizing() && m.h > hi + slack) return sized(-1, '한 걸음 뒤로 물러나세요');
  // 머리가 잘렸거나 작은 사람이 가장자리에 있으면 거리보다 위치를 먼저 맞춘다
  if (!before() && m.top < 0.01 && mode !== 'thirds') {
    phone(out, 0, 0.12 - m.top);
    return out;
  }
  if (!S.stage && m.h < lo - slack && move(out, 0.5 - m.cx, 0.5 - (m.top + m.bottom) / 2, 0.14, 0.14)) return out;
  if (sizing() && m.h < lo - slack) return sized(1, '한 걸음 다가가세요');
  if (before()) return done(out);
  const dx = target.x - anchor.x,
    dy = target.y - anchor.y,
    tx = 0.055 + slack,
    ty = 0.06 + slack;
  if (!move(out, dx, dy, tx, ty)) done(out);
  if (m.kneeCut && mode !== 'bg') out.tip = '무릎에서 잘려요. 허벅지까지만 담거나 발끝까지 담아보세요';
  return out;
}

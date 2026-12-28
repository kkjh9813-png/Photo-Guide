// 화면에 그릴 것 목록 만들기. 실제로 그리는 일은 앱의 GuideView.swift가 한다
// 선: { d: [0,x,y 이동 | 1,x,y 선 | 2,cx,cy,r,시작각,끝각,시계방향], c: 색, a: 투명도, w: 굵기, f: 채우기, dash }
// 글자: { t: 글, x, y, s: 크기, c: 색, left: 왼쪽 맞춤 } — y는 글자 아랫줄
import { S, onReset } from './state.js';
import { STORIES, gridOf } from './guide/stories.js';
const YELLOW = '#ffd60a',
  WHITE = '#ffffff',
  BLACK = '#000000',
  GREEN = '#6df0a8',
  CORAL = '#ff6b57',
  R = 15; // 동그라미 반지름
const circle = (x, y, r) => [2, x, y, r, 0, Math.PI * 2, 1];
const line = (d, w = 3, c = YELLOW) => [
  { d, c: BLACK, a: 0.6, w: w + 3 },
  { d, c, a: 1, w },
];
const ring = (x, y, r, c) => [
  { d: circle(x, y, r), c: BLACK, a: 0.6, w: 5.5 },
  { d: circle(x, y, r), c, a: 1, w: 2.5 },
];
const dot = (x, y, r, c) => [{ d: circle(x, y, r), c: BLACK, a: 0.6, w: 1.5, f: c }];
const label = (x, y, t) => ({ t, x, y, s: 15, c: YELLOW });
const percent = (v) => Math.max(5, Math.round((v * 100) / 5) * 5) + '%';
// (x, y)에서 (X, Y)로 가는 가는 화살표
function thin(x, y, X, Y) {
  const L = Math.hypot(X - x, Y - y) || 1,
    u = (X - x) / L,
    v = (Y - y) / L,
    h = Math.min(9, L * 0.45);
  return line([
    0, x, y, 1, X, Y,
    0, X - h * (u + v), Y - h * (v - u), 1, X, Y, 1, X - h * (u - v), Y - h * (v + u),
  ]);
}
// 도착 동그라미. 숫자는 화살표를 가리지 않는 쪽에 쓴다
const goal = (x, y, text, tall) => [
  ...ring(x, y, R, WHITE),
  tall ? label(x + R + 24, y + 5, text) : label(x, y + R + 19, text),
];

let shape = null; // 부드럽게 따라가는 현재 값
onReset(() => (shape = null));
// 얼마나, 어디로 움직일지 보여 주는 작은 표시
// 옮기기: 화면 가운데 점에서 목표 동그라미까지. 폰을 움직이면 동그라미가 가운데로 다가와 겹친다
// 돌리기: 흰 선(똑바로)에 노란 선(지금)을 맞춘다 · 앞뒤: 흰 동그라미에 노란 동그라미 크기를 맞춘다
export function arrow(act) {
  if (!act || act.type === 'item') {
    shape = null;
    return [];
  }
  const { W, H } = S,
    want =
      act.type === 'move'
        ? [-act.dx * W, -act.dy * H]
        : act.type === 'turn'
          ? [act.deg, 0]
          : [act.ratio || (act.dir === 'back' ? 1.4 : 0.6), 0];
  if (shape?.type !== act.type) shape = { type: act.type, v: want };
  else shape.v = shape.v.map((a, i) => a + (want[i] - a) * 0.5);
  const [a, b] = shape.v,
    x = W / 2,
    y = H / 2;
  if (act.type === 'move') {
    const L = Math.hypot(a, b) || 1,
      lim = Math.min(1, (x - 34) / Math.abs(a || 1), (y - 64) / Math.abs(b || 1)), // 화면 밖으로 나가지 않게
      X = x + a * lim,
      Y = y + b * lim,
      gap = R + 4;
    return [
      ...dot(x, y, 5, YELLOW),
      ...(L * lim > gap + 14 ? thin(x + (a / L) * 9, y + (b / L) * 9, X - (a / L) * gap, Y - (b / L) * gap) : []),
      ...goal(X, Y, percent(Math.max(Math.abs(act.dx), Math.abs(act.dy))), Math.abs(b) > Math.abs(a)),
    ];
  }
  if (act.type === 'turn') {
    const r = (Math.max(-20, Math.min(20, a)) * 2 * Math.PI) / 180, // 작은 기울기도 보이게 두 배로 그린다
      c = 54 * Math.cos(r),
      d = 54 * Math.sin(r),
      k = a > 0 ? 1 : -1, // 1이면 시계 방향
      ex = x + k * 26,
      ey = y - 34,
      cy = ey + Math.sqrt(43 * 43 - 26 * 26),
      t = Math.atan2(ey - cy, 26);
    return [
      ...line([0, x - 54, y, 1, x + 54, y], 2.5, WHITE),
      ...line([0, x - c, y - d, 1, x + c, y + d]),
      ...line(k > 0 ? [2, x, cy, 43, Math.PI - t, t, 1] : [2, x, cy, 43, t, Math.PI - t, 0]),
      ...line([0, ex - k * 11, ey - 2, 1, ex, ey, 1, ex + k, ey - 12]),
      label(x, y + 42, Math.max(1, Math.round(Math.abs(a))) + '°'),
    ];
  }
  const r = Math.max(6, Math.min(44, 22 * a)),
    name = act.dir === 'back' ? '뒤로' : '앞으로';
  return [
    ...ring(x, y, 22, WHITE),
    ...ring(x, y, r, YELLOW),
    label(x, y + Math.max(r, 22) + 21, act.ratio ? `${name} ${percent(Math.abs(act.ratio - 1))}` : name),
  ];
}

const T3 = [
    [1 / 3, 2 / 3],
    [1 / 3, 2 / 3],
  ],
  GRID = {
    person: {
      center: [[0.5], [0.36]],
      full: [[0.5], [0.12, 0.87]],
      frame: [[0.5], [0.56]],
      line: [[0.5], [0.64]],
      low: [[0.5], [0.9]],
      dutch: [[0.5], [0.55]],
      close: [[0.5], [0.4]],
      high: [[0.5], [0.36]],
      back: [[0.5], [0.58]],
    },
    cafe: { center: [[0.5], [0.5]], close: [[0.5], [0.5]], top: [[0.5], [0.5]], side: [[0.5], [0.55]] },
    land: { half: [[1 / 3, 2 / 3], [0.5]], road: [[0.5], [0.42]] },
    city: { center: [[0.5], []], alley: [[0.5], [0.45]], up: [[0.5], [0.5]] },
    room: { center: [[0.5], []], corner: [[0.5], []], wide: [[0.5], []], door: [[0.5], [0.5]] },
    now: { sym: [[0.5], []], frame: [[0.5], [0.5]], tri: [[0.5], [0.5]] },
    free: { center: [[0.5], [0.5]], close: [[0.5], [0.5]], top: [[0.5], [0.5]] },
  };
const rules = (d) => [
  { d, c: BLACK, a: 0.25, w: 3 },
  { d, c: WHITE, a: 0.7, w: 1 },
];
// 살펴보는 동안의 동그라미. 남은 만큼 채워지고 가운데에 남은 초를 쓴다
export const waitRing = ({ part, left }) => {
  const x = S.W / 2,
    y = S.H / 2,
    out = ring(x, y, 28, WHITE);
  if (part > 0.02) out.push({ d: [2, x, y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(0.999, part), 1], c: YELLOW, a: 1, w: 5 });
  return [...out, { ...label(x, y + 8, String(left)), s: 22, c: WHITE }];
};
// 안내를 껐을 때 보이는 보통 격자
export const plainGrid = () => rules([1 / 3, 2 / 3].flatMap((v) => [0, v * S.W, 0, 1, v * S.W, S.H, 0, 0, v * S.H, 1, S.W, v * S.H]));
// 구도선, 테두리, 주인공 표시점
export function overlay(d) {
  const { W, H } = S,
    use = d?.use || d?.kind || (S.mode === 'auto' ? 'thirds' : S.mode),
    own = STORIES[S.scene]?.[use],
    [vs, hs] = own ? gridOf(own) : GRID[S.scene]?.[use] || T3,
    g = [...vs.flatMap((x) => [0, x * W, 0, 1, x * W, H]), ...hs.flatMap((y) => [0, 0, y * H, 1, W, y * H])],
    out = S.grid ? rules(g) : [];
  if (!d) return out;
  // 즉석 구도에서 찾은 선, 틀, 세모
  for (const p of d.paths || []) out.push(...line(p.flatMap(([x, y], i) => [i ? 1 : 0, x * W, y * H]), 3, d.ok ? GREEN : YELLOW));
  const c = d.ok ? GREEN : CORAL;
  for (const l of d.lines) {
    if (l.roll !== undefined) {
      if (Math.abs(l.roll) > 2) {
        const k = Math.tan((l.roll * Math.PI) / 180) * H * 0.22;
        out.push({ d: [0, W / 2 + k, H * 0.28, 1, W / 2 - k, H * 0.72], c, a: 1, w: 3 });
        out.push({ d: [0, W / 2, H * 0.28, 1, W / 2, H * 0.72], c: WHITE, a: 1, w: 3, dash: [7, 6] });
      }
      continue;
    }
    const k = (Math.tan((l.deg * Math.PI) / 180) * W) / 2,
      y = l.y * H;
    out.push({ d: [0, 0, y - k, 1, W, y + k], c, a: 1, w: 3 });
  }
  d.boxes.forEach((m, i) => {
    const x = Math.max(0.005, m.left) * W,
      r = Math.min(0.995, m.right) * W,
      t = Math.max(0.01, m.top) * H,
      b = Math.min(0.99, m.bottom) * H,
      q = Math.min(22, (r - x) / 3, (b - t) / 3);
    out.push({
      d: [
        0, x, t + q, 1, x, t, 1, x + q, t, 0, r - q, t, 1, r, t, 1, r, t + q,
        0, r, b - q, 1, r, b, 1, r - q, b, 0, x + q, b, 1, x, b, 1, x, b - q,
      ],
      c: d.move !== undefined && d.move !== i ? WHITE : c,
      a: 1,
      w: 3,
    });
    if (m.name) out.push({ t: m.name, x: x + 7, y: b - 8, s: 14, c: WHITE, left: 1 });
  });
  // 물건을 옮길 때만 그 물건에서 새 자리까지 화살표를 그린다
  d.pairs.forEach((p) => {
    const x = p.a.x * W,
      y = Math.min(p.a.y, 0.985) * H;
    if (d.act?.type === 'item' && d.act.i === p.i) {
      const X = x + d.act.dx * W,
        Y = y + d.act.dy * H,
        L = Math.hypot(X - x, Y - y) || 1,
        k = Math.max(0, L - 19) / L;
      out.push(
        ...dot(x, y, 5, YELLOW),
        ...thin(x, y, x + (X - x) * k, y + (Y - y) * k),
        ...goal(X, Y, percent(Math.max(Math.abs(d.act.dx), Math.abs(d.act.dy))), Math.abs(Y - y) > Math.abs(X - x)),
      );
    } else if (d.ok || !d.boxes.length) out.push(...dot(x, y, 7, c));
  });
  return out;
}

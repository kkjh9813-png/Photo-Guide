// 스냅 사진 구도. 사진가들이 자주 쓰는 구도를 폰이 재면서 안내한다 (출처: docs/advice-sources.md)
// size: 사람 키가 화면에서 차지할 비율 (by가 head면 코에서 어깨까지) · at: 기준점(eye 눈, mid 가운데, feet 발) · x, y: 놓을 자리 (x가 없으면 삼분할선)
import { setup, edge } from './stories.js';
import { S } from '../state.js';
import { move, phone, step, turn, done, ask, betterZoom, byZoom, sizing, lensing, before, loose, slackOf } from './common.js';
export const SNAP = {
  gaze: { name: '시선 여백', size: [0.5, 0.92], at: 'eye', y: 1 / 3 },
  frame: { name: '액자', size: [0.35, 0.62], at: 'mid', x: 0.5, y: 0.56 },
  line: { name: '길 따라', size: [0.24, 0.45], at: 'mid', x: 0.5, y: 0.64 },
  low: { name: '로우앵글', size: [0.6, 0.84], at: 'feet', x: 0.5, y: 0.9, full: true, down: [-30, -4],
    say: ['너무 올려다보고 있어요. 폰을 조금 세우세요', '폰을 무릎 높이로 낮추고 살짝 올려다보세요'] },
  flow: { name: '소품과 함께', size: [0.38, 0.82], at: 'eye', y: 0.36 },
  sil: { name: '실루엣', size: [0.35, 0.85], at: 'mid', y: 0.58 },
  dutch: { name: '기울이기', size: [0.45, 0.9], at: 'mid', x: 0.5, y: 0.55, tilt: [7, 17] },
  close: { name: '클로즈업', size: [0.24, 0.42], by: 'head', at: 'eye', x: 0.5, y: 0.4, near: '2배로 확대하거나 한 걸음 다가가세요' },
  high: { name: '하이앵글', size: [0.45, 1], at: 'eye', x: 0.5, y: 0.36, down: [18, 60],
    say: ['폰을 머리 위로 들고 살짝 내려다보세요', '너무 내려다보고 있어요. 폰을 조금 세우세요'] },
  back: { name: '뒷모습', size: [0.35, 0.8], at: 'mid', x: 0.5, y: 0.58 },
};
// 인물과 함께 담기 좋은 물건
export const PROPS = {
  handbag: '가방', backpack: '배낭', umbrella: '우산', cup: '컵', 'wine glass': '잔', bottle: '병', book: '책',
  vase: '꽃병', 'potted plant': '화분', cake: '케이크', bicycle: '자전거', bench: '벤치', chair: '의자',
  dog: '강아지', cat: '고양이', boat: '배',
};
const say = (o, text) => {
  o.text = text;
  o.act = null;
  return o;
};
// x: { down: 폰이 아래를 보는 각도, roll: 시계 방향으로 기운 각도, props: 소품 목록, shade: {inside, around} }. 모르면 null
export function advise(m, key, zoom, st, x, first) {
  const M = typeof key === 'string' ? SNAP[key] : key, // stories.js의 구도는 규칙을 그대로 받는다
    slack = slackOf(st),
    [lo, hi] = M.size,
    lens = S.stage !== 'walk' ? 1 : M.tele && x.zoom < M.tele ? M.tele / x.zoom : M.wide && x.low <= 0.6 && x.zoom > 0.7 ? 0.5 / x.zoom : 1, // 걷는 단계에서는 줌을 바꾼 뒤의 크기로 어림한다
    big = (M.by === 'head' ? m.head : m.h) * lens,
    want = (lo + hi) / 2,
    mid = (m.top + m.bottom) / 2,
    ay = { eye: m.eyeY, mid, feet: m.bottom }[M.at];
  if (S.lock && st.side); // 정한 자리는 그대로 둔다
  else if (Math.abs(m.turn) > 0.3) st.side = m.turn > 0 ? 1 / 3 : 2 / 3; // 바라보는 쪽을 비운다
  else if (!st.side || Math.abs(m.cx - st.side) > 0.24) st.side = m.cx < 0.5 ? 1 / 3 : 2 / 3;
  const target = { x: M.x === 'edge' ? edge(st, m.cx) : (M.x ?? st.side), y: M.y },
    anchor = { x: m.cx, y: ay },
    o = { anchor, target, ok: false, tip: first, zoom: null, boxes: [m], pairs: [{ a: anchor, t: target }], lines: [] };
  const sized = (dir, text, known = true) => {
    o.zoom = betterZoom(zoom, dir, known ? big / want : 1.5);
    if (S.stage === 'lens') {
      if (M.tele || M.wide) o.zoom = null; // 배율이 정해진 구도
      return byZoom(o, zoom);
    }
    return step(o, dir < 0 ? 'back' : 'near', text, known && big / want);
  };
  // 줌과 폰 자세부터
  if (!lensing());
  else if (M.tips) {
    if (setup(o, M, st, x.view === 'live' ? x : null)) return o;
  } else if (M.down && x.down !== null) {
    const s = loose(st) ? (S.lock ? 8 : 2) : 0;
    if (x.down > M.down[1] + s) return ask(o, M.say[1]);
    if (x.down < M.down[0] - s) return ask(o, M.say[0]);
  }
  // 거리와 위치
  o.r = M.full && !m.full ? 1.5 : big > hi ? big / hi : big < lo ? big / lo : 1;
  if (sizing() && M.full && !m.full) return sized(-1, '발끝까지 나오게 뒤로 물러나세요', false);
  if (sizing() && big > hi + slack) return sized(-1, '한 걸음 뒤로 물러나세요');
  if (!before() && m.top < 0.01 && M.at !== 'eye') {
    phone(o, 0, 0.12 - m.top);
    return o;
  }
  if (sizing() && big < lo - slack * (M.by ? 0.5 : 1)) {
    if (!S.stage && move(o, 0.5 - m.cx, 0.5 - (M.by ? m.eyeY : mid), M.by ? 0.2 : 0.14, M.by ? 0.2 : 0.14)) return o;
    return sized(1, (zoom < 1.8 && M.near) || '한 걸음 다가가세요');
  }
  if (before()) return done(o);
  if (M.tilt && x.roll !== null) {
    if (!st.lean) st.lean = x.roll < -3 ? -1 : 1;
    const now = x.roll * st.lean;
    if (now < M.tilt[0] - (st.ok ? 1.5 : 0) || now > M.tilt[1] + (st.ok ? 1.5 : 0)) {
      turn(o, st.lean * 12 - x.roll);
      return o;
    }
  }
  if (move(o, target.x - anchor.x, target.y - anchor.y, 0.055 + slack, 0.065 + slack)) return o;
  // 구도마다 마지막으로 볼 것
  if (key === 'gaze' && Math.abs(m.turn) < 0.18) return say(o, '옆이나 먼 곳을 바라보게 해보세요');
  if (key === 'flow') return prop(o, m, st, x.props);
  if (key === 'sil' && x.shade) {
    const { inside, around } = x.shade;
    if (around - inside < 45) return say(o, '밝은 하늘이나 창문을 등지게 해보세요');
    if (inside > 70) return say(o, '밝은 배경을 톡 누르고 아래로 밀어 어둡게 하세요');
  }
  return done(o);
}
// 소품은 인물의 대각선 아래에
function prop(o, m, st, props) {
  const p = props?.[0];
  if (!p) return say(o, '가방이나 컵을 반대쪽 아래에 놓아보세요');
  const a = { x: p.x + p.w / 2, y: p.y + p.h / 2 },
    t = { x: st.side < 0.5 ? 0.68 : 0.32, y: 0.74 };
  o.boxes = [m, { left: p.x, right: p.x + p.w, top: p.y, bottom: p.y + p.h, name: PROPS[p.key] }];
  o.pairs = [o.pairs[0], { a, t, i: 1 }];
  const dx = t.x - a.x,
    dy = t.y - a.y,
    wide = Math.abs(dx) > (st.ok ? 0.19 : 0.15),
    tall = dy > (st.ok ? 0.22 : 0.18); // 더 아래에 있는 것은 괜찮다
  if (!wide && !tall) return done(o);
  const h = wide ? (dx > 0 ? '오른쪽' : '왼쪽') : '';
  o.move = 1;
  o.act = { type: 'item', i: 1, dx: wide ? dx : 0, dy: tall ? dy : 0 };
  o.text = `${PROPS[p.key]} 위치를 화면 ${[h, tall ? '아래' : ''].filter(Boolean).join(' ')}로 옮기세요`.replace('오른쪽로', '오른쪽으로').replace('왼쪽로', '왼쪽으로');
  return o;
}
// 사람 부분과 나머지의 평균 밝기
export function shade(a, w, h, m) {
  let s = 0, c = 0, S = 0, C = 0;
  const cx = (m.left + m.right) / 2, half = ((m.right - m.left) / 2) * 0.45; // 팔 사이로 보이는 배경을 빼려고 몸통만 본다
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, v = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2], X = x / w, Y = y / h;
      if (Y > m.top && Y < m.bottom && Math.abs(X - cx) < half) { s += v; c++; }
      else if (Y < 0.7 && (X < m.left || X > m.right)) { S += v; C++; }
    }
  return c && C ? { inside: s / c, around: S / C } : null;
}

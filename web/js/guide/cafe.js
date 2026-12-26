// 카페: 전체 크기 → 전체 위치(폰을 움직임) → 물건 하나씩
import { near, move, step, done, betterZoom } from './common.js';
export const modes = {
  auto: { name: '자동' },
  center: { name: '중앙' },
  thirds: { name: '삼분할' },
  diag: { name: '대각선' },
  tri: { name: '삼각형' },
};
// 인식 모델이 아는 물건과 화면에 보일 이름. 여기에 없는 물건은 무시한다
export const THINGS = {
  cup: '컵',
  'wine glass': '잔',
  bottle: '병',
  bowl: '그릇',
  cake: '케이크',
  donut: '도넛',
  sandwich: '샌드위치',
  pizza: '피자',
  'hot dog': '핫도그',
  apple: '사과',
  orange: '오렌지',
  banana: '바나나',
  vase: '꽃병',
  'potted plant': '화분',
  book: '책',
  'cell phone': '휴대폰',
  laptop: '노트북',
  'teddy bear': '인형',
};
const josa = (w) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');
const overlap = (a, b) => {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)),
    y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)),
    i = x * y;
  return { iou: i / (a.w * a.h + b.w * b.h - i), inn: i / Math.min(a.w * a.h, b.w * b.h) };
};
// 겹친 결과 정리: 접시나 그릇 위 디저트는 하나로 본다
export function tidy(list) {
  const out = [];
  for (const d of list.filter((d) => d.w * d.h < 0.85).sort((a, b) => b.score - a.score)) {
    const i = out.findIndex((o) => {
      const v = overlap(o, d);
      return v.iou > 0.5 || v.inn > 0.8;
    });
    if (i < 0) out.push({ ...d });
    else if (overlap(out[i], d).iou <= 0.5) {
      const o = out[i],
        big = o.w * o.h > d.w * d.h ? o : d,
        small = big === o ? d : o;
      const plate = big.key === 'bowl';
      out[i] = {
        ...big,
        name: plate ? small.name : big.name,
        key: plate ? small.key : big.key,
        score: o.score,
      };
    }
  }
  return out.sort((a, b) => b.w * b.h - a.w * a.h);
}
const perms = (n) =>
  n === 1
    ? [[0]]
    : n === 2
      ? [
          [0, 1],
          [1, 0],
        ]
      : [
          [0, 1, 2],
          [0, 2, 1],
          [1, 0, 2],
          [1, 2, 0],
          [2, 0, 1],
          [2, 1, 0],
        ];
export function advise(items, mode, zoom, st) {
  const s = st.ok ? 1.6 : 1,
    o = { ok: false, tip: '', boxes: [], pairs: [], lines: [], zoom: null },
    I = items.slice(0, 3),
    n = I.length;
  if (!n)
    return {
      ...o,
      raw: true,
      text: '컵이나 디저트를 비춰주세요',
      tip: '접시처럼 못 찾는 물건은 화면에서 톡 눌러 표시하세요',
    };
  o.boxes = I.map((i) => ({ left: i.x, right: i.x + i.w, top: i.y, bottom: i.y + i.h, name: i.name }));
  const C = I.map((i) => ({ x: i.x + i.w / 2, y: i.y + i.h / 2 }));
  let kind = mode === 'auto' ? (n === 1 ? 'center' : n === 2 ? 'diag' : 'tri') : mode;
  if (kind === 'tri' && n < 3) kind = 'diag';
  if (kind === 'diag' && n < 2) kind = 'thirds';
  o.kind = kind;
  const L = Math.max(0, Math.min(...I.map((i) => i.x))),
    R = Math.min(1, Math.max(...I.map((i) => i.x + i.w))),
    T = Math.max(0, Math.min(...I.map((i) => i.y))),
    B = Math.min(1, Math.max(...I.map((i) => i.y + i.h)));
  const span = Math.max(R - L, B - T),
    [lo, hi] = n === 1 ? [0.3, 0.72] : [0.5, 0.92],
    tapOnly = I.every((i) => i.tap);
  const size = (dir, text) => {
    const want = (lo + hi) / 2;
    o.zoom = betterZoom(zoom, dir, span / want);
    return step(o, dir < 0 ? 'back' : 'near', text, span / want);
  };
  const sets = {
    center: [[0.5, 0.52]],
    thirds: [
      [1 / 3, 1 / 3],
      [2 / 3, 1 / 3],
      [1 / 3, 2 / 3],
      [2 / 3, 2 / 3],
    ],
    diag: [
      [
        [1 / 3, 0.64],
        [2 / 3, 0.36],
      ],
      [
        [2 / 3, 0.64],
        [1 / 3, 0.36],
      ],
    ],
    tri: [
      [
        [0.5, 0.67],
        [0.28, 0.36],
        [0.72, 0.4],
      ],
      [
        [0.5, 0.33],
        [0.28, 0.64],
        [0.72, 0.6],
      ],
    ],
  };
  if (kind === 'center') {
    const g = { x: (L + R) / 2, y: (T + B) / 2 };
    o.pairs = [{ a: g, t: { x: 0.5, y: 0.52 } }];
  } else if (kind === 'thirds') {
    if (!st.spot || Math.hypot(C[0].x - st.spot.x, C[0].y - st.spot.y) > 0.3)
      st.spot = { x: near(C[0].x), y: near(C[0].y) };
    o.pairs = [{ a: C[0], t: st.spot, i: 0 }];
  } else {
    let best = null;
    const keep = st.plan && st.plan.kind === kind && st.plan.n === n ? st.plan : null;
    sets[kind].forEach((S, k) =>
      perms(S.length).forEach((p, j) => {
        const e = p.map((q, i) => [S[q][0] - C[i].x, S[q][1] - C[i].y]),
          mx = e.reduce((v, d) => v + d[0], 0) / e.length,
          my = e.reduce((v, d) => v + d[1], 0) / e.length;
        const c =
          e.reduce((v, d) => v + Math.hypot(d[0] - mx, d[1] - my), 0) +
          Math.hypot(mx, my) * 0.5 -
          (keep && keep.k === k && keep.j === j ? 0.12 : 0);
        if (!best || c < best.c) best = { c, k, j, kind, n, S, p };
      }),
    );
    st.plan = best;
    o.pairs = best.p.map((q, i) => ({ a: C[i], t: { x: best.S[q][0], y: best.S[q][1] }, i }));
  }
  o.tip = {
    center: '컵 손잡이를 4시 방향으로 돌리면 자연스러워요',
    thirds: '빈 곳에 창가 빛이나 그림자를 담아보세요',
    diag: '앞뒤로 엇갈리게 놓으면 깊이가 생겨요',
    tri: '셋을 삼각형으로 놓으면 안정감이 생겨요',
  }[kind];
  if (kind === 'center' && !I.some((i) => i.key === 'cup'))
    o.tip = '배경의 휴지나 영수증은 치우고 찍어보세요';
  if (mode === 'tri' && n < 3) o.tip = '하나 더 놓으면 삼각형 구도가 돼요';
  if (!tapOnly) {
    if (span > hi + 0.05 * (s - 1) * 2) return size(-1, '조금 뒤로 물러나세요');
    if (span < lo - 0.05 * (s - 1)) {
      if (move(o, 0.5 - (L + R) / 2, 0.5 - (T + B) / 2, 0.12, 0.12)) {
        o.pairs = [{ a: { x: (L + R) / 2, y: (T + B) / 2 }, t: { x: 0.5, y: 0.5 } }];
        return o;
      }
      return size(1, '조금 더 가까이 가세요');
    }
  }
  const P = o.pairs,
    mx = P.reduce((v, p) => v + p.t.x - p.a.x, 0) / P.length,
    my = P.reduce((v, p) => v + p.t.y - p.a.y, 0) / P.length;
  if ((P.length === 1 || Math.hypot(mx, my) > 0.09 * s) && move(o, mx, my, 0.07 * s, 0.07 * s)) return o;
  if (P.length > 1) {
    const r = P.map((p) => ({ p, x: p.t.x - p.a.x - mx, y: p.t.y - p.a.y - my })).sort(
      (a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y),
    )[0];
    if (Math.hypot(r.x, r.y) > 0.1 * s) {
      const it = I[r.p.i],
        h = Math.abs(r.x) > 0.05 ? (r.x > 0 ? '오른쪽' : '왼쪽') : '',
        v = Math.abs(r.y) > 0.05 ? (r.y > 0 ? '아래' : '위') : '';
      const same = I.filter((q) => q.name === it.name).length > 1,
        w = same ? (it.x + it.w / 2 < 0.5 ? '왼쪽 ' : '오른쪽 ') + it.name : it.name;
      o.move = r.p.i;
      o.act = { type: 'item', i: r.p.i, dx: h ? r.x : 0, dy: v ? r.y : 0 };
      o.text = `${w}${josa(it.name)} 화면 ${[h, v].filter(Boolean).join(' ')}${v ? '로' : '으로'} 옮기세요`;
      return o;
    }
  }
  return done(o);
}

// 이 물건이 보이면 실내로 보고, 곧은 선이 많아도 건물로 여기지 않는다
export const INDOOR = new Set([
  'laptop',
  'keyboard',
  'mouse',
  'tv',
  'remote',
  'cell phone',
  'book',
  'chair',
  'couch',
  'bed',
  'refrigerator',
  'microwave',
]);
// 이 물건이 보이면 카페 장면으로 본다
export const FOOD = new Set([
  'cup',
  'wine glass',
  'bottle',
  'bowl',
  'cake',
  'donut',
  'sandwich',
  'pizza',
  'hot dog',
  'apple',
  'orange',
  'banana',
]);

// 살펴보는 동안 주제가 될 곳을 스스로 찾는다: 길이나 복도의 선이 모이는 끝, 하늘로 솟은 건물이나 나무
// 찾은 것은 S.star에 이름과 함께 두고, 그 뒤로는 star.js가 따라간다. 이름이 맞는 구도만 이것을 주인공으로 쓴다
import { S } from '../state.js';
import { COLS, ROWS } from './scan.js';
export const ROAD = '길 끝';
const SAME = 0.1, // 두 번 찾은 자리가 이보다 가까우면 같은 것으로 본다
  FRESH_MS = 10000,
  TALL = { 건물: ['building', 'skyscraper', 'cityscape', 'apartment'], 나무: ['tree', 'forest', 'palm_tree'] };
let last = {};
export const forgetFound = () => {
  last = {};
  S.clues = {};
};
const seen = (names) => names.some((n) => S.now - (S.sight[n] ?? -1e9) < FRESH_MS);
// 주제 둘레가 얼마나 비었는지 0~1. 하늘이나 물, 벽처럼 잔잔할수록 크다
function lone(calm, p) {
  let n = 0,
    v = 0;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const dx = Math.abs((c + 0.5) / COLS - p.x) - p.w / 2,
        dy = Math.abs((r + 0.5) / ROWS - p.y) - p.h / 2;
      if ((dx < 0 && dy < 0) || dx > 0.22 || dy > 0.18) continue;
      n++;
      v += calm[r * COLS + c];
    }
  return n ? v / n : 0;
}
// 같은 자리에서 이어서 두 번 찾아야 믿는다
function sure(name, p) {
  const old = last[name];
  last[name] = p;
  return p && old && Math.hypot(p.x - old.x, p.y - old.y) < SAME ? { ...p, name } : null;
}
// s: scan.js가 찾은 선, f: lines.js가 읽은 화면
export function find(s, f, now) {
  for (const [k, on] of Object.entries({ twin: s.mirror, road: s.point, frame: s.frame, top: f.top, face: !f.top && s.lines.filter((l) => l.kind !== 'd').length >= 6 })) S.clues[k] = (S.clues[k] ?? (on ? 1 : 0)) * 0.7 + (on ? 0.3 : 0);
  if (S.star) S.clues.lone = (S.clues.lone ?? lone(s.calm, S.star)) * 0.7 + lone(s.calm, S.star) * 0.3;
  if (S.marks.length) return;
  const t = f.top && !f.top.edge && f.top.right - f.top.left < 0.6 ? f.top : null,
    tall = t && Object.keys(TALL).find((k) => seen(TALL[k])),
    road = sure(ROAD, s.point && { x: s.point.x, y: s.point.y, w: 0.14, h: 0.12 }),
    rise = tall ? sure(tall, { x: t.cx, y: t.top + 0.05, w: t.right - t.left, h: 0.16 }) : null,
    b = s.frame,
    inner = S.scene === 'room' && sure(seen(['window', 'curtain']) && !seen(['door']) ? '창문' : '문', b && { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, w: b.right - b.left, h: b.bottom - b.top }),
    best = road || inner || rise;
  for (const p of [road, inner, rise]) if (p) S.found[p.name] = { ...p, at: now }; // 이 자리가 필요한 구도를 고르면 쓴다 (star.js suit)
  if (best && !S.star?.name) S.star = { ...best, at: now, k: null, off: 0 };
}

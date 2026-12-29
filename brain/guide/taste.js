// 좋은 사진에서 배운 자리: 수평선을 어느 높이에, 솟은 것을 가운데와 옆 가운데 어디에 둘지
// 위키미디어의 우수 사진을 일부러 어긋나게 자른 뒤 원래 자리를 맞히게 해 얻은 숫자다 (learned.js, 방법과 결과: docs/learning.md)
// 살펴보는 동안 볼 때마다 확률을 더하고, 구도를 정할 때 가장 높은 쪽을 쓴다
import { S } from '../state.js';
import { COLS, ROWS } from '../detect/scan.js';
import { W } from './learned.js';
const SURE = 0.45; // 가장 높은 확률이 이보다 낮으면 말하지 않고 원래 규칙을 쓴다
let sum = {};
export const forgetTaste = () => (sum = {});
const chance = (rows, x) => {
  const e = rows.map((w) => Math.exp(w[0] + x.reduce((t, v, i) => t + v * w[i + 1], 0))),
    all = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / all);
};
const add = (name, p) => {
  const o = (sum[name] ??= { p: [0, 0, 0], n: 0 });
  o.n++;
  p.forEach((v, i) => (o.p[i] += v));
};
// 화면을 12x12로 나눈 무늬의 세기
function busy(f) {
  const g = new Float32Array(144);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) g[(((y * 12) / f.h) | 0) * 12 + (((x * 12) / f.w) | 0)] += Math.min(40, f.m[y * f.w + x]);
  return g.map((v) => v / ((f.w * f.h) / 144));
}
// 한 구역의 [빈 곳의 비율, 무늬의 세기]
function part(calm, g, y1, y2, x1, x2) {
  const mean = (a, C, R) => {
    const r1 = Math.round(y1 * R),
      c1 = Math.round(x1 * C);
    let s = 0,
      n = 0;
    for (let r = r1; r < Math.min(R, Math.max(r1 + 1, Math.round(y2 * R))); r++)
      for (let c = c1; c < Math.min(C, Math.max(c1 + 1, Math.round(x2 * C))); c++) {
        s += a[r * C + c];
        n++;
      }
    return n ? s / n : 0;
  };
  return [mean(calm, COLS, ROWS), Math.log1p(mean(g, 12, 12))];
}
// s: scan.js가 찾은 재료, f: 그때의 화면, H: 최근에 본 수평선
export function learn(s, f, H) {
  const g = busy(f),
    t = f.top;
  if (H && H.y > 0.1 && H.y < 0.9) {
    const a = part(s.calm, g, 0, H.y, 0, 1),
      b = part(s.calm, g, H.y, 1, 0, 1);
    add('horizon', chance(W.horizon, [H.y, a[0], b[0], a[1], b[1], t ? 1 : 0]));
  }
  if (t && !t.edge) {
    const l = part(s.calm, g, 0.3, 1, 0, Math.max(0.1, t.left)),
      r = part(s.calm, g, 0.3, 1, Math.min(0.9, t.right), 1),
      twin = s.mirror && Math.abs(s.mirror.x - t.cx) < 0.12 ? s.mirror.sure : 0.4;
    add('tall', chance(W.tall, [t.cx, Math.abs(t.cx - 0.5), t.right - t.left, t.bottom - t.top, twin, l[1] - r[1], Math.abs(l[1] - r[1]), l[0] - r[0], S.scene === 'city' ? 1 : 0]));
  }
}
// 세 자리의 확률 [위, 가운데, 아래] 또는 [왼쪽, 가운데, 오른쪽]. 근거가 모자라면 null
export const odds = (name) => (sum[name]?.n >= 2 ? sum[name].p.map((v) => v / sum[name].n) : null);
export function pickOf(name, middle = true) {
  const p = odds(name);
  if (!p) return null;
  const list = middle ? [0, 1, 2] : [0, 2],
    top = list.sort((a, b) => p[b] - p[a])[0];
  return p[top] / (middle ? 1 : p[0] + p[2]) >= SURE ? top : null;
}

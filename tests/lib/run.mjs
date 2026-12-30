// 검사 파일들이 같이 쓰는 도구: 가짜 화면을 만들어 brain.js를 돌린다
import fs from 'node:fs';
export const read = (p) => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
(0, eval)(read('App/Resources/brain.js'));
export const B = globalThis.brain;
export const joints = (cx, top, h) =>
  [[0, 0.07], [0.01, 0.055], [-0.01, 0.055], [0.02, 0.06], [-0.02, 0.06], [0.06, 0.18], [-0.06, 0.18], [0.08, 0.32],
    [-0.08, 0.32], [0.08, 0.45], [-0.08, 0.45], [0.04, 0.5], [-0.04, 0.5], [0.04, 0.73], [-0.04, 0.73], [0.04, 0.95],
    [-0.04, 0.95], [0, 0.17]].map(([x, y]) => (top + h * y > 1 ? [0, 1, 0] : [cx + x, top + h * y, 0.9]));
// 위는 하늘색, 아래는 어두운 색인 그림
export const sea = (w, h, at, deg = 0) => {
  const a = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const low = y > at * h + Math.tan((deg * Math.PI) / 180) * (x - w / 2);
      a.set(low ? [30, 60, 80, 255] : [150, 200, 240, 255], (y * w + x) * 4);
    }
  return a;
};
export const flat = (w, h) => new Uint8Array(w * h * 4).fill(120);
// 무늬가 있는 그림. 누른 곳을 따라가려면 무늬가 필요하다
export const rough = (w, h) => new Uint8Array(w * h * 4).map((_, i) => ((Math.floor((i >> 2) / w / 7) * 37 + Math.floor(((i >> 2) % w) / 7) * 53) % 97) + 60);
export function run({ pose = null, things = [], city = flat(180, 240), land = flat(120, 160), scene = '', view = 'live', n = 25, before, down, roll, mode, faces, kinds, zoom = 1, low = 0.5, start = 1000, keep, place, subject, front, grid, high, guide = true, steady, aim, shake }) {
  if (!keep) B.begin(view, scene);
  before?.();
  let out;
  for (let i = 0; i < n; i++) {
    if (mode && i === n - 15) B.mode(mode);
    const p = JSON.parse(B.plan());
    const q = { now: start + i * 100, ar: 0.75, W: 402, H: 536, zoom, low, zooming: false, guide, steady, aim: typeof aim === 'function' ? aim(i) : aim, shake, front, grid, high, poseDone: p.pose, down, roll, faces: p.face || (p.pose && !pose) ? faces : undefined,
      pose: p.pose ? pose : undefined, things: p.things ? things : undefined, city: [180, 240], land: [120, 160], place: p.place ? place : undefined, subject: p.subject ? subject : undefined, kinds: p.kinds ? (typeof kinds === 'function' ? kinds(i) : kinds) : undefined };
    out = JSON.parse(B.step(JSON.stringify(q), p.city ? city : null, p.land ? land : null));
  }
  return out;
}
export const texts = (o) => o.draw.filter((d) => d.t).map((d) => d.t);
export const cup = (x, y, w, h) => [x, y, w, h, 0.8, 0];

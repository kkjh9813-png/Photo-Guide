// 얼마나, 어디로 움직일지 보여 주는 작은 표시
// 옮기기: 화면 가운데 점에서 목표 동그라미까지. 폰을 움직이면 동그라미가 가운데로 다가와 겹친다
// 돌리기: 흰 선(똑바로)에 노란 선(지금)을 맞춘다 · 앞뒤: 흰 동그라미에 노란 동그라미 크기를 맞춘다
import { onReset } from '../state.js';
import { $ } from '../dom.js';
const R = 15; // 동그라미 반지름
const line = (d, w = 3, color = '#ffd60a') =>
  `<path d="${d}" fill="none" stroke="#0009" stroke-width="${w + 3}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ring = (x, y, r, color) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#0009" stroke-width="5.5"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
const label = (x, y, t) =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-size="15" font-weight="700" fill="#ffd60a" stroke="#000b" stroke-width="4" paint-order="stroke">${t}</text>`;
export const percent = (v) => Math.max(5, Math.round((v * 100) / 5) * 5) + '%';
// (x, y)에서 (X, Y)로 가는 가는 화살표
export function thin(x, y, X, Y) {
  const L = Math.hypot(X - x, Y - y) || 1,
    u = (X - x) / L,
    v = (Y - y) / L,
    h = Math.min(9, L * 0.45);
  return line(
    `M${x} ${y}L${X} ${Y}M${X - h * (u + v)} ${Y - h * (v - u)}L${X} ${Y}L${X - h * (u - v)} ${Y - h * (v + u)}`,
  );
}
// 도착 동그라미. 숫자는 화살표를 가리지 않는 쪽에 쓴다
export const goal = (x, y, text, tall) =>
  ring(x, y, R, '#fff') + (tall ? label(x + R + 24, y + 5, text) : label(x, y + R + 19, text));

let shape = null; // 부드럽게 따라가는 현재 값
export function point(act) {
  const box = $('arrow'),
    W = $('frame').clientWidth,
    H = $('frame').clientHeight;
  if (!act || act.type === 'item') {
    shape = null;
    box.replaceChildren();
    return;
  }
  const want =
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
  let s;
  if (act.type === 'move') {
    const L = Math.hypot(a, b) || 1,
      lim = Math.min(1, (x - 34) / Math.abs(a || 1), (y - 64) / Math.abs(b || 1)), // 화면 밖으로 나가지 않게
      X = x + a * lim,
      Y = y + b * lim,
      gap = R + 4;
    s = `<circle cx="${x}" cy="${y}" r="5" fill="#ffd60a" stroke="#0009" stroke-width="1.5"/>`;
    if (L * lim > gap + 14) s += thin(x + (a / L) * 9, y + (b / L) * 9, X - (a / L) * gap, Y - (b / L) * gap);
    s += goal(X, Y, percent(Math.max(Math.abs(act.dx), Math.abs(act.dy))), Math.abs(b) > Math.abs(a));
  } else if (act.type === 'turn') {
    const r = (Math.max(-20, Math.min(20, a)) * 2 * Math.PI) / 180, // 작은 기울기도 보이게 두 배로 그린다
      c = 54 * Math.cos(r),
      d = 54 * Math.sin(r),
      k = a > 0 ? 1 : -1, // 1이면 시계 방향
      ex = x + k * 26,
      ey = y - 34;
    s =
      line(`M${x - 54} ${y}H${x + 54}`, 2.5, '#fff') +
      line(`M${x - c} ${y - d}L${x + c} ${y + d}`) +
      line(
        `M${x - k * 26} ${ey}A43 43 0 0 ${k > 0 ? 1 : 0} ${ex} ${ey}M${ex - k * 11} ${ey - 2}L${ex} ${ey}L${ex + k * 1} ${ey - 12}`,
      ) +
      label(x, y + 42, Math.max(1, Math.round(Math.abs(a))) + '°');
  } else {
    const r = Math.max(6, Math.min(44, 22 * a)),
      name = act.dir === 'back' ? '뒤로' : '앞으로';
    s =
      ring(x, y, 22, '#fff') +
      ring(x, y, r, '#ffd60a') +
      label(x, y + Math.max(r, 22) + 21, act.ratio ? `${name} ${percent(Math.abs(act.ratio - 1))}` : name);
  }
  box.setAttribute('viewBox', `0 0 ${W} ${H}`);
  box.innerHTML = s;
}
onReset(() => point(null));

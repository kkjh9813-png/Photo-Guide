// 사진 위에 그리는 구도선, 테두리, 목표점
import { S } from '../state.js';
import { $, show } from '../dom.js';
import { thin, goal, percent } from './arrow.js';
const T3 = [
    [1 / 3, 2 / 3],
    [1 / 3, 2 / 3],
  ],
  GRID = {
    person: { center: [[0.5], [0.36]], full: [[0.5], [0.12, 0.87]] },
    cafe: { center: [[0.5], [0.5]] },
    land: { half: [[1 / 3, 2 / 3], [0.5]] },
    city: { center: [[0.5], []], alley: [[0.5], [0.45]] },
    free: { center: [[0.5], [0.5]] },
  };
// 물건을 옮길 자리: 물건에서 새 자리 동그라미까지
function carry(x, y, X, Y, amount) {
  const L = Math.hypot(X - x, Y - y) || 1,
    k = Math.max(0, L - 19) / L;
  return (
    `<circle cx="${x}" cy="${y}" r="5" fill="#ffd60a" stroke="#0009" stroke-width="1.5"/>` +
    thin(x, y, x + (X - x) * k, y + (Y - y) * k) +
    goal(X, Y, amount, Math.abs(Y - y) > Math.abs(X - x))
  );
}
export function draw(d) {
  show('msg', S.guide);
  if (!S.guide) {
    $('over').replaceChildren();
    return;
  }
  const W = $('frame').clientWidth,
    H = $('frame').clientHeight,
    use = d?.use || d?.kind || (S.mode === 'auto' ? 'thirds' : S.mode),
    [vs, hs] = GRID[S.scene][use] || T3;
  $('over').setAttribute('viewBox', `0 0 ${W} ${H}`);
  const g = vs.map((x) => `M${x * W} 0V${H}`).join('') + hs.map((y) => `M0 ${y * H}H${W}`).join('');
  let s = `<path d="${g}" stroke="#000" stroke-opacity=".25" stroke-width="3"/><path d="${g}" stroke="#fff" stroke-opacity=".7" stroke-width="1"/>`;
  if (d) {
    const c = d.ok ? '#6df0a8' : '#ff6b57';
    for (const l of d.lines) {
      if (l.roll !== undefined) {
        if (Math.abs(l.roll) > 2) {
          const k = Math.tan((l.roll * Math.PI) / 180) * H * 0.22;
          s += `<path d="M${W / 2 + k} ${H * 0.28}L${W / 2 - k} ${H * 0.72}" stroke="${c}" stroke-width="3"/><path d="M${W / 2} ${H * 0.28}V${H * 0.72}" stroke="#fff" stroke-width="3" stroke-dasharray="7 6"/>`;
        }
        continue;
      }
      const k = (Math.tan((l.deg * Math.PI) / 180) * W) / 2,
        y = l.y * H;
      s += `<path d="M0 ${y - k}L${W} ${y + k}" stroke="${c}" stroke-width="3"/>`;
    }
    d.boxes.forEach((m, i) => {
      const x = Math.max(0.005, m.left) * W,
        r = Math.min(0.995, m.right) * W,
        t = Math.max(0.01, m.top) * H,
        b = Math.min(0.99, m.bottom) * H,
        q = Math.min(22, (r - x) / 3, (b - t) / 3);
      s += `<path fill="none" stroke="${d.move !== undefined && d.move !== i ? '#fff' : c}" stroke-width="3" stroke-linecap="round" d="M${x} ${t + q}V${t}H${x + q}M${r - q} ${t}H${r}V${t + q}M${r} ${b - q}V${b}H${r - q}M${x + q} ${b}H${x}V${b - q}"/>`;
      if (m.name)
        s += `<text x="${x + 7}" y="${b - 8}" font-size="14" font-weight="700" fill="#fff" stroke="#0c0d0f" stroke-width="3" paint-order="stroke">${m.name}</text>`;
    });
    // 주인공 표시점. 물건을 옮길 때만 그 물건에서 새 자리까지 화살표를 그린다
    d.pairs.forEach((p) => {
      const ax = p.a.x * W,
        ay = Math.min(p.a.y, 0.985) * H;
      if (d.act?.type === 'item' && d.act.i === p.i)
        s += carry(
          ax,
          ay,
          ax + d.act.dx * W,
          ay + d.act.dy * H,
          percent(Math.max(Math.abs(d.act.dx), Math.abs(d.act.dy))),
        );
      else if (d.ok || !d.boxes.length)
        s += `<circle cx="${ax}" cy="${ay}" r="7" fill="${c}" stroke="#000" stroke-width="1.5"/>`;
    });
  }
  $('over').innerHTML = s;
}

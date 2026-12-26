// 일반: 누른 곳(또는 하늘 위로 솟은 것)을 삼분할점이나 가운데로
import { near, move, done } from './common.js';
export const modes = { auto: { name: '자동' }, thirds: { name: '삼분할' }, center: { name: '중앙' } };
export function advise(f, mode, mark, st) {
  const t0 = f.top,
    tap = mark || (t0 && !t0.edge && t0.right - t0.left < 0.6 ? { x: t0.cx, y: t0.top + 0.03 } : null);
  const s = st.ok ? 1.6 : 1,
    o = { ok: false, tip: '', boxes: [], pairs: [], lines: [], zoom: null };
  if (!tap)
    return {
      ...o,
      raw: true,
      text: '찍고 싶은 것을 톡 눌러주세요',
      tip: '누른 곳을 좋은 자리로 안내해 드려요',
    };
  const t =
    mode === 'center'
      ? { x: 0.5, y: 0.5 }
      : st.spot && Math.hypot(tap.x - st.spot.x, tap.y - st.spot.y) < 0.36
        ? st.spot
        : (st.spot = { x: near(tap.x), y: near(tap.y) });
  if (!mark) o.boxes.push(t0);
  o.pairs.push({ a: { x: tap.x, y: tap.y }, t });
  o.tip =
    mode === 'center' ? '배경이 단순할 때 가운데가 힘이 있어요' : '선이 만나는 점에 놓으면 시선이 모여요';
  return move(o, t.x - tap.x, t.y - tap.y, 0.055 * s, 0.06 * s) ? o : done(o);
}

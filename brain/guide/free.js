// 일반: 누른 곳(또는 하늘 위로 솟은 것)을 삼분할점이나 가운데로
import { S } from '../state.js';
import { near, move, done, ask, needTele, needTop, lensing, before, wide } from './common.js';
import { names } from './stories.js';
export const modes = { auto: { name: '자동' }, thirds: { name: '삼분할' }, center: { name: '중앙' }, close: { name: '확대' }, top: { name: '바로 위에서' }, ...names('free') };
export const autoList = () => ['auto', 'close', 'lone', 'color', 'center', 'repeat', 'top', 'through', 'dial', 'scale', 'raise', 'talk', 'ring', 'drops', 'me'];
const TIP = {
  center: '배경이 단순할 때 가운데가 힘이 있어요',
  close: '꽃이나 작은 물건은 화면을 채울 만큼 크게 담아보세요',
  top: '물건을 바닥에 가지런히 놓고 바로 위에서 찍어보세요',
};
export function advise(f, mode, mark, st, x) {
  const t0 = f.top,
    tap = mark || (t0 && !t0.edge && t0.right - t0.left < 0.6 ? { x: t0.cx, y: t0.top + 0.03 } : null);
  const s = wide(st),
    o = { ok: false, tip: '', boxes: [], pairs: [], lines: [], zoom: null };
  o.tip = TIP[mode] || '';
  if (mode === 'close' && lensing() && needTele(x, st)) return ask(o, '2배로 확대해 크게 담아보세요', 2);
  if (mode === 'top' && lensing() && needTop(x, st)) return ask(o, '폰을 바로 위로 올려 수평으로 눕히세요');
  if (!tap)
    return {
      ...o,
      raw: true,
      text: '찍고 싶은 것을 톡 눌러주세요',
      tip: TIP[mode] && mode !== 'center' ? TIP[mode] : '누른 곳을 좋은 자리로 안내해 드려요',
    };
  if (before()) return done(o);
  const t =
    TIP[mode] // 중앙, 확대, 바로 위에서는 가운데에
      ? { x: 0.5, y: 0.5 }
      : st.spot && (S.lock || Math.hypot(tap.x - st.spot.x, tap.y - st.spot.y) < 0.36)
        ? st.spot
        : (st.spot = { x: near(tap.x), y: near(tap.y) });
  if (!mark) o.boxes.push(t0);
  o.pairs.push({ a: { x: tap.x, y: tap.y }, t });
  o.tip =
    TIP[mode] || '선이 만나는 점에 놓으면 시선이 모여요';
  return move(o, t.x - tap.x, t.y - tap.y, 0.055 * s, 0.06 * s) ? o : done(o);
}

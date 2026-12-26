// 풍경: 수평 → 수평선 높이 → 주인공 좌우
import { near, side, turn, move, done } from './common.js';
export const modes = {
  auto: { name: '자동' },
  sky: { name: '하늘 넓게' },
  ground: { name: '땅·바다 넓게' },
  half: { name: '반영' },
};
export function advise(f, mode, tap, st) {
  const s = st.ok ? 1.6 : 1,
    H = f.horizon,
    t = f.top,
    o = { ok: false, tip: '', boxes: [], pairs: [], lines: [], zoom: null };
  const sub = tap
    ? { x: tap.x, y: tap.y }
    : t && !t.edge && t.right - t.left < 0.5
      ? { x: t.cx, y: t.top + 0.02 }
      : null;
  if (!H && !sub)
    return {
      ...o,
      raw: true,
      text: '지평선이나 수평선이 보이게 담아주세요',
      tip: '산, 나무, 등대가 주인공이면 그곳을 톡 눌러주세요',
    };
  if (H) {
    if (!st.hy || mode !== 'auto' || Math.abs(H.y - st.hy) > 0.24)
      st.hy = { sky: 2 / 3, ground: 1 / 3, half: 0.5 }[mode] || near(H.y);
    o.lines.push({ y: H.y, deg: H.deg, to: st.hy });
    o.tip =
      mode === 'half'
        ? '물에 비친 모습이 위아래로 나란해 보여요'
        : st.hy > 0.5
          ? '하늘이 멋진 날 어울리는 구도예요'
          : '앞쪽 땅이나 바다의 깊이가 살아나요';
  }
  if (sub) {
    const x = side(st, sub.x),
      y = H ? sub.y : (st.sy ??= near(sub.y));
    o.pairs.push({ a: sub, t: { x, y } });
    if (!H) o.tip = '주인공을 선이 만나는 점에 놓으면 시선이 모여요';
  }
  if (H && Math.abs(H.deg) > 1.2 * s) {
    turn(o, H.deg);
    o.tip = '수평선이 기울었어요';
    return o;
  }
  if (H && Math.abs(H.y - st.hy) > 0.05 * s) {
    move(o, 0, st.hy - H.y, 1, 0.01);
    return o;
  }
  if (sub) {
    const p = o.pairs[0];
    if (move(o, p.t.x - p.a.x, p.t.y - p.a.y, 0.055 * s, 0.06 * s)) return o;
  } else o.tip = '나무나 등대를 톡 누르면 좌우 위치도 잡아드려요';
  return done(o);
}

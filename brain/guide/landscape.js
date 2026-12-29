// 풍경: 수평 → 수평선 높이 → 주인공 좌우
import { S } from '../state.js';
import { near, side, turn, move, done, ask, needTele, needWide, lensing, before, wide, tilted } from './common.js';
import { names } from './stories.js';
import { pickOf } from './taste.js';
import { seenNow } from './ideas.js';
const calmWater = () => seenNow(['water_body', 'lake', 'river', 'ocean']); // 한가운데는 물에 비친 모습이 있을 때만 권한다
export const modes = {
  auto: { name: '자동' },
  sky: { name: '하늘 넓게' },
  ground: { name: '땅·바다 넓게' },
  half: { name: '반영' },
  tele: { name: '당겨 찍기' },
  wide: { name: '넓게' },
  road: { name: '길 따라' },
  ...names('land'),
};
export const autoList = () => ['auto', 'tele', 'sky', 'alone', 'front', 'look', 'spark', 'curve', 'wide', 'pattern', 'cave', 'ground', 'float', 'road', 'half', 'shore', 'fall', 'ranges', 'rays', 'dew', 'stars', 'log', 'snow'];
const TIP = {
  tele: '멀리 있는 산이나 해를 확대하면 크고 가깝게 보여요',
  wide: '넓게 담을 땐 앞쪽에 꽃이나 돌을 하나 두세요',
  road: '길이 안쪽으로 이어지면 사진이 깊어 보여요',
};
export function advise(f, mode, tap, st, x) {
  const s = wide(st),
    H = f.horizon,
    t = f.top,
    o = { ok: false, tip: '', boxes: [], pairs: [], lines: [], zoom: null };
  const sub = tap
    ? { x: tap.x, y: tap.y }
    : t && !t.edge && t.right - t.left < 0.5
      ? { x: t.cx, y: t.top + 0.02 }
      : null;
  o.tip = TIP[mode] || '';
  if (mode === 'tele' && lensing() && needTele(x, st)) return ask(o, '2~3배로 확대해 먼 곳을 크게 담아보세요', 2);
  if (mode === 'wide' && lensing() && needWide(x)) return ask(o, '0.5배로 바꿔 넓게 담아보세요', 0.5);
  if (mode === 'road') {
    if (!tap) return { ...o, raw: true, text: '길이 모이는 끝을 화면에서 톡 눌러주세요' };
    if (before()) return done(o);
    const p = { a: { x: tap.x, y: tap.y }, t: { x: 0.5, y: 0.42 } };
    o.pairs.push(p);
    if (H) o.lines.push({ y: H.y, deg: H.deg });
    if (H && tilted(st, H.deg, 1.2 * s)) {
      turn(o, H.deg);
      o.tip = '수평선이 기울었어요';
      return o;
    }
    return move(o, p.t.x - p.a.x, p.t.y - p.a.y, 0.055 * s, 0.08 * s) ? o : done(o);
  }
  if (!H && !sub)
    return {
      ...o,
      raw: true,
      text: mode === 'tele' ? '크게 담을 산이나 나무를 톡 눌러주세요' : '지평선이나 수평선이 보이게 담아주세요',
      tip: '산, 나무, 등대가 주인공이면 그곳을 톡 눌러주세요',
    };
  if (before()) return done(o);
  if (H) {
    const fixed = { sky: 2 / 3, ground: 1 / 3, half: 0.5 }[mode];
    const best = S.aiming && !fixed ? pickOf('horizon', calmWater()) : null; // 좋은 사진에서 배운 높이
    if (best !== null) st.hy = [1 / 3, 0.5, 2 / 3][best];
    else if (!st.hy || fixed || (!S.lock && Math.abs(H.y - st.hy) > 0.24)) st.hy = fixed || near(H.y);
    o.lines.push({ y: H.y, deg: H.deg, to: st.hy });
    o.tip =
      TIP[mode] ||
      (mode === 'half'
        ? '물에 비친 모습이 위아래로 나란해 보여요'
        : st.hy > 0.5
          ? '하늘이 멋진 날 어울리는 구도예요'
          : '앞쪽 땅이나 바다의 깊이가 살아나요');
  }
  if (sub) {
    const sx = side(st, sub.x),
      y = H ? sub.y : (st.sy ??= near(sub.y));
    o.pairs.push({ a: sub, t: { x: sx, y } });
    if (!H && !TIP[mode]) o.tip = '주인공을 선이 만나는 점에 놓으면 시선이 모여요';
  }
  if (H && tilted(st, H.deg, 1.2 * s)) {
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
  } else if (!TIP[mode]) o.tip = '나무나 등대를 톡 누르면 좌우 위치도 잡아드려요';
  return done(o);
}

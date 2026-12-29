// 건물: 세로선 기울기 → 꼭대기 여백 → 좌우 위치
import { side, turn, move, phone, done, ask, needTele, needWide, lensing, before, loose, tilted, wide as ease } from './common.js';
import { names } from './stories.js';
import { S } from '../state.js';
import { pickOf } from './taste.js';
export const modes = {
  auto: { name: '자동' },
  center: { name: '건물 중앙' },
  thirds: { name: '건물 삼분할' },
  alley: { name: '골목' },
  detail: { name: '부분 확대' },
  wide: { name: '넓게' },
  up: { name: '올려다보기' },
  ...names('city'),
};
export const autoList = () => ['auto', 'alley', 'shape', 'detail', 'prow', 'wide', 'rhythm', 'dark', 'up', 'mirror', 'slash', 'door', 'arcade', 'corner', 'zigzag', 'eras', 'dome'];
const TIP = {
  detail: '창문이나 간판 하나만 크게 담으면 색다른 사진이 돼요',
  wide: '0.5배는 가까이 서도 건물과 거리가 함께 담겨요',
  up: '바로 아래에서 올려다보면 건물이 하늘로 솟아 보여요',
};
export function advise(f, mode, tap, st, x) {
  const s = ease(st),
    t = f.top,
    o = { ok: false, tip: '', boxes: [], pairs: [], lines: [], zoom: null };
  o.tip = TIP[mode] || '';
  if (mode === 'detail' && lensing() && needTele(x, st)) return ask(o, '2~3배로 확대해 한 부분만 크게 담아보세요', 2);
  if (mode === 'wide' && lensing() && needWide(x)) return ask(o, '0.5배로 바꿔 거리까지 넓게 담아보세요', 0.5);
  if (mode === 'up') { // 올려다보면 선이 모이는 것이 자연스러워 기울기는 보지 않는다
    if (lensing() && x?.down != null && x.down > (loose(st) ? -30 : -35)) return ask(o, '건물 가까이에서 폰을 하늘 쪽으로 더 올려보세요');
    return done(o);
  }
  const leanTip =
    Math.abs(f.lean) > 18 ? '올려다봐서 건물이 위로 모여 보여요. 폰을 세우고 뒤로 물러나면 반듯해져요' : '';
  if (!before() && f.roll !== null) {
    o.lines.push({ roll: f.roll });
    if (tilted(st, f.roll, 2 * s)) {
      turn(o, f.roll);
      o.tip = '건물이 기울어 보여요';
      if (t && !tap && mode !== 'alley') o.boxes.push(t);
      return o;
    }
  }
  if (mode === 'alley') {
    if (!tap)
      return {
        ...o,
        raw: true,
        text: '골목 끝을 화면에서 톡 눌러주세요',
        tip: '길이 모이는 곳이 사진의 중심이 돼요',
      };
    if (before()) return done(o);
    const p = { a: tap, t: { x: 0.5, y: 0.45 } };
    o.pairs.push(p);
    o.tip = leanTip || '폰을 가슴 높이로 들면 길이 더 깊어 보여요';
    return move(o, p.t.x - p.a.x, p.t.y - p.a.y, 0.05 * s, 0.08 * s) ? o : done(o);
  }
  if (mode === 'detail' && !tap) return { ...o, raw: true, text: '창문이나 간판을 화면에서 톡 눌러주세요' };
  if (!tap && !t)
    return {
      ...o,
      raw: true,
      text: '주인공을 화면에서 톡 눌러주세요',
      tip: leanTip || '하늘이 함께 보이면 가장 높은 건물을 알아서 찾아요',
    };
  if (before()) return done(o);
  const wide = t && !tap && t.right - t.left > 0.45,
    best = S.aiming && mode === 'auto' && !tap ? pickOf('tall') : null; // 좋은 사진에서 배운 자리
  if (best !== null) {
    st.mid = best === 1;
    if (!st.mid) st.side = [1 / 3, 0.5, 2 / 3][best];
  }
  const mid = mode === 'center' || (mode === 'auto' && !tap && (st.mid ?? wide));
  if (!tap) o.boxes.push(t);
  const a = tap ? { x: tap.x, y: tap.y } : { x: t.cx, y: t.top },
    ty = tap ? a.y : Math.max(0.08, Math.min(0.3, a.y));
  o.pairs.push({ a, t: { x: mid ? 0.5 : side(st, a.x), y: ty } });
  o.tip = TIP[mode] || leanTip || (mid ? '좌우 대칭을 맞추면 건물이 웅장해 보여요' : '반대쪽에 거리나 하늘을 남겨보세요');
  if (!tap && t.top < 0.03) {
    phone(o, 0, 0.12 - t.top, '건물 꼭대기가 잘리지 않게 폰을 위로');
    return o;
  }
  if (!tap && t.top > 0.3 + 0.04 * s) {
    phone(o, 0, 0.25 - t.top, '하늘이 넓어요. 폰을 살짝 아래로');
    return o;
  }
  return move(o, o.pairs[0].t.x - a.x, 0, 0.055 * s, 1) ? o : done(o);
}

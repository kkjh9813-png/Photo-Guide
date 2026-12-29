// 실내: 폰 세우기 → 세로선 기울기 → 누른 곳의 자리
import { side, turn, move, done, ask, needTele, needWide, lensing, before, loose, wide, tilted } from './common.js';
import { names } from './stories.js';
export const modes = {
  auto: { name: '자동' },
  center: { name: '정면' },
  thirds: { name: '삼분할' },
  corner: { name: '모서리' },
  wide: { name: '넓게' },
  window: { name: '창가' },
  door: { name: '문틀 액자' },
  detail: { name: '소품 확대' },
  ...names('room'),
};
export const autoList = () => ['center', 'layers', 'wide', 'empty', 'corner', 'beam', 'floor', 'detail', 'window', 'door', 'curtain', 'desk', 'shelf', 'glow', 'leafy', 'pet', 'linen', 'cook'];
const TIP = {
  center: '벽을 마주 보고 서면 방이 반듯하고 정돈돼 보여요',
  thirds: '가구나 조명을 한쪽에 두고 반대쪽은 비워보세요',
  corner: '벽 두 면이 만나는 곳을 담으면 방이 깊어 보여요',
  wide: '벽이나 구석에 등을 대고 서면 방이 넓게 담겨요',
  window: '창문 옆에서 들어오는 빛이 방을 따뜻하게 보여줘요',
  door: '문틀을 가장자리에 걸치면 안쪽으로 시선이 모여요',
  detail: '조명이나 화분 하나만 크게 담아도 분위기가 전해져요',
};
const ASK = {
  thirds: '가구나 조명을 화면에서 톡 눌러주세요',
  corner: '벽이 만나는 모서리를 톡 눌러주세요',
  window: '창문을 화면에서 톡 눌러주세요',
  door: '문 너머 보이는 곳을 톡 눌러주세요',
  detail: '크게 담을 소품을 톡 눌러주세요',
};
export const UPRIGHT = 10; // 폰이 이보다 위나 아래를 보면 벽이 기울어 보인다
export function advise(f, mode, tap, st, x) {
  const s = wide(st),
    kind = mode === 'auto' ? (tap ? 'thirds' : 'center') : mode,
    o = { ok: false, kind, tip: TIP[kind], boxes: [], pairs: [], lines: [], zoom: null };
  if (kind === 'wide' && lensing() && needWide(x)) return ask(o, '0.5배로 바꿔 방을 넓게 담아보세요', 0.5);
  if (kind === 'detail' && lensing() && needTele(x, st)) return ask(o, '2배로 확대해 소품을 크게 담아보세요', 2);
  if (kind !== 'detail') {
    const d = x?.down;
    if (lensing() && d != null && Math.abs(d) > UPRIGHT * (loose(st) ? Math.max(1.6, s) : 1))
      return ask(o, d > 0 ? '바닥이 많이 보여요. 폰을 똑바로 세우세요' : '천장이 많이 보여요. 폰을 똑바로 세우세요');
    if (!before() && f.roll !== null) {
      o.lines.push({ roll: f.roll });
      if (tilted(st, f.roll, 2 * s)) {
        turn(o, f.roll);
        o.tip = '문틀이나 벽 모서리가 기울어 보여요';
        return o;
      }
    }
  }
  if (!tap) {
    if (ASK[kind]) return { ...o, raw: true, text: ASK[kind] };
    if (mode === 'auto') o.tip = '가구나 창문을 톡 누르면 놓을 자리도 잡아드려요';
    return done(o);
  }
  if (before()) return done(o);
  const mid = ['center', 'corner', 'door', 'wide'].includes(kind),
    t = { x: mid ? 0.5 : side(st, tap.x), y: kind === 'door' ? 0.5 : tap.y };
  o.pairs.push({ a: { x: tap.x, y: tap.y }, t });
  return move(o, t.x - tap.x, t.y - tap.y, 0.055 * s, 0.08 * s) ? o : done(o);
}

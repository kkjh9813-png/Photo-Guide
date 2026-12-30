// 자동: 지금 화면에 가장 어울리는 구도 하나를 골라 계속 쓴다. 사진을 찍어도 바꾸지 않는다
// 점수는 화면에 보이는 것(물, 창문, 나무 …), 사람 크기, 폰 각도, 줌이 그 구도와 얼마나 맞는지로 매긴다
import { S, withPeople } from '../state.js';
import { STORIES } from './stories.js';
import { SNAP } from './snap.js';
import { modes as PERSON } from './person.js';
import { needs, visible, seenNow } from './ideas.js';
import { ROAD } from '../detect/find.js';
import { odds } from './taste.js';
import { suit } from '../detect/star.js';
import { kinds, count, crowd, contrast, isHouse } from '../detect/kinds.js';
const TELL_MS = 6000, // 고른 구도 이름을 보여 주는 시간
  WAIT_MS = 2500, // 더 어울리는 구도가 이만큼 이어져야 바꾼다
  MARGIN = 0.15; // 점수 차이가 이보다 작으면 그대로 둔다
let tally = {}, // 살펴보는 동안 모은 점수
  best = null,
  since = 0,
  toldAt = 0;
export function forgetAuto() {
  best = S.hold = null;
  toldAt = 0;
  tally = {};
}
export const forgetTally = () => (tally = {});
// 화면을 눌러 줘야 시작하는 구도
export const TAP = { 'room-corner': [], 'room-window': ['창문'], 'room-door': ['문', '창문'], 'room-detail': ['조명', '샹들리에', '꽃', '잎', '식물', '꽃병', '시계', '액자', '벽난로', '조각상'], 'room-thirds': ['의자', '소파', '조명', '침대', '피아노', '기타', '벤치'], 'land-road': [ROAD], 'city-alley': [ROAD] };
// 폰 각도나 줌이 이미 그 구도에 가까운지. [맞는지, 얼마나 맞는지 모를 때]
const POSE = {
  tele: () => S.zoom >= 1.8, detail: () => S.zoom >= 1.8, close: () => S.zoom >= 1.8, wide: () => S.zoom < 0.7,
  top: () => S.down !== null && S.down > 60, side: () => S.down !== null && S.down < 15, up: () => S.down !== null && S.down < -35,
};
// 화면의 선에서 찾은 근거와, 좋은 사진에서 배운 수평선 자리가 이 구도를 얼마나 받쳐 주는지
const LEAN = { 'land-ground': 0, 'land-half': 1, 'land-sky': 2 },
  CLUE = { twin: ['room-center', 'city-shape'], road: ['land-road', 'city-alley', 'room-layers', 'mix-avenue', 'view-corner', 'city-arcade'], frame: ['room-door', 'view-pane'], face: ['city-rhythm'] };
// 이것이 안 보이면 말이 되지 않는 구도. 비슷한 단서(높은 건물, 길)만 보고 권하지 않는다
const MUST = {
  'view-island': ['fog', 'haze'], 'view-trails': ['night_sky'], 'view-roofs': ['house', 'rooftop'], 'view-puddle': ['puddle', 'water', 'water_body'], 'view-rail': ['train', 'railroad'],
  'mix-bare': ['branch'], 'mix-wet': ['leaf', 'puddle'], 'mix-moon': ['moon', 'sun', 'sunset_sunrise'], 'mix-river': ['water_body', 'river', 'lake', 'ocean'], 'mix-ivy': ['ivy'],
  'land-ranges': ['mountain', 'hill'], 'land-snow': ['snow'], 'land-stars': ['night_sky', 'star'], 'land-rays': ['sunbeam', 'cloudy', 'sun'], 'land-half': ['water_body', 'lake', 'river', 'ocean'], 'land-log': ['log'], 'land-cave': ['cave'],
  'city-eras': ['temple', 'castle'], 'city-dome': ['ceiling', 'dome', 'chandelier'], 'city-zigzag': ['fire_escape', 'stairs'], 'city-door': ['door'], 'free-drops': ['rain'], 'free-me': ['sun'], 'free-dial': ['sun'],
  'wild-fog': ['fog', 'haze'], 'wild-trace': ['sand', 'beach', 'snow'], 'wild-boulder': ['rocks', 'cliff'], 'urban-neon': ['sign', 'storefront', 'night_sky'], 'urban-tunnel': ['tunnel', 'corridor'], 'urban-escal': ['escalator', 'stairs'], 'person-rain': ['rain'],
};
// 알아본 것의 개수와 종류로 더하거나 빼는 점수 (detect/kinds.js)
const few = (n) => (n === 1 ? 0.4 : n > 2 ? -0.5 : 0),
  cut = (s) => (s.x - s.w / 2 < 0.03) + (s.x + s.w / 2 > 0.97) + (s.y - s.h / 2 < 0.03) + (s.y + s.h / 2 > 0.97), // 화면 가장자리에 닿은 변의 수
  size = () => (S.star ? S.star.w * S.star.h : 0),
  SMALL = ['flower', 'insect', 'mushroom', 'candle', 'cup', 'glass', 'cake', 'food', 'toy', 'vase', 'bottle'],
  COLORFUL = ['balloon', 'umbrella', 'flower', 'flag', 'sign', 'bicycle'],
  STILL = ['statue', 'fountain', 'clock', 'lighthouse', 'castle'],
  TELLS = {
    'free-repeat': () => (crowd() >= 3 ? 0.9 : -0.2),
    'free-talk': () => (suit(['둘 사이']) ? 0.5 : -0.8),
    'free-scale': () => (contrast() && size() < 0.1 ? 0.4 : -0.7),
    'free-lone': () => (size() > 0.12 ? -0.9 : 0),
    'free-color': () => (size() > 0.2 ? -0.9 : COLORFUL.includes(S.star?.kind) ? 0.4 : S.star?.kind ? -0.3 : 0),
    'free-close': () => (!S.star?.kind ? 0 : SMALL.includes(S.star.kind) && size() < 0.45 ? 0.9 : size() > 0.4 && !STILL.includes(S.star.kind) ? 0.9 : 0),
    'free-center': () => (STILL.includes(S.star?.kind) ? 0.9 : 0),
    'free-top': () => (count('food', 'cake', 'cup', 'book') >= 2 ? 0.3 : 0),
    // 건물이 화면을 채우고 곧은 선이 많으면 창문의 줄이, 건물이 화면 밖까지 이어지면 넓게 담는 것이 어울린다
    'city-rhythm': () => (count('window') >= 4 ? 1.2 : S.clues.face > 0.5 && !(S.clues.top > 0.3) && isHouse(S.star) && size() > 0.6 ? 1.4 : 0),
    'city-wide': () => (S.low <= 0.6 && isHouse(S.star) && size() > 0.55 && cut(S.star) >= 3 && !(S.clues.face > 0.5) ? 0.9 : 0),
    'city-detail': () => (S.star?.kind && !isHouse(S.star) && size() < 0.4 ? 0.9 : 0),
    'city-corner': () => (isHouse(S.star) && size() < 0.3 && S.clues.lone > 0.6 ? -0.2 : -1.2),
    'city-door': () => (count('door') === 1 && count('window') < 5 ? 0.3 : -0.2),
    'view-signs': () => (count('sign') >= 2 ? 0.5 : count('sign') ? 0.1 : -0.3),
    'view-stack': () => (count('skyscraper', 'building', 'tower') >= 3 ? 0.4 : 0),
    'mix-tree': () => few(count('tree', 'palm')),
    'land-alone': () => (S.star?.kind ? few(kinds().filter((o) => o.key === S.star.kind).length) : 0),
    'land-look': () => (count('tree', 'palm') >= 3 ? 0.3 : 0),
    'room-empty': () => few(count('chair', 'sofa', 'bench')),
    'room-desk': () => (count('table') && count('book', 'lamp', 'cup') ? 0.3 : -0.2),
  };
const ALONE = new Set(['land-alone', 'free-lone', 'free-color', 'free-scale', 'free-dial']);
function proof(id) {
  let v = MUST[id] && !seenNow(MUST[id]) ? -2 : 0;
  for (const [k, list] of Object.entries(CLUE)) if (list.includes(id)) v += (S.clues[k] || 0) * 0.5;
  if (TELLS[id]) v += TELLS[id]();
  if (ALONE.has(id) && S.star) v += ((S.clues.lone ?? 0.5) - 0.5) * 1.4; // 둘레가 비어 있어야 외딴 하나로 보인다
  if (id === 'city-auto' && !S.marks.length && !S.star) v -= 0.9 * (1 - (S.clues.top || 0)); // 솟은 것도 주제도 없으면 눌러 달라고 하게 된다
  const p = id in LEAN && odds('horizon');
  return p ? v + (p[LEAN[id]] - 0.4) * 0.6 : v;
}
// 뚜렷한 근거 없이 기본 구도를 골랐는지
export const plain = () => S.mode === 'auto' && !S.hold && !S.clues.twin;
// 구도 하나의 점수. m은 찾은 사람의 크기와 위치
export function rate(key, m) {
  const id = S.scene + '-' + key,
    own = STORIES[S.scene]?.[key],
    M = own || (withPeople(S.scene) ? SNAP[key] || PERSON[key] : null),
    need = needs[id];
  let v = 0.8;
  if (need) v += visible(id) ? (S.scene === 'cafe' ? 0.3 : 0.5) : S.aiming && needs[id].length > 1 ? -0.7 : -0.3; // 안개처럼 꼭 있어야 하는 것이 안 보이면 권하지 않는다
  if (S.aiming) v += proof(id);
  if (S.aiming && M?.tilt) v += Math.abs(S.roll || 0) > 8 ? 0.3 : -0.5; // 일부러 기울이는 구도는 이미 기울여 든 사람에게만
  const asks = S.scene === 'cafe' ? own?.point : own?.ask || TAP[id];
  if (asks && !S.marks.length) {
    const M = own || { star: TAP[id] };
    if (!suit(M.star)) v -= S.aiming ? 0.9 : id === 'land-road' ? 0 : 0.6; // 화면을 눌러 달라고 하는 구도는 다른 것이 없을 때만
    else if (M.star !== true) v += 0.4; // 이 구도에 꼭 맞는 주제를 찾았다
  }
  if (m && M?.size) {
    const big = M.by === 'head' ? m.head : m.h,
      [lo, hi] = M.size;
    v += 0.35 * (big < lo ? Math.pow(big / lo, 1.5) : big > hi ? Math.pow(hi / big, 1.5) : 1);
  }
  if (M?.down && S.down !== null) {
    const off = Math.max(M.down[0] - S.down, S.down - M.down[1], 0);
    v += off ? -0.35 * Math.min(1, off / 30) : S.down > 28 || S.down < -14 ? 0.4 : 0.1; // 일부러 숙이거나 든 각도면 그 뜻을 살린다
  }
  if (own?.turned && m) v += Math.abs(m.turn) >= 0.18 ? 0.3 : -0.1;
  if (own?.tele) v += S.zoom >= own.tele - 0.3 ? 0.2 : -0.35;
  if (S.aiming && own?.tele && S.star && (S.star.w * own.tele) / S.zoom > (id === 'view-stack' ? 1.1 : 0.75)) v -= 0.8; // 이미 크게 보이는 것을 더 확대하라고 하지 않는다
  if (own?.wide) v += S.zoom < 0.7 ? 0.2 : -0.35;
  if (!M && POSE[key]) v += POSE[key]() ? 0.4 : -0.35;
  return v;
}
// list의 첫 번째는 그 장면의 기본 구도다. usual이면 기본을 조금 유리하게 본다
export function nextAuto(list, m, usual = true) {
  if (S.view === 'still') return list[0];
  if (S.lock) {
    S.hold = S.lock.base ? null : S.lock.use || list[0];
    return S.hold || list[0];
  }
  const all = list.map((k, i) => ({ k, v: rate(k, m) - i * 0.01 + (usual && !i ? 0.15 : 0) }));
  // 5초 살펴보는 동안에는 점수를 모아 가장 꾸준히 높은 것을 고른다
  if (S.aiming) for (const c of all) c.v = tally[c.k] = (tally[c.k] || 0) + c.v;
  const marks = all.sort((a, b) => b.v - a.v),
    top = marks[0],
    now = marks.find((c) => c.k === best);
  if (!now || (S.aiming && top.k !== best)) {
    if (best !== null) S.st = {};
    best = top.k;
    since = S.now;
  } else if (top.k === best || S.st.ok || top.v < now.v + MARGIN) since = S.now;
  else if (S.now - since > WAIT_MS) {
    best = top.k;
    since = S.now;
    S.st = {};
    toldAt = 0;
  }
  S.hold = best === list[0] ? null : best;
  return best;
}
// 기본이 아닌 구도를 골랐으면 이름을 알려 준다
export function announce(a, name, now) {
  if (S.view !== 'live' || S.mode !== 'auto' || !S.hold) return a;
  toldAt ||= now;
  return now - toldAt < TELL_MS ? { ...a, tip: `지금은 '${name}' 구도가 잘 어울려요` } : a;
}

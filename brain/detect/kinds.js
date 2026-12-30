// 무엇이 보이는지 알아보기: 건물, 나무, 꽃, 문, 가로등, 동물 … 60가지. 모델은 App/Models/Kinds.mlpackage
// 여러 번 이어서 본 것만 믿고, 이름과 딱 맞는 상자를 주제(S.star)와 구도 고르기(guide/auto.js)에 넘긴다
import { S } from '../state.js';
import { SURE } from './sure.js';
// 이름: [보일 이름, 주제로 삼을 무게 0~1, 비슷하게 볼 이름들, 아이폰 사진 분류의 이름들]. 순서는 모델과 같아야 하므로 바꾸지 않는다
export const KINDS = {
  building: ['건물', 0.7, ['빌딩'], ['building']], skyscraper: ['빌딩', 0.75, ['건물'], ['skyscraper', 'building']], house: ['집', 0.75, ['건물'], ['house', 'building']], tower: ['탑', 0.85, ['건물', '시계탑'], ['building']],
  lighthouse: ['등대', 1, ['건물', '탑'], ['lighthouse']], castle: ['성', 0.85, ['건물', '시계탑'], ['castle', 'building']],
  tree: ['나무', 0.7, [], ['tree']], palm: ['야자수', 0.75, ['나무'], ['palm_tree', 'tree']], flower: ['꽃', 0.9, [], ['flower']], plant: ['식물', 0.6, ['꽃', '잎'], ['plant', 'potted plant']], mushroom: ['버섯', 0.9, [], ['mushroom']],
  car: ['자동차', 0.7, [], ['automobile', 'vehicle']], bus: ['버스', 0.7, [], ['bus', 'vehicle']], truck: ['트럭', 0.6, [], ['vehicle']], train: ['기차', 0.8, [], ['train', 'vehicle']], motorcycle: ['오토바이', 0.8, [], ['motorcycle']], bicycle: ['자전거', 0.85, [], ['bicycle']], plane: ['비행기', 0.9, [], ['airplane']], boat: ['배', 0.9, [], ['boat']],
  door: ['문', 0.6, [], ['door']], window: ['창문', 0.4, [], ['window']], stairs: ['계단', 0.6, [], ['stairs']], streetlight: ['가로등', 0.6, [], ['lamppost']], lamp: ['조명', 0.65, [], ['lamp']], statue: ['조각상', 1, [], ['statue']], fountain: ['분수', 0.95, [], ['fountain']], sign: ['표지판', 0.5, [], ['sign', 'street_sign']], signal: ['신호등', 0.35, [], []], flag: ['깃발', 0.5, [], ['flag']],
  bench: ['벤치', 0.75, [], ['bench']], chair: ['의자', 0.55, [], ['chair']], sofa: ['소파', 0.5, [], ['couch', 'furniture']], table: ['테이블', 0.25, [], []], bed: ['침대', 0.45, [], ['bed']], shelf: ['선반', 0.35, [], ['bookshelf']], frame: ['액자', 0.5, [], []], mirror: ['거울', 0.5, [], ['mirror']], curtain: ['커튼', 0.2, [], ['curtain']], clock: ['시계', 0.7, [], ['clock']], fireplace: ['벽난로', 0.6, [], []],
  candle: ['촛불', 0.8, ['조명'], ['candle']], book: ['책', 0.5, [], ['book']], vase: ['꽃병', 0.8, ['꽃'], ['vase']], bottle: ['병', 0.6, [], ['bottle']], cup: ['컵', 0.8, [], ['cup']], glass: ['잔', 0.8, [], ['wine glass']], food: ['음식', 0.75, [], []], cake: ['디저트', 0.85, [], ['cake']],
  cat: ['고양이', 1, ['동물'], ['cat']], dog: ['강아지', 1, ['동물'], ['dog']], bird: ['새', 1, ['동물'], ['bird']], horse: ['말', 1, ['동물'], ['animal']], animal: ['동물', 0.95, [], ['animal']], insect: ['곤충', 0.95, [], ['insect']],
  umbrella: ['우산', 0.85, [], ['umbrella']], balloon: ['풍선', 0.85, [], ['balloon']], tent: ['텐트', 0.8, [], ['tent']], toy: ['장난감', 0.75, [], []], bag: ['가방', 0.55, [], []], guitar: ['기타', 0.8, [], []], piano: ['피아노', 0.7, [], []],
};
const KEYS = Object.keys(KINDS),
  HOUSES = ['building', 'skyscraper', 'house', 'tower', 'lighthouse', 'castle'],
  GREEN = ['tree', 'palm', 'flower', 'plant', 'mushroom'],
  RIDES = ['car', 'bus', 'truck', 'train', 'motorcycle', 'signal', 'streetlight'],
  ROOM = ['sofa', 'bed', 'shelf', 'frame', 'mirror', 'curtain', 'lamp', 'fireplace', 'piano', 'table'],
  NOT_THING = [...HOUSES, 'tree', 'palm', 'plant', 'door', 'window', 'stairs', 'streetlight', 'signal', 'chair', 'bench', ...ROOM],
  HIT = 2, // 이만큼 이어서 봐야 믿는다. 사진 한 장은 한 번
  MISS = 4;
const area = (o) => o.w * o.h;
function overlap(a, b) {
  const w = Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2)),
    h = Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));
  return (w * h) / (area(a) + area(b) - w * h || 1);
}
const kin = (a, b) => a === b || (HOUSES.includes(a) && HOUSES.includes(b)) || (GREEN.includes(a) && GREEN.includes(b));
// 모델이 준 [x, y, 너비, 높이, 확신, 번호]에서 확실한 것만. x, y는 가운데로 바꾼다
export function readKinds(raw) {
  const out = [];
  for (const [x, y, w, h, c, i] of [...raw].sort((a, b) => b[4] - a[4])) {
    const key = KEYS[i],
      L = Math.max(0, x),
      T = Math.max(0, y),
      R = Math.min(1, x + w),
      B = Math.min(1, y + h);
    if (!key || !(R > L && B > T) || c < (SURE[key] ?? 0.4)) continue;
    const d = { key, c, x: (L + R) / 2, y: (T + B) / 2, w: R - L, h: B - T };
    if (area(d) > 0.0015 && !out.some((o) => overlap(o, d) > (kin(o.key, key) ? 0.5 : 0.8))) out.push(d);
  }
  return out.slice(0, 24);
}
let list = [];
export const forgetKinds = () => (list = []);
export const zoomKinds = (k) => list.forEach((o) => Object.assign(o, { x: 0.5 + (o.x - 0.5) * k, y: 0.5 + (o.y - 0.5) * k, w: o.w * k, h: o.h * k }));
export function watch(raw, now) {
  const found = readKinds(raw),
    live = S.view === 'live';
  if (!live) list = [];
  for (const o of list) {
    let best = null,
      v = 0.25;
    for (const d of found) if (!d.used && kin(o.key, d.key) && overlap(o, d) > v) v = overlap((best = d), o);
    if (!best) {
      o.miss++;
      continue;
    }
    best.used = true;
    const k = o.n < 3 ? 0.6 : 0.4;
    for (const p of ['x', 'y', 'w', 'h', 'c']) o[p] += (best[p] - o[p]) * k;
    // 집과 건물처럼 비슷한 이름은 더 자주 본 쪽으로 부른다
    o.names[best.key] = (o.names[best.key] || 0) + best.c;
    o.key = Object.keys(o.names).sort((a, b) => o.names[b] - o.names[a])[0];
    o.n++;
    o.miss = 0;
    o.at = now;
  }
  for (const d of found) if (!d.used) list.push({ ...d, n: 1, miss: 0, at: now, names: { [d.key]: d.c } });
  list = list.filter((o) => o.miss < MISS);
}
// 지금 믿을 만한 것들
export const kinds = () => list.filter((o) => o.n >= (S.view === 'live' ? HIT : 1));
export const count = (...keys) => kinds().filter((o) => keys.includes(o.key)).length;
// 아이폰 사진 분류와 같은 이름으로 넘겨, 필요한 것이 보이는 구도를 먼저 권하게 한다
export const tags = () => [...new Set(kinds().flatMap((o) => KINDS[o.key][3]))];
// 얼마나 주제다운지: 무엇인지, 크기, 가운데에 가까운지, 확신
export function worth(o) {
  const a = area(o),
    size = a > 0.72 ? 0.55 : Math.min(1, 0.35 + Math.sqrt(a) * 1.5),
    mid = 1 - 0.45 * Math.min(1, Math.hypot(o.x - 0.5, (o.y - 0.5) * 0.8) / 0.55);
  return KINDS[o.key][1] * size * mid * Math.sqrt(Math.min(1, o.c + 0.25));
}
const asStar = (o) => ({ x: o.x, y: o.y, w: o.w, h: o.h, name: KINDS[o.key][0], like: KINDS[o.key][2], kind: o.key, worth: worth(o) });
export const isHouse = (star) => HOUSES.includes(star?.kind);
export const isTall = (star) => HOUSES.includes(star?.kind) || ['tree', 'palm', 'statue'].includes(star?.kind);
// 이름이 맞는 것 가운데 가장 주제다운 것. names가 true면 무엇이든. 둘이 나란하면 '둘 사이'도 만든다
export function prime(names = true) {
  if (names !== true && names.includes('둘 사이')) return between();
  const L = kinds().filter((o) => names === true || names.includes(KINDS[o.key][0]) || KINDS[o.key][2].some((n) => names.includes(n)));
  const top = L.sort((a, b) => worth(b) - worth(a))[0];
  return top ? asStar(top) : null;
}
// 지금 주제와 같은 것을 방금 다시 봤으면 그 상자
export function refine(star) {
  let best = null,
    v = star.kind ? 0.3 : 0.4;
  for (const o of kinds()) if (o.at === S.now && (!star.kind || kin(star.kind, o.key)) && overlap(o, star) > v) v = overlap((best = o), star);
  return best && asStar(best);
}
// 카페에서 물건으로 볼 것. 물건 인식 모델이 모르는 음식까지 더한다
const EAT = { cup: 'cup', glass: 'wine glass', bottle: 'bottle', cake: 'cake', food: 'food' };
export const eats = () =>
  kinds()
    .filter((o) => EAT[o.key] && S.now - o.at < 1500)
    .map((o) => ({ key: EAT[o.key], score: Math.min(0.9, o.c + 0.1), x: o.x - o.w / 2, y: o.y - o.h / 2, w: o.w, h: o.h }));
function between() {
  const L = kinds().sort((a, b) => area(b) - area(a));
  for (const a of L)
    for (const b of L)
      if (a !== b && a.key === b.key && KINDS[a.key][1] >= 0.5 && area(b) > area(a) * 0.5 && Math.abs(a.y - b.y) < 0.12 && Math.abs(a.x - b.x) > (a.w + b.w) * 0.45)
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: Math.abs(a.x - b.x) + (a.w + b.w) / 2, h: Math.max(a.h, b.h), name: '둘 사이', like: [], kind: a.key, worth: (worth(a) + worth(b)) / 2 };
  return null;
}
// 같은 것이 몇 개나 나란한지, 큰 것과 작은 것이 함께 있는지
export function crowd() {
  const n = {};
  for (const o of kinds()) if (area(o) < 0.2) n[o.key] = (n[o.key] || 0) + 1;
  return Object.values(n).reduce((a, b) => Math.max(a, b), 0);
}
export function contrast() {
  const s = kinds().filter((o) => KINDS[o.key][1] >= 0.5).map(area);
  return s.length > 1 && Math.max(...s) > Math.min(...s) * 6;
}
// 장면을 고를 때 쓰는 단서 0~1 (detect/decide.js)
export function hints() {
  const L = kinds(),
    most = (keys, k = 1) => Math.min(1, L.filter((o) => keys.includes(o.key)).reduce((v, o) => Math.max(v, (0.3 + Math.sqrt(area(o))) * Math.min(1, o.c + 0.3)), 0) * k),
    towers = L.filter((o) => HOUSES.includes(o.key)),
    built = Math.min(1, most(HOUSES) * (towers.every((o) => area(o) > 0.8) ? 0.35 : 1)), // 화면을 다 채운 건물은 큰 실내일 때도 많아 사진 분류를 더 믿는다
    street = towers.length >= 3 || count('skyscraper') >= 2 ? 0.55 : towers.length && count(...RIDES) >= 2 ? 0.5 : 0;
  const thing = L.filter((o) => !NOT_THING.includes(o.key)).reduce((v, o) => Math.max(v, worth(o)), 0); // 동물, 탈것, 시계처럼 하나가 주인공인지
  return { thing, inside: most(ROOM, 0.8), outside: Math.max(built, most(RIDES), most(['tree', 'palm', 'boat', 'fountain'])), nature: most(['tree', 'palm', 'flower', 'mushroom'], 0.8), urban: Math.max(built * 0.7, street, most(RIDES, 0.7)), street, building: built };
}

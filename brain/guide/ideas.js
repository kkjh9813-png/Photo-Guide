// 왼쪽 위 예시 카드의 설명과 제안: "잔잔한 물이 있으면 '물에 비친 사람'으로 바꿀 수 있어요"
// NEED: 그 구도에 필요한 것. 뒤의 이름들은 아이폰이 화면에서 보면 먼저 권하는 단서(사진 분류와 물건 이름)
import { S, withPeople } from '../state.js';
import { EXAMPLES } from './examples.js';
import { MORE } from './coach.js';
import { made } from './compose.js';
const NEED = {
  'selfie-bg': ['멋진 풍경', 'mountain', 'ocean', 'beach', 'cityscape', 'lake'], 'selfie-sky': ['맑은 하늘', 'blue_sky'], 'selfie-light': ['마주 볼 창문', 'window', 'curtain'], 'selfie-dusk': ['낮은 해나 노을', 'sunset_sunrise', 'sun'],
  'selfie-hand': ['컵이나 꽃', 'cup', 'flower', 'wine glass'], 'selfie-duo': ['친구 한 명'], 'selfie-group': ['친구 여럿'], 'selfie-top': ['누울 만한 잔디나 침대', 'grass', 'bed'],
  'now-mine': ['주제 뒤로 지나는 긴 선'], 'now-space': ['빈 벽이나 하늘', 'sky', 'ocean'], 'now-lead': ['길이나 난간', 'road', 'path', 'stairs', 'bridge'], 'now-tri': ['나란히 놓인 물건 셋'], 'now-frame': ['문틀이나 창틀', 'door', 'window', 'arch'], 'now-sym': ['좌우가 똑같은 건물이나 물그림자', 'building', 'bridge'],
  'person-frame': ['문틀이나 창틀', 'door', 'window', 'arch'], 'person-line': ['길이나 계단', 'stairs', 'road', 'path'], 'person-low': ['낮은 꽃이나 풀', 'flower', 'grass'],
  'person-flow': ['가방이나 컵', 'handbag', 'backpack', 'cup'], 'person-sil': ['밝은 창문이나 노을', 'window', 'sunset_sunrise'],
  'person-mirror': ['거울', 'mirror'], 'person-umbrella': ['우산', 'umbrella'], 'person-peek': ['반쯤 열린 문', 'door'], 'person-shoulder': ['친구 한 명'],
  'person-step': ['계단', 'stairs'], 'person-window': ['옆쪽 큰 창문', 'window', 'curtain'], 'person-wind': ['바람과 긴 옷자락'], 'person-crowd': ['지나가는 사람들', 'crowd', 'street'],
  'person-sit': ['걸터앉을 곳', 'bench', 'chair', 'stairs'], 'person-train': ['기차나 버스 창가', 'train', 'bus', 'vehicle'], 'person-bokeh': ['멀리 있는 작은 불빛들', 'night_sky', 'light'],
  'wild-ridge': ['하늘이 보이는 언덕', 'hill', 'mountain'], 'wild-veil': ['키 큰 풀이나 꽃', 'grass', 'flower', 'foliage'], 'wild-twin': ['잔잔한 물', 'water_body', 'lake', 'river'],
  'wild-giant': ['멀리 보이는 산', 'mountain'], 'wild-lying': ['누울 만한 풀밭', 'grass', 'flower'], 'wild-edge': ['단순한 하늘이나 바다', 'ocean', 'beach', 'sky'], 'wild-bend': ['굽은 길', 'path', 'road', 'trail'],
  'urban-beam': ['건물 사이로 드는 빛줄기'], 'urban-lamp': ['가로등', 'lamppost', 'night_sky'], 'urban-over': ['육교나 2층 창가', 'crosswalk'], 'urban-glass': ['비치는 유리창', 'window', 'storefront'],
  'urban-wall': ['넓고 단순한 벽', 'brick'], 'urban-canyon': ['높은 빌딩', 'skyscraper'], 'urban-layer': ['지나가는 사람들', 'crowd', 'street'], 'urban-shadow': ['긴 그림자와 밝은 바닥'],
  'view-stack': ['멀리 겹쳐 보이는 빌딩', 'cityscape', 'skyscraper'], 'view-slit': ['건물 사이 좁은 틈'], 'view-puddle': ['물웅덩이', 'water', 'puddle'], 'view-odd': ['불 켜진 창문 하나', 'window'],
  'view-spiral': ['둥근 계단', 'stairs'], 'view-corner': ['내려다볼 높은 곳', 'cityscape'], 'view-hole': ['둥근 창이나 벽 구멍', 'arch'], 'view-signs': ['간판 많은 거리', 'sign', 'storefront', 'street_sign'],
  'mix-leaves': ['가까운 나뭇잎', 'foliage', 'tree'], 'mix-bare': ['잎이 진 가지', 'branch'], 'mix-tree': ['건물 앞 나무 하나', 'tree'], 'mix-crack': ['틈에서 자란 풀이나 꽃', 'flower', 'plant'],
  'mix-half': ['공원과 빌딩이 만나는 곳', 'park'], 'mix-river': ['강이나 호수', 'water_body', 'river', 'lake'], 'mix-moon': ['달이나 낮은 해', 'moon', 'night_sky'], 'mix-shade': ['벽에 진 나무 그림자'],
  'land-half': ['잔잔한 물', 'water_body', 'lake'], 'land-road': ['곧게 뻗은 길', 'road', 'path'], 'land-wide': ['앞쪽의 꽃', 'flower'], 'land-alone': ['홀로 선 나무', 'tree'], 'land-curve': ['굽이진 길이나 물길', 'river', 'path', 'road'],
  'land-front': ['발밑의 돌이나 꽃', 'rocks', 'flower'], 'land-look': ['키 큰 나무들', 'tree', 'forest'], 'land-cave': ['어두운 나무 그늘이나 동굴', 'cave', 'forest'], 'land-pattern': ['모래나 물결 무늬', 'sand', 'water_body', 'desert'],
  'land-spark': ['해와 나뭇가지', 'sun', 'sunset_sunrise', 'branch'], 'land-float': ['물에 뜬 잎이나 꽃', 'water_body', 'lily'],
  'city-alley': ['좁은 골목', 'alley', 'street'], 'city-shape': ['건물로 둘러싸인 하늘', 'skyscraper'], 'city-prow': ['뾰족한 건물 모서리'], 'city-rhythm': ['똑같은 창문이 많은 건물', 'apartment', 'skyscraper'],
  'city-mirror': ['유리로 된 건물', 'skyscraper'], 'city-dark': ['벽을 가르는 큰 그림자'],
  'cafe-diag': ['곁들일 디저트 하나', 'cake', 'donut'], 'cafe-tri': ['책이나 작은 접시', 'book'], 'cafe-steam': ['김이 나는 음료'], 'cafe-hand': ['잔을 든 손'], 'cafe-seat': ['맞은편 빈 의자', 'chair'],
  'cafe-glow': ['잔 뒤에서 오는 빛', 'wine glass', 'window'], 'cafe-shadow': ['테이블 위 창 그림자', 'window'],
  'room-window': ['창문', 'window', 'curtain'], 'room-door': ['열린 문', 'door'], 'room-detail': ['조명이나 화분', 'lamp', 'potted plant', 'vase'], 'room-beam': ['바닥에 떨어진 햇빛', 'window'], 'room-mirror': ['거울', 'mirror'],
  'room-layers': ['문이 이어진 복도', 'door', 'corridor'], 'room-empty': ['의자 하나와 빈 벽', 'chair'], 'room-curtain': ['얇은 커튼', 'curtain'],
  'free-hands': ['손에 쥘 작은 물건', 'flower', 'book', 'cup'], 'free-feet': ['무늬 있는 바닥이나 낙엽'], 'free-repeat': ['똑같은 것 여러 개'], 'free-through': ['유리컵이나 선글라스', 'wine glass', 'cup'], 'free-color': ['색이 다른 하나', 'flower'],
};
// 사람이 없는 장면에서 사람을 세우면 되는 구도
const all = (scene) => Object.keys(EXAMPLES).filter((k) => k.startsWith(scene + '-')),
  WITH_ONE = {
    land: all('wild'), view: all('urban'), city: all('urban'), mix: [...all('wild'), ...all('urban')],
    room: ['person-window', 'person-mirror', 'person-peek', 'person-sil'], cafe: ['person-window', 'person-flow', 'person-shoulder'], free: ['person-umbrella', 'person-bokeh', 'person-half'],
  },
  FRESH_MS = 10000, // 이만큼 지난 것은 지금 보이는 것으로 치지 않는다
  TURN_MS = 8000; // 작은 제안이 바뀌는 간격
const subject = (word) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (c >= 0 && c < 11172 && c % 28 ? '이' : '가');
};
// 섞는 순서. 구도마다 다르지만 같은 구도에서는 늘 같아서 카드가 깜빡이지 않는다
const mix = (t) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) / 9973;
export function remember(names) {
  for (const n of names) S.sight[n] = S.now;
}
export const visible = (key) => (NEED[key] || []).slice(1).some((n) => S.sight[n] !== undefined && S.now - S.sight[n] < FRESH_MS);
// 지금 구도에서 바꿔 볼 만한 것 세 가지. 필요한 것이 화면에 보이면 먼저 권한다
export function ideas(key) {
  const scene = key.split('-')[0],
    list = all(scene).filter((k) => k !== key && NEED[k]),
    more = WITH_ONE[scene] || [];
  const rank = (k) => (visible(k) ? 2 : 0) + mix(key + k),
    best = (l, n) => [...l].sort((a, b) => rank(b) - rank(a)).slice(0, n);
  return [...best(list, more.length ? 2 : 3), ...best(more, 1)].map((k) => {
    const [to, mode] = k.split('-'),
      alone = withPeople(to) && !withPeople(scene),
      need = NEED[k]?.[0];
    return {
      key: k,
      scene: to,
      mode,
      title: EXAMPLES[k][0],
      when: alone ? (need ? `사람과 ${subject(need)} 있으면` : '사람이 한 명 서면') : `${subject(need)} 있으면`,
      seen: visible(k),
    };
  });
}
// 예시 그림에 설명과 제안을 붙인다
export function explain(e) {
  const list = ideas(e.key).sort((a, b) => b.seen - a.seen),
    fresh = made(e.key), // 지금 화면에서 만든 구도 (compose.js). 있으면 먼저 번갈아 보인다
    turns = [...fresh, ...(list.some((i) => i.seen) ? list.filter((i) => i.seen) : fresh.length ? [] : list)],
    tapped = S.now - (S.tapAt ?? -1e9) < TURN_MS && fresh[0],
    now = tapped || turns[Math.floor(S.now / TURN_MS) % turns.length];
  return { ...e, need: NEED[e.key]?.[0] || '', tips: (MORE[e.key] || []).slice(0, 3), ideas: list, made: fresh, hint: now ? `${now.when}${fresh.includes(now) ? ' →' : ''} '${now.title}'` : '' };
}
export const needs = NEED;

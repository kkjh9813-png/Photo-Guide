// 포즈 추천: 카메라에 사람이 보이면 왼쪽 위 그림을 눌러 여는 카드에 어울리는 포즈를 권한다 (참고한 원리: docs/advice-sources.md)
// fit: 어울리는 크기(full 전신 · half 상반신 · face 얼굴 · selfie 셀카) · n: 사람 수(3은 셋 이상) · go: 특히 어울리는 구도
// see: 있어야 하는 것. 아이폰이 화면에서 보면 먼저, 안 보이면 맨 뒤에 권한다
import { S, onReset } from '../state.js';
import { measure } from './person.js';
import { people } from './selfie.js';
import { mix, seenNow } from './ideas.js';
export const POSES = {
  weight: { name: '한 발에 힘 싣기', text: '뒷발에 체중을 싣고 앞 무릎은 살짝 굽히세요', fit: 'full', n: 1, go: 'full low center' },
  walk: { name: '걸어오기', text: '렌즈 옆을 보며 천천히 걸어오세요', fit: 'full', n: 1, go: 'line toward full bend' },
  pocket: { name: '주머니에 손', text: '엄지는 밖에 두고 어깨 힘을 빼세요', fit: 'full half', n: 1, go: 'full thirds wall' },
  cross: { name: '발목 꼬고 서기', text: '한 발을 앞으로 꼬고 몸을 조금 돌리세요', fit: 'full', n: 1, go: 'full frame' },
  turn: { name: '걷다 돌아보기', text: '앞으로 걷다가 어깨 너머로 돌아보세요', fit: 'full', n: 1, go: 'back line wind' },
  aside: { name: '옆으로 서서 먼 곳', text: '몸을 옆으로 돌리고 먼 곳을 바라보세요', fit: 'full half', n: 1, go: 'bg gaze sil ridge edge' },
  spin: { name: '한 바퀴 돌기', text: '팔을 벌리고 돌 때 이어서 찍으세요', fit: 'full', n: 1, go: 'wind low' },
  jump: { name: '뛰어오르기', text: '무릎을 굽혔다가 가볍게 뛰어오르세요', fit: 'full', n: 1, go: 'low bg' },
  wide: { name: '뒤돌아 팔 벌리기', text: '풍경을 보고 서서 두 팔을 활짝 펴세요', fit: 'full', n: 1, go: 'back bg giant ridge' },
  squat: { name: '쪼그려 앉기', text: '한쪽 무릎을 조금 낮추고 팔을 얹으세요', fit: 'full', n: 1, go: 'high dutch' },
  floor: { name: '한쪽 무릎 세우기', text: '바닥에 앉아 무릎 하나를 세워 팔을 얹으세요', fit: 'full', n: 1, go: 'sit high' },
  wall: { name: '벽에 기대기', text: '어깨를 벽에 대고 한 발을 가볍게 꼬세요', fit: 'full half', n: 1, go: 'wall beam', see: ['brick', 'wall', 'door'] },
  steps: { name: '계단에 앉기', text: '무릎을 옆으로 모으고 등을 곧게 펴세요', fit: 'full', n: 1, go: 'step sit', see: ['stairs'] },
  bench: { name: '끝에 걸터앉기', text: '의자 끝에 앉아 몸을 앞으로 조금 기울이세요', fit: 'full half', n: 1, go: 'sit', see: ['bench', 'chair'] },
  hair: { name: '머리 넘기기', text: '손끝으로 천천히 넘기며 이어서 찍으세요', fit: 'half face selfie', n: 1, go: 'close wind window' },
  arms: { name: '가볍게 팔짱', text: '손끝이 보이게 끼고 턱을 조금 내미세요', fit: 'half', n: 1, go: 'center thirds' },
  over: { name: '어깨 너머 보기', text: '등을 보이고 서서 얼굴만 돌리세요', fit: 'half face', n: 1, go: 'glance half' },
  collar: { name: '옷깃 잡기', text: '두 손으로 옷깃을 가볍게 쥐어보세요', fit: 'half', n: 1, go: 'thirds center' },
  laugh: { name: '숙였다가 웃기', text: '아래를 보다가 고개를 들며 웃으세요', fit: 'half face selfie', n: 1, go: 'close thirds' },
  shade: { name: '손으로 햇빛 가리기', text: '이마 위로 손을 올려 그늘을 만드세요', fit: 'half', n: 1, go: 'flare low', see: ['sky', 'blue_sky', 'sun', 'beach'] },
  chin: { name: '턱 괴기', text: '손등에 턱을 얹는 듯 살짝만 대세요', fit: 'half face selfie', n: 1, go: 'close cradle window', see: ['dining table', 'chair', 'table'] },
  mug: { name: '두 손으로 컵 쥐기', text: '컵을 가슴 높이로 들고 창밖을 보세요', fit: 'half selfie', n: 1, go: 'flow window hand', see: ['cup', 'wine glass'] },
  cheek: { name: '볼에 손 대기', text: '손끝만 볼에 닿게 하고 누르지 마세요', fit: 'face selfie', n: 1, go: 'close cradle hand' },
  tilt: { name: '고개 기울이기', text: '턱을 앞으로 내밀고 고개를 조금 기울이세요', fit: 'face half selfie', n: 1, go: 'close half high' },
  eyes: { name: '눈 감고 숨 쉬기', text: '눈을 감고 숨을 천천히 내쉬세요', fit: 'face selfie', n: 1, go: 'close light breeze' },
  side: { name: '얼굴 돌리고 눈은 렌즈로', text: '턱을 어깨 쪽으로 돌리고 눈만 보내세요', fit: 'face selfie', n: 1, go: 'gaze angle half' },
  vee: { name: '볼 옆에 브이', text: '손가락을 볼 가까이 붙여보세요', fit: 'selfie', n: 1, go: 'high front' },
  heart: { name: '손가락 하트', text: '엄지와 검지를 엇갈려 볼 옆에 두세요', fit: 'selfie', n: 1, go: 'high front' },
  hold: { name: '손잡고 걷기', text: '서로 보면서 천천히 걸어오세요', fit: 'full', n: 2, go: 'line full toward' },
  backs: { name: '등 맞대기', text: '등을 맞대고 얼굴만 렌즈로 돌리세요', fit: 'full half', n: 2, go: 'center full' },
  face: { name: '마주 보고 웃기', text: '가까이 서서 서로의 눈을 보세요', fit: 'full half face selfie', n: 2, go: 'sil thirds duo' },
  lean: { name: '어깨에 기대기', text: '한 사람이 고개를 살짝 기대세요', fit: 'full half face selfie', n: 2, go: 'close duo' },
  hug: { name: '뒤에서 안기', text: '뒤에 선 사람이 얼굴을 옆으로 비키세요', fit: 'full half face', n: 2, go: 'close bg' },
  tell: { name: '귓속말하기', text: '귀에 대고 웃긴 말을 해보세요', fit: 'half face selfie', n: 2, go: 'shoulder close' },
  pull: { name: '손 끌고 가기', text: '앞사람이 돌아보며 손을 끌어보세요', fit: 'full', n: 2, go: 'back line bg' },
  heads: { name: '머리 맞대기', text: '관자놀이를 맞대고 함께 렌즈를 보세요', fit: 'half face selfie', n: 2, go: 'duo close' },
  row: { name: '나란히 걸어오기', text: '한 줄로 서서 이야기하며 걸어오세요', fit: 'full', n: 3, go: 'line toward' },
  leap: { name: '함께 뛰기', text: '셋을 세고 한꺼번에 뛰어오르세요', fit: 'full', n: 3, go: 'low bg' },
  tier: { name: '앞은 앉고 뒤는 서기', text: '앞사람은 앉고 뒷사람은 사이에 서세요', fit: 'full half', n: 3, go: 'center sit' },
  link: { name: '어깨동무', text: '어깨를 붙이고 가운데로 모이세요', fit: 'full half face selfie', n: 3, go: 'group full' },
  chat: { name: '서로 보며 이야기', text: '렌즈는 잊고 가운데 사람을 보며 웃으세요', fit: 'full half face selfie', n: 3, go: 'group thirds' },
  cheer: { name: '다 같이 브이', text: '손 높이를 서로 다르게 들어보세요', fit: 'half face selfie', n: 3, go: 'group' },
};
const STAY_MS = 2500, // 잠깐 놓쳐도 이만큼은 사람이 있는 것으로 본다
  FRESH_MS = 20000; // 이만큼 지나면 다른 포즈부터 권한다
let who = null; // 가장 크게 보이는 사람 { m, at, n }
onReset((all) => {
  if (all) who = null;
});
const list = (t) => (t || '').split(' ');
// 관절을 살펴본 결과. 못 찾았으면 l이 null, 얼굴을 세지 않는 장면이면 faces가 null (그때는 count로 따로 센다)
export function meet(l, faces, now) {
  const m = measure(l, S.ar);
  if (m) who = { m, at: now, n: faces ? Math.max(1, people(faces, now)) : who?.n || 1 };
}
// 사람 수만 따로 셌을 때
export function count(faces, now) {
  if (who) who.n = Math.max(1, people(faces, now));
}
export const here = (now) => !!who && now >= who.at && now - who.at < STAY_MS;
const sizeOf = (m) => (S.scene === 'selfie' ? 'selfie' : m.full ? 'full' : m.head > 0.27 ? 'face' : 'half');
// 지금 사람에게 어울리는 포즈들. 앞의 셋이 먼저 보인다
export function poses(key, now) {
  if (S.view !== 'live' || !here(now)) return [];
  const fit = sizeOf(who.m),
    n = Math.min(3, who.n),
    mode = key.split('-')[1],
    turn = Math.floor(now / FRESH_MS),
    rank = (k) => {
      const p = POSES[k];
      return (p.see ? (seenNow(p.see) ? 2 : -2) : 0) + (list(p.go).includes(mode) ? 0.5 : 0) + mix(k + turn);
    };
  return Object.keys(POSES)
    .filter((k) => POSES[k].n === n && list(POSES[k].fit).includes(fit))
    .map((k) => [k, rank(k)])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 9)
    .map(([k]) => ({ key: 'pose-' + k, title: POSES[k].name, text: POSES[k].text }));
}

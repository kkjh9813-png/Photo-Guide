// 셀카: 앞 카메라로 나를 찍을 때의 전용 구도. 팔 길이 안에서 폰의 높이와 각도, 얼굴 방향으로 맞춘다 (참고한 원리: docs/advice-sources.md)
// 규칙 쓰는 법은 stories.js와 같다. 크기는 코에서 어깨까지(by: 'head') · turned 얼굴을 옆으로 돌려야 하는 구도 · many 함께 찍는 사람 수
import { S } from '../state.js';
import { advise as snap } from './snap.js';
import { step, move, done, sizing, before, wide } from './common.js';
const head = { by: 'head', at: 'eye' },
  ARM = [0.2, 0.4]; // 팔을 뻗었을 때의 얼굴 크기
export const SELFIE = {
  high: { name: '살짝 위에서', text: '폰을 눈보다 조금 높이 들고 렌즈 보기', size: ARM, ...head, x: 0.5, y: 0.4, down: [6, 34],
    say: ['폰을 눈보다 조금 높이 들어 살짝 숙이세요', '폰이 너무 높아요. 눈높이 쪽으로 조금 내리세요'],
    tips: ['눈보다 조금 높은 곳에서 찍으면 턱선이 또렷해져요', '화면 말고 위쪽 렌즈를 바라보세요', '턱을 앞으로 살짝 내밀고 조금만 당기세요', '찍기 직전에 숨을 내쉬면 표정이 풀려요'] },
  angle: { name: '45도 얼굴', text: '얼굴을 조금 돌리고 눈은 렌즈로', size: ARM, ...head, x: 0.5, y: 0.4, turned: true,
    tips: ['얼굴을 조금 돌리면 정면보다 입체감이 살아나요', '양쪽을 다 찍어보고 마음에 드는 쪽을 찾으세요', '어깨는 옆으로, 눈은 렌즈로 보내보세요', '머리카락을 한쪽 귀 뒤로 넘겨보세요'] },
  thirds: { name: '배경과 나', text: '나는 한쪽 선에, 반대쪽은 배경', size: [0.14, 0.3], ...head, y: 0.38,
    tips: ['한쪽으로 비켜서면 어디인지도 함께 보여요', '팔을 비스듬히 뻗으면 배경이 더 넓어져요', '머리 뒤에 기둥이나 간판이 겹치지 않게 하세요', '배경 쪽을 조금 더 넓게 남겨두세요'] },
  bg: { name: '풍경 속 셀카', text: '얼굴은 아래 구석에 작게, 풍경은 크게', size: [0.09, 0.22], ...head, y: 0.66,
    tips: ['멋진 곳에서는 내가 작아야 풍경이 살아요', '팔을 끝까지 뻗고 몸을 뒤로 살짝 젖혀보세요', '얼굴을 아래쪽 구석에 두면 하늘이 넓어져요', '얼굴이 어두우면 해를 옆에 두고 서세요'] },
  close: { name: '얼굴 가득', text: '이마가 조금 잘려도 괜찮아요', size: [0.42, 0.7], ...head, x: 0.5, y: 0.42, near: '폰을 얼굴 쪽으로 당기세요',
    tips: ['눈이 화면의 위쪽 절반에 오면 안정돼 보여요', '얼굴 앞에 창문 빛이 오게 서보세요', '너무 가까우면 코가 커 보이니 조금 떨어져 확대하세요', '이마를 살짝 잘라내면 눈으로 시선이 모여요'] },
  half: { name: '반쪽 셀카', text: '얼굴 반만 넣고 나머지는 비우기', size: [0.24, 0.62], ...head, x: 'edge', y: 0.42, near: '폰을 얼굴 쪽으로 당기세요',
    tips: ['얼굴을 반만 담으면 장난스럽고 궁금해져요', '보이는 쪽 눈으로 렌즈를 보세요', '비운 쪽에는 하늘이나 벽 하나만 두세요', '눈을 살짝 찡그리거나 윙크해보세요'] },
  peek: { name: '아래에서 쏙', text: '눈까지만 보이게, 위쪽은 비우기', size: [0.12, 0.45], ...head, x: 0.5, y: 0.8,
    tips: ['화면 아래에서 눈만 쏙 내밀어보세요', '위쪽에 하늘이나 간판을 넓게 담아보세요', '손가락으로 배경을 가리켜도 재미있어요', '모자를 쓰면 모양이 더 귀여워요'] },
  sky: { name: '하늘 셀카', text: '낮은 곳에서, 하늘을 배경으로', size: [0.12, 0.38], ...head, y: 0.62, down: [-55, -8],
    say: ['너무 올려다보고 있어요. 폰을 조금 세우세요', '폰을 가슴 아래로 낮춰 하늘을 담으세요'],
    tips: ['하늘을 배경으로 하면 복잡한 것이 모두 사라져요', '고개를 살짝 숙여 렌즈를 내려다보세요', '턱이 커 보이면 폰을 조금 더 멀리 두세요', '바람에 머리카락이 날릴 때 찍어보세요'] },
  top: { name: '누워서 한 장', text: '누운 채 폰을 바로 위로', size: [0.18, 0.45], ...head, x: 0.5, y: 0.42, down: [58, 90],
    say: ['누워서 폰을 얼굴 바로 위로 들어보세요', ''],
    tips: ['누우면 얼굴선이 편안하게 풀려요', '머리카락을 옆으로 넓게 펼쳐보세요', '잔디나 이불처럼 색이 하나인 곳에 누우세요', '폰을 떨어뜨리지 않게 두 손으로 잡으세요'] },
  gaze: { name: '딴 곳 보기', text: '바라보는 쪽을 비우고 자연스럽게', size: [0.16, 0.38], ...head, y: 0.38, turned: true,
    tips: ['렌즈 대신 먼 곳을 보면 누가 찍어준 것 같아요', '바라보는 쪽을 넓게 비워두세요', '시선을 옮기는 도중에 이어서 찍어보세요', '입을 살짝 다물고 눈만 웃어보세요'] },
  light: { name: '창가 셀카', text: '창문을 마주 보고 부드러운 빛으로', size: ARM, ...head, x: 0.5, y: 0.4,
    tips: ['창문을 마주 보면 얼굴이 고르게 밝아져요', '천장 불을 끄면 피부색이 자연스러워요', '창문 쪽으로 얼굴을 조금 돌리면 입체감이 생겨요', '햇빛이 강하면 얇은 커튼을 쳐보세요'] },
  dusk: { name: '노을 등지고', text: '낮은 해를 뒤에 두고 머리카락을 빛나게', size: [0.14, 0.34], ...head, y: 0.42,
    tips: ['해를 뒤에 두면 머리카락 끝이 빛나요', '얼굴을 톡 눌러 밝기를 맞추세요', '해를 머리로 살짝 가리면 덜 번져요', '해가 지고 나서 십 분도 하늘이 예뻐요'] },
  hand: { name: '손과 소품', text: '컵이나 꽃을 얼굴 옆에', size: [0.18, 0.4], ...head, y: 0.4,
    tips: ['컵이나 꽃을 볼 옆에 두면 얼굴이 작아 보여요', '손은 힘을 빼고 뺨 가까이에 대보세요', '소품 색을 옷과 맞춰보세요', '턱을 괴면 표정이 부드러워져요'] },
  tilt: { name: '기울인 셀카', text: '폰을 12°쯤 기울여 신나게', size: [0.16, 0.42], ...head, x: 0.5, y: 0.42, tilt: [6, 20],
    tips: ['폰을 살짝 기울이면 신나는 느낌이 나요', '뒤쪽 건물이나 간판이 비스듬해져 재미있어요', '크게 웃거나 움직이면서 찍어보세요', '고개는 폰과 반대로 기울여보세요'] },
  front: { name: '손을 앞으로', text: '손은 렌즈 가까이 크게, 얼굴은 뒤에', size: [0.1, 0.28], ...head, y: 0.4, need: ['화면 앞으로 뻗을 손'],
    tips: ['손을 렌즈 쪽으로 뻗으면 깊이가 생겨요', '얼굴을 톡 눌러 초점을 맞추세요', '손이 얼굴을 가리지 않게 옆으로 비키세요', '브이나 하트처럼 단순한 모양이 잘 보여요'] },
  cover: { name: '반쯤 가리기', text: '꽃이나 책으로 얼굴 아래쪽을 가리고', size: [0.18, 0.42], ...head, x: 0.5, y: 0.4, need: ['꽃다발이나 책', 'flower', 'book'],
    tips: ['눈만 보이면 눈빛이 더 또렷해져요', '꽃을 렌즈 쪽으로 조금 내밀면 크게 보여요', '눈으로 웃으면 가려도 웃는 게 보여요', '가리는 것과 옷 색을 맞춰보세요'] },
  breeze: { name: '바람에 날리는 머리', text: '바람을 마주 보고 날리는 쪽을 비우기', size: [0.16, 0.38], ...head, y: 0.4, turned: true, need: ['바람 부는 곳', 'beach', 'ocean', 'sky'],
    tips: ['바람을 마주 보면 머리카락이 뒤로 넘어가요', '이어서 여러 장 찍고 고르세요', '날리는 쪽을 넓게 비워두세요', '눈을 감고 바람을 느끼는 표정도 좋아요'] },
  ride: { name: '창가 자리 셀카', text: '기차나 버스 창을 옆에, 나는 끝에', size: [0.16, 0.42], ...head, x: 'edge', y: 0.4, need: ['기차나 버스 창가', 'train', 'bus', 'window'],
    tips: ['창문을 옆에 두면 얼굴에 옆빛이 들어요', '창밖 풍경을 넓게 남겨두세요', '창에 비친 내 모습도 함께 담아보세요', '운전하는 사람은 찍지 마세요'] },
  stroll: { name: '걸으며 한 장', text: '길을 등 뒤에 두고 천천히 걸으면서', size: [0.1, 0.27], ...head, x: 0.5, y: 0.44, need: ['등 뒤로 뻗은 길', 'path', 'street', 'road'],
    tips: ['길의 선이 머리 뒤로 모이게 서보세요', '천천히 두세 걸음만 걸으며 이어서 찍으세요', '앞을 먼저 살피고 안전한 곳에서 하세요', '폰을 조금 높이 들면 길이 더 길어 보여요'] },
  duo: { name: '둘이 함께', text: '머리를 맞대고 두 얼굴을 가운데에', size: ARM, ...head, x: 0.5, y: 0.42, many: 2,
    tips: ['머리를 맞대면 둘 다 크게 나와요', '키가 다르면 한 사람이 조금 뒤로 가세요', '팔이 긴 사람이 폰을 드세요', '서로 마주 보고 웃는 순간도 찍어보세요'] },
  group: { name: '여럿이 함께', text: '모두 들어오게 팔을 뻗고 대각선으로', size: ARM, ...head, x: 0.5, y: 0.42, many: 3,
    tips: ['대각선으로 서면 모두 들어와요', '가장자리는 늘어나 보이니 조금 안쪽으로 모이세요', '폰을 조금 높이 들면 뒷사람 얼굴도 보여요', '셋을 세고 이어서 여러 장 찍어보세요'] },
};
// 자동에서 견줄 구도. 첫 번째가 기본이다
export const autoList = (n) => (n > 2 ? ['group'] : n > 1 ? ['duo'] : ['high', 'thirds', 'angle', 'bg', 'light', 'dusk', 'sky', 'close', 'top', 'gaze', 'breeze', 'stroll']);
// 함께 찍는 사람 수. 얼굴을 잠깐 놓쳐도 바로 줄이지 않는다
let count = { n: 0, at: 0 };
export function people(faces, now) {
  const big = Math.max(0, ...faces.map((f) => f[3])),
    n = faces.filter((f) => f[3] > big * 0.45).length; // 멀리 지나가는 사람은 빼고 센다
  if (n >= count.n || now - count.at > 1200 || now < count.at) count = { n, at: now };
  return count.n;
}
export const LOST = '얼굴이 화면에 들어오게 해주세요';
// 걷는 대신 팔과 폰으로 맞춘다
const WORDS = [['한 걸음 뒤로 물러나세요', '팔을 조금 더 뻗으세요'], ['한 걸음 다가가세요', '폰을 얼굴 쪽으로 조금 당기세요']];
export function advise(m, key, st, faces) {
  const M = SELFIE[key];
  if (M.many) return together(M, st, faces);
  const o = snap(m, M, null, st, S, M.tips[0]);
  o.zoom = null;
  for (const [a, b] of WORDS) if (o.text === a) o.text = b;
  if (!before() && o.ok && M.turned && Math.abs(m.turn) < 0.15) return { ...o, ok: false, text: key === 'gaze' ? '렌즈 말고 옆쪽 먼 곳을 바라보세요' : '얼굴을 옆으로 조금 돌려보세요' };
  return o;
}
// 두 사람 이상: 모두의 얼굴을 감싸는 네모를 가운데로
function together(M, st, faces) {
  const o = { ok: false, tip: M.tips[0], zoom: null, boxes: [], pairs: [], lines: [] };
  if (faces.length < M.many) return { ...o, raw: true, text: M.many > 2 ? '모두의 얼굴이 화면에 들어오게 해주세요' : '두 사람 얼굴이 함께 들어오게 해주세요' };
  const now = {
      left: Math.min(...faces.map((f) => f[0])), right: Math.max(...faces.map((f) => f[0] + f[2])),
      top: Math.min(...faces.map((f) => f[1] - f[3] * 0.3)), bottom: Math.max(...faces.map((f) => f[1] + f[3])),
    },
    was = st.all,
    b = (st.all = was && S.view === 'live' ? Object.fromEntries(Object.keys(now).map((k) => [k, was[k] + (now[k] - was[k]) * 0.4])) : now),
    s = S.lock ? wide(st) : st.ok ? 1.5 : 1,
    a = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 },
    t = { x: M.x, y: M.y };
  o.boxes = [b];
  o.pairs = [{ a, t }];
  if (S.stage !== 'lens' && sizing() && b.right - b.left > 0.94 + (s - 1) * 0.06) return step(o, 'back', '팔을 더 뻗어 모두 들어오게 하세요', (b.right - b.left) / 0.8);
  if (before()) return done(o);
  return move(o, t.x - a.x, t.y - a.y, 0.06 * s, 0.09 * s) ? o : done(o);
}

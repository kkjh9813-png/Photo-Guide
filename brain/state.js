// 여러 파일이 같이 보는 현재 상태
export const S = {
  view: 'live', // live(카메라) · still(사진 보기)
  scene: 'free', // now(즉석 구도) · person · cafe · land · city · free …
  settled: false, // 장면을 한 번이라도 정했는지
  mode: 'auto',
  picked: null, // 메뉴에서 직접 고른 장면. 없으면 자동 인식
  pickedMode: 'auto',
  hold: null, // 자동에서 고른 구도가 그 장면의 기본이 아닐 때 그 이름
  front: false, // 앞 카메라로 보는 중인지
  faces: [], // 최근에 본 얼굴들
  grid: true, // 격자와 구도선을 그릴지
  autoMode: null,
  zoom: 1,
  low: 1, // 가장 넓게 볼 수 있는 배율 (초광각이 있으면 0.5)
  high: 10, // 가장 크게 확대할 수 있는 배율. 인물사진에서는 작아진다
  zooming: false,
  guide: true,
  ar: 0.75, // 화면 가로 ÷ 세로
  W: 300, // 화면 크기
  H: 400,
  marks: [],
  star: null, // 스스로 찾은 주제 (detect/star.js)
  found: {}, // 선에서 찾은 자리 { 이름: 길 끝, 문 … } (detect/find.js)
  taps: [], // 화면을 눌러 표시한 곳
  items: [], // 카페에서 찾은 물건
  st: {},
  last: null,
  down: null, // 폰이 아래를 보는 각도
  roll: null, // 폰이 시계 방향으로 기운 각도
  props: [], // 인물과 함께 보이는 소품
  shade: null, // 인물과 배경의 밝기
  lock: null, // 5초 살펴보고 정한 구도 (guide/steady.js)
  stage: null, // 순서대로 안내할 때의 지금 단계: walk · lens · fit. null이면 모두 함께 본다
  skip: {}, // 하기 어려워 건너뛴 단계
  clues: {}, // 살펴보는 동안 화면에서 찾은 단서 { 이름: 얼마나 자주 보였는지 0~1 } (detect/find.js)
  aiming: false, // 구도를 정하려고 살펴보는 중
  sight: {}, // 최근에 본 것 { 이름: 본 시각 }. 제안을 고를 때 쓴다 (guide/ideas.js)
  now: 0,
  tapAt: null, // 화면을 누른 시각
  body: null, // 찾은 사람의 크기와 위치
};
export const withPeople = (scene) => ['person', 'wild', 'urban', 'selfie'].includes(scene); // 사람을 찾아 안내하는 장면
const cleaners = [];
export const onReset = (f) => cleaners.push(f);
export function resetGuide(marksToo) {
  S.st = {};
  S.last = null;
  S.autoMode = null;
  S.items = [];
  S.props = [];
  S.faces = [];
  S.shade = S.body = null;
  if (marksToo) {
    S.marks = [];
    S.star = null;
    S.found = {};
    S.taps = [];
  }
  cleaners.forEach((f) => f(marksToo));
}

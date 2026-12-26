// 여러 파일이 같이 보는 현재 상태
export const S = {
  view: 'start', // start(처음) · live(카메라) · still(사진 보기)
  scene: 'free', // person · cafe · land · city · free
  settled: false, // 장면을 한 번이라도 정했는지
  mode: 'auto',
  autoMode: null,
  zoom: 1,
  zooming: false, // 손가락으로 줌을 바꾸는 중
  rec: null, // 추천 배율
  gain: 1, // 밝기 배율 (1이 원래 밝기)
  guide: true, // 구도 안내 켜짐
  facing: 'environment', // environment(뒤) · user(앞)
  marks: [],
  taps: [], // 화면을 눌러 표시한 곳
  items: [], // 카페에서 찾은 물건
  st: {},
  last: null, // 직전 판단
  open: null, // 보고 있는 사진
};
const cleaners = [];
export const onReset = (f) => cleaners.push(f);
export function resetGuide(marksToo) {
  S.st = {};
  S.last = null;
  S.autoMode = null;
  S.rec = null;
  S.items = [];
  if (marksToo) {
    S.marks = [];
    S.taps = [];
  }
  cleaners.forEach((f) => f(marksToo));
}

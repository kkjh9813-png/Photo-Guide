// 지금 안내하는 구도에 맞는 예시 그림. 그림은 App/Assets.xcassets/Examples 안에 같은 이름으로 있다
import { pack } from './stories.js';
export const EXAMPLES = {
  ...pack((m) => [m.name, m.text]),
  'person-thirds': ['인물 삼분할', '눈을 위쪽 선에, 몸은 한쪽 선에'],
  'person-center': ['인물 중앙', '좌우가 대칭인 배경 가운데에'],
  'person-full': ['전신', '발끝을 화면 아래쪽에 맞추고 낮은 높이에서'],
  'person-bg': ['배경 속 인물', '사람은 작게, 배경은 넓게'],
  'person-gaze': ['시선 여백', '바라보는 쪽을 넓게 비우기'],
  'person-frame': ['액자', '문이나 창틀 안에 사람을 가운데로'],
  'person-line': ['길 따라', '길과 계단의 선이 사람에게 모이게'],
  'person-low': ['로우앵글', '무릎 높이에서 살짝 올려다보기'],
  'person-flow': ['소품과 함께', '얼굴에서 소품으로 시선이 대각선으로'],
  'person-sil': ['실루엣', '밝은 배경 앞에서 사람을 어둡게'],
  'person-dutch': ['기울이기', '일부러 12°쯤 기울여 움직임 있게'],
  'person-close': ['클로즈업', '확대해서 얼굴과 표정을 크게'],
  'person-high': ['하이앵글', '머리 위에서 살짝 내려다보기'],
  'person-back': ['뒷모습', '풍경을 바라보는 뒷모습을 가운데에'],
  'cafe-center': ['중앙', '하나만 놓고 가운데에'],
  'cafe-thirds': ['삼분할', '선이 만나는 점에 놓고 나머지는 비우기'],
  'cafe-diag': ['대각선', '둘을 앞뒤로 엇갈리게'],
  'cafe-tri': ['삼각형', '셋을 삼각형으로'],
  'cafe-close': ['확대', '하나를 화면 가득 크게'],
  'cafe-top': ['바로 위에서', '폰을 눕혀 전체를 반듯하게'],
  'cafe-side': ['옆에서', '테이블 높이에서 층이 보이게'],
  'room-center': ['정면', '벽을 마주 보고 반듯하게'],
  'room-thirds': ['삼분할', '가구는 한쪽 선에, 반대쪽은 여백'],
  'room-corner': ['모서리', '두 벽이 만나는 곳을 가운데에'],
  'room-wide': ['넓게', '0.5배로 구석에서 방 전체를'],
  'room-window': ['창가', '창문과 빛을 한쪽 선에'],
  'room-door': ['문틀 액자', '문틀 사이로 안쪽을 가운데에'],
  'room-detail': ['소품 확대', '조명이나 화분 하나를 크게'],
  'land-sky': ['하늘 넓게', '수평선을 아래쪽 선에'],
  'land-ground': ['땅·바다 넓게', '수평선을 위쪽 선에'],
  'land-half': ['반영', '수평선을 한가운데에'],
  'land-tele': ['당겨 찍기', '먼 산을 2~3배로 크게'],
  'land-wide': ['넓게', '0.5배로 앞쪽부터 하늘까지'],
  'land-road': ['길 따라', '길이 모이는 끝을 가운데에'],
  'city-center': ['건물 중앙', '좌우 대칭으로 반듯하게'],
  'city-thirds': ['건물 삼분할', '건물은 한쪽 선에, 반대쪽은 하늘'],
  'city-alley': ['골목', '길이 모이는 곳을 가운데에'],
  'city-detail': ['부분 확대', '창문이나 간판 하나만 크게'],
  'city-wide': ['넓게', '0.5배로 건물과 거리를 함께'],
  'city-up': ['올려다보기', '바로 아래에서 하늘을 향해'],
  'free-thirds': ['삼분할', '선이 만나는 점에'],
  'free-center': ['중앙', '배경이 단순할 때 가운데에'],
  'free-close': ['확대', '작은 것을 화면 가득 크게'],
  'free-top': ['바로 위에서', '가지런히 놓고 반듯하게'],
};
export function exampleFor(S, d) {
  let use = d?.use || d?.kind || (S.mode === 'auto' ? S.autoMode : S.mode);
  if (S.scene === 'land' && S.mode === 'auto' && !S.hold) use = (S.st.hy ?? 0.67) > 0.5 ? 'sky' : 'ground';
  // 건물이 넓으면 자동으로 가운데에 맞춘다 (building.js)
  if (S.scene === 'city' && S.mode === 'auto' && !S.hold) use = d?.pairs?.[0]?.t.x === 0.5 ? 'center' : 'thirds';
  const key = S.scene + '-' + (use && use !== 'auto' ? use : 'thirds'),
    [title, text] = EXAMPLES[key] || EXAMPLES['free-thirds'];
  return { key: EXAMPLES[key] ? key : 'free-thirds', title, text };
}

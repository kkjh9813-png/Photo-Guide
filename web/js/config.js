// 자주 바꾸는 값 모음
export const ZOOMS = [1, 2, 3]; // 바로 가는 줌 버튼. 그 사이는 손가락으로 조절한다
export const ZOOM_MAX = 5; // 카메라 자체 줌이 없을 때의 최대 배율 (화면을 잘라 키우므로 화질이 떨어진다)
export const ZOOM_LIMIT = 10; // 카메라 자체 줌이 있을 때의 최대 배율
export const CAMERA_ZOOM = true; // 카메라 자체 줌 사용. 확대할 때 화면이 튀면 false로 바꾼다
export const PHOTO_WIDTH = 2400; // 저장할 사진의 짧은 쪽 최대 크기
export const PHOTO_QUALITY = 0.93; // JPG 화질 (0~1)
export const LOOP_MS = 120; // 화면을 살펴보는 간격. 폰이 뜨거워지면 늘린다
export const ANALYZE_WIDTH = 384; // 살펴볼 때 줄이는 크기
export const SCENE_SWITCH_MS = 900; // 새 장면이 이만큼 이어져야 바꾼다
export const TEXT_HOLD_MS = 300; // 안내 문구가 깜빡이지 않게 기다리는 시간
export const LONG_PRESS_MS = 450; // 이만큼 누르고 있으면 밝기 고정
export const GAIN_RANGE = [0.4, 2]; // 밝기 조절 범위 (어둡게, 밝게)
export const SHARE_LIMIT = 20; // 한 번에 저장할 사진 수
export const WASM_SIZE = 13793926;
export const MODEL_FILES = {
  pose: { path: './models/pose.json', size: 7703666 },
  things: { path: './models/things.json', size: 6084434 },
};

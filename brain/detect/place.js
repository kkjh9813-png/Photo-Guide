// 실내인지 바깥인지. 아이폰에 들어 있는 사진 분류(Vision)가 준 { 이름: 확신 }에서 단서를 모은다
const INSIDE = ['interior_room', 'interior_shop', 'furniture', 'chandelier', 'lamp', 'cabinet', 'curtain', 'bookshelf', 'bedding'],
  OUTSIDE = ['outdoor', 'sky', 'building', 'land', 'water_body'];
const most = (p, keys) => Math.max(0, ...keys.map((k) => p[k] || 0));
export const readPlace = (p) => ({ inside: most(p, INSIDE), outside: most(p, OUTSIDE) });

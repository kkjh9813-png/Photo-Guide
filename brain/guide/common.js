// 여러 장면이 같이 쓰는 계산과 문구
export const blank = () => ({
  ok: false,
  raw: false,
  text: '',
  tip: '',
  boxes: [],
  pairs: [],
  lines: [],
  zoom: null,
  act: null,
});
export const near = (v) => (v < 0.5 ? 1 / 3 : 2 / 3);
export const side = (st, x) => {
  if (!st.side || Math.abs(x - st.side) > 0.22) st.side = near(x);
  return st.side;
};
// 아래 함수들은 안내 문구(text)와 화면 표시(act)를 한꺼번에 정한다
// act: {type:'move',dir,dx,dy} 폰 옮기기 · {type:'turn',deg} 폰 돌리기 · {type:'step',dir,ratio} 앞뒤로 걷기 · {type:'item',i,dx,dy} 물건 옮기기
// dx, dy는 주인공이 화면에서 가야 할 거리(화면 크기를 1로 봄)이고 폰은 그 반대로 움직인다
export function turn(o, deg) {
  const n = Math.max(1, Math.round(Math.abs(deg)));
  o.text = `폰을 ${deg > 0 ? '시계 방향' : '시계 반대 방향'}으로 ${n}° 돌리세요`;
  o.act = { type: 'turn', deg };
  return true;
}
const WORD = { left: '왼쪽으로', right: '오른쪽으로', up: '위로', down: '아래로' };
// 허용 범위 안이면 false
export function move(o, dx, dy, tx, ty) {
  const wide = Math.abs(dx) > tx,
    tall = Math.abs(dy) > ty;
  if (!wide && !tall) return false;
  phone(o, wide ? dx : 0, tall ? dy : 0);
  return true;
}
export function phone(o, dx, dy, text) {
  const across = Math.abs(dx) >= Math.abs(dy) * 0.8,
    dir = across ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
  o.text = text || `폰을 ${Math.abs(across ? dx : dy) > 0.16 ? '' : '살짝 '}${WORD[dir]}`;
  o.act = { type: 'move', dir, dx, dy };
}
// ratio: 지금 크기 ÷ 알맞은 크기. 모르면 비워 둔다
export function step(o, dir, text, ratio) {
  o.text = text;
  o.act = { type: 'step', dir, ratio };
  return o;
}
// 줌이나 폰 각도부터 바꾸게 할 때. 화살표 없이 문구와 추천 줌만 보인다
export function ask(o, text, zoom = null) {
  o.text = text;
  o.act = null;
  o.zoom = zoom;
  return o;
}
// x: { zoom, low, down }. 사진 보기에서는 모르므로 null이고 그때는 통과시킨다
export const needTele = (x, st) => !!x && x.zoom < (st.ok ? 1.8 : 1.9);
export const needWide = (x) => !!x && x.low <= 0.6 && x.zoom > 0.7; // 초광각이 없으면 권하지 않는다
export const TOP = 80; // 바로 위에서 찍는 것으로 보는 각도
export const needTop = (x, st) => x?.down != null && x.down < TOP - (st.ok ? 4 : 0);
export const done = (o) => {
  o.ok = true;
  o.act = null;
  o.text = '좋아요, 지금 찍으세요';
  return o;
};
// 걷는 대신 줌으로 맞출 때의 배율. ratio는 지금 크기 ÷ 알맞은 크기. 추천할 만한 값이 없으면 null
export function betterZoom(zoom, dir, ratio) {
  const z = Math.round(Math.max(1, Math.min(3, zoom / ratio)) * 10) / 10;
  return (dir > 0 ? z > zoom + 0.08 : z < zoom - 0.08) ? z : null;
}
// 폰 각도가 벗어났을 때의 문구 [더 숙여야 할 때, 더 들어야 할 때]
export const UP = ['너무 올려다보고 있어요. 폰을 조금 세우세요', '폰을 낮추고 위쪽을 올려다보세요'],
  DOWN = ['높은 곳에서 폰을 아래로 더 숙이세요', '너무 내려다보고 있어요. 폰을 조금 세우세요'];

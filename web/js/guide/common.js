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

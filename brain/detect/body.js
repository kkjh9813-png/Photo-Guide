// 아이폰이 찾은 관절(18개)을 guide/person.js가 쓰는 33개 번호로 바꾼다
// 순서: 코, 눈(왼,오른), 귀, 어깨, 팔꿈치, 손목, 엉덩이, 무릎, 발목, 목. 각각 [x, y, 확신]
const TO = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const SURE = 0.3;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
// 가까운 상반신은 관절을 못 찾을 때가 있다. 그때는 얼굴 위치로 어림한다
export function fromFace(faces) {
  const f = [...(faces || [])].sort((a, b) => b[2] * b[3] - a[2] * a[3])[0];
  if (!f || f[2] < 0.1) return null;
  const [x, y, w, h] = f,
    c = x + w / 2,
    at = (dx, dy) => [c + dx * w, y + dy * h, 0.9],
    none = [0, 1, 0];
  const low = (p) => (p[1] < 1 ? p : none);
  return [
    at(0, 0.62), at(0.22, 0.4), at(-0.22, 0.4), at(0.52, 0.45), at(-0.52, 0.45), low(at(1, 1.55)), low(at(-1, 1.55)),
    ...Array(10).fill(none), low(at(0, 1.4)),
  ];
}
export function toLandmarks(J, ar) {
  if (!J) return null;
  const P = J.map(([x, y, c]) => (c >= SURE ? { x, y, visibility: 1 } : null)),
    [nose, eyeL, eyeR, earL, earR, shL, shR] = P,
    neck = P[17];
  const guess = (p) => p && { x: p.x, y: p.y, visibility: 0 };
  const L = Array.from({ length: 33 }, () => ({ x: -1, y: -1, visibility: 0 })); // 못 찾은 곳은 화면 밖으로
  P.slice(0, 17).forEach((p, i) => p && (L[TO[i]] = p));
  // 한쪽만 보이면 다른 쪽을 빌려 쓴다
  const pair = (a, b, x, y, spare) => {
    L[x] = a || guess(b) || guess(spare) || L[x];
    L[y] = b || guess(a) || guess(spare) || L[y];
  };
  const face = nose || eyeL || eyeR || earL || earR;
  if (!face && !(shL && shR) && !neck) return null;
  if (!face) {
    // 뒷모습: 어깨너비로 얼굴 높이를 어림한다
    const c = shL && shR ? mid(shL, shR) : neck,
      wide = shL && shR ? Math.abs(shL.x - shR.x) : 0.2;
    L[0] = { x: c.x, y: c.y - Math.max(0.03, wide * ar * 0.6), visibility: 0 };
  } else if (!nose) L[0] = guess(eyeL && eyeR ? mid(eyeL, eyeR) : earL && earR ? mid(earL, earR) : face);
  pair(eyeL, eyeR, 2, 5, L[0]);
  pair(earL, earR, 7, 8, L[0]);
  const gap = eyeL && eyeR ? Math.abs(eyeL.x - eyeR.x) * ar : 0.05;
  pair(shL, shR, 11, 12, neck || { x: L[0].x, y: L[0].y + Math.max(0.05, gap * 2.6) });
  if (P[11] || P[12]) pair(P[11], P[12], 23, 24);
  // 발목 아래 발 높이
  for (const [a, heel, toe] of [
    [27, 29, 31],
    [28, 30, 32],
  ])
    if (L[a].visibility) {
      const p = { x: L[a].x, y: Math.min(1, L[a].y + 0.045 * Math.max(0, L[a].y - L[0].y)), visibility: 1 };
      L[heel] = p;
      L[toe] = p;
    }
  return L;
}

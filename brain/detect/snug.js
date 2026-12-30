// 상자를 대상에 딱 맞게 줄인다: 상자 안에서 무늬가 시작되는 곳까지 네 변을 당긴다. 바탕까지 무늬가 가득하면 그대로 둔다
const CUT = 0.045, // 이만큼의 무늬는 바깥으로 보고 버린다
  LEAST = 0.4; // 한 번에 이보다 작게 줄이지 않는다
export function snug(f, b) {
  const { g, w, h } = f,
    x1 = Math.max(1, Math.round((b.x - b.w / 2) * w)),
    x2 = Math.min(w - 2, Math.round((b.x + b.w / 2) * w)),
    y1 = Math.max(1, Math.round((b.y - b.h / 2) * h)),
    y2 = Math.min(h - 2, Math.round((b.y + b.h / 2) * h));
  if (x2 - x1 < 8 || y2 - y1 < 8) return b;
  const X = new Float32Array(x2 - x1 + 1),
    Y = new Float32Array(y2 - y1 + 1);
  let sum = 0;
  for (let y = y1; y <= y2; y++)
    for (let x = x1; x <= x2; x++) {
      const i = y * w + x,
        m = Math.max(0, Math.hypot(g[i + 1] - g[i - 1], g[i + w] - g[i - w]) - 6);
      X[x - x1] += m;
      Y[y - y1] += m;
      sum += m;
    }
  if (sum < (x2 - x1) * (y2 - y1) * 0.5) return b;
  const ends = (A) => {
    let a = 0,
      z = A.length - 1,
      s = 0;
    while (a < z && (s += A[a]) < sum * CUT) a++;
    s = 0;
    while (z > a && (s += A[z]) < sum * CUT) z--;
    const n = A.length,
      few = Math.ceil(n * LEAST);
    if (z - a + 1 < few) {
      const c = (a + z) / 2;
      a = Math.max(0, Math.round(c - few / 2));
      z = Math.min(n - 1, a + few);
    }
    return [Math.max(0, a - 1), Math.min(n - 1, z + 1)];
  };
  const [l, r] = ends(X),
    [t, u] = ends(Y);
  return { ...b, x: (x1 + (l + r) / 2) / w, y: (y1 + (t + u) / 2) / h, w: (r - l + 1) / w, h: (u - t + 1) / h };
}

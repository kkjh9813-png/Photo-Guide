// 지금 화면에서 구도의 재료를 찾는다: 긴 선, 선이 모이는 곳, 빈 곳, 좌우 대칭, 액자 틀. 좌표는 0~1
// read(…, true)의 결과(선분, 가장자리 세기, 밝기)만 쓴다. 이 재료로 구도를 만드는 일은 guide/compose.js가 한다
const DEG = 180 / Math.PI;
const flat = (a) => Math.min(a, 180 - a); // 가로에서 벗어난 각도 0~90
export function scan(f) {
  const lines = join(f.segs, f.w, f.h);
  return { ar: f.w / f.h, lines, point: meet(lines, f.w / f.h), frame: frame(lines), calm: calm(f), mirror: mirror(f) };
}

// 한 줄로 늘어선 선분을 이어 긴 선으로. { x1,y1,x2,y2(y1<=y2), a: 각도 0~180, len: 화면 짧은 쪽을 1로 본 길이, kind }
function join(segs, w, h) {
  const L = segs
      .map((s) => ({ p: [s.x - (s.dx * s.len) / 2, s.y - (s.dy * s.len) / 2], q: [s.x + (s.dx * s.len) / 2, s.y + (s.dy * s.len) / 2], sum: s.len }))
      .sort((a, b) => b.sum - a.sum)
      .slice(0, 70),
    near = Math.min(w, h),
    out = [];
  const dir = (l) => {
    const d = Math.hypot(l.q[0] - l.p[0], l.q[1] - l.p[1]) || 1;
    return [(l.q[0] - l.p[0]) / d, (l.q[1] - l.p[1]) / d, d];
  };
  while (L.length) {
    const l = L.shift();
    for (let again = true; again; ) {
      again = false;
      for (let i = 0; i < L.length; i++) {
        const o = L[i],
          [ux, uy, len] = dir(l),
          [vx, vy] = dir(o);
        if (Math.abs(ux * vx + uy * vy) < 0.9945) continue; // 6도 안
        const off = (p) => Math.abs((p[0] - l.p[0]) * uy - (p[1] - l.p[1]) * ux),
          at = (p) => (p[0] - l.p[0]) * ux + (p[1] - l.p[1]) * uy;
        if (off(o.p) > near * 0.022 || off(o.q) > near * 0.022) continue;
        const a = Math.min(at(o.p), at(o.q)),
          b = Math.max(at(o.p), at(o.q));
        if (a > len + near * 0.09 || b < -near * 0.09) continue;
        const ends = [l.p, l.q, o.p, o.q].sort((m, n) => at(m) - at(n));
        l.sum += Math.max(0, b - a - Math.max(0, Math.min(len, b) - Math.max(0, a)));
        l.p = ends[0];
        l.q = ends[3];
        L.splice(i, 1);
        again = true;
        break;
      }
    }
    const [ux, uy, len] = dir(l);
    if (len < near * 0.2 || l.sum < len * 0.55) continue;
    const [p, q] = l.p[1] <= l.q[1] ? [l.p, l.q] : [l.q, l.p],
      a = (Math.atan2(q[1] - p[1], q[0] - p[0]) * DEG + 180) % 180,
      t = flat(a);
    out.push({ x1: p[0] / w, y1: p[1] / h, x2: q[0] / w, y2: q[1] / h, a, len: len / near, kind: t < 14 ? 'h' : t > 76 ? 'v' : 'd' });
  }
  return out.sort((a, b) => b.len - a.len).slice(0, 24);
}

// 비스듬한 선들이 모이는 곳(소실점). 왼쪽과 오른쪽에서 함께 모일 때만 말한다
const cut = (a, b) => {
  const d = (a.x2 - a.x1) * (b.y2 - b.y1) - (a.y2 - a.y1) * (b.x2 - b.x1);
  if (Math.abs(d) < 1e-4) return null;
  const t = ((b.x1 - a.x1) * (b.y2 - b.y1) - (b.y1 - a.y1) * (b.x2 - b.x1)) / d;
  return [a.x1 + (a.x2 - a.x1) * t, a.y1 + (a.y2 - a.y1) * t];
};
export const away = (l, x, y, ar) => {
  // (x, y)에서 선을 길게 늘인 줄까지의 거리 (세로 길이 기준)
  const dx = (l.x2 - l.x1) * ar,
    dy = l.y2 - l.y1;
  return Math.abs((x - l.x1) * ar * dy - (y - l.y1) * dx) / (Math.hypot(dx, dy) || 1);
};
function meet(lines, ar) {
  // 차선처럼 거의 선 것도 조금이라도 기울었으면 함께 본다
  const D = lines.filter((l) => l.len > 0.22 && (l.kind === 'd' || (l.kind === 'v' && flat(l.a) < 87)));
  let best = null;
  for (let i = 0; i < D.length; i++)
    for (let j = i + 1; j < D.length; j++) {
      const p = cut(D[i], D[j]);
      if (!p || p[0] < 0.12 || p[0] > 0.88 || p[1] < 0.1 || p[1] > 0.85) continue;
      const near = D.filter((l) => away(l, p[0], p[1], ar) < 0.025),
        // 선의 가운데가 모이는 곳의 어느 쪽에 있는지
        left = near.filter((l) => (l.x1 + l.x2) / 2 < p[0] - 0.03),
        right = near.filter((l) => (l.x1 + l.x2) / 2 > p[0] + 0.03),
        // 모이는 곳을 가로질러 지나가는 선은 길의 가장자리가 아니다
        through = near.filter((l) => Math.min(l.x1, l.x2) < p[0] - 0.06 && Math.max(l.x1, l.x2) > p[0] + 0.06);
      // 길 양쪽 가장자리 둘뿐이면 길고, 끝이 모이는 곳에 닿아 있어야 한다
      const touch = (l) => Math.min(Math.hypot(l.x1 - p[0], l.y1 - p[1]), Math.hypot(l.x2 - p[0], l.y2 - p[1])) < 0.12,
        two = near.length === 2 && near.every((l) => l.len > 0.5 && touch(l));
      if (!left.length || !right.length || through.length || near.filter((l) => l.kind === 'd').length < 2 || (near.length < 3 && !two)) continue;
      const sum = near.reduce((s, l) => s + l.len, 0);
      if (!best || sum > best.sum) best = { x: p[0], y: p[1], sum, near };
    }
  if (!best || best.sum < (best.near.length < 3 ? 1.2 : 1.7)) return null;
  return { x: best.x, y: best.y, sure: Math.min(1, 0.65 + (best.sum - 1.7) * 0.25), lines: best.near.slice(0, 4) };
}

// 액자 틀: 양옆의 긴 세로선과, 그 사이를 잇는 위나 아래의 가로선
function frame(lines) {
  const V = lines.filter((l) => l.kind === 'v' && l.len > 0.5),
    H = lines.filter((l) => l.kind === 'h' && l.len > 0.25);
  let best = null;
  for (const a of V)
    for (const b of V) {
      const l = (a.x1 + a.x2) / 2,
        r = (b.x1 + b.x2) / 2;
      if (r - l < 0.32 || l > 0.45 || r < 0.55) continue;
      const top = Math.max(a.y1, b.y1),
        bottom = Math.min(a.y2, b.y2);
      if (bottom - top < 0.35) continue;
      let v = 0,
        up = null,
        low = null;
      for (const h of H) {
        const x1 = Math.min(h.x1, h.x2),
          x2 = Math.max(h.x1, h.x2),
          y = (h.y1 + h.y2) / 2,
          share = Math.max(0, Math.min(x2, r) - Math.max(x1, l)) / (r - l);
        if (share < 0.55 || x1 < l - 0.12 || x2 > r + 0.12) continue; // 틀 밖으로 길게 나가는 선은 틀이 아니다
        if (Math.abs(y - top) < 0.08) up = y;
        if (Math.abs(y - bottom) < 0.08) low = y;
      }
      if (up === null && low === null) continue;
      v = 0.55 + (up !== null) * 0.15 + (low !== null) * 0.1 + (r - l) * 0.2;
      if (!best || v > best.sure) best = { left: l, right: r, top: up ?? top, bottom: low ?? bottom, sure: Math.min(1, v) };
    }
  return best;
}

// 빈 곳(하늘, 벽, 바닥처럼 잔잔한 곳): 12 x 16 칸으로 나눠 가장자리가 거의 없는 칸을 센다
export const COLS = 12,
  ROWS = 16;
function calm(f) {
  const { m, w, h } = f,
    sum = new Float32Array(COLS * ROWS),
    n = new Float32Array(COLS * ROWS);
  for (let y = 2; y < h - 2; y++) {
    const r = ((y * ROWS) / h) | 0;
    for (let x = 2; x < w - 2; x++) {
      const k = r * COLS + (((x * COLS) / w) | 0);
      sum[k] += m[y * w + x];
      n[k]++;
    }
  }
  return Array.from(sum, (s, i) => (s / n[i] < 2.2 ? 1 : 0));
}

// 좌우 대칭: 작게 줄인 그림을 세로축에서 접어 겹쳐 본다. 줄마다 평균을 빼서 하늘·바다처럼 가로로 똑같은 것은 세지 않는다
function mirror(f) {
  const W = 36,
    H = 48,
    g = new Float32Array(W * H),
    n = new Float32Array(W * H);
  for (let y = 0; y < f.h; y += 2)
    for (let x = 0; x < f.w; x += 2) {
      const k = (((y * H) / f.h) | 0) * W + (((x * W) / f.w) | 0);
      g[k] += f.g[y * f.w + x];
      n[k]++;
    }
  for (let i = 0; i < g.length; i++) g[i] /= n[i] || 1;
  let best = null;
  for (let c2 = 26; c2 <= 46; c2++) {
    // 축은 c2 / 2 번째 세로줄. 겹치는 폭은 짧은 쪽에 맞춘다
    const half = Math.floor(Math.min(c2, 2 * W - c2) / 2),
      A = Math.ceil(c2 / 2),
      B = Math.floor(c2 / 2) - 1;
    let ab = 0,
      q = 0,
      cnt = 0;
    for (let y = 0; y < H; y++) {
      let s = 0;
      for (let i = 0; i < half; i++) s += g[y * W + A + i] + g[y * W + B - i];
      s /= 2 * half;
      for (let i = 0; i < half; i++) {
        const a = g[y * W + A + i] - s,
          b = g[y * W + B - i] - s;
        ab += a * b;
        q += (a * a + b * b) / 2;
        cnt++;
      }
    }
    if (q / cnt < 90) continue; // 무늬가 거의 없다
    const v = ab / q - (1 - half / (W / 2)) * 0.35; // 가운데에서 멀수록 겹치는 폭이 좁아 우연히 닮기 쉽다
    if (!best || v > best.sure) best = { x: c2 / 2 / W, sure: v };
  }
  return best && best.sure > 0.55 ? best : null;
}

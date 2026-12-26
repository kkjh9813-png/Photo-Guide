// 모델 없이 화면의 선과 색만으로 풍경·도시를 읽는다. 좌표는 0~1, 각도는 도(시계 방향이 +).
export const area = { city: 180 * 240, land: 120 * 160 };
export function read(rgba, w, h, city) {
  const n = w * h,
    g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = 0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2];
  const b = blur(g, w, h),
    out = { g: b, w, h, horizon: null, roll: null, lean: 0, top: null, vert: 0, segs: [], m: null };
  const gx = new Float32Array(n),
    gy = new Float32Array(n),
    m = new Float32Array(n);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx[i] = (b[i + 1] - b[i - 1]) * 2 + b[i - w + 1] - b[i - w - 1] + b[i + w + 1] - b[i + w - 1];
      gy[i] = (b[i + w] - b[i - w]) * 2 + b[i + w - 1] - b[i - w - 1] + b[i + w + 1] - b[i - w + 1];
      m[i] = Math.hypot(gx[i], gy[i]) / 8;
    }
  out.top = skyline(m, w, h);
  if (city) {
    const S = segments(gx, gy, m, w, h);
    out.segs = S; // scan.js가 이끄는 선과 틀을 찾을 때 쓴다
    out.m = m;
    Object.assign(out, verticals(S, w, h));
    if (out.vert < 0.8) {
      out.roll = null;
      out.lean = 0;
    } // 근거가 약하면 기울기를 말하지 않는다
  } else out.horizon = horizon(rgba, b, w, h);
  return out;
}
function blur(g, w, h) {
  const o = g.slice();
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      o[i] =
        (g[i] * 4 +
          (g[i - 1] + g[i + 1] + g[i - w] + g[i + w]) * 2 +
          g[i - w - 1] +
          g[i - w + 1] +
          g[i + w - 1] +
          g[i + w + 1]) /
        16;
    }
  return o;
}

// 수평선: 위아래로 색이 갈리는 가장자리가 한 직선 위에 길게 늘어선 곳
function horizon(px, b, w, h) {
  const k = 2,
    P = [[], []],
    V = (x, y) => {
      let s = 0;
      for (let j = 0; j <= k; j++) s += b[(y + j) * w + x] - b[(y - 1 - j) * w + x];
      return s / (k + 1);
    };
  for (let x = 1; x < w - 1; x++) {
    const c = new Float32Array(h);
    for (let y = k + 2; y < h - k - 2; y++) c[y] = V(x, y);
    for (let y = k + 4; y < h - k - 4; y++) {
      const v = Math.abs(c[y]);
      if (v < 7) continue;
      let top = true;
      for (let j = -3; j <= 3; j++)
        if (j && Math.abs(c[y + j]) > v) {
          top = false;
          break;
        }
      if (top) P[c[y] > 0 ? 1 : 0].push([x, y, Math.min(1, v / 16)]);
    }
  }
  let best = null;
  for (const Q of P)
    for (let deg = -12; deg <= 12; deg += 0.5) {
      const s = Math.tan((deg * Math.PI) / 180),
        H = new Float32Array(h + 60);
      for (const [x, y, q] of Q) H[Math.round(y - s * (x - w / 2)) + 30] += q;
      for (let r = Math.round(h * 0.08); r < h * 0.92; r++) {
        const i = r + 30,
          v = ((H[i] + (H[i - 1] + H[i + 1]) * 0.6) / (w - 2)) * (1 - Math.abs(deg) * 0.006);
        if (!best || v > best.v) best = { v, y: r, deg };
      }
    }
  if (!best || best.v < 0.36) return null;
  // 위아래 띠의 평균색이 실제로 다른지 확인
  const d = Math.round(h * 0.06),
    s = Math.tan((best.deg * Math.PI) / 180),
    D = [0, 0, 0];
  let n = 0;
  for (let x = 0; x < w; x += 2)
    for (let j = 1; j <= d; j++) {
      const y = Math.round(best.y + s * (x - w / 2));
      if (y - j < 0 || y + j >= h) continue;
      n++;
      for (let c = 0; c < 3; c++) D[c] += px[((y + j) * w + x) * 4 + c] - px[((y - j) * w + x) * 4 + c];
    }
  return n && Math.hypot(...D) / n > 9 ? { y: best.y / h, deg: best.deg, sure: best.v } : null;
}

// 하늘과 맞닿은 윤곽에서 가장 높이 솟은 덩어리
function skyline(m, w, h) {
  const Y = [];
  let sky = 0;
  for (let x = 1; x < w - 1; x++) {
    let y = 2;
    while (y < h - 2 && m[y * w + x] < 7) y++;
    Y.push(y);
    if (y > h * 0.1) sky++;
  }
  if (sky < Y.length * 0.45) return null;
  const K = Math.round(w * 0.04),
    s = Y.map((_, i) => Y.slice(Math.max(0, i - K), i + K + 1).sort((a, b) => a - b)),
    v = s.map((a) => a[a.length >> 1]);
  const base = v.slice().sort((a, b) => a - b)[Math.floor(v.length * 0.7)];
  let p = 0;
  v.forEach((y, i) => {
    if (y < v[p]) p = i;
  });
  let rise = base - v[p];
  if (rise < h * 0.12) return null;
  let e = 0;
  while (e < v.length && v[e] < base - rise * 0.4) e++;
  let f = v.length - 1;
  while (f >= 0 && v[f] < base - rise * 0.4) f--;
  if (p < e || p > f) {
    let q = e;
    for (let i = e; i <= f; i++) if (v[i] < v[q]) q = i;
    if (base - v[q] > Math.max(h * 0.12, rise * 0.55)) {
      p = q;
      rise = base - v[q];
    }
  }
  const cut = v[p] + rise * 0.6;
  let l = p,
    r = p;
  while (l > 0 && v[l - 1] < cut) l--;
  while (r < v.length - 1 && v[r + 1] < cut) r++;
  if (r - l > w * 0.7) return null;
  return {
    left: (l + 1) / w,
    right: (r + 2) / w,
    cx: (l + r + 3) / 2 / w,
    top: v[p] / h,
    bottom: Math.min(1, base / h),
    edge: l === 0 || r === v.length - 1,
  };
}

// 방향이 비슷한 가장자리 점을 이어 선분으로 묶기
function segments(gx, gy, m, w, h) {
  const used = new Uint8Array(w * h),
    out = [],
    min = Math.min(w, h) * 0.075,
    order = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (m[y * w + x] > 7) order.push(y * w + x);
  order.sort((a, b) => m[b] - m[a]);
  for (const s0 of order) {
    if (used[s0]) continue;
    let cx = gx[s0],
      cy = gy[s0];
    const L = Math.hypot(cx, cy);
    cx /= L;
    cy /= L;
    const Q = [s0];
    used[s0] = 1;
    for (let q = 0; q < Q.length; q++) {
      const i = Q[q];
      for (const d of [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1]) {
        const j = i + d;
        if (used[j] || m[j] < 6) continue;
        const x = j % w;
        if (x < 2 || x > w - 3 || j < 2 * w || j >= (h - 2) * w) continue;
        const l = Math.hypot(gx[j], gy[j]),
          n = Math.hypot(cx, cy);
        if ((gx[j] * cx + gy[j] * cy) / (l * n) < 0.94) continue;
        used[j] = 1;
        Q.push(j);
        cx += gx[j] / l;
        cy += gy[j] / l;
      }
    }
    if (Q.length < min) continue;
    let S = 0,
      X = 0,
      Y = 0;
    for (const i of Q) {
      S += m[i];
      X += m[i] * (i % w);
      Y += m[i] * ((i / w) | 0);
    }
    X /= S;
    Y /= S;
    let a = 0,
      b = 0,
      c = 0;
    for (const i of Q) {
      const u = (i % w) - X,
        v = ((i / w) | 0) - Y;
      a += m[i] * u * u;
      b += m[i] * u * v;
      c += m[i] * v * v;
    }
    a /= S;
    b /= S;
    c /= S;
    const t = Math.hypot(a - c, 2 * b),
      l1 = (a + c + t) / 2,
      l2 = (a + c - t) / 2,
      len = Math.sqrt(12 * l1);
    if (len < min || l2 > l1 * 0.03 || l2 > 2.2) continue;
    const an = 0.5 * Math.atan2(2 * b, a - c);
    out.push({ x: X, y: Y, dx: Math.cos(an), dy: Math.sin(an), len });
  }
  return out;
}
// 세로선: 기운 정도(roll)와 위로 모이는 정도(lean)
function verticals(S, w, h) {
  const P = [];
  for (const s of S) {
    let a = (Math.atan2(s.dy, s.dx) * 180) / Math.PI - 90;
    if (a < -90) a += 180;
    if (Math.abs(a) < 24) P.push([s.x / w - 0.5, a, s.len]);
  }
  const all = P.reduce((t, p) => t + p[2], 0);
  if (all < h * 0.8 || P.length < 4) return { roll: null, lean: 0, vert: 0 };
  let best = [-1, 0, 0];
  for (let r = -14; r <= 14; r += 0.5)
    for (let k = -36; k <= 36; k += 3) {
      let v = 0;
      for (const [x, a, q] of P) v += q * Math.max(0, 1 - Math.abs(a - r - k * x) / 2.5);
      v *= 1 - Math.abs(r) * 0.006 - Math.abs(k) * 0.003;
      if (v > best[0]) best = [v, r, k];
    }
  return best[0] / all > 0.36
    ? { roll: best[1], lean: best[2], vert: best[0] / h }
    : { roll: null, lean: 0, vert: best[0] / h };
}
// 손으로 표시한 곳 따라가기
const R = 11;
export function mark(f, x, y) {
  const X = clamp(Math.round(x * f.w), R, f.w - R - 1),
    Y = clamp(Math.round(y * f.h), R, f.h - R - 1);
  return { x, y, ox: x - X / f.w, oy: y - Y / f.h, t: patch(f, X, Y), lost: 0 };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function patch(f, X, Y) {
  const t = new Float32Array((2 * R + 1) ** 2);
  let s = 0,
    i = 0;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) s += t[i++] = f.g[(Y + y) * f.w + X + x];
  s /= t.length;
  let q = 0;
  for (i = 0; i < t.length; i++) {
    t[i] -= s;
    q += t[i] * t[i];
  }
  q = Math.sqrt(q) || 1;
  for (i = 0; i < t.length; i++) t[i] /= q;
  return t;
}
export function follow(f, k) {
  const X0 = Math.round((k.x - k.ox) * f.w),
    Y0 = Math.round((k.y - k.oy) * f.h),
    D = 20;
  let best = -1,
    bx = X0,
    by = Y0;
  const score = (X, Y) => {
    if (X < R || Y < R || X >= f.w - R || Y >= f.h - R) return -1;
    const p = patch(f, X, Y);
    let v = 0;
    for (let i = 0; i < p.length; i++) v += p[i] * k.t[i];
    return v - 0.0015 * Math.hypot(X - X0, Y - Y0);
  };
  for (let y = -D; y <= D; y += 2)
    for (let x = -D; x <= D; x += 2) {
      const v = score(X0 + x, Y0 + y);
      if (v > best) {
        best = v;
        bx = X0 + x;
        by = Y0 + y;
      }
    }
  const cx = bx,
    cy = by;
  for (let y = -1; y <= 1; y++)
    for (let x = -1; x <= 1; x++) {
      const v = score(cx + x, cy + y);
      if (v > best) {
        best = v;
        bx = cx + x;
        by = cy + y;
      }
    }
  if (best < 0.55) {
    k.lost++;
    return k;
  }
  k.lost = 0;
  k.x = bx / f.w + k.ox;
  k.y = by / f.h + k.oy;
  if (best > 0.8) {
    const p = patch(f, bx, by);
    for (let i = 0; i < p.length; i++) k.t[i] = k.t[i] * 0.9 + p[i] * 0.1;
  }
  return k;
}

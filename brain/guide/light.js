// 빛, 흔들림, 눈 감음 확인. 화소와 얼굴 위치만으로 판단한다
// 얼굴: [x, y, 너비, 높이, 왼눈 벌어짐, 오른눈 벌어짐, 감음(1 감음 · 0 뜸 · -1 모름)] 위치는 0~1, 못 잰 눈은 -1
export const LIMIT = {
  dark: 48, // 화면 평균 밝기(0~255)가 이보다 낮으면 어둡다고 본다
  faceDark: 80, // 얼굴이 이보다 어둡고
  backlight: 60, // 주변이 얼굴보다 이만큼 밝으면 역광
  shadow: 0.42, // 얼굴 양쪽 밝기 차이 비율
  sharp: 0.55, // 또렷한 정도가 이보다 낮으면 흔들림
  eye: 0.2, // 눈 높이 ÷ 너비가 이보다 작으면 감은 것으로 의심
  slow: 1 / 25, // 셔터가 이보다 느리면 흔들리기 쉽다 (초)
};
const lum = (a, i) => 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2];
export function measureLight(a, w, h, faces = []) {
  let sum = 0,
    low = 0,
    high = 0;
  const n = w * h;
  for (let i = 0; i < n; i++) {
    const v = lum(a, i * 4);
    sum += v;
    if (v < 40) low++;
    if (v > 247) high++;
  }
  const out = { mean: sum / n, low: low / n, high: high / n, face: null },
    f = [...faces].sort((p, q) => q[2] * q[3] - p[2] * p[3])[0];
  if (!f || f[2] * w < 6) return out; // 얼굴이 너무 작으면 재지 않는다
  const box = (x0, x1, y0, y1) => {
    let s = 0,
      c = 0;
    for (let y = Math.max(0, Math.round(y0 * h)); y < Math.min(h, y1 * h); y++)
      for (let x = Math.max(0, Math.round(x0 * w)); x < Math.min(w, x1 * w); x++) {
        s += lum(a, (y * w + x) * 4);
        c++;
      }
    return [s, c];
  };
  const [x, y, fw, fh] = f,
    avg = ([s, c]) => (c ? s / c : 0),
    // 머리카락과 배경이 섞이지 않게 얼굴 안쪽만 본다
    L = avg(box(x + fw * 0.15, x + fw * 0.45, y + fh * 0.3, y + fh * 0.85)),
    R = avg(box(x + fw * 0.55, x + fw * 0.85, y + fh * 0.3, y + fh * 0.85)),
    [ws, wc] = box(x - fw * 0.4, x + fw * 1.4, y - fh * 0.5, y + fh * 1.3);
  out.face = {
    mean: (L + R) / 2,
    gap: Math.abs(L - R) / Math.max(1, L, R),
    dim: Math.min(L, R),
    around: n - wc > n * 0.15 ? (sum - ws) / (n - wc) : sum / n,
    side: L < R ? 'left' : 'right',
  };
  return out;
}
// 또렷한 정도(0~1). 사진을 일부러 더 흐리게 해서 얼마나 달라지는지 본다. 이미 흔들린 사진은 별로 달라지지 않는다
// 64칸 가운데 가장 또렷한 쪽만 봐서 배경만 흐린 사진을 흔들렸다고 하지 않는다. 무늬가 거의 없으면 null
export function sharpness(a, w, h) {
  const g = new Float32Array(w * h),
    N = 8,
    T = Array.from({ length: N * N }, () => new Float64Array(7)); // 개수, 합, 제곱합, 가로 변화, 줄어든 가로 변화, 세로 …
  for (let i = 0; i < g.length; i++) g[i] = lum(a, i * 4);
  const col = new Int32Array(w).map((_, x) => Math.min(N - 1, Math.floor((x * N) / w)));
  // 9칸 평균의 이웃 차이는 (앞쪽 끝 - 뒤쪽 끝) ÷ 9 와 같다
  for (let y = 5; y < h - 5; y++) {
    const r = Math.min(N - 1, Math.floor((y * N) / h)) * N;
    for (let x = 5; x < w - 5; x++) {
      const i = y * w + x,
        v = g[i],
        t = T[r + col[x]],
        dx = Math.abs(v - g[i - 1]),
        dy = Math.abs(v - g[i - w]),
        bx = Math.abs(g[i + 4] - g[i - 5]) / 9,
        by = Math.abs(g[i + 4 * w] - g[i - 5 * w]) / 9;
      t[0]++;
      t[1] += v;
      t[2] += v * v;
      t[3] += dx;
      if (dx > bx) t[4] += dx - bx;
      t[5] += dy;
      if (dy > by) t[6] += dy - by;
    }
  }
  const list = T.filter((t) => t[0] && t[2] / t[0] - (t[1] / t[0]) ** 2 > 500).map((t) =>
    Math.min(t[4] / Math.max(1, t[3]), t[6] / Math.max(1, t[5])), // 한쪽 방향으로만 흔들려도 알아챈다
  );
  if (list.length < 6) return null;
  list.sort((p, q) => q - p);
  return list[Math.floor(list.length * 0.1)];
}
const say = (key, text, tip) => ({ key, text, tip });
// 찍기 전. iso는 지금 감도 ÷ 최대 감도, shutter는 초
export function liveNote(m, iso, shutter) {
  const f = m.face;
  if (f && f.mean < LIMIT.faceDark && f.around - f.mean > LIMIT.backlight)
    return say('back', '역광이에요. 얼굴을 톡 누르거나 빛 쪽으로 돌아서세요', '');
  if (m.mean < LIMIT.dark || (iso > 0.6 && shutter >= LIMIT.slow))
    return say('dark', '어두워요. 밝은 곳으로 가거나 폰을 양손으로 꼭 잡으세요', '');
  if (f && f.gap > LIMIT.shadow && f.dim < 90)
    return say('shadow', '얼굴 한쪽이 그늘졌어요. 몸을 빛 쪽으로 조금 돌려보세요', '');
  if (!f && m.low > 0.35 && m.high > 0.12)
    return say('range', '밝고 어두운 차이가 커요. 잘 보여야 할 곳을 톡 누르세요', '');
  if (shutter >= LIMIT.slow) return say('slow', '흔들리기 쉬워요. 찍을 때 잠깐 멈추세요', '');
  return null;
}
export const closed = (f) => {
  const eyes = [f[4], f[5]].filter((v) => v >= 0);
  if (eyes.length < 2 || eyes.some((v) => v >= LIMIT.eye)) return false;
  return f[6] === 1 || (f[6] === -1 && Math.max(...eyes) < 0.12);
};
// 찍은 뒤. 중요한 것부터
export function photoNotes(m, sharp, faces) {
  const out = [],
    f = m.face,
    shut = faces.filter((p) => p[2] > 0.04 && closed(p)).length;
  if (sharp !== null && sharp < LIMIT.sharp)
    out.push(say('blur', '사진이 흔들린 것 같아요', '폰을 양손으로 잡고 한 번 더 찍어보세요'));
  if (shut)
    out.push(
      say('eyes', faces.length > 1 ? '눈을 감은 사람이 있는 것 같아요' : '눈을 감은 것 같아요', '한 장 더 찍어두세요'),
    );
  if (f && f.mean < LIMIT.faceDark && f.around - f.mean > LIMIT.backlight)
    out.push(say('back', '역광이라 얼굴이 어두워요', '얼굴을 톡 눌러 밝기를 맞추거나 빛 쪽으로 돌아서세요'));
  else if (m.mean < LIMIT.dark) out.push(say('dark', '사진이 어두워요', '화면을 누른 뒤 위로 밀면 밝아져요'));
  else if (f && f.gap > LIMIT.shadow && f.dim < 90)
    out.push(say('shadow', '얼굴 한쪽이 그늘졌어요', '몸을 빛 쪽으로 조금 돌려보세요'));
  if (m.high > 0.25) out.push(say('burn', '하얗게 날아간 곳이 많아요', '화면을 누른 뒤 아래로 밀면 어두워져요'));
  return out;
}

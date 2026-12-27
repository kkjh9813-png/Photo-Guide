// 고른 포즈를 화면에 보여 준다: 앉을 자리와 팔 둘 곳을 찾고, 자세를 흐린 사람으로 겹쳐 그리고, 한 번에 한 가지씩 고쳐 준다
import { S, onReset } from '../state.js';
import { mark, follow } from '../detect/lines.js';
import { POSES } from './poses.js';
import FIG from './figures.json' with { type: 'json' };
const KEEP_MS = 2500, // 물건을 잠깐 놓쳐도 이만큼은 있는 것으로 본다
  STEP_MS = 3500, // 몸, 팔, 다리, 시선을 이만큼씩 돌아가며 알려 준다
  SURE = 0.45,
  WHITE = '#ffffff',
  YELLOW = '#ffd60a',
  BLACK = '#000000',
  // 앉는 높이(상자 위에서부터의 비율)와, 상자 높이로 어림한 몸 크기
  SEAT = { chair: [0.52, 0.58], couch: [0.55, 0.6], bench: [0.55, 0.62], bed: [0.4, 0.7] };
let spots = {}, // 자리 { chair0: { key, x, y, w, h, at, n } }
  desk = null,
  light = { v: 0, n: 0 }, // 빛이 오는 쪽. 음수면 왼쪽
  chosen = null, // 고른 포즈 { k, at, spot, tap }
  fix = '',
  next = '',
  times = 0;
export const held = () => chosen?.k || null;
export const side = (x) => (x < 0.36 ? '왼쪽' : x > 0.64 ? '오른쪽' : '가운데');
export const lightFrom = () => (light.n >= 3 ? Math.sign(light.v) : 0);
onReset((all) => {
  if (!all) return;
  spots = {};
  desk = null;
  light = { v: 0, n: 0 };
  chosen = null;
  fix = next = '';
});
// 카드에서 포즈를 골랐을 때. 같은 것을 다시 고르면 끈다
export function hold(k) {
  chosen = POSES[k] && chosen?.k !== k ? { k, at: S.now, spot: null, tap: null } : null;
  fix = next = '';
  times = 0;
}
export const drop = () => hold('');
// 화면을 돌려도 고른 포즈는 남긴다. 자리는 다시 찾는다
export function carryPose() {
  const k = held();
  return () => k && hold(k);
}
// 앉을 곳을 직접 누른 자리. 무늬를 기억해 폰을 움직여도 따라간다
export function point(x, y) {
  if (!chosen || !POSES[chosen.k].sit) return false;
  chosen.tap = { x, y, fresh: true };
  return true;
}
export const follows = () => !!chosen?.tap;
export function track(f) {
  const p = chosen?.tap;
  if (!p) return;
  if (p.fresh || !p.t || p.w !== f.w) chosen.tap = Object.assign(mark(f, p.x, p.y), { w: f.w });
  else {
    follow(f, p);
    if (p.lost > 8 || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) chosen.tap = null;
  }
}
export function zoomed(k) {
  const go = (p) => p && Object.assign(p, { x: 0.5 + (p.x - 0.5) * k, y: 0.5 + (p.y - 0.5) * k, t: null });
  go(chosen?.tap);
  spots = {};
  desk = null;
}
// 물건 찾기 결과에서 앉을 곳과 테이블을 고른다. 조금씩 흔들리는 자리는 부드럽게 따라간다
export function furniture(D, now) {
  const got = D.filter((d) => SEAT[d.key] && d.score >= SURE && d.w * d.h > 0.012);
  for (const d of got) {
    const c = { x: d.x + d.w / 2, y: d.y + d.h / 2 },
      old = Object.values(spots).find((s) => s.key === d.key && s.seen !== now && Math.hypot(s.cx - c.x, s.cy - c.y) < 0.15),
      k = old ? 0.5 : 1,
      s = old || { key: d.key, n: 0, x: c.x, cx: c.x, cy: c.y, top: d.y, w: d.w, h: d.h };
    for (const [a, v] of [['cx', c.x], ['cy', c.y], ['top', d.y], ['w', d.w], ['h', d.h]]) s[a] += (v - s[a]) * k;
    s.x = s.cx;
    s.y = s.top + s.h * SEAT[s.key][0];
    s.at = s.seen = now;
    s.n++;
    if (!old) spots[s.key + now + c.x] = s;
  }
  for (const k in spots) if (now - spots[k].at > KEEP_MS) delete spots[k];
  const t = D.filter((d) => d.key === 'dining table' && d.score >= SURE).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (t) desk = { x: t.x + t.w / 2, left: t.x, right: t.x + t.w, top: t.y, h: t.h, at: now };
  else if (desk && now - desk.at > KEEP_MS) desk = null;
}
// 두 번 넘게 보인 자리만. 큰 것부터
export const seats = (now) =>
  Object.values(spots)
    .filter((s) => s.n >= 2 && now - s.at <= KEEP_MS)
    .sort((a, b) => b.w * b.h - a.w * a.h);
export const table = (now) => (desk && now - desk.at <= KEEP_MS ? desk : null);
// 화면 왼쪽과 오른쪽 끝의 밝기로 빛이 오는 쪽을 어림한다. 사람이 있는 칸은 뺀다
export function glow(a, w, h, m) {
  const mean = (from, to) => {
    let s = 0,
      n = 0;
    for (let x = Math.floor(from * w); x < to * w; x += 2) {
      if (m && x > m.left * w && x < m.right * w) continue;
      for (let y = 0; y < h * 0.7; y += 2) {
        const i = (y * w + x) * 4;
        s += a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11;
        n++;
      }
    }
    return n > 40 ? s / n : null;
  };
  const l = mean(0, 0.3),
    r = mean(0.7, 1),
    v = l === null || r === null || Math.max(l, r) < 60 ? 0 : l > r * 1.35 ? -1 : r > l * 1.35 ? 1 : 0;
  if (v !== light.v) light = { v, n: 0 };
  if (v) light.n++;
}

const ok = (p) => p && p.visibility > 0.5,
  px = (p) => ({ x: p.x * S.W, y: p.y * S.H }),
  mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
  far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 어깨와 엉덩이가 다 보일 때의 몸통 (화면 점 단위)
function trunk(l) {
  if (!l || ![11, 12, 23, 24].every((i) => ok(l[i]))) return null;
  const sh = mid(px(l[11]), px(l[12])),
    hip = mid(px(l[23]), px(l[24]));
  return { sh, hip, long: Math.max(1, far(sh, hip)), wide: Math.abs(l[11].x - l[12].x) * S.W };
}
// 앉아 있으면 true, 서 있으면 false, 다리가 안 보여 모르면 null
export function sitting(l) {
  const t = trunk(l),
    knees = l && [25, 26].filter((i) => ok(l[i]));
  if (!t || !knees?.length) return null;
  return Math.max(...knees.map((i) => l[i].y * S.H)) - t.hip.y < t.long * 0.55;
}
// 고른 포즈로 앉을 자리. 누른 곳이 먼저다
function place(p, l, now) {
  if (chosen.tap) return { x: chosen.tap.x, y: chosen.tap.y, tap: true };
  const want = p.sit === 'front' ? ['couch', 'bed'] : p.sit.split(' '),
    s = seats(now).find((q) => want.includes(q.key));
  if (!s) return null;
  if (p.sit === 'front') return { x: s.x, y: Math.min(0.96, s.top + s.h * 0.92), h: s.h, size: SEAT[s.key][1] };
  // 넓은 자리는 가운데를 비우고 사람과 가까운 쪽에 앉는다
  const from = l ? (l[23].x + l[24].x) / 2 : 0.5,
    off = s.w > 0.3 ? s.w * 0.22 * (from < s.x ? -1 : 1) : 0;
  return { x: s.x + off, y: s.y, h: s.h, size: SEAT[s.key][1] };
}
// 고칠 점 하나. 잘 보이는 관절로만 판단하고, 확실하지 않으면 말하지 않는다
function wrong(p, l, now) {
  const t = trunk(l),
    down = sitting(l);
  if (p.sit) {
    const spot = place(p, l, now);
    if (!spot && down !== true) return '앉을 곳을 화면에서 톡 눌러주세요';
    if (down === false) return p.sit === 'ground' || p.sit === 'front' ? '표시한 바닥에 앉으세요' : '표시한 자리의 앞쪽 끝에 앉으세요';
    if (t && spot && Math.abs(t.hip.x / S.W - spot.x) > 0.2) return `표시한 ${spot.x < t.hip.x / S.W ? '왼쪽' : '오른쪽'} 자리로 옮기세요`;
  } else if (down === true && p.fit.includes('full')) return '일어서서 해보세요';
  if (!t) return '';
  const seen = (i) => ok(l[i]) && px(l[i]),
    arms = [[seen(13), seen(15)], [seen(14), seen(16)]].filter(([e, w]) => e && w),
    nose = l[0].visibility > 0.5 && px(l[0]);
  // 손이 얼굴이나 목 가까이 가는 포즈
  if (['chin', 'tableelbow', 'neckhand', 'wallarm', 'shade'].includes(chosen.k) && nose && arms.length === 2 && !arms.some(([, w]) => far(w, nose) < t.long * 0.75))
    return '한 손을 얼굴 가까이 올리세요';
  if (!['chairback', 'arms', 'collar', 'wide', 'spin', 'jump', 'squat'].includes(chosen.k) && t.wide > t.long * 0.78)
    return lightFrom() ? `몸을 빛이 오는 ${lightFrom() < 0 ? '왼쪽' : '오른쪽'}으로 조금 돌리세요` : '몸을 옆으로 조금 돌리세요';
  if (arms.length === 2) {
    const line = (y) => t.sh.x + ((t.hip.x - t.sh.x) * (y - t.sh.y)) / (t.hip.y - t.sh.y || 1),
      gap = arms.map(([e]) => Math.abs(e.x - line(e.y)) - t.wide / 2);
    if (t.wide > t.long * 0.35 && arms.every(([e, w]) => e.y > t.sh.y && w.y > e.y) && gap.every((g) => g < t.long * 0.03)) return '팔꿈치를 몸에서 조금 떼세요';
    if (!['chairback', 'wide', 'spin', 'jump', 'hugknee', 'steps'].includes(chosen.k) && Math.abs(arms[0][1].y - arms[1][1].y) < t.long * 0.07 && far(arms[0][1], arms[1][1]) > t.wide * 0.7)
      return '두 손의 높이를 다르게 해보세요';
  }
  if (!p.sit && p.fit.includes('full') && [23, 24, 25, 26, 27, 28].every((i) => ok(l[i]))) {
    const bend = [[23, 25, 27], [24, 26, 28]].map(([a, b, c]) => {
      const A = px(l[a]), M = px(l[b]), C = px(l[c]);
      return far(A, C) / (far(A, M) + far(M, C));
    });
    if (bend.every((b) => b > 0.996) && far(px(l[27]), px(l[28])) < t.long * 0.35 && !['wide', 'spin'].includes(chosen.k)) return '한쪽 무릎에 힘을 빼세요';
  }
  return '';
}
// 고친 뒤에는 몸, 팔, 다리, 시선을 돌아가며 알려 준다. 같은 말이 세 번 이어질 때만 바꿔 깜빡이지 않게 한다
export function posingTip(l, now) {
  if (!chosen) return null;
  const p = POSES[chosen.k],
    say = p.n === 1 ? wrong(p, l, now) : '';
  if (say !== next) times = 0;
  next = say;
  if (++times >= 3) fix = say;
  if (fix) return fix;
  const how = p.how.map((t, i) => t && `${['몸', '팔', '다리', '시선'][i]}: ${t}`).filter(Boolean);
  return how[Math.floor(Math.max(0, now - chosen.at) / STEP_MS) % how.length];
}

const go = (p, a, n) => [p[0] + Math.sin((a * Math.PI) / 180) * n, p[1] + Math.cos((a * Math.PI) / 180) * n];
// 관절 각도로 사람의 선을 만든다. 엉덩이가 (0, 0)이고 몸통 길이가 86이다. tools/art/pose.py의 man()과 같다
export function figure(f) {
  const { lean = 0, wide = 1, look = 0, nod = 0 } = f,
    r = (lean * Math.PI) / 180,
    neck = go([0, 0], 180 - lean, 86),
    ax = Math.cos(r) * 21 * wide,
    ay = Math.sin(r) * 21 * wide,
    shL = [neck[0] - ax, neck[1] + 9 - ay],
    shR = [neck[0] + ax, neck[1] + 9 + ay],
    arm = (p, a) => {
      if (a[0] === 'via') return [p, [a[1], a[2]], [a[3], a[4]]];
      const e = go(p, a[0], 42);
      return [p, e, go(e, a[1], 38)];
    },
    leg = (p, a) => {
      const k = go(p, a[0], 62);
      return [p, k, go(k, a[1], 58)];
    },
    hipL = [-9 * wide, 0],
    hipR = [9 * wide, 0];
  return {
    head: go(neck, 180 - lean - nod * 0.5, 26),
    look,
    lines: [[shL, shR, hipR, hipL, shL], arm(shL, f.L), arm(shR, f.R), ...(f.half ? [] : [leg(hipL, f.l), leg(hipR, f.r)])],
  };
}
const circle = (x, y, r) => [2, x, y, r, 0, Math.PI * 2, 1],
  ring = (x, y, r, c) => [
    { d: circle(x, y, r), c: BLACK, a: 0.6, w: 5.5 },
    { d: circle(x, y, r), c, a: 1, w: 2.5 },
  ],
  name = (x, y, t) => ({ t, x: Math.max(44, Math.min(S.W - 44, x)), y: Math.max(20, Math.min(S.H - 8, y)), s: 14, c: YELLOW });
// 고른 포즈의 그림. 없으면 null
export function posingDraw(l, now) {
  if (!chosen) return null;
  const p = POSES[chosen.k],
    f = S.scene !== 'selfie' && FIG[chosen.k],
    t = trunk(l),
    out = [],
    down = sitting(l) === true,
    spot = p.sit ? place(p, l, now) : null,
    t0 = p.table && table(now);
  if (p.sit && !spot && !down) return out;
  // 자리: 앉기 전에는 표시한 곳, 앉은 뒤와 선 자세는 지금 몸 위에
  const near = t && spot && Math.abs(t.hip.x / S.W - spot.x) < 0.2,
    onBody = !p.sit || (down && (!spot || near)),
    at = onBody ? t?.hip : { x: spot.x * S.W, y: spot.y * S.H },
    mine = t ? t.long / 86 : 0,
    bySeat = spot?.h ? (spot.h * S.H * spot.size) / 86 : 0,
    size = onBody ? mine : mine ? Math.max(mine * 0.6, Math.min(mine * 1.4, bySeat || mine)) : bySeat || (S.H * 0.2) / 86;
  if (f && at && size) {
    // 테이블, 빛, 화면 가운데 순서로 보고 바라볼 쪽을 정한다
    const turn = t0 ? Math.sign(t0.x * S.W - at.x) : lightFrom() || (at.x > S.W * 0.6 ? -1 : 1),
      flip = (turn || 1) * (f.look < 0 ? -1 : 1),
      g = figure(f),
      P = ([x, y]) => [at.x + x * size * flip, at.y + y * size],
      path = (ps) => ps.flatMap((q, i) => [i ? 1 : 0, ...P(q)]),
      w = Math.max(3, Math.min(9, 9 * size)),
      [hx, hy] = P(g.head);
    for (const ps of g.lines) out.push({ d: path(ps), c: BLACK, a: 0.3, w: w + 3 });
    out.push({ d: circle(hx, hy, 19 * size), c: BLACK, a: 0.3, w: w + 3 });
    for (const ps of g.lines) out.push({ d: path(ps), c: WHITE, a: 0.75, w });
    out.push({ d: circle(hx, hy, 19 * size), c: WHITE, a: 0.75, w });
    if (g.look) out.push({ d: [0, hx + g.look * flip * 24 * size, hy, 1, hx + g.look * flip * 44 * size, hy], c: YELLOW, a: 1, w: 3, dash: [5, 6] }); // 시선
    const hands = [g.lines[1][2], g.lines[2][2]].map(P);
    for (const [x, y] of hands) out.push({ d: circle(x, y, 6), c: BLACK, a: 0.6, w: 1.5, f: YELLOW });
    const far = hands.sort((a, b) => Math.abs(b[0] - at.x) - Math.abs(a[0] - at.x))[0];
    if (!t0) out.push(name(far[0], far[1] - 14, '손'));
  }
  if (t0 && at) {
    // 테이블 위, 앉은 사람과 가까운 쪽에 팔 자리를 표시한다
    const x = Math.max(t0.left + 0.04, Math.min(t0.right - 0.04, at.x / S.W + (t0.x * S.W > at.x ? 0.1 : -0.1))) * S.W,
      y = Math.min(0.97, t0.top + Math.min(0.05, t0.h * 0.2)) * S.H;
    out.push(...ring(x, y, 11, YELLOW), name(x, y - 18, '팔 여기'));
  }
  if (spot && !onBody) out.push(...ring(spot.x * S.W, spot.y * S.H, 15, WHITE), name(spot.x * S.W, spot.y * S.H + 34, '여기 앉기'));
  return out;
}
// 포즈를 고르기 전에도, 서 있는 한 사람 옆에 빈자리가 보이면 앉기 좋은 곳을 작게 알려 준다
export function seatHint(who, now) {
  if (chosen || !who || who.n !== 1 || sitting(who.l) !== false) return [];
  const m = who.m,
    free = seats(now).find((s) => {
      const over = Math.max(0, Math.min(m.right, s.x + s.w / 2) - Math.max(m.left, s.x - s.w / 2)) / s.w;
      return over < 0.35 && s.n >= 3;
    });
  if (!free) return [];
  const p = { x: free.x * S.W, y: free.y * S.H };
  return [...ring(p.x, p.y, 12, WHITE), { ...name(p.x, p.y + 30, '앉기 좋은 곳'), c: WHITE }];
}

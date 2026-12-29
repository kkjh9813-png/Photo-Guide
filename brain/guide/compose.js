// 즉석 구도: 정해 둔 그림이 아니라 지금 화면에서 찾은 선, 빈 곳, 틀, 대칭과 주제로 구도를 만든다
// detect/scan.js가 찾은 재료 → plans(구도마다 어디를 어디로 옮길지) → 다른 장면에서는 made()로 제안, '즉석 구도' 장면에서는 advise()로 안내
import { S, onReset, withPeople } from '../state.js';
import { scan, away, COLS, ROWS } from '../detect/scan.js';
import { near, move, turn, done, blank, before, wide, tilted } from './common.js';
import { measure } from './person.js';
import { THINGS } from './cafe.js';
export const modes = {
  auto: { name: '자동' }, mine: { name: '주제와 선' }, space: { name: '여백' }, lead: { name: '이끄는 선' }, thirds: { name: '삼분할' },
  tri: { name: '삼각형' }, frame: { name: '액자' }, sym: { name: '대칭' },
};
const SHOW = 0.32, // 이보다 근거가 약하면 권하지 않는다
  LONG = 0.42, // 배경의 중심선으로 볼 길이 (화면 짧은 쪽이 1)
  KEEP_MS = 2500, // 자동에서 다른 구도로 바꾸기 전에 기다리는 시간
  FRESH_MS = 3000;
// 재료를 못 찾았을 때 할 말 [안내, 도움말]
const LACK = {
  mine: ['찍고 싶은 것을 톡 눌러주세요', '뒤쪽에 긴 선이 보이면 함께 구도를 만들어 드려요'],
  space: ['빈 벽이나 하늘이 넓게 보이게 옮겨보세요', '단순한 배경을 찾으면 주제를 놓을 자리를 알려 드려요'],
  lead: ['길이나 난간이 비스듬히 보이게 서 보세요', '선이 모이는 곳을 톡 눌러도 돼요'],
  thirds: ['찍고 싶은 것을 톡 눌러주세요', '누른 것을 선이 만나는 점으로 안내해 드려요'],
  tri: ['세 곳을 차례로 톡 눌러주세요', '물건이나 사람 셋을 세모로 이어 드려요'],
  frame: ['문틀이나 창틀의 양옆이 보이게 서 보세요', '네모난 틀을 찾으면 가운데를 맞춰 드려요'],
  sym: ['왼쪽과 오른쪽이 닮은 곳을 정면으로 보세요', '대칭을 찾으면 가운데 선을 맞춰 드려요'],
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  mid = (a, b) => (a + b) / 2;

let found = {}, // { 구도: { score, plan } }
  held = {}, // 직전에 찾은 재료. 떨림을 줄일 때 쓴다
  since = 0,
  seen = { at: 0, list: [] }; // 최근에 찾은 물건
export function forget() {
  found = {};
  held = {};
  seen = { at: 0, list: [] };
}
onReset((marksToo) => marksToo && S.scene !== 'now' && (held = {}));

// 주제: 누른 곳 > 사람 > 스스로 찾은 것. y는 맞출 기준 높이(키가 크게 나온 사람은 눈)
export function subject() {
  const k = S.marks[0] || S.taps[0],
    s = S.star;
  if (k) {
    const on = s && Math.abs(k.x - s.x) < s.w / 2 && Math.abs(k.y - s.y) < s.h / 2;
    return { x: k.x, y: k.y, w: on ? s.w : 0.16, h: on ? s.h : 0.16, name: on ? s.name : '', mine: true };
  }
  const b = withPeople(S.scene) && S.body;
  if (b) return personBox(b);
  if (S.scene === 'cafe' && S.items.length) {
    const o = [...S.items].sort((p, q) => q.w * q.h - p.w * p.h)[0];
    return { x: o.x + o.w / 2, y: o.y + o.h / 2, w: o.w, h: o.h, name: o.name };
  }
  return s ? { x: s.x, y: s.y, w: s.w, h: s.h, name: s.name } : null;
}
const personBox = (b) =>
  b.h > 0.45
    ? { x: b.cx, y: b.eyeY, w: 0.18, h: 0.18, name: '얼굴' }
    : { x: b.cx, y: mid(b.top, b.bottom), w: Math.max(0.06, b.right - b.left), h: b.bottom - b.top, name: '사람' };
// 다른 장면에서 즉석 구도로 넘어올 때 주제를 그대로 가져온다
export function carry() {
  const marks = S.marks.map(({ x, y }) => ({ x, y })).slice(-1),
    p = !marks.length && subject();
  return () => {
    S.taps = marks;
    if (p) S.star = { ...p, at: S.now, k: null, off: 0 };
  };
}

// ---- 구도 만들기
// 선의 y(가로선) 또는 x(세로선), 주제를 d만큼 옮겼을 때 화면에 남는 정도 등으로 점수를 매겨 가장 좋은 자리를 고른다
const XS = [0.2, 0.27, 1 / 3, 0.42, 0.5, 0.58, 2 / 3, 0.73, 0.8],
  YS = [0.25, 1 / 3, 0.42, 0.5, 0.58, 2 / 3, 0.75];
const peak = (v, at, w) => Math.max(0, 1 - Math.abs(v - at) / w);
const third = (v) => Math.max(peak(v, 1 / 3, 0.12), peak(v, 2 / 3, 0.12));
const xAt = (l, y) => l.x1 + ((l.x2 - l.x1) * (y - l.y1)) / (l.y2 - l.y1 || 1e-6),
  yAt = (l, x) => l.y1 + ((l.y2 - l.y1) * (x - l.x1)) / (l.x2 - l.x1 || 1e-6);
const inside = (l, dx, dy) => {
  // 옮긴 뒤에도 선이 화면 안에 넉넉히 남는지
  const x = mid(l.x1, l.x2) + dx,
    y = mid(l.y1, l.y2) + dy;
  return l.kind === 'h' ? y > 0.1 && y < 0.93 : l.kind === 'v' ? x > 0.1 && x < 0.9 : x > 0.08 && x < 0.92 && y > 0.08 && y < 0.92;
};
export function best(p, l) {
  let top = null;
  for (const x of XS)
    for (const y of YS) {
      const dx = x - p.x,
        dy = y - p.y;
      if (Math.abs(dx) > 0.45 || Math.abs(dy) > 0.45 || !inside(l, dx, dy)) continue;
      let v = third(x) * 0.6 + third(y) * 0.4 - Math.hypot(dx, dy) * 0.45;
      // 주제가 화면 밖으로 나가면 감점
      v -= 4 * (Math.max(0, p.w / 2 - x) + Math.max(0, x + p.w / 2 - 1) + Math.max(0, p.h / 2 - y) + Math.max(0, y + p.h / 2 - 1));
      if (l.kind === 'h') v += third(yAt(l, 0.5 - dx) + dy) * 1.1;
      else if (l.kind === 'v') {
        const at = xAt(l, 0.5 - dy) + dx;
        v += third(at) * 0.8 + (Math.abs(at - x) > 0.25 ? 0.5 : 0); // 선과 주제가 양쪽에서 균형을 잡게
      } else {
        // 대각선이 화면 모서리 가까이에서 시작하게
        const c = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => away(l, a - dx, b - dy, S.ar));
        v += peak(Math.min(...c), 0, 0.2) * 1.1;
      }
      if (!top || v > top.v) top = { v, x, y };
    }
  return top && { x: top.x, y: top.y };
}
const path = (l) => [[l.x1, l.y1], [l.x2, l.y2]];
const WHERE = (v, a, b) => (v < 0.42 ? a : v > 0.58 ? b : '가운데');
// 주제 안쪽의 선(옷 주름, 컵 테두리)이 아닌, 배경을 지나는 가장 긴 선. 조금 전에 고른 선을 되도록 이어서 쓴다
function mainLine(s, p) {
  const old = held.line;
  const L = s.lines.filter((l) => {
    const x = mid(l.x1, l.x2),
      y = mid(l.y1, l.y2);
    // 화면 끝에 걸친 선은 배경의 중심선이 아니다
    if (l.len < LONG || (l.kind === 'v' && Math.abs(x - 0.5) > 0.43) || (l.kind === 'h' && Math.abs(y - 0.5) > 0.44)) return false;
    if (!p) return true;
    return !(Math.abs(x - p.x) < p.w * 0.55 && Math.abs(y - p.y) < p.h * 0.55 && l.len < 1.2 * Math.max(p.w, p.h / S.ar));
  });
  const same = (l) => old && old.kind === l.kind && Math.abs(((old.a - l.a + 270) % 180) - 90) < 9 && away(old, mid(l.x1, l.x2), mid(l.y1, l.y2), S.ar) < 0.09;
  const rank = (l) => l.len * (same(l) ? 1.6 : 1) * (l.kind === 'd' ? 1.15 : 1);
  return (held.line = L.sort((a, b) => rank(b) - rank(a))[0] || null);
}
// 재료마다 { sure, a: 지금 자리, t: 옮길 자리, when: 제안 이유, title, text, tip, paths }. 재료가 없으면 null
const plans = {
  mine(s, p) {
    const l = p && held.line;
    if (!l) return null;
    const t = best(p, l);
    if (!t) return null;
    const dx = t.x - p.x,
      dy = t.y - p.y,
      side = WHERE(t.x, '왼쪽', '오른쪽'),
      name = { h: '가로선', v: '세로선', d: '비스듬한 선' }[l.kind],
      cut = l.kind === 'h' && yAt(l, p.x) > p.y - p.h * 0.55 && yAt(l, p.x) < p.y - p.h * 0.05 && Math.min(l.x1, l.x2) < p.x && Math.max(l.x1, l.x2) > p.x;
    return {
      sure: Math.min(1, 0.45 + l.len * 0.25 + (p.mine ? 0.3 : 0)),
      kind: l.kind,
      a: p,
      t,
      when: `${p.mine ? '고른' : '눈에 띄는'} ${p.name || '주제'} 뒤로 ${name}이 지나요`,
      title: { h: '가로선에 기대기', v: '세로선으로 나누기', d: '대각선 위의 주제' }[l.kind],
      text:
        l.kind === 'h'
          ? `가로선은 ${WHERE(yAt(l, 0.5 - dx) + dy, '위쪽', '아래쪽')}, 주제는 ${side}에`
          : l.kind === 'v'
            ? `세로선은 ${WHERE(xAt(l, 0.5 - dy) + dx, '왼쪽', '오른쪽')}, 주제는 ${side}에`
            : `선은 모서리에서 시작하고 주제는 ${side}에`,
      tip: cut ? '선이 주제 위쪽을 가로질러요. 폰을 조금 높이거나 낮춰보세요' : null,
      paths: [path(l)],
    };
  },
  space(s, p) {
    const all = s.calm.reduce((a, b) => a + b, 0) / s.calm.length;
    if (all < 0.3 || all > 0.97) return null;
    // 주제 바깥의 왼쪽, 오른쪽, 위쪽이 얼마나 비었는지
    const zone = (x1, x2, y1, y2) => {
      let n = 0,
        v = 0;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const x = (c + 0.5) / COLS,
            y = (r + 0.5) / ROWS;
          if (x < x1 || x > x2 || y < y1 || y > y2) continue;
          n++;
          v += s.calm[r * COLS + c];
        }
      return { rate: n ? v / n : 0, size: (x2 - x1) * (y2 - y1), box: [x1, y1, x2, y2] };
    };
    const e = p || { x: 0.5, y: 0.5, w: 0, h: 0.16 },
      Z = { right: zone(e.x + e.w / 2, 1, 0, 1), left: zone(0, e.x - e.w / 2, 0, 1), top: zone(0, 1, 0, e.y - e.h / 2) };
    const old = held.side,
      rank = (k) => (Z[k].rate >= 0.6 ? Z[k].rate * Math.sqrt(Math.max(0, Z[k].size)) * (k === old ? 1.25 : 1) : 0),
      k = Object.keys(Z).sort((a, b) => rank(b) - rank(a))[0];
    if (!rank(k) || Z[k].size < 0.18) return null;
    held.side = k;
    const word = { right: '오른쪽', left: '왼쪽', top: '위쪽' }[k],
      far = all > 0.6 && (!p || p.w < 0.3), // 아주 넓게 비었으면 더 끝으로
      t =
        k === 'top'
          ? { x: near(e.x), y: 0.74 }
          : { x: k === 'right' ? (far ? 0.22 : 1 / 3) : far ? 0.78 : 2 / 3, y: clamp(e.y, 0.36, 0.68) };
    return {
      sure: Math.min(1, Z[k].rate * 0.5 + all * 0.4),
      kind: k,
      a: p,
      t,
      ask: p ? null : '비운 곳 옆에 둘 것을 톡 눌러주세요',
      when: `${word}이 넓게 비어 있어요`,
      title: `${word} 비우기`,
      text: `주제는 ${k === 'top' ? '아래쪽' : k === 'right' ? '왼쪽' : '오른쪽'} 끝에 작게, ${word}은 그대로 비우기`,
      zone: Z[k].box,
      paths: [],
    };
  },
  lead(s, p) {
    const v = s.point;
    if (v || (p?.mine && S.mode === 'lead')) {
      const a = p?.mine && (!v || S.mode === 'lead') ? p : v,
        far = p && v && Math.hypot((p.x - v.x) * S.ar, p.y - v.y) > 0.15;
      return {
        sure: v ? v.sure : 0.5,
        kind: 'v',
        a,
        t: { x: Math.abs(a.x - 0.5) < 0.15 ? 0.5 : near(a.x), y: 0.42 },
        when: '선들이 한곳으로 모여요',
        title: '선이 모이는 곳',
        text: '선이 모이는 점을 위쪽 가운데에',
        tip: far && a === v ? '주제가 선이 모이는 곳에 오게 옆으로 걸어보세요' : null,
        paths: v ? v.lines.map(path) : [],
      };
    }
    const l = s.lines.filter((l) => l.kind === 'd' && l.len >= LONG)[0];
    if (!l) return null;
    const on = p && away(l, p.x, p.y, S.ar) < 0.1 + Math.min(p.w, p.h) / 2,
      ends = [{ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }],
      inner = (e) => Math.min(e.x, 1 - e.x, e.y, 1 - e.y),
      e = ends.sort((m, n) => (p ? Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y) : inner(n) - inner(m)))[0],
      a = on ? p : { ...e, w: 0.06, h: 0.06 },
      t = best(a, l);
    if (!t) return null;
    return {
      sure: Math.min(0.9, 0.3 + l.len * 0.3 + (on ? 0.2 : 0)),
      kind: on ? 'on' : 'end',
      a,
      t,
      when: '비스듬한 긴 선이 보여요',
      title: on ? '선을 따라 주제로' : '선 따라가기',
      text: on ? '모서리에서 시작한 선이 주제로 이어지게' : '모서리에서 시작한 선의 끝을 좋은 자리에',
      tip: on ? null : p ? '주제가 선 끝에 오게 옆으로 한 걸음 움직여 보세요' : '선 끝에 사람이나 물건을 두면 시선이 머물러요',
      paths: [path(l)],
    };
  },
  thirds(s, p) {
    if (!p) return null;
    return {
      sure: 0.4,
      kind: 't',
      a: p,
      t: { x: near(p.x), y: near(p.y) },
      when: `${p.name || '주제'}의 자리를 잡아 볼게요`,
      title: '삼분할',
      text: '선이 만나는 점에',
      paths: [],
    };
  },
  tri(s, p) {
    const own = S.marks.map((k) => ({ x: k.x, y: k.y })),
      things = S.now - seen.at < FRESH_MS ? seen.list : [],
      P = [];
    for (const q of S.scene === 'now' && S.mode === 'tri' && own.length ? own : [...(p ? [p] : []), ...things])
      if (P.length < 3 && !P.some((o) => Math.hypot((o.x - q.x) * S.ar, o.y - q.y) < 0.12)) P.push(q);
    if (P.length < 3) {
      if (own.length && S.mode === 'tri') return { sure: 0.4, ask: `${3 - own.length}곳을 더 눌러주세요`, title: '삼각형', text: '셋을 세모로', paths: P.length > 1 ? [P.map((q) => [q.x, q.y])] : [] };
      return null;
    }
    const pt = P.map((q) => [q.x * S.ar, q.y]),
      len = [0, 1, 2].map((i) => Math.hypot(pt[i][0] - pt[(i + 1) % 3][0], pt[i][1] - pt[(i + 1) % 3][1])),
      area = Math.abs((pt[1][0] - pt[0][0]) * (pt[2][1] - pt[0][1]) - (pt[2][0] - pt[0][0]) * (pt[1][1] - pt[0][1])),
      thin = area / Math.max(...len) ** 2 < 0.25, // 거의 한 줄
      xs = P.map((q) => q.x),
      ys = P.map((q) => q.y);
    return {
      sure: thin ? 0.45 : 0.75,
      kind: 'tri',
      a: { x: mid(Math.min(...xs), Math.max(...xs)), y: mid(Math.min(...ys), Math.max(...ys)) },
      t: { x: 0.5, y: 0.5 },
      ask: thin ? '셋이 한 줄이에요. 옆이나 위로 움직여 세모를 만드세요' : null,
      when: '세 개가 함께 보여요',
      title: '셋을 세모로',
      text: '세 점을 이은 세모를 화면 가운데에',
      paths: [[...P, P[0]].map((q) => [q.x, q.y])],
    };
  },
  frame(s, p) {
    const f = s.frame;
    if (!f) return null;
    const x = mid(f.left, f.right),
      inside = p && p.x > f.left && p.x < f.right && p.y > f.top && p.y < f.bottom;
    return {
      sure: f.sure + (inside ? 0.1 : 0),
      kind: 'f',
      level: true,
      a: { x, y: mid(f.top, f.bottom) },
      t: { x: 0.5, y: 0.5 },
      when: '네모난 틀이 보여요',
      title: inside ? '틀 안의 주제' : '틀을 액자로',
      text: '틀의 네 변을 화면과 나란하게, 가운데에',
      tip: p && Math.abs(p.x - x) > 0.07 ? '주제가 틀 가운데에 오게 옆으로 한 걸음 옮겨보세요' : null,
      paths: [[[f.left, f.top], [f.right, f.top], [f.right, f.bottom], [f.left, f.bottom], [f.left, f.top]]],
    };
  },
  sym(s) {
    const m = s.mirror;
    if (!m) return null;
    return {
      sure: clamp((m.sure - 0.4) * 2.2, 0, 1),
      kind: 's',
      level: true,
      a: { x: m.x, y: 0.5 },
      t: { x: 0.5, y: 0.5 },
      when: '왼쪽과 오른쪽이 닮았어요',
      title: '좌우 대칭',
      text: '닮은 두 쪽의 가운데 선을 화면 한가운데에',
      paths: [[[m.x, 0.06], [m.x, 0.94]]],
    };
  },
};

// 화면 하나를 읽어 구도마다 근거를 쌓는다. 잠깐 스친 것은 권하지 않게 여러 번 본 것을 믿는다
export function see(f, things) {
  if (things) seen = { at: S.now, list: things.filter((d) => THINGS[d.key] && d.score >= 0.4).sort((a, b) => b.w * b.h - a.w * a.h).map((d) => ({ x: d.x + d.w / 2, y: d.y + d.h / 2, w: d.w, h: d.h })) };
  const s = scan(f),
    ease = (k, keys) => {
      // 카메라가 천천히 움직일 때 표시가 떨리지 않게
      const o = held[k];
      if (s[k] && o && S.view === 'live' && Math.abs((s[k].x ?? s[k].left) - (o.x ?? o.left)) < 0.1) for (const q of keys) s[k][q] = o[q] + (s[k][q] - o[q]) * 0.5;
      held[k] = s[k];
    };
  ease('point', ['x', 'y']);
  ease('mirror', ['x']);
  ease('frame', ['left', 'right', 'top', 'bottom']);
  const p = subject();
  mainLine(s, p);
  const fast = S.view !== 'live' || S.now - (S.tapAt ?? -1e9) < 700,
    k = fast ? 1 : S.scene === 'now' ? 0.3 : 0.6;
  for (const m of Object.keys(plans)) {
    const plan = plans[m](s, p),
      o = found[m],
      score = (o?.score || 0) * (1 - k) + (plan?.sure || 0) * k;
    if (score < 0.12 || (!plan && !o)) delete found[m];
    else found[m] = { score, plan: plan || o.plan, now: !!plan };
  }
  return s;
}
// 화면을 눌러 달라고 하지 않고 바로 안내할 수 있는 구도가 있는지
export const ready = (least) => ranked().some((m) => found[m].score >= least && !found[m].plan.ask && (m !== 'thirds' || S.star));
const ranked = () => Object.keys(found).filter((m) => found[m].score >= SHOW).sort((a, b) => (a === 'thirds') - (b === 'thirds') || found[b].score - found[a].score); // 흔한 삼분할은 다른 것이 없을 때만

// 다른 구도로 바꿔 보라는 제안 (예시 카드와 왼쪽 위 한 줄). 삼분할은 흔하므로 직접 누른 주제가 있을 때만
export function made(key) {
  if (S.view !== 'live') return [];
  const now = S.scene === 'now' && key.slice(4);
  return ranked()
    .filter((m) => m !== now && found[m].plan.when && (m !== 'thirds' || subject()?.mine))
    .slice(0, 3)
    .map((m) => {
      const b = found[m].plan;
      return { key: 'now-' + m, scene: 'now', mode: m, title: b.title, when: b.when, seen: true, draw: mini(b) };
    });
}
// 옮긴 뒤의 모습을 42 x 56 크기의 작은 그림으로
function mini(b) {
  const W = 42,
    H = 56,
    r = (v) => Math.round(v * 10) / 10,
    dx = b.a ? b.t.x - b.a.x : 0,
    dy = b.a ? b.t.y - b.a.y : 0,
    p = subject(),
    poly = (pts, sx = dx, sy = dy) => pts.flatMap(([x, y], i) => [i ? 1 : 0, r((x + sx) * W), r((y + sy) * H)]),
    out = [{ d: poly([[1 / 3, 0], [1 / 3, 1]], 0, 0).concat(poly([[2 / 3, 0], [2 / 3, 1]], 0, 0), poly([[0, 1 / 3], [1, 1 / 3]], 0, 0), poly([[0, 2 / 3], [1, 2 / 3]], 0, 0)), c: '#ffffff', a: 0.3, w: 0.7 }];
  if (b.zone) {
    const [x1, y1, x2, y2] = b.zone.map((v, i) => clamp(v + (i % 2 ? dy : dx), 0.05, 0.95));
    if (x2 > x1 && y2 > y1) out.push({ d: poly([[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]], 0, 0), c: '#ffffff', a: 0.8, w: 1, dash: [3, 3] });
  }
  for (const l of b.paths) out.push({ d: poly(l), c: '#ffd60a', a: 1, w: 2 });
  if (p) out.push({ d: [2, r((p.x + dx) * W), r((p.y + dy) * H), 4, 0, 6.28, 1], c: '#000000', a: 0.5, w: 1, f: '#ffffff' });
  return out;
}

// '즉석 구도' 장면에서 사람과 물건도 주제로 삼는다
export function choose(got, now) {
  if (S.marks.length || S.taps.length) return;
  const m = got.body && measure(got.body, S.ar),
    set = (p) => (S.star = { ...p, at: S.star?.name === p.name ? S.star.at : now, k: null, off: 0 });
  if (m) return set(personBox(m));
  if (S.star || !got.things) return;
  const o = got.things.filter((d) => THINGS[d.key] && d.score >= 0.5).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  if (o) set({ x: o.x + o.w / 2, y: o.y + o.h / 2, w: o.w, h: o.h, name: THINGS[o.key] });
}
function pickAuto(list, now) {
  if (S.mode !== 'auto') return S.mode;
  if (S.lock) return (S.autoMode = S.lock.use);
  const p = (S.st.ok && list.includes(S.autoMode) && S.autoMode) || list[0] || 'thirds'; // 맞춰 놓은 구도는 그대로 둔다
  if (p === S.autoMode) since = now;
  else if (!S.autoMode || !list.includes(S.autoMode) || S.view !== 'live' || now - since > KEEP_MS) {
    S.autoMode = p;
    S.st = {};
    since = now;
  }
  return S.autoMode;
}
export function advise(f, got, now) {
  see(f, got.things);
  // 누른 주제가 있고 뒤에 선이 있으면 그 둘로 만든 구도가 먼저다
  const asks = (m) => !!found[m].plan.ask,
    list = ranked().sort((a, b) => (S.marks.length ? (b === 'mine') - (a === 'mine') : S.aiming ? asks(a) - asks(b) : 0)),
    use = pickAuto(list, now),
    b = found[use]?.plan,
    o = { ...blank(), use },
    st = S.st,
    s = wide(st);
  if (!b) return { ...o, raw: true, text: LACK[use][0], tip: LACK[use][1] };
  o.about = { title: b.title, text: b.text };
  o.paths = b.paths;
  o.tip = b.tip || TIP[use];
  const star = !S.marks.length && S.star;
  if (star) {
    o.boxes = [{ left: star.x - star.w / 2, right: star.x + star.w / 2, top: star.y - star.h / 2, bottom: star.y + star.h / 2, name: star.name ? '주제 · ' + star.name : '주제' }];
    o.star = true;
  }
  if (b.ask) return { ...o, raw: true, text: b.ask };
  if (before()) return done(o);
  if (b.level && f.roll != null) {
    o.lines.push({ roll: f.roll });
    if (tilted(st, f.roll, 2 * s)) {
      turn(o, f.roll);
      return o;
    }
  }
  // 옮길 자리는 한 번 정하면 그대로 둔다. 선의 종류나 구도가 바뀌면 새로 정한다
  if (!(S.lock && st.goal) && st.goal?.kind !== use + b.kind) st.goal = { kind: use + b.kind, t: b.t };
  const t = st.goal.t;
  o.pairs.push({ a: { x: b.a.x, y: b.a.y }, t });
  const flat = use === 'sym'; // 대칭은 좌우만 맞춘다
  return move(o, t.x - b.a.x, flat ? 0 : t.y - b.a.y, (flat || use === 'frame' ? 0.035 : 0.055) * s, 0.065 * s) ? o : done(o);
}
// 기본 도움말. coach.js의 MORE 첫 줄과 같다
export const TIP = {
  mine: '배경의 긴 선이 화면을 나누면 주제의 자리가 또렷해져요',
  space: '비운 곳이 넓을수록 주제가 또렷하고 고요해 보여요',
  lead: '선이 화면 모서리에서 시작하면 시선이 안으로 들어와요',
  thirds: '선이 만나는 점에 놓으면 시선이 모여요',
  tri: '셋의 높이가 서로 다르면 세모가 살아나요',
  frame: '틀의 양쪽 두께가 같아 보이면 반듯해져요',
  sym: '정가운데에 서면 양쪽이 꼭 맞아요',
};

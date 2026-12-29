// 차분한 안내: 같은 곳을 5초 들고 있으면 그동안 본 것으로 구도를 하나 정하고, 위치 → 줌·각도 → 맞추기 순서로 한 가지씩 알려 준다
// 정한 구도와 자리는 폰을 다른 곳으로 돌리거나 찍을 것이 사라질 때까지 바꾸지 않는다
// S.lock 정한 구도 · S.stage 지금 단계(walk 위치, lens 줌과 각도, fit 맞추기). 장면별 안내는 S.stage를 보고 그 단계의 것만 말한다
import { S, withPeople } from '../state.js';
import { exampleFor } from './examples.js';
import { forgetTally } from './auto.js';
import { forgetTaste } from './taste.js';
import { forgetFound } from '../detect/find.js';
import { coach } from './coach.js';
export const HOLD_MS = 5000, // 이만큼 들고 있으면 구도를 정한다
  SHORT_MS = 800; // 구도를 직접 골랐거나 화면을 눌렀을 때는 짧게
const STILL = 14, // 들고 있는 동안 이 각도(도) 안에서 흔들리는 것은 괜찮다
  SHAKE = 0.1, // 걷는 중으로 보는 흔들림 (중력의 배수)
  BUMPY = 0.5, // 흔들리는 동안에는 시간을 이만큼만 센다. 차 안에서도 언젠가는 정한다
  AWAY = { walk: 60, lens: 50, fit: 45 }, // 정한 뒤 이보다 많이 돌리면 다른 곳을 찍는 것으로 본다
  AWAY_MS = 1500,
  LOST_MS = 15000, // 찍을 것이 이만큼 안 보이면 다시 살펴본다
  BLINK_MS = 5000, // 이보다 짧게 놓친 것은 무시한다
  BACK_MS = 4000, // 크기나 각도가 이만큼 크게 어긋나 있어야 앞 단계로 돌아간다
  TOLD_MS = 2000, // 정한 구도를 알리는 시간
  VOTE_MS = 1200, // 문구를 바꿀지 정할 때 최근 이만큼을 무겁게 본다
  STAY_MS = 2500, // 한번 나온 문구는 적어도 이만큼 둔다
  OK_MS = 4000, // 찍으라는 문구는 더 오래 둔다
  COUNT_MS = 2000, // 각도와 배율 숫자는 이만큼 지나야 새로 쓴다
  WALK_MS = 6000, // 걸어도 크기가 안 바뀌면 줌으로 넘어간다
  SKIP_MS = 12000,
  LENS_MS = 9000;
const NEXT = { walk: 'lens', lens: 'fit' },
  KEEP = ['side', 'mid', 'hy', 'sy', 'spot', 'plan', 'goal', 'lean', 'edge']; // 한 번 정하면 바꾸지 않는 자리
let need = HOLD_MS,
  since = null, // 마지막으로 폰을 읽은 시각
  past = 0, // 같은 곳을 살펴본 시간
  anchor = null,
  zoom = 0,
  shake = 0,
  sceneAt = 0,
  ref = null, // 구도를 정했을 때의 폰 방향
  awayAt = 0,
  aim = null;
// 폰 방향(쿼터니언) 두 개 사이의 각도
const between = (a, b) => (a && b ? (Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * b[i], 0)))) * 360) / Math.PI : 0);

// 처음부터 다시 살펴본다. ms는 들고 있어야 하는 시간
export function again(ms = HOLD_MS) {
  need = ms;
  since = null;
  past = 0;
  S.lock = S.stage = null;
  S.skip = {};
  awayAt = 0;
  forgetTally();
  forgetTaste();
  forgetFound();
}
export const newScene = (now) => {
  sceneAt = now;
  forgetTally();
};
const point = () => (ref = { aim, down: S.down });
// 폰의 움직임을 읽는다. 정한 뒤에 다른 곳으로 돌렸으면 true
export function sense(q, now) {
  aim = q.aim || null;
  shake += ((q.shake || 0) - shake) * 0.3;
  if (!S.lock) {
    const gone = since === null ? 0 : now - since,
      turned = since === null || gone < 0 || between(anchor, aim) > STILL || q.zooming || (zoom && Math.abs(q.zoom / zoom - 1) > 0.02);
    if (now < sceneAt) sceneAt = 0;
    if (turned) {
      anchor = aim;
      past = 0;
      forgetTally();
      forgetTaste();
      forgetFound();
    } else past += Math.min(gone, 500) * (shake > SHAKE ? BUMPY : 1); // 앱이 멈췄던 시간은 세지 않는다
    since = now;
    zoom = q.zoom;
    return false;
  }
  zoom = q.zoom;
  // 각도를 바꾸라고 한 단계에서는 위아래로 기울인 만큼을 뺀다
  const tilt = ref.down === null || S.down === null ? 0 : Math.abs(S.down - ref.down),
    off = between(ref.aim, aim) - (S.stage === 'lens' ? tilt : 0);
  if (off <= AWAY[S.stage]) awayAt = 0;
  else awayAt ||= now;
  return awayAt > 0 && now - awayAt > AWAY_MS;
}
// 인식 하나가 끝내 답하지 않아도 살펴보기에 갇히지 않게 한다
export const late = (more = 2000) => past >= need + more;
// 살펴보는 중에 보일 것. 다 살펴봤으면 구도를 정하고 null
export function waiting(a, now) {
  const ready = S.settled && a && past >= need && now - sceneAt >= Math.min(need, 1000);
  if (ready && (!a.raw || past >= need + 2000 || S.marks.length)) {
    decide(a, now);
    return null;
  }
  const quick = need < HOLD_MS;
  return {
    text: past < 400 && !quick ? '찍을 곳을 향해 5초만 들고 계세요' : '그대로 들고 계세요. 살펴보는 중이에요',
    tip: quick ? '고른 것에 맞춰 자리를 정하고 있어요' : '가장 어울리는 구도를 정해 순서대로 알려드려요',
    ok: false,
    act: null,
    zoom: null,
    wait: { part: Math.min(1, past / need), left: Math.max(1, Math.ceil((need - past) / 1000)) },
  };
}
function decide(a, now) {
  const e = exampleFor(S, a),
    own = e.key.startsWith(S.scene + '-');
  S.lock = {
    use: own ? e.key.slice(S.scene.length + 1) : S.mode === 'auto' ? S.hold : S.mode,
    base: S.mode === 'auto' && !S.hold && ['land', 'city', 'room', 'free'].includes(S.scene), // 그 장면의 기본 안내를 골랐는지. 정한 뒤에도 같은 것을 기준으로 삼는다
    title: e.title,
    text: e.text,
    n: Math.max(1, a.boxes?.length || 0),
    st: {},
    seen: !a.raw,
    lostAt: 0,
    offAt: 0,
    clean: 0,
    walk: null,
    lens: null,
    votes: {}, // 문구마다 최근에 얼마나 자주 나왔는지
    votedAt: now,
    said: {}, // 문구마다 몇 번 나왔는지
  };
  S.stage = 'walk';
  S.skip = {};
  keep();
  S.st = { ...S.lock.st };
  point();
  // 아직 찍을 것을 못 찾았으면 정했다고 하지 않고 부탁부터 한다
  S.lock.shown = a.raw ? { id: a.text, text: a.text, tip: a.tip, ok: false, act: null, zoom: null, stage: 'ask', at: now } : told(now);
}
const told = (now) => ({ id: 'told', text: `'${S.lock.title}' 구도로 정했어요`, tip: S.lock.text, ok: false, act: null, zoom: null, stage: '', at: now });
// 정한 자리를 기억하고, 다른 곳에서 지웠으면 되돌린다
export function keep() {
  if (!S.lock) return;
  for (const k of KEEP)
    if (S.lock.st[k] === undefined) {
      if (S.st[k] !== undefined) S.lock.st[k] = S.st[k];
    } else S.st[k] = S.lock.st[k];
}
function enter(stage) {
  S.stage = stage;
  S.lock.clean = S.lock.offAt = 0;
  S.lock.walk = S.lock.lens = null;
  point();
}
const NEAR = new Set(['near', 'ankle']); // 자리를 옮겨야 하는 조언
// 이번 단계에서 고칠 것 하나. 없으면 null
function issue(a, x, now) {
  const L = S.lock;
  if (!a.ok) {
    if (S.stage === 'walk') {
      const r = a.act?.ratio || 1;
      if (!L.walk || Math.abs(r / L.walk.r - 1) > 0.08) L.walk = { r, at: now };
      const stuck = now - L.walk.at;
      // 조금만 다르거나 움직이기 어려우면 줌으로 맞춘다
      if (a.zoom && ((a.act?.ratio && r > 0.8 && r < 1.25) || stuck > WALK_MS)) return null;
      if (stuck > SKIP_MS) {
        S.skip.walk = true;
        return null;
      }
      return { name: '1 위치', text: a.text, act: a.act };
    }
    if (S.stage === 'lens') {
      L.lens ||= { zoom: S.zoom, at: now };
      if (Math.abs(S.zoom / L.lens.zoom - 1) > 0.05) L.lens = { zoom: S.zoom, at: now };
      if (now - L.lens.at > LENS_MS && (a.sized || S.mode === 'auto')) {
        S.skip[a.sized ? 'walk' : 'lens'] = true;
        return null;
      }
      // 권한 배율은 줌을 바꾸기 전까지 그대로 둔다
      if (a.sized) L.lens.say ||= { text: a.text, zoom: a.zoom };
      return { name: a.zoom ? '2 줌' : '2 각도', text: a.text, zoom: a.zoom, ...(a.sized && L.lens.say) };
    }
    return { name: '3 맞추기', text: a.text, act: a.act, zoom: a.zoom };
  }
  if (S.stage === 'fit') return null;
  // 폰이 잰 각도와 거리에 맞는 조언도 그 단계에서 한 번만 말한다
  const c = coach({ ...x, use: L.use });
  if (!c || NEAR.has(c.key) !== (S.stage === 'walk') || S.skip[c.key]) return null;
  L[c.key] ||= now;
  if (now - L[c.key] > LENS_MS) {
    S.skip[c.key] = true;
    return null;
  }
  return { name: S.stage === 'walk' ? '1 위치' : c.zoom ? '2 줌' : '2 각도', text: c.tip, zoom: c.zoom };
}
// 정한 뒤의 안내. a는 장면별 안내가 이번 단계에서 찾은 것. 다시 살펴봐야 하면 null
export function follow(a, x, now) {
  const L = S.lock;
  keep();
  if (!a) return L.shown;
  const other = S.scene === 'cafe' && S.mode === 'auto' && !a.raw && a.kind && a.kind !== L.use; // 물건 하나를 잠깐 놓쳤다
  if (other || (a.raw && L.seen)) {
    L.lostAt ||= now;
    if (now - L.lostAt > LOST_MS) return null;
    // 풍경의 선은 폰이 그대로여도 자주 놓친다. 찾을 때까지 하던 안내를 그대로 둔다
    return other || !withPeople(S.scene) || now - L.lostAt < BLINK_MS ? held(now) : show({ id: a.text, text: a.text, tip: a.tip, stage: S.stage }, now);
  }
  L.lostAt = 0;
  if (a.raw) return show({ id: a.text, text: a.text, tip: a.tip, stage: 'ask' }, now); // 화면을 눌러 달라는 부탁
  if (!L.seen) {
    L.seen = true;
    return (L.shown = told(now)); // 부탁한 것이 보이면 그때 구도를 알린다
  }
  if (S.stage === 'fit') {
    // 크기나 각도가 많이 어긋난 채 이어지면 앞 단계로 돌아간다
    const back = a.lens ? 'lens' : !S.skip.walk && a.r && (a.r > 1.3 || a.r < 0.7) ? 'walk' : '';
    if (!back) L.offAt = 0;
    else {
      L.offAt ||= now;
      if (now - L.offAt > BACK_MS) enter(back);
      if (a.lens || S.stage !== 'fit') return held(now);
    }
  }
  const i = issue(a, x, now);
  if (i) {
    L.clean = 0;
    return show({ ...i, id: S.stage + i.text.replace(/\d+/g, '#'), text: `${i.name} · ${i.text}`, stage: S.stage }, now);
  }
  if (S.stage !== 'fit') {
    if (++L.clean >= 3) enter(NEXT[S.stage]);
    return held(now);
  }
  return show({ id: 'ok', text: a.text, ok: true, stage: 'fit' }, now);
}
// 그대로 두기. 잠깐 놓쳤을 때는 화살표도 남긴다
const held = (now) => (now - (S.lock.lostAt || now) < 1000 ? S.lock.shown : { ...S.lock.shown, act: null });
// 지금 문구를 새 문구로 바꿀 때 [적어도 둘 시간, 새 문구가 몇 배 더 자주 나와야 하는지]
const patience = (old, next) =>
  old.id === 'told' ? [TOLD_MS, 0] : old.stage !== next.stage && old.id !== 'ok' ? [0, 0] : next.ok ? [800, 1] : [old.ok ? OK_MS : STAY_MS, (old.ok ? 3 : 1.6) * (1 + (S.lock.said[next.id] || 0))]; // 이미 한 말로 되돌아가려면 더 확실해야 한다
// 문구는 새 내용이 최근에 훨씬 자주 나왔을 때만 바꾼다. 같은 내용이면 화살표만 부드럽게 움직이고 숫자는 가끔 새로 쓴다
function show(n, now) {
  const L = S.lock,
    old = L.shown,
    mine = S.mode === 'auto' ? '정한 구도' : '고른 구도',
    next = { ok: false, act: null, zoom: null, at: now, tip: n.stage === 'fit' ? `'${L.title}' 구도: ${L.text}` : `${mine}: ${L.title}`, ...n };
  const gone = Math.min(500, Math.max(0, now - L.votedAt));
  L.votedAt = now;
  for (const k in L.votes) L.votes[k] *= Math.exp(-gone / VOTE_MS);
  L.votes[next.id] = (L.votes[next.id] || 0) + gone / VOTE_MS;
  if (old.id === next.id) {
    const fresh = now - (old.wroteAt ?? old.at) > COUNT_MS;
    return (L.shown = { ...next, at: old.at, act: glide(old.act, next.act), text: fresh ? next.text : old.text, wroteAt: fresh ? now : (old.wroteAt ?? old.at) });
  }
  const [stay, times] = patience(old, next);
  if (now - old.at < stay || L.votes[next.id] <= (L.votes[old.id] || 0) * times) return old;
  L.said[next.id] = (L.said[next.id] || 0) + 1;
  return (L.shown = next);
}
const glide = (a, b) => (a && b && a.type === 'move' && b.type === 'move' ? { ...b, dx: a.dx + (b.dx - a.dx) * 0.3, dy: a.dy + (b.dy - a.dy) * 0.3 } : b);

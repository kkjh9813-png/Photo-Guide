// 앱(Swift)과 이야기하는 곳. 주고받는 값은 모두 JSON 글자이고 화소만 따로 받는다
import { S, resetGuide, onReset, withPeople } from './state.js';
import { TEXT_HOLD_MS } from './config.js';
import { SCENES, TITLES } from './guide/index.js';
import { read } from './detect/lines.js';
import { readThings } from './detect/things.js';
import { toLandmarks, fromFace } from './detect/body.js';
import { note, forget, nextProbe, choose, guess, swapped, improvise } from './detect/scene.js';
import { offer, tell, settle } from './detect/star.js';
import { watch, tags, eats, forgetKinds, zoomKinds } from './detect/kinds.js';
import { find } from './detect/find.js';
import { look, forgetMotion, horizonNow } from './detect/look.js';
import { overlay, plainGrid, arrow, waitRing } from './draw.js';
import { measureLight, sharpness, liveNote, photoNotes } from './guide/light.js';
import { forgetAuto, announce, plain } from './guide/auto.js';
import { exampleFor } from './guide/examples.js';
import { coach, rotate } from './guide/coach.js';
import { explain, remember } from './guide/ideas.js';
import { meet, count, here, person, poses, scenery } from './guide/pose.js';
import * as posing from './guide/posing.js';
import { see, ready, carry, forget as forgetMade } from './guide/compose.js';
import { learn } from './guide/taste.js';
import * as steady from './guide/steady.js';
import { PROPS, shade } from './guide/snap.js';
let shown = null, // 지금 보이는 안내
  cand = '',
  candAt = 0,
  fixed = null, // 사진 보기에서 정해진 장면
  fresh = false,
  asked = {}, // 직전에 살펴보라고 한 것
  turn = 0,
  light = null, // 지금 보이는 빛 안내
  hint = null,
  hintCount = 0,
  advice = null, // 지금 보이는 사진가 조언
  nextAdvice = null,
  adviceCount = 0,
  calm = false, // 5초 살펴보고 순서대로 안내하는 중. 앱의 카메라 화면에서 쓴다
  kept = null, // 다시 살펴보는 동안 왼쪽 위에 그대로 둘 예시
  faces = [];
onReset(() => {
  advice = nextAdvice = null;
  adviceCount = 0;
  faces = [];
  shown = null;
  cand = '';
});
const asPhoto = (t) => (/세요$/.test(t) ? t.replace(/세요$/, '면 더 좋아요') : t + ' 옮기면 더 좋아요');
const modes = () =>
  Object.entries(SCENES[S.scene].modes).map(([key, m]) => ({
    key,
    on: key === S.mode,
    name:
      key === 'auto' && S.mode === 'auto' && S.autoMode && (!calm || S.lock)
        ? `자동(${SCENES[S.scene].modes[S.autoMode].name})`
        : m.name,
  }));
// 안내를 화면에 보일 문구와 그림으로. 문구는 잠깐 이어진 것만 바꿔서 깜빡이지 않게 한다
function present(a, now) {
  S.st.ok = a.ok;
  S.last = a;
  if (S.view === 'still')
    return {
      text: a.ok ? '구도가 잘 맞아요' : a.raw ? a.text : asPhoto(a.text),
      tip: a.tip,
      ok: a.ok,
      act: a.act,
      zoom: null,
    };
  if (a.text !== cand) {
    cand = a.text;
    candAt = now;
  }
  if (!shown || a.text === shown.text || now - candAt > TEXT_HOLD_MS) shown = a;
  // 같은 종류면 남은 거리는 매번 새로 그린다
  const same = (a.act?.type || '') === (shown.act?.type || '');
  return { text: shown.text, tip: a.text === shown.text ? a.tip : shown.tip, ok: shown.ok && a.ok, act: same ? a.act : null, zoom: shown.zoom };
}
// 빛 안내는 두 번 이어서 같게 나왔을 때만 바꾼다
function watchLight(note) {
  if ((note?.key || '') !== (hint?.key || '')) hintCount = 0;
  hint = note;
  if (++hintCount >= 2) light = note;
}
// 사진가 조언도 세 번 이어서 같게 나왔을 때만 바꾼다. 각도 숫자는 매번 새로 쓴다
function watchCoach(c) {
  if ((c?.key || '') !== (nextAdvice?.key || '')) adviceCount = 0;
  nextAdvice = c;
  if (++adviceCount >= 3 || (c && c.key === advice?.key)) advice = c;
}
// 고칠 점이 있으면 그것을, 없으면 구도에 맞는 조언을 돌아가며
function withCoach(a, got, q) {
  if (a.raw) return a;
  const key = exampleFor(S, a).key,
    basic = rotate(key, a.tip, q.now);
  if (S.view === 'live')
    watchCoach(
      coach({
        scene: S.scene,
        use: a.use || a.kind || S.mode,
        items: [...S.items].sort((p, r) => r.w * r.h - p.w * p.h), // 가장 크게 보이는 것이 주인공
        body: got.body,
        faces,
        zoom: S.zoom,
        down: q.down ?? null,
      }),
    );
  // 사진은 찍을 때의 각도를 모르므로 조언만 바꾸고, 볼 때마다 같은 조언이 나오게 첫 줄을 쓴다
  if (S.view === 'still') return a;
  return advice ? { ...a, tip: advice.tip, zoom: a.zoom || advice.zoom || null } : { ...a, tip: basic };
}
// 사람이 보이면 포즈도 권한다
const withPoses = (e) => ({ ...e, poses: S.guide ? poses(e.key, S.now) : [], around: S.guide ? scenery(S.now) : '' });
// 갈 수 없는 배율은 권하지 않는다
const reach = (z) => z && (Math.min(z, S.high) > S.zoom + 0.05 || z < S.zoom) && Math.min(z, S.high);
// 포즈를 골라 두었으면 구도 상자와 화살표 자리에 그 포즈를 그리고, 둘째 줄로 자세를 알려 준다
function answer(p, d) {
  if (calm && S.lock) {
    const e = exampleFor(S, d);
    kept = { ...e, title: S.lock.title, text: S.lock.text };
  }
  const live = S.guide && S.view === 'live',
    who = live ? person(S.now) : null,
    pose = live && S.settled ? posing.posingDraw(who?.l, S.now) : null,
    tip = pose && posing.posingTip(who?.l, S.now);
  return JSON.stringify({
    draw: pose
      ? [...overlay(null), ...pose]
      : S.guide
        ? [...overlay(d), ...(p?.wait ? waitRing(p.wait) : []), ...(S.zooming ? [] : arrow(p?.act)), ...(live && S.settled ? posing.seatHint(who, S.now) : [])]
        : S.grid
          ? plainGrid()
          : [],
    text: S.guide ? p?.text || '' : '',
    tip: tip || (S.guide ? p?.tip || '' : ''),
    ok: !!(S.guide && p?.ok),
    zoom: (S.guide && !S.zooming && reach(p?.zoom)) || 0,
    modes: modes(),
    scene: S.scene,
    picked: S.picked || '',
    title: !S.guide || (calm && !S.lock) ? '' : S.lock?.title || exampleFor(S, d).title,
    settled: calm ? !!kept : S.settled,
    marked: S.marks.length + S.taps.length > 0 || !!pose,
    light: (S.guide && S.view === 'live' && (!calm || p?.ok) && light?.text) || '',
    example: withPoses(explain((calm && kept) || exampleFor(S, d))),
  });
}

// 직접 고른 장면과 구도로 되돌린다
function restore() {
  S.scene = S.picked;
  S.mode = S.pickedMode;
  S.settled = true;
}

// 다른 곳을 비추면 장면부터 다시 살펴본다. 고른 포즈는 남긴다
function anew() {
  const keep = posing.carryPose();
  forget();
  forgetAuto();
  forgetMade();
  forgetKinds();
  resetGuide(true);
  if (S.picked) restore();
  keep();
  steady.again(S.mode === 'auto' ? steady.HOLD_MS : steady.SHORT_MS);
}
// 직접 고르거나 화면을 눌렀을 때는 짧게 보고 정한다
const soon = (quick = true) => steady.again(quick ? steady.SHORT_MS : steady.HOLD_MS);
// 카메라 화면의 안내 한 번: 정하기 전에는 살펴보고, 정한 뒤에는 순서대로 알려 준다
function calmly(a, got, now) {
  if (!S.lock) {
    const before = S.scene;
    choose(now, steady.late());
    if (S.scene !== before) {
      steady.newScene(now);
      a = null; // 다음 번에 새 장면으로 본다
    }
    const lines = S.scene === 'city' && plain() && !(S.clues.top > 0.5) && ready(0.65); // 솟은 것이 없고 선이 뚜렷한 건물
    if ((a?.raw || lines || (S.scene === 'room' && plain())) && S.settled && !S.picked && S.mode === 'auto' && !S.marks.length && !withPeople(S.scene) && S.scene !== 'now' && steady.late(-500)) {
      // 눌러 달라고 하는 대신 화면에서 찾은 선과 빈 곳으로 만들고, 그것도 없으면 건물 윤곽이나 수평선에 맞춘다
      const to = ready(a?.raw ? 0.4 : 0.55) ? 'now' : !a?.raw || !['view', 'mix', 'free'].includes(S.scene) ? '' : S.clues.top > 0.5 ? 'city' : horizonNow() ? 'land' : '';
      if (to) {
        improvise(to);
        return answer(steady.waiting(null, now), null);
      }
    }
    const wait = steady.waiting(a, now);
    S.st.ok = false;
    if (wait) return answer(wait, null);
  } else if (swapped(now)) {
    anew();
    return answer(steady.waiting(null, now), null);
  }
  const x = { scene: S.scene, items: [...S.items].sort((p, r) => r.w * r.h - p.w * p.h), body: got.body, faces, zoom: S.zoom, down: S.down },
    p = steady.follow(a, x, now);
  if (!p) {
    anew();
    return answer(steady.waiting(null, now), null);
  }
  S.st.ok = p.ok;
  if (a) S.last = a;
  const d = a || S.last;
  return answer(p, d && { ...d, ok: p.ok, act: p.act });
}

globalThis.brain = {
  // 화면이 바뀔 때: view는 live 또는 still, scene은 사진에 적어 둔 장면(없으면 빈 글자)
  begin(view, scene) {
    S.view = view;
    S.sight = {};
    S.tapAt = null;
    forgetMade();
    forgetKinds();
    S.mode = 'auto';
    fixed = SCENES[scene] ? scene : null;
    fresh = true;
    calm = false;
    kept = null;
    soon(false);
    light = hint = null;
    hintCount = 0;
    forget();
    forgetAuto();
    resetGuide(true);
    if (view === 'live' && S.picked) restore();
  },
  // 메뉴에 보일 장면과 구도
  menu: () =>
    JSON.stringify(
      Object.entries(TITLES).map(([key, name]) => ({
        key,
        name,
        modes: Object.entries(SCENES[key].modes).map(([k, m]) => ({ key: k, name: m.name })),
      })),
    ),
  // 메뉴에서 고르기. scene이 빈 글자면 다시 자동 인식
  pick(scene, mode) {
    S.picked = SCENES[scene] ? scene : null;
    S.pickedMode = S.picked && SCENES[scene].modes[mode] ? mode : 'auto';
    S.mode = 'auto';
    const keep = S.picked === 'now' && carry(); // 즉석 구도는 보고 있던 주제를 그대로 쓴다
    forget();
    forgetAuto();
    resetGuide(true);
    if (S.picked) restore();
    if (keep) keep();
    soon(S.mode !== 'auto');
  },
  // 이번에 무엇을 살펴볼지
  plan() {
    if (S.view === 'still') {
      asked = { scan: false, pose: true, things: true, city: true, land: true, light: false, face: false, place: true, subject: true, kinds: true };
      return JSON.stringify(asked);
    }
    const bright = ++turn % 3 === 0; // 빛은 세 번에 한 번만 본다
    const more = nextProbe(),
      now = S.scene === 'now',
      someone = here(S.now) && S.scene !== 'selfie'; // 사람이 보이면 앉을 자리와 테이블도 자주 찾는다
    asked = {
      pose: withPeople(S.scene) || more === 'pose' || (now && turn % 4 === 1) || (!!S.picked && turn % 6 === 5), // 직접 고른 장면에서도 포즈를 권하려고 가끔 사람을 찾는다
      things: S.scene === 'cafe' || more === 'things' || turn % 12 === 7 || (S.mode === 'flow' && bright) || ((now || someone) && turn % 4 === 2),
      city: ['now', 'city', 'room', 'view'].includes(S.scene) || more === 'out',
      land: ['cafe', 'land', 'free', 'mix', 'wild', 'urban'].includes(S.scene) || more === 'out',
      light: bright,
      face: S.scene === 'selfie' || (bright && withPeople(S.scene)), // 셀카는 함께 찍는 사람 수도 센다
      place: more === 'out' || turn % 12 === 4, // 실내인지 바깥인지
      subject: turn % 6 === 1 && !S.marks.length && !withPeople(S.scene) && S.scene !== 'cafe', // 눈에 띄는 것
    };
    // 무엇이 보이는지: 살펴보는 동안에는 자주, 구도를 정한 뒤에는 상자를 다시 맞출 만큼만
    asked.kinds = S.scene !== 'selfie' && (S.lock ? turn % 8 === 6 : withPeople(S.scene) || S.scene === 'cafe' ? turn % 4 === 3 : turn % 2 === 1);
    // 다른 장면에서도 가끔 선과 빈 곳을 보고 새 구도를 만들어 제안한다
    asked.scan = !now && (S.aiming ? turn % 3 === 1 : turn % 6 === 3);
    // 사람 장면이 아니어도 사람이 보이면 몇 명인지 가끔 센다
    asked.count = !withPeople(S.scene) && !asked.pose && turn % 12 === 10 && here(S.now);
    asked.face = asked.face || asked.count;
    asked.spot = posing.follows();
    return JSON.stringify({ ...asked, city: asked.city || asked.scan || asked.spot });
  },
  // 살펴본 결과로 안내 만들기. city, land는 RGBA 화소
  step(text, city, land) {
    const q = JSON.parse(text),
      now = q.now;
    Object.assign(S, { ar: q.ar, W: q.W, H: q.H, zoom: q.zoom, low: q.low ?? 1, high: q.high ?? 10, zooming: q.zooming, guide: q.guide });
    S.front = !!q.front;
    S.grid = q.grid ?? true;
    S.down = q.down ?? null;
    S.roll = q.roll ?? null;
    S.now = now;
    calm = !!q.steady && S.view === 'live';
    if (!S.guide) {
      soon(S.mode !== 'auto');
      return answer(null, null);
    }
    if (calm && steady.sense(q, now)) anew();
    S.aiming = calm && !S.lock;
    if (calm) steady.keep();
    const got = {};
    if (q.poseDone) note.pose((got.body = toLandmarks(q.pose || fromFace(q.faces), S.ar)));
    if (asked.count) count(q.faces || [], now);
    else if (q.faces) S.faces = faces = q.faces;
    if (q.poseDone && S.view === 'live') meet(got.body, withPeople(S.scene) ? faces : null, now);
    if (q.kinds) {
      watch(q.kinds, now);
      note.kinds();
      remember(tags());
    }
    if (q.things) note.things((got.things = [...readThings(q.things), ...eats()]));
    if (city) {
      const f = read(city, q.city[0], q.city[1], true);
      if (asked.city) got.city = f;
      if (asked.scan) {
        const s = see(f);
        if (S.aiming) {
          find(s, f, now);
          learn(s, f, horizonNow());
        }
      }
      if (asked.spot) posing.track(f);
    }
    if (got.things && S.view === 'live') posing.furniture(got.things, now);
    if (got.things)
      S.props = got.things.filter((d) => PROPS[d.key] && d.score >= 0.35).sort((a, b) => b.w * b.h - a.w * a.h);
    if (land && S.mode === 'sil') S.shade = S.body && shade(land, q.land[0], q.land[1], S.body);
    if (land && asked.light && S.view === 'live')
      watchLight(S.mode === 'sil' ? null : liveNote(measureLight(land, q.land[0], q.land[1], q.faces || []), q.iso || 0, q.shutter || 0));
    if (land && asked.light && S.view === 'live') posing.glow(land, q.land[0], q.land[1], person(now)?.m);
    if (land && asked.land) got.land = read(land, q.land[0], q.land[1], false);
    if (q.place) {
      note.place(q.place);
      remember(Object.keys(q.place).filter((k) => q.place[k] >= 0.35));
    }
    if (got.things) remember(got.things.filter((d) => d.score >= 0.4).map((d) => d.key));
    if (q.subject) offer(q.subject, now, got.city || got.land);
    if (q.kinds && !withPeople(S.scene) && S.scene !== 'cafe') settle();
    if (got.city && got.land) note.out(got.city, got.land);
    if (S.view === 'still') {
      if (fresh) {
        S.scene = fixed || guess();
        if (!SCENES[S.scene].modes[S.mode]) S.mode = 'auto'; // 다른 장면의 구도가 남아 있으면 자동으로
        S.settled = true;
        fresh = false;
      }
    }
    let a = look(got, now);
    if (S.view === 'still' && S.mode === 'sil' && land && !S.shade && S.body) {
      S.shade = shade(land, q.land[0], q.land[1], S.body);
      a = look(got, now);
    }
    if (calm) return calmly(a, got, now);
    if (a) a = announce(tell(withCoach(a, got, q), now), SCENES[S.scene].modes[S.hold]?.name, now);
    if (S.view === 'live') {
      const before = S.scene;
      choose(now);
      if (S.scene !== before) return answer(null, null); // 다음 번에 새 장면으로 안내한다
    }
    if (!a) return answer(shown, S.last);
    const p = present(a, now);
    return answer(S.settled ? p : null, a);
  },
  // 찍은 사진 확인. sharp는 큰 그림, small은 작은 그림의 RGBA 화소
  check(text, sharp, small) {
    const q = JSON.parse(text),
      faces = q.faces || [];
    return JSON.stringify(
      photoNotes(measureLight(small, q.small[0], q.small[1], faces), sharpness(sharp, q.sharp[0], q.sharp[1]), faces),
    );
  },
  // 카드에서 포즈를 골랐을 때. 이름은 'pose-walk'처럼 온다. 다시 고르면 끈다
  pose(key) {
    posing.hold(key.replace('pose-', ''));
  },
  tap(x, y) {
    if (S.guide && S.view === 'live' && posing.point(x, y)) return; // 포즈를 고른 뒤에 누르면 앉을 자리다
    if (!S.guide || S.scene === 'person' || (withPeople(S.scene) && S.body)) return;
    const i = S.marks.findIndex((k) => Math.hypot(k.x - x, k.y - y) < 0.07);
    const known = S.scene === 'cafe' && S.items.some((o) => x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h);
    if (i < 0 && known) return; // 이미 찾은 물건이면 초점만 맞춘다
    if (i >= 0) S.marks.splice(i, 1);
    else {
      if (S.scene !== 'cafe' && !(S.scene === 'now' && S.mode === 'tri')) S.marks = [];
      else if (S.marks.length > 2) S.marks.shift();
      S.taps = [{ x, y }];
    }
    S.tapAt = S.now;
    soon();
    S.autoMode = S.scene === 'now' ? null : S.autoMode;
    S.st = {};
    shown = null;
  },
  wipe() {
    posing.drop();
    S.marks = [];
    S.taps = [];
    S.st = {};
    shown = null;
    soon(S.mode !== 'auto');
  },
  mode(key) {
    if (!SCENES[S.scene].modes[key]) return;
    S.mode = key;
    if (S.picked && S.view === 'live') S.pickedMode = key; // 앨범에서 바꾼 것은 카메라에 남기지 않는다
    forgetAuto();
    resetGuide();
    soon(key !== 'auto');
  },
  // 줌이 k배 바뀌었을 때 표시한 곳도 같이 옮긴다
  zoomed(k) {
    zoomKinds(k);
    if (S.star) Object.assign(S.star, { x: 0.5 + (S.star.x - 0.5) * k, y: 0.5 + (S.star.y - 0.5) * k, w: S.star.w * k, h: S.star.h * k, k: null });
    for (const m of [...S.marks, ...S.taps]) {
      m.x = 0.5 + (m.x - 0.5) * k;
      m.y = 0.5 + (m.y - 0.5) * k;
      m.t = null;
    }
    posing.zoomed(k);
    S.st = {};
    shown = null;
    forgetMotion();
  },
  turned() {
    const keep = posing.carryPose();
    forgetMade();
    resetGuide(true);
    keep();
    soon(S.mode !== 'auto');
  },
};
brain.begin('live', '');

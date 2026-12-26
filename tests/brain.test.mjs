// 구도 판단 검사. 앱을 만들기 전에 클라우드에서 자동으로 돌아간다
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decide } from '../brain/detect/decide.js';
import { MORE } from '../brain/guide/coach.js';
import { EXAMPLES } from '../brain/guide/examples.js';
import { STORIES } from '../brain/guide/stories.js';
import { readPlace } from '../brain/detect/place.js';
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
(0, eval)(read('App/Resources/brain.js'));
const B = globalThis.brain;
const joints = (cx, top, h) =>
  [[0, 0.07], [0.01, 0.055], [-0.01, 0.055], [0.02, 0.06], [-0.02, 0.06], [0.06, 0.18], [-0.06, 0.18], [0.08, 0.32],
    [-0.08, 0.32], [0.08, 0.45], [-0.08, 0.45], [0.04, 0.5], [-0.04, 0.5], [0.04, 0.73], [-0.04, 0.73], [0.04, 0.95],
    [-0.04, 0.95], [0, 0.17]].map(([x, y]) => (top + h * y > 1 ? [0, 1, 0] : [cx + x, top + h * y, 0.9]));
// 위는 하늘색, 아래는 어두운 색인 그림
const sea = (w, h, at, deg = 0) => {
  const a = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const low = y > at * h + Math.tan((deg * Math.PI) / 180) * (x - w / 2);
      a.set(low ? [30, 60, 80, 255] : [150, 200, 240, 255], (y * w + x) * 4);
    }
  return a;
};
const flat = (w, h) => new Uint8Array(w * h * 4).fill(120);
// 무늬가 있는 그림. 누른 곳을 따라가려면 무늬가 필요하다
const rough = (w, h) => new Uint8Array(w * h * 4).map((_, i) => ((Math.floor((i >> 2) / w / 7) * 37 + Math.floor(((i >> 2) % w) / 7) * 53) % 97) + 60);
function run({ pose = null, things = [], city = flat(180, 240), land = flat(120, 160), scene = '', view = 'live', n = 25, before, down, roll, mode, faces, zoom = 1, low = 0.5, start = 1000, keep, place, subject }) {
  if (!keep) B.begin(view, scene);
  before?.();
  let out;
  for (let i = 0; i < n; i++) {
    if (mode && i === n - 15) B.mode(mode);
    const p = JSON.parse(B.plan());
    const q = { now: start + i * 100, ar: 0.75, W: 402, H: 536, zoom, low, zooming: false, guide: true, poseDone: p.pose, down, roll, faces: p.face || (p.pose && !pose) ? faces : undefined,
      pose: p.pose ? pose : undefined, things: p.things ? things : undefined, city: [180, 240], land: [120, 160], place: p.place ? place : undefined, subject: p.subject ? subject : undefined };
    out = JSON.parse(B.step(JSON.stringify(q), p.city ? city : null, p.land ? land : null));
  }
  return out;
}
const texts = (o) => o.draw.filter((d) => d.t).map((d) => d.t);
const cup = (x, y, w, h) => [x, y, w, h, 0.8, 0];

test('사람이 있으면 인물로 안내한다', () => {
  const o = run({ pose: joints(0.3, 0.1, 0.8) });
  assert.equal(o.scene, 'person');
  assert.match(o.text, /뒤로/);
});
test('컵이 위쪽에 있으면 폰을 위로 옮기라고 한다', () => {
  const o = run({ things: [cup(0.3, 0.05, 0.4, 0.4)] });
  assert.equal(o.scene, 'cafe');
  assert.match(o.text, /위로/);
  assert.ok(texts(o).some((t) => t.endsWith('%')));
});
test('노트북은 건물이나 카페로 보지 않는다', () => {
  assert.equal(run({ things: [[0.1, 0.1, 0.8, 0.8, 0.8, 16]] }).scene, 'free');
});
test('기운 수평선은 돌리라고 한다', () => {
  const o = run({ land: sea(120, 160, 0.5, 5), city: sea(180, 240, 0.5, 5) });
  assert.equal(o.scene, 'land');
  assert.match(o.text, /5° 돌리세요/);
});
test('누른 곳을 표시하고 지울 수 있다', () => {
  const o = run({ land: rough(120, 160), before: () => B.tap(0.4, 0.45) });
  assert.equal(o.marked, true);
  assert.match(o.text, /폰을|좋아요/);
  B.wipe();
  assert.equal(JSON.parse(B.step(JSON.stringify({ now: 9e3, ar: 0.75, W: 402, H: 536, zoom: 1, guide: false }), null, null)).marked, false);
});
test('사진 한 장도 바로 살펴본다', () => {
  const o = run({ view: 'still', n: 1, things: [cup(0.3, 0.05, 0.4, 0.4)] });
  assert.equal(o.scene, 'cafe');
  assert.match(o.text, /더 좋아요$/);
});
test('앱과 판단 코드의 관절 수와 물건 수가 같다', () => {
  const swift = read('App/Guide/Eyes.swift').split('JointName] = [')[1].split(']')[0];
  assert.equal(swift.match(/\.\w+/g).length, 18);
  assert.equal(JSON.parse(read('brain/detect/things.js').match(/NAMES = (\[.*?\]);/s)[1]).length, 36);
});

// 빛과 흔들림. fill(x, y)가 밝기를 정한다 (x, y는 0~1)
const draw = (w, h, fill) => {
  const a = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.fill(fill(x / w, y / h), (y * w + x) * 4, (y * w + x) * 4 + 4);
  return a;
};
const board = (x, y) => ((Math.floor(x * 40) + Math.floor(y * 30)) % 2 ? 200 : 60);
const smear = (x, y) => { // 가로로 흔들린 무늬
  let s = 0;
  for (let i = -6; i <= 6; i++) s += board(x + i / 640, y);
  return s / 13;
};
const F = (eye = 0.35, shut = 0) => [[0.35, 0.3, 0.3, 0.25, eye, eye, shut]];
const inFace = (x, y) => x > 0.35 && x < 0.65 && y > 0.3 && y < 0.55;
const check = (sharp, small, faces = []) =>
  JSON.parse(B.check(JSON.stringify({ sharp: [640, 480], small: [120, 160], faces }), draw(640, 480, sharp), draw(120, 160, small))).map((n) => n.key);
test('또렷하고 밝은 사진은 지적하지 않는다', () => assert.deepEqual(check(board, () => 130, F()), []));
test('흔들린 사진을 알아챈다', () => assert.deepEqual(check(smear, () => 130), ['blur']));
test('무늬가 없는 사진은 흔들렸다고 하지 않는다', () => assert.deepEqual(check(() => 130, () => 130), []));
test('역광을 알아챈다', () => assert.deepEqual(check(board, (x, y) => (inFace(x, y) ? 45 : 200), F()), ['back']));
test('얼굴 그늘을 알아챈다', () =>
  assert.deepEqual(check(board, (x, y) => (inFace(x, y) ? (x < 0.5 ? 60 : 170) : 120), F()), ['shadow']));
test('어두운 사진을 알아챈다', () => assert.deepEqual(check(board, () => 25), ['dark']));
test('눈 감음은 두 방법이 같을 때만 말한다', () => {
  assert.deepEqual(check(board, () => 130, F(0.1, 1)), ['eyes']);
  assert.deepEqual(check(board, () => 130, F(0.17, 0)), []);
  assert.deepEqual(check(board, () => 130, F(0.3, 1)), []);
});
test('찍기 전에도 어두우면 알려 준다', () => assert.match(run({ land: draw(120, 160, () => 20) }).light, /어두워요/));
test('밝으면 빛 안내가 없다', () => assert.equal(run({}).light, ''));
test('예시 그림이 모두 있다', () => {
  const keys = Object.keys(EXAMPLES);
  assert.equal(keys.length, 90);
  for (const k of keys) assert.ok(fs.existsSync(new URL(`../App/Assets.xcassets/Examples/${k}.imageset/${k}.png`, import.meta.url)), k);
  assert.equal(run({ things: [cup(0.3, 0.05, 0.4, 0.4)] }).example.key, 'cafe-center');
  assert.equal(run({ pose: joints(0.3, 0.1, 0.8) }).example.key, 'person-full');
});

// 사진가 조언
const one = (i, x = 0.3, y = 0.32) => [[x, y, 0.4, 0.4, 0.8, i]];
test('음식 종류에 맞는 각도를 알려 준다', () => {
  assert.match(run({ things: one(4), down: 65 }).tip, /더 세워 낮게.*65°/); // 케이크
  assert.match(run({ things: one(7), down: 30 }).tip, /더 위에서.*30°/); // 피자
  assert.match(run({ things: one(0), down: 70 }).tip, /45~55°/); // 컵
  assert.match(run({ things: one(0), down: 81 }).tip, /수평으로/);
  assert.doesNotMatch(run({ things: one(0), down: 48 }).tip, /°/);
  assert.doesNotMatch(run({ things: one(0), down: 89 }).tip, /°/);
});
test('기울기를 모르면 각도 이야기를 하지 않는다', () => assert.doesNotMatch(run({ things: one(4) }).tip, /°/));
test('얼굴에 너무 가까우면 2배 줌을 권한다', () => {
  const near = { pose: joints(0.62, 0.2, 1.6), faces: [[0.4, 0.2, 0.4, 0.3, 0.3, 0.3, -1]] };
  const o = run(near);
  assert.match(o.tip, /2배 줌/);
  assert.equal(o.zoom, 2);
  assert.doesNotMatch(run({ ...near, zoom: 2 }).tip, /2배 줌/);
});
test('전신을 내려다보고 찍으면 폰을 낮추라고 한다', () =>
  assert.match(run({ pose: joints(0.5, 0.15, 0.7), down: 25 }).tip, /허리 높이로 낮추고/));
test('고칠 점이 없으면 조언이 돌아가며 바뀐다', () => {
  const tips = new Set([0, 1, 2, 3, 4].map((i) => run({ things: one(0), start: i * 7000 + 2000 }).tip));
  assert.equal(tips.size, 5);
});
test('조언의 첫 줄이 기본 도움말과 같다', () => {
  const guides = ['person', 'cafe', 'landscape', 'building', 'room', 'free'].map((n) => read(`brain/guide/${n}.js`)).join();
  const snaps = ['gaze', 'frame', 'line', 'low', 'flow', 'sil', 'dutch', 'close', 'high', 'back']; // 스냅 구도는 첫 줄을 그대로 가져다 쓴다
  const body = read('brain/guide/coach.js').split('export const MORE')[1];
  const first = [...body.matchAll(/^  '([a-z-]+)': \[\n    '([^']+)'/gm)];
  assert.equal(first.length, 44); // stories.js의 46가지는 한 목록을 같이 써서 어긋나지 않는다
  for (const [, k, t] of first) if (!(k.startsWith('person-') && snaps.includes(k.split('-')[1]))) assert.ok(guides.includes(`'${t}'`), k + ': ' + t);
});

// 스냅 구도
const snap = (mode, more) => run({ mode, n: 40, down: 0, roll: 0, ...more });
const at = (cx, top, h, turn = 0) => { // turn이 +면 화면 오른쪽을 본다
  const j = joints(cx, top, h);
  for (const i of [3, 4]) j[i][0] -= turn * h * 0.11;
  return j;
};
test('시선 여백은 바라보는 쪽을 비운다', () => {
  const right = snap('gaze', { pose: at(0.5, 0.2, 1.5, 0.6) });
  assert.match(right.text, /오른쪽/); // 폰을 오른쪽으로 = 사람은 화면 왼쪽으로
  assert.match(snap('gaze', { pose: at(0.33, 0.24, 1.5) }).text, /먼 곳을 바라보게/);
  assert.equal(snap('gaze', { pose: at(0.33, 0.24, 1.5, 0.6) }).ok, true);
});
test('액자는 사람을 가운데로', () => {
  assert.equal(snap('frame', { pose: joints(0.5, 0.32, 0.5) }).ok, true);
  assert.match(snap('frame', { pose: joints(0.25, 0.32, 0.5) }).text, /왼쪽/);
});
test('길 따라는 사람을 작게', () => {
  assert.match(snap('line', { pose: joints(0.5, 0.1, 0.8) }).text, /뒤로/);
  assert.equal(snap('line', { pose: joints(0.5, 0.45, 0.36) }).ok, true);
});
test('로우앵글은 폰을 낮춰 올려다보게 한다', () => {
  const pose = joints(0.5, 0.17, 0.74);
  assert.match(snap('low', { pose, down: 15 }).text, /무릎 높이/);
  assert.equal(snap('low', { pose, down: -12 }).ok, true);
  assert.match(snap('low', { pose, down: -50 }).text, /너무 올려다/);
});
test('소품은 인물의 대각선 아래로', () => {
  const pose = joints(0.33, 0.27, 1.2);
  assert.match(snap('flow', { pose }).text, /가방이나 컵/);
  const bag = (x, y) => [[x, y, 0.16, 0.14, 0.8, 28]];
  const o = snap('flow', { pose, things: bag(0.36, 0.42) });
  assert.match(o.text, /^가방 위치를 화면 오른쪽 아래로 옮기세요/);
  assert.ok(texts(o).includes('가방'));
  assert.equal(snap('flow', { pose, things: bag(0.6, 0.68) }).ok, true);
});
test('실루엣은 밝은 배경과 어두운 사람을 찾는다', () => {
  const pose = joints(0.33, 0.28, 0.6);
  const lit = (body, back) => draw(120, 160, (x, y) => (Math.abs(x - 0.33) < 0.1 && y > 0.25 && y < 0.9 ? body : back));
  assert.match(snap('sil', { pose, land: lit(110, 120) }).text, /등지게/);
  assert.match(snap('sil', { pose, land: lit(120, 220) }).text, /어둡게/);
  const good = snap('sil', { pose, land: lit(25, 200) });
  assert.equal(good.ok, true);
  assert.equal(good.light, ''); // 일부러 어둡게 찍으므로 역광 안내를 하지 않는다
});
test('기울이기는 12도를 목표로 한다', () => {
  const pose = joints(0.5, 0.22, 0.66);
  assert.match(snap('dutch', { pose, roll: 0 }).text, /시계 방향으로 12°/);
  assert.match(snap('dutch', { pose, roll: -5 }).text, /시계 반대 방향으로 7°/);
  assert.equal(snap('dutch', { pose, roll: 12 }).ok, true);
  assert.equal(snap('dutch', { pose, roll: undefined }).ok, true); // 기울기를 모르면 위치만 본다
});
test('관절을 못 찾아도 얼굴이 크면 인물로 안내한다', () => {
  const o = run({ faces: [[0.34, 0.14, 0.28, 0.21, 0.35, 0.29, 0]] });
  assert.equal(o.scene, 'person');
  assert.equal(o.example.key, 'person-thirds');
  assert.notEqual(run({ faces: [[0.4, 0.4, 0.05, 0.04, 0.3, 0.3, 0]] }).scene, 'person'); // 멀리 있는 작은 얼굴
});

// 위쪽 메뉴와 확대·각도 구도
const pick = (scene, mode, more) => {
  const o = run({ before: () => B.pick(scene, mode), ...more });
  B.pick('', '');
  return o;
};
test('메뉴의 모든 구도에 예시 그림과 조언이 있다', () => {
  const menu = JSON.parse(B.menu());
  assert.deepEqual(menu.map((s) => s.name), ['인물', '자연+인물', '도시+인물', '실내', '자연·풍경', '도시풍경', '도시+자연', '도시·건물', '카페', '일반']);
  for (const s of menu)
    for (const m of s.modes)
      if (m.key !== 'auto') for (const f of [MORE, EXAMPLES]) assert.ok(f[`${s.key}-${m.key}`]?.length > 1, s.key + '-' + m.key);
});
test('메뉴에서 고른 장면은 다른 것이 보여도 유지된다', () => {
  const o = pick('land', 'sky', { pose: joints(0.5, 0.1, 0.8), land: sea(120, 160, 0.4) });
  assert.equal(o.scene, 'land');
  assert.equal(o.picked, 'land');
  assert.equal(o.modes.find((m) => m.on).key, 'sky');
  const back = run({ pose: joints(0.3, 0.1, 0.8) }); // 자동으로 되돌린 뒤
  assert.equal(back.scene, 'person');
  assert.equal(back.picked, '');
});
test('앨범에 다녀와도 고른 구도가 남고, 앨범에서 바꾼 것은 섞이지 않는다', () => {
  B.pick('cafe', 'close');
  run({ view: 'still', n: 1, things: [cup(0.3, 0.05, 0.4, 0.4)] });
  B.mode('thirds');
  const o = run({ things: [cup(0.3, 0.3, 0.4, 0.4)] });
  B.pick('', '');
  assert.equal(o.modes.find((m) => m.on).key, 'close');
});
test('확대 구도는 줌을 권하고 확대하면 넘어간다', () => {
  for (const [s, m] of [['land', 'tele'], ['city', 'detail'], ['free', 'close']]) {
    const o = pick(s, m);
    assert.match(o.text, /확대/);
    assert.equal(o.zoom, 2);
    assert.doesNotMatch(pick(s, m, { zoom: 2 }).text, /확대해/);
  }
  assert.ok(pick('cafe', 'close', { things: [cup(0.35, 0.35, 0.3, 0.3)] }).zoom > 1.5);
  assert.ok(pick('person', 'close', { pose: joints(0.5, 0.33, 1.2) }).zoom > 1.5);
});
test('넓게는 초광각이 있을 때만 0.5배를 권한다', () => {
  assert.equal(pick('land', 'wide').zoom, 0.5);
  assert.equal(pick('city', 'wide').zoom, 0.5);
  assert.notEqual(pick('land', 'wide', { low: 1 }).zoom, 0.5);
});
test('각도를 정해 둔 구도는 폰 기울기를 보고 안내한다', () => {
  const things = [cup(0.3, 0.3, 0.4, 0.4)];
  assert.match(pick('cafe', 'top', { things, down: 40 }).text, /바로 위/);
  assert.equal(pick('cafe', 'top', { things, down: 88 }).ok, true);
  assert.match(pick('cafe', 'side', { things, down: 50 }).text, /테이블 높이/);
  assert.match(pick('city', 'up', { down: 0 }).text, /하늘 쪽/);
  assert.equal(pick('city', 'up', { down: -50 }).ok, true);
  const pose = joints(0.5, 0.2, 0.7);
  assert.match(pick('person', 'high', { pose, down: 0 }).text, /머리 위로/);
  assert.match(pick('person', 'high', { pose, down: 70 }).text, /너무 내려다보고/);
  assert.match(pick('person', 'low', { pose, down: 20 }).text, /무릎 높이/);
  assert.match(pick('person', 'low', { pose, down: -50 }).text, /너무 올려다보고/);
});
test('자동은 찍을 때마다 다른 구도를 권하고 다시 처음으로 돌아온다', () => {
  const round = (more, first) => {
    const seen = [run(more).example.key];
    for (let i = 0; i < 4; i++) {
      B.shot();
      seen.push(run({ ...more, keep: true, start: 1e5 * (i + 1) }).example.key);
    }
    assert.equal(seen[0], first);
    return seen;
  };
  const cups = round({ things: [cup(0.3, 0.3, 0.4, 0.4)] }, 'cafe-center');
  assert.deepEqual(cups, ['cafe-center', 'cafe-close', 'cafe-thirds', 'cafe-side', 'cafe-center']);
  assert.equal(new Set(round({ pose: joints(0.5, 0.15, 0.7) }, 'person-full')).size, 5);
  assert.ok(new Set(round({ land: sea(120, 160, 0.6), city: sea(180, 240, 0.6) }, 'land-sky')).size >= 3);
});
test('새로 권하는 구도의 이름을 알려 준다', () => {
  const more = { things: [cup(0.3, 0.3, 0.4, 0.4)] };
  run(more);
  B.shot();
  assert.match(run({ ...more, keep: true, n: 8, start: 9000 }).tip, /이번엔 '확대' 구도로/);
  assert.doesNotMatch(run({ ...more, keep: true, n: 8, start: 30000 }).tip, /이번엔/);
});
test('직접 고른 구도는 찍어도 바뀌지 않는다', () => {
  const things = [cup(0.3, 0.3, 0.4, 0.4)];
  B.begin('live', '');
  B.pick('cafe', 'thirds');
  run({ things, keep: true });
  B.shot();
  const o = run({ things, keep: true, start: 9000 });
  B.pick('', '');
  assert.equal(o.example.key, 'cafe-thirds');
});
test('확대한 다음 넓은 구도를 권할 때는 1배로 되돌린다', () => {
  const more = { land: sea(120, 160, 0.6), city: sea(180, 240, 0.6), keep: true, zoom: 2 };
  B.begin('live', '');
  B.pick('land', 'auto');
  run({ ...more, zoom: 1 });
  B.shot();
  assert.equal(run({ ...more, start: 9000 }).example.key, 'land-tele');
  B.shot();
  const o = run({ ...more, start: 20000 });
  B.pick('', '');
  assert.equal(o.zoom, 1);
  assert.match(o.text, /1배로/);
});

// 실내
const HOME = { structure: 0.85, furniture: 0.6, wood_processed: 0.5 },
  STREET = { outdoor: 0.9, building: 0.8, structure: 0.8 };
// 문틀처럼 곧은 세로선이 많은 그림. 선만 보면 건물로 보인다
const bars = (w, h, deg = 0) => draw(w, h, (x, y) => (Math.floor((x - Math.tan((deg * Math.PI) / 180) * (0.5 - y) * (h / w)) * 8 + 40) % 2 ? 190 : 70));
const wall = (deg = 0) => ({ city: bars(180, 240, deg), land: bars(120, 160, deg) });
test('실제 사진에서 잰 값으로 실내와 바깥을 가른다', () => {
  const list = JSON.parse(read('tests/places.json'));
  assert.ok(list.filter((p) => p.in).length >= 18 && list.filter((p) => !p.in).length >= 40);
  for (const p of list) {
    const scene = decide({ ...p.lines, ...readPlace(p.place) }, '');
    assert.equal(scene === 'room', p.in, p.name + ': ' + scene);
  }
});
test('세로선이 많아도 방이면 실내, 거리면 건물로 본다', () => {
  assert.equal(run({ ...wall(), place: HOME }).scene, 'room');
  assert.equal(run({ ...wall(), place: STREET }).scene, 'city');
  assert.equal(run({ ...wall(), place: HOME, view: 'still', n: 1 }).scene, 'room');
});
test('실내에서도 사람과 음식이 먼저다', () => {
  assert.equal(run({ ...wall(), place: HOME, pose: joints(0.5, 0.1, 0.8) }).scene, 'person');
  assert.equal(run({ ...wall(), place: HOME, things: [cup(0.3, 0.3, 0.4, 0.4)] }).scene, 'cafe');
});
test('사진 분류를 못 쓰면 가구를 보고 실내로 본다', () => {
  assert.equal(run({ ...wall(), things: [[0.1, 0.4, 0.6, 0.4, 0.7, 23]] }).scene, 'room'); // 소파
  assert.equal(run({ ...wall() }).scene, 'city');
});
test('실내는 폰을 세우고 기울기를 맞추게 한다', () => {
  assert.match(pick('room', 'auto', { ...wall(), down: 30 }).text, /바닥이 많이.*세우세요/);
  assert.match(pick('room', 'auto', { ...wall(), down: -30 }).text, /천장이 많이.*세우세요/);
  assert.match(pick('room', 'auto', { ...wall(6), down: 0 }).text, /돌리세요/);
  const o = pick('room', 'auto', { ...wall(), down: 0 });
  assert.equal(o.ok, true);
  assert.equal(o.example.key, 'room-center');
});
test('실내 구도는 줌이나 누를 곳을 알려 준다', () => {
  assert.equal(pick('room', 'wide', wall()).zoom, 0.5);
  assert.equal(pick('room', 'detail', wall()).zoom, 2);
  for (const [m, t] of [['corner', /모서리/], ['window', /창문/], ['door', /문 너머/], ['thirds', /가구/]]) assert.match(pick('room', m, wall()).text, t);
  const land = rough(120, 160), city = rough(180, 240);
  const o = run({ land, city, before: () => (B.pick('room', 'corner'), B.tap(0.25, 0.5)) });
  B.pick('', '');
  assert.match(o.text, /왼쪽/); // 모서리가 왼쪽에 있으면 폰을 왼쪽으로 돌려 가운데에 둔다
});
test('실내도 찍을 때마다 다른 구도를 권한다', () => {
  const seen = [run({ ...wall(), place: HOME }).example.key];
  for (let i = 0; i < 5; i++) {
    B.shot();
    seen.push(run({ ...wall(), place: HOME, low: 1, zoom: 2, keep: true, start: 1e5 * (i + 1) }).example.key);
    if (['room-corner', 'room-window', 'room-door'].includes(seen.at(-1))) run({ ...wall(), place: HOME, keep: true, start: 1e5 * (i + 1) + 5e3 });
    B.tap(0.5, 0.5);
    run({ ...wall(), place: HOME, zoom: 2, low: 1, keep: true, start: 1e5 * (i + 1) + 9e3 });
  }
  assert.ok(new Set(seen).size >= 5, seen.join());
});

// 흔하지 않은 구도 (stories.js)
const pickRun = (scene, mode, o) => run({ ...o, before: () => { B.pick(scene, mode); o.before?.(); } });
const third = (v) => (v === 'third' ? 1 / 3 : v === 'edge' ? 0.14 : v);
const within = ([a, b]) => (a + b) / 2;
test('새 구도는 모두 시키는 대로 하면 초록이 되고, 조언은 한 번에 읽힌다', () => {
  for (const [scene, list] of Object.entries(STORIES))
    for (const [key, m] of Object.entries(list)) {
      const name = scene + '-' + key;
      assert.ok(m.tips.length >= 3 && m.tips.every((t) => t.length <= 45), name);
      const o = { zoom: m.tele || (m.wide ? 0.5 : 1), down: m.down ? within(m.down) : 0, roll: m.tilt ? within(m.tilt) : 0, land: rough(120, 160), city: rough(180, 240) };
      if (m.size) {
        const h = within(m.size) / 0.95, at = { eye: 0.055, mid: 0.5, feet: 0.95 }[m.at];
        o.pose = joints(third(m.x ?? 'third'), m.y - h * at, h);
        if (h > 0.85) o.pose = o.pose.map((p) => (p[1] > 1 ? [0, 1, 0] : p));
      } else if (m.hy) o.land = sea(120, 160, m.hy);
      else if (m.to) o.before = () => B.tap(third(m.to[0]), m.to[1] ?? 0.4);
      if (m.level && !m.to) o.city = flat(180, 240);
      const r = pickRun(scene, key, o);
      assert.equal(r.ok, true, `${name}: ${r.text}`);
      assert.equal(r.example.key, name);
    }
  B.pick('', 'auto');
});
test('확대, 폰 각도, 가장자리 자리를 차례로 알려 준다', () => {
  let r = pickRun('view', 'stack', { zoom: 1 });
  assert.match(r.text, /3배로/);
  assert.equal(r.zoom, 3);
  assert.match(pickRun('land', 'look', { down: 0 }).text, /하늘로 들어/);
  assert.match(pickRun('view', 'spiral', { down: 10 }).text, /숙이세요/);
  assert.match(pickRun('land', 'front', { zoom: 1 }).text, /0.5배/);
  assert.match(pickRun('city', 'slash', { roll: 0 }).text, /돌리세요/);
  assert.match(pickRun('wild', 'tiny', { pose: joints(0.33, 0.1, 0.7) }).text, /뒤로/);
  B.pick('', 'auto');
});
test('사람이 너무 작아 못 찾으면 누른 곳으로 안내한다', () => {
  assert.match(pickRun('wild', 'tiny', { land: rough(120, 160) }).tip, /톡 눌러/);
  const r = pickRun('wild', 'tiny', { land: rough(120, 160), before: () => B.tap(0.7, 0.3) });
  assert.equal(r.marked, true);
  assert.match(r.text, /폰을/);
  B.pick('', 'auto');
});
const thing = (tags, box = [0.55, 0.3, 0.2, 0.3, 0.8]) => ({ boxes: [box], tags });
test('눈에 띄는 것을 스스로 찾아 주제로 삼고, 누르면 바뀐다', () => {
  let r = run({ land: rough(120, 160), scene: '', subject: thing({ lighthouse: 0.9, building: 0.9 }) });
  assert.ok(texts(r).some((t) => t.includes('주제 · 등대')), texts(r).join());
  assert.match(r.tip, /눈에 띄는 등대/);
  assert.equal(r.marked, false);
  r = run({ keep: true, start: 9000, land: rough(120, 160), before: () => B.tap(0.2, 0.6), subject: thing({ lighthouse: 0.9 }) });
  assert.ok(!texts(r).some((t) => t.includes('주제')));
  // 너무 크거나 확신이 낮은 것은 주제로 보지 않는다
  for (const box of [[0, 0, 1, 0.9, 0.9], [0.5, 0.5, 0.2, 0.2, 0.2]]) assert.ok(!texts(run({ land: rough(120, 160), subject: thing({}, box) })).some((t) => t.includes('주제')));
});
test('구도에 맞는 것만 주제로 쓴다', () => {
  const o = { zoom: 5, land: rough(120, 160) };
  assert.match(pickRun('mix', 'moon', { ...o, subject: thing({ building: 0.9 }) }).text, /달이나 해를 톡/);
  assert.match(pickRun('mix', 'moon', { ...o, subject: thing({ moon: 0.9 }) }).text, /폰을|좋아요|유지/);
  B.pick('', 'auto');
});
test('자연과 도시, 사람이 함께 있는 장면을 알아본다', () => {
  const at = (p) => ({ outdoor: 0.9, ...p });
  assert.equal(run({ place: at({ grass: 0.8, tree: 0.7 }), pose: joints(0.4, 0.3, 0.5), n: 60 }).scene, 'wild');
  assert.equal(run({ place: at({ street: 0.9 }), pose: joints(0.4, 0.3, 0.5), n: 60 }).scene, 'urban');
  assert.equal(run({ place: { interior_room: 0.8 }, pose: joints(0.4, 0.3, 0.5), n: 60 }).scene, 'person');
  assert.equal(run({ place: at({ cityscape: 0.9 }), n: 60 }).scene, 'view');
  assert.equal(run({ place: at({ building: 0.6, tree: 0.6 }), n: 60 }).scene, 'mix');
  assert.equal(run({ place: at({ mountain: 0.8 }), n: 60 }).scene, 'land');
  // 실제 사진에서 잰 값: 도시 거리와 전망은 도시풍경, 산은 자연
  const real = Object.fromEntries(JSON.parse(read('tests/places.json')).map((p) => [p.name, decide({ ...p.lines, ...readPlace(p.place) }, '')]));
  for (const [k, want] of Object.entries({ v1_13: 'view', v2_01: 'view', m_03_Traffic: 'view', m_05_Mountain: 'land', v2_09: 'land' }))
    for (const [n, got] of Object.entries(real)) if (n.startsWith(k)) assert.equal(got, want, n);
});
test('새 장면도 찍을 때마다 다른 구도를 권한다', () => {
  for (const scene of ['wild', 'view', 'mix']) {
    const seen = new Set();
    B.begin('live', '');
    B.pick(scene, 'auto');
    for (let i = 0; i < 8; i++) {
      seen.add(run({ keep: true, start: 1000 + i * 20000, n: 40, zoom: 3, land: rough(120, 160), pose: scene === 'wild' ? joints(0.4, 0.3, 0.4) : null }).example.key);
      B.shot();
    }
    assert.ok(seen.size >= 6, scene + ' ' + [...seen]);
    B.pick('', 'auto');
  }
});

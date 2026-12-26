// 즉석 구도 검사: 만들어 낸 화면에서 선, 빈 곳, 틀, 대칭을 찾아 구도를 만드는지 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, run, flat, cup, joints } from './lib/run.mjs';
import { best } from '../brain/guide/compose.js';
import { S } from '../brain/state.js';

// f(x, y) → 밝기. 0~1 좌표로 그린다
const paint = (w, h, f) => {
  const a = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = f((x + 0.5) / w, (y + 0.5) / h); a.set([v, v, v, 255], (y * w + x) * 4); }
  return a;
};
const view = (f) => ({ city: paint(180, 240, f), land: paint(120, 160, f) });
// 누른 곳을 따라갈 수 있게 주제 자리에 무늬를 둔다
const spot = (x, y, at, r = 0.05) => Math.hypot((x - at[0]) * 0.75, y - at[1]) < r;
const dots = (x, y) => ((Math.floor(x * 40) + Math.floor(y * 53)) % 2 ? 30 : 220);
const with_ = (f, at) => (x, y) => (spot(x, y, at) ? dots(x, y) : f(x, y));
const now = (mode, f, o = {}) => run({ ...view(f), ...o, before: () => { B.pick('now', mode); (o.tap || []).forEach((p) => B.tap(...p)); } });
const floor = (at) => (x, y) => (y > at ? 60 : 180);
const road = (vx) => (x, y) => (y < 0.4 ? 190 : Math.abs(x - vx) < 0.02 + (y - 0.4) * 1.1 ? (Math.abs(x - vx) < 0.004 + (y - 0.4) * 0.12 ? 230 : 90) : 150);
const door = (l, r) => (x, y) => (x > l && x < r && y > 0.14 && y < 0.86 ? 210 : 50);
// 좌우가 같은 건물
const twin = (c) => (x, y) => { const d = Math.abs(x - c); return y < 0.2 ? 200 : d < 0.08 ? 40 : d < 0.2 ? 190 : d < 0.3 ? 90 : 160; };
const done = () => B.pick('', 'auto');

test('고른 주제와 뒤쪽 가로선으로 구도를 만들고, 자리에 오면 맞았다고 한다', () => {
  const at = [0.5, 0.35];
  const o = now('auto', with_(floor(0.8), at), { tap: [at] });
  assert.equal(o.example.key, 'now-mine');
  assert.equal(o.example.title, '가로선에 기대기');
  assert.match(o.example.text, /가로선은 아래쪽, 주제는 (왼쪽|오른쪽)에/);
  assert.match(o.text, /폰을/);
  // 안내한 만큼 옮긴 화면
  const t = best({ x: at[0], y: at[1], w: 0.16, h: 0.16 }, { kind: 'h', x1: 0, x2: 1, y1: 0.8, y2: 0.8 });
  const good = now('auto', with_(floor(0.8 + t.y - at[1]), [t.x, t.y]), { tap: [[t.x, t.y]] });
  assert.equal(good.ok, true, good.text);
  done();
});
test('세로선은 주제와 양쪽에서 균형을 잡는다', () => {
  const at = [0.7, 0.5];
  const o = now('mine', with_((x) => (x < 0.38 ? 60 : 180), at), { tap: [at] });
  assert.equal(o.example.title, '세로선으로 나누기');
  assert.equal(o.example.text, '세로선은 왼쪽, 주제는 오른쪽에');
  done();
});
test('옮긴 자리에서 주제와 선이 모두 화면 안에 남는다', () => {
  S.ar = 0.75;
  for (const kind of ['h', 'v', 'd'])
    for (let i = 0; i < 40; i++) {
      const r = (k) => ((i * 37 + k * 53) % 80) / 100 + 0.1,
        p = { x: r(1), y: r(2), w: 0.16, h: 0.16 },
        l = kind === 'h' ? { kind, x1: 0.1, x2: 0.9, y1: r(3), y2: r(3) } : kind === 'v' ? { kind, x1: r(3), x2: r(3), y1: 0.1, y2: 0.9 } : { kind, x1: r(3), y1: 0.2, x2: 1 - r(3), y2: 0.9 },
        t = best(p, l);
      if (!t) continue;
      assert.ok(t.x >= 0.1 && t.x <= 0.9 && t.y >= 0.1 && t.y <= 0.9);
      const m = kind === 'h' ? l.y1 + t.y - p.y : kind === 'v' ? l.x1 + t.x - p.x : 0.5;
      assert.ok(m > 0.09 && m < 0.94, kind + m);
    }
});
test('선이 모이는 곳을 찾아 가운데로 안내한다', () => {
  const o = now('lead', road(0.3));
  assert.equal(o.example.title, '선이 모이는 곳');
  assert.ok(o.draw.filter((d) => ['#ffd60a', '#6df0a8'].includes(d.c) && d.w === 3).length >= 2);
  assert.match(o.text, /폰을|좋아요/);
  assert.equal(now('lead', road(0.5), {}).example.title, '선이 모이는 곳');
  done();
});
test('틀을 찾아 가운데에 맞춘다', () => {
  assert.match(now('frame', door(0.08, 0.68)).text, /왼쪽으로/);
  assert.equal(now('frame', door(0.2, 0.8)).ok, true);
  assert.match(now('frame', () => 120).text, /문틀이나 창틀/);
  done();
});
test('좌우가 닮은 곳을 찾아 가운데 선을 맞춘다', () => {
  assert.equal(now('sym', twin(0.5)).ok, true);
  assert.match(now('sym', twin(0.6)).text, /오른쪽으로/);
  assert.match(now('sym', floor(0.5)).text, /닮은 곳/); // 하늘과 바다뿐이면 대칭이라고 하지 않는다
  done();
});
test('빈 쪽을 남기고 주제를 반대쪽 끝에 둔다', () => {
  const at = [0.35, 0.6];
  const o = now('space', with_(() => 170, at), { tap: [at] });
  assert.equal(o.example.title, '오른쪽 비우기');
  assert.match(o.text, /오른쪽으로/); // 폰을 오른쪽으로 옮기면 주제는 왼쪽 끝으로 간다
  done();
});
test('셋을 누르면 세모로 잇고, 한 줄이면 움직이라고 한다', () => {
  const pts = [[0.5, 0.25], [0.25, 0.7], [0.75, 0.7]],
    f = (list) => (x, y) => (list.some((p) => spot(x, y, p)) ? dots(x, y) : 170);
  assert.match(now('tri', f(pts), { tap: [pts[0]] }).text, /2곳을 더/);
  const three = (list) => run({ ...view(f(list)), n: 12, keep: true, before: () => {} });
  const tapAll = (list) => { B.begin('live', ''); B.pick('now', 'tri'); for (const p of list) { B.tap(...p); three(list); } return three(list); };
  assert.equal(tapAll(pts).example.title, '셋을 세모로');
  assert.equal(tapAll(pts).ok, true);
  assert.match(tapAll([[0.2, 0.5], [0.5, 0.5], [0.8, 0.5]]).text, /한 줄/);
  done();
});
test('물건 셋이 보이면 세모를 제안한다', () => {
  const things = [cup(0.1, 0.1, 0.2, 0.15), cup(0.6, 0.2, 0.2, 0.15), cup(0.35, 0.65, 0.2, 0.15)];
  const o = now('auto', () => 120, { things, n: 40 });
  assert.equal(o.example.title, '셋을 세모로');
  done();
});
test('다른 장면에서도 지금 화면으로 만든 구도를 먼저 제안하고, 누르면 주제가 그대로 이어진다', () => {
  const at = [0.5, 0.35],
    v = view(with_(floor(0.8), at));
  const o = run({ ...v, n: 40, before: () => { B.pick('land', 'sky'); B.tap(...at); } });
  assert.equal(o.scene, 'land'); // 장면과 안내는 그대로다
  assert.equal(o.example.key, 'land-sky');
  const m = o.example.made[0];
  assert.equal(m.key, 'now-mine');
  assert.ok(m.draw.length >= 3);
  assert.match(o.example.hint, /→ '.+'$/);
  B.pick('now', m.mode);
  const next = run({ ...v, keep: true, start: 6000 });
  assert.equal(next.marked, true);
  assert.equal(next.example.title, '가로선에 기대기');
  done();
});
test('사람을 보던 중에 즉석 구도로 바꾸면 그 사람이 주제가 된다', () => {
  const pose = joints(0.5, 0.3, 0.4),
    f = with_(floor(0.75), [0.5, 0.5]);
  run({ ...view(f), pose });
  B.pick('now', 'mine');
  const o = run({ ...view(f), pose, keep: true, start: 5000 });
  assert.equal(o.example.title, '가로선에 기대기');
  assert.ok(o.draw.some((d) => /사람/.test(d.t || '')));
  done();
});
test('아무것도 없는 화면에서는 만들어 내지 않고, 할 일을 알려 준다', () => {
  const o = run({ city: flat(180, 240), land: flat(120, 160), n: 40, before: () => B.pick('free', 'thirds') });
  assert.deepEqual(o.example.made, []);
  assert.match(now('auto', () => 120).text, /톡 눌러/);
  done();
});
test('찍은 뒤에도 만든 구도를 그대로 지킨다', () => {
  const at = [0.35, 0.45],
    v = view(with_(floor(0.8), at));
  const one = run({ ...v, before: () => { B.pick('now', 'auto'); B.tap(...at); } }).example.key;
  assert.equal(run({ ...v, keep: true, start: 9000 }).example.key, one);
  assert.equal(run({ ...v, keep: true, start: 30000 }).example.key, one);
  done();
});
test('사진 보기에서도 즉석 구도로 찍은 사진을 열 수 있다', () => {
  const o = run({ ...view(floor(0.7)), view: 'still', scene: 'now', n: 1 });
  assert.equal(o.scene, 'now');
  assert.ok(o.text);
  assert.deepEqual(o.example.made, []);
  B.begin('live', '');
});

// 차분한 안내 검사: 5초 살펴보고 정한 뒤 위치 → 줌·각도 → 맞추기 순서로 알려 주는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, run, joints, sea, cup, rough, texts } from './lib/run.mjs';
import { SCENES } from '../brain/guide/index.js';
const RAD = Math.PI / 360;
const aimAt = (deg) => [0, Math.sin(deg * RAD), 0, Math.cos(deg * RAD)]; // 옆으로 돌린 폰
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
// f(초)가 그때의 화면을 돌려준다. 바뀐 문구만 [초, 문구]로 모은다
function film(seconds, f, before) {
  const said = [];
  let out;
  for (let i = 0; i < seconds * 10; i++) {
    out = run({ n: 1, start: 1000 + i * 100, keep: i > 0, before: i ? undefined : before, steady: true, down: 5, roll: 0, aim: aimAt(0), ...f(i / 10) });
    if (said.at(-1)?.[1] !== out.text) said.push([i / 10, out.text, out]);
  }
  return { said, out, lines: said.map((s) => s[1]) };
}
const pickFirst = (scene, mode) => () => B.pick(scene, mode);
const full = (x = 0.5, top = 0.18, h = 0.68) => joints(x, top, h);

test('5초 동안은 살펴보고, 그 뒤에 구도 하나를 정한다', () => {
  const { said } = film(6, () => ({ pose: full(0.3) }));
  assert.match(said[0][1], /5초만/);
  assert.match(said[1][1], /살펴보는 중/);
  assert.match(said[2][1], /'전신' 구도로 정했어요/);
  assert.ok(said[2][0] >= 4.9 && said[2][0] < 5.6, said[2][0]);
  const early = film(2, () => ({ pose: full(0.3) })).out;
  assert.ok(texts(early).includes('4'), '남은 초'); // 살펴보는 동안에는 숫자만 보이고 화살표가 없다
  assert.ok(!texts(early).some((t) => t.endsWith('%')));
  assert.equal(early.settled, false);
});
test('위치, 맞추기, 찍기 순서로 알려 준다', () => {
  const { lines, out } = film(24, (t) => ({ pose: t < 11 ? full(0.3, 0.04, 0.93) : full(t < 17 ? 0.3 : 0.5) }));
  assert.deepEqual(lines.slice(3).map((l) => l.split(' · ')[0]), ['1 위치', '3 맞추기', '좋아요, 지금 찍으세요']);
  assert.match(lines[3], /뒤로 물러나세요/);
  assert.match(lines[4], /왼쪽/);
  assert.match(out.tip, /^'전신' 구도: 발끝을/);
});
test('걷기 어려우면 줌으로 맞추게 하고, 권한 배율은 흔들리지 않는다', () => {
  const { lines, said } = film(18, () => ({ pose: joints(0.5 + rand() * 0.02, 0.1, 0.45 + rand() * 0.03) }));
  assert.match(lines[3], /^1 위치 · 한 걸음 다가가세요/);
  assert.match(lines[4], /^2 줌 · 1\.\d배로 확대하세요/);
  assert.equal(lines.length, 5, lines.join('\n'));
  assert.ok(said[4][2].zoom > 1);
});
test('손이 떨리고 사람이 조금 움직여도 안내가 바뀌지 않는다', () => {
  for (const f of [
    () => ({ pose: joints(0.36 + rand() * 0.05, 0.18 + rand() * 0.03, 0.68 + rand() * 0.05) }),
    () => ({ land: sea(120, 160, 0.45 + rand() * 0.04, 4 + rand()), city: sea(180, 240, 0.45, 4) }),
    (t) => ({ things: t % 1 < 0.3 ? [cup(0.2, 0.3, 0.25, 0.25)] : [cup(0.2, 0.3, 0.25, 0.25), [0.55, 0.4, 0.25, 0.2, 0.8, 4]], down: 50 }),
  ]) {
    const { said } = film(24, (t) => ({ aim: aimAt(rand() * 8), ...f(t) })),
      after = said.filter(([t]) => t > 9).map((s) => s[1].replace(/\d+°/, ''));
    assert.ok(new Set(after).size <= 1, after.join('\n'));
    assert.equal(new Set(said.filter(([t]) => t > 9).map((s) => s[2].example.key)).size <= 1, true);
  }
});
test('다 맞춘 뒤 조금 움직여도 찍으라는 안내가 남는다', () => {
  const { said } = film(20, (t) => ({ pose: full(t < 11 ? 0.5 : 0.5 + Math.sin(t * 3) * 0.08) }));
  assert.match(said.at(-1)[1], /^좋아요/);
});
test('빨리 움직이는 동안에는 정하지 않는다', () => {
  const { lines } = film(8, (t) => ({ pose: full(), aim: aimAt(t * 15) }));
  assert.ok(lines.every((l) => /5초만|살펴보는/.test(l)), lines.join());
  assert.ok(film(6, () => ({ pose: full(), shake: 0.4 })).lines.every((l) => !/정했어요/.test(l))); // 걷는 중
  assert.ok(film(12, () => ({ pose: full(), shake: 0.4 })).lines.some((l) => /정했어요/.test(l))); // 흔들리는 차 안에서도 언젠가는 정한다
});
test('다른 곳으로 돌리면 다시 살펴보고, 잠깐 돌린 것은 무시한다', () => {
  const view = { land: sea(120, 160, 0.45), city: sea(180, 240, 0.45) };
  const { lines, out } = film(22, (t) => (t < 10 ? { pose: full(0.3) } : { ...view, aim: aimAt(80) }));
  assert.ok(lines.filter((l) => /정했어요/.test(l)).length === 2, lines.join('\n'));
  assert.equal(out.scene, 'land');
  assert.equal(film(16, (t) => ({ pose: full(0.3), aim: aimAt(t > 10 && t < 10.8 ? 60 : 0) })).lines.filter((l) => /정했어요/.test(l)).length, 1);
});
test('사람을 잠깐 놓쳐도 그대로 두고, 오래 안 보이면 다시 살펴본다', () => {
  const blink = film(16, (t) => ({ pose: t > 9 && t < 13 ? null : full(0.3) })).lines;
  assert.equal(blink.length, 4, blink.join('\n'));
  assert.ok(film(40, (t) => ({ pose: t > 9 ? null : full(0.3) })).lines.slice(4).some((l) => /5초만|살펴보는/.test(l)));
});
test('풍경을 정한 뒤 사람이 들어와 머물면 인물로 다시 정한다', () => {
  const { out } = film(24, (t) => ({ land: sea(120, 160, 0.45), city: sea(180, 240, 0.45), pose: t > 8 ? full(0.3) : null }));
  assert.equal(out.scene, 'person');
});
test('찍을 것을 못 찾으면 눌러 달라고 하고, 누르면 바로 맞춰 준다', () => {
  const a = film(10, () => ({})), { lines } = a;
  assert.equal(lines.at(-1), '찍고 싶은 것을 톡 눌러주세요');
  assert.ok(!lines.some((l) => /정했어요/.test(l)));
  const tex = { land: rough(120, 160), city: rough(180, 240) };
  let last;
  for (let i = 0; i < 40; i++) {
    if (i === 1) B.tap(0.5, 0.5);
    last = run({ n: 1, start: 10000 + i * 100, keep: true, steady: true, down: 5, roll: 0, aim: aimAt(0), ...tex });
  }
  assert.match(last.text, /^3 맞추기 · 폰을/);
  assert.equal(last.marked, true);
});
test('인식 하나가 답하지 않아도 살펴보기에 갇히지 않는다', () => {
  assert.ok(film(11, () => ({ pose: full(0.3), things: null })).lines.some((l) => /정했어요/.test(l)));
});
test('인식이 흔들려도 한 번 정한 구도와 문구를 그대로 둔다', () => {
  const noise = () => rand() + rand();
  for (const [name, most, f] of [
    ['사람', 3, () => ({ pose: rand() < -0.38 ? null : joints(0.3 + noise() * 0.03, 0.15 + noise() * 0.03, 0.7 + noise() * 0.07) })],
    ['바다', 3, (t) => ({ land: t % 14 < 8 ? sea(120, 160, 0.45, 2 + noise()) : rough(120, 160), city: sea(180, 240, 0.45, 2), place: { outdoor: 0.8, ocean: 0.6, sky: 0.8 } })],
    ['멀리 있는 사람', 4, (t) => ({ pose: t % 6 < 3.5 ? joints(0.6, 0.4, 0.25) : null, land: sea(120, 160, 0.42), city: sea(180, 240, 0.42) })],
  ]) {
    const { said } = film(60, (t) => ({ aim: aimAt(rand() * 6), shake: 0.05 + rand() * 0.08, ...f(t) })),
      after = said.filter(([t]) => t > 9).map((s) => s[1]);
    assert.ok(said.filter((s) => /정했어요/.test(s[1])).length === 1, name + said.map((s) => s[1]).join('\n'));
    assert.ok(after.length <= most, name + after.join('\n'));
  }
});
// 양쪽이 닮은 방. 가운데 문과 양옆 기둥이 있고, 오른쪽에 조명이 하나 있다
const hall = (w, h) => {
  const a = new Uint8Array(w * h * 4).fill(255);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = Math.abs(x / w - 0.5),
        v = y / h,
        c = u < 0.1 && v > 0.4 && v < 0.8 ? 40 : u > 0.25 && u < 0.32 ? 90 : v > 0.8 ? 120 : 200;
      a.set([c, c, c], (y * w + x) * 4);
    }
  return a;
};
test('정한 뒤에도 정할 때와 같은 것을 기준으로 안내한다', () => {
  const place = { interior_room: 0.6 },
    subject = { boxes: [[0.65, 0.4, 0.2, 0.15, 0.8]], tags: {} };
  const { out, lines } = film(16, () => ({ city: hall(180, 240), land: hall(120, 160), place, subject }));
  assert.equal(out.scene, 'room');
  assert.match(lines.at(-1), /^좋아요/, lines.join('\n')); // 옆의 물건을 가운데로 옮기라고 하지 않는다
});
test('안개가 없으면 안개 구도를 권하지 않고, 주제가 없어도 눌러 달라고만 하지 않는다', () => {
  const place = { outdoor: 0.8, cityscape: 0.7, skyscraper: 0.6, building: 0.6 };
  for (const at of [0.3, 0.45, 0.6]) {
    const { out, lines } = film(16, () => ({ city: sea(180, 240, at), land: sea(120, 160, at), place }));
    assert.notEqual(out.example.key, 'view-island');
    assert.ok(!/톡 눌러/.test(out.text), lines.join('\n'));
  }
});
test('메뉴에서 고른 구도는 짧게 보고 바로 안내한다', () => {
  const { said, out } = film(8, () => ({ pose: joints(0.5, 0.17, 0.74), down: 15 }), pickFirst('person', 'low'));
  assert.ok(said.find((s) => /'로우앵글' 구도로 정했어요/.test(s[1]))[0] < 1.6);
  assert.match(out.text, /^2 각도 · 폰을 무릎 높이로/);
  assert.equal(out.tip, '고른 구도: 로우앵글');
  B.pick('', '');
});
test('모든 구도가 순서대로 안내하고 멈추지 않는다', () => {
  const body = { pose: full(0.35), faces: [[0.4, 0.3, 0.2, 0.15, 0.3, 0.3, 0]], things: [cup(0.3, 0.4, 0.3, 0.3)], land: sea(120, 160, 0.45), city: sea(180, 240, 0.45) };
  for (const s of JSON.parse(B.menu()))
    for (const m of s.modes) {
      const { lines } = film(3.5, () => body, () => (B.pick(s.key, m.key), s.key === 'person' || B.tap(0.4, 0.4)));
      assert.ok(lines.length && lines.every((l) => l && !/undefined|NaN|null/.test(l)), s.key + m.key + lines);
      assert.ok(lines.at(-1).length <= 60, lines.at(-1));
    }
  B.pick('', '');
  assert.ok(SCENES.person);
});

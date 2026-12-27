// 포즈 추천 검사
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B, run, joints, sea, cup, rough, texts, read } from './lib/run.mjs';
const { POSES } = await import('../brain/guide/pose.js');
const names = (o) => o.example.poses.map((p) => p.key.slice(5));
const all = (o, f) => names(o).length >= 3 && names(o).every((k) => f(POSES[k]));
const face = (x, w = 0.14) => [x, 0.2, w, w * 0.75, 0.3, 0.3, 0];
const pick = (scene) => ({ before: () => B.pick(scene, 'auto') });
test('포즈마다 그림이 있고 설명이 짧은 존댓말이다', () => {
  for (const [k, p] of Object.entries(POSES)) {
    assert.ok(fs.existsSync(new URL(`../App/Assets.xcassets/Examples/pose-${k}.imageset/pose-${k}.png`, import.meta.url)), k);
    assert.match(p.text, /세요$/, k);
    assert.ok(p.text.length <= 26 && p.name.length <= 14, k);
  }
});
test('사람 수와 크기마다 고를 포즈가 셋 이상이다', () => {
  for (const fit of ['full', 'half', 'face', 'selfie'])
    for (const n of [1, 2, 3]) assert.ok(Object.values(POSES).filter((p) => p.n === n && p.fit.split(' ').includes(fit)).length >= 3, fit + n);
});
test('사람이 없으면 포즈를 권하지 않는다', () => {
  assert.deepEqual(names(run({})), []);
  assert.deepEqual(names(run({ things: [cup(0.3, 0.05, 0.4, 0.4)] })), []);
});
test('온몸이 보이면 전신 포즈, 가까우면 상반신 포즈', () => {
  assert.ok(all(run({ pose: joints(0.3, 0.1, 0.8) }), (p) => p.fit.includes('full') && p.n === 1));
  assert.ok(all(run({ pose: joints(0.4, 0.1, 1.6) }), (p) => p.fit.includes('half') && p.n === 1));
});
test('얼굴이 둘이면 둘이 하는 포즈, 셋이면 여럿이 하는 포즈', () => {
  const pose = joints(0.4, 0.1, 0.8);
  assert.ok(all(run({ pose, faces: [face(0.2), face(0.5)] }), (p) => p.n === 2));
  assert.ok(all(run({ pose, faces: [face(0.1), face(0.4), face(0.7)] }), (p) => p.n === 3));
});
test('셀카에서는 한 손으로 할 수 있는 포즈', () => {
  assert.ok(all(run({ front: true, faces: [face(0.35, 0.3)], pose: joints(0.5, 0.2, 2) }), (p) => p.fit.includes('selfie')));
});
test('직접 고른 다른 장면에서도 사람이 보이면 권하고, 둘이면 둘로 센다', () => {
  const pose = joints(0.4, 0.1, 0.8), land = sea(120, 160, 0.5);
  assert.ok(all(run({ pose, land, ...pick('land'), n: 40 }), (p) => p.n === 1));
  assert.ok(all(run({ pose, land, ...pick('land'), n: 40, faces: [face(0.2), face(0.5)] }), (p) => p.n === 2));
  assert.deepEqual(names(run({ land, ...pick('land'), n: 40 })), []);
  B.pick('', 'auto');
});
test('사람이 나가면 포즈도 사라진다', () => {
  assert.ok(names(run({ pose: joints(0.3, 0.1, 0.8) })).length);
  assert.deepEqual(names(run({ keep: true, start: 3600, n: 40 })), []);
});
test('필요한 것이 보이면 그 포즈를 먼저, 안 보이면 뒤로', () => {
  const pose = joints(0.3, 0.1, 0.8);
  assert.ok(['steps', 'stepwide', 'stepfoot'].includes(names(run({ pose, place: { stairs: 0.9 }, n: 40 }))[0]));
  assert.ok(names(run({ pose })).slice(0, 3).every((k) => !POSES[k].see || POSES[k].sit === 'ground'));
});
test('안내를 끄거나 사진을 볼 때는 권하지 않는다', () => {
  const pose = joints(0.3, 0.1, 0.8);
  assert.deepEqual(names(run({ pose, guide: false })), []);
  assert.deepEqual(names(run({ pose, view: 'still' })), []);
});

// 자리와 자세
const FIG = JSON.parse(read('brain/guide/figures.json'));
const { figure, sitting } = await import('../brain/guide/posing.js');
const { toLandmarks } = await import('../brain/detect/body.js');
const { S } = await import('../brain/state.js');
const chair = [0.46, 0.42, 0.2, 0.42, 0.8, 22], couch = [0.4, 0.5, 0.55, 0.35, 0.8, 23], desk = [0.68, 0.52, 0.3, 0.32, 0.8, 27];
const stand = joints(0.2, 0.12, 0.72);
const words = (o) => texts(o);
// 의자에 앉은 사람. hip은 엉덩이 자리, turn은 어깨너비(작을수록 옆모습)
const sit = (x, y, k = 1, turn = 0.03, hands = [[0.1, -0.02], [0.13, -0.12]]) =>
  [[0.02, -0.3], [0.03, -0.31], [0.01, -0.31], [0.035, -0.305], [-0.005, -0.305], [turn, -0.2], [-turn, -0.2], [0.09, -0.1], [-0.07, -0.09], ...hands, [0.02, 0], [-0.02, 0], [0.12, 0.02], [0.09, 0.03], [0.13, 0.17], [0.1, 0.18], [0, -0.21]].map(([a, b]) => [x + a * k, y + b * k, 0.9]);
test('포즈마다 몸, 팔, 시선 설명이 있고 짧다', () => {
  for (const [k, p] of Object.entries(POSES)) {
    assert.equal(p.how.length, 4, k);
    assert.ok(p.how[0] && p.how[1] && p.how[3], k);
    assert.ok(p.how.every((t) => t.length <= 36), k + p.how);
    if (p.fit.includes('full')) assert.ok(p.how[2], k);
  }
});
test('겹쳐 그리는 사람의 팔다리가 이어지고 길이가 자연스럽다', () => {
  for (const [k, f] of Object.entries(FIG)) {
    assert.ok(POSES[k], k);
    const g = figure(f), long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    assert.ok(g.lines.flat(2).every(Number.isFinite), k);
    for (const [a, b, c] of g.lines.slice(1, 3)) assert.ok(long(a, b) > 15 && long(a, b) < 66 && long(b, c) > 15 && long(b, c) < 60, `${k} 팔 ${long(a, b)} ${long(b, c)}`);
  }
  for (const [k, p] of Object.entries(POSES)) if (p.sit || p.film) assert.ok(FIG[k], k);
});
test('빈 의자가 보이면 앉기 좋은 곳을 알려 주고 앉는 포즈를 먼저 권한다', () => {
  const o = run({ pose: stand, things: [chair], n: 40 });
  assert.ok(words(o).includes('앉기 좋은 곳'));
  assert.match(o.example.poses[0].why, /의자가 보여요/);
  assert.match(o.example.around, /의자/);
  assert.ok(names(o).slice(0, 3).filter((k) => /chair/.test(POSES[k].sit)).length === 2, '앞의 셋 가운데 둘은 의자, 하나는 다른 자세: ' + names(o));
  assert.ok(names(o).slice(0, 3).every((k) => !POSES[k].table), '테이블이 없으면 테이블 포즈를 권하지 않는다');
  assert.ok(names(run({ pose: stand, things: [chair, desk], n: 40 })).slice(0, 3).some((k) => POSES[k].table));
});
test('다른 사람이 겹친 의자나 확실하지 않은 의자는 권하지 않는다', () => {
  assert.ok(!words(run({ pose: stand, things: [[0.1, 0.42, 0.2, 0.42, 0.8, 22]], n: 40 })).includes('앉기 좋은 곳'));
  assert.ok(!words(run({ pose: stand, things: [[0.46, 0.42, 0.2, 0.42, 0.35, 22]], n: 40 })).includes('앉기 좋은 곳'));
});
const choose = (k, q) => {
  run({ pose: stand, n: 40, ...q });
  B.pose('pose-' + k);
  return run({ pose: stand, n: 40, start: 6000, keep: true, ...q });
};
test('포즈를 고르면 앉을 자리와 팔 자리를 표시한다', () => {
  const o = choose('tableelbow', { things: [chair, desk] });
  assert.ok(words(o).includes('여기 앉기') && words(o).includes('팔 여기'), words(o));
  const at = o.draw.find((d) => d.t === '여기 앉기');
  assert.ok(Math.abs(at.x / 402 - 0.56) < 0.05 && at.y / 536 > 0.6 && at.y / 536 < 0.78, JSON.stringify(at));
  assert.ok(o.marked && o.tip.includes('자리'), o.tip);
  assert.ok(o.example.poses.every((p) => p.on === (p.key === 'pose-tableelbow')));
});
test('앉으면 자리 표시가 사라지고 자세를 알려 준다', () => {
  choose('chairside', { things: [chair] });
  const o = run({ pose: sit(0.55, 0.64), things: [chair], n: 40, start: 12000, keep: true });
  assert.ok(!words(o).includes('여기 앉기'), words(o));
  assert.match(o.tip, /^(몸|팔|다리|시선): /);
  assert.equal(sitting(toLandmarks(sit(0.55, 0.64), 0.75)), true);
  assert.equal(sitting(toLandmarks(stand, 0.75)), false);
});
test('넓은 소파는 사람과 가까운 쪽에 앉게 한다', () => {
  const at = choose('sofaside', { things: [couch] }).draw.find((d) => d.t === '여기 앉기');
  assert.ok(at.x / 402 < 0.62 && at.x / 402 > 0.45, at.x / 402);
});
test('자리를 못 찾으면 눌러 달라고 하고, 누른 곳에 표시한다', () => {
  const q = { place: { stairs: 0.9 }, city: rough(180, 240) }, o = choose('stepwide', q);
  assert.equal(o.tip, '앉을 곳을 화면에서 톡 눌러주세요');
  assert.ok(!words(o).includes('여기 앉기'));
  B.tap(0.6, 0.7);
  const p = run({ pose: stand, n: 30, start: 14000, keep: true, ...q }), at = p.draw.find((d) => d.t === '여기 앉기');
  assert.ok(at && Math.abs(at.x / 402 - 0.6) < 0.03 && Math.abs((at.y - 34) / 536 - 0.7) < 0.03, JSON.stringify(at));
});
test('자세를 한 가지씩 고쳐 준다', () => {
  // 정면으로 선 사람: 몸을 돌리라고 한다
  const front = joints(0.5, 0.1, 0.8).map((p, i) => (i === 5 ? [0.64, p[1], 0.9] : i === 6 ? [0.36, p[1], 0.9] : p));
  assert.match(choose('coat', { pose: front }).tip, /돌리세요/);
  // 목 뒤에 손을 얹는 포즈인데 두 손이 아래에 있다
  assert.equal(choose('neckhand', {}).tip, '한 손을 얼굴 가까이 올리세요');
});
test('다시 고르거나 표시 지우기를 누르면 꺼지고, 돌려도 남는다', () => {
  choose('coat', {});
  B.turned();
  assert.ok(run({ pose: stand, n: 40, start: 12000, keep: true }).marked);
  B.wipe();
  assert.ok(!run({ pose: stand, n: 20, start: 17000, keep: true }).marked);
  B.pose('pose-coat');
  B.pose('pose-coat');
  assert.ok(!run({ pose: stand, n: 20, start: 20000, keep: true }).marked);
});
test('빛이 한쪽에서 오면 그쪽을 알려 준다', () => {
  const land = new Uint8Array(120 * 160 * 4).map((_, i) => ((i >> 2) % 120 > 80 ? 230 : 70));
  assert.match(run({ pose: joints(0.5, 0.1, 0.8), land, n: 40 }).example.around, /오른쪽에서 오는 빛/);
});

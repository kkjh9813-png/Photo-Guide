// 포즈 추천 검사
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B, run, joints, sea, cup } from './lib/run.mjs';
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
  assert.equal(names(run({ pose, place: { stairs: 0.9 }, n: 40 }))[0], 'steps');
  assert.ok(names(run({ pose })).slice(0, 3).every((k) => !POSES[k].see));
});
test('안내를 끄거나 사진을 볼 때는 권하지 않는다', () => {
  const pose = joints(0.3, 0.1, 0.8);
  assert.deepEqual(names(run({ pose, guide: false })), []);
  assert.deepEqual(names(run({ pose, view: 'still' })), []);
});

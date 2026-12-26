// 셀카 검사: 앞 카메라 전용 구도와 격자 켜고 끄기
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, run, joints, sea, cup, texts } from './lib/run.mjs';
import { STORIES } from '../brain/guide/stories.js';
const SELFIE = STORIES.selfie;

const me = (cx = 0.5, eye = 0.4, head = 0.3) => {
  const j = joints(cx, eye - (head / 0.11) * 0.055, head / 0.11);
  j[1][0] = cx + head / 3.9; // 얼굴이 크면 눈 사이도 넓다
  j[2][0] = cx - head / 3.9;
  return j;
};
const face = (x, y = 0.3, w = 0.2) => [x, y, w, 0.2, 0.3, 0.3, 0];
const selfie = (o) => run({ front: true, pose: me(), down: 15, roll: 0, ...o });
const only = (mode, o) => {
  const a = run({ front: true, down: 0, roll: 0, ...o, before: () => B.pick('selfie', mode) });
  B.pick('', '');
  return a;
};
test('앞 카메라로 바꾸면 바로 셀카로 안내하고, 뒤로 돌리면 다시 알아본다', () => {
  let o = selfie({ n: 5 });
  assert.equal(o.scene, 'selfie');
  assert.equal(o.picked, '');
  assert.equal(o.example.key, 'selfie-high');
  o = run({ keep: true, start: 5000, things: [cup(0.3, 0.3, 0.4, 0.4)] });
  assert.equal(o.scene, 'cafe');
});
test('뒤 카메라로는 사람이 보여도 셀카로 보지 않는다', () => assert.equal(run({ pose: joints(0.5, 0.1, 0.8) }).scene, 'person'));
test('살짝 위에서: 폰 높이와 팔 길이로 안내한다', () => {
  assert.equal(only('high', { pose: me(), down: 15 }).ok, true);
  assert.match(only('high', { pose: me(), down: -10 }).text, /조금 높이 들어/);
  assert.match(only('high', { pose: me(), down: 60 }).text, /너무 높아요/);
  assert.match(only('high', { pose: me(0.5, 0.4, 0.6), down: 15 }).text, /팔을 조금 더 뻗으세요/);
  assert.match(only('high', { pose: me(0.5, 0.4, 0.12), down: 15 }).text, /얼굴 쪽으로 조금 당기세요/);
});
test('셀카에서는 걸으라거나 확대하라고 하지 않는다', () => {
  for (const mode of Object.keys(SELFIE))
    for (const head of [0.06, 0.2, 0.8])
      for (const down of [-40, 0, 40, 80]) {
        const o = only(mode, { pose: me(0.5, 0.5, head), down, faces: [face(0.4)] });
        assert.doesNotMatch(o.text, /걸음|물러나|다가가/, mode);
        assert.equal(o.zoom, 0, mode);
      }
});
test('함께 찍는 사람 수에 맞는 구도를 고른다', () => {
  assert.equal(selfie({ faces: [face(0.25), face(0.55)] }).example.key, 'selfie-duo');
  assert.equal(selfie({ faces: [face(0.15), face(0.4), face(0.65)] }).example.key, 'selfie-group');
  assert.equal(selfie({ faces: [face(0.4), [0.1, 0.3, 0.05, 0.05, 0.3, 0.3, 0]] }).example.key, 'selfie-high'); // 멀리 지나가는 사람
  assert.match(selfie({ faces: [face(0.02, 0.3, 0.3), face(0.34, 0.3, 0.3), face(0.68, 0.3, 0.3)] }).text, /팔을 더 뻗어/);
  assert.match(only('duo', { pose: me(), faces: [face(0.4)] }).text, /두 사람 얼굴/);
});
test('여럿이 찍을 때는 모두의 얼굴을 한 네모로 묶는다', () => {
  const o = selfie({ faces: [face(0.02), face(0.3)] });
  assert.match(o.text, /폰을/);
  assert.equal(o.ok, false);
});
test('얼굴 방향을 보는 구도는 고개를 돌리게 한다', () => {
  assert.match(only('angle', { pose: me() }).text, /얼굴을 옆으로/);
  assert.match(only('gaze', { pose: me(1 / 3, 0.38, 0.27) }).text, /먼 곳/);
});
test('자동에서 폰을 낮추면 하늘 셀카를 권하고, 찍어도 바뀌지 않는다', () => {
  selfie({});
  const o = selfie({ keep: true, start: 5000, n: 60, down: -30, pose: me(1 / 3, 0.62, 0.25), place: { outdoor: 0.9, blue_sky: 0.8 } });
  assert.equal(o.example.key, 'selfie-sky');
  assert.equal(selfie({ keep: true, start: 30000, down: -30, pose: me(1 / 3, 0.62, 0.25), place: { outdoor: 0.9, blue_sky: 0.8 } }).example.key, 'selfie-sky');
  run({ n: 2 });
});
test('얼굴이 없으면 화면에 들어오라고 하고, 너무 가까우면 팔을 뻗으라고 한다', () => {
  assert.match(selfie({ pose: null, faces: [] }).text, /얼굴이 화면에/);
  assert.match(selfie({ pose: me(0.5, 0.4, 0.38), faces: [face(0.25, 0.3, 0.5)] }).tip, /코가 커 보여요/);
  run({ n: 2 });
});
test('셀카로 찍은 사진도 앨범에서 셀카로 살펴본다', () => {
  const o = run({ view: 'still', scene: 'selfie', n: 1, pose: me() });
  assert.equal(o.scene, 'selfie');
  assert.ok(o.text);
  B.begin('live', '');
});

// 격자 켜고 끄기
const lines = (o) => o.draw.filter((d) => d.w === 1 && d.c === '#ffffff' && d.a === 0.7).length;
test('격자를 끄면 구도선만 사라지고 안내는 남는다', () => {
  const land = sea(120, 160, 0.5);
  const on = run({ land, before: () => B.pick('land', 'sky') }),
    off = run({ land, grid: false, before: () => B.pick('land', 'sky') });
  assert.equal(lines(on), 1);
  assert.equal(lines(off), 0);
  assert.equal(off.text, on.text);
  assert.ok(off.draw.length);
  B.pick('', '');
});
test('안내를 꺼도 격자가 켜져 있으면 보통 격자를 그린다', () => {
  const o = run({ guide: false });
  assert.equal(o.draw.length, 2);
  assert.equal(o.text, '');
  assert.deepEqual(texts(o), []);
  assert.deepEqual(run({ guide: false, grid: false }).draw, []);
});
test('더 확대할 수 없는 인물사진에서는 확대하라고 하지 않는다', () => {
  const at = (high, zoom) => run({ high, zoom, low: 1, before: () => B.pick('free', 'close') });
  assert.equal(at(10, 1).zoom, 2);
  assert.equal(at(1, 1).zoom, 0);
  assert.doesNotMatch(at(1, 1).text, /확대/);
  B.pick('', '');
});

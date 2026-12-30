// 무엇이 보이는지 알아보고 (brain/detect/kinds.js) 상자, 장면, 구도로 이어지는지 본다
import test from 'node:test';
import assert from 'node:assert/strict';
import { B, run, texts, rough, read } from './lib/run.mjs';
const NAMES = [...read('brain/detect/kinds.js').split('export const KINDS')[1].split('\n};')[0].matchAll(/(\w+): \['/g)].map((m) => m[1]);
// [왼쪽, 위, 너비, 높이]
const see = (name, x, y, w, h, c = 0.9) => [x, y, w, h, c, NAMES.indexOf(name)];
const still = { steady: true, down: 4, roll: 0, aim: [0, 0, 0, 1], shake: 0.01, city: rough(180, 240), land: rough(120, 160) };
const go = (kinds, more = {}) => run({ ...still, n: 90, kinds, ...more });
const OUT = { outdoor: 0.8, tree: 0.6, grass: 0.5, land: 0.6 },
  HOUSE = { outdoor: 0.8, building: 0.8 },
  ROOM = { interior_room: 0.8, furniture: 0.5 };
test('이름은 61가지이고 모두 기준값이 있다', () => {
  assert.equal(NAMES.length, 61);
  const sure = read('brain/detect/sure.js');
  for (const n of NAMES) assert.match(sure, new RegExp(`\\b${n}: 0\\.\\d`), n);
});
test('알아본 것에 이름과 딱 맞는 상자를 붙인다', () => {
  const o = go([see('tree', 0.3, 0.35, 0.2, 0.3)], { place: OUT }),
    at = o.draw.find((d) => d.t === '주제 · 나무');
  assert.ok(at, texts(o).join());
  assert.equal(o.scene, 'land');
  const xs = o.draw.filter((d) => d.d).flatMap((d) => d.d.filter((_, i) => i % 2 === 0));
  assert.ok(xs.some((x) => Math.abs(x - 0.3 * 402) < 12), '왼쪽 변이 나무에 붙어야 한다: ' + xs.map(Math.round).join());
  assert.ok(xs.some((x) => Math.abs(x - 0.5 * 402) < 12), '오른쪽 변');
});
test('한 번 스쳐 본 것과 확신이 낮은 것은 믿지 않는다', () => {
  assert.ok(!texts(go((i) => (i === 21 ? [see('statue', 0.4, 0.3, 0.2, 0.4)] : []))).some((t) => t.includes('조각상')));
  assert.ok(!texts(go([see('statue', 0.4, 0.3, 0.2, 0.4, 0.2)])).some((t) => t.includes('조각상')));
});
test('구도를 정한 뒤에는 더 큰 것이 나타나도 주제를 바꾸지 않는다', () => {
  const tree = see('tree', 0.3, 0.35, 0.2, 0.3),
    o = run({ ...still, n: 150, place: OUT, kinds: (i) => (i < 80 ? [tree] : [tree, see('statue', 0.55, 0.2, 0.35, 0.6)]) });
  assert.ok(texts(o).includes('주제 · 나무'), texts(o).join());
});
test('살펴보는 중에는 이름이 비고, 정하면 구도 이름이 나온다', () => {
  assert.equal(run({ ...still, n: 10, place: OUT }).title, '');
  const o = go([see('tree', 0.3, 0.35, 0.2, 0.3)], { place: OUT });
  assert.ok(o.title);
  assert.equal(o.title, o.example.title);
  assert.equal(run({ ...still, n: 90, place: OUT, guide: false }).title, '');
});
test('무엇이 보이는지에 따라 구도가 달라진다', () => {
  const key = (kinds, place) => go(kinds, { place }).example.key;
  const seen = {
    문: key([see('door', 0.35, 0.3, 0.25, 0.5)], HOUSE),
    '화면을 채운 건물': key([see('building', 0, 0, 1, 0.97)], HOUSE),
    '건물 앞 나무': key([see('building', 0.05, 0.2, 0.9, 0.6), see('tree', 0.6, 0.4, 0.2, 0.4)], { outdoor: 0.8, building: 0.6, tree: 0.6 }),
    '의자 하나': key([see('chair', 0.4, 0.5, 0.2, 0.35)], ROOM),
    '켜진 촛불': key([see('candle', 0.4, 0.4, 0.1, 0.25)], ROOM),
    고양이: key([see('cat', 0.3, 0.45, 0.35, 0.3)], ROOM),
    '나란한 풍선': key([0.05, 0.3, 0.55, 0.8].map((x) => see('balloon', x, 0.4, 0.14, 0.2)), {}),
    '큰 꽃': key([see('flower', 0.25, 0.3, 0.5, 0.45)], {}),
    조각상: key([see('statue', 0.35, 0.2, 0.3, 0.6)], {}),
  };
  assert.equal(seen['문'], 'city-door');
  assert.equal(seen['화면을 채운 건물'], 'city-wide');
  assert.equal(seen['건물 앞 나무'], 'mix-tree');
  assert.equal(seen['의자 하나'], 'room-empty');
  assert.equal(seen['켜진 촛불'], 'room-glow');
  assert.equal(seen['고양이'], 'room-pet');
  assert.equal(seen['나란한 풍선'], 'free-repeat');
  assert.equal(seen['큰 꽃'], 'free-close');
  assert.equal(seen['조각상'], 'free-center');
});
test('카페에서는 음식도 물건으로 본다', () => {
  const o = go([see('food', 0.3, 0.4, 0.35, 0.3)], { place: ROOM });
  assert.equal(o.scene, 'cafe');
  assert.ok(texts(o).some((t) => t.includes('음식')), texts(o).join());
});
test('사람 장면과 앞 카메라에서는 물건을 주제로 삼지 않는다', () => {
  B.begin('live', '');
  const o = go([see('statue', 0.35, 0.2, 0.3, 0.6)], { front: true });
  assert.equal(o.scene, 'selfie');
  assert.ok(!texts(o).some((t) => t.includes('조각상')));
});
test('바깥이라도 동물이나 탈것 하나가 크게 보이면 그것을 주인공으로 본다', () => {
  const o = go([see('dog', 0.25, 0.35, 0.45, 0.45)], { place: OUT });
  assert.equal(o.scene, 'free');
  assert.ok(texts(o).includes('주제 · 강아지'), texts(o).join());
  assert.equal(go([see('dog', 0.4, 0.6, 0.08, 0.06)], { place: OUT }).scene, 'land'); // 멀리 작게 보이면 풍경 그대로
});
test('인식이 깜빡이고 상자가 떨려도 정한 구도와 이름은 그대로다', () => {
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    names = new Set();
  B.pick('', 'auto');
  for (let i = 0; i < 40; i++) {
    const j = () => (r() - 0.5) * 0.04,
      o = run({ ...still, n: 10, start: 1000 + i * 1000, keep: i > 0, place: HOUSE,
        kinds: () => [r() < 0.6 && see('house', 0.2 + j(), 0.2 + j(), 0.5 + j(), 0.5 + j()), r() < 0.5 && see('tree', 0.7 + j(), 0.4, 0.2, 0.4 + j()), r() < 0.2 && see('car', r() * 0.6, 0.7, 0.2, 0.1)].filter(Boolean) });
    if (o.title) names.add(o.title);
  }
  assert.equal(names.size, 1, [...names].join());
});

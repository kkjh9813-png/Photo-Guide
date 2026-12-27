// 흔하지 않은 구도, 주제 찾기, 제안 검사
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLES } from '../brain/guide/examples.js';
import { STORIES } from '../brain/guide/stories.js';
import { EXTRA } from '../brain/guide/extra.js';
import { decide } from '../brain/detect/decide.js';
import { readPlace } from '../brain/detect/place.js';
import { ideas } from '../brain/guide/ideas.js';
import { needs } from '../brain/guide/ideas.js';
import { read, B, joints, sea, flat, rough, run, texts, cup } from './lib/run.mjs';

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
        const h = m.by === 'head' ? within(m.size) / 0.11 : within(m.size) / 0.95, at = { eye: 0.055, mid: 0.5, feet: 0.95 }[m.at];
        o.pose = joints(third(m.x ?? 'third'), m.y - h * at, h);
        if (m.by === 'head') for (const [i, k] of [[1, 1], [2, -1]]) o.pose[i][0] = o.pose[0][0] + (k * within(m.size)) / 3.9; // 얼굴이 크면 눈 사이도 넓다
        if (m.turned) for (const i of [3, 4]) o.pose[i][0] -= 0.25 * within(m.size);
        if (m.many) o.faces = Array.from({ length: m.many }, (_, i) => [0.5 + (i - m.many / 2) * 0.24, 0.3, 0.22, 0.22, 0.3, 0.3, 0]);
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
test('새 장면도 같은 화면이면 처음 고른 구도를 지킨다', () => {
  for (const scene of ['wild', 'view', 'mix']) {
    const seen = new Set();
    B.begin('live', '');
    B.pick(scene, 'auto');
    for (let i = 0; i < 5; i++) seen.add(run({ keep: true, start: 1000 + i * 20000, n: 40, land: rough(120, 160), pose: scene === 'wild' ? joints(0.4, 0.3, 0.4) : null }).example.key);
    assert.equal(seen.size, 1, scene + ' ' + [...seen]);
    B.pick('', 'auto');
  }
});

// 왼쪽 위 카드의 설명과 제안 (ideas.js)
test('모든 구도에 설명과 서로 다른 제안 세 가지가 있다', () => {
  for (const k of Object.keys(needs)) assert.ok(EXAMPLES[k], k);
  for (const k of Object.keys(EXAMPLES)) {
    const list = ideas(k);
    assert.equal(new Set(list.map((i) => i.key)).size, 3, k);
    assert.ok(list.every((i) => i.key !== k && i.key === i.scene + '-' + i.mode && EXAMPLES[i.key] && /(있으면|서면)$/.test(i.when)), k);
  }
  const words = Object.keys(EXAMPLES).flatMap((k) => ideas(k).map((i) => i.when));
  assert.ok(!words.some((w) => /undefined/.test(w)));
});
test('안내에 카드 내용이 함께 오고, 보이는 것이 있으면 그것부터 권한다', () => {
  let e = pickRun('wild', 'tiny', { pose: joints(0.33, 0.6, 0.2) }).example;
  assert.equal(e.tips.length, 3);
  assert.equal(e.ideas.length, 3);
  e = pickRun('land', 'sky', { place: { outdoor: 0.9, moon: 0.1, water_body: 0.9 }, n: 40 }).example;
  assert.equal(e.ideas[0].seen, true);
  assert.match(e.ideas[0].when, /물|강|길/);
  B.pick('', 'auto');
});
test('제안을 고르면 그 구도로 바뀐다', () => {
  const i = pickRun('land', 'sky', {}).example.ideas[2];
  assert.equal(i.scene, 'wild'); // 사람이 없는 풍경에서는 하나는 사람을 세우는 제안
  assert.match(i.when, /사람/);
  const o = pickRun(i.scene, i.mode, {});
  assert.equal(o.picked, 'wild');
  assert.equal(o.modes.find((m) => m.on).key, i.mode);
  B.pick('', 'auto');
});
test('카페의 새 구도는 가장 큰 물건을 주인공으로 쓰고, 빈 의자는 눌러야 한다', () => {
  const things = [cup(0.3, 0.3, 0.3, 0.3)];
  assert.match(pickRun('cafe', 'crop', { things }).text, /폰을/);
  assert.match(pickRun('cafe', 'seat', { things }).text, /빈 의자를 톡/);
  B.pick('', 'auto');
});
test('각도를 정해 둔 구도에서는 다른 각도 조언이 끼어들지 않는다', () => {
  const prow = pickRun('city', 'prow', { down: -30, city: rough(180, 240), before: () => B.tap(0.5, 0.4) });
  assert.doesNotMatch(prow.tip, /폰을 세우고 뒤로/);
  B.pick('', 'auto');
});
test('따르는 손과 바의 손은 잔이 보여도 눌러야 하고, 새 구도는 필요한 것을 알려 준다', () => {
  const things = [cup(0.3, 0.3, 0.3, 0.3)];
  assert.match(pickRun('cafe', 'pour', { things }).text, /따르는 곳을 톡/);
  assert.match(pickRun('cafe', 'bar', { things, zoom: 2 }).text, /일하는 손을 톡/);
  for (const [scene, list] of Object.entries(EXTRA)) for (const [key, m] of Object.entries(list)) assert.equal(needs[scene + '-' + key], m.need, key);
  B.pick('', 'auto');
});
test('안개가 보이면 안개 구도를 먼저 권한다', () => {
  const e = pickRun('wild', 'tiny', { pose: joints(0.33, 0.6, 0.2), place: { outdoor: 0.9, fog: 0.9 }, n: 40 }).example;
  assert.ok(e.ideas.some((i) => i.key === 'wild-fog' && i.seen), JSON.stringify(e.ideas));
  B.pick('', 'auto');
});

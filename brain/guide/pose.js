// 포즈 추천: 카메라에 사람이 보이면 왼쪽 위 그림을 눌러 여는 카드에, 지금 화면에 어울리는 포즈를 권한다
// 포즈 목록은 poses.js, 고른 포즈를 화면에 그리고 자세를 고쳐 주는 일은 posing.js
import { S, onReset } from '../state.js';
import { measure } from './person.js';
import { people } from './selfie.js';
import { mix, seenNow } from './ideas.js';
import { POSES } from './poses.js';
import { seats, table, lightFrom, sitting, held, side } from './posing.js';
export { POSES };
const STAY_MS = 2500, // 잠깐 놓쳐도 이만큼은 사람이 있는 것으로 본다
  FRESH_MS = 20000, // 이만큼 지나면 다른 포즈부터 권한다
  INSIDE = ['interior_room', 'interior_shop', 'furniture', 'couch', 'bed', 'dining table'],
  PARTS = ['몸', '팔', '다리', '시선'],
  SEEN = { stairs: '계단이', brick: '벽이', wall: '벽이', door: '문이', window: '창문이', curtain: '창가가', railing: '난간이', fence: '난간이', bridge: '다리가', balcony: '난간이', beach: '모래사장이', grass: '풀밭이', bedding: '침대가', sofa: '소파가', table: '테이블이' };
export const NAME = { chair: '의자', couch: '소파', bench: '벤치', bed: '침대' };
let who = null; // 가장 크게 보이는 사람 { m, l, at, n }
onReset((all) => {
  if (all) who = null;
});
const list = (t) => (t || '').split(' ');
// 관절을 살펴본 결과. 못 찾았으면 l이 null, 얼굴을 세지 않는 장면이면 faces가 null (그때는 count로 따로 센다)
export function meet(l, faces, now) {
  const m = measure(l, S.ar);
  if (m) who = { m, l, at: now, n: faces ? Math.max(1, people(faces, now)) : who?.n || 1 };
}
// 사람 수만 따로 셌을 때
export function count(faces, now) {
  if (who) who.n = Math.max(1, people(faces, now));
}
export const here = (now) => !!who && now >= who.at && now - who.at < STAY_MS;
export const person = (now) => (here(now) ? who : null);
const sizeOf = (m) => (S.scene === 'selfie' ? 'selfie' : m.full ? 'full' : m.head > 0.27 ? 'face' : 'half');
// 이 포즈로 앉을 수 있는 자리. 소파 앞 바닥은 소파나 침대가 보이면 된다
export const seatFor = (p, now) => {
  const want = p.sit === 'front' ? ['couch', 'bed'] : list(p.sit);
  return seats(now).find((s) => want.includes(s.key));
};
const ga = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가');
// 왜 이 포즈인지. 지금 화면에서 본 것만 적는다
function why(p, now) {
  const seat = p.sit && seatFor(p, now);
  if (seat) return `${side(seat.x)} ${ga(NAME[seat.key])} 보여요`;
  if (p.table && table(now)) return `${side(table(now).x)} 테이블이 보여요`;
  const got = (p.see || []).find((k) => SEEN[k] && seenNow([k]));
  return got ? `${SEEN[got]} 보여요` : '';
}
// 지금 사람에게 어울리는 포즈들. 앞의 셋이 먼저 보인다
export function poses(key, now) {
  if (S.view !== 'live' || !here(now)) return [];
  const fit = sizeOf(who.m),
    n = Math.min(3, who.n),
    mode = key.split('-')[1],
    turn = Math.floor(now / FRESH_MS),
    inside = seenNow(INSIDE),
    down = sitting(who.l),
    score = {};
  for (const [k, p] of Object.entries(POSES)) {
    if (p.n !== n || !list(p.fit).includes(fit)) continue;
    const seat = p.sit && seatFor(p, now),
      desk = p.table && table(now),
      ground = p.sit === 'ground',
      bare = p.sit && p.table && !desk && !seenNow(['table']); // 테이블이 없는데 팔을 얹으라고 하지 않는다
    score[k] =
      (bare ? -4 : seat ? 3 : 0) +
      (desk ? 1.5 : 0) +
      (p.see && !seat && !desk ? (seenNow(p.see) ? 2 : ground ? 0 : -3) : 0) +
      (p.out && inside ? -1.5 : 0) +
      (down === null ? 0 : down ? (p.sit ? 1 : -0.7) : 0) + // 이미 앉아 있으면 앉은 자세부터
      (p.film ? 0.6 : 0) +
      (list(p.go).includes(mode) ? 0.5 : 0) +
      mix(k + turn);
  }
  // 비슷한 자세만 이어지지 않게, 앞에 나온 것과 같은 자리를 쓰면 뒤로 미룬다
  const left = Object.keys(score),
    out = [],
    used = {},
    kind = (k) => (POSES[k].sit && seatFor(POSES[k], now)?.key) || list(POSES[k].sit)[0] || POSES[k].on || '';
  while (left.length && out.length < 9) {
    const val = (k) => score[k] - (kind(k) ? [0, 1, 5, 6][Math.min(3, used[kind(k)] || 0)] : 0);
    left.sort((a, b) => val(b) - val(a));
    const k = left.shift();
    used[kind(k)] = (used[kind(k)] || 0) + 1;
    out.push(k);
  }
  return out.map((k) => {
    const p = POSES[k];
    return {
      key: 'pose-' + k,
      title: p.name,
      text: p.text,
      why: why(p, now),
      how: PARTS.map((name, i) => ({ name, text: p.how[i] })).filter((h) => h.text),
      on: held() === k,
    };
  });
}
// 카드 위쪽에 한 줄로 적는, 지금 화면에서 본 것
export function scenery(now) {
  if (S.view !== 'live' || !here(now)) return '';
  const got = seats(now).slice(0, 2).map((s) => `${side(s.x)} ${NAME[s.key]}`),
    desk = table(now),
    other = ['stairs', 'window', 'brick', 'railing', 'fence', 'grass', 'beach'].find((k) => seenNow([k])),
    light = lightFrom();
  if (desk && got.length < 2) got.push(`${side(desk.x)} 테이블`);
  if (other && got.length < 3) got.push(SEEN[other].slice(0, -1));
  if (light) got.push(`${light < 0 ? '왼쪽' : '오른쪽'}에서 오는 빛`);
  return got.join(' · ');
}

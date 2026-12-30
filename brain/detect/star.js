// 화면에서 눈에 띄는 것을 스스로 찾아 사진의 주제로 삼는다. 아이폰이 찾은 상자와 이름표를 쓰고, 찾은 뒤에는 무늬를 따라간다
import { S } from '../state.js';
import { mark, follow } from './lines.js';
import { snug } from './snug.js';
import { prime, refine } from './kinds.js';
const SURE = 0.4, // 이보다 확신이 낮은 상자는 버린다
  AREA = [0.012, 0.62], // 너무 작거나 화면을 다 채우는 것은 주제로 보지 않는다
  TELL_MS = 5000;
// 앞에 있는 것이 먼저다
const NAMES = {
  statue: '조각상', lighthouse: '등대', chandelier: '샹들리에', windmill: '풍차', waterfall: '폭포', fountain: '분수', bridge: '다리', clock_tower: '시계탑',
  cat: '고양이', dog: '강아지', bird: '새', animal: '동물', flower: '꽃', palm_tree: '야자수', tree: '나무', mushroom: '버섯', boat: '배', bicycle: '자전거', automobile: '자동차',
  umbrella: '우산', lamppost: '가로등', lamp: '조명', street_sign: '표지판', stairs: '계단', arch: '아치', skyscraper: '빌딩', building: '건물', bench: '벤치', chair: '의자', sofa: '소파',
  sun: '해', moon: '달', mountain: '산', rocks: '바위', door: '문', window: '창문', leaf: '잎', foliage: '나뭇잎', shrub: '덤불',
};
const nameOf = (tags) => NAMES[Object.keys(NAMES).find((k) => (tags?.[k] || 0) >= 0.3)] || '';
// 아이폰이 찾은 상자는 넉넉해서 화면 f의 무늬에 맞춰 조인다
export function offer(q, now, f) {
  const best = q.boxes
    .filter(([, , w, h, c]) => c >= SURE && w * h >= AREA[0] && w * h <= AREA[1])
    .sort((a, b) => b[4] - a[4])[0];
  if (!best) return;
  const [bx, by, bw, bh] = best,
    wide = { x: bx + bw / 2, y: by + bh / 2, w: bw, h: bh },
    { x, y, w, h } = f ? snug(f, wide) : wide,
    next = { x, y, w, h, name: nameOf(q.tags), at: now, k: null, off: 0 },
    old = S.star;
  if (old?.kind) return; // 무엇인지까지 알아낸 것이 먼저다
  if (!old) S.star = next;
  else if (Math.hypot(next.x - old.x, next.y - old.y) < 0.2) Object.assign(old, { w, h, name: next.name || old.name, off: 0 });
  else if (!S.lock && ++old.off >= 3) S.star = next; // 세 번 이어서 다른 곳을 가리킬 때만 바꾼다
}
const RARE = new Set(['폭포', '다리', '샹들리에', '풍차', '아치', '해', '달', '산', '바위', '길 끝']), // kinds.js가 모르는 것
  CLEAR = 0.22, // 이만큼은 주제다워야 스스로 찾은 것으로 삼는다
  KEEP = 1.25; // 지금 주제보다 이만큼 더 뚜렷해야 바꾼다
const take = (p) => (S.star = { ...p, at: S.now, k: null, off: 0 });
// 알아본 것 가운데 가장 주제다운 것을 주제로 삼는다. 구도를 정한 뒤에는 바꾸지 않고 상자만 다시 맞춘다
export function settle() {
  if (S.marks.length) return;
  const s = S.star,
    same = s && refine(s);
  if (same) {
    const k = S.view === 'live' && s.kind ? 0.35 : 1,
      gone = Math.hypot(same.x - s.x, same.y - s.y) > 0.012;
    for (const p of ['x', 'y', 'w', 'h']) s[p] += (same[p] - s[p]) * k;
    Object.assign(s, { name: same.name, like: same.like, kind: same.kind, worth: same.worth });
    if (gone) s.k = null; // 옮긴 자리의 무늬를 새로 따라간다
  }
  if (S.lock) return;
  const top = prime();
  if (!top || top.worth < CLEAR || (s && RARE.has(s.name))) return;
  if (!s || !s.kind || (!same && s.off++ > 2) || top.worth > (s.worth || 0) * KEEP) take(top);
}
// 이 이름들이 필요한 구도에 쓸 주제. 지금 주제가 맞으면 그것, 아니면 화면에 보이는 맞는 것
export const suits = (names, star) => names === true || (!!star && !!names && (names.includes(star.name) || !!star.like?.some((n) => names.includes(n))));
export function suit(names) {
  if (!names || names === true || suits(names, S.star)) return suits(names, S.star) ? S.star : null;
  const p = prime(names) || names.map((n) => S.found[n]).find((o) => o && S.now - o.at < 4000);
  if (p && S.lock) return take(p); // 정한 뒤에는 이것을 따라간다
  return p || null;
}
// 화면이 움직인 만큼 따라간다
export function track(f) {
  const s = S.star;
  if (!s || S.marks.length) return;
  if (!s.k || s.k.w !== f.w || S.view !== 'live') s.k = Object.assign(mark(f, s.x, s.y), { w: f.w });
  else follow(f, s.k);
  if (s.k.lost > 8 || s.k.x < 0 || s.k.x > 1 || s.k.y < 0 || s.k.y > 1) S.star = null;
  else Object.assign(s, { x: s.k.x, y: s.k.y });
}
export const starBox = (s) => ({ left: s.x - s.w / 2, right: s.x + s.w / 2, top: s.y - s.h / 2, bottom: s.y + s.h / 2, name: s.name ? '주제 · ' + s.name : '주제' });
export function tell(a, now) {
  if (!a.star || !S.star || S.view !== 'live' || now - S.star.at > TELL_MS) return a;
  const n = S.star.name;
  return { ...a, tip: `${n ? `눈에 띄는 ${n}` : '눈에 띄는 곳'}에 표시했어요. 다른 곳을 누르면 바뀌어요` };
}

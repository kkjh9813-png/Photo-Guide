// 자동일 때 같은 구도만 나오지 않게, 한 장 찍을 때마다 아직 권하지 않은 구도로 넘어간다
import { S, withPeople } from '../state.js';
const TELL_MS = 6000; // 새 구도 이름을 보여 주는 시간
let toldAt = 0;
export function forgetAuto() {
  S.used = [];
  S.hold = null;
  toldAt = 0;
}
// list의 첫 번째는 지금 화면에 가장 어울리는 구도다. 한 번 권한 구도는 다음 사진을 찍을 때까지 그대로 둔다
// strict면 화면이 바뀌어 list에서 빠진 구도(물건 수가 달라졌을 때)는 버리고 새로 고른다
export function nextAuto(list, strict) {
  if (S.view === 'still' || !S.used.length) return list[0];
  if (S.hold && (!strict || list.includes(S.hold))) return S.hold;
  S.hold = null;
  toldAt = 0;
  if (list[0] === 'auto' && list.length === 1) return 'auto'; // 아직 찾은 것이 없다
  const k = list.find((v) => !S.used.includes(v));
  if (!k) {
    S.used = []; // 모두 권했으면 처음부터 다시
    return list[0];
  }
  return (S.hold = k);
}
// 한 장 찍었을 때
export function shot() {
  if (!S.guide || S.view !== 'live' || S.mode !== 'auto' || !S.settled || !S.last) return false;
  if (S.last.raw && (withPeople(S.scene) || S.scene === 'cafe')) return false; // 아직 주인공을 못 찾았다
  S.used.push(S.last.use || S.hold || S.last.kind || 'auto');
  S.hold = S.autoMode = null;
  S.st = {};
  toldAt = 0;
  return true;
}
// 새 구도를 권하기 시작할 때 이름을 알려 준다
export function announce(a, name, now) {
  if (S.view !== 'live' || S.mode !== 'auto' || !S.hold) return a;
  toldAt ||= now;
  return now - toldAt < TELL_MS ? { ...a, tip: `이번엔 '${name}' 구도로 찍어보세요` } : a;
}

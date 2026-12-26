// 살펴본 신호로 장면 고르기. now는 지금 장면이며, 경계에서 왔다 갔다 하지 않게 조금 유리하게 본다
export function decide(e, now) {
  const p = e.person || 0,
    c = e.cafe || 0,
    v = e.vert || 0,
    h = e.hor || 0,
    k = (s) => (s === now ? 0.75 : 1);
  if (p >= 0.12 && !(c >= 0.4 && p < 0.3 * k('person'))) return 'person';
  if (c >= 0.4 * k('cafe')) return 'cafe';
  const city =
      !(e.indoor && !e.top) && (v >= 0.9 * k('city') || (e.top && (e.loose || 0) >= 0.5 * k('city'))),
    land = !(e.indoor && !e.top) && h >= 0.45 * k('land');
  if (city && land) return h > 0.8 && v < 2.5 ? 'land' : 'city';
  return city ? 'city' : land ? 'land' : 'free';
}

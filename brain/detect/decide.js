// 살펴본 신호로 장면 고르기. now는 지금 장면이며, 경계에서 왔다 갔다 하지 않게 조금 유리하게 본다
export function decide(e, now) {
  const p = e.person || 0,
    c = e.cafe || 0,
    v = e.vert || 0,
    h = e.hor || 0,
    k = (s) => (s === now ? 0.75 : 1);
  if (p >= 0.12 && !(c >= 0.4 && p < 0.3 * k('person'))) {
    // 사람이 화면을 꽉 채우지 않고 둘레가 뚜렷하면 배경과 함께 찍는 장면으로 본다
    const u = e.urban || 0,
      n = e.nature || 0;
    if (p < 0.95 && Math.max(u / k('urban'), n / k('wild')) >= 0.35) return u / k('urban') >= n / k('wild') ? 'urban' : 'wild';
    return 'person';
  }
  if (c >= 0.4 * k('cafe')) return 'cafe';
  // 문틀과 창틀도 곧은 선이라 선만 보면 실내가 건물로 보인다. 사진 분류의 단서를 먼저 본다
  const known = e.inside !== undefined;
  if (known) {
    if (e.inside >= 0.15 * k('room') && e.inside > e.outside * k('room')) return 'room';
    if (e.thing >= 0.5 * k('free')) return 'free'; // 동물, 탈것, 시계 같은 것 하나가 크게 보이면 풍경보다 그것이 주인공이다
    if (e.outside < 0.08) return v >= 0.9 * k('room') ? 'room' : 'free'; // 바깥이라는 단서가 전혀 없다
    if (e.urban >= 0.3 * k('mix') && e.nature >= 0.3 * k('mix')) return 'mix';
    if (e.street >= 0.45 * k('view')) return 'view';
    if (e.building >= 0.6 * k('city')) return 'city';
    if (e.urban >= 0.45 * k('view')) return 'view';
    if (e.nature >= 0.45 * k('land') && e.urban < 0.2) return 'land';
  } else if (e.furniture) return 'room';
  const inner = !known && e.indoor && !e.top,
    city = !inner && (v >= 0.9 * k('city') || (e.top && (e.loose || 0) >= 0.5 * k('city'))),
    land = !inner && h >= 0.45 * k('land');
  if (city && land) return h > 0.8 && v < 2.5 ? 'land' : 'city';
  return city ? 'city' : land ? 'land' : 'free';
}

// 장면 자동 인식: 사람, 물건, 바깥 풍경을 번갈아 살펴보고 장면을 바꾼다
import { S, resetGuide } from '../state.js';
import { SCENE_SWITCH_MS } from '../config.js';
import { FOOD, THINGS, INDOOR } from '../guide/cafe.js';
import { measure } from '../guide/person.js';
import { area, read } from './lines.js';
import { decide } from './decide.js';
import { work, ratio, shrink } from './frame.js';
import { sense, has, allReady, status } from './models.js';
import { drawModes } from '../ui/modes.js';
let seen = {},
  tick = 0,
  turn = 0,
  want = '',
  wantAt = 0;
const SEES = { pose: 'person', things: 'cafe', out: 'hor' },
  PROBES = Object.keys(SEES),
  HOME = { person: 'pose', cafe: 'things' };
export const note = {
  pose(r) {
    const m = measure(r.landmarks[0], ratio());
    seen.person = m ? m.h : 0;
  },
  things(r) {
    const a = work.width * work.height;
    seen.cafe = 0;
    seen.indoor = r.detections.some((d) => INDOOR.has(d.categories[0].categoryName));
    for (const d of r.detections) {
      const c = d.categories[0],
        b = d.boundingBox;
      if (FOOD.has(c.categoryName) && c.score >= 0.4 && b.width * b.height > a * 0.008) seen.cafe += c.score;
      else if (c.categoryName === 'dining table' && c.score >= 0.5) seen.cafe += 0.5;
    }
    r.detections = r.detections.filter((d) => THINGS[d.categories[0].categoryName]);
  },
  out() {
    const c = read(...shrink(area.city), true),
      l = read(...shrink(area.land), false);
    seen.vert = c.roll === null ? 0 : c.vert;
    seen.loose = c.vert;
    seen.top = !!c.top;
    seen.hor = l.horizon?.sure || 0;
  },
};
async function probe(k) {
  if (k === 'out') note.out();
  else if (has(k)) note[k](await sense(k, work));
}
export function forget() {
  seen = {};
  want = '';
  S.settled = false;
}
function change(s) {
  if (s === S.scene) return;
  S.scene = s;
  S.mode = 'auto';
  resetGuide();
  drawModes();
}
function choose(now) {
  if (S.marks.length || S.taps.length) return; // 직접 누른 곳이 있으면 장면을 바꾸지 않는다
  if (!S.settled) {
    if (!allReady() && !status.broken) return;
    if (PROBES.some((k) => (k === 'out' || has(k)) && seen[SEES[k]] === undefined)) return;
    S.settled = true;
    change(decide(seen, S.scene));
    return;
  }
  const s = decide(seen, S.scene);
  if (s === S.scene) {
    want = '';
    return;
  }
  if (s !== want) {
    want = s;
    wantAt = now;
    return;
  }
  if (now - wantAt > SCENE_SWITCH_MS) {
    want = '';
    change(s);
  }
}
export async function watch() {
  // 카메라 화면에서 조금씩
  const calm = S.scene === 'person' ? seen.person : S.scene === 'cafe' ? seen.cafe : S.scene !== 'free',
    every = !S.settled ? 1 : calm ? 3 : 2;
  if (++tick % every === 0) {
    const L = PROBES.filter((k) => (k === 'out' || has(k)) && k !== HOME[S.scene]);
    await probe(L[turn++ % L.length]);
  }
  choose(performance.now());
}
export async function once() {
  seen = {};
  for (const p of PROBES) await probe(p);
  return decide(seen, '');
} // 사진 한 장을 한 번에

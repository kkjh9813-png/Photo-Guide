// 물건 인식 결과 정리. NAMES 순서는 Things.mlpackage 모델과 같아야 하므로 바꾸지 않는다
import { THING_SCORE } from '../config.js';
export const NAMES = ["cup", "wine glass", "bottle", "bowl", "cake", "donut", "sandwich", "pizza", "hot dog", "apple", "orange", "banana", "vase", "potted plant", "book", "cell phone", "laptop", "teddy bear", "keyboard", "mouse", "tv", "remote", "chair", "couch", "bed", "refrigerator", "microwave", "dining table", "handbag", "backpack", "umbrella", "bicycle", "bench", "dog", "cat", "boat"];
// 모델이 준 [x, y, 너비, 높이, 점수, 번호] 목록에서 겹친 것을 지운다
export function readThings(raw) {
  const out = [];
  for (const [x, y, w, h, score, i] of [...raw].sort((a, b) => b[4] - a[4])) {
    if (score < THING_SCORE || out.length >= 12) break;
    const L = Math.max(0, x),
      T = Math.max(0, y),
      d = { key: NAMES[i], score, x: L, y: T, w: Math.min(1, x + w) - L, h: Math.min(1, y + h) - T };
    if (d.w <= 0 || d.h <= 0) continue;
    const hit = out.some((o) => {
      const a = Math.max(0, Math.min(o.x + o.w, d.x + d.w) - Math.max(o.x, d.x)),
        b = Math.max(0, Math.min(o.y + o.h, d.y + d.h) - Math.max(o.y, d.y));
      return (a * b) / (o.w * o.h + d.w * d.h - a * b) > 0.5;
    });
    if (!hit) out.push(d);
  }
  return out;
}

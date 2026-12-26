// 지금 살펴볼 그림 한 장. 카메라 화면이나 고른 사진을 작게 줄여 담아 둔다
import { S } from '../state.js';
import { ANALYZE_WIDTH } from '../config.js';
import { crop } from '../camera/camera.js';
export const work = document.createElement('canvas');
const wx = work.getContext('2d', { willReadFrequently: true }),
  tiny = document.createElement('canvas'),
  tx = tiny.getContext('2d', { willReadFrequently: true });
export const ratio = () => work.width / work.height;
export const fromCamera = () => crop(work, wx, ANALYZE_WIDTH);
export function fromImage(img) {
  const k = Math.min(1, 768 / Math.max(img.naturalWidth, img.naturalHeight));
  work.width = img.naturalWidth * k;
  work.height = img.naturalHeight * k;
  wx.drawImage(img, 0, 0, work.width, work.height);
}
export function shrink(area) {
  const r = ratio();
  tiny.width = Math.round(Math.sqrt(area * r));
  tiny.height = Math.round(area / tiny.width);
  tx.imageSmoothingQuality = 'high';
  tx.drawImage(work, 0, 0, tiny.width, tiny.height);
  return [tx.getImageData(0, 0, tiny.width, tiny.height).data, tiny.width, tiny.height];
}
export function wipe() {
  work.width = work.height = tiny.width = tiny.height = 1;
}

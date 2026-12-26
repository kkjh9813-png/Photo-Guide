// 사진 내보내기. 사용자가 버튼을 누르고 공유 창에서 고를 때만 사진이 나간다
import { S } from '../state.js';
import { say } from '../ui/message.js';
export const canShare = (() => {
  try {
    return !!navigator.canShare?.({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] });
  } catch {
    return false;
  }
})();
const file = (s) =>
  new File([s.blob], 'photo-guide-' + (s.id || Date.now()) + '.jpg', { type: 'image/jpeg' });
export async function save(list) {
  if (!list.length) return false;
  if (canShare) {
    try {
      await navigator.share({ files: list.map(file) });
      return true;
    } catch (e) {
      if (e.name !== 'AbortError') {
        console.warn(e.name);
        say('공유 창을 열지 못했어요', '잠시 뒤 다시 눌러주세요');
      }
      return false;
    }
  }
  for (const s of list) {
    const a = document.createElement('a');
    a.href = s.url;
    a.download = file(s).name;
    a.click();
  }
  return true;
}
const WHAT = {
  person: '인물 사진',
  cafe: '카페의 음료와 디저트 사진',
  land: '풍경 사진',
  city: '건물과 도시 사진',
  free: '제가 찍은 사진',
};
export async function askClaude(s) {
  const text = `${WHAT[S.scene]}이에요. 폰으로 다시 찍는다면 무엇을 바꾸면 좋을지, 지금 바로 할 수 있는 행동 3가지를 효과가 큰 순서로 짧게 알려주세요. 서는 위치, 폰 높이와 각도, 빛, 배경 정리를 봐주세요.${S.scene === 'cafe' ? ' 컵과 접시를 어디로 옮기면 좋을지도 알려주세요.' : ''}`;
  navigator.clipboard?.writeText(text).catch(() => {});
  try {
    await navigator.share({ files: [file(s)], text });
  } catch (e) {
    if (e.name !== 'AbortError') {
      console.warn(e.name);
      say('공유 창을 열지 못했어요', '사진을 저장한 뒤 Claude 앱에 올려주세요');
    }
  }
}
// 고른 사진을 다시 그려 촬영 위치(GPS), 시각, 기기 이름 같은 숨은 정보를 없앤다
export async function strip(blob) {
  const url = URL.createObjectURL(blob),
    img = new Image();
  img.src = url;
  try {
    await img.decode();
    const k = Math.min(1, 4096 / Math.max(img.naturalWidth, img.naturalHeight)),
      c = document.createElement('canvas');
    c.width = img.naturalWidth * k;
    c.height = img.naturalHeight * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) =>
      c.toBlob(
        (b) => {
          c.width = c.height = 1;
          ok(b);
        },
        'image/jpeg',
        0.93,
      ),
    );
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

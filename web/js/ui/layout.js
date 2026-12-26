// 어떤 화면에서 무엇을 보일지
import { S } from '../state.js';
import { $, show } from '../dom.js';
import { aspect } from '../camera/camera.js';
import { shots } from '../album/album.js';
import { canShare } from '../album/share.js';
export function layout() {
  const start = S.view === 'start',
    live = S.view === 'live',
    still = S.view === 'still',
    frame = $('frame');
  show('demo', start);
  show('cam', live);
  show('still', still);
  show('over', !start);
  show('start', start);
  show('shoot', live);
  show('album', still);
  show('zoom', live);
  show('guide', live);
  show('back', still);
  show('pick', !still);
  show('all', still && shots.length > 1);
  show('ask', canShare);
  show('del', still && !!S.open?.id);
  show('clear', still && shots.length > 1);
  show('wipe', S.marks.length > 0 && !start);
  if (!still) frame.style.setProperty('--ar', live ? aspect() : 0.75);
  $('main').classList.toggle('up', !still || +frame.style.getPropertyValue('--ar') < 0.9);
}

// 구도 고르는 줄 (자동, 삼분할, 중앙 …)
import { S, resetGuide } from '../state.js';
import { $ } from '../dom.js';
import { SCENES } from '../guide/index.js';
import { draw } from './overlay.js';
export function drawModes() {
  const M = SCENES[S.scene].modes,
    box = $('modes');
  box.innerHTML = Object.entries(M)
    .map(
      ([k, m]) =>
        `<button data-m="${k}" aria-pressed="${k === S.mode}">${k === 'auto' && S.mode === 'auto' && S.autoMode ? '자동(' + M[S.autoMode].name + ')' : m.name}</button>`,
    )
    .join('');
  const b = box.querySelector('[aria-pressed=true]');
  if (!b) return;
  box.scrollTop = b.offsetTop + b.offsetHeight / 2 - box.clientHeight / 2;
  box.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - box.clientWidth / 2;
}
export function setupModes() {
  $('modes').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    S.mode = b.dataset.m;
    resetGuide();
    drawModes();
    draw(null);
  };
}

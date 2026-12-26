// 화면 요소를 짧게 부르는 도구
export const $ = (id) => document.getElementById(id);
export const show = (id, on) => $(id).toggleAttribute('hidden', !on);

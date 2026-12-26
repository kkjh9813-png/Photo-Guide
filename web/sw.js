// 인터넷 없이도 열리게 앱 파일을 폰에 보관한다. 사진은 여기에 담지 않는다.
// 앱 파일은 인터넷이 되면 늘 새로 받으므로 고친 뒤 숫자를 바꿀 필요가 없다.
// vendor나 models 폴더의 큰 파일을 바꿨을 때만 BIG 끝 숫자를 올린다. 파일을 추가하면 SHELL에도 넣는다.
const APP = 'pg-app',
  BIG = 'pg-big-2';
const SHELL = [
  './',
  './css/album.css',
  './css/arrow.css',
  './css/base.css',
  './css/camera.css',
  './css/exposure.css',
  './css/landscape.css',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './js/album/album.js',
  './js/album/share.js',
  './js/album/storage.js',
  './js/app.js',
  './js/camera/camera.js',
  './js/camera/exposure.js',
  './js/camera/live.js',
  './js/camera/rotate.js',
  './js/config.js',
  './js/detect/decide.js',
  './js/detect/frame.js',
  './js/detect/lines.js',
  './js/detect/look.js',
  './js/detect/models.js',
  './js/detect/scene.js',
  './js/dom.js',
  './js/guide/building.js',
  './js/guide/cafe.js',
  './js/guide/common.js',
  './js/guide/free.js',
  './js/guide/index.js',
  './js/guide/landscape.js',
  './js/guide/person.js',
  './js/state.js',
  './js/ui/arrow.js',
  './js/ui/layout.js',
  './js/ui/marks.js',
  './js/ui/message.js',
  './js/ui/modes.js',
  './js/ui/overlay.js',
  './js/ui/touch.js',
  './js/ui/zoom.js',
  './manifest.webmanifest',
];
const HEAVY = [
  './vendor/vision.js',
  './vendor/wasm.js',
  './vendor/vision.wasm',
  './models/pose.json',
  './models/things.json',
];
let offline = false;
const fill = async (name, list, fresh) => {
  const c = await caches.open(name);
  for (const u of list)
    if (fresh || !(await c.match(u))) await c.add(new Request(u, fresh ? { cache: 'reload' } : {}));
};
self.addEventListener('install', (e) => e.waitUntil(fill(APP, SHELL, true).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((n) => n !== APP && n !== BIG).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
  fill(BIG, HEAVY).catch(() => {});
});
const get = async (req, ms) => {
  const stop = new AbortController(),
    t = setTimeout(() => stop.abort(), ms);
  try {
    return await fetch(req, { signal: stop.signal, cache: 'no-cache' });
  } finally {
    clearTimeout(t);
  }
};
const store = (e, name, key, r) => {
  if (r.status === 200 && !r.redirected) {
    const k = r.clone();
    e.waitUntil(caches.open(name).then((c) => c.put(key, k)));
  }
  return r;
};
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (HEAVY.some((h) => u.pathname.endsWith(h.slice(1))))
    return e.respondWith(
      caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => store(e, BIG, e.request, r))),
    );
  if (e.request.mode === 'navigate')
    return e.respondWith(
      get(u.href, 3000)
        .then((r) => {
          offline = false;
          return store(e, APP, './', r);
        })
        .catch(() => {
          offline = true;
          return caches.match('./');
        }),
    );
  const saved = () => caches.match(e.request);
  e.respondWith(
    offline
      ? saved().then((hit) => hit || fetch(e.request))
      : get(e.request, 6000)
          .then((r) => store(e, APP, e.request, r))
          .catch(async () => (await saved()) || Response.error()),
  );
});

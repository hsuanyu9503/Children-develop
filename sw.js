// 離線快取：頁面以網路版本優先，圖卡以已儲存的版本優先。
// 替換同檔名的圖片時，請把 IMG 的版本號加一，並同步修改 index.html 的 IMG_CACHE。
const PAGE = 'childdev-page-v1', IMG = 'childdev-img-v1', WAIT = 4000;
const HOME = new URL('./', self.registration.scope).href;

self.addEventListener('install', ev => {
  self.skipWaiting();
  ev.waitUntil(caches.open(PAGE).then(c => c.add(HOME)).catch(() => {}));
});
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('childdev-') && k !== PAGE && k !== IMG) await caches.delete(k);
  await self.clients.claim();
})()));

async function save(name, key, res) {
  try { await (await caches.open(name)).put(key, res); } catch (err) { /* 空間不足時略過儲存 */ }
}
async function image(ev) {
  const hit = await caches.match(ev.request.url, { cacheName: IMG });
  if (hit) return hit;
  const res = await fetch(ev.request);
  if (res.status === 200) ev.waitUntil(save(IMG, ev.request.url, res.clone()));
  return res;
}
async function page(ev) {
  const net = fetch(ev.request).then(res => {
    if (res.status === 200) ev.waitUntil(save(PAGE, HOME, res.clone()));
    return res;
  });
  ev.waitUntil(net.catch(() => {}));
  const old = await caches.match(HOME, { cacheName: PAGE });
  if (!old) return net;
  const late = new Promise(done => setTimeout(done, WAIT, old));
  return Promise.race([net.catch(() => old), late]);
}
self.addEventListener('fetch', ev => {
  const url = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || url.origin !== location.origin) return;
  const path = url.href.split(/[?#]/)[0];
  if (path.startsWith(HOME + 'assets/')) ev.respondWith(image(ev));
  else if (ev.request.mode === 'navigate' && (path === HOME || path === HOME + 'index.html')) ev.respondWith(page(ev));
});

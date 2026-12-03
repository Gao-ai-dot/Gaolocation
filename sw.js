'use strict';
// 版本号升级，解决旧缓存卡死白屏，每次改sw都要加版本号
const CACHE = 'location-share-shell-v4';
const SHELL = ['./', './index.html', './manifest.json'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// 【修复iOS白屏关键点】把respondWith放最外层同步调用，不嵌套then链式，修复WebKit bug
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

// 最外层直接调用respondWith，不要放在.then()内部，修复iOS PWA白屏
event.respondWith((async () => {
  let cached = await caches.match(request);
  if(cached) return cached;
  try {
    const resp = await fetch(request);
    if (resp.ok && (url.pathname.endsWith('/') || /\.(html|json)$/.test(url.pathname))) {
      const copy = resp.clone();
      const cache = await caches.open(CACHE);
      cache.put(request, copy);
    }
    return resp;
  } catch(err) {
    // 网络失败强制兜底返回index.html，防止白屏
    return await caches.match('./index.html');
  }
})());

});

// 설치(홈 화면 추가) 가능하게 하는 간단한 서비스워커: 항상 새 파일을 먼저 받고, 오프라인이면 저장본을 써요.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith('http')) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open('v1').then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

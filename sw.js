const CACHE_NAME = 'rpg-master-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// Установка Service Worker и кэширование статики
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

// Активация и удаление старых кэшей (если версия изменится)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Стратегия: Сначала кэш, затем сеть. Для внешних CDN скриптов — кэширование на лету.
self.addEventListener('fetch', (event) => {
  // Игнорируем запросы, не относящиеся к HTTP/HTTPS
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        // Проверяем валидность ответа перед кэшированием
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
            // Кэшируем также внешние "opaque" ответы (например с esm.sh или unpkg)
            if (networkResponse && networkResponse.type === 'opaque') {
                const responseToCache = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseToCache));
            }
            return networkResponse;
        }

        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });

        return networkResponse;
      }).catch(() => {
        // Фолбэк при обрыве сети
        return new Response("Вы находитесь в оффлайне, а этот ресурс не закэширован.");
      });
    })
  );
});

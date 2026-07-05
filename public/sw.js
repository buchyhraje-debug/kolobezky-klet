// Verze 12 - Oprava chrome-extension, klonování a offline POST ukládání + bypass pro DevTunnels a PDF stahování
const CACHE_NAME = 'klet-cache-v12';
const MAP_CACHE_NAME = 'klet-map-tiles-v1';

const urlsToCache = [
  '/',
  '/login.html',
  '/css/style.css',
  '/js/app.js',          
  '/js/state.js',        
  '/js/utils.js',
  '/js/api.js',
  '/js/scanner.js',
  '/js/orders.js',
  '/js/planning.js',
  '/js/matrix.js',
  '/js/attendance.js',
  '/js/admin.js',
  '/js/dashboard.js',
  '/js/finance.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME && cache !== MAP_CACHE_NAME) {
            console.log('[Service Worker] Odstraňuji starou cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  
  // Odfiltrujeme vše, co není HTTP/HTTPS a obejdeme DevTunnels redirecty auth/github
  if (!url.protocol.startsWith('http') || url.hostname.includes('visualstudio.com')) {
      return;
  }

  // Ignorování mapových dlaždic
  if (url.origin === 'https://api.mapy.cz' || url.hostname.includes('maptiles')) {
      return;
  }

  // API požadavky
  if (url.pathname.startsWith('/api/')) {
      // Ignorovat SSE a stahování PDF (Faktury a Smlouvy), necháme na nativním prohlížeči
      if (url.pathname.includes('/sse') || url.pathname.includes('/stream') || url.pathname.includes('/faktura') || url.pathname.includes('/pdf') || url.pathname.includes('/html-to-pdf')) {
          return;
      }

      if (event.request.method === 'GET') {
          event.respondWith(
              fetch(event.request).catch(() => {
                  return caches.match(event.request).then(cached => {
                      if (cached) return cached;
                      return new Response(JSON.stringify({ chyba: 'Jste offline a data nejsou v mezipaměti.' }), { status: 503, headers: { 'Content-Type': 'application/json' }});
                  });
              })
          );
          return;
      }
      
      if (['POST', 'PUT', 'DELETE'].includes(event.request.method)) {
          const clonedReq = event.request.clone();
          
          event.respondWith(
              fetch(event.request).catch(async (err) => {
                  if (event.request.headers.get('content-type')?.includes('application/json')) {
                      const body = await clonedReq.json();
                      const db = await new Promise((resolve, reject) => {
                          const request = indexedDB.open('KletOfflineDB', 1);
                          request.onsuccess = () => resolve(request.result);
                          request.onerror = () => reject(request.error);
                      });
                      const tx = db.transaction('queue_store', 'readwrite');
                      tx.objectStore('queue_store').add({
                          url: url.pathname, method: event.request.method,
                          body: body, timestamp: Date.now()
                      });
                      return new Response(JSON.stringify({ uspech: false, offline: true, zprava: 'Jste offline. Akce byla uložena a proběhne po připojení.' }), {
                          status: 503, headers: { 'Content-Type': 'application/json' }
                      });
                  }
                  throw err;
              })
          );
          return;
      } 
  } 
  
  // Statické soubory
  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
        const fetchPromise = fetch(event.request).then(networkResponse => {
            if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                const responseToCache = networkResponse.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseToCache));
            }
            return networkResponse;
        });

        if (cachedResponse) {
            fetchPromise.catch(() => {});
            return cachedResponse;
        }

        return fetchPromise.catch(() => {
            if (event.request.headers.get('accept')?.includes('text/html')) {
                return caches.match('/login.html'); 
            }
            return new Response('', { status: 404 });
        });
    })
  );
});

self.addEventListener('push', event => {
    const data = event.data ? JSON.parse(event.data.text()) : { title: 'Nové upozornění', body: '' };
    event.waitUntil(
        self.registration.showNotification(data.title, {
            body: data.body,
            icon: '/obrazky/Screenshot 2026-06-13 at 0.18.18.png',
            badge: '/obrazky/Screenshot 2026-06-13 at 0.18.18.png',
            vibrate: [200, 100, 200],
            data: { url: data.url || '/' }
        })
    );
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(clients.openWindow(event.notification.data.url));
});
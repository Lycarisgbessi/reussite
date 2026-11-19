// SERVICE WORKER - Reussite Magazine v6
// FIX DEFINITIF: JS/CSS/HTML = network-first (toujours la derniere version)
// Images/fonts = cache-first (sur car immuable)
var VERSION = 'reussite-v7';
var MEDIA_CACHE = VERSION + '-media';
var CODE_CACHE = VERSION + '-code';
var RUNTIME_CACHE = VERSION + '-runtime';

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(MEDIA_CACHE).then(function(cache) {
      return cache.addAll(['/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']);
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      var toDelete = keys.filter(function(k) { return k.indexOf(VERSION) !== 0; });
      return Promise.all(toDelete.map(function(k) { return caches.delete(k); }));
    }).then(function() {
      return self.clients.claim();
    }).then(function() {
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    }).then(function(clients) {
      clients.forEach(function(client) {
        if ('navigate' in client) { client.navigate(client.url); }
      });
    })
  );
});

function isMedia(pathname) {
  return pathname.indexOf('/images/') === 0 ||
         pathname.indexOf('/icons/') === 0 ||
         /\.(png|jpe?g|webp|gif|avif|svg|woff2?|mp3|mp4|ico)$/i.test(pathname);
}

function isCodeOrPage(pathname) {
  return pathname.indexOf('/_next/static/') === 0 ||
         /\.(js|css|mjs)$/i.test(pathname);
}

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.indexOf('/api/audio-proxy') === 0) return;
  if (url.pathname.indexOf('/api/admin') === 0) return;
  if (url.pathname.indexOf('/api/auth') === 0) return;
  if (url.pathname.indexOf('/api/push') === 0) return;
  if (url.pathname.indexOf('/api/webhooks') === 0) return;

  if (isMedia(url.pathname)) {
    event.respondWith(
      caches.match(req).then(function(hit) {
        if (hit) return hit;
        return fetch(req).then(function(res) {
          if (res.ok) {
            var copy = res.clone();
            caches.open(MEDIA_CACHE).then(function(c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
    return;
  }

  if (isCodeOrPage(url.pathname) || req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function(res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(CODE_CACHE).then(function(c) { c.put(req, copy); });
        }
        return res;
      }).catch(function() {
        return caches.match(req).then(function(hit) {
          return hit || caches.match('/');
        });
      })
    );
    return;
  }

  if (url.pathname.indexOf('/api/') === 0) {
    event.respondWith(
      fetch(req).then(function(res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(RUNTIME_CACHE).then(function(c) { c.put(req, copy); });
        }
        return res;
      }).catch(function() {
        return caches.match(req);
      })
    );
    return;
  }
});

self.addEventListener('push', function(event) {
  var data = { title: 'Reussite Magazine', body: 'Nouvelle publication disponible.', url: '/' };
  try {
    if (event.data) {
      var parsed = event.data.json();
      for (var k in parsed) { data[k] = parsed[k]; }
    }
  } catch (e) {
    if (event.data) { data.body = event.data.text(); }
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'reussite-publish',
      data: { url: data.url },
      vibrate: [80, 40, 80]
    })
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  var target = '/';
  if (event.notification.data && event.notification.data.url) {
    target = event.notification.data.url;
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clients) {
      for (var i = 0; i < clients.length; i++) {
        if ('focus' in clients[i]) {
          clients[i].navigate(target);
          return clients[i].focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'GET_VERSION') {
    event.source.postMessage({ type: 'VERSION', version: VERSION });
  }
});

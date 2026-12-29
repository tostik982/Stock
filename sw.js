/* Кэш для работы без сети. Данные товаров здесь не хранятся: ими занимается сам сайт. */
var V = 'stock-v1';
var CORE = ['./', 'index.html', 'config.js', 'manifest.webmanifest', 'icon-192.png'];
var CDN = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/dist/umd/supabase.js',
  'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(
      CORE.map(function (u) { return c.add(u).catch(function () {}); })
        .concat(CDN.map(function (u) { return c.add(new Request(u, { mode: 'no-cors' })).catch(function () {}); }))
    );
  }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function withTimeout(p, ms) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
    p.then(function (v) { clearTimeout(t); resolve(v); }, function (x) { clearTimeout(t); reject(x); });
  });
}

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (/\.supabase\.co$/.test(u.hostname)) return;   // данные и вход всегда идут напрямую

  if (u.origin === location.origin) {
    // свои файлы: сначала сеть (чтобы приходили обновления), при проблемах кэш
    e.respondWith(
      withTimeout(fetch(r), 4000).then(function (res) {
        if (res && res.ok) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(r, cp); }); }
        return res;
      }).catch(function () {
        return caches.match(r, { ignoreSearch: true }).then(function (m) {
          return m || (r.mode === 'navigate' ? caches.match('index.html') : Response.error());
        });
      })
    );
  } else {
    // библиотеки и шрифты: сначала кэш
    e.respondWith(
      caches.match(r).then(function (m) {
        return m || fetch(r).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) { var cp = res.clone(); caches.open(V).then(function (c) { c.put(r, cp); }); }
          return res;
        });
      })
    );
  }
});

/* Решатель. Русский — офлайн-кэш */
var V = 'ru-1';
var CORE = ['./','./index.html','./app.css','./app.js','./words.json','./manifest.webmanifest','./icon.svg'];
self.addEventListener('install', function(e){
  e.waitUntil(caches.open(V).then(function(c){ return c.addAll(CORE); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){ return k !== V; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var url = new URL(req.url);
  if(url.origin !== location.origin) return;
  /* словарь движка — cache-first, он большой и неизменный */
  if(url.pathname.indexOf('/lib/') >= 0){
    e.respondWith(caches.match(req).then(function(hit){
      return hit || fetch(req).then(function(res){
        var copy = res.clone();
        caches.open(V).then(function(c){ c.put(req, copy); });
        return res;
      });
    }));
    return;
  }
  /* остальное — сеть, при отказе кэш */
  e.respondWith(fetch(req).then(function(res){
    var copy = res.clone();
    caches.open(V).then(function(c){ c.put(req, copy); });
    return res;
  }).catch(function(){ return caches.match(req); }));
});

// 离线：缓存网站程序（不缓存 GitHub API 的内容和进度，那些存在 localStorage 里）。
// 程序文件“先上网取新的，取不到用缓存”，这样一发新版就能用上。
const V = "act1-0.2.4";
const FILES = ["./", "index.html", "tokens.css?v=0.2.4", "app.css?v=0.2.4", "core.js?v=0.2.4", "sync.js?v=0.2.4", "app-base.js?v=0.2.4", "app-today.js?v=0.2.4", "app-res.js?v=0.2.4", "app-misc.js?v=0.2.4", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if(u.origin !== location.origin || e.request.method !== "GET") return;   // api.github.com 不经过缓存
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, {ignoreSearch:false}).then(r => r || caches.match("index.html"))));
});

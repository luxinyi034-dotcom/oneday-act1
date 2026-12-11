// 离线：缓存网站程序（不缓存 GitHub API 的内容和进度，那些存在 localStorage 里）。
// 程序文件“先上网取新的，取不到用缓存”，这样一发新版就能用上。
const V = "act1-0.6.1";
const FILES = ["./", "index.html", "tokens.css?v=0.6.1", "app.css?v=0.6.1", "core.js?v=0.6.1", "sync.js?v=0.6.1", "app-base.js?v=0.6.1", "app-today.js?v=0.6.1", "app-res.js?v=0.6.1", "app-types.js?v=0.6.1", "app-misc.js?v=0.6.1", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if(u.origin !== location.origin || e.request.method !== "GET") return;   // api.github.com 不经过缓存
  // cache:"no-cache"：每次都向 GitHub 问一下有没有新的（GitHub 让网页缓存 10 分钟，不加这个 iPad 会一直拿到旧页面）
  e.respondWith(fetch(e.request.url, {cache:"no-cache", credentials:"same-origin"}).then(r => { if(r.redirected) r = new Response(r.body, {status:r.status, statusText:r.statusText, headers:r.headers}); /* 跳转过的回应不能直接给页面用 */ const copy = r.clone(); if(r.ok) caches.open(V).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, {ignoreSearch:false}).then(r => r || caches.match("index.html"))));
});

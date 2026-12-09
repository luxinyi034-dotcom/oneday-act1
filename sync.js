/* 存储和同步。
   本机：localStorage（进度、内容缓存、几份自动备份）。
   网上：Emily 的 GitHub 私有仓库（content.json 只读，progress.json 读写），用她自己填的令牌。
   规则：先存本机；联网时拉下来按每条记录的时间合并，再推上去；冲突就重拉重合并；令牌失效也不清任何进度。 */
(function(){
"use strict";
const NS = "oneday-act1:";
const K = {progress:NS+"progress", content:NS+"content", cfg:NS+"cfg", backups:NS+"backups", meta:NS+"meta"};
const MAX_BACKUPS = 12;

const read = (k, d) => { try{ const s = localStorage.getItem(k); return s ? JSON.parse(s) : d; }catch(e){ return d; } };
function write(k, v){ localStorage.setItem(k, JSON.stringify(v)); }   // 存不进去会抛错，由调用处提示，不悄悄失败

const Store = {
  cfg(){ return read(K.cfg, {}); },
  setCfg(c){ write(K.cfg, c); },
  content(){ return read(K.content, null); },
  setContent(c){ write(K.content, c); },
  meta(){ return read(K.meta, {}); },
  setMeta(m){ write(K.meta, {...Store.meta(), ...m}); },
  progress(){
    const raw = localStorage.getItem(K.progress);
    if(!raw) return Core.emptyProgress();
    try{ const p = JSON.parse(raw); return Core.merge(p, Core.emptyProgress()); }
    catch(e){ localStorage.setItem(NS+"unreadable-"+Date.now(), raw); return Core.emptyProgress(); }   // 读不懂：原样另存，不覆盖
  },
  setProgress(p){ write(K.progress, p); },
  backups(){ return read(K.backups, []); },
  backup(reason){
    const raw = localStorage.getItem(K.progress); if(!raw) return;
    const list = Store.backups(); list.unshift({t:Date.now(), reason, data:raw});
    while(list.length > MAX_BACKUPS) list.pop();
    try{ write(K.backups, list); }catch(e){ list.splice(4); write(K.backups, list); }
  },
  restore(t){
    const b = Store.backups().find(x => x.t === t); if(!b) return false;
    Store.backup("恢复备份之前"); localStorage.setItem(K.progress, b.data);
    const p = Store.progress(); p.restoredAt = Date.now(); Store.setProgress(p); return true;
  },
};

/* ---------- GitHub ---------- */
const enc = s => { const b = new TextEncoder().encode(s); let bin = ""; for(let i=0;i<b.length;i+=0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i+0x8000)); return btoa(bin); };
const dec = b64 => { const bin = atob(b64.replace(/\s/g,"")); const u = new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i] = bin.charCodeAt(i); return new TextDecoder().decode(u); };

class SyncError extends Error{ constructor(kind, msg){ super(msg); this.kind = kind; } }

function gh(cfg, path, opt={}){
  const f = Sync.fetch || fetch.bind(window);
  return f(`https://api.github.com/repos/${cfg.repo}${path}`, {
    cache:"no-store", ...opt,
    headers:{"Authorization":`Bearer ${cfg.token}`, "Accept": opt.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version":"2022-11-28", ...(opt.body?{"Content-Type":"application/json"}:{})},
  }).catch(() => { throw new SyncError("offline", "没联网"); });
}
async function check(r){
  if(r.ok) return r;
  if(r.status === 401) throw new SyncError("auth", "令牌失效或填错了");
  if(r.status === 403) throw new SyncError("auth", "令牌没有这个仓库的权限（要 Contents 读写）");
  if(r.status === 404) throw new SyncError("missing", "找不到");
  throw new SyncError("http", `GitHub 返回 ${r.status}`);
}

const Sync = {
  fetch:null,          // 测试时换成假的
  busy:false,
  async testRepo(cfg){
    const r = await check(await gh(cfg, ""));
    const j = await r.json();
    return {private: !!j.private, name: j.full_name};
  },
  async pullContent(cfg){
    const r = await check(await gh(cfg, "/contents/content.json", {raw:true}));
    const c = JSON.parse(await r.text());
    if(!c || !Array.isArray(c.evidence)) throw new SyncError("http", "content.json 读不懂");
    return c;
  },
  async getProgress(cfg){
    const r = await gh(cfg, "/contents/progress.json");
    if(r.status === 404) return {data:null, sha:null};
    await check(r);
    const j = await r.json();
    let data = null;
    if(j.content) data = JSON.parse(dec(j.content));
    else { const raw = await check(await gh(cfg, "/contents/progress.json", {raw:true})); data = JSON.parse(await raw.text()); }  // 大于 1MB 时 content 为空
    return {data, sha:j.sha};
  },
  async putProgress(cfg, data, sha){
    const body = {message:`进度 ${new Date().toISOString()}`, content:enc(JSON.stringify(data)), ...(sha?{sha}:{})};
    const r = await gh(cfg, "/contents/progress.json", {method:"PUT", body:JSON.stringify(body)});
    if(r.status === 409 || r.status === 422) return {conflict:true};
    await check(r);
    return {conflict:false};
  },
  /* 一次完整同步：拉 → 合并 → 存本机（合并会改本机时先备份）→ 推。返回状态给界面。 */
  async run(reason){
    const cfg = Store.cfg();
    if(!cfg.token || !cfg.repo) return {state:"local"};
    if(Sync.busy) return {state:"busy"};
    Sync.busy = true;
    try{
      for(let attempt=0; attempt<3; attempt++){
        const remote = await Sync.getProgress(cfg);
        const local = Store.progress();
        const merged = Core.merge(local, remote.data);
        if(!Core.same(merged, local)){ Store.backup("同步合并之前"); Store.setProgress(merged); }
        if(remote.data && Core.same(merged, Core.merge(remote.data, Core.emptyProgress()))){ Store.setMeta({lastSync:Date.now(), lastErr:null}); return {state:"ok", changedLocal:!Core.same(merged, local)}; }
        const put = await Sync.putProgress(cfg, merged, remote.sha);
        if(!put.conflict){ Store.setMeta({lastSync:Date.now(), lastErr:null}); return {state:"ok", changedLocal:!Core.same(merged, local)}; }
      }
      throw new SyncError("http", "同时有别的设备在写，稍后再试");
    }catch(e){
      Store.setMeta({lastErr: e.message, lastErrKind: e.kind || "http"});
      return {state: e.kind === "offline" ? "offline" : "error", kind:e.kind, msg:e.message};
    }finally{ Sync.busy = false; }
  },
};

window.Store = Store; window.Sync = Sync; window.SyncError = SyncError; window.B64 = {enc, dec};
})();

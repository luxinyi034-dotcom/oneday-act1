/* 界面骨架：状态、路由、顶栏、底栏、提示条、保存和同步时机。各页面在 app-*.js 里往 V（画页面）和 A（点击动作）上加。 */
(function(){
"use strict";
const V = {}, A = {};
const S = {content:null, items:[], byId:{}, P:null, mode:"m", stack:[], st:{}, sync:{state:"local"}, toast:null};
const esc = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const rich = s => esc(s).replace(/\[([^\]]+)\]/g,'<span class="sd">[$1]</span>').replace(/\*([^*]+)\*/g,"<i>$1</i>");
const stars = n => n ? `<span class="muted">${"★".repeat(n)}</span>` : "";
const IC = {
  today:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  write:'<svg viewBox="0 0 24 24"><path d="M4 20h4l10-10-4-4L4 16z"/><path d="M13 7l4 4"/></svg>',
  res:'<svg viewBox="0 0 24 24"><path d="M5 4h10l4 4v12H5z"/><path d="M9 12h6M9 16h6"/></svg>',
  set:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>',
  types:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
  list:'<svg viewBox="0 0 24 24"><path d="M5 6h14M5 12h14M5 18h9"/></svg>',
};
const NAV5 = [["types","题型","types"],["today","今天","today"],["essays","范文","list"],["res","资料","res"],["set","设置","set"]];
const NAV = {m:NAV5, x:NAV5};   /* 12-10 起只有一套底部标签，范文放进来（不再分两种模式） */
const TITLES = {today:"今天", types:"题型", qtype:"", qmap:"作文地图", hist:"学习记录", write:"练这个题型", question:"练这个题型", card:"这张卡是什么", drill:"练一下", loading:"", res:"资料", set:"设置", essays:"范文", fw:"作文框架", essay:"", ev:"证据", setup:""};

function setContent(c){
  S.content = c; S.items = Core.buildItems(c); S.byId = Object.fromEntries(S.items.map(i => [i.id, i]));
  S.EV = Object.fromEntries(c.evidence.map(e => [e.id, e]));
}
function cur(){ return S.stack[S.stack.length-1] || {page:"today"}; }
/* 跳到别的页前，把这一页做到哪（S.st）、滚到哪、哪种模式记在栈里，按“返回”原样回来（12-11 修：以前跳去资料 / 范文会清空栈，没有返回键） */
function keep(){ const c = S.stack[S.stack.length-1]; if(c){ c.st = S.st; c.y = window.scrollY; c.mode = S.mode; } }
function go(page, args={}, replace=false){ if(replace) S.stack.pop(); else keep(); S.stack.push({page, args}); S.st = {}; render(); window.scrollTo(0,0); }
function root(page, args={}){ S.stack = [{page, args}]; S.st = {}; render(); window.scrollTo(0,0); }
function back(){ if(S.stack.length > 1){ S.stack.pop(); const c = cur(); S.st = c.st || {}; if(c.mode) S.mode = c.mode; render(); window.scrollTo(0, c.y || 0); } }

/* ---------- 保存：先存本机，过几秒同步 ---------- */
let syncTimer = null;
function save(){
  try{ Store.setProgress(S.P); }
  catch(e){ toast("存不进这台设备（空间满了？）。先在设置里导出备份。", null, 8000); return false; }
  clearTimeout(syncTimer); syncTimer = setTimeout(() => runSync("保存后"), 4000);
  return true;
}
async function runSync(reason){
  if(!Store.cfg().token){ S.sync = {state:"local"}; drawTop(); return; }
  S.sync = {state:"busy"}; drawTop();
  const r = await Sync.run(reason);
  if(r.state === "busy") return;
  S.sync = r;
  if(r.changedLocal){ S.P = Store.progress(); if(App.reconcileDay){ App.reconcileDay(); try{ Store.setProgress(S.P); }catch(e){} } if(!S.st.locked){ S.st = {}; render(); } else drawTop(); }
  else drawTop();
}
async function refreshContent(){
  const cfg = Store.cfg(); if(!cfg.token) return;
  try{
    const c = await Sync.pullContent(cfg);
    if(!S.content || c.version !== S.content.version || JSON.stringify(c).length !== JSON.stringify(S.content).length){
      Store.setContent(c); setContent(c); if(!S.st.locked) render();
      toast("内容更新了（" + esc(c.version) + "）");
    }
  }catch(e){ /* 断网或令牌问题：用本机缓存的内容 */ }
}

/* ---------- 提示条（自评后 10 秒内能撤销） ---------- */
let toastTimer = null;
function toast(html, undo, ms=10000){
  S.toast = {html, undo}; drawToast();
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { S.toast = null; drawToast(); }, ms);
}
function drawToast(){
  let el = document.getElementById("toast");
  if(!S.toast){ if(el) el.remove(); return; }
  if(!el){ el = document.createElement("div"); el.id = "toast"; el.className = "toast glass fade"; document.body.appendChild(el); }
  el.innerHTML = `<span>${S.toast.html}</span>${S.toast.undo ? `<button data-a="undo">撤销</button>` : ""}`;
}

/* ---------- 顶栏 / 底栏 ---------- */
function syncLabel(){
  const s = S.sync, m = Store.meta();
  if(!Store.cfg().token) return ["local", Store.cfg().dev ? "本机测试 · 不同步" : "只存在这台设备"];
  if(s.state === "busy") return ["", "同步中…"];
  if(s.state === "offline") return ["off", "没联网 · 先存本机"];
  if(s.state === "error") return ["err", s.kind === "auth" ? "令牌要重新填" : "同步出错"];
  if(m.lastSync) return ["", "已同步"];
  return ["off", "还没同步"];
}
function topHtml(){
  const c = cur(), p = c.page;
  if(p === "setup") return "";
  const [cls, txt] = syncLabel();
  const title = (p === "essay" || p === "qtype" || p === "card") && c.args.title ? esc(c.args.title) : p === "ev" ? esc(c.args.title || "证据") : (TITLES[p] ?? "");
  const left = S.stack.length > 1 ? `<button class="back" data-a="back">‹ 返回</button>` : `<div class="hello">Act One · 第一幕背诵</div>`;
  return `<div class="top" id="top"><div>${left}<div class="title">${title}</div></div><div class="topr">
    <button class="sync ${cls}" data-a="nav" data-v="set"><i></i>${txt}</button></div></div>`;
}
function drawTop(){ const t = document.getElementById("top"); if(t) t.outerHTML = topHtml(); }
function navHtml(){
  const p = cur().page; if(p === "setup") return "";
  const rootPage = S.stack[0]?.page;
  return `<div class="nav glass">${NAV[S.mode].map(([k,l,ic]) => `<button data-a="nav" data-v="${k}" class="${k===rootPage?"on":""}">${IC[ic]}${l}</button>`).join("")}</div>`;
}

function render(){
  const c = cur(); const fn = V[c.page] || V.today;
  let body;
  try{ body = fn(c.args || {}); }
  catch(e){ console.error(e); body = `<div class="glass card"><b>这一页出错了</b><div class="muted">${esc(e.message)}</div><button class="btn small sec" data-a="nav" data-v="today" style="margin-top:10px">回到今天</button></div>`; }
  const wide = ["essay", "types", "qtype", "hist"].includes(c.page);
  document.getElementById("app").innerHTML = topHtml() + `<main class="body ${wide?"wide":""} ${c.page==="res"?"resw":""}">${body}</main>` + navHtml();
  if(V["after_"+c.page]) V["after_"+c.page](c.args || {});
}

/* ---------- 点击：所有按钮都带 data-a ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest("[data-a]"); if(!b) return;
  const fn = A[b.dataset.a]; if(!fn) return;
  e.preventDefault(); fn(b.dataset, b, e);
});
A.back = () => back();
A.nav = d => { const p = d.v; S.mode = p === "essays" ? "x" : "m"; root(p); };
A.mode = d => { S.mode = d.v; root(d.v === "x" ? "essays" : "today"); };
A.undo = () => { const u = S.toast && S.toast.undo; S.toast = null; drawToast(); if(u) u(); };
A.sync = () => runSync("手动");

window.App = {S, V, A, esc, rich, stars, IC, go, root, back, save, render, toast, runSync, refreshContent, setContent, cur, drawTop, keep};
/* iPad：打字时藏起底部导航；对完答案收起键盘 */
const TOUCH = matchMedia("(pointer:coarse)").matches;
App.hideKb = () => { if(TOUCH && document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) document.activeElement.blur(); };
if(TOUCH){
  document.addEventListener("focusin", e => { if(/INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "file") document.body.classList.add("typing"); });
  document.addEventListener("focusout", () => setTimeout(() => { if(!/INPUT|TEXTAREA/.test((document.activeElement||{}).tagName||"")) document.body.classList.remove("typing"); }, 50));
}
})();

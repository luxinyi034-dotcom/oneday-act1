/* 范文拆解、设置、第一次打开、启动 */
(function(){
"use strict";
const {S, V, A, esc, rich, go, root, save, render, toast} = App;
const APP_VERSION = "0.6.1";
const DEFAULT_REPO = "luxinyi034-dotcom/oneday-act1-data";

/* ---------- 范文 ---------- */
V.essays = () => {
  const E = S.content.essays || [];
  const last = S.P.pos.last && E.find(e => e.id === S.P.pos.last.id);
  const FW = S.content.general.framework;
  const fwCard = FW ? `<div class="glass card fwcard" data-a="openFw"><div class="lab">先看这个 · 作文框架</div><div style="font-size:18px;font-weight:500;margin:4px 0 6px">一篇文本分析作文怎么搭</div>
      <div class="muted">开头 3 步 → 主体段 6 步 → 结尾 3 步。每一步：做什么、句头（要背）、范文里的真实例句。</div><button class="btn small" style="margin-top:10px">看框架 →</button></div>` : "";
  return fwCard + (last ? `<button class="btn full sec" data-a="openEssay" data-k="${last.id}" style="margin-bottom:14px">接着看：${esc(last.key)} ›</button>` : "")
    + E.map(es => `<div class="glass card"><div class="lab">${esc(es.key)} · ${es.words} WORDS</div><div style="font-size:18px;font-weight:500;margin:4px 0 6px">${esc(es.title)}</div>
      <div class="q s15">${rich(es.prompt)}</div><div style="margin-top:10px">${es.qtype.split(" + ").map(x => `<span class="chip" style="cursor:default">${esc(x)}</span>`).join("")}</div>
      <div class="muted">${esc(es.source)}</div><button class="btn small" data-a="openEssay" data-k="${es.id}" style="margin-top:10px">开始拆解 →</button></div>`).join("")
    + `<div class="muted" style="margin:0 4px">以后加的范文会出现在这里（要先按现在的 A / B / C 核过）。</div>`;
};
A.openEssay = d => {
  const es = S.content.essays.find(e => e.id === d.k); if(!es) return;
  /* 从别处点进范文：压进栈，按“返回”回到原来那一页（12-11 修） */
  const pm = S.mode; S.mode = "x";
  const pos = S.P.pos[es.id] || {};
  // 从框架页点例句进来（带 si）时用“全文”档，保证那一句看得到
  go("essay", {id:es.id, title:es.title, pi: d.pi != null ? +d.pi : (pos.pi ?? 0), si: d.si != null ? +d.si : (pos.si ?? null), lv: d.si != null ? 2 : null});
  const prev = S.stack[S.stack.length-2]; if(prev) prev.mode = pm;
};
const LV = [["骨架句", ["T","L","P","BG","TH","MAP","CO"]], ["+ 证据句", ["T","L","P","BG","TH","MAP","CO","X","E"]], ["全文", null], ["默写", "dict"], ["框架", "fw"]];
const LVORDER = [4, 0, 1, 2, 3];
const LVHINT = ["骨架句：只显示撑起这一段的句子（主题句、段尾句，开头结尾的框架句），先看这段怎么搭起来。", "+ 证据句：骨架之外，再显示交代情境的句子和引原文的证据句。", "全文：整段都显示。点任意一句，右边看它是什么、为什么这样写、从哪来。", "默写：一句一句写这一段，每句用它的作用当提示。", "框架：这一段每一句是框架的第几步，右边勾出这一段用到了哪几步。点左边一句看它的批注，点右边一步看框架里这一步怎么写。"];
// “第 1 段：立（承认 Dot 想限制变化）” → “第 1 段 · 立”
const paraName = l => { const [a, b] = l.split("："); return b ? `${a} · ${b.split("（")[0]}` : a; };
const CNAME = {T:"主题句", X:"情境 / 过渡", E:"证据", A:"分析", P:"观众 / Seymour", L:"段尾", BG:"背景", TH:"判断句", MAP:"分论点", CO:"结尾"};
V.essay = (a) => {
  const es = S.content.essays.find(e => e.id === a.id), st = S.st;
  if(st.pi == null){ st.pi = a.pi; st.si = a.si; st.lv = a.lv ?? (S.P.pos[es.id]||{}).lv ?? 2; }
  const p = es.paras[st.pi], show = LV[st.lv][1];
  const head = `<div class="glass card" style="padding:12px 16px"><div class="zh">${esc(es.key)} · ${esc(es.qtype)}</div><div class="q s15" style="margin-top:2px">${rich(es.prompt)}</div><div class="muted" style="margin-top:4px">打算：${esc(es.plan)}</div></div>
    <div class="row wrap" style="margin-bottom:12px"><div class="pnav glass">${es.paras.map((x,i) => `<button data-a="para" data-v="${i}" class="${i===st.pi?"on":""}">${esc(paraName(x.label))}</button>`).join("")}</div><span class="sp"></span>
      <div class="lv glass">${LVORDER.map(i => `<button data-a="lv" data-v="${i}" class="${st.lv===i?"on":""}">${LV[i][0]}</button>`).join("")}</div></div>
    <div class="lvhint">${LVHINT[st.lv]}</div>`;
  if(show === "dict") return head + dictHtml(es, p, st.pi);
  if(show === "fw") return head + fwParaHtml(es, p);
  const left = p.sentences.map((s,i) => (!show || show.includes(s.c)) ? `<span class="s c${s.c} ${st.si===i?"sel":""}" data-a="sent" data-v="${i}">${rich(s.t)}</span>` : `<span class="ghost" data-a="sent" data-v="${i}">${esc(s.role.split("（")[0].split("：")[0])}</span>`).join(" ");
  const ann = (s, i, open) => `<div class="ann ${st.si===i?"sel":""}" data-a="sent" data-v="${i}" id="ann${i}"><span class="rl c${s.c}">${i+1} · ${esc(s.role)}</span><div class="${open || st.si===i ? "aw" : "aw1"}">${esc(s.why)}</div>${open || st.si===i ? srcBtns(s) : ""}</div>`;
  const srcBtns = s => `<div>${s.src.map(x => { if(x.ref && S.EV[x.ref]) return `<button class="src go" data-a="openEv" data-v="${x.ref}">${esc(x.kind)} · ${esc(x.label)} ›</button>`; const t = App.srcTarget(x); return t ? `<button class="src go" data-a="goTo" data-el="${esc(t)}">${esc(x.kind)} · ${esc(x.label)} ›</button>` : `<span class="src">${esc(x.kind)} · ${esc(x.label)}</span>`; }).join("")}</div>`;
  const used = [...new Set(es.paras.flatMap(pp => pp.sentences.flatMap(s => s.src.filter(x => x.ref).map(x => x.ref))))].map(id => S.EV[id]).filter(Boolean);
  return `${head}
    <div class="clg">${[...new Set(p.sentences.filter(s => !show || show.includes(s.c)).map(s => s.c))].map(c => `<span><i class="c${c}"></i>${CNAME[c] || c}</span>`).join("")}</div>
    <div class="split"><div class="l glass q" style="font-size:16px">${left}<div class="muted" style="font-family:var(--ui);margin-top:12px">${esc(p.label)}</div></div><div class="r"><div class="glass card annlist">${p.sentences.map((s,i) => ann(s,i)).join("")}</div></div></div>
    <h3>这篇用到的证据（${used.length} 条）</h3><div class="glass card">${used.map(e => `<button class="src go" data-a="openEv" data-v="${e.id}">${e.no} ${esc(e.zh)}</button>`).join("")}</div>
    ${st.si != null && window.innerWidth <= 900 ? `<div class="sheet glass fade">${ann(p.sentences[st.si], st.si, true)}<button class="btn small sec" data-a="sent" data-v="-1">收起</button></div>` : ""}`;
};
/* ---------- 作文框架（12-10，设计稿“作文框架展示” A + B）---------- */
const FWS = () => Object.fromEntries((S.content.general.framework || {steps:[]}).steps.map(s => [s.id, s]));
const ZONE = {I:"开头", B:"主体", C:"结尾"};
const ZTAB = {I:"开头", B:"主体段六步", C:"结尾"};
function fwParaHtml(es, p){
  const st = S.st, F = FWS(), z = (p.sentences[0].fw || "B")[0];
  const zsteps = Object.values(F).filter(s => s.id[0] === z);
  const cnt = id => p.sentences.filter(s => s.fw === id).length;
  const rows = p.sentences.map((s,i) => { const f = F[s.fw] || {}; return `<div class="brow ${st.si===i?"sel":""}" data-a="sent" data-v="${i}"><span class="bstep"><i class="num">${f.n||"?"}</i>${esc(f.name||"")}</span><span class="btxt q"><span class="s c${s.c}">${rich(s.t)}</span></span></div>`; }).join("");
  const sx = st.si != null && p.sentences[st.si], narrow = window.innerWidth <= 900;
  const noteIn = sx ? `<span class="rl c${sx.c}">${st.si+1} · ${esc(sx.role)}</span><div class="aw">${esc(sx.why)}</div>` : "";
  const note = sx && !narrow ? `<div class="ann sel" style="margin-top:10px">${noteIn}</div>` : "";
  const sheet = sx && narrow ? `<div class="sheet glass fade"><div class="ann sel">${noteIn}</div><button class="btn small sec" data-a="sent" data-v="-1">收起</button></div>` : "";
  const nE = p.sentences.filter(s => s.c === "E").length;
  return `<div class="split fwsplit"><div class="l glass card">${rows}</div>
    <div class="r"><div class="glass card"><div class="lab">${ZONE[z]}${z==="B"?"段六步":"三步"} · 这一段用到</div>
      ${zsteps.map(s => `<div class="chk ${cnt(s.id)?"ok":""}" data-a="openFw" data-tab="${ZTAB[z]}" data-step="${s.id}"><span>${cnt(s.id)?"✓":"–"}</span>${s.n} ${esc(s.name)}${cnt(s.id)>1?` <em class="muted">× ${cnt(s.id)}</em>`:""} <b class="farr2">›</b></div>`).join("")}
      ${z==="B" ? `<div class="muted" style="margin-top:8px">证据句 ${nE} 句 · 写到观众 ${cnt("B4")} 处${cnt("B5")?"":" · 只有一条证据"}</div>` : ""}
      ${note}</div></div></div>${sheet}`;
}
V.fw = (a) => {
  const F = S.content.general.framework, st = S.st;
  if(!F) return `<div class="glass card">内容里还没有作文框架，先在设置里“重新取内容”。</div>`;
  if(st.tab == null){ st.tab = a.tab || "主体段六步"; st.hl = a.step || null; }
  const tabs = F.tabs.map(t => t.name);
  const zoneOf = {开头:"开头", 主体段六步:"主体", 结尾:"结尾"}[st.tab];
  const flow = ["开头","主体","结尾"].map(zn => { const ss = F.steps.filter(s => s.zone === zn), tn = {开头:"开头",主体:"主体段六步",结尾:"结尾"}[zn];
    return `<div class="fblock ${zoneOf===zn?"on":""}" data-a="fwTab" data-v="${tn}"><div class="fb-h">${zn}${zn==="主体"?" × 3":""}</div>${ss.map(s => `<span class="fstep">${s.n} ${esc(s.name)}</span>`).join("")}</div>`; }).join(`<span class="farr">→</span>`);
  const T = F.tabs.find(t => t.name === st.tab) || F.tabs[0];
  const blocks = T.blocks.map(b => `<div class="glass card"><div class="lab">${esc(b.h)}</div><ul class="fwul">${b.lines.map(l => `<li>${rich(l)}</li>`).join("")}</ul></div>`).join("");
  const cards = zoneOf ? F.steps.filter(s => s.zone === zoneOf).map(s => `<div class="glass card stepc ${st.hl===s.id?"flash":""}" id="F-${s.id}">
      <div class="row"><span class="num">${s.n}</span><b style="font-size:16px">${esc(s.name)}</b></div>
      <div class="sdo">${esc(s.do)}</div>
      ${App.must("句头（要背）", `<div class="q s15">${rich(s.stem)}</div>`)}
      <div class="lab" style="margin-top:10px">范文里这一步 · 点了跳到那一句</div>
      ${s.examples.slice(0, st.more===s.id ? 9 : 2).map(x => `<div class="fwex" data-a="openEssay" data-k="${x.essay}" data-pi="${x.pi}" data-si="${x.si}"><span class="muted">${esc(x.key)}</span><div class="q s15">${rich(x.t)}</div></div>`).join("")}
      ${s.examples.length > 2 && st.more !== s.id ? `<button class="link" data-a="fwMore" data-v="${s.id}">再看 ${s.examples.length - 2} 篇的写法</button>` : ""}</div>`).join("") : "";
  return `<div class="muted" style="margin:0 4px 8px">依据：课标、2024–25 考试报告高分作文、老师 TEEL、Insight 范文（《作文框架拆解》PDF）· 850–1200 词</div>
    <div class="seg glass fwtabs">${tabs.map(t => `<button data-a="fwTab" data-v="${esc(t)}" class="${st.tab===t?"on":""}">${esc(t)}</button>`).join("")}</div>
    <div class="flow">${flow}</div>
    ${cards ? `<div class="fwgrid">${cards}</div>` : ""}${blocks}`;
};
// 翻页时 go() 渲染完会回到页顶，所以晚一点再滚到那一步
V.after_fw = () => { const h = S.st.hl; if(h) setTimeout(() => { const el = document.getElementById("F-" + h); if(el){ const y = el.getBoundingClientRect().top + window.scrollY - 90; window.scrollTo(0, y); } }, 60); };
A.openFw = d => go("fw", {tab: d.tab, step: d.step});
A.fwTab = d => { S.st.tab = d.v; S.st.hl = null; S.st.more = null; render(); window.scrollTo(0, 0); };
A.fwMore = d => { S.st.more = d.v; S.st.hl = null; render(); };

/* ---------- 范文默写（B1，12-10）：一句一句写，每句用它的作用当提示，和范文比对 ---------- */
const NOAUTO = 'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"';
const shortRole = s => s.role.split("（")[0].split("：")[0];
const dkey = (es, pi) => es.id + ":" + pi;
function dictHtml(es, p, pi){
  const st = S.st, d = st.dw = st.dw || {i:0, scores:[]}, n = p.sentences.length, best = (S.P.dict||{})[dkey(es, pi)];
  const done = d.i >= n;
  // 上面：写过的句子显示原文；正在写的和后面的只显示作用
  const top = p.sentences.map((s, i) => i < d.i ? `<span class="s c${s.c}">${rich(s.t)}</span>` : `<span class="ghost" style="${i===d.i?"border-color:var(--sage);color:var(--sage-ink)":""}">${i+1} · ${esc(shortRole(s))}</span>`).join(" ");
  let h = `<div class="glass card"><div class="row"><span class="lab">默写这一段 · ${Math.min(d.i+1, n)} / ${n}</span><span class="sp"></span>${best ? `<span class="muted">最好 ${best.best}%</span>` : ""}</div>
    <div class="q s15" style="margin-top:10px;line-height:2">${top}</div></div>`;
  if(done){
    const avg = Math.round(d.scores.reduce((a,b) => a + b, 0) / n);
    return h + `<div class="glass card fade" style="text-align:center;padding:22px 18px"><div class="lab">这一段写完了</div><div class="big" style="margin:8px 0">${avg}%</div>
      <div class="muted">${best && best.best > avg ? `最好是 ${best.best}%` : "这是这一段的最好成绩"} · 按每句写对的词算</div>
      <div class="row" style="justify-content:center;margin-top:14px"><button class="btn small sec" data-a="dictAgain">再写一遍</button>${pi + 1 < (es.paras.length) ? `<button class="btn small" data-a="para" data-v="${pi+1}">下一段 →</button>` : `<button class="btn small" data-a="lv" data-v="2">看全文</button>`}</div></div>`;
  }
  const s = p.sentences[d.i], res = d.res;
  const srcs = s.src.map(x => `${esc(x.kind)} · ${esc(x.label.split("：")[0])}`).join("；");
  h += `<div class="glass card"><div class="row wrap"><span class="rl c${s.c}" style="font-size:11px;font-weight:600;padding:1px 8px;border-radius:999px">${d.i+1} · ${esc(s.role)}</span></div>
    ${srcs ? `<div class="muted" style="margin-top:6px">用到：${srcs}</div>` : ""}
    <div class="muted" style="font-family:var(--quote);font-size:14px;min-height:18px;margin-top:6px">${d.hl ? esc(Core.hint(s.t, d.hl)) : ""}</div>
    <textarea id="dw" ${NOAUTO} placeholder="写这一句…（回车对答案）" ${res ? "readonly" : ""}>${esc(d.typed||"")}</textarea>`;
  if(!res) h += `<div class="row" style="margin-top:10px">${Core.hintBtns(d.hl, "dictHint")}<button class="btn small" data-a="dictCheck" style="flex:1">对答案 →</button></div><button class="link" data-a="dictSkip">想不起来，看答案</button>`;
  else h += `<div class="fade" style="margin-top:10px"><div class="zh">写对了 ${res.hit} / ${res.total}（${Math.round(res.score*100)}%）${d.hu ? " · 用了提示" : ""}</div>
      <div class="q s15 diff" style="margin-top:4px">${res.words.map(w => `<span class="${w.ok?"ok":"miss"}">${esc(w.w)}</span>`).join(" ")}</div>
      <div class="muted" style="margin-top:6px">${esc(s.why)}</div>
      <div class="row" style="margin-top:10px"><button class="btn small sec" data-a="dictRetry">重写这句</button><button class="btn small" data-a="dictNext" style="flex:1">${d.i + 1 < n ? "下一句 →" : "写完这一段 ✓"}</button></div></div>`;
  return h + `</div>`;
}
const curEs = () => S.content.essays.find(e => e.id === App.cur().args.id);
const readDw = () => { const t = document.getElementById("dw"); if(t && S.st.dw) S.st.dw.typed = t.value; };
A.dictHint = x => { readDw(); const d = S.st.dw, v = +x.v; d.hl = d.hl === v ? 0 : v; if(d.hl) d.hu = true; render(); };
A.dictCheck = () => { readDw(); App.hideKb(); const d = S.st.dw, s = curEs().paras[S.st.pi].sentences[d.i]; d.res = Core.compare(s.t, d.typed); render(); };
A.dictSkip = () => { readDw(); App.hideKb(); const d = S.st.dw, s = curEs().paras[S.st.pi].sentences[d.i]; d.res = Core.compare(s.t, d.typed || ""); render(); };
A.dictRetry = () => { const d = S.st.dw; d.res = null; d.typed = ""; render(); document.getElementById("dw")?.focus(); };
A.dictNext = () => {
  const es = curEs(), p = es.paras[S.st.pi], d = S.st.dw;
  d.scores[d.i] = Math.round(d.res.score * 100); d.i++; d.res = null; d.typed = ""; d.hl = 0; d.hu = 0;
  if(d.i >= p.sentences.length){
    const avg = Math.round(d.scores.reduce((a,b) => a + b, 0) / p.sentences.length), k = dkey(es, S.st.pi);
    S.P.dict = S.P.dict || {}; const old = S.P.dict[k];
    S.P.dict[k] = {best: Math.max(avg, old ? old.best : 0), last: avg, n: (old ? old.n : 0) + 1, day: Core.today(), u: Date.now()};
    save();
  }
  render(); window.scrollTo(0, 0);
};
A.dictAgain = () => { S.st.dw = {i:0, scores:[]}; render(); };
V.after_essay = () => {
  const t = document.getElementById("dw");
  if(t){ t.addEventListener("keydown", e => { if(e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); (document.querySelector('[data-a="dictCheck"]') || document.querySelector('[data-a="dictNext"]'))?.click(); } });
    if(!matchMedia("(pointer:coarse)").matches && !t.readOnly) t.focus(); } const s = S.st.si; if(s != null && window.innerWidth > 900){ document.getElementById("ann"+s)?.scrollIntoView({block:"nearest", behavior:"smooth"}); } };
function remember(){ const a = App.cur().args; S.P.pos[a.id] = {pi:S.st.pi, si:S.st.si, lv:S.st.lv, u:Date.now()}; S.P.pos.last = {id:a.id, u:Date.now()}; save(); }
A.sent = (d, el, e) => { if(window.getSelection && String(window.getSelection()).length > 2) return; const v = +d.v; S.st.si = v < 0 || S.st.si === v ? null : v; remember(); render(); };
A.para = d => { S.st.pi = +d.v; S.st.si = null; S.st.dw = null; remember(); render(); window.scrollTo(0, 0); };
A.lv = d => { S.st.lv = +d.v; S.st.dw = null; remember(); render(); };

/* ---------- 设置 ---------- */
V.set = () => {
  const s = S.P.settings, cfg = Store.cfg(), meta = Store.meta(), t = Core.today();
  const inScope = S.items.filter(i => s.scope === "all" || i.star);
  const learnedN = inScope.filter(i => S.P.items[i.id]).length, mast = inScope.filter(i => (S.P.items[i.id]||{}).m).length;
  const chips = (key, vals, lab = v => v) => vals.map(v => `<button class="chip ${s[key]===v?"on":""}" data-a="setv" data-k="${key}" data-v="${v}">${lab(v)}</button>`).join("");
  const bks = Store.backups();
  return `<div class="glass card"><div class="lab">进度</div><div class="row" style="margin-top:8px">
      <div class="stat"><div class="big">${learnedN}</div><div class="muted">学过</div></div><div class="stat"><div class="big">${mast}</div><div class="muted">已掌握</div></div><div class="stat"><div class="big">${inScope.length}</div><div class="muted">${s.scope==="all"?"全部":"带星的"}</div></div></div></div>
    <div class="glass card"><div class="lab">每天</div>
      <div class="zh" style="margin:10px 0 6px">新学几条</div>${chips("newPerDay", [3,6,10,15])}
      <div class="zh" style="margin:8px 0 6px">复习最多几条</div>${chips("maxReview", [10,20,30,999], v => v===999 ? "不限" : v)}
      <div class="zh" style="margin:8px 0 6px">新学哪张卡</div><div class="row"><span style="font-size:14px">${s.card ? esc(((S.items.cards||[]).find(c => c.key === s.card)||{}).name || "默认顺序") : "按默认顺序（主题卡按星级，中间穿插写法卡）"}</span><span class="sp"></span><button class="btn small sec" data-a="nav2" data-v="pick">选一张</button></div>
      <div class="muted" style="margin-top:4px">每天按“部分”整块排：一句主题句连同它的证据算一部分，不拆开。</div>
      <div class="zh" style="margin:8px 0 6px">练哪些</div>${chips("scope", ["star","all"], v => v==="star" ? "只练带星的（第一轮）" : "全部")}
      <div class="muted" style="margin-top:6px">今天还没开始做时，改了马上重排；已经开始了，明天起生效。没排进今天的明天再排，不会丢。一天从凌晨 4 点算起。</div></div>
    <div class="glass card"><div class="lab">外观</div><div class="seg glass" style="margin:10px 0 6px">${[["auto","跟系统"],["light","浅色"],["dark","深色"]].map(([k,l]) => `<button data-a="theme" data-v="${k}" class="${themeSetting()===k?"on":""}">${l}</button>`).join("")}</div>
      <div class="muted">每台设备分开设，不同步。“跟系统”就是电脑或 iPad 晚上变深色时它也变。</div></div>
    <div class="glass card"><div class="lab">下次考试</div><div class="row" style="margin-top:8px"><input class="field" type="date" id="exam" value="${esc(s.exam)}" style="flex:1"><button class="btn small sec" data-a="saveExam">存</button>${s.exam ? `<button class="btn small sec" data-a="clearExam">清掉</button>` : ""}</div>
      <div class="muted" style="margin-top:6px">${s.exam ? `考前 ${Core.EXAM_WINDOW} 天（${Core.addDays(s.exam, -Core.EXAM_WINDOW).slice(5)} 起），所有还没掌握的都排进来，全部整句默写。` : "还没填。学校定了 SAC 日期再填。"}</div></div>
    <div class="glass card"><div class="lab">同步</div>
      ${cfg.token ? `<div style="margin-top:6px;font-size:14px">私有仓库：${esc(cfg.repo)}</div><div class="muted">上次同步：${meta.lastSync ? new Date(meta.lastSync).toLocaleString() : "还没有"}${meta.lastErr ? ` · 上次出错：${esc(meta.lastErr)}` : ""}</div>
        <div class="row wrap" style="margin-top:10px"><button class="btn small" data-a="sync">现在同步</button><button class="btn small sec" data-a="pullContent">重新取内容</button><button class="btn small sec" data-a="retoken">换令牌</button></div>`
        : `<div class="muted" style="margin-top:6px">${cfg.dev ? "现在是本机测试，进度只存在这台设备。" : "还没连 GitHub，进度只存在这台设备。"}</div><button class="btn small" data-a="retoken" style="margin-top:10px">连上 GitHub</button>`}</div>
    <div class="glass card"><div class="lab">备份</div><div class="row wrap" style="margin-top:8px"><button class="btn small sec" data-a="export">导出进度文件</button><label class="btn small sec">导入进度文件<input type="file" accept=".json" id="imp" hidden></label></div>
      <div class="muted" style="margin-top:6px">导入是合并，不会覆盖；合并前自动备份。删掉网站数据会把这台设备上的进度一起删掉（GitHub 上的那份还在）。</div>
      ${bks.length ? `<div class="zh" style="margin-top:10px">自动备份（最近 ${bks.length} 份）</div>${bks.map(b => `<div class="line row"><span style="font-size:13px">${new Date(b.t).toLocaleString()}</span><span class="muted">${esc(b.reason)}</span><span class="sp"></span><button class="link" data-a="restore" data-v="${b.t}">${S.st.rs===b.t ? "再点一次确认恢复" : "恢复"}</button></div>`).join("")}` : ""}</div>
    <div class="glass card"><div class="row"><div><div class="lab">版本</div><div style="margin-top:4px">网站 v${APP_VERSION}${App.latest() ? ` · <b style="color:var(--sage-ink)">有新版本 v${esc(App.latest())}</b>` : ""}</div></div><span class="sp"></span>${App.latest() ? `<button class="btn small" data-a="doUpdate" style="white-space:nowrap">更新</button>` : `<button class="btn small sec" data-a="checkUpdate">检查更新</button>`}</div>
      <div class="muted" style="margin-top:6px">打开网站、切回来的时候会自动查；有新版本，最上面会出一条“更新”。更新前先把进度存好、同步一次，不会丢。</div></div>
    <div class="muted" style="margin:0 4px 20px">内容 ${esc(S.content.version)} · 证据 ${S.content.evidence.length} 条 · 范文 ${(S.content.essays||[]).length} 篇</div>`;
};
function settingsChanged(){
  S.P.settings.u = Date.now();
  const t = Core.today(), D = S.P.days[t];
  if(D && !Object.values(D.done||{}).some(x => x.d)) delete S.P.days[t];   // 今天还没开始：重排
  save(); render();
}
A.setv = d => { const v = /^\d+$/.test(d.v) ? +d.v : d.v; S.P.settings[d.k] = v; settingsChanged(); };
A.saveExam = () => { S.P.settings.exam = document.getElementById("exam").value || ""; settingsChanged(); toast("存好了", null, 2000); };
A.clearExam = () => { S.P.settings.exam = ""; settingsChanged(); };
A.retoken = () => go("setup", {again:true});
A.theme = d => { applyTheme(d.v); render(); };
A.pullContent = async () => { await App.refreshContent(); toast("内容已是最新", null, 2500); };
A.export = () => {
  const blob = new Blob([JSON.stringify(S.P, null, 1)], {type:"application/json"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `背诵进度-${Core.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
A.restore = d => {
  const t = +d.v; if(S.st.rs !== t){ S.st.rs = t; render(); return; }
  Store.restore(t); S.P = Store.progress(); S.st = {}; render(); toast("恢复好了（恢复前的样子也备份了）", null, 4000); App.runSync("恢复");
};
V.after_set = () => {
  const f = document.getElementById("imp"); if(!f) return;
  f.addEventListener("change", async () => {
    try{ const data = JSON.parse(await f.files[0].text()); if(!data || !data.items) throw 0;
      Store.backup("导入之前"); S.P = Core.merge(S.P, data); save(); render(); toast("导入好了（合并，没有覆盖）", null, 4000); }
    catch(e){ toast("这个文件读不懂，进度没有变", null, 4000); }
  });
};

/* ---------- 第一次打开 ---------- */
const isLocal = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
V.setup = (a={}) => {
  const cfg = Store.cfg();
  return `<div style="padding:50px 6px 0;text-align:center"><div class="lab">THE ONE DAY OF THE YEAR</div><div style="font-size:30px;font-weight:300;margin:6px 0 4px">Act One</div><div class="muted">默写背诵 · 范文拆解</div></div>
  <div class="glass card" style="margin-top:34px"><div class="zh">连上你的 GitHub 私有仓库</div><div style="font-size:14px;line-height:1.7;color:var(--ink2);margin-top:4px">卡片内容和进度存在你自己的私有仓库，别人看不到。每台设备填一次。</div>
    ${/iPad|Macintosh/.test(navigator.userAgent) && "ontouchend" in document && !navigator.standalone ? `<div class="answerbox" style="margin-top:12px;font-size:13.5px;line-height:1.7">iPad 上先别填：点 Safari 的分享按钮 → <b>添加到主屏幕</b>，以后都从主屏幕的图标打开，在那里填令牌。Safari 里和主屏幕图标里的进度是分开存的，在这里填了，图标里还要再填一次。</div>` : ""}
    <input class="field" id="repo" value="${esc(cfg.repo || DEFAULT_REPO)}" placeholder="用户名/仓库名" autocapitalize="off" autocorrect="off" spellcheck="false" style="margin-top:12px">
    <input class="field" id="tok" type="password" placeholder="粘贴令牌（github_pat_…）" autocomplete="off" style="margin-top:10px">
    <button class="btn full" data-a="connect" style="margin-top:12px">${a.again ? "换上新令牌" : "连接并取回内容 →"}</button>
    <div id="setupMsg" class="muted" style="margin-top:10px;text-align:center">${esc(S.st.msg||"")}</div>
    <details style="margin-top:8px;font-size:13.5px;color:var(--ink2)"><summary style="cursor:pointer;min-height:32px">怎么生成令牌？</summary><ol style="padding-left:20px;line-height:1.8">
      <li>GitHub 右上角头像 → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token。</li>
      <li>Repository access 选 Only select repositories，只选 <b>oneday-act1-data</b>。</li>
      <li>Permissions → Repository permissions → Contents 选 <b>Read and write</b>。</li>
      <li>生成后复制，粘贴到上面。电脑和 iPad 各填一次。</li></ol></details></div>
  ${a.again ? `<button class="btn full sec" data-a="back">先不换了</button>` : ""}
  ${isLocal() && !a.again ? `<button class="btn full sec" data-a="dev">本机测试：读本地内容（不连 GitHub）</button>` : ""}`;
};
A.connect = async () => {
  const repo = document.getElementById("repo").value.trim().replace(/^https:\/\/github.com\//,"").replace(/\/$/,""), token = document.getElementById("tok").value.trim();
  const msg = t => { const m = document.getElementById("setupMsg"); if(m) m.textContent = t; };
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo)) return msg("仓库写成 用户名/仓库名");
  if(!token) return msg("先粘贴令牌");
  const cfg = {repo, token};
  msg("连接中…");
  try{
    let info;
    try{ info = await Sync.testRepo(cfg); }
    catch(e){ if(e.kind === "missing") return msg("令牌看不到这个仓库：检查仓库名；或者到 GitHub 编辑令牌，Repository access 选 Only select repositories 并勾上 oneday-act1-data，Contents 选 Read and write。"); throw e; }
    if(!info.private) return msg("这个仓库是公开的。剧本原文不能放公开仓库，请换成私有仓库。");
    msg("取内容中…");
    const c = await Sync.pullContent(cfg);
    Store.setCfg(cfg); Store.setContent(c); App.setContent(c);
    msg("合并进度中…");
    await App.runSync("第一次连接");
    S.P = Store.progress(); S.mode = "m"; root("today"); toast("连上了 · 进度会在两台设备之间自动同步", null, 4000);
  }catch(e){
    msg(e.kind === "missing" ? "能看到仓库，但里面没有 content.json（让 Claude 重新发布一次内容）。" : e.kind === "auth" ? "令牌不对或过期了，重新复制粘贴一次。" : e.message || "连不上");
  }
};
A.dev = async () => {
  try{ const r = await fetch("../工具/输出/content.json", {cache:"no-store"}); const c = await r.json();
    Store.setCfg({dev:true}); Store.setContent(c); App.setContent(c); root("today"); }
  catch(e){ toast("读不到本地内容（../工具/输出/content.json）", null, 4000); }
};

/* ---------- 启动 ---------- */
V.loading = () => `<div class="glass card" style="margin-top:40px;text-align:center"><div class="lab">SYNC</div><div style="margin-top:6px">正在取另一台设备的进度…</div><div class="muted">没联网的话几秒后直接用这台设备上的</div></div>`;
function boot(){
  S.P = Store.progress();
  const c = Store.content();
  if(c){ try{ App.setContent(c); }catch(e){ console.error(e); } }
  if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{});
  if(S.content && Store.cfg().token){
    // 先拉别的设备的进度，再排今天（不然会按旧进度排，把另一台学过的又当新学）；最多等 8 秒，没网就用本机的
    root("loading");
    Promise.race([App.runSync("打开"), new Promise(r => setTimeout(r, 8000))]).then(() => { S.P = Store.progress(); App.reconcileDay(); root("today"); App.refreshContent(); });
  } else root(S.content ? "today" : "setup");
  document.addEventListener("visibilitychange", () => { if(document.visibilityState === "hidden") App.runSync("切走"); else { S.P = Store.progress(); } });
  window.addEventListener("online", () => App.runSync("联网"));
  window.addEventListener("offline", () => { S.sync = {state:"offline"}; App.drawTop(); });
  if("serviceWorker" in navigator && !isLocal()) navigator.serviceWorker.register("sw.js").catch(()=>{});
}
/* ---------- 新版本：打开、切回来、每 30 分钟查一次；有新的就在上面出一条“更新” ---------- */
const newer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for(let i = 0; i < 3; i++){ if((x[i]||0) !== (y[i]||0)) return (x[i]||0) > (y[i]||0); } return false; };
let latest = null, lastCheck = 0;
async function checkUpdate(manual){
  if(!manual && Date.now() - lastCheck < 60000) return;
  lastCheck = Date.now();
  try{
    const r = await fetch("version.json?t=" + Date.now(), {cache:"no-store"});
    if(!r.ok) throw 0;
    const v = (await r.json()).version;
    latest = v && newer(v, APP_VERSION) ? v : null;
  }catch(e){ if(manual){ toast("查不到新版本（没联网？）", null, 3000); return; } }
  drawUpdate();
  if(manual && !latest) toast(`已经是最新版本 v${APP_VERSION}`, null, 3000);
  if(App.cur().page === "set") render();
}
function drawUpdate(){
  let el = document.getElementById("upd");
  if(!latest){ if(el) el.remove(); return; }
  if(!el){ el = document.createElement("div"); el.id = "upd"; el.className = "upd glass"; document.body.appendChild(el); }
  el.innerHTML = `<span>有新版本 v${esc(latest)}</span><button class="btn small" data-a="doUpdate">更新</button>`;
}
A.checkUpdate = () => checkUpdate(true);
A.doUpdate = async () => {
  const el = document.getElementById("upd"); if(el) el.innerHTML = `<span>先存好进度，再更新…</span>`;
  try{ save(); await Promise.race([App.runSync("更新前"), new Promise(r => setTimeout(r, 6000))]); }catch(e){}
  try{ if(window.caches){ const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } }catch(e){}
  try{ const rg = await navigator.serviceWorker?.getRegistration(); await rg?.update(); }catch(e){}
  location.replace(location.pathname + "?u=" + Date.now());   // 带个新参数，不用浏览器里存着的旧页面
};
App.latest = () => latest;
App.APP_VERSION = APP_VERSION;
boot();
checkUpdate();
document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible") checkUpdate(); });
setInterval(() => checkUpdate(), 30 * 60000);
})();

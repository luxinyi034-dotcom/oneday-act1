/* 练这个题型（原“写一题”：认题型 → 三段打算 → 照这类题的写法写判断句）、资料（A / B / C）、证据详情 */
(function(){
"use strict";
const {S, V, A, esc, rich, stars, go, save, render} = App;
const NOAUTO = 'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"';

/* ---------- 写一题 ---------- */
const QT_KEYS = [["① 命题题", q => /命题/.test(q)], ["② How 题", q => /How/.test(q) && !/既又/.test(q)], ["③ How 既又题", q => /既又/.test(q)], ["④ 点名手法题", q => /点名手法/.test(q)], ["⑤ 人物题", q => /人物/.test(q)], ["⑥ 比较题", q => /比较/.test(q)]];
const rightTypes = q => QT_KEYS.filter(([, f]) => f(q.qtype)).map(([n]) => n);

V.write = () => {
  const notes = S.P.notes, f = App.qf || "全部";
  const Q = S.content.questions.filter(q => f === "全部" ? true : f === "写过" ? (notes[q.id]||{}).text : f === "没写过" ? !(notes[q.id]||{}).text : rightTypes(q).includes(f));
  return `<div class="muted" style="margin:0 4px 10px">挑一道题，照三步走：认题型 → 三段打算 → 写开头判断句。不用写整篇。</div>
    <div class="row wrap" style="margin-bottom:6px">${["全部", ...QT_KEYS.map(k => k[0]), "没写过", "写过"].map(k => `<button class="chip ${k===f?"on":""}" data-a="qf" data-v="${k}">${k}</button>`).join("")}</div>
    <div class="glass card">${Q.length ? "" : `<div class="muted">这一类没有题</div>`}${Q.map(q => `<button class="item" data-a="openQ" data-v="${q.id}"><div class="row"><span class="tag sand">${esc(q.qtype)}</span><span class="muted">${esc(q.source)}</span><span class="sp"></span>${(notes[q.id]||{}).text ? `<span class="tag">写过</span>` : ""}</div><div class="q s15" style="margin-top:4px">${esc(q.prompt)}</div></button>`).join("")}</div>`;
};
/* 练这个题型（12-11 v0.6.1，设计稿 A4）：认题型 → 判断句 → 三段各用哪句 → 每段的证据 → 对照参考。
   存在 notes[题目 id]：text = 判断句（以前就有），pk = 三段选了哪句，ev = 三段写的证据编号，u = 修改时间 */
const STEPS5 = ["认题型", "判断句", "三段各用哪句", "证据", "对照参考"];
function noteOf(id){ return S.P.notes[id] || {}; }
function saveNote(id, patch){ S.P.notes[id] = {...noteOf(id), ...patch, u:Date.now()}; save(); }
/* 三段的选项：这道题参考打算里的句子（每段第一句）+ 同一张卡的另外一两句，打乱但每次一样 */
function paraOptions(q){
  const paras = App.planParas(q), right = paras.map(p => (p.find(x => !/^E\d\d$/.test(x.lab)) || p[0] || {}).x).filter(Boolean);
  const C = S.content, pool = [];
  right.forEach(x => {
    const t = C.themes.find(t => t.sentences.some(s => s.id === x.id)) || C.characters.find(c => c.sentences.some(s => s.id === x.id)) || C.tech.find(t => t.sentences.some(s => s.id === x.id));
    if(t) t.sentences.forEach(s => pool.push(s));
  });
  const ids = new Set(right.map(x => x.id)), extra = pool.filter((s, i, a) => !ids.has(s.id) && a.findIndex(y => y.id === s.id) === i).slice(0, 2);
  const h = x => [...(q.id + x.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return {right, opts: [...right, ...extra].filter((x, i, a) => a.findIndex(y => y.id === x.id) === i).sort((a, b) => h(a) - h(b))};
}
const labOf = id => { const C = S.content;
  for(const t of C.themes){ const s = t.sentences.find(s => s.id === id); if(s) return `${t.short} · ${s.role}`; }
  for(const c of C.characters){ const i = c.sentences.findIndex(s => s.id === id); if(i >= 0) return `人物 ${c.name} ${"①②③④⑤"[i]}`; }
  for(const t of C.tech){ const i = t.sentences.findIndex(s => s.id === id); if(i >= 0) return `手法 ${t.name} ${"①②③④⑤"[i]}`; }
  return ""; };
V.question = ({id}) => {
  const q = S.content.questions.find(x => x.id === id), st = S.st, s = st.ws || 0, right = rightTypes(q), n = noteOf(q.id);
  const picked = st.picked || [], ti = App.typeIdx(q), PN = ti >= 0 ? App.PARA[ti] : ["第 1 段", "第 2 段", "第 3 段"];
  const qt = S.content.general.qtypes.filter(t => right.includes(t.name));
  let h = `<div class="step">${STEPS5.map((x,j) => `<button style="all:unset;flex:1" data-a="ws" data-v="${j}"><span style="display:block" class="${j===s?"on":j<s?"done":""}">${j+1} ${x}</span></button>`).join("")}</div>
    <div class="glass card"><div class="row"><span class="tag sand">${esc(q.source)}</span><span class="sp"></span><button class="link" data-a="openMap" data-v="${q.id}">作文地图 ›</button></div><div class="q" style="margin-top:4px">${esc(q.prompt)}</div></div>`;
  const next = (lab = "下一步 →") => `<button class="btn small" data-a="ws" data-v="${s+1}" style="margin-top:10px">${lab}</button>`;
  if(s === 0){
    const found = right.every(r => picked.includes(r));
    h += `<div class="zh" style="margin:0 4px 8px">这道题是哪一类？可能不止一类，点你认为对的</div>`
      + QT_KEYS.map(([nm]) => `<button class="opt ${picked.includes(nm) ? (right.includes(nm) ? "ok" : "no") : ""}" data-a="pickQT" data-v="${nm}">${nm}${picked.includes(nm) ? (right.includes(nm) ? " ✓" : " ✗") : ""}</button>`).join("");
    if(found || st.reveal){
      h += `<div class="glass card fade"><div class="zh">参考：<b>${esc(q.qtype)}</b> · 三段：${PN.map(esc).join(" / ")}</div>${/引文/.test(q.qtype) ? `<div style="margin-top:6px;font-size:14px">${esc(S.content.general.qtype_notes[0])}</div>` : ""}
        ${qt.map(t => `<div class="line"><b>${esc(t.name)}</b><div class="muted">怎么认：${esc(t.spot)}</div><div style="font-size:14px">主题句去哪拿：${esc(t.where)}</div>${t.note ? `<div class="muted">${esc(t.note)}</div>` : ""}</div>`).join("")}${next()}</div>`;
    } else if(picked.length) h += `<button class="link" data-a="revealQT">看答案</button>`;
  } else if(s === 1){
    const t0 = qt[0] || {steps:[]};
    h += `<div class="glass card"><div class="lab">开头判断句 · 照这个句头写</div>${t0.steps[0] ? `<div class="q s15" style="margin-top:6px">${rich(t0.steps[0].head)}</div><div class="qt-ex">例（另一道题）：${rich(t0.steps[0].example)}</div>` : ""}
      <textarea id="mine" ${NOAUTO} style="margin-top:10px" placeholder="In Act One, Seymour …">${esc(n.text||"")}</textarea>
      <div class="row" style="margin-top:10px"><button class="btn small sec" data-a="saveMine">存下来</button><span class="sp"></span><button class="btn small" data-a="ws" data-v="2">存好，下一步 →</button></div></div>`;
  } else if(s === 2){
    const {right: R, opts} = paraOptions(q), pk = st.pk || n.pk || [];
    h += `<div class="glass card"><div class="zh">三段的第一句各用哪句？每段点一句（可以先看卡片中文再选）。${R.length < 3 ? "这道题第一幕的材料不够三段，参考打算里写了原因。" : ""}</div>
      ${PN.slice(0, Math.max(R.length, 1)).map((pn, k) => `<div class="pkrow"><div class="pkh"><span class="pnum ${App.PCLS[k]}">第 ${k+1} 段 · ${esc(pn)}</span></div>
        ${opts.map(o => { const on = pk[k] === o.id, done = st.pkShown, ok = R[k] && R[k].id === o.id;
          return `<button class="opt ${on ? (done ? (ok ? "ok" : "no") : "sel") : done && ok ? "ok" : ""}" data-a="pickPara" data-k="${k}" data-v="${o.id}"><span class="q s15">${rich(o.text)}</span>${o.tr ? `<div class="trz">${esc(o.tr)}</div>` : ""}${done ? `<div class="muted">${esc(labOf(o.id))}</div>` : ""}</button>`; }).join("")}</div>`).join("")}
      ${st.pkShown ? `<div class="look"><span class="k">参考打算</span>${esc(q.plan)}</div>${next()}` : `<button class="btn small" data-a="pkShow" style="margin-top:10px">对答案</button>`}</div>`;
  } else if(s === 3){
    const {right: R} = paraOptions(q), ev = st.ev || n.ev || [];
    h += `<div class="glass card"><div class="zh">每段挑 2–3 条证据，写编号就行（比如 E01 E22），不知道编号写关键词也行。</div>
      ${R.map((x, k) => { const want = (x.evidence||[]).map(id => S.EV[id] && S.EV[id].no).filter(Boolean), got = (ev[k]||"").toUpperCase().match(/E\d\d/g) || [];
        return `<div class="pkrow"><div class="pkh"><span class="pnum ${App.PCLS[k]}">第 ${k+1} 段 · ${esc(PN[k]||"")}</span><span class="muted" style="margin-left:8px">${rich(x.text).slice(0, 400)}</span></div>
          <input class="field evin" data-k="${k}" value="${esc(ev[k]||"")}" placeholder="E__ E__ E__" ${NOAUTO}>
          ${st.evShown ? `<div class="look"><span class="k">卡上配的证据 · 你写对 ${got.filter(g => want.includes(g)).length} / ${want.length}</span>${(x.evidence||[]).map(id => S.EV[id]).filter(Boolean).map(e => `<button class="src go" data-a="openEv" data-v="${e.id}">${e.no} ${esc(e.zh)}</button>`).join("")}<div class="muted" style="margin-top:4px">用卡外的证据也可以，只要能证明这一段的主题句。</div></div>` : ""}</div>`; }).join("")}
      ${st.evShown ? next("看整篇对照 →") : `<button class="btn small" data-a="evShow" style="margin-top:10px">对照卡上的证据</button>`}</div>`;
  } else {
    h += `<div class="glass card"><div class="lab">你的打算</div>
      <div class="line"><span class="tag">判断句</span><div class="q s15">${esc(n.text || "（还没写）")}</div></div>
      ${(n.pk||[]).map((pid, k) => `<div class="line"><span class="tag">第 ${k+1} 段</span><span class="muted">${esc(labOf(pid))} · 证据 ${esc((n.ev||[])[k] || "—")}</span></div>`).join("")}
      <button class="btn small" data-a="openMap" data-v="${q.id}" style="margin-top:10px">和作文地图对照 →</button></div>
      ${qt.map(t => `<details class="glass card"><summary class="lab" style="cursor:pointer">${esc(t.name)} · 整篇句头（展开）</summary>${t.steps.map(x => `<div class="line"><div class="row"><span class="tag">${esc(x.pos)}</span><span class="muted">${esc(x.do)}</span></div><div class="q s15" style="margin-top:4px">${rich(x.head)}</div></div>`).join("")}</details>`).join("")}`;
  }
  return h;
};
A.pickPara = d => { const id = App.cur().args.id, pk = (S.st.pk || noteOf(id).pk || []).slice(); pk[+d.k] = d.v; S.st.pk = pk; S.st.pkShown = false; saveNote(id, {pk}); render(); };
A.pkShow = () => { S.st.pkShown = true; render(); };
const readEv = () => { const id = App.cur().args.id, ev = (S.st.ev || noteOf(id).ev || []).slice(); document.querySelectorAll(".evin").forEach(i => ev[+i.dataset.k] = i.value); S.st.ev = ev; saveNote(id, {ev}); };
A.evShow = () => { readEv(); S.st.evShown = true; render(); };
A.openQ = d => go("question", {id:d.v});
A.qf = d => { App.qf = d.v; render(); };
/* 参考打算里提到的卡片句子（“代际 推”“人物 Hughie ①”“布景与道具”这类），找出来直接给原句。
   12-11：每句记下它在打算里的第几段（按“→”分段），作文地图用；同一个角色在打算里出现几次（“代际 转 → 代际 转”），第几次就取第几句 */
function planSentences(plan){
  const C = S.content, out = [], seen = new Set();
  const main = plan.split("；")[0];
  const segOf = i => (main.slice(0, i).match(/→/g) || []).length;
  const add = (lab, x, seg) => { if(x && !seen.has(seg + ":" + x.id)){ seen.add(seg + ":" + x.id); out.push({lab, x, seg}); } };
  const names = [];
  C.themes.forEach(t => names.push([t.short, {k:"theme", o:t}]));
  C.characters.forEach(c => names.push([c.name, {k:"char", o:c}]));
  C.tech.forEach(t => { names.push([t.name, {k:"tech", o:t}]); names.push([t.name.slice(0,2), {k:"tech", o:t}]); });
  const esc2 = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  names.sort((a,b) => b[0].length - a[0].length);
  const re = new RegExp(names.map(n => esc2(n[0])).join("|") + "|[立推转]|[①②③④⑤]|E\\d\\d", "g");
  // 括号里的是补充说明（“（Alf 的尊严）”“（转）”），不当作要用的卡片
  const bare = main.replace(/（[^）]*）/g, m => " ".repeat(m.length));
  const toks = [...bare.matchAll(re)].map(m => ({t:m[0], seg:segOf(m.index), hint:(main.slice(m.index + m[0].length).match(/^\s*（([^）]*)）/) || [])[1] || ""}));
  let cur = null; const roleSeen = {}, roleCount = {};
  { let c0 = null; toks.forEach(({t}) => { const nm = names.find(n => n[0] === t); if(nm){ c0 = nm[1]; return; } if(c0 && c0.k === "theme" && /[立推转]/.test(t)){ const k = c0.o.short + t; roleCount[k] = (roleCount[k]||0) + 1; } }); }
  C.pairs.forEach(p => { if(plan.includes(p.name)) p.rows.forEach((r, i) => add(`${p.name} · ${i+1}`, {id:"pair"+p.name+i, text:r.point, evidence:[r.a, r.b]}, i)); });
  toks.forEach(({t:tk, seg, hint}, i) => {
    const nm = names.find(n => n[0] === tk);
    if(nm){ cur = nm[1]; if(cur.k === "tech" && !/[①②③④⑤]/.test((toks[i+1]||{}).t||"")) cur.o.sentences.forEach(s => add(cur.o.name, s, seg)); return; }
    if(/^E\d\d$/.test(tk)){ const e = C.evidence.find(x => x.no === tk); if(e) add(tk, {id:e.id, text:e.snip, evidence:[e.id]}, seg); return; }
    if(!cur) return;
    if(/[立推转]/.test(tk) && cur.k === "theme"){
      const k = cur.o.short + tk, all = cur.o.sentences.filter(s => s.role === tk), n = roleSeen[k] = (roleSeen[k]||0) + 1;
      // 括号里的提示（“truce”“Hughie 也不全对”）里有英文词、只在其中一句出现，就取那一句
      const ws = hint.match(/[A-Za-z]{3,}/g) || [], byHint = all.filter(s => ws.some(w => s.text.toLowerCase().includes(w.toLowerCase())));
      (byHint.length === 1 ? byHint : roleCount[k] > 1 && all[n-1] ? [all[n-1]] : all).forEach(s => add(`${cur.o.short} · ${tk}`, s, seg));
    }
    if(/[①②③④⑤]/.test(tk) && cur.k !== "theme") add(`${cur.o.name} ${tk}`, cur.o.sentences["①②③④⑤".indexOf(tk)], seg);
  });
  return out;
}
App.planSentences = planSentences; App.QT_KEYS = QT_KEYS; App.rightTypes = rightTypes;
A.ws = d => { const m = document.getElementById("mine"); if(m && m.value !== (noteOf(App.cur().args.id).text||"")) saveNote(App.cur().args.id, {text:m.value}); if(document.querySelector(".evin")) readEv(); S.st.ws = +d.v; S.st.pkShown = S.st.evShown = false; render(); window.scrollTo(0,0); };
A.pickQT = d => { const p = S.st.picked = S.st.picked || []; if(!p.includes(d.v)) p.push(d.v); render(); };
A.revealQT = () => { S.st.reveal = true; S.st.picked = [...new Set([...(S.st.picked||[]), ...rightTypes(S.content.questions.find(x => x.id === App.cur().args.id))])]; render(); };
A.showPlan = () => { const p = document.getElementById("plan"); if(p) S.st.plan = p.value; S.st.shown = true; render(); };
A.saveMine = () => { saveNote(App.cur().args.id, {text:document.getElementById("mine").value}); App.toast("存好了", null, 2500); };

/* ---------- 资料 ---------- */
/* 进度用一个小符号：○ 还没学 · ● 在学 · ✓ 已掌握（12-10 她说满屏“还没学”太丑）；完整文字放在 title 里 */
const st = (id) => { if(!S.byId[id]) return ""; const p = S.P.items[id], t = App.status(id);
  const k = !p ? "new" : p.m ? "done" : "learn";
  return `<span class="stv ${k}" data-st="${id}" title="${esc(t)}" aria-label="${esc(t)}">${k === "done" ? "✓" : ""}</span>`; };
const sline = (x, extra="") => `<div class="line"><div class="q s15">${extra}${rich(x.text)}</div>${st(x.id)}</div>`;
V.res = () => {
  const seg = S.st.seg || App.lastSeg || "C"; App.lastSeg = seg;
  let h = `<div class="findbox"><input class="field" id="find" type="search" placeholder="搜原文、中文要点或编号（比如 tea、茶、E37）" value="${esc(App.findQ||"")}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" ><button class="findx" data-a="findClear" ${App.findQ ? "" : "hidden"}>✕ 退出搜索</button></div>
    <div id="findOut"></div><div id="resBody" ${App.findQ ? "hidden" : ""}>`;
  // A / B / C 切换和下面的小标签放进一条吸顶栏，往下滑也在（12-10）
  const body = seg === "A" ? resA() : seg === "B" ? resB() : resC();
  const cut = body.indexOf("<!--/chips-->");
  const chips = cut >= 0 ? body.slice(0, cut) : "", rest = cut >= 0 ? body.slice(cut) : body;
  return h + `<div class="resbar glass" id="resbar"><div class="seg">${[["A","写法"],["B","主题卡"],["C","证据库"]].map(([k,l]) => `<button data-a="seg" data-v="${k}" class="${seg===k?"on":""}">${l}</button>`).join("")}</div><button class="zht ${zhAll()?"on":""}" data-a="zhAll">中文：${zhAll() ? "全部显示" : "点开才显示"}</button>${chips.replace('class="row wrap"', 'class="row rchips"')}</div>
    <div class="legend"><span><i class="lg-must"></i>要背</span><span><i class="lg-look"></i>只查不背</span><span class="sp"></span><span><span class="stv new"></span>还没学</span><span><span class="stv learn"></span>在学</span><span><span class="stv done">✓</span>已掌握</span></div>` + `<div class="col1 ${zhAll() ? "zhall" : ""}">${rest}</div>` + `</div>`;
};
/* 中文（12-11，规范 7.34）：资料里默认收起，每句旁“中”点开；顶上开关全部显示，每台设备各自记 */
const ZK = "oneday-act1:zh";
const zhAll = () => localStorage.getItem(ZK) === "1";
A.zhAll = () => { localStorage.setItem(ZK, zhAll() ? "0" : "1"); render(); };
A.zh1 = (d, b) => { const t = b.nextElementSibling; if(t){ t.classList.toggle("open"); b.classList.toggle("on"); } };
const TRM = () => { if(App._trv !== S.content.version){ App._trv = S.content.version; App._trm = {}; S.items.forEach(i => { if(i.tr) App._trm[i.id] = i.tr; }); } return App._trm; };
const zh = id => { const t = TRM()[id]; return (S.byId[id] ? `<button class="zbtn drb" data-a="drill" data-v="${id}">练</button>` : "") + (t ? `<button class="zbtn" data-a="zh1">中</button><div class="trz rz">${esc(t)}</div>` : ""); };
A.drill = d => go("drill", {id:d.v});
/* ---------- 跳转（12-10）：任何地方提到 A / B / C 里的东西，都能点过去 ---------- */
const anc = id => `<span class="anc" id="S-${id}"></span>`;
const SECS = {"题型":"题型", "开头":"开头", "背景句":"背景句", "段落句式":"段落句式", "分析三层":"分析三层", "结尾":"结尾", "词块":"词块", "扣题口诀":"扣题口诀", "各部分多长":"各部分多长", "剧情事实":"要记的剧情事实"};
// 页面元素 id → 它在资料页哪一格（A / B 的哪个小类）
function placeOf(el){
  if(el.startsWith("A-")) return {seg:"A"};
  if(el.startsWith("T-")) return {seg:"B", sub:"主题"};
  if(el.startsWith("K-")) return {seg:"B", sub:"手法"};
  if(el.startsWith("R-")) return {seg:"B", sub:"人物"};
  if(el.startsWith("P-")) return {seg:"B", sub:"对照"};
  if(el.startsWith("S-")){
    const id = el.slice(2), C = S.content, G = C.general;
    if(C.themes.some(t => t.views.some(v => v.id === id) || t.sentences.some(x => x.id === id))) return {seg:"B", sub:"主题"};
    if(C.tech.some(t => t.sentences.some(x => x.id === id))) return {seg:"B", sub:"手法"};
    if(C.characters.some(c => c.sentences.some(x => x.id === id))) return {seg:"B", sub:"人物"};
    return {seg:"A"};
  }
  return {seg:"C"};
}
function findTarget(cat, sub, html){
  const i = html.indexOf('data-st="'); if(i >= 0) return "S-" + html.slice(i + 9, html.indexOf('"', i + 9));
  if(cat === "A") return "A-" + (SECS[sub] || sub);
  const [kind, name] = sub.split(" · "), C = S.content;
  if(kind === "主题") return "T-" + (C.themes.find(t => t.name === name) || {}).short;
  if(kind === "手法") return "K-" + C.tech.findIndex(t => t.name === name);
  if(kind === "人物") return "R-" + name;
  if(kind === "对照") return "P-" + C.pairs.findIndex(p => p.name === name);
  return "";
}
A.goTo = d => {
  const el = d.el; if(!el) return;
  if(el === "A-题型"){ App.findQ = ""; go("types"); return; }   /* 题型 12-11 搬去了“题型”页 */
  const pl = placeOf(el);
  App.findQ = "";
  /* 从今天 / 范文 / 证据页跳来：压进栈，留着“返回”；已经在资料页里跳：原地换 */
  if(App.cur().page !== "res"){ App.keep(); S.mode = "m"; S.stack.push({page:"res", args:{}}); }
  S.st = {seg: pl.seg, sub: pl.sub}; App.lastSeg = pl.seg; App.render();
  setTimeout(() => {
    const t = document.getElementById(el); if(!t) return;
    const box = t.closest(".must,.line,.qt,.look") || t.closest(".card") || t;
    const off = (document.getElementById("top")?.offsetHeight || 0) + (document.getElementById("resbar")?.offsetHeight || 0) + 16;
    window.scrollTo({top: box.getBoundingClientRect().top + scrollY - off, behavior: "smooth"});
    box.classList.add("flash"); setTimeout(() => box.classList.remove("flash"), 2200);
  }, 60);
};
App.goTo = A.goTo;
// “B1 · B2 · B6”这样的背景句编号变成能点的
const bgLinks = txt => esc(txt).replace(/B\d+/g, no => { const x = S.content.general.context.find(c => c.no === no); return x ? `<button class="src go" data-a="goTo" data-el="S-${x.id}">${no}</button>` : no; });
// 范文来源（A / B 的说明文字）→ 资料页的位置
App.srcTarget = x => {
  const C = S.content, G = C.general, L = x.label || "";
  if(x.kind === "A"){
    const m = L.match(/背景句\s*(B\d+)/); if(m){ const c = G.context.find(c => c.no === m[1]); if(c) return "S-" + c.id; }
    for(const [k, sec] of [["开头","开头"],["题型","题型"],["分析三层","分析三层"],["结尾","结尾"],["扣题","扣题口诀"],["连接词","词块"],["段尾句式","段落句式"],["第二条证据句式","段落句式"],["句式","段落句式"]]) if(L.startsWith(k)) return "A-" + sec;
    return "";
  }
  if(x.kind === "B"){
    const ch = C.characters.find(c => L.startsWith("人物页 " + c.name));
    if(ch){ const n = "①②③④⑤".indexOf((L.match(/[①②③④⑤]/)||[""])[0]); return ch.sentences[n] ? "S-" + ch.sentences[n].id : "R-" + ch.name; }
    const th = C.themes.find(t => L.startsWith(t.short));
    if(th){ const tail = (L.split("：")[1] || "").trim(); const s = th.sentences.find(x => tail && x.text.includes(tail.replace(/…$/, "").slice(0, 30))); return s ? "S-" + s.id : "T-" + th.short; }
  }
  return "";
};
// 某条证据被 B 的哪些句子用到
App.usedInB = id => {
  const C = S.content, out = [];
  C.themes.forEach(t => t.sentences.forEach(s => (s.evidence||[]).includes(id) && out.push({lab:`主题 · ${t.name} · ${s.role}`, s})));
  C.tech.forEach(t => t.sentences.forEach(s => (s.evidence||[]).includes(id) && out.push({lab:`手法 · ${t.name}`, s})));
  C.characters.forEach(c => c.sentences.forEach((s,i) => (s.evidence||[]).includes(id) && out.push({lab:`人物 · ${c.name} ${"①②③④⑤"[i]||""}`, s})));
  return out;
};

/* 搜索：A / B / C 三份资料里看得到的字都搜；不分大小写；结果按 A、B、C 分组 */
function findHtml(q){
  const n = s => String(s||"").toLowerCase().replace(/[‘’]/g,"'").replace(/[*_`]/g,"");
  const k = n(q).trim().replace(/\s+/g," "); if(!k) return "";
  // 英文先按词头找（搜 tea 不会找到 instead）；词头找不到再按任意位置找
  const esc2 = x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const wre = /^[a-z0-9' -]+$/.test(k) ? new RegExp("\\b" + esc2(k)) : null;
  const run = loose => {
    const hit = (...xs) => xs.some(x => (wre && !loose) ? wre.test(n(x)) : n(x).includes(k));
    const C = S.content, G = C.general, R = {A:[], B:[], C:[]};
    const add = (cat, sub, html) => R[cat].push({sub, html: cat === "C" ? html : `<div class="fgo" data-a="goTo" data-el="${esc(findTarget(cat, sub, html))}">${html}<span class="fgo-arr">在资料里看 ›</span></div>`});
    const line = (tag, body, extra) => `<div class="fline">${tag ? `<span class="tag">${esc(tag)}</span>` : ""}<div class="q s15">${body}</div>${extra||""}</div>`;
    // A 通用
    G.qtypes.forEach(t => { if(hit(t.name, t.spot, t.example, t.where, t.note)) add("A", "题型", line(t.name, esc(t.example), `<div class="muted">主题句去哪拿：${esc(t.where)}</div>`)); });
    (G.qtype_notes||[]).forEach(x => { if(hit(x)) add("A", "题型", line("", esc(x))); });
    G.intro.forEach(x => { if(hit(x.part, x.text, x.note)) add("A", "开头", line(x.part, rich(x.text), st(x.id))); });
    G.context.forEach(x => { if(hit(x.no, x.text, x.fits)) add("A", "背景句", line(x.no, rich(x.text), `<div class="muted">适合：${esc(x.fits)}</div>${st(x.id)}`)); });
    (G.context_use||[]).forEach(x => { if(hit(x)) add("A", "背景句", line("", esc(x))); });
    G.steps.forEach(s2 => s2.patterns.forEach(p => { if(hit(s2.step, s2.role, p.text)) add("A", "段落句式", line(s2.step, rich(p.text), st(p.id))); }));
    G.layers.forEach(x => { if(hit(x.layer, x.text)) add("A", "分析三层", line(x.layer, rich(x.text))); });
    G.conclusion.forEach(x => { if(hit(x.part, x.text, x.note)) add("A", "结尾", line(x.part, rich(x.text), st(x.id))); });
    G.phrases.forEach(g => g.items.forEach(p => { if(hit(g.group, p.en, p.zh)) add("A", "词块", line(g.group, esc(p.en), `<div class="muted">${esc(p.zh)}</div>`)); }));
    G.kouti.forEach(x => { if(hit(x.where, x.text)) add("A", "扣题口诀", line(x.where, rich(x.text))); });
    G.length.forEach(x => { if(hit(x.part, x.words, x.what)) add("A", "各部分多长", line(x.part, esc(x.what), `<div class="muted">${esc(x.words)}</div>`)); });
    G.facts.forEach(x => { if(hit(x)) add("A", "剧情事实", line("", rich(x))); });
    // B 主题卡
    C.themes.forEach(t => {
      t.views.forEach(v => { if(hit(v.text)) add("B", "主题 · " + t.name, line("观点", rich(v.text), st(v.id))); });
      t.sentences.forEach(x => { if(hit(x.text)) add("B", "主题 · " + t.name, line(x.role, rich(x.text), st(x.id) + `<div>${evLinks(x.evidence)}</div>`)); });
      if(hit(t.name, t.en, t.keywords, t.background, t.questions)) add("B", "主题 · " + t.name, line("关键词", esc(t.keywords), `<div class="muted">背景：${esc(t.background)}</div>`));
    });
    C.tech.forEach(t => t.sentences.forEach(x => { if(hit(t.name, t.en, x.text)) add("B", "手法 · " + t.name, line("", rich(x.text), st(x.id) + `<div>${evLinks(x.evidence)}</div>`)); }));
    C.characters.forEach(c => {
      if(hit(c.teacher, c.angle)) add("B", "人物 · " + c.name, line("老师", rich(c.teacher||""), `<div class="muted">${esc(c.angle||"")}</div>`));
      c.sentences.forEach((x,i) => { if(hit(c.name, x.text)) add("B", "人物 · " + c.name, line("①②③④⑤"[i]||"", rich(x.text), st(x.id) + `<div>${evLinks(x.evidence)}</div>`)); });
    });
    C.pairs.forEach(p => {
      if(hit(p.name, p.thesis)) add("B", "对照 · " + p.name, line("", rich(p.thesis)));
      p.rows.forEach(r => { if(hit(r.point)) add("B", "对照 · " + p.name, line("", esc(r.point), `<div>${evLinks([r.a, r.b])}</div>`)); });
    });
    // C 证据库
    C.evidence.forEach(e => { if(hit(e.no, e.text, e.snip, e.zh, e.context, e.restate, e.why, ...Object.values(e.analysis||{}))) add("C", "", `<button class="item" data-a="openEv" data-v="${e.id}"><div class="row"><b>${e.no}</b><span class="muted">${e.page}</span>${stars(e.stars)}<span class="sp"></span>${st(e.id)}</div><div class="must cev"><div class="q s15">${rich(e.snip)}</div></div><div class="look cz">${esc(e.zh)}</div></button>`); });
    return R;
  };
  let R = run(false), loose = false;
  if(wre && !R.A.length && !R.B.length && !R.C.length){ R = run(true); loose = true; }
  const total = R.A.length + R.B.length + R.C.length;
  const names = {A:"写法（原 A）", B:"主题卡（原 B）", C:"证据库（原 C）"};
  const group = list => { let h = "", last = null; list.forEach(x => { if(x.sub && x.sub !== last){ h += `<div class="fsub">${esc(x.sub)}</div>`; last = x.sub; } h += x.html; }); return h; };
  return `<div class="muted" style="margin:0 4px 10px">找到 ${total} 条${loose && total ? "（没有以它开头的词，下面是包含它的）" : ""}${total ? " · " + ["A","B","C"].filter(c => R[c].length).map(c => `<a class="link" href="#F-${c}" data-a="fjump" data-v="${c}">${c} ${R[c].length}</a>`).join(" · ") : ""}</div>`
    + ["A","B","C"].filter(c => R[c].length).map(c => `<div class="glass card fgroup" id="F-${c}"><div class="row"><b style="font-size:17px">${names[c]}</b><span class="muted">${R[c].length} 条</span></div>${group(R[c])}</div>`).join("");
}
A.findClear = () => { App.findQ = ""; const f = document.getElementById("find"); if(f){ f.value = ""; f.blur(); f.dispatchEvent(new Event("input")); } window.scrollTo(0,0); };
A.fjump = d => document.getElementById("F-" + d.v)?.scrollIntoView({behavior:"smooth", block:"start"});
/* 横屏两列：iPad Safari 的 CSS 多栏（column-count）配玻璃效果会画错，改成两个真列，按高度把卡片轮流放进矮的那列 */
function splitCols(){
  const box = document.querySelector(".cols-A,.cols-B"); if(!box || box.dataset.split) return;
  if(window.innerWidth < 1000) return;
  const items = [...box.children].filter(x => x.matches(".glass.card")); if(items.length < 2) return;
  const lead = [...box.children].filter(x => !x.matches(".glass.card"));
  const a = document.createElement("div"), b = document.createElement("div"); a.className = b.className = "col";
  const wrap = document.createElement("div"); wrap.className = "col2"; wrap.append(a, b);
  box.append(wrap); lead.forEach(x => box.insertBefore(x, wrap));
  items.forEach(it => (a.offsetHeight <= b.offsetHeight ? a : b).appendChild(it));
  box.dataset.split = "1";
}
let lastW = window.innerWidth;
window.addEventListener("resize", () => { const w = window.innerWidth; if((w >= 1000) !== (lastW >= 1000) && App.cur().page === "res") App.render(); lastW = w; });
V.after_res = () => {
  const tp = document.getElementById("top"); if(tp) document.documentElement.style.setProperty("--toph", tp.offsetHeight + "px");
  const f = document.getElementById("find"), out = document.getElementById("findOut"), body = document.getElementById("resBody");
  const x = document.querySelector(".findx");
  const run = () => { App.findQ = f.value; out.innerHTML = findHtml(f.value); body.hidden = !!f.value.trim(); if(x) x.hidden = !f.value; };
  f.addEventListener("input", run); if(App.findQ) run();
};
/* 跳到某一节：留出顶栏和吸顶栏的高度 */
A.jump = d => { const el = document.getElementById("A-" + d.v); if(!el) return;
  const off = (document.getElementById("top")?.offsetHeight || 0) + (document.getElementById("resbar")?.offsetHeight || 0) + 12;
  window.scrollTo({top: el.getBoundingClientRect().top + scrollY - off, behavior:"smooth"}); };
A.seg = d => { S.st = {seg:d.v}; App.lastSeg = d.v; render(); };

function resA(){
  const G = S.content.general;
  const sec = (k, lab, sub, body) => `<div class="glass card" id="A-${k}" style="scroll-margin-top:110px"><div class="row"><b style="font-size:17px">${lab}</b>${sub ? `<span class="muted" style="margin-left:8px">${sub}</span>` : ""}</div>${body}</div>`;
  const real = t => (String(t).match(/[A-Za-z]{2,}/g) || []).length >= 3;
  const arow = (n, head, x, body, extra) => `<div class="arow"><span class="an">${n}</span><div style="flex:1;min-width:0"><div class="ak">${head}</div>${body}${extra||""}${x ? anc(x.id) + zh(x.id) : ""}</div>${x ? st(x.id) : ""}</div>`;
  const tagM = x => x.stars ? `<span class="tag">要背</span>` : `<span class="tag sand">知道就行</span>`;
  const len = k => (G.length.find(x => x.part.includes(k)) || {}).words || "";
  return `<div class="row wrap" style="margin-bottom:6px">${["开头", "段落句式", "分析三层", "结尾", "背景句", "词块", "要记的剧情事实", "各部分多长", "扣题口诀"].map(k => `<button class="chip" data-a="jump" data-v="${k}">${k === "段落句式" ? "主体段六步" : k === "要记的剧情事实" ? "剧情事实" : k === "各部分多长" ? "篇幅" : k === "扣题口诀" ? "扣题" : k}</button>`).join("")}</div><!--/chips-->`
  + `<div class="muted" style="margin:0 4px 10px">按作文从头到尾的顺序排。题型（三段怎么分、判断句怎么写）在底部“题型”页。</div>`
  + sec("开头", "开头", len("开头"), G.intro.map((x, k) => real(x.text)
      ? arow(k+1, `${esc(x.part)} ${tagM(x)}`, x, `<div class="q s15">${rich(x.text)}</div>`, x.note ? `<div class="muted">${esc(x.note)}</div>` : "")
      : arow(k+1, `${esc(x.part)} <span class="tag sand">${/判断/.test(x.part) ? "看题型" : "说明 · 不背"}</span>`, null, `<div class="muted">${esc(x.text)}${x.note ? "（" + esc(x.note) + "）" : ""}</div>`)).join(""))
  + sec("段落句式", "主体段六步", len("主体") || "每段都按这六步写", G.steps.map((s, k) => arow(k+1, `${esc(s.step)} <span class="muted">· ${esc(s.role)}</span>`, null,
      s.patterns.map(p => `<div class="pline"><div class="q s15">${rich(p.text)}${p.stars ? ` <span class="tag">要背</span>` : ""}</div>${anc(p.id)}${zh(p.id)}${st(p.id)}</div>`).join(""))).join(""))
  + sec("分析三层", "分析三层", "第 3 步“分析”怎么写深", G.layers.map(x => look(x.layer, rich(x.text))).join(""))
  + sec("结尾", "结尾", len("结尾"), G.conclusion.map((x, k) => real(x.text)
      ? arow(k+1, `${esc(x.part)} ${tagM(x)}`, x, `<div class="q s15">${rich(x.text)}</div>`, x.note ? `<div class="muted">适合：${esc(x.note)}</div>` : "")
      : arow(k+1, esc(x.part), null, `<div class="muted">${esc(x.text)}</div>`)).join(""))
  + sec("背景句", "背景句", "开头第一、二句用 · 按题目挑", G.context.map(x => arow(x.no, `${x.teacher ? "老师原话 " : ""}${tagM(x)}`, x, `<div class="q s15">${rich(x.text)}</div>`, `<div class="muted">适合：${esc(x.fits)}</div>`)).join("") + (G.context_use.length ? look("怎么用", G.context_use.map(esc).join("<br>")) : ""))
  + sec("词块", "词块", "写分析时换着用", G.phrases.map(g => `<div class="sstep"><b>${esc(g.group)}</b></div>` + g.items.map(p => `<div class="pline"><div class="q s15">${esc(p.en)} <span class="muted" style="font-family:var(--ui)">${esc(p.zh)}</span>${p.stars ? ` <span class="tag">要背</span>` : ""}</div>${anc(p.id)}${st(p.id)}</div>`).join("")).join(""))
  + sec("要记的剧情事实", "要记的剧情事实", "写情境时别弄错", look("", G.facts.map(rich).join("<br><br>")))
  + sec("各部分多长", "篇幅", "", G.length.map(x => `<div class="line"><b>${esc(x.part)}</b> <span class="muted">${esc(x.words)}</span><div style="font-size:14px">${esc(x.what)}</div></div>`).join(""))
  + sec("扣题口诀", "扣题", "每段怎么回到题目", G.kouti.map(x => `<div class="line"><span class="tag">${esc(x.where)}</span>${rich(x.text)}</div>`).join(""));
}
/* 要背的：左边一条色线 + 正文字；只查的：浅底小框、字小一号（设计规范 7.22） */
const must = (k, body, extra, role, id) => `<div class="must ${role ? "r" + role : ""}">${k ? `<div class="k">${k}</div>` : ""}<div class="q s15">${body}</div>${id ? zh(id) : ""}${extra||""}</div>`;
const look = (k, body) => `<div class="look">${k ? `<span class="k">${esc(k)}</span>` : ""}${body}</div>`;
App.must = must; App.look = look;
const evLinks = ids => (ids||[]).map(id => S.EV[id]).filter(Boolean).map(e => `<button class="src go" data-a="openEv" data-v="${e.id}">${e.no} ${esc(e.zh)}</button>`).join("");
/* 一张卡（手法、人物）能答哪些题、适合哪些题型；没有题用到就写“现在的题库里没有直接考它” */
const typeRow = (sents, fallback) => { const qs = new Map(); sents.forEach(x => App.sentUses(x.id).forEach(u => u.t >= 0 && qs.set(u.q.id, u)));
  const types = [...new Set([...qs.values()].map(u => u.t))].sort();
  return `<div class="tagrow"><span class="lab">适合题型：</span>${types.length ? types.map(i => `<button class="tg" data-a="openType" data-v="${i}">${esc(App.QT_KEYS[i][0].replace(/题$/, ""))}</button>`).join("") : `<span class="tg">${esc(fallback)}</span>`}<span class="muted" style="margin-left:8px">能答 ${qs.size} 道题</span></div>`; };
function resB(){
  const sub = S.st.sub || "主题";
  let h = `<div class="row wrap" style="margin-bottom:8px">${["主题","手法","人物","对照"].map(k => `<button class="chip ${k===sub?"on":""}" data-a="sub" data-v="${k}">${k}</button>`).join("")}</div><!--/chips-->`;
  const C = S.content;
  if(sub === "主题") h += C.themes.map(t => { const qs = new Map(); [...t.views, ...t.sentences].forEach(x => App.sentUses(x.id).forEach(u => u.t >= 0 && qs.set(u.q.id, u)));
    const types = [...new Set([...qs.values()].map(u => u.t))].sort();
    return `<div class="glass card" id="T-${esc(t.short)}"><div class="row wrap"><b style="font-size:18px">${esc(t.name)}</b>${t.stars ? `<span class="tag" style="margin-left:6px">${"★".repeat(t.stars)}${t.stars >= 3 ? " 最常考" : ""}</span>` : ""}<span class="sp"></span><span class="muted">能答 ${qs.size} 道题</span><button class="link" data-a="openCard" data-v="T:${esc(t.short)}">这张卡是什么 ›</button></div><div class="muted">${esc(t.en)}</div>
    <div class="tagrow"><span class="lab">作文里管：</span><span class="tg">开头判断句（观点句）</span>${["立","推","转"].filter(r => t.sentences.some(s => s.role === r)).map(r => `<span class="tg r${r}">${esc(App.ROLE[r])}</span>`).join("")}${types.length ? `<span class="lab" style="margin-left:10px">适合题型：</span>${types.map(i => `<button class="tg" data-a="openType" data-v="${i}">${esc(App.QT_KEYS[i][0].replace(/题$/, ""))}</button>`).join("")}` : ""}</div>
    ${t.views.map(v => must("观点句 · 开头 + 结尾" + (v.teacher ? " · 老师原话" : ""), rich(v.text), anc(v.id) + st(v.id), null, v.id)).join("")}
    ${t.sentences.map(s => { const u = App.useLine(s.id); return must(`<span class="tag r${s.role}">${esc(App.ROLE[s.role])}</span>主题句${u ? ` · <span class="useline">用在：${esc(u)}</span>` : ""}`, rich(s.text), anc(s.id) + st(s.id) + `<div class="evs">${evLinks(s.evidence)}</div>`, s.role, s.id); }).join("")}
    ${look("关键词", esc(t.keywords))}${look("背景句 · 常考题目", bgLinks(t.background) + " ｜ " + esc(t.questions))}</div>`; }).join("");
  if(sub === "手法") h += C.tech.map((t, ti) => `<div class="glass card" id="K-${ti}"><b>${esc(t.name)}</b> <span class="muted">${esc(t.en)}</span>${typeRow(t.sentences, "④ 点名手法（题目点到这个手法时）")}${t.sentences.map((s, i) => { const u = App.useLine(s.id); return must(`<span class="tag">${"①②③④⑤"[i]}</span>${u ? `<span class="useline">用在：${esc(u)}</span>` : ""}`, rich(s.text), anc(s.id) + st(s.id) + `<div class="evs">${evLinks(s.evidence)}</div>`, null, s.id); }).join("")}</div>`).join("");
  if(sub === "人物") h += C.characters.map(c => `<div class="glass card" id="R-${esc(c.name)}"><b style="font-size:17px">${esc(c.name)}</b>${typeRow(c.sentences, "⑤ 人物（题目问到这个人时）")}${c.teacher || c.angle ? look("老师怎么说 · 角度", rich(c.teacher||"") + (c.angle ? `<br>${esc(c.angle)}` : "")) : ""}${c.sentences.map((s,i) => { const u = App.useLine(s.id); return must(`<span class="tag">${"①②③④⑤"[i]||""}</span>${u ? `<span class="useline">用在：${esc(u)}</span>` : ""}`, rich(s.text), anc(s.id) + st(s.id) + `<div class="evs">${evLinks(s.evidence)}</div>`, null, s.id); }).join("")}</div>`).join("");
  if(sub === "对照") h += C.pairs.map((p, pi) => `<div class="glass card" id="P-${pi}"><b>${esc(p.name)}</b>${must("对照的观点", rich(p.thesis))}${p.rows.map(r => `<div class="line"><div style="font-size:14px">${esc(r.point)}</div><div class="evs">${evLinks([r.a, r.b])}</div></div>`).join("")}</div>`).join("");
  return h;
}
A.openCard = d => go("card", {key:d.v, title:"这张卡是什么"});
A.sub = d => { S.st.sub = d.v; render(); };
function resC(){
  const f = S.st.f || "★★+", types = S.content.types;
  const list = S.content.evidence.filter(e => f === "全部" ? true : f === "★★★" ? e.stars >= 3 : f === "★★+" ? e.stars >= 2 : e.types.includes(f));
  return `<div class="row wrap" style="margin-bottom:8px">${["★★★","★★+","全部", ...types].map(k => `<button class="chip ${k===f?"on":""}" data-a="filt" data-v="${esc(k)}">${esc(k)}</button>`).join("")}</div><!--/chips-->
    <div class="glass card"><div class="muted">${list.length} 条 · 按剧情顺序</div><div class="clist">${list.map(e => `<button class="item" data-a="openEv" data-v="${e.id}"><div class="row"><b>${e.no}</b><span class="muted">${e.page}</span>${stars(e.stars)}<span class="sp"></span>${st(e.id)}</div><div class="must cev"><div class="q s15">${rich(e.snip)}</div></div><div class="look cz">${esc(e.zh)}</div></button>`).join("")}</div></div>`;
}
A.filt = d => { S.st.f = d.v; render(); };

/* ---------- 证据详情 ---------- */
A.openEv = d => { const e = S.EV[d.v]; if(e) go("ev", {id:d.v, title:`${e.no} · ${e.page}`}); };
V.ev = ({id}) => {
  const e = S.EV[id], it = S.byId[id];
  const uses = App.usage(it);
  return App.infoHtml(it) + `<div class="glass card"><div class="row"><span class="zh">进度：${esc(App.status(id))}</span><button class="btn small sec" data-a="drill" data-v="${id}" style="margin-left:10px">练一下</button><span class="sp"></span>${e.types.map(t => `<span class="tag sand">${esc(t)}</span>`).join("")}</div></div>`
    + (() => { const b = App.usedInB(id), pr = S.content.pairs.map((p, pi) => ({p, pi})).filter(({p}) => p.rows.some(r => r.a === id || r.b === id));
        return b.length || pr.length ? `<h3>主题卡里用到这一条（${b.length + pr.length} 处）</h3><div class="glass card">${b.map(({lab, s}) => `<button class="item" data-a="goTo" data-el="S-${s.id}"><div class="zh">${esc(lab)}</div><div class="q s15">${rich(s.text)}</div><span class="fgo-arr">在主题卡里看 ›</span></button>`).join("")}${pr.map(({p, pi}) => `<button class="item" data-a="goTo" data-el="P-${pi}"><div class="zh">对照 · ${esc(p.name)}</div><div class="q s15">${rich(p.thesis)}</div><span class="fgo-arr">在主题卡里看 ›</span></button>`).join("")}</div>` : ""; })()
    + (uses.length ? `<h3>在范文里怎么用的（${uses.length} 处）</h3>` + usageList(uses) : `<div class="muted" style="margin:0 4px">现在的范文里还没用到这一条。</div>`);
};
function usageList(uses){
  return uses.map(u => `<div class="glass card"><div class="zh">${esc(u.es.key)} · ${esc(u.p.label.split("：")[0])} · ${esc(u.x.role)}</div><div class="q s15" style="margin-top:6px"><span class="s c${u.x.c}">${rich(u.x.t)}</span></div><div class="muted" style="margin-top:6px">${esc(u.x.why)}</div><button class="link" data-a="openEssay" data-k="${esc(u.es.id)}" data-pi="${u.pi}" data-si="${u.si}">在范文里看这一段 ›</button></div>`).join("");
}
})();

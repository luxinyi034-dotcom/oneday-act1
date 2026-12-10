/* 写一题（认题型 → 三段打算 → 照这类题的写法写判断句）、资料（A / B / C）、证据详情 */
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
V.question = ({id}) => {
  const q = S.content.questions.find(x => x.id === id), st = S.st, s = st.ws || 0, right = rightTypes(q);
  const picked = st.picked || [];
  let h = `<div class="step">${["① 认题型","② 三段打算","③ 判断句"].map((x,j) => `<button style="all:unset;flex:1" data-a="ws" data-v="${j}"><span style="display:block" class="${j===s?"on":j<s?"done":""}">${x}</span></button>`).join("")}</div>
    <div class="glass card"><div class="lab">${esc(q.source)}</div><div class="q" style="margin-top:4px">${esc(q.prompt)}</div></div>`;
  if(s === 0){
    const found = right.every(r => picked.includes(r));
    h += `<div class="zh" style="margin:0 4px 8px">这道题是哪一类？可能不止一类，点你认为对的</div>`
      + QT_KEYS.map(([n]) => `<button class="opt ${picked.includes(n) ? (right.includes(n) ? "ok" : "no") : ""}" data-a="pickQT" data-v="${n}">${n}${picked.includes(n) ? (right.includes(n) ? " ✓" : " ✗") : ""}</button>`).join("");
    if(found || st.reveal){
      const qt = S.content.general.qtypes.filter(t => right.includes(t.name));
      h += `<div class="glass card fade"><div class="zh">参考：<b>${esc(q.qtype)}</b></div>${/引文/.test(q.qtype) ? `<div style="margin-top:6px;font-size:14px">${esc(S.content.general.qtype_notes[0])}</div>` : ""}
        ${qt.map(t => `<div class="line"><b>${esc(t.name)}</b><div class="muted">怎么认：${esc(t.spot)}</div><div style="font-size:14px">主题句去哪拿：${esc(t.where)}</div>${t.note ? `<div class="muted">${esc(t.note)}</div>` : ""}</div>`).join("")}
        <button class="btn small" data-a="ws" data-v="1" style="margin-top:8px">下一步 →</button></div>`;
    } else if(picked.length) h += `<button class="link" data-a="revealQT">看答案</button>`;
  } else if(s === 1){
    h += `<div class="glass card"><div class="zh">先自己想：三段各写什么、用哪张主题卡的哪一句</div><textarea id="plan" ${NOAUTO} placeholder="比如：第 1 段 代际 立 → 第 2 段 …" style="margin-top:8px;font-family:var(--ui);font-size:15px">${esc(st.plan||"")}</textarea>
      ${st.shown ? `<div class="fade" style="margin-top:10px"><div class="zh">参考打算</div><div style="font-size:15px;margin-top:4px">${esc(q.plan)}</div>
      ${planSentences(q.plan).map(({lab, x}) => `<div class="line"><span class="tag ${/· [立推转]$/.test(lab) ? "r" + lab.slice(-1) : ""}">${esc(lab)}</span><div class="q s15">${rich(x.text)}</div><div>${evLinks(x.evidence)}</div></div>`).join("")}</div><button class="btn small" data-a="ws" data-v="2" style="margin-top:10px">下一步 →</button>` : `<button class="btn small" data-a="showPlan" style="margin-top:10px">看参考</button>`}</div>`;
  } else {
    const qt = S.content.general.qtypes.filter(t => right.includes(t.name));
    const mine = (S.P.notes[q.id] || {}).text || "";
    h += qt.map(t => `<div class="glass card"><div class="lab">${esc(t.name)} · 照这个写</div>${t.steps.map(x => `<div class="line"><div class="row"><span class="tag">${esc(x.pos)}</span><span class="muted">${esc(x.do)}</span></div><div class="q s15" style="margin-top:4px">${rich(x.head)}</div><div class="muted" style="margin-top:2px;font-family:var(--quote);font-size:14px">例：${rich(x.example)}</div></div>`).join("")}</div>`).join("");
    h += `<div class="glass card"><div class="zh">写这道题的开头判断句（存下来，两台设备都能看到）</div><textarea id="mine" ${NOAUTO} style="margin-top:8px">${esc(mine)}</textarea><button class="btn small" data-a="saveMine" style="margin-top:10px">存下来</button></div>`;
  }
  return h;
};
A.openQ = d => go("question", {id:d.v});
A.qf = d => { App.qf = d.v; render(); };
/* 参考打算里提到的卡片句子（“代际 推”“人物 Hughie ①”“布景与道具”这类），找出来直接给原句 */
function planSentences(plan){
  // 按出现顺序读：遇到主题 / 人物 / 手法名就记住“现在说的是谁”，后面的 立推转、①②③ 都算它的；E 编号直接给证据
  const C = S.content, out = [], seen = new Set();
  const add = (lab, x) => { if(x && !seen.has(x.id)){ seen.add(x.id); out.push({lab, x}); } };
  const names = [];
  C.themes.forEach(t => names.push([t.short, {k:"theme", o:t}]));
  C.characters.forEach(c => names.push([c.name, {k:"char", o:c}]));
  C.tech.forEach(t => { names.push([t.name, {k:"tech", o:t}]); names.push([t.name.slice(0,2), {k:"tech", o:t}]); });
  const esc2 = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  names.sort((a,b) => b[0].length - a[0].length);
  const re = new RegExp(names.map(n => esc2(n[0])).join("|") + "|[立推转]|[①②③④⑤]|E\\d\\d", "g");
  const toks = [...plan.matchAll(re)].map(m => m[0]);
  let cur = null;
  C.pairs.forEach(p => { if(plan.includes(p.name)) p.rows.forEach((r, i) => add(`${p.name} · ${i+1}`, {id:"pair"+p.name+i, text:r.point, evidence:[r.a, r.b]})); });
  toks.forEach((tk, i) => {
    const nm = names.find(n => n[0] === tk);
    if(nm){ cur = nm[1]; if(cur.k === "tech" && !/[①②③④⑤]/.test(toks[i+1]||"")) cur.o.sentences.forEach(s => add(cur.o.name, s)); return; }
    if(/^E\d\d$/.test(tk)){ const e = C.evidence.find(x => x.no === tk); if(e) add(tk, {id:e.id, text:e.snip, evidence:[e.id]}); return; }
    if(!cur) return;
    if(/[立推转]/.test(tk) && cur.k === "theme") cur.o.sentences.filter(s => s.role === tk).forEach(s => add(`${cur.o.short} · ${tk}`, s));
    if(/[①②③④⑤]/.test(tk) && cur.k !== "theme") add(`${cur.o.name} ${tk}`, cur.o.sentences["①②③④⑤".indexOf(tk)]);
  });
  return out;
}
A.ws = d => { const p = document.getElementById("plan"); if(p) S.st.plan = p.value; S.st.ws = +d.v; S.st.shown = false; render(); };
A.pickQT = d => { const p = S.st.picked = S.st.picked || []; if(!p.includes(d.v)) p.push(d.v); render(); };
A.revealQT = () => { S.st.reveal = true; S.st.picked = [...new Set([...(S.st.picked||[]), ...rightTypes(S.content.questions.find(x => x.id === App.cur().args.id))])]; render(); };
A.showPlan = () => { const p = document.getElementById("plan"); if(p) S.st.plan = p.value; S.st.shown = true; render(); };
A.saveMine = () => { const id = App.cur().args.id; S.P.notes[id] = {text:document.getElementById("mine").value, u:Date.now()}; save(); App.toast("存好了", null, 2500); };

/* ---------- 资料 ---------- */
const st = (id) => S.byId[id] ? `<span class="muted" style="font-size:11.5px">${esc(App.status(id))}</span>` : "";
const sline = (x, extra="") => `<div class="line"><div class="q s15">${extra}${rich(x.text)}</div>${st(x.id)}</div>`;
V.res = () => {
  const seg = S.st.seg || App.lastSeg || "C"; App.lastSeg = seg;
  let h = `<input class="field" id="find" type="search" placeholder="搜原文、中文要点或编号（比如 tea、茶、E37）" value="${esc(App.findQ||"")}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" style="margin-bottom:12px">
    <div id="findOut"></div><div id="resBody" ${App.findQ ? "hidden" : ""}><div class="seg glass">${[["A","A 通用"],["B","B 主题卡"],["C","C 证据库"]].map(([k,l]) => `<button data-a="seg" data-v="${k}" class="${seg===k?"on":""}">${l}</button>`).join("")}</div>`;
  return h + (seg === "A" ? resA() : seg === "B" ? resB() : resC()) + `</div>`;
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
    const add = (cat, sub, html) => R[cat].push({sub, html});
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
    C.evidence.forEach(e => { if(hit(e.no, e.text, e.snip, e.zh, e.context, e.restate, e.why, ...Object.values(e.analysis||{}))) add("C", "", `<button class="item" data-a="openEv" data-v="${e.id}"><div class="row"><b>${e.no}</b><span class="muted">${e.page}</span>${stars(e.stars)}<span class="sp"></span>${st(e.id)}</div><div class="q s15">${rich(e.snip)}</div><div class="muted">${esc(e.zh)}</div></button>`); });
    return R;
  };
  let R = run(false), loose = false;
  if(wre && !R.A.length && !R.B.length && !R.C.length){ R = run(true); loose = true; }
  const total = R.A.length + R.B.length + R.C.length;
  const names = {A:"A 通用", B:"B 主题卡", C:"C 证据库"};
  const group = list => { let h = "", last = null; list.forEach(x => { if(x.sub && x.sub !== last){ h += `<div class="fsub">${esc(x.sub)}</div>`; last = x.sub; } h += x.html; }); return h; };
  return `<div class="muted" style="margin:0 4px 10px">找到 ${total} 条${loose && total ? "（没有以它开头的词，下面是包含它的）" : ""}${total ? " · " + ["A","B","C"].filter(c => R[c].length).map(c => `<a class="link" href="#F-${c}" data-a="fjump" data-v="${c}">${c} ${R[c].length}</a>`).join(" · ") : ""}</div>`
    + ["A","B","C"].filter(c => R[c].length).map(c => `<div class="glass card fgroup" id="F-${c}"><div class="row"><b style="font-size:17px">${names[c]}</b><span class="muted">${R[c].length} 条</span></div>${group(R[c])}</div>`).join("");
}
A.fjump = d => document.getElementById("F-" + d.v)?.scrollIntoView({behavior:"smooth", block:"start"});
V.after_res = () => {
  const f = document.getElementById("find"), out = document.getElementById("findOut"), body = document.getElementById("resBody");
  const run = () => { App.findQ = f.value; out.innerHTML = findHtml(f.value); body.hidden = !!f.value.trim(); };
  f.addEventListener("input", run); if(App.findQ) run();
};
A.jump = d => document.getElementById("A-" + d.v)?.scrollIntoView({behavior:"smooth", block:"start"});
A.seg = d => { S.st = {seg:d.v}; App.lastSeg = d.v; render(); };

function resA(){
  const G = S.content.general;
  return `<div class="row wrap" style="margin-bottom:6px">${["题型", "开头", "背景句", "段落句式", "分析三层", "结尾", "词块", "扣题口诀", "各部分多长", "要记的剧情事实"].map(k => `<button class="chip" data-a="jump" data-v="${k}">${k}</button>`).join("")}</div>
  <div class="glass card" id="A-题型" style="scroll-margin-top:110px"><div class="lab">题型 · 先认题再分段</div>${G.qtypes.map(t => `<div class="line"><b>${esc(t.name)}</b> <span class="muted">${esc(t.spot)}</span><div class="muted" style="font-family:var(--quote)">${esc(t.example)}</div><div style="font-size:14px">主题句去哪拿：${esc(t.where)}</div>${t.note?`<div class="muted">${esc(t.note)}</div>`:""}</div>`).join("")}${G.qtype_notes.map(n => `<div class="line muted">${esc(n)}</div>`).join("")}</div>
  <div class="glass card" id="A-开头" style="scroll-margin-top:110px"><div class="lab">开头</div>${G.intro.map(x => `<div class="line"><span class="tag">${esc(x.part)}</span>${stars(x.stars)}<div class="q s15">${rich(x.text)}</div><div class="muted">${esc(x.note||"")}</div>${st(x.id)}</div>`).join("")}</div>
  <div class="glass card" id="A-背景句" style="scroll-margin-top:110px"><div class="lab">背景句</div>${G.context.map(x => `<div class="line"><span class="tag">${esc(x.no)}</span>${stars(x.stars)}${x.teacher?`<span class="tag sand">老师原话</span>`:""}<div class="q s15">${rich(x.text)}</div><div class="muted">适合：${esc(x.fits)}</div>${st(x.id)}</div>`).join("")}${G.context_use.map(n => `<div class="line muted">${esc(n)}</div>`).join("")}</div>
  <div class="glass card" id="A-段落句式" style="scroll-margin-top:110px"><div class="lab">段落句式</div>${G.steps.map(s => `<div class="line"><b>${esc(s.step)}</b> <span class="muted">${esc(s.role)}</span>${s.patterns.map(p => `<div style="margin-top:6px">${stars(p.stars)} <span class="q s15">${rich(p.text)}</span> ${st(p.id)}</div>`).join("")}</div>`).join("")}</div>
  <div class="glass card" id="A-分析三层" style="scroll-margin-top:110px"><div class="lab">分析三层</div>${G.layers.map(x => `<div class="line"><b style="font-size:14px">${esc(x.layer)}</b><div class="q s15">${rich(x.text)}</div></div>`).join("")}</div>
  <div class="glass card" id="A-结尾" style="scroll-margin-top:110px"><div class="lab">结尾</div>${G.conclusion.map(x => `<div class="line"><span class="tag">${esc(x.part)}</span>${stars(x.stars)}<div class="q s15">${rich(x.text)}</div><div class="muted">${esc(x.note||"")}</div>${st(x.id)}</div>`).join("")}</div>
  <div class="glass card" id="A-词块" style="scroll-margin-top:110px"><div class="lab">词块</div>${G.phrases.map(g => `<div class="line"><b style="font-size:14px">${esc(g.group)}</b>${g.items.map(p => `<div style="margin-top:4px">${stars(p.stars)} <span class="q s15">${esc(p.en)}</span> <span class="muted">${esc(p.zh)}</span></div>`).join("")}</div>`).join("")}</div>
  <div class="glass card" id="A-扣题口诀" style="scroll-margin-top:110px"><div class="lab">扣题口诀</div>${G.kouti.map(x => `<div class="line"><span class="tag">${esc(x.where)}</span>${rich(x.text)}</div>`).join("")}</div>
  <div class="glass card" id="A-各部分多长" style="scroll-margin-top:110px"><div class="lab">各部分多长</div>${G.length.map(x => `<div class="line"><b>${esc(x.part)}</b> <span class="muted">${esc(x.words)}</span><div style="font-size:14px">${esc(x.what)}</div></div>`).join("")}</div>
  <div class="glass card" id="A-要记的剧情事实" style="scroll-margin-top:110px"><div class="lab">要记的剧情事实</div>${G.facts.map(x => `<div class="line" style="font-size:14px">${rich(x)}</div>`).join("")}</div>`;
}
const evLinks = ids => (ids||[]).map(id => S.EV[id]).filter(Boolean).map(e => `<button class="src go" data-a="openEv" data-v="${e.id}">${e.no} ${esc(e.zh)}</button>`).join("");
function resB(){
  const sub = S.st.sub || "主题";
  let h = `<div class="row wrap" style="margin-bottom:8px">${["主题","手法","人物","对照"].map(k => `<button class="chip ${k===sub?"on":""}" data-a="sub" data-v="${k}">${k}</button>`).join("")}</div>`;
  const C = S.content;
  if(sub === "主题") h += C.themes.map(t => `<div class="glass card"><div class="row"><b style="font-size:17px">${esc(t.name)}</b>${stars(t.stars)}</div><div class="muted">${esc(t.en)}</div>
    ${t.views.map(v => `<div class="line"><span class="tag">观点</span>${v.teacher?`<span class="tag sand">老师原话</span>`:""}<div class="q s15">${rich(v.text)}</div>${st(v.id)}</div>`).join("")}
    ${t.sentences.map(s => `<div class="line"><span class="tag r${s.role}">${esc(s.role)}</span><div class="q s15">${rich(s.text)}</div>${st(s.id)}<div>${evLinks(s.evidence)}</div></div>`).join("")}
    <div class="line muted">关键词：${esc(t.keywords)}<br>背景：${esc(t.background)} · 题目：${esc(t.questions)}</div></div>`).join("");
  if(sub === "手法") h += C.tech.map(t => `<div class="glass card"><b>${esc(t.name)}</b> <span class="muted">${esc(t.en)}</span>${t.sentences.map(s => `<div class="line"><div class="q s15">${rich(s.text)}</div>${st(s.id)}<div>${evLinks(s.evidence)}</div></div>`).join("")}</div>`).join("");
  if(sub === "人物") h += C.characters.map(c => `<div class="glass card"><b style="font-size:17px">${esc(c.name)}</b><div class="q s15" style="margin-top:4px">${rich(c.teacher||"")}</div><div class="muted">${esc(c.angle||"")}</div>${c.sentences.map((s,i) => `<div class="line"><span class="tag">${"①②③④⑤"[i]||""}</span><span class="q s15">${rich(s.text)}</span> ${st(s.id)}<div>${evLinks(s.evidence)}</div></div>`).join("")}</div>`).join("");
  if(sub === "对照") h += C.pairs.map(p => `<div class="glass card"><b>${esc(p.name)}</b><div class="q s15" style="margin-top:4px">${rich(p.thesis)}</div>${p.rows.map(r => `<div class="line"><div style="font-size:14px">${esc(r.point)}</div><div>${evLinks([r.a, r.b])}</div></div>`).join("")}</div>`).join("");
  return h;
}
A.sub = d => { S.st.sub = d.v; render(); };
function resC(){
  const f = S.st.f || "★★+", types = S.content.types;
  const list = S.content.evidence.filter(e => f === "全部" ? true : f === "★★★" ? e.stars >= 3 : f === "★★+" ? e.stars >= 2 : e.types.includes(f));
  return `<div class="row wrap" style="margin-bottom:8px">${["★★★","★★+","全部", ...types].map(k => `<button class="chip ${k===f?"on":""}" data-a="filt" data-v="${esc(k)}">${esc(k)}</button>`).join("")}</div>
    <div class="glass card"><div class="muted">${list.length} 条 · 按剧情顺序</div>${list.map(e => `<button class="item" data-a="openEv" data-v="${e.id}"><div class="row"><b>${e.no}</b><span class="muted">${e.page}</span>${stars(e.stars)}<span class="sp"></span>${st(e.id)}</div><div class="q s15">${rich(e.snip)}</div><div class="muted">${esc(e.zh)}</div></button>`).join("")}</div>`;
}
A.filt = d => { S.st.f = d.v; render(); };

/* ---------- 证据详情 ---------- */
A.openEv = d => { const e = S.EV[d.v]; if(e) go("ev", {id:d.v, title:`${e.no} · ${e.page}`}); };
V.ev = ({id}) => {
  const e = S.EV[id], it = S.byId[id];
  const uses = App.usage(it);
  return App.infoHtml(it) + `<div class="glass card"><div class="row"><span class="zh">进度：${esc(App.status(id))}</span><span class="sp"></span>${e.types.map(t => `<span class="tag sand">${esc(t)}</span>`).join("")}</div></div>`
    + (uses.length ? `<h3>在范文里怎么用的（${uses.length} 处）</h3>` + usageList(uses) : `<div class="muted" style="margin:0 4px">现在的范文里还没用到这一条。</div>`);
};
function usageList(uses){
  return uses.map(u => `<div class="glass card"><div class="zh">${esc(u.es.key)} · ${esc(u.p.label.split("：")[0])} · ${esc(u.x.role)}</div><div class="q s15" style="margin-top:6px"><span class="s c${u.x.c}">${rich(u.x.t)}</span></div><div class="muted" style="margin-top:6px">${esc(u.x.why)}</div><button class="link" data-a="openEssay" data-k="${esc(u.es.id)}" data-pi="${u.pi}" data-si="${u.si}">在范文里看这一段 ›</button></div>`).join("");
}
})();

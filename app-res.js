/* 写一题（认题型 → 三段打算 → 照这类题的写法写判断句）、资料（A / B / C）、证据详情 */
(function(){
"use strict";
const {S, V, A, esc, rich, stars, go, save, render} = App;
const NOAUTO = 'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"';

/* ---------- 写一题 ---------- */
const QT_KEYS = [["① 命题题", q => /命题/.test(q)], ["② How 题", q => /How/.test(q) && !/既又/.test(q)], ["③ How 既又题", q => /既又/.test(q)], ["④ 点名手法题", q => /点名手法/.test(q)], ["⑤ 人物题", q => /人物/.test(q)], ["⑥ 比较题", q => /比较/.test(q)]];
const rightTypes = q => QT_KEYS.filter(([, f]) => f(q.qtype)).map(([n]) => n);

V.write = () => {
  const Q = S.content.questions;
  const notes = S.P.notes;
  return `<div class="muted" style="margin:0 4px 10px">挑一道题，照三步走：认题型 → 三段打算 → 写开头判断句。不用写整篇。</div>
    <div class="glass card">${Q.map(q => `<button class="item" data-a="openQ" data-v="${q.id}"><div class="row"><span class="tag sand">${esc(q.qtype)}</span><span class="muted">${esc(q.source)}</span><span class="sp"></span>${notes[q.id] ? `<span class="tag">写过</span>` : ""}</div><div class="q s15" style="margin-top:4px">${esc(q.prompt)}</div></button>`).join("")}</div>`;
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
      ${st.shown ? `<div class="fade" style="margin-top:10px"><div class="zh">参考打算</div><div style="font-size:15px;margin-top:4px">${esc(q.plan)}</div></div><button class="btn small" data-a="ws" data-v="2" style="margin-top:10px">下一步 →</button>` : `<button class="btn small" data-a="showPlan" style="margin-top:10px">看参考</button>`}</div>`;
  } else {
    const qt = S.content.general.qtypes.filter(t => right.includes(t.name));
    const mine = (S.P.notes[q.id] || {}).text || "";
    h += qt.map(t => `<div class="glass card"><div class="lab">${esc(t.name)} · 照这个写</div>${t.steps.map(x => `<div class="line"><div class="row"><span class="tag">${esc(x.pos)}</span><span class="muted">${esc(x.do)}</span></div><div class="q s15" style="margin-top:4px">${rich(x.head)}</div><div class="muted" style="margin-top:2px;font-family:var(--quote);font-size:14px">例：${rich(x.example)}</div></div>`).join("")}</div>`).join("");
    h += `<div class="glass card"><div class="zh">写这道题的开头判断句（存下来，两台设备都能看到）</div><textarea id="mine" ${NOAUTO} style="margin-top:8px">${esc(mine)}</textarea><button class="btn small" data-a="saveMine" style="margin-top:10px">存下来</button></div>`;
  }
  return h;
};
A.openQ = d => go("question", {id:d.v});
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
  let h = `<div class="seg glass">${[["A","A 通用"],["B","B 主题卡"],["C","C 证据库"]].map(([k,l]) => `<button data-a="seg" data-v="${k}" class="${seg===k?"on":""}">${l}</button>`).join("")}</div>`;
  return h + (seg === "A" ? resA() : seg === "B" ? resB() : resC());
};
A.seg = d => { S.st = {seg:d.v}; App.lastSeg = d.v; render(); };

function resA(){
  const G = S.content.general;
  return `<div class="glass card"><div class="lab">题型 · 先认题再分段</div>${G.qtypes.map(t => `<div class="line"><b>${esc(t.name)}</b> <span class="muted">${esc(t.spot)}</span><div class="muted" style="font-family:var(--quote)">${esc(t.example)}</div><div style="font-size:14px">主题句去哪拿：${esc(t.where)}</div>${t.note?`<div class="muted">${esc(t.note)}</div>`:""}</div>`).join("")}${G.qtype_notes.map(n => `<div class="line muted">${esc(n)}</div>`).join("")}</div>
  <div class="glass card"><div class="lab">开头</div>${G.intro.map(x => `<div class="line"><span class="tag">${esc(x.part)}</span>${stars(x.stars)}<div class="q s15">${rich(x.text)}</div><div class="muted">${esc(x.note||"")}</div>${st(x.id)}</div>`).join("")}</div>
  <div class="glass card"><div class="lab">背景句</div>${G.context.map(x => `<div class="line"><span class="tag">${esc(x.no)}</span>${stars(x.stars)}${x.teacher?`<span class="tag sand">老师原话</span>`:""}<div class="q s15">${rich(x.text)}</div><div class="muted">适合：${esc(x.fits)}</div>${st(x.id)}</div>`).join("")}${G.context_use.map(n => `<div class="line muted">${esc(n)}</div>`).join("")}</div>
  <div class="glass card"><div class="lab">段落句式</div>${G.steps.map(s => `<div class="line"><b>${esc(s.step)}</b> <span class="muted">${esc(s.role)}</span>${s.patterns.map(p => `<div style="margin-top:6px">${stars(p.stars)} <span class="q s15">${rich(p.text)}</span> ${st(p.id)}</div>`).join("")}</div>`).join("")}</div>
  <div class="glass card"><div class="lab">分析三层</div>${G.layers.map(x => `<div class="line"><b style="font-size:14px">${esc(x.layer)}</b><div class="q s15">${rich(x.text)}</div></div>`).join("")}</div>
  <div class="glass card"><div class="lab">结尾</div>${G.conclusion.map(x => `<div class="line"><span class="tag">${esc(x.part)}</span>${stars(x.stars)}<div class="q s15">${rich(x.text)}</div><div class="muted">${esc(x.note||"")}</div>${st(x.id)}</div>`).join("")}</div>
  <div class="glass card"><div class="lab">词块</div>${G.phrases.map(g => `<div class="line"><b style="font-size:14px">${esc(g.group)}</b>${g.items.map(p => `<div style="margin-top:4px">${stars(p.stars)} <span class="q s15">${esc(p.en)}</span> <span class="muted">${esc(p.zh)}</span></div>`).join("")}</div>`).join("")}</div>
  <div class="glass card"><div class="lab">扣题口诀</div>${G.kouti.map(x => `<div class="line"><span class="tag">${esc(x.where)}</span>${rich(x.text)}</div>`).join("")}</div>
  <div class="glass card"><div class="lab">各部分多长</div>${G.length.map(x => `<div class="line"><b>${esc(x.part)}</b> <span class="muted">${esc(x.words)}</span><div style="font-size:14px">${esc(x.what)}</div></div>`).join("")}</div>
  <div class="glass card"><div class="lab">要记的剧情事实</div>${G.facts.map(x => `<div class="line" style="font-size:14px">${rich(x)}</div>`).join("")}</div>`;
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

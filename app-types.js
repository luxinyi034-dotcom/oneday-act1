/* 题型（12-11，v0.6.0，方案 A）：题型首页 → 题型页 → 作文地图 → 练这个题型。
   这里不写任何剧本原文：句子、证据、题目都从私有仓库的内容里取。 */
(function(){
"use strict";
const {S, V, A, esc, rich, go} = App;

/* 每种题型三段的段名（替代“立 推 转”），顺序和 QT_KEYS 一致 */
const PARA = [["同意", "推进一层", "反驳 · 限定"], ["方式 1", "方式 2", "方式 3"], ["写 A", "写 B", "为什么并存"],
  ["手法 1", "手法 2", "别的手法"], ["支持判断", "反面", "决定性的一面"], ["X", "X 再一层", "Y + 为什么较轻"]];
const PCLS = ["p1", "p2", "p3"];
const ROLE = {立:"立 · 先立论点", 推:"推 · 推进一层", 转:"转 · 转折 / 反驳"};
App.PARA = PARA; App.PCLS = PCLS; App.ROLE = ROLE;

const typeIdx = q => { const r = App.rightTypes(q); return r.length ? App.QT_KEYS.findIndex(k => k[0] === r[0]) : -1; };
const typesOf = q => App.rightTypes(q).map(n => App.QT_KEYS.findIndex(k => k[0] === n));
const essaysOf = i => (S.content.essays || []).filter(e => e.qtype.includes("①②③④⑤⑥"[i]));
const qsOf = i => S.content.questions.filter(q => typesOf(q).includes(i));
App.typeIdx = typeIdx;

/* 一道题的三段：参考打算按“→”分段，每段列出卡片原句 */
function planParas(q){
  const list = App.planSentences(q.plan), n = Math.max(1, ...list.map(x => x.seg + 1));
  const paras = Array.from({length:n}, () => []);
  list.forEach(x => paras[x.seg].push(x));
  return paras;
}
App.planParas = planParas;
/* 某句话（主题句、人物句……）在哪些题里当第几段用 */
let usesCache = null, usesVer = null;
function sentUses(id){
  if(usesVer !== S.content.version || !usesCache){
    usesCache = {}; usesVer = S.content.version;
    S.content.questions.forEach(q => { const t = typeIdx(q); planParas(q).forEach((p, k) => p.forEach(x => (usesCache[x.x.id] = usesCache[x.x.id] || []).push({q, t, k}))); });
  }
  return usesCache[id] || [];
}
App.sentUses = sentUses;
/* “用在：① 命题 第 1 段 · ⑥ 比较 第 1 段”（同一种用法只写一次） */
App.useLine = id => {
  const seen = new Set(), out = [];
  sentUses(id).forEach(u => { if(u.t < 0) return; const k = u.t + ":" + u.k; if(seen.has(k)) return; seen.add(k); out.push(`${App.QT_KEYS[u.t][0].replace(/题$/, "")} 第 ${u.k+1} 段`); });
  return out.join(" · ");
};
/* 这类题要用到的句子，学过几成 */
function readiness(i){
  const ids = new Set(); qsOf(i).forEach(q => App.planSentences(q.plan).forEach(x => { if(S.byId[x.x.id]) ids.add(x.x.id); (x.x.evidence||[]).forEach(e => S.byId[e] && ids.add(e)); }));
  const all = [...ids]; return {n: all.filter(id => S.P.items[id]).length, total: all.length};
}

/* ---------- 题型首页 ---------- */
V.types = () => {
  const G = S.content.general;
  return `<div class="glass card" style="padding:12px 16px"><div class="lab">先认题型，再定三段</div>
    <div class="muted" style="margin-top:4px">题型决定三段怎么分、每段第一句做什么；每段里面都按同一套六步写（情境 → 证据 → 分析 → 观众 → 第二条证据 → 段尾，在“资料 · 写法”里）。</div></div>
    <div class="g3">${App.QT_KEYS.map(([name], i) => { const t = G.qtypes.find(x => x.name === name) || {}, r = readiness(i), es = essaysOf(i);
      return `<button class="glass card tcard" data-a="openType" data-v="${i}"><div class="row"><b style="font-size:17px">${esc(name)}</b><span class="sp"></span><span class="muted">${qsOf(i).length} 道题${es.length ? " · 范文 " + es.map(e => e.key.replace("测试作文 ", "")).join("、") : ""}</span></div>
        <div class="spot">${esc(t.spot || "")}</div><div class="paras">${PARA[i].map((p, k) => `<span class="${PCLS[k]}">${k+1} ${esc(p)}</span>`).join("")}</div>
        <div class="bar" style="margin-top:10px"><i style="width:${r.total ? r.n / r.total * 100 : 0}%"></i></div><div class="muted" style="margin-top:4px">这类题要用的句子和证据已学 ${r.n} / ${r.total}</div></button>`; }).join("")}</div>
    ${G.qtype_notes.length ? `<div class="glass card">${App.look("所有题型都要注意", G.qtype_notes.map(esc).join("<br><br>"))}</div>` : ""}`;
};
A.openType = d => go("qtype", {i:+d.v, title:App.QT_KEYS[+d.v][0]});

/* ---------- 题型页 ---------- */
V.qtype = ({i}) => {
  const name = App.QT_KEYS[i][0], t = S.content.general.qtypes.find(x => x.name === name) || {steps:[]}, notes = S.P.notes;
  const rows = t.steps.map((s, k) => { const pk = k >= 1 && k <= 3 ? k - 1 : -1;
    return `<div class="srow ${pk >= 0 ? PCLS[pk] : ""}"><div class="sp1">${pk >= 0 ? `第 ${k} 段 · ${esc(PARA[i][pk])}` : esc(s.pos)}</div><div class="sp2"><div class="sdo">${esc(s.do)}</div><div class="q s15">${rich(s.head)}</div><div class="qt-ex">例：${rich(s.example)}</div></div></div>`; }).join("");
  const qs = qsOf(i), es = essaysOf(i);
  return `<div class="two2"><div>
    <div class="glass card"><div class="lab">怎么认</div><div style="margin-top:6px">${esc(t.spot||"")}</div>${t.example ? `<div class="muted" style="margin-top:4px">例：${esc(t.example)}</div>` : ""}
      ${t.where ? `<div style="margin-top:8px;font-size:14px"><span class="zh">主题句去哪拿：</span>${esc(t.where)}</div>` : ""}${t.note ? `<div class="muted" style="margin-top:6px">注意：${esc(t.note)}</div>` : ""}</div>
    <div class="glass card"><div class="lab">整篇骨架 · 每段第一句做什么</div>${rows}</div></div>
    <div><div class="glass card"><div class="lab">这类题 · ${qs.length} 道（点一道看作文地图）</div>${qs.map(q => `<button class="item" data-a="openMap" data-v="${q.id}"><div class="row"><span class="tag sand">${esc(q.source)}</span><span class="muted">${esc(q.qtype)}</span><span class="sp"></span>${(notes[q.id]||{}).text ? `<span class="tag">写过判断句</span>` : ""}</div><div class="q s15" style="margin-top:4px">${esc(q.prompt)}</div></button>`).join("") || `<div class="muted">还没有这类题</div>`}</div>
    ${es.length ? `<div class="glass card"><div class="lab">范文</div>${es.map(e => `<button class="item" data-a="openEssayKey" data-v="${esc(e.id)}"><b>${esc(e.key.replace("测试作文", "作文"))}</b> · ${esc(e.title)}<span class="muted"> · ${e.words} 词</span></button>`).join("")}</div>` : ""}
    ${qs.length ? `<button class="btn full" data-a="practice" data-v="${i}">练这个题型：挑一道题，认题型 → 三段打算 → 判断句 →</button>` : ""}</div></div>`;
};
A.openMap = d => go("qmap", {id:d.v});
A.practice = d => { const qs = qsOf(+d.v), notes = S.P.notes; const q = qs.find(x => !(notes[x.id]||{}).text) || qs[0]; if(q) go("question", {id:q.id}); };
A.openEssayKey = d => { if(App.A.openEssay) App.A.openEssay({k:d.v, pi:"0", si:"0"}); };

/* ---------- 作文地图 ---------- */
const evLine = id => { const e = S.EV[id]; if(!e) return ""; const learned = S.P.items[id];
  return `<button class="evl" data-a="openEv" data-v="${e.id}"><span class="tag">${e.no}</span><span class="muted">${esc(e.page)}</span> <span class="zh">${esc(e.zh)}</span>${learned ? "" : `<span class="muted"> · 还没学</span>`}<div class="q s15">${rich(e.dialogue ? e.snip : e.restate)}</div></button>`; };
V.qmap = ({id}) => {
  const q = S.content.questions.find(x => x.id === id), i = typeIdx(q), paras = planParas(q), open = S.st.open ?? 0;
  const t = S.content.general.qtypes.find(x => x.name === (App.QT_KEYS[i]||[])[0]) || {steps:[]};
  const mine = (S.P.notes[q.id] || {}).text;
  const body = paras.map((p, k) => `<div class="glass card para ${k === open ? "open" : ""}"><button class="row ph" data-a="mapOpen" data-v="${k}" style="all:unset;display:flex;align-items:center;gap:8px;width:100%;cursor:pointer">
      <span class="pnum ${PCLS[k] || ""}">第 ${k+1} 段${i >= 0 && PARA[i][k] ? " · " + esc(PARA[i][k]) : ""}</span><span class="sp"></span><span class="muted">${p.map(x => x.lab).filter((v, j, a) => a.indexOf(v) === j).join(" · ")} ${k === open ? "▴" : "▾"}</span></button>
      ${k === open ? `<div class="pbody">${p.map(({lab, x}) => /^E\d\d$/.test(lab) ? evLine(x.id) : `<div class="must"><div class="k">${esc(lab)}${S.P.items[x.id] ? "" : " · 还没学"}</div><div class="q s15">${rich(x.text)}</div>${x.tr ? `<div class="trz">${esc(x.tr)}</div>` : ""}</div>${(x.evidence||[]).map(evLine).join("")}`).join("")}</div>` : ""}</div>`).join("");
  return `<div class="glass card" style="padding:12px 16px"><div class="row wrap"><span class="tag sand">${esc(q.source)}</span>${typesOf(q).map(j => `<button class="tag" data-a="openType" data-v="${j}">${esc(App.QT_KEYS[j][0])}</button>`).join("")}<span class="sp"></span><span class="muted">点一段展开 · 点证据去证据页</span></div>
      <div class="q" style="margin-top:6px">${esc(q.prompt)}</div><div class="muted" style="margin-top:6px">参考打算：${esc(q.plan)}</div></div>
    ${(S.P.notes[q.id]||{}).q3 ? `<div class="glass card"><div class="lab">你的三段打算（今日一题里写的）</div><div style="white-space:pre-wrap;margin-top:6px;font-size:15px">${esc(S.P.notes[q.id].q3)}</div></div>` : ""}
    <div class="glass card"><div class="lab">开头判断句</div>${mine ? `<div class="q s15" style="margin-top:4px">${esc(mine)}</div><div class="muted">（你写的）</div>` : t.steps[0] ? `<div class="q s15" style="margin-top:4px">${rich(t.steps[0].head)}</div><div class="muted">照这个句头写；在“练这个题型”里写好存下来，这里就显示你的</div>` : ""}</div>
    ${body}${paras.length < 3 ? `<div class="muted" style="margin:0 4px 10px">这道题第一幕的材料不够分三段，参考打算里写了原因。</div>` : ""}
    ${t.steps[4] ? `<div class="glass card"><div class="lab">结尾第一句</div><div class="q s15" style="margin-top:4px">${rich(t.steps[4].head)}</div></div>` : ""}
    <button class="btn full sec" data-a="openQ" data-v="${q.id}">练这道题：认题型 → 三段打算 → 写判断句 →</button>`;
};
A.mapOpen = d => { S.st.open = S.st.open === +d.v ? -1 : +d.v; App.render(); };
})();

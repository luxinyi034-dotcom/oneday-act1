/* 今天：新学（看懂 → 挖空 → 默写 → 范文里看）和复习（第 1 轮挖空 / 第 2 轮整句默写 / 动作回想 + 四档自评），背完打卡。 */
(function(){
"use strict";
const {S, V, A, esc, rich, stars, go, save, render, toast} = App;
const NOAUTO = 'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"';
const P = () => S.P;

/* ---------- 今天的队列 ---------- */
function day(){ return Core.today(); }
function ensureDay(){
  const d = day(); let D = P().days[d];
  if(!D){ D = Core.buildQueue(S.items, P(), d); P().days[d] = D; save(); }
  return D;
}
const skipNew = (D, e) => D.revOnly && e.k === "new" && !Core.isDone(D, e.id);   // “今天只复习”：没学的新条目先放着，明天再排
function current(D){ return D.q.find(e => S.byId[e.id] && !Core.isDone(D, e.id) && !skipNew(D, e)); }
function pendingNew(D){ return D.q.filter(e => S.byId[e.id] && e.k === "new" && !Core.isDone(D, e.id)).length; }
function counts(D){
  const live = D.q.filter(e => S.byId[e.id] && !skipNew(D, e));
  const n = live.filter(e => e.k === "new").length, r = live.length - n, done = live.filter(e => Core.isDone(D, e.id)).length;
  return {n, r, total:live.length, done, min: Math.max(1, Math.round((n*2.5 + r*1) / 5) * 5)};
}
function markDone(id){
  const D = ensureDay(); D.done[id] = {u:Date.now(), d:1};
  const c = counts(D);
  if(c.done >= c.total && !P().checkins[day()]){ P().checkins[day()] = {u:Date.now(), mk:false}; }
}
function status(id){
  const p = P().items[id];
  if(!p) return "还没学";
  if(p.m) return "已掌握 ✓";
  return `第 ${p.r} 轮 · 下次 ${p.due ? p.due.slice(5).replace("-","/") : "—"}`;
}
App.status = status;

/* 在范文里怎么用：证据按来源编号找；别的按句子文字找 */
function usage(it){
  const out = []; const key = Core.answerWords(it.answer).map(Core.norm).join(" ");
  (S.content.essays||[]).forEach(es => es.paras.forEach((p, pi) => p.sentences.forEach((x, si) => {
    const byRef = it.ev && x.src.some(r => r.ref === it.ev);
    const sent = Core.answerWords(x.t).map(Core.norm).join(" ");
    // 主题句在范文里常被改写：看来源标签里引的那半句（B 卡上的原话）是不是这一句的一部分
    const fromB = !it.ev && x.src.some(r => r.kind === "B" && (() => { const f = Core.answerWords(String(r.label).split("：").slice(1).join("：")).map(Core.norm).join(" "); return f.length > 20 && key.includes(f); })());
    const byText = !it.ev && ((key.length > 25 && !/\[/.test(it.answer) && sent.includes(key)) || fromB);
    if(byRef || byText) out.push({es, p, pi, x, si});
  })));
  return out;
}
App.usage = usage;
function usageHtml(list){
  return list.map(u => `<div class="glass card"><div class="zh">${esc(u.es.key)} · ${esc(u.p.label.split("：")[0])} · ${esc(u.x.role)}</div>
    <div class="q s15" style="margin-top:6px"><span class="s c${u.x.c}">${rich(u.x.t)}</span></div><div class="muted" style="margin-top:6px">${esc(u.x.why)}</div>
    <button class="link" data-a="openEssay" data-k="${esc(u.es.id)}" data-pi="${u.pi}" data-si="${u.si}">在范文里看这一段 ›</button></div>`).join("");
}

/* 中文意思（12-11 她要求：学的时候直接在英文下面看懂） */
const trz = it => it.tr ? `<div class="trz">${esc(it.tr)}</div>` : "";
App.trz = trz;

/* ---------- 证据写成小剧本（12-11，v0.6.0，规范 7.33）：谁说的一行一行列出来，要背的那几行高亮，省略的写“中间略” ---------- */
const WHO = {ALF:"Alf", MUM:"Dot", HUGHIE:"Hughie", JAN:"Jan", WACKA:"Wacka"};
function scriptLines(text){
  const out = []; let who = null, dir = "", gi = 0;
  const re = /([A-Z]{2,})(\s*\[[^\]]*\]|\s*\([^)]*\))?\s*:\s*|"([^"]*)"|\[([^\]]*)\]|（([^）]*)）|\(([^)]*)\)|…/g; let m;
  while((m = re.exec(text))){
    if(m[1]){ who = m[1]; dir = (m[2]||"").trim(); continue; }
    if(m[3] !== undefined){ out.push({who, dir, t:m[3]}); dir = ""; continue; }
    if(m[4] !== undefined){ out.push({stage:m[4]}); continue; }
    if(m[5] !== undefined || m[6] !== undefined){ dir = "(" + (m[5] ?? m[6]) + ")"; continue; }
    if(m[0] === "…" && out.length && !out[out.length-1].gap) out.push({gap:true, gi:gi++});
  }
  return out;
}
const nz = x => String(x).toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z']/g, "");
function keyPieces(snip){ return String(snip).split(/…|\s\/\s/).flatMap(p => [...p.matchAll(/"([^"]*)"|\[([^\]]*)\]/g)].map(m => nz(m[1] ?? m[2]))).filter(p => p.length >= 6); }
/* 原话里要背的那几段（引号里的原文，按 … 分开） */
const rawPieces = snip => String(snip).split(/…|\s\/\s/).flatMap(p => [...p.matchAll(/"([^"]*)"/g)].map(m => m[1].replace(/^\s*\.{3}\s*|\s*\.{3}\s*$/g, "").trim())).filter(p => p.length >= 6);
/* 一行里只有一部分要背（比如 E52 第一行只背前一句）：要背的那几个字加粗，其余灰 */
function markLine(t, raws){
  const hits = raws.filter(r => t.includes(r) && r.length < t.trim().length - 2); if(!hits.length) return null;
  let h = esc(t); hits.forEach(r => { h = h.split(esc(r)).join(`<span class="kp">${esc(r)}</span>`); });
  return h.replace(/\[([^\]]+)\]/g, '<span class="sd">[$1]</span>');
}
function scriptHtml(e){
  const L = scriptLines(e.text), keys = keyPieces(e.snip), raws = rawPieces(e.snip);
  const isKey = t => { const n = nz(t); return n.length >= 4 && keys.some(k => n.includes(k) || k.includes(n)); };
  const G = e.gaps || {};
  const fill = l => G[l.gi] ? `<div class="gapfill"><div class="gaph">中间省掉的几句（不用背，帮你接上前后）</div>${G[l.gi].map(x => x.who
      ? `<div class="ln dim"><b>${esc(WHO[x.who] || x.who)}</b>${x.dir ? `<span class="sd">${esc(x.dir)}</span> ` : ""}${rich(x.t)}</div>`
      : `<div class="ln dim stage"><b></b><span class="sd">[${esc(x.t)}]</span></div>`).join("")}</div>` : `<div class="ln gap">……（中间略，较长，没列出）</div>`;
  return `<div class="script">${L.map(l => l.gap ? fill(l)
    : l.stage !== undefined ? `<div class="ln stage ${isKey(l.stage) ? "key" : "dim"}"><b></b><span class="sd">[${esc(l.stage)}]</span>${isKey(l.stage) ? `<span class="mk">要回想</span>` : ""}</div>`
    : (() => { const k = isKey(l.t), part = k && markLine(l.t, raws);
        return `<div class="ln ${k ? (part ? "key mix" : "key") : "dim"}"><b>${esc(WHO[l.who] || l.who || "")}</b>${l.dir ? `<span class="sd">${esc(l.dir)}</span> ` : ""}${part || rich(l.t)}${k ? `<span class="mk">要背</span>` : ""}</div>`; })()).join("")}</div>`;
}
App.scriptHtml = scriptHtml; App.scriptLines = scriptLines;
/* 要背那句是谁说的（反着问用） */
function keySpeakers(e){ const keys = keyPieces(e.snip), L = scriptLines(e.text);
  return [...new Set(L.filter(l => l.t && keys.some(k => nz(l.t).includes(k) || k.includes(nz(l.t)))).map(l => WHO[l.who] || l.who).filter(Boolean))]; }
/* 反着问只问一个人说的证据；两个人说的（比如 E55）不问 */
function keySpeaker(e){ const w = keySpeakers(e); return w.length === 1 ? w[0] : null; }
function sceneTags(e){
  const sc = (S.content.scenes || {})[e.moment];
  return `<div class="scene">${sc ? `<span class="sc1">🎬 ${esc(sc.name)}</span><span class="sc2">在场：${esc(sc.who)}</span>` : ""}<span class="muted">${esc(e.page)}</span></div>`;
}
App.sceneTags = sceneTags;
/* 关键词划线（挖空挑的词 = 判分看的关键词） */
function kwHtml(it){
  if(it.ev || it.kind === "词块") return rich(it.answer);
  const {segs, pick} = Core.holes(it.answer, it.id);
  return segs.map((x, k) => x.sp ? x.sp : x.fix ? (x.br ? `<span class="sd">${esc(x.fix)}</span>` : esc(x.fix)) : pick.has(k) ? `<u class="kw">${esc(x.w)}</u>` : esc(x.w)).join("");
}
const KW_KINDS = new Set(["观点句","主题句","手法句","人物句","开头","背景句","句式","结尾"]);

/* ---------- 一条内容的完整信息（新学第 1 步、证据页都用） ---------- */
function infoHtml(it){
  const e = it.ev ? S.EV[it.ev] : null;
  if(e) return evInfo(it, e);
  const role = it.role ? `<span class="tag r${it.role}">${esc(App.ROLE[it.role] || it.role)}</span>` : `<span class="tag">${esc(it.kind)}</span>`;
  const use = App.useLine ? App.useLine(it.id) : "";
  let h = `<div class="glass card"><div class="row wrap">${role}<span class="lab">${esc(it.group)}</span><span class="sp"></span>${it.kind === "观点句" ? `<span class="muted">放开头判断句，结尾再呼应</span>` : it.kind === "主题句" ? `<span class="muted">= 一段的第一句</span>` : ""}</div>
    ${use ? `<div class="useline">用在：${esc(use)}</div>` : ""}
    <div class="must"><div class="k">要背${KW_KINDS.has(it.kind) ? " · 写出意思、划线的关键词都写到就算对" : ""}</div><div class="q">${kwHtml(it)}</div>${trz(it)}</div>`;
  if(it.cue && !it.evidence) h += `<div class="look"><span class="k">什么时候用</span>${esc(it.cue)}</div>`;
  h += `</div>`;
  if((it.evidence||[]).length) h += `<div class="glass card"><div class="row"><span class="lab">这一段接下来要用的证据</span><span class="sp"></span><button class="link" data-a="goTo" data-el="S-${it.id}">在资料里看 ›</button></div>
      ${it.evidence.map(id => S.EV[id]).filter(Boolean).map(x => `<button class="item" data-a="openEv" data-v="${x.id}"><div class="row"><span class="tag">${x.no}</span><span class="zh">${esc(x.zh)}</span><span class="sp"></span><span class="muted">${x.page}</span></div><div class="q s15">${rich(x.snip)}</div></button>`).join("")}</div>`;
  return h;
}
function evInfo(it, e){
  const L = App.look, an = Object.entries(e.analysis||{});
  return `<div class="glass card"><div class="row wrap"><span class="tag">${e.no}</span><span class="zh">${esc(e.zh)}</span><span class="sp"></span>${stars(e.stars)}</div>
    ${sceneTags(e)}
    ${e.dialogue ? scriptHtml(e) : `<div class="script"><div class="ln stage key"><b></b>${rich(e.snip)}<span class="mk">要回想</span></div></div>`}
    ${e.zhfull ? `<div class="trz"><span class="k2">整段意思</span>${esc(e.zhfull)}</div>${it.tr ? `<div class="trz"><span class="k2">要背的那句</span>${esc(it.tr)}</div>` : ""}` : trz(it)}
    ${it.mode === "recall" ? `<div class="must" style="margin-top:10px"><div class="k">改写（作文里这样写，不加引号）</div><div class="q s15">${rich(it.answer)}</div></div>` : ""}
    <div class="layers">
      <div class="ly"><span class="lk must2">要背</span>${e.dialogue ? "高亮的原话（灰色的是前后文，帮你记住谁先说、谁接话，不用背）" : "舞台上发生了什么（回想动作，作文里用自己的话改写）"}</div>
      <div class="ly"><span class="lk know">要知道 · 不背原句</span>在哪一场、谁对谁说、为什么说：作文“交代情境”那一步用自己的话写一句。参考：<span class="q">${rich(e.context)}</span></div>
      <details class="ly"><summary><span class="lk ref">参考 · 不背</span>分析和“为什么重要”是写分析的思路，考场上按题目现场写，不背也不影响得分。<span class="link2">展开看</span></summary>
        ${e.restate && it.mode !== "recall" ? L("舞台说明改写", rich(e.restate)) : ""}${an.length ? L("", an.map(([k,v]) => `<span class="k">分析 · ${esc(k)}</span>${rich(v)}`).join(`<div style="height:8px"></div>`)) : ""}${L("为什么重要", rich(e.why))}</details>
    </div></div>`;
}
App.infoHtml = infoHtml;

/* ---------- 题面 ---------- */
function promptHtml(it, mode){
  const e = it.ev ? S.EV[it.ev] : null;
  if(it.mode === "recall") return `<div>${rich(it.cue)}</div><div class="zh" style="margin-top:6px">这里舞台上发生了什么？说出动作和它说明了什么（${esc(it.zh)}）</div>`;
  if(e){ const sc = (S.content.scenes||{})[e.moment], w = keySpeakers(e).join("、");
    return `${sc ? `<div class="scene"><span class="sc1">🎬 ${esc(sc.name)}</span><span class="sc2">在场：${esc(sc.who)}</span></div>` : ""}<div class="muted">${rich(it.cue)}</div><div class="zh" style="margin-top:6px">${esc(w || it.who)} 怎么说？（${esc(it.zh)}）</div>`; }
  return `<div class="zh">${esc(it.group)}</div><div style="margin-top:4px">${esc(it.cue)}</div>${/\[/.test(it.answer) ? `<div class="muted" style="margin-top:4px">方括号里的空位不用写</div>` : ""}`;
}

/* 挖空 */
function clozeHtml(it){
  const st = S.st, {segs, pick} = Core.holes(it.answer, it.id);
  const cz = st.cz || {}, res = st.czRes;
  const inner = segs.map((s, k) => {
    if(s.sp) return s.sp;
    if(s.fix) return s.br ? `<span class="sd">${esc(s.fix)}</span>` : esc(s.fix);
    if(!pick.has(k)) return esc(s.w);
    const w = s.w, lead = w.match(/^[^A-Za-z0-9]*/)[0], tail = w.match(/[^A-Za-z0-9']*$/)[0];
    const cls = res ? (Core.norm(cz[k]||"") === Core.norm(w) ? "good" : "bad") : "";
    return `${esc(lead)}<input class="hole ${cls}" data-h="${k}" value="${esc(cz[k]||"")}" style="width:${Math.max(3, Core.norm(w).length)+2}ch" ${NOAUTO} ${res?"readonly":""}>${esc(tail)}`;
  }).join("");
  let h = `<div class="q" style="line-height:2.4;margin-top:10px">${inner}</div>${trz(it)}`;
  if(!res) h += `<div class="row" style="margin-top:12px"><button class="btn small" data-a="clozeCheck">对答案 →</button></div>`;
  else {
    const all = [...pick].every(k => Core.norm(cz[k]||"") === Core.norm(segs[k].w));
    h += `<div class="fade" style="margin-top:10px"><div class="zh">${all ? "全对" : "红框的是空错或没填的，答案：" + [...pick].filter(k => Core.norm(cz[k]||"") !== Core.norm(segs[k].w)).map(k => `<b class="q s15">${esc(segs[k].w)}</b>`).join(" · ")}</div></div>`;
    st.czAll = all;
  }
  return h;
}

/* 整句默写（照 PLA：错了答案出现在上方 → 我已记住，重新默写 → 直到写对；可以自己改判） */
function writeHtml(it){
  const st = S.st, res = st.res, wrong = res && !res.pass && !st.over;
  let h = "";
  if(wrong) h += `<div class="answerbox fade"><div class="zh" style="color:var(--sage-ink)">正确答案（记住后点下面的按钮重写）</div><div class="q">${rich(it.answer)}</div>${trz(it)}</div>`;
  h += `<div class="muted" style="font-family:var(--quote);font-size:14px;min-height:18px;letter-spacing:.03em;margin-top:8px">${st.hl ? esc(Core.hint(it.answer, st.hl)) : ""}</div>`;
  h += `<textarea id="ans" placeholder="打字，或用 Apple Pencil 直接写" ${NOAUTO} ${res && (res.pass || st.over) ? "readonly" : ""}>${esc(st.typed||"")}</textarea>`;
  if(wrong){
    h += `<div class="fade" style="margin-top:8px"><div class="zh">写对 ${res.hit} / ${res.total} 个词（${Math.round(res.score*100)}%，${it.kind === "短引文" ? "原文要一字不差" : res.kw ? `要 85%，或者关键词全写到 + 60%；关键词写到 ${res.kw.hit} / ${res.kw.total}` : "要 85%"}）</div><div class="q s15 diff" style="margin-top:4px">${res.words.map(w => `<span class="${w.ok?"ok":"miss"}">${esc(w.w)}</span>`).join(" ")}</div>
      <div class="row" style="margin-top:10px"><button class="btn small full" data-a="retry">我已记住，重新默写</button></div>
      <button class="link" data-a="override">我其实写对了（改判）</button></div>`;
  } else if(res){
    h += trz(it) + `<div class="fade zh" style="margin-top:8px">${st.over ? "改判为写对" : `写对了 ${res.hit} / ${res.total}${res.byKw ? "（关键词都写到了，意思对就算对）" : ""}`}${st.tries ? ` · 中间错过 ${st.tries} 次` : ""}${st.hu ? " · 用了提示" : ""}</div>
      ${res.words.some(w => !w.ok) && !st.over ? `<div class="q s15 diff">${res.words.map(w => `<span class="${w.ok?"ok":"miss"}">${esc(w.w)}</span>`).join(" ")}</div>` : ""}`;
  } else {
    h += `<div class="row" style="margin-top:10px">${Core.hintBtns(st.hl, "hint")}<button class="btn small" data-a="check" style="flex:1">对答案 →</button></div>`;
  }
  return h;
}
function passed(){ const st = S.st; return st.res && (st.res.pass || st.over); }

function gradeBar(sug){
  return `<div class="grade">${["忘了","模糊","记得"].map(g => `<button data-a="grade" data-v="${g}" class="${g===sug?"sug":""}">${g}</button>`).join("")}</div>`;
}

/* ---------- 今天页 ---------- */
V.today = () => {
  if(!S.content) return V.setup();
  const D = ensureDay(), c = counts(D), e = current(D);
  const streak = Core.streak(P(), day());
  const card = todayCard(D);
  let h = `<div class="glass card" style="padding:14px 18px"><div class="row wrap"><span class="lab">TODAY</span><span>${D.exam ? "考前一轮 · " : ""}${D.revOnly ? "" : `新学 <b>${c.n}</b> · `}复习 <b>${c.r}</b> · 约 ${c.min} 分钟</span><span class="sp"></span><span class="muted">连续 ${streak} 天</span><button class="pill" data-a="nav2" data-v="hist">📅 学习记录</button></div>
    <div class="bar" style="margin-top:8px"><i style="width:${c.total ? c.done/c.total*100 : 100}%"></i></div>
    <div class="row" style="margin-top:6px"><span class="muted">${c.done} / ${c.total}</span><span class="sp"></span>${card ? `<span class="muted">新学：<b style="color:var(--ink)">${esc(card.name)}</b></span>` : ""}<button class="link" data-a="nav2" data-v="pick">${card ? "换一张 ›" : "选下一张学什么 ›"}</button></div>${modeSeg(D)}</div>`;
  if(!e) return h + doneHtml(D, c);
  const it = S.byId[e.id];
  if(S.st.id !== it.id) S.st = {id:it.id};
  return h + (e.k === "new" ? learnHtml(it) : reviewHtml(it));
};
/* 今天新学的是哪张卡（看今天排进来的第一条新学；不另存） */
function todayCard(D){
  const e = D.q.find(x => x.k === "new" && S.byId[x.id] && !Core.isDone(D, x.id)) || D.q.find(x => x.k === "new" && S.byId[x.id]);
  const key = e && S.byId[e.id].card; return key ? (S.items.cards || []).find(c => c.key === key) : null;
}
App.todayCard = todayCard;
A.nav2 = d => go(d.v);
/* 新学 + 复习 / 只复习：还有没学的新条目时才出现 */
function modeSeg(D){
  const n = pendingNew(D), hasRev = D.q.some(e => e.k === "rev" && S.byId[e.id]);
  if(!D.revOnly && (!n || !hasRev)) return "";
  return `<div class="seg glass" style="margin:12px 0 0"><button data-a="revOnly" data-v="0" class="${D.revOnly?"":"on"}">新学 + 复习</button><button data-a="revOnly" data-v="1" class="${D.revOnly?"on":""}">只复习</button></div>
    ${D.revOnly ? `<div class="muted" style="margin-top:6px">今天只复习。${n} 条新的留到明天，不会丢；复习做完就算打卡。</div>` : ""}`;
}
const touch = matchMedia("(pointer:coarse)").matches;   // iPad 上不自动弹键盘（可能用 Pencil 写）
V.after_today = () => {
  const ta = document.getElementById("ans");
  if(ta){
    ta.addEventListener("input", () => { S.st.typed = ta.value; S.st.locked = true; });
    // 回车 = 对答案（Shift+回车才换行）；外接键盘和电脑上都顺手
    ta.addEventListener("keydown", e => { if(e.key === "Enter" && !e.shiftKey && !e.isComposing){ e.preventDefault(); document.querySelector('[data-a="check"]')?.click(); } });
    if(!touch && !ta.readOnly) ta.focus();
  }
  const hs = [...document.querySelectorAll("[data-h]")];
  hs.forEach((i, k) => i.addEventListener("keydown", e => { if(e.key === "Enter" && !e.isComposing){ e.preventDefault(); if(hs[k+1]) hs[k+1].focus(); else document.querySelector('[data-a="clozeCheck"]')?.click(); } }));
  if(!touch && hs[0] && !hs[0].readOnly) hs[0].focus();
  document.querySelectorAll("[data-h]").forEach(i => i.addEventListener("input", () => { (S.st.cz = S.st.cz || {})[i.dataset.h] = i.value; S.st.locked = true; }));
};

/* 一张卡第一次学：先看“这张卡是什么”（只看不背） */
const seenCard = {};
function cardFirstTime(it){
  const c = (S.items.cards || []).find(x => x.key === it.card); if(!c || seenCard[c.key]) return null;
  return c.parts.some(p => p.ids.some(id => P().items[id])) ? null : c;
}
function pathHtml(it){
  const c = (S.items.cards || []).find(x => x.key === it.card); if(!c) return "";
  const lab = p => p.role ? `${p.role} · ${p.lab === p.role ? "" : p.lab}`.replace(/ · $/, "") : p.lab;
  return `<div class="path"><span class="pc">${esc(c.kind)} · ${esc(c.name)}</span>${c.parts.map(p => { const sc = P().settings.scope, done = p.ids.every(id => P().items[id] || !S.byId[id] || (sc !== "all" && !S.byId[id].star)), on = p.ids.includes(it.id);
    return `<span class="${on ? "on" : done ? "done" : ""}">${esc(lab(p))}</span>`; }).join("")}</div>`;
}
function learnHtml(it){
  const st = S.st, ls = st.ls || 0, uses = usage(it);
  const fc = ls === 0 && cardFirstTime(it);
  if(fc) return pathHtml(it) + App.cardHtml(fc) + `<button class="btn full" data-a="cardSeen" data-v="${esc(fc.key)}">看懂了，开始学 →</button>`;
  const names = (it.mode === "recall" ? ["看懂","回想"] : ["看懂","挖空","默写"]).concat(uses.length ? ["范文里看"] : []);
  const last = names.length - 1;
  let h = pathHtml(it) + `<div class="step">${names.map((x,i) => `<span class="${i===ls?"on":i<ls?"done":""}">${i+1} ${x}</span>`).join("")}</div>`;
  if(ls === 0) return h + infoHtml(it) + `<button class="btn full" data-a="ls" data-v="1">看懂了 →</button>`;
  if(ls === last && uses.length) return h + usageHtml(uses) + `<button class="btn full" data-a="learnDone">学完这一条 ✓</button>`;
  const nextBtn = (lab) => ls === last ? `<button class="btn full" data-a="learnDone">学完这一条 ✓</button>` : `<button class="btn full" data-a="ls" data-v="${ls+1}">${lab}</button>`;
  if(it.mode === "recall"){
    return h + `<div class="glass card"><div class="lab">动作 · 回想</div>${promptHtml(it)}${st.shown ? `<div class="fade" style="margin-top:12px"><div class="q">${rich(it.show)}</div><div class="q s15" style="margin-top:6px">${rich(it.answer)}</div>${trz(it)}</div>` : `<button class="btn small" data-a="show" style="margin-top:12px">想好了，对照 →</button>`}</div>`
      + (st.shown ? nextBtn("下一步 →") : "");
  }
  if(ls === 1) return h + `<div class="glass card"><div class="lab">挖空</div>${promptHtml(it)}${clozeHtml(it)}</div>` + (st.czRes ? nextBtn(st.czAll ? "下一步：整句默写 →" : "记住了，下一步 →") : "");
  return h + `<div class="glass card"><div class="lab">整句默写</div>${promptHtml(it)}${writeHtml(it)}</div>` + (passed() ? nextBtn("下一步 →") : "");
}

function reviewMode(it){ const p = P().items[it.id] || {r:1}; if(it.mode === "recall") return "recall"; return (p.r >= 2 || ensureDay().exam) ? "write" : "cloze"; }
/* 证据反着问（12-11，D3）：第 2 轮起，对白证据隔一次复习换成“给原话，选谁说的、哪一场” */
function reverseOk(it){ const p = P().items[it.id] || {}; const e = it.ev && S.EV[it.ev];
  return e && it.kind === "短引文" && p.r >= 2 && (p.n||0) % 2 === 1 && !ensureDay().exam && keySpeaker(e) && (S.content.scenes||{})[e.moment]; }
function sceneOpts(e){
  const ks = Object.keys(S.content.scenes).sort(), i = ks.indexOf(e.moment);
  const h = [...e.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  const others = ks.filter(k => k !== e.moment && Math.abs(ks.indexOf(k) - i) >= 2);
  const pick = [others[h % others.length], others[(h * 7 + 3) % others.length]].filter((v, j, a) => v && a.indexOf(v) === j);
  while(pick.length < 2){ const k = others.find(x => !pick.includes(x)); if(!k) break; pick.push(k); }
  return [e.moment, ...pick].sort((a, b) => ((h + a.charCodeAt(4) * 31) % 7) - ((h + b.charCodeAt(4) * 31) % 7) || a.localeCompare(b));
}
/* 场次名里带原话的（“working people…”）选项会泄底，换成“谁在场 + 页码” */
const scLab = k => { const x = S.content.scenes[k]; return /[“"]/.test(x.name) ? `${x.who}（${x.page}）` : `${x.name}（${x.page}）`; };
function reverseHtml(it){
  const st = S.st, e = S.EV[it.ev], w = keySpeaker(e), sc = S.content.scenes, p = P().items[it.id] || {};
  const done = st.rw && st.rs, ok = done && st.rw === w && st.rs === e.moment;
  let h = `<div class="glass card fade"><div class="row"><span class="lab">${esc(it.kind)} · ${esc(e.no)}</span><span class="sp"></span><span class="tag sand">反着问 · 谁说的 · 哪一场</span></div>
    <div class="q" style="margin-top:10px">${rich(it.answer)}</div>
    <div class="zh" style="margin-top:12px">谁说的？</div><div class="row wrap" style="margin-top:6px">${["Alf","Dot","Hughie","Jan","Wacka"].map(n => `<button class="chip ${st.rw===n ? (done ? (n===w?"ok":"no") : "on") : done && n===w ? "ok" : ""}" data-a="rv" data-k="rw" data-v="${n}">${n}</button>`).join("")}</div>
    <div class="zh" style="margin-top:10px">哪一场？</div><div class="col2x">${sceneOpts(e).map(k => `<button class="chip ${st.rs===k ? (done ? (k===e.moment?"ok":"no") : "on") : done && k===e.moment ? "ok" : ""}" data-a="rv" data-k="rs" data-v="${k}">${esc(scLab(k))}</button>`).join("")}</div>`;
  if(done) h += `<div class="look" style="margin-top:12px"><span class="k">${ok ? "对了 ✓" : "答案"}：${esc(w)} · ${esc(sc[e.moment].name)}（${esc(sc[e.moment].page)}）</span>${esc(e.zh)}${trz(it) }</div>
    <div class="muted" style="margin-top:10px">${p.last ? `上次：${p.last} · ` : ""}自评决定下次：忘了 = 明天 · 模糊 = 3 天后 · 记得 = 7 天后</div>` + gradeBar(ok ? "记得" : "模糊");
  return h + `</div>`;
}
A.rv = d => { S.st[d.k] = d.v; S.st.rvMode = true; render(); };
function reviewHtml(it){
  if(reverseOk(it)) return reverseHtml(it);
  const st = S.st, m = reviewMode(it), p = P().items[it.id] || {};
  const label = m === "recall" ? "动作 · 回想" : m === "cloze" ? "第 1 轮 · 挖空" : (ensureDay().exam ? "考前 · 整句默写" : "第 2 轮 · 整句默写");
  let h = `<div class="glass card fade"><div class="row"><span class="lab">${esc(it.kind)} · ${esc(it.title)}</span><span class="sp"></span><span class="tag sand">${label}</span></div><div style="margin-top:8px">${promptHtml(it)}</div>`;
  let sug = null, ready = false;
  if(m === "recall"){
    if(!st.shown) h += `<button class="btn small" data-a="show" style="margin-top:12px">想好了，对照 →</button>`;
    else { h += `<div class="fade" style="margin-top:12px"><div class="q">${rich(it.show)}</div><div class="q s15" style="margin-top:6px">${rich(it.answer)}</div>${trz(it)}</div>`; ready = true; }
  } else if(m === "cloze"){
    h += clozeHtml(it); if(st.czRes){ ready = true; sug = st.czAll ? "记得" : "模糊"; }
  } else {
    h += writeHtml(it); if(passed()){ ready = true; sug = (st.tries || st.hu || st.over || st.res.words.some(w => !w.ok)) ? "模糊" : "记得"; }
    else if(st.res) h += `<button class="link" data-a="giveup">想不起来，记成“忘了”</button>`;
  }
  if(ready) h += `<div class="muted" style="margin-top:10px">${p.last ? `上次：${p.last} · ` : ""}自评决定下次：忘了 = 明天 · 模糊 = 3 天后 · 记得 = 7 天后${p.st ? ` · 已连续记得 ${p.st} 次` : ""}</div>` + gradeBar(sug);
  return h + `</div>`;
}

function doneHtml(D, c){
  return `<div class="glass card fade" style="text-align:center;padding:26px 18px"><div class="lab">TODAY · DONE ✓</div><div class="big" style="font-size:44px;margin-top:6px">${c.done}<span style="font-size:15px;color:var(--ink3)"> / ${c.total}</span></div>
    <div class="muted">${c.total ? (D.revOnly ? "今天的复习做完了 · 已打卡" : "今天这一组背完了 · 已打卡") : (D.revOnly ? "今天没有到期的复习" : "今天没有要背的")}</div></div>
    <div class="row" style="margin-bottom:14px">${["忘了","模糊","记得"].map(g => `<div class="glass stat"><div class="lab">${g}</div><div class="big" style="font-size:24px">${D.q.filter(e => (P().items[e.id]||{}).lastDay === day() && (P().items[e.id]||{}).last === g).length}</div></div>`).join("")}</div>
    ${D.revOnly && pendingNew(D) ? `<button class="btn full sec" data-a="revOnly" data-v="0">还是学 ${pendingNew(D)} 条新的</button>` : (() => { const nx = Core.pickNew(S.items, P(), P().settings.newPerDay, new Set(D.q.map(e => e.id))); if(!nx.length) return ""; const c2 = (S.items.cards||[]).find(c => c.key === nx[0].card);
      return `<button class="btn full sec" data-a="more">再学一部分：${esc(c2 ? c2.name : "")}（${nx.length} 条）</button>`; })()}
    ${todayQ(D)}`;
}
/* 今日一题：今天新学的卡能答的一道题，先自己想三段各用哪句，再看作文地图 */
function todayQ(D){
  const card = todayCard(D); if(!card) return "";
  const ids = card.parts.flatMap(p => p.ids), qs = [];
  ids.forEach(id => (App.sentUses ? App.sentUses(id) : []).forEach(u => { if(!qs.includes(u.q)) qs.push(u.q); }));
  if(!qs.length) return "";
  const q = qs[[...day()].reduce((a, c) => a + c.charCodeAt(0), 0) % qs.length], t = App.typeIdx(q);
  return `<div class="glass card"><div class="row"><span class="lab">今日一题 · 2 分钟</span><span class="sp"></span><span class="tag sand">${esc(q.source)}</span>${t >= 0 ? `<span class="tag">${esc(App.QT_KEYS[t][0])}</span>` : ""}</div>
    <div class="q s15" style="margin-top:8px">${esc(q.prompt)}</div>
    <div class="muted" style="margin-top:6px">用今天学的“${esc(card.name)}”：先想这是哪种题型、三段各用哪一句（${t >= 0 ? App.PARA[t].join(" / ") : ""}），再看作文地图对照。</div>
    <textarea id="tq" ${NOAUTO} style="margin-top:10px;font-family:var(--ui);font-size:15px;min-height:90px" placeholder="第 1 段：代际 立（E01 E22）&#10;第 2 段：……&#10;第 3 段：……">${esc((S.P.notes[q.id]||{}).q3 || "")}</textarea>
    <div class="row" style="margin-top:10px"><button class="btn small" data-a="tqSave" data-v="${q.id}">存下来，看作文地图 →</button><span class="sp"></span><button class="link" data-a="openQ" data-v="${q.id}">完整练这道题（5 步）›</button></div></div>`;
}
App.todayQ = todayQ;
A.tqSave = d => { const t = document.getElementById("tq"); if(t){ S.P.notes[d.v] = {...(S.P.notes[d.v]||{}), q3:t.value, u:Date.now()}; save(); } App.A.openMap({v:d.v}); };

/* ---------- 打卡日历（每月最多补 2 次） ---------- */
function calHtml(){
  const t = day(), [y, m] = t.split("-").map(Number), first = new Date(y, m-1, 1), n = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7, left = Core.makeupLeft(P(), t);
  const cells = Array.from({length:lead}, () => "<span></span>").concat(Array.from({length:n}, (_, i) => {
    const d = `${y}-${String(m).padStart(2,"0")}-${String(i+1).padStart(2,"0")}`, c = P().checkins[d];
    const can = !c && d < t && left > 0;
    return `<button class="cd ${c ? (c.mk ? "mk" : "did") : ""} ${d===t?"td":""} ${can?"can":""}" ${can ? `data-a="makeup" data-v="${d}"` : "disabled"}>${i+1}</button>`;
  }));
  return `<div class="glass card"><div class="row"><span class="lab">${y} · ${m} 月</span><span class="sp"></span><span class="muted">本月还能补打卡 ${Math.max(0,left)} 次</span></div>
    <div class="cal">${"一二三四五六日".split("").map(w => `<span class="wd">${w}</span>`).join("")}${cells.join("")}</div>
    <div class="muted" style="margin-top:8px">实心 = 打过卡 · 虚线圈 = 补的 · 点没打卡的日子补打卡</div>
    ${S.st.cal ? `<button class="btn small sec" data-a="cal" style="margin-top:10px">收起</button>` : ""}</div>`;
}

/* ---------- 动作 ---------- */
const readTyped = () => { const ta = document.getElementById("ans"); if(ta) S.st.typed = ta.value; };
const readHoles = () => { document.querySelectorAll("[data-h]").forEach(i => (S.st.cz = S.st.cz || {})[i.dataset.h] = i.value); };
A.cardSeen = d => { seenCard[d.v] = 1; render(); window.scrollTo(0,0); };
A.ls = d => { readTyped(); const id = S.st.id; S.st = {id, ls:+d.v}; render(); window.scrollTo(0,0); };
A.show = () => { S.st.shown = true; render(); };
A.hint = d => { readTyped(); const v = +d.v; S.st.hl = S.st.hl === v ? 0 : v; if(S.st.hl) S.st.hu = true; render(); };
A.check = () => { readTyped(); App.hideKb(); const it = S.byId[S.st.id]; S.st.res = KW_KINDS.has(it.kind) ? Core.compareKw(it.answer, S.st.typed, it.id) : Core.compare(it.answer, S.st.typed, it.kind === "短引文"); if(!S.st.res.pass) S.st.tries = (S.st.tries||0) + 1; render(); };
A.retry = () => { S.st.typed = ""; S.st.res = null; render(); document.getElementById("ans")?.focus(); };
A.override = () => { S.st.over = true; render(); };
A.clozeCheck = () => { readHoles(); App.hideKb(); S.st.czRes = true; render(); };
A.giveup = () => A.grade({v:"忘了"});
A.learnDone = () => {
  const id = S.st.id; if(!P().items[id]) P().items[id] = Core.learned({day:day()});   /* 另一台设备已经学过的不覆盖 */ markDone(id); save(); S.st = {}; render(); window.scrollTo(0,0);
};
A.grade = d => {
  const id = S.st.id, prev = P().items[id] ? {...P().items[id]} : null, hint = !!(S.st.hu || S.st.over || S.st.rvMode);   /* 反着问是选择题，记得也不算进“连续记得”，不会因此算掌握 */
  P().items[id] = Core.schedule(prev, d.v, {day:day(), hint}); markDone(id); ensureDay().done[id].g = d.v; save();   /* g：那天的自评，给“学习记录”用（12-11 起存） */
  const next = P().items[id];
  S.st = {}; render(); window.scrollTo(0,0);
  toast(`已记成“${d.v}” · ${next.m ? "这条掌握了 ✓" : "下次 " + next.due.slice(5).replace("-","/")}`, () => {
    if(prev) P().items[id] = {...prev, u:Date.now()};
    ensureDay().done[id] = {u:Date.now(), d:0};
    if(P().checkins[day()] && !P().checkins[day()].mk && counts(ensureDay()).done < counts(ensureDay()).total) delete P().checkins[day()];
    save(); S.st = {}; render();
  });
};
A.more = () => {
  const D = ensureDay(); if(D.revOnly){ D.revOnly = false; }
  const S0 = P().settings, have = new Set(D.q.map(e => e.id));
  const fresh = Core.pickNew(S.items, P(), S0.newPerDay, have);
  if(!fresh.length){ toast(S0.scope === "all" ? "全部都学过了" : "带星的都学过了。想学没带星的，到设置里把范围改成“全部”。", null, 6000); return; }
  D.q.push(...fresh.map(it => ({id:it.id, k:"new"}))); D.u = Date.now(); save(); render();
};
A.revOnly = d => {
  const D = ensureDay(); D.revOnly = d.v === "1"; D.u = Date.now();
  if(D.revOnly){ const c = counts(D); if(c.total && c.done >= c.total && !P().checkins[day()]) P().checkins[day()] = {u:Date.now(), mk:false}; }
  save(); S.st = {}; render(); window.scrollTo(0,0);
};
A.cal = () => { S.st.cal = !S.st.cal; render(); };
A.makeup = d => {
  if(S.st.mk !== d.v){ S.st.mk = d.v; toast(`再点一次 ${d.v.slice(5).replace("-","/")} 就补打卡（本月还剩 ${Core.makeupLeft(P(), day())} 次）`, null, 5000); return; }
  P().checkins[d.v] = {u:Date.now(), mk:true}; S.st.mk = null; save(); render(); toast(`补好了 ${d.v.slice(5).replace("-","/")}`, null, 3000);
};
/* ---------- 这张卡是什么（只看不背，规范 7.32） ---------- */
function cardHtml(c){
  const C = S.content, P_ = App.PCLS;
  const uses = new Map(); c.parts.forEach(p => p.ids.forEach(id => (App.sentUses(id)||[]).forEach(u => uses.set(u.q.id, u.q))));
  const qs = [...uses.values()];
  let mid = "";
  if(c.kind === "主题卡"){
    const t = C.themes.find(x => "T:" + x.short === c.key);
    mid = `<div class="map"><div class="mcol"><div class="mh">开头</div><div class="mb on">观点句<small>= 你的中心论点，放开头判断句里；结尾再呼应</small></div></div>
      <div class="mcol"><div class="mh">主体段（每句主题句 = 一段的第一句）</div>${t.sentences.map(s => { const u = App.useLine(s.id); const k = {立:0, 推:1, 转:2}[s.role];
        return `<div class="mb ${P_[k]}"><span class="tag r${s.role}">${esc(App.ROLE[s.role])}</span><small>${esc(s.tr || "")}</small><small>证据 ${(s.evidence||[]).map(id => S.EV[id] ? S.EV[id].no : "").join(" ")}${u ? ` · 用在：${esc(u)}` : ""}</small></div>`; }).join("")}</div>
      <div class="mcol"><div class="mh">结尾</div><div class="mb">呼应观点句</div></div></div>
      <div class="look" style="margin-top:10px"><span class="k">立 / 推 / 转 是什么</span>立 = 先立一个论点；推 = 在它上面推进一层（更深、更具体）；转 = 转折，承认反面或限定（“但是……”）。做命题题时，立常作第 1 段“同意”、推作第 2 段、转作第 3 段“反驳 / 限定”；别的题型段名不同，到“题型”页看。</div>`;
  } else if(c.kind === "写法卡"){
    mid = `<div class="look"><span class="k">这张卡管什么</span>${c.name === "开头和结尾" ? "开头（背景句 → 判断句 → 分论点预告）和结尾的固定句式。判断句每种题型不同，在“题型”页学，这里不背。" : c.name === "主体段句式" ? "主体段六步（情境 → 证据 → 分析 → 观众 → 第二条证据 → 段尾）每一步的句式，每段都用。" : c.name === "背景句" ? "开头第一、二句用的背景句：交代时代和剧作家想让观众想什么。按题目挑最贴的一句。" : "连接词和分析动词这类词块，写分析时换着用。"}</div>
      <div class="row wrap" style="margin-top:10px">${c.parts.map(p => `<span class="chip">${esc(p.lab)} · ${p.ids.length} 条</span>`).join("")}</div>`;
  } else {
    mid = `<div class="row wrap">${c.parts.map(p => `<span class="chip">${esc(p.lab)} · ${p.ids.length} 条</span>`).join("")}</div>`;
  }
  return `<div class="glass card"><div class="row wrap"><span class="tag big">${esc(c.kind)}</span><b style="font-size:20px;margin-left:6px">${esc(c.name)}</b>${c.en ? `<span class="muted" style="margin-left:8px">${esc(c.en)}</span>` : ""}<span class="sp"></span>${c.stars ? `<span class="tag">${"★".repeat(c.stars)}${c.stars >= 3 ? " 最常考" : ""}</span>` : ""}</div>
    <div class="muted" style="margin:6px 0 10px">先看 30 秒，不用背：知道这张卡在作文里管哪一块，后面背的每句话就知道往哪放。</div>${mid}
    ${qs.length ? `<div class="row wrap" style="margin-top:12px;gap:6px"><span class="lab">能答的题 · ${qs.length} 道</span>${qs.map(q => `<button class="chip" data-a="openMap" data-v="${q.id}">${esc(q.qtype)} · ${esc(q.prompt.slice(0, 40))}…</button>`).join("")}</div>` : ""}</div>`;
}
App.cardHtml = cardHtml;
V.card = ({key}) => { const c = (S.items.cards||[]).find(x => x.key === key); return c ? cardHtml(c) : ""; };

/* ---------- 选下一张学什么（12-11 她问“新学的内容是不是可以设置”） ---------- */
V.pick = () => {
  const s = P().settings, cards = S.items.cards || [], inScope = it => it && (s.scope === "all" || it.star);
  const D = ensureDay(), cur = todayCard(D);
  const row = c => { const ids = c.parts.flatMap(p => p.ids).filter(id => inScope(S.byId[id])), n = ids.filter(id => P().items[id]).length;
    if(!ids.length || (s.scope !== "all" && /手法|人物/.test(c.kind))) return "";   /* 只练带星的时，手法句、人物句不在范围里 */
    return `<button class="item pickc ${cur && cur.key === c.key ? "on" : ""}" data-a="pickCard" data-v="${esc(c.key)}"><div class="row"><span class="tag">${esc(c.kind)}</span><b>${esc(c.name)}</b>${c.stars ? `<span class="muted">${"★".repeat(c.stars)}</span>` : ""}<span class="sp"></span><span class="muted">${n === ids.length ? "学完了 ✓" : `学过 ${n} / ${ids.length}`}</span>${cur && cur.key === c.key ? `<span class="tag sand">今天在学</span>` : ""}</div></button>`; };
  return `<div class="glass card"><div class="lab">下一张学哪张卡</div><div class="muted" style="margin-top:4px">点一张：今天还没学的新内容马上换成这张（已经学了的不动）；这张学完以后回到默认顺序。默认顺序：主题卡按星级，中间穿插写法卡。${s.scope === "all" ? "" : "现在只练带星的，没有带星内容的卡不显示（设置里能改成“全部”）。"}</div>
    ${s.card ? `<button class="link" data-a="pickCard" data-v="">回到默认顺序</button>` : ""}</div>
    <div class="glass card">${cards.map(row).join("")}</div>`;
};
A.pickCard = d => {
  const s = P().settings; s.card = d.v; s.u = Date.now();
  const D = ensureDay(); const keep = D.q.filter(e => e.k !== "new" || Core.isDone(D, e.id));
  const have = new Set(keep.map(e => e.id)), n = D.q.filter(e => e.k === "new" && !Core.isDone(D, e.id)).length || s.newPerDay;
  const fresh = Core.pickNew(S.items, P(), Math.max(n, 3), have);
  D.q = [...keep.filter(e => e.k === "new"), ...fresh.map(it => ({id:it.id, k:"new"})), ...keep.filter(e => e.k !== "new")]; D.revOnly = false; D.u = Date.now();
  save(); App.root("today"); toast(d.v ? "今天的新学换好了" : "回到默认顺序了", null, 3000);
};

/* ---------- 学习记录（规范 7.35） ---------- */
V.hist = () => {
  const t = day(), sel = S.st.d || t, [y, m] = (S.st.mon || t).split("-").map(Number);
  const first = new Date(y, m-1, 1), n = new Date(y, m, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const ds = d => `${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  const did = d => { const D = P().days[d]; return D && Object.values(D.done||{}).some(x => x.d); };
  const cells = Array.from({length:lead}, () => "<span></span>").concat(Array.from({length:n}, (_, i) => { const d = ds(i+1), c = P().checkins[d];
    return `<button class="cd ${did(d) || c ? (c && c.mk ? "mk" : "did") : ""} ${d===t?"td":""} ${d===sel?"sel":""}" data-a="histDay" data-v="${d}">${i+1}</button>`; }));
  const D = P().days[sel], list = D ? D.q.filter(e => D.done && D.done[e.id] && D.done[e.id].d && S.byId[e.id]) : [];
  const gz = g => g ? `<span class="gb g-${g}">${g}</span>` : "";
  const left = Core.makeupLeft(P(), t), canMk = !P().checkins[sel] && sel < t && left > 0;
  const pm = Core.addDays(`${y}-${String(m).padStart(2,"0")}-01`, -1).slice(0,7), nm = Core.addDays(`${y}-${String(m).padStart(2,"0")}-${n}`, 1).slice(0,7);
  const [sy, sm, sd] = sel.split("-").map(Number);
  return `<div class="two2 hg"><div class="glass card"><div class="row"><button class="link" data-a="histMon" data-v="${pm}">‹</button><span class="lab">${y} · ${m} 月</span><button class="link" data-a="histMon" data-v="${nm}">›</button><span class="sp"></span><span class="muted">本月还能补打卡 ${Math.max(0,left)} 次</span></div>
      <div class="cal">${"一二三四五六日".split("").map(w => `<span class="wd">${w}</span>`).join("")}${cells.join("")}</div>
      <div class="muted" style="margin-top:8px">实心 = 学过 · 虚线圈 = 补的打卡 · 点一天看那天学了什么</div></div>
    <div class="glass card"><div class="row"><b>${sm} 月 ${sd} 日</b><span class="sp"></span><span class="muted">${list.length ? `新学 ${list.filter(e => e.k === "new").length} · 复习 ${list.filter(e => e.k !== "new").length}` : ""}</span></div>
      ${list.length ? list.map(e => { const it = S.byId[e.id], g = D.done[e.id].g;
        return `<button class="item hrow" data-a="histOpen" data-v="${e.id}"><span class="tag ${e.k === "new" ? "" : "sand"}">${e.k === "new" ? "新学" : "复习"}</span><span class="muted">${esc(it.kind)} · ${esc(it.title)}</span><span class="sp"></span>${gz(g)}<div class="q s15 one">${rich(it.answer)}</div></button>`; }).join("")
        : `<div class="muted" style="margin-top:8px">这一天没有学习记录。</div>`}
      ${list.length && sel < "2026-12-11" ? `<div class="muted" style="margin-top:8px">12-11 以前没有存当天的自评，只列条目。</div>` : ""}
      ${canMk ? `<button class="btn small sec" data-a="makeup" data-v="${sel}" style="margin-top:10px">${S.st.mk === sel ? "再点一次确认补打卡" : "补打卡这一天"}</button>` : ""}</div></div>`;
};
A.histDay = d => { S.st.d = d.v; render(); };
A.histMon = d => { S.st.mon = d.v + "-01"; render(); };
A.histOpen = d => { const it = S.byId[d.v]; if(!it) return; if(it.ev) App.A.openEv({v:it.ev}); else App.goTo({el:"S-" + it.id}); };
/* ---------- 资料里直接练一条（12-11 v0.6.1）：只练，不改排期 ---------- */
V.drill = ({id}) => {
  const it = S.byId[id]; if(!it) return `<div class="glass card muted">这一条不在背诵范围里。</div>`;
  if(S.st.id !== id) S.st = {id, dm: it.mode === "recall" ? "recall" : "cloze"};
  const st = S.st, m = st.dm;
  const seg = it.mode === "recall" ? "" : `<div class="seg glass" style="margin:0 0 12px"><button data-a="dm" data-v="cloze" class="${m==="cloze"?"on":""}">挖空</button><button data-a="dm" data-v="write" class="${m==="write"?"on":""}">整句默写</button></div>`;
  let body = m === "recall" ? (st.shown ? `<div class="fade" style="margin-top:12px"><div class="q">${rich(it.show)}</div><div class="q s15" style="margin-top:6px">${rich(it.answer)}</div>${trz(it)}</div>` : `<button class="btn small" data-a="show" style="margin-top:12px">想好了，对照 →</button>`)
    : m === "cloze" ? clozeHtml(it) : writeHtml(it);
  return seg + `<div class="glass card"><div class="row"><span class="lab">${esc(it.kind)} · ${esc(it.title)}</span><span class="sp"></span><span class="tag sand">只练，不改排期</span></div><div style="margin-top:8px">${promptHtml(it)}</div>${body}</div>
    ${(st.czRes || passed() || st.shown) ? `<button class="btn full sec" data-a="dm" data-v="${m}">再练一次</button>` : ""}`;
};
V.after_drill = () => V.after_today();
A.dm = d => { S.st = {id:S.st.id, dm:d.v}; render(); };
App.ensureDay = ensureDay;
/* 同步拉来了别的设备的进度以后：今天还没开始就重排；已经开始了，就去掉别处已经学过的“新学” */
App.reconcileDay = () => {
  const d = day(), D = P().days[d]; if(!D) return;
  if(!Object.values(D.done||{}).some(x => x.d)){ delete P().days[d]; if(D.revOnly){ const N = ensureDay(); N.revOnly = true; N.u = Date.now(); } return; }
  const q = D.q.filter(e => e.k !== "new" || !P().items[e.id] || Core.isDone(D, e.id));
  if(q.length !== D.q.length){ D.q = q; D.u = Date.now(); }
};
})();

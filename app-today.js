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

/* ---------- 一条内容的完整信息（新学第 1 步、资料里都用） ---------- */
function infoHtml(it){
  const e = it.ev ? S.EV[it.ev] : null;
  let h = `<div class="glass card"><div class="row"><span class="lab">${esc(it.kind)} · ${esc(it.title)}</span><span class="sp"></span>${e ? stars(e.stars) : ""}</div>`;
  if(it.mode === "recall") h += `<div class="must"><div class="k">要回想 · 舞台上发生了什么（不逐字背）</div><div class="q">${rich(it.show)}</div></div><div class="must"><div class="k">改写（作文里这样用）</div><div class="q s15">${rich(it.answer)}</div>${trz(it)}</div>`;
  else h += `<div class="must"><div class="k">要背</div><div class="q">${rich(it.answer)}</div>${trz(it)}</div>`;
  if(it.who) h += `<div class="muted" style="margin-top:4px">${esc(it.who)}</div>`;
  h += `</div>`;
  if(e){
    const L = App.look;   /* 只查不背的放浅底小框（设计规范 7.22） */
    h += `<div class="glass card"><div class="lab">只查不背</div>${L("中文要点", esc(e.zh))}${L("情境", rich(e.context))}
      ${e.restate && it.mode !== "recall" ? L("舞台说明改写", rich(e.restate)) : ""}
      ${Object.entries(e.analysis||{}).length ? L("", Object.entries(e.analysis).map(([k,v]) => `<span class="k">分析 · ${esc(k)}</span>${rich(v)}`).join(`<div style="height:8px"></div>`)) : ""}
      ${L("为什么重要", rich(e.why))}</div>`;
  } else {
    h += `<div class="glass card"><div class="row"><span class="zh">${esc(it.group)}</span><span class="sp"></span><button class="link" data-a="goTo" data-el="S-${it.id}">在资料里看 ›</button></div><div style="margin-top:4px">${esc(it.cue)}</div>
      ${(it.evidence||[]).map(id => S.EV[id]).filter(Boolean).map(x => `<div class="line"><span class="tag">${x.no}</span><span class="muted">${x.page}</span><div class="q s15">${rich(x.snip)}</div></div>`).join("")}</div>`;
  }
  return h;
}
App.infoHtml = infoHtml;

/* ---------- 题面 ---------- */
function promptHtml(it, mode){
  const e = it.ev ? S.EV[it.ev] : null;
  if(it.mode === "recall") return `<div>${rich(it.cue)}</div><div class="zh" style="margin-top:6px">这里舞台上发生了什么？说出动作和它说明了什么（${esc(it.zh)}）</div>`;
  if(e) return `<div>${rich(it.cue)}</div><div class="zh" style="margin-top:6px">${esc(it.who)} 怎么说？（${esc(it.zh)}）</div>`;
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
    h += `<div class="fade" style="margin-top:8px"><div class="zh">写对 ${res.hit} / ${res.total} 个词（${Math.round(res.score*100)}%，${it.kind === "短引文" ? "原文要一字不差" : "要 85%"}）</div><div class="q s15 diff" style="margin-top:4px">${res.words.map(w => `<span class="${w.ok?"ok":"miss"}">${esc(w.w)}</span>`).join(" ")}</div>
      <div class="row" style="margin-top:10px"><button class="btn small full" data-a="retry">我已记住，重新默写</button></div>
      <button class="link" data-a="override">我其实写对了（改判）</button></div>`;
  } else if(res){
    h += trz(it) + `<div class="fade zh" style="margin-top:8px">${st.over ? "改判为写对" : `写对了 ${res.hit} / ${res.total}`}${st.tries ? ` · 中间错过 ${st.tries} 次` : ""}${st.hu ? " · 用了提示" : ""}</div>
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
  let h = `<div class="glass card" style="padding:14px 18px"><div class="row"><span class="lab">TODAY</span><span>${D.exam ? "考前一轮 · " : ""}${D.revOnly ? "" : `新学 <b>${c.n}</b> · `}复习 <b>${c.r}</b> · 约 ${c.min} 分钟</span><span class="sp"></span><button class="link" data-a="cal">连续 ${streak} 天 ›</button></div>
    <div class="bar" style="margin-top:8px"><i style="width:${c.total ? c.done/c.total*100 : 100}%"></i></div>
    <div class="muted" style="margin-top:4px">${c.done} / ${c.total}</div>${modeSeg(D)}</div>`;
  if(S.st.cal) return h + calHtml();
  if(!e) return h + doneHtml(D, c);
  const it = S.byId[e.id];
  if(S.st.id !== it.id) S.st = {id:it.id};
  return h + (e.k === "new" ? learnHtml(it) : reviewHtml(it));
};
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

function learnHtml(it){
  const st = S.st, ls = st.ls || 0, uses = usage(it);
  const names = (it.mode === "recall" ? ["看懂","回想"] : ["看懂","挖空","默写"]).concat(uses.length ? ["范文里看"] : []);
  const last = names.length - 1;
  let h = `<div class="step">${names.map((x,i) => `<span class="${i===ls?"on":i<ls?"done":""}">${i+1} ${x}</span>`).join("")}</div>`;
  if(ls === 0) return h + `<div class="muted" style="margin:0 4px 8px">新学 · ${esc(it.group)}</div>` + infoHtml(it) + `<button class="btn full" data-a="ls" data-v="1">看懂了 →</button>`;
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
function reviewHtml(it){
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
    ${D.revOnly && pendingNew(D) ? `<button class="btn full sec" data-a="revOnly" data-v="0">还是学 ${pendingNew(D)} 条新的</button>` : `<button class="btn full sec" data-a="more">再学 ${P().settings.newPerDay} 条新的</button>`}
    <div style="margin-top:14px">${calHtml()}</div>`;
}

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
A.ls = d => { readTyped(); const id = S.st.id; S.st = {id, ls:+d.v}; render(); window.scrollTo(0,0); };
A.show = () => { S.st.shown = true; render(); };
A.hint = d => { readTyped(); const v = +d.v; S.st.hl = S.st.hl === v ? 0 : v; if(S.st.hl) S.st.hu = true; render(); };
A.check = () => { readTyped(); App.hideKb(); const it = S.byId[S.st.id]; S.st.res = Core.compare(it.answer, S.st.typed, it.kind === "短引文"); if(!S.st.res.pass) S.st.tries = (S.st.tries||0) + 1; render(); };
A.retry = () => { S.st.typed = ""; S.st.res = null; render(); document.getElementById("ans")?.focus(); };
A.override = () => { S.st.over = true; render(); };
A.clozeCheck = () => { readHoles(); App.hideKb(); S.st.czRes = true; render(); };
A.giveup = () => A.grade({v:"忘了"});
A.learnDone = () => {
  const id = S.st.id; if(!P().items[id]) P().items[id] = Core.learned({day:day()});   /* 另一台设备已经学过的不覆盖 */ markDone(id); save(); S.st = {}; render(); window.scrollTo(0,0);
};
A.grade = d => {
  const id = S.st.id, prev = P().items[id] ? {...P().items[id]} : null, hint = !!(S.st.hu || S.st.over);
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
  const fresh = Core.newOrder(S.items, P(), have).slice(0, S0.newPerDay);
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
App.ensureDay = ensureDay;
/* 同步拉来了别的设备的进度以后：今天还没开始就重排；已经开始了，就去掉别处已经学过的“新学” */
App.reconcileDay = () => {
  const d = day(), D = P().days[d]; if(!D) return;
  if(!Object.values(D.done||{}).some(x => x.d)){ delete P().days[d]; if(D.revOnly){ const N = ensureDay(); N.revOnly = true; N.u = Date.now(); } return; }
  const q = D.q.filter(e => e.k !== "new" || !P().items[e.id] || Core.isDone(D, e.id));
  if(q.length !== D.q.length){ D.q = q; D.u = Date.now(); }
};
})();

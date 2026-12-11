/* 核心逻辑：不碰界面，方便测试。
   这里不能写任何剧本原文：网站程序放在公开仓库，内容全部从私有仓库取。 */
(function(){
"use strict";
const DAY_START_HOUR = 4;               // 一天从凌晨 4 点算（照错题集）
const PASS = 0.85;                      // 默写写到 85% 算对（照 PLA 急救默写），可以自己改判
const MAX_MAKEUP_PER_MONTH = 2;         // 每月最多补打卡 2 次（照 PLA Memory Lab）
const EXAM_WINDOW = 3;                  // 考前 3 天，没掌握的全部排进来（照错题集）

/* ---------- 日期 ---------- */
const pad = n => String(n).padStart(2,"0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
function today(now){ const d = new Date(now ?? Date.now()); if(d.getHours() < DAY_START_HOUR) d.setDate(d.getDate()-1); return ymd(d); }
function addDays(day, n){ const [y,m,d] = day.split("-").map(Number); const t = new Date(y, m-1, d+n, 12); return ymd(t); }
function daysBetween(a, b){ const p = s => { const [y,m,d] = s.split("-").map(Number); return Date.UTC(y,m-1,d); }; return Math.round((p(b)-p(a))/864e5); }

/* ---------- 文字：拆成“要写的词”和“固定显示的部分” ---------- */
// [方括号] 是舞台说明或模板空位：显示出来，不判分。*斜体*、引号只是格式。
function segments(text){
  const out = []; const re = /\[[^\]]*\]/g; let last = 0, m;
  const push = s => { s.split(/(\s+)/).forEach(w => { if(!w) return; if(/^\s+$/.test(w)) out.push({sp:w}); else out.push(isWordish(w) ? {w} : {fix:w}); }); };
  while((m = re.exec(text))){ if(m.index > last) push(text.slice(last, m.index)); out.push({fix:m[0], br:true}); last = re.lastIndex; }
  if(last < text.length) push(text.slice(last));
  return out;
}
const isWordish = w => /[A-Za-z0-9]/.test(w);
function norm(w){
  return String(w).replace(/[‘’ʼ`´]/g,"'").replace(/[“”]/g,'"').toLowerCase()
    .replace(/[^a-z0-9']/g,"").replace(/^'+|'+$/g,"");
}
const SPLIT = /[\s\/—–-]+/;   // 答案和输入用同一种拆法：空格、斜杠、破折号、连字符都算分开
const answerWords = text => segments(text).filter(s => s.w).flatMap(s => s.w.split(SPLIT)).filter(isWordish);
const typedWords = typed => String(typed||"").replace(/\[[^\]]*\]/g," ").split(SPLIT).map(norm).filter(Boolean);

/* 逐词比对（最长公共子序列），返回每个答案词对不对 + 得分 */
function compare(answer, typed, strict){
  const A = answerWords(answer).map(w => ({raw:w, n:norm(w)})).filter(x => x.n);
  const B = typedWords(typed);
  const n = A.length, m = B.length, L = Array.from({length:n+1}, () => new Array(m+1).fill(0));
  for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--) L[i][j] = A[i].n===B[j] ? L[i+1][j+1]+1 : Math.max(L[i+1][j], L[i][j+1]);
  const ok = new Array(n).fill(false); let i=0, j=0;
  while(i<n && j<m){ if(A[i].n===B[j]){ ok[i]=true; i++; j++; } else if(L[i+1][j] >= L[i][j+1]) i++; else j++; }
  const hit = ok.filter(Boolean).length;
  const score = n ? hit/n : 1;
  return { words:A.map((a,k)=>({w:a.raw, ok:ok[k]})), hit, total:n, extra:m-hit, score, pass: strict ? (hit === n && n > 0) : (score >= PASS && hit > 0) };
}

/* 写出意思就算对（12-11）：观点句、主题句、句式这类自己的句子，写对 85%，或者挖空挑的关键词全写到且写对 60% 以上 */
function compareKw(answer, typed, id){
  const r = compare(answer, typed, false), {segs, pick} = holes(answer, id);
  const kws = [...pick].map(k => norm(segs[k].w)).filter(Boolean), have = typedWords(typed);
  // 词形变一点也算写到（young / younger、reveal / reveals）：一个是另一个的开头、且至少 4 个字母
  const near = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));
  r.kw = {hit: kws.filter(k => have.some(w => near(k, w))).length, total: kws.length};
  // 关键词写到八成以上、整句写对六成以上，就算意思对（12-11，她同意“写出意思 + 关键词就算对”）
  if(!r.pass && r.kw.total && r.kw.hit >= Math.ceil(r.kw.total * 0.8) && r.score >= 0.6){ r.pass = true; r.byKw = true; }
  return r;
}
/* 挖空：只挖要写的词，挑长一点的，大约四成，固定不变（同一条每次挖同样的地方） */
function holes(text, id){
  const segs = segments(text); const idx = [];
  // 只挖实词（不挖 the / that / Seymour 这类），挖出来的空不挨着，约三分之一，同一条每次挖同样的地方
  const words = []; segs.forEach((s,k) => { if(s.w) words.push(k); });
  const STOP = new Set("the a an and or but of to in on at by for with as is are was were be been it its this that these those his her he she they them their i me my you your we our not no so than then from into who what which when how seymour act one alf dot hughie jan wacka".split(" "));
  const ok = k => { const n = norm(segs[k].w); return n.length >= 3 && !STOP.has(n); };
  const hash = s => { let h = 2166136261; for(const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  let cand = words.filter(ok); if(!cand.length) cand = words.slice();
  const want = Math.max(1, Math.round(words.length / 3));
  const pick = new Set(); const pos = k => words.indexOf(k);
  for(const k of cand.slice().sort((a,b) => hash(id+":"+a) - hash(id+":"+b))){
    if(pick.size >= want) break;
    if([...pick].some(j => Math.abs(pos(j) - pos(k)) <= 1)) continue;
    pick.add(k);
  }
  return {segs, pick: new Set([...pick].sort((a,b) => a - b))};   // 按原文先后排，对答案时空的顺序和句子一致（12-11 修）
}
// 提示 1 / 2 两个按钮：点哪个显示哪个，再点同一个收起；用过任何一个都记“用了提示”（12-11 改，原来只能往上加不能切换）
function hintBtns(hl, action){
  return [1,2].map(v => `<button class="btn small sec hintb ${hl===v?"on":""}" data-a="${action}" data-v="${v}" title="${v===1?"每个词只给首字母":"给出前一半的词"}">提示 ${v}</button>`).join("");
}
function hint(text, level){
  const ws = answerWords(text);
  if(level === 1) return ws.map(w => w.replace(/[A-Za-z]/g,(c,i)=> i===w.search(/[A-Za-z]/) ? c : "·")).join(" ");
  return ws.slice(0, Math.ceil(ws.length/2)).join(" ") + " …";
}

/* ---------- 从内容里列出要背的条目 ---------- */
// 每条：id（内容哈希，进度靠它）、kind、mode（write 写出来比对 / recall 心里想自己打分）、star（第一轮练不练）、order（新学顺序）
function buildItems(C){
  const EV = Object.fromEntries(C.evidence.map(e => [e.id, e]));
  const evCue = ids => (ids||[]).map(id => EV[id]).filter(Boolean).map(e => `${e.no} ${e.zh}`).join("；");
  const items = [];
  const add = o => items.push(o);
  C.themes.forEach(t => {
    t.views.forEach(v => add({id:v.id, kind:"观点句", group:`主题 · ${t.name}`, title:t.short, cue:`${t.name}（${t.en}）这一主题的总观点${v.teacher?"（老师原话）":""}`, answer:v.text, mode:"write", star:t.stars>=3, pri:10, ref:{type:"theme", name:t.short}}));
    t.sentences.forEach(s => add({id:s.id, kind:"主题句", group:`主题 · ${t.name}`, title:`${t.short} · ${s.role}`, role:s.role, cue:`${t.name} · ${s.role}。证据：${evCue(s.evidence)}`, answer:s.text, mode:"write", star:t.stars>=3, pri:10, evidence:s.evidence, ref:{type:"theme", name:t.short}}));
  });
  C.evidence.forEach(e => {
    const base = {id:e.id, kind: e.dialogue ? "短引文" : "动作", group:"证据", title:`${e.no} · ${e.page}`, no:e.no, star:e.stars>=2, pri: e.stars>=3 ? 20 : 40, ev:e.id, ref:{type:"ev", id:e.id}};
    if(e.dialogue) add({...base, cue:`${e.context}`, who:e.speakers.join("、"), zh:e.zh, answer:e.snip, mode:"write"});
    else add({...base, cue:`${e.context}`, zh:e.zh, answer:e.restate, show:e.snip, mode:"recall"});
  });
  C.tech.forEach(t => t.sentences.forEach(s => add({id:s.id, kind:"手法句", group:`手法 · ${t.name}`, title:`${t.name}（${t.en}）`, cue:`手法：${t.name}。证据：${evCue(s.evidence)}`, answer:s.text, mode:"write", star:false, pri:80, evidence:s.evidence, ref:{type:"tech", name:t.name}})));
  C.characters.forEach(c => c.sentences.forEach((s,i) => add({id:s.id, kind:"人物句", group:`人物 · ${c.name}`, title:`${c.name} ${"①②③④⑤"[i]||""}`, cue:`人物：${c.name}。证据：${evCue(s.evidence)}`, answer:s.text, mode:"write", star:false, pri:80, evidence:s.evidence, ref:{type:"char", name:c.name}})));
  const G = C.general;
  // 没有英文句子的“说明”（比如“按第 1 节你这道题的题型模板写”）不背（12-11）；已有的进度不删
  const realText = t => (String(t).match(/[A-Za-z]{2,}/g) || []).length >= 3;
  G.intro.filter(x => realText(x.text)).forEach(x => add({id:x.id, kind:"开头", group:"A · 开头", title:`开头 · ${x.part}`, cue:`开头的${x.part}${x.note?`（${x.note}）`:""}`, answer:x.text, mode:"write", star:x.stars>=1, pri:30, ref:{type:"A", sec:"intro"}}));
  G.context.forEach(x => add({id:x.id, kind:"背景句", group:"A · 背景句", title:`背景句 ${x.no}`, cue:`${x.no} · 适合：${x.fits}${x.teacher?"（老师原话）":""}`, answer:x.text, mode:"write", star:x.stars>=1, pri:30, ref:{type:"A", sec:"context"}}));
  G.steps.forEach(s => s.patterns.forEach(p => add({id:p.id, kind:"句式", group:"A · 段落句式", title:`${s.step}`, cue:`${s.step}：${s.role}`, answer:p.text, mode:"write", star:p.stars>=1, pri:50, ref:{type:"A", sec:"steps"}})));
  G.conclusion.filter(x => realText(x.text)).forEach(x => add({id:x.id, kind:"结尾", group:"A · 结尾", title:`结尾 · ${x.part}`, cue:`结尾的${x.part}${x.note?`（适合：${x.note}）`:""}`, answer:x.text, mode:"write", star:x.stars>=1, pri:50, ref:{type:"A", sec:"conclusion"}}));
  G.phrases.forEach(g => g.items.forEach(p => add({id:p.id, kind:"词块", group:`A · ${g.group}`, title:g.group, cue:`${p.zh}`, answer:p.en, mode:"write", star:p.stars>=1, pri:60, ref:{type:"A", sec:"phrases"}})));
  // 同一条内容可能出现两次（同一句挂在两处），只留第一次
  // 中文翻译（12-11）：内容里带 tr 的对象，按 id 挂到条目上
  const TR = {}; const walk = o => { if(Array.isArray(o)) o.forEach(walk); else if(o && typeof o === "object"){ if(o.id && o.tr) TR[o.id] = o.tr; Object.values(o).forEach(walk); } };
  walk([C.themes, C.tech, C.characters, C.general, C.evidence]);
  items.forEach(it => { if(TR[it.id]) it.tr = TR[it.id]; });
  const seen = new Set(); const out = [];
  items.forEach((it,k) => { if(seen.has(it.id)) return; seen.add(it.id); it.seq = k; out.push(it); });
  out.cards = buildCards(C, out);
  return out;
}
/* ---------- 卡（12-11，v0.6.0）：新学一次学一张卡，按“部分”学 ---------- */
// 主题卡：观点句一部分，每句主题句连同它的证据一部分；写法卡：A 的每一节；手法、人物同主题卡；剩下没挂在句子上的证据单独一张
function buildCards(C, items){
  const has = new Set(items.map(i => i.id)), keep = ids => ids.filter(id => has.has(id));
  const G = C.general, cards = [];
  const sentParts = (ss, lab) => ss.map((s, i) => ({lab: lab(s, i), role: s.role, head: s.id, ids: keep([s.id, ...(s.evidence||[])])}));
  const themes = C.themes.map((t, i) => ({t, i})).sort((a, b) => b.t.stars - a.t.stars || a.i - b.i).map(({t}) => ({key:"T:" + t.short, kind:"主题卡", name:t.name, en:t.en, stars:t.stars, ref:t.short,
    parts:[{lab:"观点句", ids:keep(t.views.map(v => v.id))}, ...sentParts(t.sentences, s => s.role)]}));
  const W = [
    {key:"W:开头结尾", kind:"写法卡", name:"开头和结尾", parts:[{lab:"开头", ids:keep(G.intro.map(x => x.id))}, {lab:"结尾", ids:keep(G.conclusion.map(x => x.id))}]},
    {key:"W:句式", kind:"写法卡", name:"主体段句式", parts:G.steps.map(s => ({lab:s.step, ids:keep(s.patterns.map(p => p.id))}))},
    {key:"W:背景句", kind:"写法卡", name:"背景句", parts:[{lab:"背景句", ids:keep(G.context.map(x => x.id))}]},
    {key:"W:词块", kind:"写法卡", name:"词块", parts:G.phrases.map(g => ({lab:g.group, ids:keep(g.items.map(p => p.id))}))},
  ];
  themes.forEach((c, i) => { cards.push(c); if(W[i]) cards.push(W[i]); });
  C.tech.forEach(t => cards.push({key:"K:" + t.name, kind:"手法卡", name:t.name, en:t.en, parts:sentParts(t.sentences, (s, i) => "①②③④⑤"[i])}));
  C.characters.forEach(c => cards.push({key:"R:" + c.name, kind:"人物卡", name:c.name, parts:sentParts(c.sentences, (s, i) => "①②③④⑤"[i])}));
  const inCard = new Set(cards.flatMap(c => c.parts.flatMap(p => p.ids)));
  const rest = C.evidence.filter(e => has.has(e.id) && !inCard.has(e.id));
  if(rest.length) cards.push({key:"E:其他", kind:"证据", name:"其他证据", parts:rest.map(e => ({lab:e.no, ids:[e.id]}))});
  const byId = Object.fromEntries(items.map(i => [i.id, i]));
  cards.forEach(c => { c.parts = c.parts.filter(p => p.ids.length); c.parts.forEach(p => p.ids.forEach(id => { if(byId[id] && !byId[id].card) byId[id].card = c.key; })); });
  return cards.filter(c => c.parts.length);
}

/* ---------- 进度 ---------- */
function emptyProgress(){ return {v:1, items:{}, checkins:{}, days:{}, notes:{}, pos:{}, dict:{}, settings:{newPerDay:6, maxReview:20, exam:"", scope:"star", u:0}}; }

// 自评以后怎么排（照错题集，12-09 风格稿给她看过）：
// 忘了 → 明天，回第 1 轮（挖空），连续计数清零；模糊 → 3 天后，同一轮；
// 记得 → 第 1 轮升到第 2 轮（整句默写），7 天后；连续两次“记得”= 已掌握；用了提示的那次不算进连续。
function schedule(prev, grade, ctx){
  const day = ctx.day, p = {...(prev || {r:1, st:0})}; const now = ctx.now ?? Date.now();
  p.n = (p.n||0) + 1; p.last = grade; p.lastDay = day; p.u = now;
  if(grade === "忘了"){ p.r = 1; p.st = 0; p.m = false; p.due = addDays(day, 1); }
  else if(grade === "模糊"){ p.due = addDays(day, 3); }
  else { // 记得
    if(!ctx.hint) p.st = (p.st||0) + 1;
    // 连续两次记得 = 掌握；掌握的不是不再出现，而是隔 21 天、再隔 45 天巩固一次（离考试还远，只背两次会忘）
    if(p.st >= 2){ p.m = true; p.r = 2; p.due = addDays(day, p.st >= 3 ? 45 : 21); }
    else { p.r = 2; p.due = addDays(day, 7); }
  }
  return p;
}
function learned(ctx){ return {r:1, st:0, m:false, due:addDays(ctx.day, 1), n:0, learnedDay:ctx.day, u:ctx.now ?? Date.now()}; }

function inExamWindow(settings, day){ if(!settings.exam) return false; const d = daysBetween(day, settings.exam); return d >= 0 && d <= EXAM_WINDOW; }

/* 今天的队列：到期的复习（先“忘了”的，再按到期日）+ 新学几条。排好就存起来，中途退出接着做。 */
/* 新学（12-11 改）：一次学一张卡，按卡里的“部分”整块排（主题卡 = 观点句、每句主题句连同它的证据）。
   先排她选的那张（settings.card），再按默认顺序。返回一块一块的数组。 */
function newBlocks(items, P, exclude){
  const S = P.settings, byId = Object.fromEntries(items.map(i => [i.id, i])), used = new Set();
  const fresh = it => it && !P.items[it.id] && (S.scope === "all" || it.star) && !(exclude && exclude.has(it.id)) && !used.has(it.id);
  const cards = (items.cards || []).slice(), k = cards.findIndex(c => c.key === S.card);
  if(k > 0) cards.unshift(cards.splice(k, 1)[0]);
  const blocks = [];
  cards.forEach(c => c.parts.forEach(p => { const b = p.ids.map(id => byId[id]).filter(fresh); b.forEach(it => used.add(it.id)); if(b.length) blocks.push(b); }));
  return blocks;
}
// 按块取：至少一块；再加下一块会超过 n + 2 条就停
function takeBlocks(blocks, n){
  const out = [];
  for(const b of blocks){ if(out.length && out.length + b.length > n + 2) break; out.push(...b); if(out.length >= n) break; }
  return out;
}
function newOrder(items, P, exclude){ return newBlocks(items, P, exclude).flat(); }
function pickNew(items, P, n, exclude){ return takeBlocks(newBlocks(items, P, exclude), n); }
function buildQueue(items, P, day){
  const S = P.settings, exam = inExamWindow(S, day);
  const inScope = it => S.scope === "all" || it.star;
  const rev = items.filter(it => { const p = P.items[it.id]; return p && p.due && p.due <= day; })
    .filter(it => exam || inScope(it) || P.items[it.id])
    .sort((a,b) => { const pa = P.items[a.id], pb = P.items[b.id]; return (pb.last==="忘了") - (pa.last==="忘了") || pa.due.localeCompare(pb.due) || a.seq - b.seq; });
  const examExtra = exam ? items.filter(it => { const p = P.items[it.id]; return p && !p.m && !(p.due && p.due <= day); }) : [];
  // 先复习、再新学（12-11 N0）；挑出来的复习按卡排在一起（卡的顺序 → 先“忘了” → 到期早的）
  const cardIx = Object.fromEntries((items.cards || []).map((c, i) => [c.key, i]));
  const chosen = exam ? [...rev, ...examExtra] : rev.slice(0, S.maxReview);
  const urg = new Map(chosen.map((it, i) => [it.id, i]));
  const revIds = chosen.slice().sort((a, b) => (cardIx[a.card] ?? 999) - (cardIx[b.card] ?? 999) || urg.get(a.id) - urg.get(b.id)).map(it => ({id:it.id, k:"rev"}));
  const fresh = pickNew(items, P, S.newPerDay);
  return {q:[...revIds, ...fresh.map(it => ({id:it.id, k:"new"}))], done:{}, exam, u:Date.now()};
}
const isDone = (D, id) => !!(D && D.done && D.done[id] && D.done[id].d);

/* ---------- 合并两台设备的进度（不整份覆盖） ---------- */
// 每条记录比修改时间 u，新的赢；打卡、今天做完的条目取并集。
function merge(a, b){
  a = a || emptyProgress(); b = b || emptyProgress();
  const out = emptyProgress();
  const lww = (x, y) => !x ? y : !y ? x : ((y.u||0) > (x.u||0) ? y : x);
  for(const key of ["items","notes","pos","dict"]){
    const ks = new Set([...Object.keys(a[key]||{}), ...Object.keys(b[key]||{})]);
    ks.forEach(k => out[key][k] = lww((a[key]||{})[k], (b[key]||{})[k]));
  }
  const cs = new Set([...Object.keys(a.checkins||{}), ...Object.keys(b.checkins||{})]);
  cs.forEach(k => { const x = (a.checkins||{})[k], y = (b.checkins||{})[k]; out.checkins[k] = x && y ? {...lww(x,y), mk: !!(x.mk && y.mk)} : (x||y); });
  const ds = new Set([...Object.keys(a.days||{}), ...Object.keys(b.days||{})]);
  ds.forEach(k => { const x = (a.days||{})[k], y = (b.days||{})[k]; if(!x || !y){ out.days[k] = x||y; return; }
    const w = lww(x, y), done = {}; const xd = x.done||{}, yd = y.done||{};
    new Set([...Object.keys(xd), ...Object.keys(yd)]).forEach(id => done[id] = lww(xd[id], yd[id]));
    out.days[k] = {...w, done}; });
  out.settings = lww(a.settings, b.settings) || out.settings;
  // 别的字段（以后加的）原样保留
  for(const src of [b, a]) for(const k of Object.keys(src)) if(!(k in out)) out[k] = src[k];
  return out;
}
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);

/* ---------- 打卡 ---------- */
function makeupLeft(P, day){ const mon = day.slice(0,7); return MAX_MAKEUP_PER_MONTH - Object.entries(P.checkins).filter(([d,c]) => c.mk && d.slice(0,7) === mon).length; }
function streak(P, day){ let n = 0, d = day; if(!P.checkins[d]) d = addDays(d, -1); while(P.checkins[d]){ n++; d = addDays(d, -1); } return n; }

window.Core = {DAY_START_HOUR, PASS, MAX_MAKEUP_PER_MONTH, EXAM_WINDOW, today, addDays, daysBetween, segments, norm, answerWords, compare, holes, hint, hintBtns,
  compareKw, buildItems, emptyProgress, schedule, learned, inExamWindow, buildQueue, newOrder, newBlocks, pickNew, isDone, merge, same, makeupLeft, streak};
})();

/* 华夏星河 · 共享问答与检索模块（浏览器 classic script 与 Node 服务端复用）
   依赖 data.js 提供的 ENTITIES / RELATIONS / DYNASTIES
   v2：意图优先分支、结构化谓词 kind、tags 过滤、多轮上下文、诚实暂无 */
"use strict";

const BY_ID = {};
ENTITIES.forEach(e => BY_ID[e.id] = e);
const ADJ = {};
ENTITIES.forEach(e => ADJ[e.id] = []);
RELATIONS.forEach(rel => {
  ADJ[rel.s].push({ other: rel.t, r: rel.r, dir: "out", rel });
  ADJ[rel.t].push({ other: rel.s, r: rel.r, dir: "in", rel });
});

function fmtYear(y) {
  if (y < 0) return "公元前" + (-y) + "年";
  if (y === 0) return "公元元年";
  return "公元" + y + "年";
}
function fmtShort(y) { return y == null ? "待考" : (y < 0 ? "前" + (-y) : String(y)); }
function lifeSpan(p) {
  const b = p.birth == null ? "生年待考" : fmtYear(p.birth);
  const d = p.death == null ? "卒年待考" : fmtYear(p.death);
  return b + " — " + d;
}
function relKind(rel) { return rel.kind || "related"; }
function evRange(e) { return [e.startYear != null ? e.startYear : e.year, e.endYear != null ? e.endYear : e.year]; }
function evYears(e) {
  if (e.yearLabel) return e.yearLabel;
  const [s, t] = evRange(e);
  return s === t ? fmtYear(e.year) : fmtYear(s) + " — " + fmtYear(t);
}

/* 命中记录（供 answer 判断独立性） */
let lastHits = [];
function matchEntities(q) {
  const found = [];
  ENTITIES.forEach(e => {
    const names = [e.name, ...(e.alias || [])];
    let hit = null;
    names.forEach(n => { if (q.includes(n) && (!hit || n.length > hit.length)) hit = n; });
    if (hit) found.push({ e, hit });
  });
  found.sort((a, b) => b.hit.length - a.hit.length);
  const kept = [];
  found.forEach(f => {
    // 仅当同类型且被更长命中包含时去重（跨类型保留：赤壁/赤壁之战、郑和/郑和下西洋）
    const swallowed = kept.some(k => k.e.type === f.e.type && k.e.id !== f.e.id && k.hit.includes(f.hit));
    if (!swallowed && !kept.some(k => k.e.id === f.e.id)) kept.push(f);
  });
  lastHits = kept;
  return kept.map(f => f.e);
}
function hitsIndependent() {
  if (lastHits.length < 2) return false;
  const [a, b] = lastHits;
  return !(a.hit.includes(b.hit) || b.hit.includes(a.hit));
}

function findPath(a, b) {
  if (a === b) return [];
  const prev = { [a]: null };
  const queue = [a];
  while (queue.length) {
    const cur = queue.shift();
    for (const adj of ADJ[cur]) {
      if (adj.other in prev) continue;
      prev[adj.other] = { from: cur, rel: adj.rel };
      if (adj.other === b) {
        const path = [];
        let node = b;
        while (prev[node]) { path.unshift(prev[node].rel); node = prev[node].from; }
        return path;
      }
      if (Object.keys(prev).length > 400) return null;
      queue.push(adj.other);
    }
  }
  return null;
}

function tripleLine(rel) {
  return `${BY_ID[rel.s].name} —${rel.r}→ ${BY_ID[rel.t].name}`;
}

const DYNASTY_KEYWORDS = [
  ["春秋", "春秋"], ["战国", "战国"], ["秦朝", "秦"], ["秦代", "秦"], ["汉朝", "汉"], ["汉代", "汉"], ["西汉", "汉"], ["东汉", "汉"],
  ["三国", "三国"], ["两晋", "两晋"], ["晋朝", "两晋"], ["南北朝", "南北朝"], ["隋朝", "隋"], ["隋代", "隋"],
  ["唐朝", "唐"], ["唐代", "唐"], ["大唐", "唐"], ["盛唐", "唐"], ["宋朝", "宋"], ["宋代", "宋"], ["北宋", "宋"], ["南宋", "宋"],
  ["元朝", "元"], ["元代", "元"], ["明朝", "明"], ["明代", "明"], ["清朝", "清"], ["清代", "清"]
];
const BARE_DYNASTIES = [["秦", "秦"], ["汉", "汉"], ["唐", "唐"], ["宋", "宋"], ["明", "明"], ["清", "清"], ["元", "元"], ["隋", "隋"]];
function detectDynasty(q, allowBare) {
  for (const [kw, name] of DYNASTY_KEYWORDS) if (q.includes(kw)) return DYNASTIES.find(d => d.name === name);
  if (allowBare) {
    for (const [kw, name] of BARE_DYNASTIES) {
      if (new RegExp("(^|[^\\u4e00-\\u9fa5])" + kw + "(朝|代|时|代时)?([^\\u4e00-\\u9fa5]|$)").test(q) || q === kw || q === kw + "朝" || q === kw + "代") {
        return DYNASTIES.find(d => d.name === name);
      }
    }
  }
  return null;
}

function bigramBest(q) {
  const bigrams = s => { const r = []; for (let i = 0; i < s.length - 1; i++) r.push(s.slice(i, i + 2)); return r; };
  const qb = bigrams(q.replace(/[？?。，,！!\s]/g, ""));
  let best = null, bestScore = 0;
  ENTITIES.forEach(e => {
    const corpus = e.name + (e.alias || []).join("") + e.desc;
    let score = 0;
    qb.forEach(b => { if (corpus.includes(b)) score++; });
    if (score > bestScore) { bestScore = score; best = e; }
  });
  return bestScore >= 3 ? best : null;
}

/* ── 多轮上下文 ── */
let lastCtx = { entities: [], dynasty: null };
function setCtx(entities, dynasty) {
  if (entities && entities.length) lastCtx.entities = entities;
  if (dynasty !== undefined) lastCtx.dynasty = dynasty;
}
function resolveFollowUp(q) {
  if (lastCtx.entities.length && /他|她|此人|这个人/.test(q)) {
    const prevQ = lastCtx.q || "";
    const persons = lastCtx.entities.filter(e => e.type === "person");
    const pool = persons.length ? persons : lastCtx.entities;
    let p = pool[0], bestIdx = Infinity;
    pool.forEach(e => { const i = prevQ.indexOf(e.name); if (i >= 0 && i < bestIdx) { bestIdx = i; p = e; } });
    return q.replace(/此人|这个人|他|她/g, p.name);
  }
  return q;
}

const TAG_WORDS = ["诗人", "词人", "皇帝", "思想家", "史学家", "科学家", "将领", "航海家", "发明家", "文学家", "书法家", "军事家", "政治家", "教育家", "医药学家", "小说家", "旅行家", "外交家", "高僧"];
function personsOfDynasty(d) {
  return ENTITIES.filter(e => e.type === "person" && (e.birth == null ? -9999 : e.birth) <= d.end && (e.death == null ? 9999 : e.death) >= d.start);
}
function eventsOfDynasty(d) {
  return ENTITIES.filter(e => {
    if (e.type !== "event") return false;
    const [s, t] = evRange(e);
    return s <= d.end && t >= d.start;
  }).sort((a, b) => a.year - b.year);
}
function relsOfKind(id, kinds, dir) {
  return ADJ[id].filter(a => kinds.includes(relKind(a.rel)) && (!dir || a.dir === dir));
}
function noData(text, next) {
  return { text: text + "\n\n" + next, triples: [] };
}

function answer(rawQ) {
  const q0 = String(rawQ || "").trim();
  let q = resolveFollowUp(q0);
  lastCtx.q = q;

  // 0) “还有呢/继续” → 上一实体的更多关联
  if (/^(还有呢|还有吗|继续|再说一些|更多|然后呢)[？?。！!]*$/.test(q0) && lastCtx.entities.length) {
    const e = lastCtx.entities[0];
    const rels = ADJ[e.id].slice(7, 15);
    if (rels.length) {
      return { text: `「${e.name}」的更多图谱关联：\n\n` + rels.map(a => "· " + tripleLine(a.rel)).join("\n"), triples: rels.map(a => a.rel), entityLinks: [e.id] };
    }
    return noData(`「${e.name}」的关联已全部展示。`, `可以换个实体问问，或问“${e.name}”相关的事件。`);
  }

  const ents = matchEntities(q);
  const persons = ents.filter(e => e.type === "person");
  const bareDynastyQ = /^(秦|汉|唐|宋|明|清|元|隋|春秋|战国|三国|两晋|南北朝)(朝|代)?[？?。！!]*$/.test(q);
  const dynasty = detectDynasty(q, ents.length === 0 || bareDynastyQ);

  // 1) 年份查询（g）
  const ym = q.match(/(?:公元前|前)\s*(\d{1,4})\s*年|(?:公元)?\s*(\d{1,4})\s*年/);
  if (ym && /发生|什么|大事|事件|有哪些/.test(q)) {
    const year = ym[1] ? -parseInt(ym[1], 10) : parseInt(ym[2], 10);
    const evs = ENTITIES.filter(e => {
      if (e.type !== "event") return false;
      const [s, t] = evRange(e);
      return e.year === year || (s <= year && year <= t);
    });
    if (evs.length) {
      const text = `${fmtYear(year)}，图谱收录的事件：\n\n` + evs.map(e => `· ${e.name}（${evYears(e)}）—— ${e.desc}`).join("\n");
      setCtx(evs, null);
      return { text, triples: evs.flatMap(e => ADJ[e.id].slice(0, 2).map(a => a.rel)), entityLinks: evs.map(e => e.id) };
    }
    return noData(`${fmtYear(year)}暂无收录事件。`, "可以问“秦统一六国”“公元前221年发生了什么”，或拖动时空漫游时间轴查看该年前后。");
  }

  // 2) 朝代列表（h）
  if (/哪些朝代|朝代.*列表|朝代.*有哪些|有哪些.*朝代|中国.*朝代/.test(q)) {
    const text = "图谱收录的王朝与政权（含并存政权）：\n\n" + DYNASTY_CATALOG.map(d => `· ${d.name}（${d.kind}）　${fmtYear(d.start)} — ${fmtYear(d.end)}　都城：${d.capital}`).join("\n");
    setCtx([], null);
    return { text, triples: [] };
  }

  // 3) 朝代人物按 tags 过滤（f）
  const tagWord = TAG_WORDS.find(t => q.includes(t));
  if (tagWord && /的|有哪些|哪些|诗人|词人/.test(q) && (dynasty || /有哪些|哪些/.test(q))) {
    const pool = dynasty ? personsOfDynasty(dynasty) : ENTITIES.filter(e => e.type === "person");
    const ps = pool.filter(p => (p.tags || []).includes(tagWord));
    const scope = dynasty ? dynasty.name + "（" + fmtYear(dynasty.start) + "—" + fmtYear(dynasty.end) + "）" : "图谱";
    if (ps.length) {
      const text = `${scope}的${tagWord}：\n\n` + ps.map(p => `· ${p.name}（${lifeSpan(p)}）`).join("\n") + "\n\n点击名字可在图谱中查看关联。";
      setCtx(ps, dynasty);
      return { text, triples: [], entityLinks: ps.map(p => p.id) };
    }
    return noData(`${scope}暂无收录${tagWord}。`, "可以换个身份词（如诗人、皇帝、史学家），或换个朝代。");
  }

  // 4) 朝代大事 / 朝代人物（无 tags）
  if (dynasty && ents.length === 0 && /大事|事件|发生/.test(q)) {
    const evs = eventsOfDynasty(dynasty);
    const text = `${dynasty.name}（${fmtYear(dynasty.start)}—${fmtYear(dynasty.end)}）时期，图谱收录了 ${evs.length} 件大事：\n\n` +
      evs.slice(0, 10).map(e => `· ${fmtShort(e.year)}　${e.name} —— ${e.desc.slice(0, 40)}…`).join("\n");
    setCtx(evs, dynasty);
    return { text, triples: [], entityLinks: evs.slice(0, 10).map(e => e.id) };
  }
  if (dynasty && ents.length === 0 && /有谁|哪些人|名人|人物/.test(q)) {
    const ps = personsOfDynasty(dynasty);
    const text = `${dynasty.name}时期图谱收录的人物：\n\n` + ps.slice(0, 14).map(p => `· ${p.name}（${lifeSpan(p)}）`).join("\n");
    setCtx(ps, dynasty);
    return { text, triples: [], entityLinks: ps.slice(0, 14).map(p => p.id) };
  }

  // 5) 首都（i）
  if (/首都|都城|定都/.test(q)) {
    if (dynasty && ents.length === 0) {
      setCtx([], dynasty);
      return { text: `${dynasty.name}的都城：${dynasty.capital}。\n\n${dynasty.summary}`, triples: [] };
    }
    if (ents.length) {
      const e = ents[0];
      const caps = relsOfKind(e.id, ["capital"]);
      if (caps.length) {
        const text = `「${e.name}」的都城关联：\n\n` + caps.map(a => `· ${tripleLine(a.rel)}`).join("\n");
        setCtx(ents, dynasty);
        return { text, triples: caps.map(a => a.rel) };
      }
      return noData(`当前图谱暂无「${e.name}」的都城记录。`, `可以问“${e.name}”的介绍，或问对应朝代的都城（如“唐朝的首都”）。`);
    }
  }

  // 6) 朝代摘要（e）：仅输入朝代名或明确问朝代
  if (dynasty && ents.length === 0 && (bareDynastyQ || q.length <= 14 || /简介|介绍|起止|时期|历史|什么样/.test(q))) {
    const evs = eventsOfDynasty(dynasty).slice(0, 4);
    const ps = personsOfDynasty(dynasty).slice(0, 4);
    const text = `${dynasty.name}（${fmtYear(dynasty.start)} — ${fmtYear(dynasty.end)}）\n都城：${dynasty.capital}\n\n${dynasty.summary}\n\n代表事件：` +
      (evs.length ? evs.map(e => e.name + "（" + fmtShort(e.year) + "）").join("、") : "暂无收录") +
      "\n代表人物：" + (ps.length ? ps.map(p => p.name).join("、") : "暂无收录");
    setCtx(evs.concat(ps), dynasty);
    return { text, triples: evs.flatMap(e => ADJ[e.id].slice(0, 1).map(a => a.rel)), entityLinks: evs.map(e => e.id).concat(ps.map(p => p.id)) };
  }

  // 7) 人物比较（a）：先于出生地/死亡判断，避免“谁先出生”误入出生地分支
  if (persons.length >= 2 && /更早|更晚|谁早|谁晚|先后|同时代|谁先出生|相差|差多少|谁活得久|寿命|年纪/.test(q)) {
    const [a, b] = persons;
    if (a.birth == null || b.birth == null || a.death == null || b.death == null) {
      setCtx(ents, dynasty);
      return { text: `${a.name}（${lifeSpan(a)}）与${b.name}（${lifeSpan(b)}）：有生卒年待考者，无法给出精确年差。\n\n可分别问“介绍一下${a.name}”“介绍一下${b.name}”。`, triples: ADJ[a.id].slice(0, 2).map(x => x.rel).concat(ADJ[b.id].slice(0, 2).map(x => x.rel)) };
    }
    const diff = Math.abs(a.birth - b.birth);
    const earlier = a.birth < b.birth ? a : b;
    const later = earlier === a ? b : a;
    const overlap = Math.min(a.death, b.death) - Math.max(a.birth, b.birth);
    let text;
    if (/谁活得久|寿命/.test(q)) {
      const la = a.death - a.birth, lb = b.death - b.birth;
      const longer = la >= lb ? a : b;
      text = `${a.name}享年约 ${la} 岁，${b.name}享年约 ${lb} 岁：${longer.name}更长寿。`;
    } else {
      text = `${a.name}（${lifeSpan(a)}）与${b.name}（${lifeSpan(b)}）相比：\n\n${earlier.name}出生更早（更晚的是${later.name}），两人相差约 ${diff} 年。`;
      text += overlap > 0 ? `\n两人生命有约 ${overlap} 年的交集，算得上同时代。` : `\n两人生命没有交集，相隔约 ${-overlap} 年，不属于同时代。`;
    }
    setCtx(ents, dynasty);
    return { text, triples: ADJ[a.id].slice(0, 2).map(x => x.rel).concat(ADJ[b.id].slice(0, 2).map(x => x.rel)) };
  }

  // 8) 出生地（b）：只认 birthplace / 出生于 / 故里
  if (/出生|生于|故里|籍贯|哪里人/.test(q) && persons.length) {
    const p = persons[0];
    const bp = ADJ[p.id].filter(a => relKind(a.rel) === "birthplace" || /出生于|故里/.test(a.r));
    if (bp.length) {
      const text = `${p.name}的出生地：` + bp.map(a => BY_ID[a.other].name).join("、") + `。\n\n` + bp.map(a => `· ${tripleLine(a.rel)}`).join("\n");
      setCtx(ents, dynasty);
      return { text, triples: bp.map(a => a.rel) };
    }
    return noData(`当前图谱暂无${p.name}的出生地记录。`, `可以问“${p.name}”的生平介绍，或其主要活动地点。`);
  }

  // 9) 死亡/年龄
  if (/死于|去世|卒年|活了|寿命|多大年纪|几岁/.test(q) && persons.length) {
    const p = persons[0];
    setCtx(ents, dynasty);
    if (p.birth == null || p.death == null) {
      return { text: `${p.name}：${lifeSpan(p)}。生卒年有待考者，无法计算享年。\n\n${p.desc}`, triples: ADJ[p.id].slice(0, 3).map(a => a.rel), entityLinks: [p.id] };
    }
    const age = p.death - p.birth;
    return { text: `${p.name}：${lifeSpan(p)}，享年约 ${age} 岁。\n\n${p.desc}`, triples: ADJ[p.id].slice(0, 3).map(a => a.rel), entityLinks: [p.id] };
  }

  // 10) 事件/典籍作者（c）
  if (/作者|谁写|谁著|写的|著者|谁编/.test(q)) {
    const ev = ents.find(e => e.type === "event" || e.type === "work");
    if (ev) {
      const au = ADJ[ev.id].filter(a => BY_ID[a.other].type === "person" && (relKind(a.rel) === "author" || /著成|创作|编写|主编|作序/.test(a.r)));
      if (au.length) {
        const text = `「${ev.name}」的创作者：` + au.map(a => BY_ID[a.other].name).join("、") + `。\n\n` + au.map(a => `· ${tripleLine(a.rel)}`).join("\n");
        setCtx(au.map(a => BY_ID[a.other]), dynasty);
        return { text, triples: au.map(a => a.rel) };
      }
      return noData(`当前图谱暂无「${ev.name}」的作者记录。`, `可以问“${ev.name}”的介绍或相关人物。`);
    }
  }

  // 11) 事件参与者（d）
  if (/参与|主角|谁发动|谁领导|统帅|谁主导|谁发明|谁改进/.test(q)) {
    const ev = ents.find(e => e.type === "event");
    if (ev) {
      const ps = ADJ[ev.id].filter(a => BY_ID[a.other].type === "person" && relKind(a.rel) === "participant");
      if (ps.length) {
        const text = `「${ev.name}」（${evYears(ev)}）的参与者：\n\n` + ps.map(a => `· ${BY_ID[a.other].name}（${a.r}）`).join("\n") + `\n\n事件背景：${ev.desc}`;
        setCtx(ps.map(a => BY_ID[a.other]), dynasty);
        return { text, triples: ps.map(a => a.rel) };
      }
      return noData(`当前图谱暂无「${ev.name}」的参与者记录。`, `可以问“${ev.name}”的介绍。`);
    }
  }

  // 12) 事件结果（d）
  if (/结果|结局|导致|影响/.test(q)) {
    const ev = ents.find(e => e.type === "event");
    if (ev) {
      const rs = ADJ[ev.id].filter(a => a.dir === "out" && ["result", "outcome"].includes(relKind(a.rel)));
      if (rs.length) {
        const text = `「${ev.name}」的结果与影响：\n\n` + rs.map(a => `· ${tripleLine(a.rel)}`).join("\n");
        setCtx(ents, dynasty);
        return { text, triples: rs.map(a => a.rel) };
      }
      return noData(`当前图谱暂无「${ev.name}」的结果记录。`, `可以问“${ev.name}”的介绍或相关事件。`);
    }
  }

  // 13) 最远到达（诚实暂无）
  if (/最远/.test(q)) {
    const ev = ents.find(e => e.type === "event") || ents[0];
    if (ev) {
      const arrive = ADJ[ev.id].filter(a => BY_ID[a.other].type === "place" && /抵达|到达|最远/.test(a.r));
      if (arrive.length) {
        const text = `「${ev.name}」到达地：` + arrive.map(a => BY_ID[a.other].name).join("、") + "。\n\n" + arrive.map(a => `· ${tripleLine(a.rel)}`).join("\n");
        setCtx(ents, dynasty);
        return { text, triples: arrive.map(a => a.rel) };
      }
      return noData(`当前图谱未收录「${ev.name}」的最远到达地（出发地/集结地不等于最远到达地）。`, `可以问“${ev.name}”的经过、次数或相关人物。`);
    }
  }

  // 14) 地点问法：事件+地点同时命中时，用事件的地点关系作答
  if (/哪里|在哪|何处/.test(q) && ents.length) {
    const ev = ents.find(e => e.type === "event");
    const target = ev || ents[0];
    const places = ADJ[target.id].filter(a => BY_ID[a.other].type === "place");
    if (places.length) {
      const text = `与「${target.name}」相关的地点：\n\n` + places.map(a => `· ${tripleLine(a.rel)}`).join("\n") +
        `\n\n` + places.map(a => BY_ID[a.other].name + "：" + BY_ID[a.other].desc).join("\n");
      setCtx(ents, dynasty);
      return { text, triples: places.map(a => a.rel) };
    }
    return noData(`当前图谱暂无「${target.name}」的地点记录。`, `可以问“${target.name}”的介绍。`);
  }

  // 15) 两个独立实体的关系
  if (ents.length >= 2 && hitsIndependent() && (/关系|联系|关联|瓜葛|怎么认识/.test(q) || /呢[？?]?$/.test(q) || q.length <= 24)) {
    const [a, b] = ents;
    const direct = RELATIONS.filter(r => (r.s === a.id && r.t === b.id) || (r.s === b.id && r.t === a.id));
    if (direct.length) {
      const text = `图谱中「${a.name}」与「${b.name}」有直接关联：\n\n` + direct.map(r => "· " + tripleLine(r)).join("\n") +
        `\n\n${a.name}：${a.desc}\n${b.name}：${b.desc}`;
      setCtx(ents, dynasty);
      return { text, triples: direct };
    }
    const path = findPath(a.id, b.id);
    if (path && path.length) {
      const text = `图谱中没有直接边，但沿关系链可以找到 ${path.length} 步关联：\n\n` +
        path.map((r, i) => `${i + 1}. ${tripleLine(r)}`).join("\n") +
        `\n\n可见二者通过中间的人物、事件或地点间接相连。`;
      setCtx(ents, dynasty);
      return { text, triples: path };
    }
    return noData(`在当前图谱范围内，没有找到「${a.name}」与「${b.name}」之间的关联路径。`, "可以换个问法，或分别了解它们。");
  }

  // 15b) 类型过滤：“有哪些科技事件”等
  const catWord = ["科技", "军事", "文化", "外交", "工程", "政治"].find(c => q.includes(c));
  if (catWord && /事件|大事/.test(q) && !ents.length) {
    const evs = ENTITIES.filter(e => e.type === "event" && e.category === catWord).sort((a, b) => a.year - b.year);
    const scope = dynasty ? dynasty.name : "图谱";
    const list = dynasty ? evs.filter(e => { const [s, t] = evRange(e); return s <= dynasty.end && t >= dynasty.start; }) : evs;
    if (list.length) {
      setCtx(list, dynasty);
      return { text: `${scope}的${catWord}类事件（${list.length} 件）：\n\n` + list.slice(0, 20).map(e => `· ${fmtShort(e.year)}　${e.name}`).join("\n"), triples: [], entityLinks: list.slice(0, 20).map(e => e.id) };
    }
  }

  // 15c) 年份区间：“安史之乱前后发生了什么”
  if (/前后|时期|年间/.test(q) && ents.length && ents[0].type === "event") {
    const ev = ents[0];
    const [s0, t0] = evRange(ev);
    const lo = s0 - 30, hi = t0 + 30;
    const near = ENTITIES.filter(e => e.type === "event" && e.id !== ev.id && e.year >= lo && e.year <= hi).sort((a, b) => a.year - b.year);
    if (near.length) {
      setCtx(near, dynasty);
      return { text: `「${ev.name}」（${evYears(ev)}）前后约 30 年内的其他事件：\n\n` + near.map(e => `· ${fmtShort(e.year)}　${e.name} —— ${e.desc.slice(0, 36)}…`).join("\n"), triples: [], entityLinks: near.map(e => e.id) };
    }
    return noData(`「${ev.name}」前后 30 年内暂无其他收录事件。`, `可以问“${ev.name}”的介绍或结果影响。`);
  }

  // 16) 单实体介绍
  if (ents.length >= 1) {
    const e = ents[0];
    const rels = ADJ[e.id].slice(0, 7);
    const head = e.type === "person" ? `${e.name}（${lifeSpan(e)}）`
      : e.type === "event" ? `${e.name}（${evYears(e)}）`
      : e.type === "work" ? `${e.name}（${e.dynasty || "年代待考"}${e.year != null ? "，约" + fmtYear(e.year) : ""}）`
      : `${e.name}`;
    const tagLine = e.tags && e.tags.length ? "身份：" + e.tags.join("、") + "\n" : "";
    const noteLine = e.note ? "\n（" + e.note + "）" : "";
    const srcLine = e.source ? "\n出典：" + e.source : "";
    const text = `${head}\n${tagLine}\n${e.desc}${noteLine}${srcLine}\n\n图谱关联：\n` + rels.map(a => "· " + tripleLine(a.rel)).join("\n") +
      (ADJ[e.id].length > 7 ? `\n…共 ${ADJ[e.id].length} 条关联，问“还有呢”查看更多。` : "");
    setCtx(ents, dynasty);
    return { text, triples: rels.map(a => a.rel), entityLinks: [e.id] };
  }

  // 17) 关键词兜底
  const best = bigramBest(q);
  if (best) {
    const rels = ADJ[best.id].slice(0, 5);
    const text = `根据你的问题，图谱中最相关的是「${best.name}」：\n\n${best.desc}\n\n相关三元组：\n` +
      rels.map(a => "· " + tripleLine(a.rel)).join("\n") + `\n\n如果想深入，可以问“介绍一下${best.name}”。`;
    setCtx([best], dynasty);
    return { text, triples: rels.map(a => a.rel), entityLinks: [best.id] };
  }
  // 18) 无命中：明确未收录 + 2 个相近问题
  const bigrams = s => { const r = []; for (let i = 0; i < s.length - 1; i++) r.push(s.slice(i, i + 2)); return r; };
  const qb = bigrams(q.replace(/[？?。，,！!\s]/g, ""));
  const scored = ENTITIES.map(e => {
    const corpus = e.name + (e.alias || []).join("") + e.desc;
    let score = 0;
    qb.forEach(b => { if (corpus.includes(b)) score++; });
    return { e, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || DEG_FALLBACK(b.e) - DEG_FALLBACK(a.e));
  const near = scored.slice(0, 2).map(x => x.e);
  let suggest;
  if (near.length >= 2) suggest = `试试：介绍一下${near[0].name} / ${near[0].name}和${near[1].name}有什么关系？`;
  else if (near.length === 1) suggest = `试试：介绍一下${near[0].name} / ${near[0].name}是哪个朝代的人物？`;
  else suggest = "试试：唐朝有哪些诗人 / 公元前221年发生了什么？";
  return {
    text: `这件史料还没收录（当前图谱 ${ENTITIES.length} 个实体、${RELATIONS.length} 条关系，西周至清）。\n\n${suggest}\n\n我擅长：人物/事件介绍、年代比较、关系推理、朝代摘要与大事、年份查询。`,
    triples: []
  };
}
function DEG_FALLBACK(e) { return ADJ[e.id] ? ADJ[e.id].length : 0; }

/* RAG 检索：为 LLM 组装图谱上下文，同时返回可展示的来源三元组 */
function retrieveContext(q) {
  const seed = matchEntities(q).slice(0, 4);
  const dynasty = detectDynasty(q, seed.length === 0);
  if (!seed.length) {
    const best = bigramBest(q);
    if (best) seed.push(best);
  }
  const tripleMap = new Map();
  const entSet = new Set(seed.map(e => e.id));
  const addTriple = rel => tripleMap.set(rel.s + "|" + rel.t + "|" + rel.r, rel);
  seed.forEach(e => ADJ[e.id].forEach(a => { addTriple(a.rel); entSet.add(a.other); }));
  if (dynasty) {
    eventsOfDynasty(dynasty).forEach(ev => {
      entSet.add(ev.id);
      ADJ[ev.id].slice(0, 3).forEach(a => { addTriple(a.rel); entSet.add(a.other); });
    });
  }
  const triples = [...tripleMap.values()].slice(0, 28);
  const entities = [...entSet].slice(0, 14).map(id => BY_ID[id]);
  const entText = entities.map(e => {
    const head = e.type === "person" ? `${e.name}（人物，${lifeSpan(e)}${e.tags ? "，身份：" + e.tags.join("/") : ""}）`
      : e.type === "event" ? `${e.name}（事件，${evYears(e)}${e.category ? "，类别：" + e.category : ""}）`
      : e.type === "work" ? `${e.name}（典籍，${e.dynasty || "年代待考"}）`
      : `${e.name}（地点）`;
    return head + "：" + e.desc + (e.note ? "（" + e.note + "）" : "");
  }).join("\n");
  const dynText = dynasty ? `\n朝代背景：${dynasty.name} ${fmtYear(dynasty.start)}—${fmtYear(dynasty.end)}，都城：${dynasty.capital}。${dynasty.summary}\n` : "";
  const contextText = entText + dynText + "\n关系三元组：\n" + triples.map(tripleLine).join("\n");
  return { triples, entities: entities.map(e => e.id), contextText };
}
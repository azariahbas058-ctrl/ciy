/* 华夏星河 V50 · 历史编年、实体档案与史料关系追踪
   所有展示均来自 data.js / qa.js 现有数据；不补造事件、疆域、坐标或出典。 */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtYear=y=>y<0?"前"+Math.abs(y)+"年":y===0?"公元元年":"公元"+y+"年";
const typeNames={person:"人物",event:"事件",place:"地点",work:"典籍"};
const catalog=(typeof DYNASTY_CATALOG!=="undefined"?DYNASTY_CATALOG:[]).slice().sort((a,b)=>a.start-b.start||a.end-b.end);
const entities=(typeof ENTITIES!=="undefined"?ENTITIES:[]).slice();
const events=entities.filter(e=>e.type==="event"&&e.year!=null&&Number.isFinite(Number(e.year))).sort((a,b)=>Number(a.year)-Number(b.year));
let mapCount=typeof TERRITORIES!=="undefined"?TERRITORIES.length:null;
const relationCount=typeof RELATIONS!=="undefined"?RELATIONS.length:0;
const minYear=catalog.length?Math.min(...catalog.map(d=>d.start)):-2070;
const maxYear=catalog.length?Math.max(...catalog.map(d=>d.end)):2026;
const tags=[...new Set(entities.flatMap(e=>e.tags||[]))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
const byId=typeof BY_ID!=="undefined"?BY_ID:Object.fromEntries(entities.map(e=>[e.id,e]));
const adjacency=typeof ADJ!=="undefined"?ADJ:{};
let activeEntityId=null,trail=[];

function eraGroup(y){if(y< -221)return"ancient";if(y<=1911)return"imperial";return"modern";}
function yearRange(d){return fmtYear(d.start)+"—"+fmtYear(d.end);}
function overlap(a,b){const start=Math.max(Number(a.start),Number(b.start)),end=Math.min(Number(a.end),Number(b.end));return end>=start?{start,end,years:end-start+1}:null;}
function entityYear(e){
 if(e.type==="event")return e.year==null?null:Number(e.year);
 if(e.type==="person")return e.birth!=null&&e.death!=null?(Number(e.birth)+Number(e.death))/2:(e.birth??e.death??null);
 if(e.type==="work"){if(e.year!=null)return Number(e.year);const dn=(e.dynasty||"").split("—")[0];const d=DYNASTIES.find(x=>x.name===dn);return d?(d.start+d.end)/2:null;}
 return null;
}
function entityDate(e){
 if(e.type==="person")return (e.birth!=null?fmtYear(e.birth):"生年待考")+" — "+(e.death!=null?fmtYear(e.death):"卒年待考");
 if(e.type==="event"&&e.year!=null){const s=e.startYear??e.year,t=e.endYear??e.year;return s===t?fmtYear(e.year):fmtYear(s)+"—"+fmtYear(t);}
 if(e.type==="work")return e.year!=null?fmtYear(e.year):(e.dynasty||"年代待考");
 return "年代未标注";
}
function goToEntity(e){
 const tab=document.querySelector('.tab[data-view="roam"]');if(tab)tab.click();
 const y=entityYear(e);
 if(y!=null&&typeof setWindow==="function"){
  const s=Math.max(-2070,Math.floor(y)-8),t=Math.min(2026,Math.max(s+20,Math.ceil(y)+8));
  setWindow(s,t,true);
 }
 if(typeof select==="function")select(e.id,{moveTime:false,push:true});
 if(typeof openDetail==="function")openDetail(e.id);
}

function initChronology(){
 if(!catalog.length||!$("ch-event-list"))return;
 $("ch-metric-polities").textContent=catalog.length.toLocaleString("zh-CN");
 $("ch-metric-events").textContent=events.length.toLocaleString("zh-CN");
 $("ch-metric-maps").textContent=mapCount==null?"按需加载":mapCount.toLocaleString("zh-CN");
 $("ch-metric-years").textContent=(maxYear-minYear+1).toLocaleString("zh-CN");
 [...new Set(events.map(e=>e.category).filter(Boolean))].sort().forEach(c=>{const op=document.createElement("option");op.value=c;op.textContent=c;$("ch-event-category").appendChild(op);});
 const opts=catalog.map((d,i)=>'<option value="'+i+'">'+esc(d.name)+' · '+esc(d.kind)+' · '+esc(yearRange(d))+'</option>').join("");
 $("ch-compare-a").innerHTML=opts;$("ch-compare-b").innerHTML=opts;
 const ai=catalog.findIndex(d=>d.name==="唐"),bi=catalog.findIndex(d=>d.name==="辽");
 $("ch-compare-a").value=String(ai>=0?ai:0);$("ch-compare-b").value=String(bi>=0?bi:Math.min(1,catalog.length-1));
 function renderCompare(){
  const a=catalog[Number($("ch-compare-a").value)],b=catalog[Number($("ch-compare-b").value)];if(!a||!b)return;
  const shared=overlap(a,b),lo=Math.min(a.start,b.start),hi=Math.max(a.end,b.end),span=Math.max(1,hi-lo);
  const left=(a.start-lo)/span*100,width=Math.max(1,a.end-a.start)/span*100,bLeft=(b.start-lo)/span*100,bWidth=Math.max(1,b.end-b.start)/span*100;
  let verdict;
  if(a.name===b.name)verdict="请选择两个不同条目，或将同一条目作为时间跨度参照。";
  else if(shared)verdict='<strong>'+esc(a.name)+' 与 '+esc(b.name)+' 的目录时间有重叠</strong>：'+esc(yearRange(shared))+'，约 '+shared.years.toLocaleString("zh-CN")+' 年。';
  else if(a.end<b.start)verdict='<strong>'+esc(a.name)+' 早于 '+esc(b.name)+'</strong>：两条目录时间线相隔约 '+(b.start-a.end-1).toLocaleString("zh-CN")+' 年。';
  else verdict='<strong>'+esc(b.name)+' 早于 '+esc(a.name)+'</strong>：两条目录时间线相隔约 '+(a.start-b.end-1).toLocaleString("zh-CN")+' 年。';
  $("ch-compare-result").innerHTML='<div>'+verdict+'</div>'+
   '<div class="chronicle-compare-bar"><span style="left:'+left.toFixed(2)+'%;width:'+width.toFixed(2)+'%"></span></div>'+
   '<div style="font-size:9px;color:#c5a66e">'+esc(a.name)+'：'+esc(yearRange(a))+' · '+esc(a.capital)+'</div>'+
   '<div class="chronicle-compare-bar"><span style="left:'+bLeft.toFixed(2)+'%;width:'+bWidth.toFixed(2)+'%;background:linear-gradient(90deg,#477c72,#8dc0a5)"></span></div>'+
   '<div style="font-size:9px;color:#9cc1ad">'+esc(b.name)+'：'+esc(yearRange(b))+' · '+esc(b.capital)+'</div>'+
   '<p style="font-size:9px;color:#8e806c;margin-top:8px">目录说明：'+esc(a.summary)+' '+esc(b.summary)+'</p>';
 }
 function renderConcurrent(){
  const y=Number($("ch-year").value);$("ch-year-label").textContent=fmtYear(y);
  const active=catalog.filter(d=>y>=d.start&&y<=d.end);
  $("ch-concurrent-list").innerHTML=active.length?active.map(d=>'<article class="chronicle-polity"><b>'+esc(d.name)+'</b><span>'+esc(d.kind)+' · '+esc(d.capital)+'</span><span>'+esc(fmtYear(d.start))+'—'+esc(fmtYear(d.end))+'</span></article>').join(""):'<div class="chronicle-empty">目录中没有覆盖这一年的条目。</div>';
 }
 function renderEvents(){
  const q=$("ch-event-search").value.trim().toLowerCase(),cat=$("ch-event-category").value,era=$("ch-event-era").value;
  const rows=events.filter(e=>{
   const y=Number(e.year);if(cat&&e.category!==cat)return false;if(era&&eraGroup(y)!==era)return false;
   return !q||[e.name,e.desc,e.category,e.source,(e.tags||[]).join(" ")].join(" ").toLowerCase().includes(q);
  });
  $("ch-event-count").textContent=rows.length+" / "+events.length+" 件";
  $("ch-event-list").innerHTML=rows.length?rows.slice(0,100).map(e=>'<article class="chronicle-event"><div class="chronicle-event-year">'+esc(fmtYear(Number(e.year)))+'</div><div class="chronicle-event-main"><b>'+esc(e.name)+'</b><p>'+esc(e.desc)+'</p><small>'+esc(e.category||"类别未标注")+(e.source?" · 出典："+esc(e.source):"")+'</small></div><button type="button" data-event-id="'+esc(e.id)+'">查看 / 定位</button></article>').join(""):'<div class="chronicle-empty">没有匹配的已收录事件。可清空筛选条件。</div>';
  if(rows.length>100)$("ch-event-count").textContent+=" · 当前显示前100件";
 }
 ["ch-compare-a","ch-compare-b"].forEach(id=>$(id).addEventListener("change",renderCompare));
 ["ch-event-search","ch-event-category","ch-event-era"].forEach(id=>$(id).addEventListener(id==="ch-event-search"?"input":"change",renderEvents));
 $("ch-year").addEventListener("input",renderConcurrent);
 $("ch-event-list").addEventListener("click",e=>{const btn=e.target.closest("[data-event-id]");if(!btn)return;const item=events.find(x=>x.id===btn.dataset.eventId);if(item)goToEntity(item);});
  renderCompare();renderConcurrent();renderEvents();
 /* v45→v50 同源修补：疆域层数此前恒为 0——TERRITORIES 由 app.js 在进入漫游视图时才动态注入，
    编年视图先到时读不到。主动触发同一加载并在就绪后回填指标（不重复注入，失败静默保持 0）。 */
  if(!mapCount&&typeof loadTerritories==="function"){
    loadTerritories();
    let tries=0;
    const iv=setInterval(()=>{tries++;
      if(typeof TERRITORIES!=="undefined"&&TERRITORIES.length){
        clearInterval(iv);
        const el=$("ch-metric-maps");
        if(el)el.textContent=TERRITORIES.length.toLocaleString("zh-CN");
      }else if(tries>25)clearInterval(iv);
    },300);
  }
}

function initArchive(){
 if(!$("ch-archive-results"))return;
 const cited=entities.filter(e=>!!e.source).length;
 $("ch-archive-total").textContent=entities.length.toLocaleString("zh-CN");
 $("ch-archive-cited").textContent=cited.toLocaleString("zh-CN")+"/"+entities.length.toLocaleString("zh-CN");
 $("ch-archive-links").textContent=relationCount.toLocaleString("zh-CN");
 $("ch-archive-tags").textContent=tags.length.toLocaleString("zh-CN");
 tags.forEach(tag=>{const op=document.createElement("option");op.value=tag;op.textContent=tag;$("ch-archive-tag").appendChild(op);});
 function filteredEntities(){
  const q=$("ch-archive-search").value.trim().toLowerCase(),type=$("ch-archive-type").value,tag=$("ch-archive-tag").value,source=$("ch-archive-source").value,sort=$("ch-archive-sort").value;
  const rows=entities.filter(e=>{
   if(type&&e.type!==type)return false;
   if(tag&&!(e.tags||[]).includes(tag))return false;
   if(source==="cited"&&!e.source)return false;
   if(source==="uncited"&&e.source)return false;
   const hay=[e.name,...(e.alias||[]),e.desc,e.source,e.note,(e.tags||[]).join(" ")].filter(Boolean).join(" ").toLowerCase();
   return !q||hay.includes(q);
  });
  const year=e=>entityYear(e)??-Infinity,degree=e=>(adjacency[e.id]||[]).length;
  if(sort==="time-asc")rows.sort((a,b)=>year(a)-year(b));
  else if(sort==="links")rows.sort((a,b)=>degree(b)-degree(a));
  else if(sort==="name")rows.sort((a,b)=>a.name.localeCompare(b.name,"zh-CN"));
  else rows.sort((a,b)=>year(b)-year(a));
  return rows;
 }
 function renderResults(){
  const rows=filteredEntities();$("ch-archive-count").textContent=rows.length+" / "+entities.length+" 条";
  const shown=rows.slice(0,80);
  $("ch-archive-results").innerHTML=shown.length?shown.map(e=>{
   const deg=(adjacency[e.id]||[]).length,sourceText=e.source?"已附出典":"未单独附出典";
   return '<article class="chronicle-entity-card'+(e.id===activeEntityId?' is-active':'')+'" data-archive-id="'+esc(e.id)+'" tabindex="0" role="button" aria-label="查看'+esc(e.name)+'档案">'+
    '<div class="chronicle-entity-card-main"><div class="chronicle-entity-card-title"><b>'+esc(e.name)+'</b><span class="chronicle-type-pill">'+esc(typeNames[e.type]||e.type)+'</span></div>'+
    '<div class="chronicle-entity-card-meta">'+esc(entityDate(e))+' · '+deg+' 条关联 · '+sourceText+'</div>'+
    ((e.tags||[]).length?'<div class="chronicle-entity-card-tags">'+e.tags.slice(0,4).map(t=>'<span>'+esc(t)+'</span>').join("")+'</div>':"")+
    '</div><span class="chronicle-entity-card-action">打开档案 →</span></article>';
  }).join(""):'<div class="chronicle-empty">没有匹配的实体。请调整关键词或筛选条件。</div>';
  if(rows.length>80)$("ch-archive-results").innerHTML+='<div class="chronicle-archive-more">当前显示前 80 条；继续缩小筛选范围可查看更多匹配结果。</div>';
 }
 function renderInspector(){
  const e=byId[activeEntityId];if(!e){$("ch-archive-inspector").innerHTML='<div class="chronicle-empty">从左侧选择一条档案，查看出典、存疑说明与关联实体。</div>';return;}
  const links=(adjacency[e.id]||[]).map(a=>({a,o:byId[a.other]})).filter(x=>x.o);
  const coords=e.lat!=null&&e.lng!=null?"坐标记录："+Number(e.lat).toFixed(2)+"°N，"+Number(e.lng).toFixed(2)+"°E":"未提供坐标记录";
  const tagsHtml=(e.tags||[]).length?'<div class="chronicle-inspector-tags">'+e.tags.map(t=>'<span>'+esc(t)+'</span>').join("")+'</div>':"";
  const trailHtml=trail.length?'<div class="chronicle-breadcrumb">'+trail.map((id,i)=>'<button type="button" data-trail-index="'+i+'">'+esc(byId[id]?.name||id)+'</button>').join('<span>›</span>')+'</div>':"";
  const sourceHtml=e.source?'<section class="chronicle-source-box"><b>史料出典 · SOURCE</b><p>'+esc(e.source)+'</p></section>':'<section class="chronicle-source-box"><b>史料出典 · SOURCE</b><p>当前数据记录未单独填写出典。此状态仅反映字段缺失，不对条目真实性作判断。</p></section>';
  const noteHtml=e.note?'<section class="chronicle-note-box"><b>存疑 / 编者说明 · NOTE</b><p>'+esc(e.note)+'</p></section>':"";
  const descHtml=e.desc?'<section class="chronicle-description-box"><b>档案摘要</b><p>'+esc(e.desc)+'</p></section>':"";
  $("ch-archive-inspector").innerHTML=trailHtml+
   '<div class="chronicle-inspector-top"><span class="chronicle-type-pill">'+esc(typeNames[e.type]||e.type)+'</span><div class="chronicle-inspector-title">'+esc(e.name)+'</div><div class="chronicle-inspector-sub">'+esc(entityDate(e))+' · '+esc(coords)+' · '+links.length+' 条直接关联</div>'+tagsHtml+'</div>'+
   sourceHtml+noteHtml+descHtml+
   '<div class="chronicle-inspector-actions"><button type="button" data-archive-open="'+esc(e.id)+'">打开原始实体详情</button><button type="button" data-archive-map="'+esc(e.id)+'">在时空漫游中定位</button></div>'+
   '<div class="chronicle-network-head"><b>关系网络 · '+links.length+' 条直接关系</b><span>选择关联实体继续探索</span></div>'+
   (links.length?'<div class="chronicle-network-list">'+links.map(({a,o})=>'<div class="chronicle-network-row"><span class="chronicle-network-dir">'+(a.dir==="out"?"→":"←")+'</span><div><b>'+esc(o.name)+'</b><br><small>'+esc(a.r)+' · '+esc(typeNames[o.type]||o.type)+'</small></div><button type="button" data-network-id="'+esc(o.id)+'">继续 →</button></div>').join("")+'</div>':'<div class="chronicle-empty">当前实体尚无直接关系记录。</div>');
 }
 function setActive(id,append=true){
  if(!byId[id])return;
  if(append&&activeEntityId&&activeEntityId!==id)trail.push(activeEntityId);
  if(!append)trail=[];
  if(trail.length>8)trail=trail.slice(-8);
  activeEntityId=id;renderResults();renderInspector();
 }
 function handleArchiveClick(e){
  const back=e.target.closest("[data-trail-index]");
  if(back){const i=Number(back.dataset.trailIndex),id=trail[i];trail=trail.slice(0,i);setActive(id,false);return;}
  const related=e.target.closest("[data-network-id]");
  if(related){setActive(related.dataset.networkId,true);return;}
  const original=e.target.closest("[data-archive-open]");
  if(original){if(typeof openDetail==="function")openDetail(original.dataset.archiveOpen);return;}
  const map=e.target.closest("[data-archive-map]");
  if(map){const item=byId[map.dataset.archiveMap];if(item)goToEntity(item);return;}
  const card=e.target.closest("[data-archive-id]");
  if(card)setActive(card.dataset.archiveId,true);
 }
 ["ch-archive-search","ch-archive-type","ch-archive-tag","ch-archive-source","ch-archive-sort"].forEach(id=>$(id).addEventListener(id==="ch-archive-search"?"input":"change",renderResults));
 $("ch-archive-results").addEventListener("click",handleArchiveClick);
 $("ch-archive-results").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-archive-id]")){e.preventDefault();setActive(e.target.dataset.archiveId,true);}});
 $("ch-archive-inspector").addEventListener("click",handleArchiveClick);
 const first=entities.find(e=>e.id==="p5")||entities.find(e=>e.type==="person")||entities[0];
 if(first)setActive(first.id,false);else renderInspector();
 renderResults();
}
function init(){initChronology();initArchive();document.addEventListener("territories:ready",e=>{mapCount=Number(e.detail?.count)||0;const metric=$("ch-metric-maps");if(metric)metric.textContent=mapCount.toLocaleString("zh-CN");});}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

/* 华夏星河 V47 · 历史编年与政权对照工作台
   仅呈现 data.js 已有目录/实体；不补造疆域、坐标或事件。
   时间重叠只代表目录纪年有交集，不自动推断统属、战争或实际控制。 */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmtYear=y=>y<0?"前"+Math.abs(y)+"年":"公元"+y+"年";
const catalog=(typeof DYNASTY_CATALOG!=="undefined"?DYNASTY_CATALOG:[]).slice().sort((a,b)=>a.start-b.start||a.end-b.end);
const events=(typeof ENTITIES!=="undefined"?ENTITIES:[]).filter(e=>e.type==="event"&&e.year!=null&&Number.isFinite(Number(e.year))).sort((a,b)=>Number(a.year)-Number(b.year));
const mapCount=typeof TERRITORIES!=="undefined"?TERRITORIES.length:0;
const minYear=catalog.length?Math.min(...catalog.map(d=>d.start)):-2070;
const maxYear=catalog.length?Math.max(...catalog.map(d=>d.end)):2026;
function eraGroup(y){if(y< -221)return"ancient";if(y<=1911)return"imperial";return"modern";}
function yearRange(d){return fmtYear(d.start)+"—"+fmtYear(d.end);}
function overlap(a,b){const start=Math.max(Number(a.start),Number(b.start)),end=Math.min(Number(a.end),Number(b.end));return end>=start?{start,end,years:end-start+1}:null;}
function goToYear(y,id){
 const tab=document.querySelector('.tab[data-view="roam"]');if(tab)tab.click();
 const start=Math.max(-2070,Math.floor(y)-8),end=Math.min(2026,Math.max(start+20,Math.ceil(y)+8));
 if(typeof setWindow==="function")setWindow(start,end,true);
 if(id&&typeof openDetail==="function")openDetail(id);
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
  const q=$("ch-archive-search").value.trim().toLowerCase();
  const type=$("ch-archive-type").value,tag=$("ch-archive-tag").value;
  const source=$("ch-archive-source").value,sort=$("ch-archive-sort").value;
  const rows=entities.filter(e=>{
   if(type&&e.type!==type)return false;
   if(tag&&!(e.tags||[]).includes(tag))return false;
   if(source==="cited"&&!e.source)return false;
   if(source==="uncited"&&e.source)return false;
   const hay=[e.name,...(e.alias||[]),e.desc,e.source,e.note,(e.tags||[]).join(" ")].filter(Boolean).join(" ").toLowerCase();
   return !q||hay.includes(q);
  });
  const year=e=>entityYear(e)??-Infinity;
  const degree=e=>(adjacency[e.id]||[]).length;
  if(sort==="time-asc")rows.sort((a,b)=>year(a)-year(b));
  else if(sort==="links")rows.sort((a,b)=>degree(b)-degree(a));
  else if(sort==="name")rows.sort((a,b)=>a.name.localeCompare(b.name,"zh-CN"));
  else rows.sort((a,b)=>year(b)-year(a));
  return rows;
 }
 function renderResults(){
  const rows=filteredEntities();
  $("ch-archive-count").textContent=rows.length+" / "+entities.length+" 条";
  const shown=rows.slice(0,80);
  $("ch-archive-results").innerHTML=shown.length?shown.map(e=>{
   const deg=(adjacency[e.id]||[]).length;
   const sourceText=e.source?"已附出典":"未单独附出典";
   return '<article class="chronicle-entity-card'+(e.id===activeEntityId?' is-active':'')+'" data-archive-id="'+esc(e.id)+'" tabindex="0" role="button" aria-label="查看'+esc(e.name)+'档案">'+
    '<div class="chronicle-entity-card-main"><div class="chronicle-entity-card-title"><b>'+esc(e.name)+'</b><span class="chronicle-type-pill">'+esc(typeNames[e.type]||e.type)+'</span></div>'+
    '<div class="chronicle-entity-card-meta">'+esc(entityDate(e))+' · '+deg+' 条关联 · '+sourceText+'</div>'+
    ((e.tags||[]).length?'<div class="chronicle-entity-card-tags">'+e.tags.slice(0,4).map(t=>'<span>'+esc(t)+'</span>').join("")+'</div>':"")+
    '</div><span class="chronicle-entity-card-action">打开档案 →</span></article>';
  }).join(""):'<div class="chronicle-empty">没有匹配的实体。请调整关键词或筛选条件。</div>';
  if(rows.length>80)$("ch-archive-results").innerHTML+='<div class="chronicle-archive-more">当前显示前 80 条；继续缩小筛选范围可查看更多匹配结果。</div>';
 }
 function renderInspector(){
  const e=byId[activeEntityId];
  if(!e){$("ch-archive-inspector").innerHTML='<div class="chronicle-empty">从左侧选择一条档案，查看出典、存疑说明与关联实体。</div>';return;}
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
 function handleClick(e){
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
 $("ch-archive-results").addEventListener("click",handleClick);
 $("ch-archive-results").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-archive-id]")){e.preventDefault();setActive(e.target.dataset.archiveId,true);}});
 $("ch-archive-inspector").addEventListener("click",handleClick);
 const first=entities.find(e=>e.id==="p5")||entities.find(e=>e.type==="person")||entities[0];
 if(first)setActive(first.id,false);else renderInspector();
 renderResults();
}
function init(){
 initChronology();
 initArchive();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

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
function init(){
 if(!catalog.length||!$("ch-event-list"))return;
 $("ch-metric-polities").textContent=catalog.length.toLocaleString("zh-CN");
 $("ch-metric-events").textContent=events.length.toLocaleString("zh-CN");
 $("ch-metric-maps").textContent=mapCount.toLocaleString("zh-CN");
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
 $("ch-event-list").addEventListener("click",e=>{const btn=e.target.closest("[data-event-id]");if(!btn)return;const item=events.find(x=>x.id===btn.dataset.eventId);if(item)goToYear(Number(item.year),item.id);});
 renderCompare();renderConcurrent();renderEvents();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();

const KIND_LABEL={highlight:"Highlight",note:"Note",revision:"Revision note"};
const V={key:"",title:"",url:"",indexUrl:null,doc:null,docUrl:"",n:0,sizes:[],mode:"continuous",prevMode:"continuous",fit:true,scale:1,cur:1,page:1,
  gen:0,pageEls:[],io:null,tasks:new Set(),text:null,query:"",hits:[],searching:false,tab:"notes",filter:"all",composer:null,pending:null,focus:null,editing:null,side:false,isImage:false,open:new Set(),seen:new Set(),draft:null};
const $v=id=>document.getElementById(id);
if(window.pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc="lib/pdf.worker.min.js";
function setSide(on){V.side=!!on;$v("vwSide").classList.toggle("on",V.side);updateChrome()}
const docAnns=()=>S.anns.filter(a=>a.doc===V.key).sort((a,b)=>(a.page-b.page)||((a.rects?.[0]?.[1]??0)-(b.rects?.[0]?.[1]??0)));
async function openViewer(o){
  V.key=o.key;V.title=o.title||"Document";V.url=o.url;V.indexUrl=o.indexUrl||null;V.page=o.page||1;V.query=o.query||"";
  V.text=null;V.hits=[];V.composer=null;V.pending=null;V.focus=null;V.editing=null;V.open=new Set();V.seen=new Set();V.draft=null;V.tab=V.query?"search":"notes";V.fit=true;
  V.isImage=!!(o.type&&o.type.startsWith("image/"));MK.sel=null;
  const gd=o.gd||null;V.preText=o.text||null;
  V.labels=gd&&Array.isArray(gd.pageLabels)?gd.pageLabels:null;V.toc=gd&&Array.isArray(gd.toc)&&gd.toc.length?gd.toc:null;V.tocExp=new Set();
  if(V.toc&&V.tocOn===undefined)V.tocOn=innerWidth>=1280;
  $v("vwTocBtn").hidden=!V.toc;tocLast=-2;renderToc();
  if(V.mode==="grid")V.mode=V.prevMode||"continuous";
  $v("viewer").hidden=false;document.body.style.overflow="hidden";$v("vwSaved").hidden=!canWrite;cmOpen(false);asShow();
  $v("vwTitle").textContent=V.title;$v("vwQ").value=V.query;
  if(V.query)V.side=true;$v("vwSide").classList.toggle("on",V.side);renderSide();
  const box=$v("vwPages");box.className="vw-pages";box.innerHTML='<div class="vw-msg">Opening…</div>';
  if(V.isImage){V.n=1;box.innerHTML=`<img src="${esc(V.url)}" alt="" style="max-width:100%;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.35)">`;updateChrome();return}
  if(!window.pdfjsLib){box.innerHTML=`<div class="vw-msg">The viewer couldn't load. <a href="${esc(V.url)}" target="_blank" rel="noopener">Open the file in a new tab</a>.</div>`;return}
  try{
    if(V.docUrl!==V.url){
      if(V.doc){try{V.doc.destroy()}catch(_){}}
      V.doc=null;const doc=await pdfjsLib.getDocument({url:V.url}).promise;
      V.doc=doc;V.docUrl=V.url;V.n=doc.numPages;
      V.sizes=await Promise.all(Array.from({length:V.n},(_,i)=>doc.getPage(i+1).then(p=>{const vp=p.getViewport({scale:1});return[vp.width,vp.height]})));
    }
    if($v("viewer").hidden)return;
    layout();goto(V.page,false);
    if(V.query)runSearch(V.query);
  }catch(e){box.innerHTML=`<div class="vw-msg">Couldn't open this file. <a href="${esc(V.url)}" target="_blank" rel="noopener">Open it in a new tab</a>.</div>`}
}
function closeViewer(){
  if(MK.on){mkEndText();MK.on=false;MK.sel=null;mkBar()}
  finishDraft();V.editing=null;V.editOrig=null;asFlush();cmOpen(false);
  $v("viewer").hidden=true;$v("vwSel").hidden=true;document.body.style.overflow="";
  V.gen++;if(V.io)V.io.disconnect();V.tasks.forEach(t=>{try{t.cancel()}catch(_){}});V.tasks.clear();
  $v("vwPages").innerHTML="";if(typeof onViewerClosed==="function")onViewerClosed();
}
function pageLabel(i){return V.labels&&V.labels[i-1]||null}
function pageRef(i,labels){const l=(labels||V.labels||[])[i-1];return l?"Page "+l:"p. "+i}
function pageCap(i){
  if(!V.labels)return String(i);const l=V.labels[i-1];if(l)return"Page "+l;if(i===1)return"Cover";
  const docs=V.toc?V.toc.filter(e=>!e.l&&e.lv>0&&e.p<=i):[];if(docs.length)return docs[docs.length-1].t;
  return"p. "+i;
}
function tocShown(){return !!(V.toc&&V.tocOn)}
function renderToc(){
  const el=$v("vwToc");const show=tocShown();el.hidden=!show;$v("vwTocBtn").classList.toggle("on",show);
  if(!show){el.innerHTML="";return}
  const cur=tocCur();let ch=-1;let h=`<h4>Contents</h4>`;
  V.toc.forEach((e,i)=>{
    if(e.lv===0)ch=i;
    const kids=e.lv===0&&V.toc[i+1]&&V.toc[i+1].lv>0;const open=V.tocExp.has(e.lv===0?i:ch);
    if(e.lv>0&&!open)return;
    h+=`<button type="button" class="tc lv${e.lv}${i===cur?" cur":""}" data-ti="${i}" title="${esc((e.n?e.n+" ":"")+e.t)}">${e.lv===0?`<span class="chev${kids?(open?" open":""):" none"}" data-tx="${i}">&#9656;</span>`:""}${e.n?`<span class="tn">${esc(e.n)}</span>`:""}<span class="tt">${esc(e.t)}</span>${e.l?`<span class="tl">${esc(e.l)}</span>`:""}</button>`;
  });
  el.innerHTML=h;
  el.querySelector(".tc.cur")?.scrollIntoView({block:"nearest"});
}
function tocCur(){if(!V.toc)return -1;let c=-1;V.toc.forEach((e,i)=>{if(e.p<=V.page&&(c<0||e.p>=V.toc[c].p))c=i});
  if(c>=0){let ch=c;while(ch>0&&V.toc[ch].lv>0)ch--;V.tocExp.add(ch)}return c}
let tocLast=-2;function markToc(){if(!tocShown())return;const c=tocCur();if(c!==tocLast){tocLast=c;renderToc()}}
$v("vwToc").addEventListener("click",e=>{
  const x=e.target.closest("[data-tx]");if(x){e.stopPropagation();const i=+x.dataset.tx;V.tocExp.has(i)?V.tocExp.delete(i):V.tocExp.add(i);renderToc();return}
  const b=e.target.closest("[data-ti]");if(!b)return;const t=V.toc[+b.dataset.ti];if(!t)return;
  if(t.lv===0)V.tocExp.add(+b.dataset.ti);
  if(V.mode==="grid"){V.mode=V.prevMode||"continuous";layout()}
  goto(t.p,true);if(innerWidth<1180){V.tocOn=false;renderToc()}else{tocLast=-2;markToc()}
});
$v("vwTocBtn").onclick=()=>{V.tocOn=!V.tocOn;renderToc();if(V.n){const p=V.page;layout();goto(p,false)}};
function maxSize(){return[Math.max(...V.sizes.map(s=>s[0])),Math.max(...V.sizes.map(s=>s[1]))]}
function computeScale(){
  const sc=$v("vwScroll");const gut=parseFloat(getComputedStyle(sc).getPropertyValue("--gut"))||0;
  const gl=tocShown()&&V.mode!=="spread"&&innerWidth>=1180?28:gut;sc.style.setProperty("--gutL",gl+"px");sc.style.setProperty("--gutR",gut+"px");
  const aw=sc.clientWidth-gl-gut-8,ah=sc.clientHeight-52;const[w,h]=maxSize();
  if(V.mode==="grid")return 170/w;
  if(!V.fit)return V.scale;
  if(V.mode==="single")return Math.max(.2,Math.min(aw/w,ah/h));
  if(V.mode==="spread")return Math.max(.2,Math.min((aw-10)/(2*w),ah/h));
  return Math.max(.2,Math.min(aw/w,1.8));
}
function layout(){
  V.gen++;if(V.io)V.io.disconnect();V.tasks.forEach(t=>{try{t.cancel()}catch(_){}});V.tasks.clear();
  const s=computeScale();V.cur=s;if(V.mode!=="grid")V.scale=s;
  const box=$v("vwPages");box.className="vw-pages m-"+V.mode;box.innerHTML="";V.pageEls=[];
  for(let i=1;i<=V.n;i++){
    const[w,h]=V.sizes[i-1];const d=document.createElement("div");d.className="pg";d.dataset.p=i;d.dataset.cap=pageCap(i);if(V.labels&&!pageLabel(i))d.dataset.nolab="";
    d.style.width=Math.floor(w*s)+"px";d.style.height=Math.floor(h*s)+"px";d.style.setProperty("--scale-factor",s);
    box.appendChild(d);V.pageEls.push(d);
  }
  V.io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)renderPage(+e.target.dataset.p)},{root:$v("vwScroll"),rootMargin:"800px 0px"});
  V.pageEls.forEach(d=>V.io.observe(d));
  updateChrome();
}
async function renderPage(i){
  const d=V.pageEls[i-1];if(!d||d.dataset.r)return;d.dataset.r="1";const gen=V.gen;const s=V.cur;
  try{
    const page=await V.doc.getPage(i);if(gen!==V.gen)return;
    const vp=page.getViewport({scale:s});const dpr=Math.min(2,window.devicePixelRatio||1);
    const c=document.createElement("canvas");c.width=Math.floor(vp.width*dpr);c.height=Math.floor(vp.height*dpr);c.style.width=vp.width+"px";c.style.height=vp.height+"px";
    const task=page.render({canvasContext:c.getContext("2d"),viewport:vp,transform:dpr!==1?[dpr,0,0,dpr,0,0]:null});V.tasks.add(task);
    await task.promise;V.tasks.delete(task);if(gen!==V.gen)return;
    const old=d.querySelector(":scope>canvas");if(old)old.replaceWith(c);else d.insertBefore(c,d.firstChild);d.classList.remove("stale");
    if(V.mode==="grid")return;
    if(d.querySelector(":scope>.textLayer")){drawAnns(i);drawMarks(i);layoutNotes(i);return}
    const tl=document.createElement("div");tl.className="textLayer";d.appendChild(tl);
    const al=document.createElement("div");al.className="annLayer";d.appendChild(al);
    drawAnns(i);drawMarks(i);if(i===1||!d.querySelector(".pgTags"))vwTags();
    const tc=await page.getTextContent();if(gen!==V.gen)return;
    const t=pdfjsLib.renderTextLayer({textContentSource:tc,container:tl,viewport:vp,textDivs:[]});await t.promise;
    markHits(i);
  }catch(e){if(gen===V.gen)d.dataset.r=""}
}
function noteBody(a){
  const mine=canEdit(a);let h="";
  const kd=a.kind==="revision"?`<span class="kd">revision</span>${a.status==="done"?'<span class="badge done">Resolved</span> ':""}`:a.kind==="highlight"&&!a.note?`<span class="kd">highlight</span>`:"";
  if(V.editing===a.id)return h+kd+`<textarea data-k="${esc(a.id)}" aria-label="Edit note">${esc(a.note)}</textarea><div class="acts"><button type="button" data-snsave="${esc(a.id)}">Save</button><button type="button" data-sncancel>Cancel</button></div>`;
  h+=`<div class="sbody">`+kd+(a.note?`<span class="nt">${esc(a.note)}</span>`:`<span class="q">“${esc((a.text||"").slice(0,180))}${(a.text||"").length>180?"…":""}”</span>`)+`</div><button type="button" class="smore" data-full="${esc(a.id)}">${V.full.has(a.id)?"Less":"More"}</button>`;
  h+=`<div class="sm"><span>${esc(annName(a))} · ${fmtShort(a.at)}${a.edited?` · edited`:""}</span>${mine?`<span class="kebab"><button type="button" class="pill" data-kb aria-label="Note options" title="Options" aria-haspopup="menu" aria-expanded="false">&#8943;</button><span class="menu" role="menu" hidden>
    <button type="button" role="menuitem" data-sned="${esc(a.id)}">${a.note?"Edit":"Add note"}</button>${a.kind==="revision"?`<button type="button" role="menuitem" data-snst="${esc(a.id)}">${a.status==="done"?"Reopen":"Mark resolved"}</button>`:""}<button type="button" role="menuitem" class="danger" data-sndel="${esc(a.id)}">Delete</button></span></span>`:""}</div>`;
  return h+threadHTML(a,"m");
}
function draftBody(c){
  return `<div class="kinds"><button type="button" class="chip ${c.kind==="note"?"on":""}" data-dk="note">Note</button><button type="button" class="chip ${c.kind==="revision"?"on":""}" data-dk="revision">Revision note</button></div>
    <textarea data-k="draft" placeholder="${c.kind==="revision"?"What should change in the next edition?":"Write a note…"}" aria-label="New note"></textarea>
    <div class="acts"><button type="button" data-dsave>Save</button><button type="button" data-dcancel>Cancel</button></div>`;
}
function drawAnns(i){
  const d=V.pageEls[i-1];const al=d&&d.querySelector(".annLayer");if(!al)return;
  const all=docAnns();const num=new Map(all.map((a,j)=>[a.id,j+1]));const dId=V.draft&&V.draft.id;const list=all.filter(a=>a.page===i&&a.id!==dId);
  al.innerHTML=list.filter(a=>a.rects&&a.rects.length).map(a=>a.rects.map(r=>
    `<div class="hl k-${esc(a.kind)}${a.status==="done"?" done":""}${V.focus===a.id?" flash":""}" style="left:${r[0]*100}%;top:${r[1]*100}%;width:${r[2]*100}%;height:${r[3]*100}%"></div>`).join("")).join("");
  let sl=d.querySelector(".snLayer");if(!sl){sl=document.createElement("div");sl.className="snLayer";d.appendChild(sl)}
  if(typingIn(sl)){V.deferAnn.add(i);return}V.deferAnn.delete(i);
  const keep={};let act=null,cs=0,ce=0;sl.querySelectorAll("textarea[data-k]").forEach(t=>{keep[t.dataset.k]=t.value;if(document.activeElement===t){act=t.dataset.k;cs=t.selectionStart;ce=t.selectionEnd}});
  const left=V.mode==="spread"&&i%2===0?" l":"";
  const wide=(parseFloat(getComputedStyle($v("vwScroll")).getPropertyValue("--gut"))||0)>=200;
  for(const a of list)if(!V.seen.has(a.id)){V.seen.add(a.id);if(wide)V.open.add(a.id)}
  let h="";
  for(const a of list){
    const r=a.rects&&a.rects.length?a.rects[a.rects.length-1]:null;const y=a.rects&&a.rects[0]?a.rects[0][1]:0.02;const o=V.open.has(a.id);
    h+=`<button type="button" class="sref${o?" on":""}" data-sref="${esc(a.id)}" aria-expanded="${o}" title="${esc(KIND_LABEL[a.kind]||"Note")}" style="left:${r?(r[0]+r[2])*100:96}%;top:${r?r[1]*100+.4:1.6}%">${num.get(a.id)}${repliesOf(a.id).length?`<sup>+${repliesOf(a.id).length}</sup>`:""}</button>`;
    const nr=repliesOf(a.id).length,stk=nr&&!V.thread.has(a.id)?(nr>1?" stk stk2":" stk"):"";
    h+=`<div class="sn k-${esc(a.kind)}${left}${o?" open":""}${stk}${V.full.has(a.id)?" full":""}" data-sn="${esc(a.id)}" data-y="${y}" role="note"><button type="button" class="x" data-snx="${esc(a.id)}" aria-label="Close note">×</button><span class="n">${num.get(a.id)}</span>${noteBody(a)}</div>`;
  }
  const c=V.draft;
  if(c&&c.page===i){const y=c.rects&&c.rects[0]?c.rects[0][1]:0.02;
    h+=`<div class="sn draft k-${esc(c.kind)}${left}${c.shown?" open":""}" data-sn="draft" data-y="${y}" role="note"><button type="button" class="x" data-dcancel aria-label="Cancel note">×</button><span class="n">${(dId&&num.get(dId))||all.length+1}</span>${draftBody(c)}</div>`}
  sl.innerHTML=h;
  sl.querySelectorAll(".sn[data-sn]").forEach(el=>{const b=el.querySelector(".sbody");if(b&&!el.classList.contains("full")&&b.scrollHeight>b.clientHeight+2)el.classList.add("clamped")});
  sl.querySelectorAll("textarea[data-k]").forEach(t=>{if(t.dataset.k in keep)t.value=keep[t.dataset.k];if(act===t.dataset.k){t.focus({preventScroll:true});try{t.setSelectionRange(cs,ce)}catch(_){}}});
  layoutNotes(i);
  if(c&&c.page===i&&!c.shown){c.shown=true;const el=sl.querySelector('[data-sn="draft"]');requestAnimationFrame(()=>requestAnimationFrame(()=>{el.classList.add("open");layoutNotes(i);el.querySelector("textarea")?.focus({preventScroll:true})}))}
}
/* margin notes are laid out down the whole document, not page by page, so a long note pushes the next page's notes down instead of covering them */
function layoutNotes(){
  const chain=V.mode==="continuous";let floor=-1e9;
  V.pageEls.forEach(d=>{
    const sl=d.querySelector(":scope>.snLayer");if(!sl)return;
    const H=d.offsetHeight,top0=chain?d.offsetTop:0;if(!chain)floor=-1e9;
    [...sl.querySelectorAll(".sn")].sort((a,b)=>a.dataset.y-b.dataset.y).forEach(el=>{
      const want=(+el.dataset.y)*H-4+top0;
      if(!el.classList.contains("open")){el.style.top=(want-top0)+"px";return}
      const t=Math.max(want,floor);el.style.top=(t-top0)+"px";
      floor=t+el.offsetHeight+(el.classList.contains("stk2")?20:el.classList.contains("stk")?13:0)+14;
    });
  });
}
function toggleNote(id,force){
  const a=S.anns.find(x=>x.id===id);if(!a)return;
  const will=force===undefined?!V.open.has(id):force;will?V.open.add(id):V.open.delete(id);
  const d=V.pageEls[a.page-1];if(!d)return;
  d.querySelector(`.sn[data-sn="${CSS.escape(id)}"]`)?.classList.toggle("open",will);
  const b=d.querySelector(`.sref[data-sref="${CSS.escape(id)}"]`);if(b){b.classList.toggle("on",will);b.setAttribute("aria-expanded",String(will))}
  if(!will&&V.editing===id){V.editing=null;drawAnns(a.page)}
  layoutNotes(a.page);
}
function closeAllNotes(){const ae=document.activeElement;if(ae&&ae.tagName==="TEXTAREA"&&$v("viewer").contains(ae))ae.blur();const pages=new Set([...V.open].map(id=>S.anns.find(x=>x.id===id)?.page));if(V.draft){pages.add(V.draft.page);finishDraft()}V.open.clear();V.editing=null;V.editOrig=null;pages.forEach(p=>p&&drawAnns(p))}
function redrawAllAnns(){V.pageEls.forEach((d,i)=>{if(d.dataset.r)drawAnns(i+1)})}
function markHits(i){
  const d=V.pageEls[i-1];if(!d)return;const q=V.query.toLowerCase();
  d.querySelectorAll(".textLayer span").forEach(sp=>sp.classList.toggle("hit",!!q&&sp.textContent.toLowerCase().includes(q)));
}
function goto(p,smooth){
  if(!V.n)return;p=Math.max(1,Math.min(V.n,(+p)||1));V.page=p;
  if(V.mode==="single"){V.pageEls.forEach(e=>e.classList.toggle("cur",+e.dataset.p===p));renderPage(p);$v("vwScroll").scrollTop=0}
  else{const el=V.pageEls[p-1];if(el)$v("vwScroll").scrollTo({top:el.offsetTop-16,behavior:smooth?"smooth":"auto"});if(V.mode==="grid")V.pageEls.forEach(e=>e.classList.toggle("cur",+e.dataset.p===p))}
  updateChrome();
}
function updateChrome(){
  $v("vwPage").value=V.page;$v("vwN").textContent="/ "+(V.n||"–");$v("vwLab").textContent=V.labels?pageCap(V.page):"";markToc();
  $v("vwPct").textContent=V.mode==="grid"||V.isImage?"":Math.round(V.cur*100)+"%";
  document.querySelectorAll("#vwModes button").forEach(b=>{b.classList.toggle("on",b.dataset.mode===V.mode);b.disabled=V.isImage});
  ["vwOut","vwIn","vwFit"].forEach(id=>$v(id).disabled=V.mode==="grid"||V.isImage);
  $v("vwFit").classList.toggle("on",V.fit&&V.mode!=="grid");
  $v("vwSideBtn").textContent=V.side?"Hide list":"All notes";$v("vwSideBtn").classList.toggle("on",V.side);
}
function setViewMode(m){if(V.mode===m)return;if(m==="grid"&&V.mode!=="grid")V.prevMode=V.mode;V.mode=m;const p=V.page;layout();goto(p,false)}
/* zoom without rebuilding: pages are resized in place (the current picture is stretched until the sharp one is ready),
   and the point under the pointer (or the middle of the screen) stays where it is */
function zoomAnchor(cx,cy){const sc=$v("vwScroll"),r=sc.getBoundingClientRect();if(cx==null){cx=r.width/2;cy=r.height/2}
  const x=r.left+cx,y=r.top+cy;let pg=V.pageEls.find(d=>{if(!d.offsetParent)return false;const b=d.getBoundingClientRect();return y>=b.top-8&&y<=b.bottom+8&&x>=b.left-40&&x<=b.right+40});
  if(!pg)pg=V.pageEls[V.page-1];if(!pg)return{cx,cy};const b=pg.getBoundingClientRect();
  return{p:+pg.dataset.p,fx:(x-b.left)/b.width,fy:(y-b.top)/b.height,cx,cy}}
function rezoom(s,a){
  if(!V.n||V.mode==="grid")return;if(MK.edit)mkEndText();s=Math.max(.2,Math.min(4,s));
  if(Math.abs(s-V.cur)<1e-4){updateChrome();return}
  V.gen++;if(V.io)V.io.disconnect();V.tasks.forEach(t=>{try{t.cancel()}catch(_){}});V.tasks.clear();
  V.cur=s;V.scale=s;
  V.pageEls.forEach((d,i)=>{const [w,h]=V.sizes[i];d.style.width=Math.floor(w*s)+"px";d.style.height=Math.floor(h*s)+"px";d.style.setProperty("--scale-factor",s);
    const c=d.querySelector(":scope>canvas");if(c){c.style.width="100%";c.style.height="100%";d.classList.add("stale")}d.dataset.r=""});
  const sc=$v("vwScroll");
  if(a&&a.p){const el=V.pageEls[a.p-1];if(el&&el.offsetParent){sc.scrollTop=el.offsetTop+a.fy*el.offsetHeight-a.cy;sc.scrollLeft=el.offsetLeft+a.fx*el.offsetWidth-a.cx}}
  layoutNotes();
  V.io=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)renderPage(+e.target.dataset.p)},{root:sc,rootMargin:"800px 0px"});
  V.pageEls.forEach(d=>V.io.observe(d));
  updateChrome();
}
function zoom(f,cx,cy){if(V.mode==="grid")return;V.fit=false;rezoom(Math.max(.25,Math.min(4,V.cur*f)),zoomAnchor(cx,cy))}
$v("vwModes").addEventListener("click",e=>{const b=e.target.closest("[data-mode]");if(b&&!V.isImage)setViewMode(b.dataset.mode)});
$v("vwPrev").onclick=()=>goto(V.page-(V.mode==="spread"?2:1),true);
$v("vwNext").onclick=()=>goto(V.page+(V.mode==="spread"?2:1),true);
$v("vwPage").onchange=e=>goto(e.target.value,true);
$v("vwIn").onclick=()=>zoom(1.2);$v("vwOut").onclick=()=>zoom(1/1.2);
/* shift (or ctrl / pinch) + wheel zooms around the pointer */
let ZW=null;
$v("vwScroll").addEventListener("wheel",e=>{
  if(!(e.shiftKey||e.ctrlKey||e.metaKey)||V.mode==="grid"||V.isImage||!V.n)return;
  e.preventDefault();const d=e.deltaY||e.deltaX;if(!d)return;
  const sc=$v("vwScroll"),r=sc.getBoundingClientRect(),box=$v("vwPages");
  if(!ZW){
    const pg=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest&&x.closest(".pg")).find(Boolean);
    ZW={base:V.cur,f:1,cx:e.clientX-r.left,cy:e.clientY-r.top,sl:sc.scrollLeft,st:sc.scrollTop};
    if(pg){const b=pg.getBoundingClientRect();ZW.p=+pg.dataset.p;ZW.fx=(e.clientX-b.left)/b.width;ZW.fy=(e.clientY-b.top)/b.height}
    box.classList.add("zooming");box.style.transformOrigin=`${ZW.sl+ZW.cx}px ${ZW.st+ZW.cy}px`;$v("vwSel").hidden=true;
  }
  const k=e.deltaMode===1?0.04:0.0016;
  ZW.f=Math.max(.25/ZW.base,Math.min(4/ZW.base,ZW.f*Math.exp(-d*k)));
  box.style.transform=`scale(${ZW.f})`;$v("vwPct").textContent=Math.round(ZW.base*ZW.f*100)+"%";
  clearTimeout(ZW.t);ZW.t=setTimeout(applyWheelZoom,180);
},{passive:false});
function applyWheelZoom(){
  const z=ZW;ZW=null;if(!z)return;const box=$v("vwPages"),sc=$v("vwScroll");
  box.style.transform="";box.classList.remove("zooming");
  if(Math.abs(z.f-1)<.01){updateChrome();return}
  V.fit=false;rezoom(Math.max(.25,Math.min(4,z.base*z.f)),z.p?{p:z.p,fx:z.fx,fy:z.fy,cx:z.cx,cy:z.cy}:zoomAnchor(z.cx,z.cy));
}
$v("vwFit").onclick=()=>{V.fit=true;const a=zoomAnchor();rezoom(computeScale(),a)};
$v("vwClose").onclick=e=>{e.stopPropagation();cmOpen($v("vwCloseMenu").hidden)};
$v("vwCloseMenu").addEventListener("click",async e=>{const b=e.target.closest("[data-cm]");if(!b)return;if(b.dataset.cm==="cancel"){cmOpen(false);$v("vwClose").focus();return}
  if(b.dataset.cm==="discard"){await discardAndClose();return}
  b.disabled=true;b.textContent="Saving…";try{await saveAndClose()}finally{b.disabled=false;b.innerHTML="Save &amp; close"}});
document.addEventListener("click",e=>{if(!$v("vwCloseMenu").hidden&&!e.target.closest("#vwCloseMenu,#vwClose"))cmOpen(false)},true);
$v("vwSideBtn").onclick=()=>{setSide(!V.side);renderSide()};
$v("viewer").addEventListener("mousedown",e=>{V.bd=e.target===$v("viewer")});
$v("viewer").addEventListener("click",e=>{if(e.target===$v("viewer")&&V.bd)saveAndClose()});
let qT;$v("vwQ").addEventListener("input",e=>{clearTimeout(qT);qT=setTimeout(()=>runSearch(e.target.value),300)});
$v("vwQ").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(qT);if(V.hits.length&&V.query===e.target.value.trim()){gotoHit(((V.hitIdx||0)+1)%V.hits.length)}else runSearch(e.target.value)}});
$v("vwScroll").addEventListener("scroll",()=>{
  $v("vwSel").hidden=true;if(V.mode==="single"||!V.pageEls.length)return;
  const st=$v("vwScroll").scrollTop+$v("vwScroll").clientHeight*0.35;let p=V.page;
  for(const el of V.pageEls){if(el.offsetTop+el.offsetHeight>st){p=+el.dataset.p;break}}
  if(p!==V.page){V.page=p;$v("vwPage").value=p;$v("vwLab").textContent=V.labels?pageCap(p):"";markToc()}
},{passive:true});
window.addEventListener("resize",()=>{if(!$v("viewer").hidden&&V.n&&(V.fit||V.mode==="grid")){clearTimeout(V.rt);V.rt=setTimeout(()=>{if(V.mode!=="grid"){rezoom(computeScale(),zoomAnchor());return}const p=V.page;layout();goto(p,false)},200)}});
document.addEventListener("keydown",e=>{
  if($v("viewer").hidden)return;
  if(e.key==="Escape"){if(!$v("vwCloseMenu").hidden){cmOpen(false);$v("vwClose").focus();return}if(!$v("vwSel").hidden){$v("vwSel").hidden=true;return}if(V.draft||V.open.size||V.editing){closeAllNotes();return}if(V.side){setSide(false);return}cmOpen(true);return}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="f"){e.preventDefault();$v("vwQ").focus();$v("vwQ").select();return}
  if(e.target.closest("input,textarea"))return;
  if(e.key==="ArrowRight"||e.key==="PageDown"){if(V.mode==="single"||V.mode==="spread"){e.preventDefault();$v("vwNext").click()}}
  if(e.key==="ArrowLeft"||e.key==="PageUp"){if(V.mode==="single"||V.mode==="spread"){e.preventDefault();$v("vwPrev").click()}}
});
/* page clicks: thumbnails jump; clicking a highlight focuses its note */
$v("vwPages").addEventListener("click",async e=>{
  const t=e.target;
  if(t.closest(".sn,.sref")){
    const g=(sel)=>t.closest(sel);let b;
    if(await replyClick(t))return;
    if((b=g("[data-sref]"))){toggleNote(b.dataset.sref);return}
    if((b=g("[data-snx]"))){toggleNote(b.dataset.snx,false);return}
    if((b=g("[data-dk]"))&&V.draft){V.draft.kind=b.dataset.dk;const sn=g(".sn");sn.className=sn.className.replace(/k-\w+/,"k-"+V.draft.kind);sn.querySelectorAll("[data-dk]").forEach(x=>x.classList.toggle("on",x===b));const ta=sn.querySelector("textarea");ta.placeholder=V.draft.kind==="revision"?"What should change in the next edition?":"Write a note…";ta.focus();return}
    if(g("[data-dcancel]")){const p=V.draft&&V.draft.page;cancelDraft();if(p){const el=$v("vwPages").querySelector('[data-sn="draft"]');if(el){el.classList.remove("open");setTimeout(()=>drawAnns(p),220)}else drawAnns(p)}return}
    if((b=g("[data-dsave]"))){await saveDraft(b);return}
    if((b=g("[data-sned]"))){V.editing=b.dataset.sned;const a=S.anns.find(x=>x.id===V.editing);V.editOrig={id:a.id,note:a.note||""};drawAnns(a.page);{const ta=V.pageEls[a.page-1].querySelector(`textarea[data-k="${CSS.escape(a.id)}"]`);if(ta){ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length)}}return}
    if(g("[data-sncancel]")){const a=S.anns.find(x=>x.id===V.editing);revertEdit();V.editing=null;if(a)drawAnns(a.page);return}
    if((b=g("[data-snsave]"))){const id=b.dataset.snsave;const ta=V.pageEls.map(x=>x.querySelector(`textarea[data-k="${CSS.escape(id)}"]`)).find(Boolean);const v=ta?ta.value.trim():"";
      b.disabled=true;asNote(id,v);await asFire("ann:"+id);if(AS.err){b.disabled=false;return}V.editing=null;V.editOrig=null;const a=S.anns.find(x=>x.id===id);if(a)drawAnns(a.page);toast("Saved");return}
    if((b=g("[data-snst]"))){const id=b.dataset.snst;const a=S.anns.find(x=>x.id===id);await write("annotations/"+id,()=>db.doc("annotations/"+id).update({status:a.status==="done"?"open":"done"})).then(()=>logAnnStatus(a)).catch(()=>{});return}
    if((b=g("[data-sndel]"))){if(!await askDel("this note"))return;const id=b.dataset.sndel;V.open.delete(id);const a=S.anns.find(x=>x.id===id)||{};await trashDoc("annotations/"+id,a,"Note",annLabel(a)).then(()=>toast("Deleted")).catch(()=>{});return}
    return}
  const pg=t.closest(".pg");if(!pg)return;const p=+pg.dataset.p;
  if(V.mode==="grid"){V.mode=V.prevMode||"continuous";layout();goto(p,false);return}
  if(!getSelection().isCollapsed)return;
  const r=pg.getBoundingClientRect();const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  const hit=docAnns().find(a=>a.page===p&&(a.rects||[]).some(q=>x>=q[0]&&x<=q[0]+q[2]&&y>=q[1]-.003&&y<=q[1]+q[3]+.003));
  if(hit)toggleNote(hit.id);
});
/* text selection → highlight / note / revision */
function mergeRects(rs){
  rs.sort((a,b)=>(a[1]-b[1])||(a[0]-b[0]));const out=[];
  for(const r of rs){const l=out[out.length-1];
    if(l&&Math.abs(l[1]-r[1])<.006&&Math.abs(l[3]-r[3])<.01&&r[0]<=l[0]+l[2]+.012){const x2=Math.max(l[0]+l[2],r[0]+r[2]);l[0]=Math.min(l[0],r[0]);l[2]=x2-l[0];l[3]=Math.max(l[3],r[3])}
    else out.push(r.slice())}
  return out.map(r=>r.map(v=>Math.round(v*10000)/10000));
}
function checkSel(){
  const tb=$v("vwSel");const sel=getSelection();
  if(!canWrite||!db||sel.isCollapsed||!sel.rangeCount){tb.hidden=true;return}
  const rg=sel.getRangeAt(0);const n=rg.startContainer.nodeType===1?rg.startContainer:rg.startContainer.parentElement;
  const pg=n&&n.closest&&n.closest(".pg");if(!pg||!$v("vwPages").contains(pg)||!pg.querySelector(".textLayer")){tb.hidden=true;return}
  const pr=pg.getBoundingClientRect();
  const rects=[...rg.getClientRects()].filter(x=>x.width>1&&x.height>1&&x.top>=pr.top-2&&x.bottom<=pr.bottom+2)
    .map(x=>[(x.left-pr.left)/pr.width,(x.top-pr.top)/pr.height,x.width/pr.width,x.height/pr.height]);
  const text=sel.toString().replace(/\s+/g," ").trim();
  if(!rects.length||!text){tb.hidden=true;return}
  V.pending={page:+pg.dataset.p,rects:mergeRects(rects),text:text.slice(0,1500)};
  const b=rg.getBoundingClientRect();tb.hidden=false;
  tb.style.left=Math.max(8,Math.min(innerWidth-330,b.left))+"px";tb.style.top=(b.top>60?b.top-48:b.bottom+8)+"px";
}
$v("vwPages").addEventListener("mouseup",e=>{if(!e.target.closest(".sn,.sref"))setTimeout(checkSel,10)});
$v("vwPages").addEventListener("keyup",e=>{if(!e.target.closest(".sn"))setTimeout(checkSel,10)});
$v("vwSel").addEventListener("mousedown",e=>e.preventDefault());
$v("vwSel").addEventListener("click",async e=>{
  const b=e.target.closest("[data-sa]");if(!b||!V.pending)return;const k=b.dataset.sa;const p=V.pending;
  $v("vwSel").hidden=true;getSelection().removeAllRanges();
  if(k==="highlight"){await saveAnn({...p,kind:"highlight",note:""});return}
  startDraft({...p,kind:k});
});
function startDraft(c){
  const prev=V.draft;if(prev)finishDraft();V.draft={...c,shown:false};if(prev&&prev.page!==c.page)drawAnns(prev.page);
  if(V.mode==="grid"){V.mode=V.prevMode||"continuous";layout();goto(c.page,false)}
  drawAnns(c.page);
}
async function saveDraft(btn){
  const c=V.draft;if(!c)return;const ta=$v("vwPages").querySelector('textarea[data-k="draft"]');const note=ta?ta.value:(c.val||"");
  if(!note.trim()&&!c.id){ta&&ta.focus();return}
  btn.disabled=true;asDraft(note);await finishDraft();
  if(c.id)V.open.add(c.id);drawAnns(c.page);
}
function logAnnStatus(a){const fid=V.key.startsWith("file-")?V.key.slice(5):"";
  logAct({kind:"note",verb:a.status==="done"?"reopened a revision note in":"resolved a revision note in",target:V.title,page:a.page,detail:`${pageRef(a.page)} — ${a.note||""}`.slice(0,300),
    file:fid?{id:fid,title:V.title,type:"application/pdf",index:V.indexUrl?V.indexUrl.replace("/_blob/",""):undefined}:undefined})}
async function saveAnn(a,quiet){
  const doc={doc:V.key,docTitle:V.title,page:a.page,rects:a.rects||[],text:a.text||"",kind:a.kind,note:(a.note||"").trim(),
    status:a.kind==="revision"?"open":"",by:S.me||"",at:new Date().toISOString()};
  const ctx={key:V.key,title:V.title,indexUrl:V.indexUrl};
  try{const ref=await write("annotations/new",()=>db.collection("annotations").add(doc));
    if(!quiet){toast(KIND_LABEL[a.kind]+" saved");logAnnNew(doc,ctx)}
    return ref&&ref.id||null}catch(_){return null}
}
function logAnnNew(doc,ctx){
  const fid=ctx.key.startsWith("file-")?ctx.key.slice(5):"";
  logAct({kind:"note",verb:doc.kind==="revision"?"added a revision note to":doc.kind==="note"?"added a note to":"highlighted a passage in",target:ctx.title,page:doc.page,
    detail:`${pageRef(doc.page)}${doc.note?" — "+doc.note:(doc.text?" — “"+doc.text.slice(0,140)+"”":"")}`.slice(0,300),file:fid?{id:fid,title:ctx.title,type:"application/pdf",index:ctx.indexUrl?ctx.indexUrl.replace("/_blob/",""):undefined}:undefined});
}
/* the box being typed in is never replaced: redraws wait until you leave it (an iPad keyboard, autocorrect and undo all stay put) */
const typingIn=root=>{const a=document.activeElement;return a&&a.tagName==="TEXTAREA"&&root.contains(a)&&(a.matches("textarea[data-k]")||a.matches("textarea[data-edit]"))?a:null};
V.deferAnn=new Set();V.deferSide=false;V.noteDown=false;
function flushDeferred(){if(V.noteDown)return;if(!typingIn($v("vwPages"))){const ps=[...V.deferAnn];V.deferAnn.clear();ps.forEach(p=>drawAnns(p))}if(V.deferSide&&!typingIn($v("vwSide")))renderSide()}
for(const id of ["vwPages","vwSide"]){
  $v(id).addEventListener("focusout",e=>{if(e.target.tagName==="TEXTAREA")setTimeout(flushDeferred,0)});
  $v(id).addEventListener("pointerdown",e=>{if(e.target.closest(".sn,.ann"))V.noteDown=true},true);
}
addEventListener("pointerup",()=>{if(V.noteDown)setTimeout(()=>{V.noteDown=false;flushDeferred()},60)},true);
addEventListener("pointercancel",()=>{V.noteDown=false},true);
/* ---------- autosave: new notes, note edits and markup save themselves as you work ---------- */
const AS={q:new Map(),run:new Set(),last:{},err:false};
function asQueue(key,fn,ms){const o=AS.q.get(key);if(o)clearTimeout(o.t);AS.q.set(key,{fn,t:setTimeout(()=>asFire(key),ms==null?900:ms)});asShow()}
function asFire(key){const o=AS.q.get(key);if(!o)return AS.last[key]||Promise.resolve();clearTimeout(o.t);AS.q.delete(key);
  const p=(AS.last[key]||Promise.resolve()).then(o.fn).then(()=>{AS.err=false},e=>{AS.err=true});AS.last[key]=p;AS.run.add(p);asShow();
  p.finally(()=>{AS.run.delete(p);if(AS.last[key]===p)delete AS.last[key];asShow()});return p}
function asDrop(key){const o=AS.q.get(key);if(o){clearTimeout(o.t);AS.q.delete(key);asShow()}}
function asFlush(){[...AS.q.keys()].forEach(asFire);return Promise.all([...AS.run])}
const asBusy=()=>AS.q.size+AS.run.size>0;
function asShow(){const busy=asBusy(),s=busy?"Saving…":AS.err?"Not saved — check your connection":"All changes saved";
  for(const id of ["vwSaved","vwCmStatus"]){const el=$v(id);if(!el)continue;el.textContent=s;el.classList.toggle("busy",busy);el.classList.toggle("err",!busy&&AS.err)}}
function asNote(id,v){if(!canWrite||!db)return;asQueue("ann:"+id,()=>write("annotations/"+id,()=>db.doc("annotations/"+id).update({note:String(v).trim(),edited:new Date().toISOString()})))}
function asDraft(v){const c=V.draft;if(!c||!canWrite||!db)return;c.val=v;
  asQueue("draft",()=>{const run=async()=>{const nv=(c.val||"").trim();
      if(!c.id){if(!nv)return;const id=await saveAnn({...c,note:nv},true);if(!id)throw new Error("not saved");c.id=id;c.saved=nv;c.ctx={key:V.key,title:V.title,indexUrl:V.indexUrl};return}
      if(nv===c.saved)return;await write("annotations/"+c.id,()=>db.doc("annotations/"+c.id).update({note:nv}));c.saved=nv};
    const p=(c.chain||Promise.resolve()).then(run);c.chain=p.catch(()=>{});return p})}
/* the draft is kept: save what's typed, then post it to the activity feed once */
function finishDraft(){const c=V.draft;if(!c)return Promise.resolve();V.draft=null;
  return asFire("draft").then(()=>c.chain).then(()=>{if(c.id&&!c.logged&&c.ctx){c.logged=true;toast(KIND_LABEL[c.kind]+" saved");
    logAnnNew({kind:c.kind,page:c.page,note:c.saved||"",text:c.text||""},c.ctx)}})}
async function cancelDraft(){const c=V.draft;if(!c)return;V.draft=null;asDrop("draft");
  await (AS.last.draft||Promise.resolve());await (c.chain||Promise.resolve());
  if(c.id)write("annotations/"+c.id,()=>db.doc("annotations/"+c.id).delete()).catch(()=>{})}
function revertEdit(){const o=V.editOrig;V.editOrig=null;if(!o)return;asDrop("ann:"+o.id);const a=S.anns.find(x=>x.id===o.id);
  if(a&&(a.note||"")!==o.note)asQueue("ann:"+o.id,()=>write("annotations/"+o.id,()=>db.doc("annotations/"+o.id).update({note:o.note})),0)}
function cmOpen(on){const m=$v("vwCloseMenu");if(!m)return;m.hidden=!on;
  {const d=m.querySelector('[data-cm="discard"]');if(d){const n=sessionCount()+(V.draft&&!V.draft.id&&(V.draft.val||"").trim()?1:0);d.hidden=!n;d.textContent=n?`Discard ${n} change${n===1?"":"s"}…`:"Discard changes…"}}$v("vwClose").setAttribute("aria-expanded",String(!!on));if(on){asShow();m.querySelector('[data-cm="save"]').focus()}}
async function saveAndClose(){
  if(MK.on)mkEndText();
  const fin=finishDraft();V.editing=null;V.editOrig=null;
  await Promise.race([Promise.all([fin,asFlush()]),new Promise(r=>setTimeout(r,10000))]).catch(()=>{});
  if(AS.err&&!await ask({title:"Some changes didn't save",body:"The connection may have dropped. Close the document anyway?",ok:"Close anyway",danger:true}))return;
  closeViewer()}
$v("vwPages").addEventListener("input",e=>{const t=e.target;if(!t.matches||!t.matches("textarea[data-k]"))return;
  if(t.dataset.k==="draft")asDraft(t.value);else if(V.editing===t.dataset.k)asNote(t.dataset.k,t.value)});
$v("vwSide").addEventListener("input",e=>{const t=e.target;if(t.matches&&t.matches("textarea[data-edit]"))asNote(t.dataset.edit,t.value)});
addEventListener("beforeunload",e=>{if(asBusy()){asFlush();e.preventDefault();e.returnValue=""}});
/* sidebar */
function snippetHTML(s,q){
  if(!q)return esc(s);const re=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"ig");let out="",last=0,m;
  while((m=re.exec(s))){out+=esc(s.slice(last,m.index))+"<mark>"+esc(m[0])+"</mark>";last=m.index+m[0].length;if(!m[0])break}
  return out+esc(s.slice(last));
}
function renderSide(){
  const el=$v("vwSide");if(!el)return;if(typingIn(el)){V.deferSide=true;return}V.deferSide=false;const anns=docAnns();
  const cnt={all:anns.length,highlight:0,note:0,revision:0};anns.forEach(a=>cnt[a.kind]=(cnt[a.kind]||0)+1);
  const openRev=anns.filter(a=>a.kind==="revision"&&a.status!=="done").length;
  let h=`<div class="vs-tabs"><button type="button" data-tab="notes" class="${V.tab==="notes"?"on":""}">Notes &amp; revisions (${anns.length})</button><button type="button" data-tab="search" class="${V.tab==="search"?"on":""}">Search${V.query?` (${V.hits.length})`:""}</button><button type="button" class="vs-x" data-sidex aria-label="Close this panel" title="Close this panel">&times;</button></div><div class="vs-body">`;
  if(V.tab==="search"){
    if(!V.query)h+=`<p class="note">Type in the search box above to find text in this document. Press Enter to step through matches.</p>`;
    else if(V.searching)h+=`<p class="note">Searching…</p>`;
    else if(!V.hits.length)h+=`<p class="note">No matches for “${esc(V.query)}”.${V.text&&V.text.every(t=>!t)?" This file is a scan without selectable text, so it can't be searched.":""}</p>`;
    else h+=`<p class="note" style="margin-top:0">${V.hits.length}${V.hits.length>=400?"+":""} match${V.hits.length===1?"":"es"} for “${esc(V.query)}”</p>`+V.hits.slice(0,400).map((x,i)=>`<button type="button" class="hitrow${i===V.hitIdx?" on":""}" data-hit="${i}"><b>${esc(pageRef(x.p))}</b>…${snippetHTML(x.s,V.query)}…</button>`).join("");
  }else{
    if(V.composer){const c=V.composer;
      h+=`<div class="composer"><div class="meta" style="font-size:11px;color:#777">PAGE ${c.page}${c.rects&&c.rects.length?"":" · whole page"}</div>
        ${c.text?`<blockquote style="margin:6px 0;padding-left:8px;border-left:2px solid #ddd;color:#555;font-style:italic">${esc(c.text.slice(0,300))}${c.text.length>300?"…":""}</blockquote>`:""}
        <div class="kinds"><button type="button" class="chip ${c.kind==="note"?"on":""}" data-ck="note">Note</button><button type="button" class="chip ${c.kind==="revision"?"on":""}" data-ck="revision">Revision note</button></div>
        <textarea id="vsNote" placeholder="${c.kind==="revision"?"What should change in the next edition?":"Your note"}"></textarea>
        <div class="row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="btn small" id="vsCancel">Cancel</button><button type="button" class="btn small primary" id="vsSave">Save</button></div></div>`}
    h+=`<div class="vs-tools">${[["all","All"],["highlight","Highlights"],["note","Notes"],["revision","Revisions"]].map(([k,l])=>`<button type="button" class="chip ${V.filter===k?"on":""}" data-f="${k}">${l} ${cnt[k]||0}</button>`).join("")}</div>
      <div class="row" style="margin-bottom:10px">${canWrite&&db&&!V.composer?`<button type="button" class="btn small" id="vsPageNote">+ Note on page ${V.page}</button>`:""}
      ${cnt.revision?`<button type="button" class="btn small" id="vsCopy" title="Copy all revision notes as text">Copy revision list</button>`:""}</div>`;
    if(openRev)h+=`<p class="note" style="margin:0 0 8px">${openRev} open revision note${openRev===1?"":"s"} for the next edition.</p>`;
    const list=anns.filter(a=>V.filter==="all"||a.kind===V.filter);
    if(!list.length)h+=`<p class="note">${anns.length?"Nothing in this filter.":canWrite?"Select text on a page to highlight it, add a note, or flag it for revision.":"No notes on this document yet."}</p>`;
    loadNames([...new Set(list.map(a=>a.by))]);
    for(const a of list){
      const mine=canEdit(a);
      h+=`<div class="ann k-${esc(a.kind)}${V.focus===a.id?" focus":""}" data-ann="${esc(a.id)}">
        <div class="meta"><b>${esc(pageRef(a.page))}</b> · ${KIND_LABEL[a.kind]||"Note"}${a.kind==="revision"?` <span class="badge ${a.status==="done"?"done":""}">${a.status==="done"?"Resolved":"Open"}</span>`:""}</div>
        ${a.text?`<blockquote>${esc(a.text)}</blockquote>`:""}
        ${V.editing===a.id?`<textarea data-edit="${esc(a.id)}">${esc(a.note)}</textarea><div class="acts"><button type="button" data-save="${esc(a.id)}">Save</button><button type="button" data-cancel-edit>Cancel</button></div>`
          :(a.note?`<div class="nt">${esc(a.note)}</div>`:"")}
        <div class="meta" style="margin-top:6px">${esc(annName(a))} · ${fmtWhen(a.at)}${a.edited?` · edited ${fmtWhen(a.edited)}`:""}</div>
        ${threadHTML(a,"s")}
        ${mine&&V.editing!==a.id?`<div class="acts">${a.kind!=="highlight"||true?`<button type="button" data-ed="${esc(a.id)}">${a.note?"Edit":"Add note"}</button>`:""}
          ${a.kind==="revision"?`<button type="button" data-st="${esc(a.id)}">${a.status==="done"?"Reopen":"Mark resolved"}</button>`:""}
          <div class="kebab"><button class="kb" type="button" data-kb aria-label="Note options" title="Options" aria-haspopup="menu" aria-expanded="false">&#8942;</button><div class="menu" role="menu" hidden><button type="button" role="menuitem" class="danger" data-del="${esc(a.id)}">Delete…</button></div></div></div>`:""}
      </div>`;
    }
  }
  const keep={};let act=null,cs=0,ce=0;el.querySelectorAll("textarea[data-edit]").forEach(t=>{keep[t.dataset.edit]=t.value;if(document.activeElement===t){act=t.dataset.edit;cs=t.selectionStart;ce=t.selectionEnd}});
  el.innerHTML=h+`</div>`;
  el.querySelectorAll("textarea[data-edit]").forEach(t=>{if(t.dataset.edit in keep)t.value=keep[t.dataset.edit];if(act===t.dataset.edit){t.focus({preventScroll:true});try{t.setSelectionRange(cs,ce)}catch(_){}}});
  if(V.focus){const f=el.querySelector(".ann.focus");if(f)f.scrollIntoView({block:"nearest"})}
}
function focusAnn(id,jump){
  V.focus=id;V.tab="notes";if(V.filter!=="all"){const a=S.anns.find(x=>x.id===id);if(a&&a.kind!==V.filter)V.filter="all"}
  V.open.add(id);renderSide();redrawAllAnns();
  if(jump){const a=S.anns.find(x=>x.id===id);if(a){goto(a.page,true);if(a.rects&&a.rects[0]&&V.mode!=="single"){const el=V.pageEls[a.page-1];setTimeout(()=>$v("vwScroll").scrollTo({top:el.offsetTop+a.rects[0][1]*el.offsetHeight-140,behavior:"smooth"}),60)}}}
}
$v("vwSide").addEventListener("click",async e=>{
  const t=e.target;
  if(t.closest("[data-thr],[data-rp],[data-rsave],[data-rcancel],[data-red],[data-rdel],[data-full],.thr textarea")){e.stopPropagation();await replyClick(t);return}
  if(t.closest("[data-sidex]")){setSide(false);return}
  const tab=t.closest("[data-tab]");if(tab){V.tab=tab.dataset.tab;renderSide();return}
  const f=t.closest("[data-f]");if(f){V.filter=f.dataset.f;renderSide();return}
  const hit=t.closest("[data-hit]");if(hit){gotoHit(+hit.dataset.hit);return}
  const ck=t.closest("[data-ck]");if(ck&&V.composer){const v=$v("vsNote").value;V.composer.kind=ck.dataset.ck;renderSide();$v("vsNote").value=v;$v("vsNote").focus();return}
  if(t.id==="vsCancel"){V.composer=null;renderSide();return}
  if(t.id==="vsSave"){const c=V.composer;const note=$v("vsNote").value;if(!note.trim()&&c.kind!=="highlight"){$v("vsNote").focus();return}
    t.disabled=true;await saveAnn({...c,note});V.composer=null;renderSide();return}
  if(t.id==="vsPageNote"){startDraft({page:V.page,rects:[],text:"",kind:"note"});return}
  if(t.id==="vsCopy"){
    const revs=docAnns().filter(a=>a.kind==="revision");
    const txt=`${V.title} — revision notes\n\n`+revs.map(a=>`${pageRef(a.page)} [${a.status==="done"?"resolved":"open"}]${a.text?` “${a.text}”`:""}\n  ${a.note} — ${annName(a)}`+repliesOf(a.id).map(r=>`\n    ↳ ${r.body} — ${r.byName||"Committee member"}`).join("")).join("\n\n");
    try{await navigator.clipboard.writeText(txt);toast("Revision list copied")}catch(_){toast("Copy isn't available here")}
    return}
  const ed=t.closest("[data-ed]");if(ed){e.stopPropagation();V.editing=ed.dataset.ed;{const a=S.anns.find(x=>x.id===V.editing);V.editOrig={id:V.editing,note:(a&&a.note)||""}}renderSide();const ta=$v("vwSide").querySelector("[data-edit]");if(ta){ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length)}return}
  if(t.closest("[data-cancel-edit]")){e.stopPropagation();revertEdit();V.editing=null;renderSide();return}
  const sv=t.closest("[data-save]");if(sv){e.stopPropagation();const id=sv.dataset.save;const v=$v("vwSide").querySelector(`[data-edit="${CSS.escape(id)}"]`).value;
    asNote(id,v);await asFire("ann:"+id);if(AS.err)return;V.editing=null;V.editOrig=null;renderSide();toast("Saved");return}
  const st=t.closest("[data-st]");if(st){e.stopPropagation();const id=st.dataset.st;const a=S.anns.find(x=>x.id===id);
    await write("annotations/"+id,()=>db.doc("annotations/"+id).update({status:a.status==="done"?"open":"done"})).then(()=>logAnnStatus(a)).catch(()=>{});return}
  const del=t.closest("[data-del]");if(del){e.stopPropagation();if(!await askDel("this note"))return;const id=del.dataset.del;
    {const a=S.anns.find(x=>x.id===id)||{};await trashDoc("annotations/"+id,a,"Note",annLabel(a)).then(()=>toast("Deleted")).catch(()=>{})};return}
  const an=t.closest("[data-ann]");if(an&&!t.closest("textarea"))focusAnn(an.dataset.ann,true);
});

/* search */
function gotoHit(i){
  const h=V.hits[i];if(!h)return;V.hitIdx=i;
  $v("vwSide").querySelectorAll(".hitrow").forEach(b=>b.classList.toggle("on",+b.dataset.hit===i));
  if(V.mode==="grid"){V.mode=V.prevMode||"continuous";layout()}
  goto(h.p,false);
  const gen=V.gen;let n=0;
  const seek=()=>{
    if(gen!==V.gen||V.hitIdx!==i)return;
    const d=V.pageEls[h.p-1];const sp=d?[...d.querySelectorAll(".textLayer span.hit")]:[];
    if(!sp.length){if(++n<50)setTimeout(seek,100);return}
    const k=V.hits.slice(0,i).filter(x=>x.p===h.p).length;const el=sp[Math.min(k,sp.length-1)];
    $v("vwPages").querySelectorAll(".textLayer span.cur").forEach(x=>x.classList.remove("cur"));el.classList.add("cur");
    const sc=$v("vwScroll"),r=el.getBoundingClientRect(),sr=sc.getBoundingClientRect();
    sc.scrollBy({top:r.top-sr.top-sc.clientHeight*.35,behavior:"smooth"});
  };
  seek();
}
async function ensureText(){
  if(V.text)return V.text;if(V.preText&&V.preText.length===V.n){V.text=V.preText;return V.text}
  if(V.indexUrl){try{const r=await fetch(V.indexUrl);const j=await r.json();if(j&&j.pages){V.text=j.pages;return V.text}}catch(_){}}
  const out=[];for(let i=1;i<=V.n;i++){try{const p=await V.doc.getPage(i);const tc=await p.getTextContent();out.push(tc.items.map(t=>t.str).join(" ").replace(/\s+/g," "))}catch(_){out.push("")}}
  V.text=out;return out;
}
function findHits(pages,q,cap){
  const ql=q.toLowerCase(),hits=[];
  pages.forEach((t,i)=>{const tl=t.toLowerCase();let k=tl.indexOf(ql);while(k>=0&&hits.length<cap){const a=Math.max(0,k-70);hits.push({p:i+1,s:t.slice(a,k+ql.length+90)});k=tl.indexOf(ql,k+ql.length)}});
  return hits;
}
async function runSearch(q){
  V.query=(q||"").trim();V.tab="search";V.hitIdx=0;
  if(!V.side&&V.query)setSide(true);
  if(!V.query||V.query.length<2){V.hits=[];renderSide();V.pageEls.forEach((_,i)=>markHits(i+1));return}
  if(!V.doc&&!V.indexUrl)return;
  V.searching=true;renderSide();const pages=await ensureText();
  V.hits=findHits(pages,V.query,400);V.searching=false;renderSide();
  V.pageEls.forEach((_,i)=>markHits(i+1));
  if(V.hits.length&&V.mode!=="grid")gotoHit(0);
}
/* ---------- comments under a note: a thread that sits behind the note like stacked sheets ---------- */
V.thread=new Set();V.full=new Set();V.replying=null;V.redit=null;
const repliesOf=id=>S.replies.filter(r=>r.ann===id).sort((a,b)=>String(a.at).localeCompare(String(b.at)));
function fmtShort(d){const t=new Date(d);if(isNaN(t))return"";const y=t.getFullYear()!==new Date().getFullYear();
  return t.toLocaleDateString(undefined,{month:"short",day:"numeric",...(y?{year:"numeric"}:{})})+", "+t.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})}
const canEditR=r=>!!(canWrite&&r&&(r.by===S.me||S.admin));
function threadHTML(a,w){
  const rs=repliesOf(a.id),open=V.thread.has(a.id)||w==="s",k=w+":"+a.id,mine=a.by===S.me;
  const lab=mine?"Add a comment":"Reply";
  let h="";
  if(!open){
    if(rs.length)h+=`<button type="button" class="stab" data-thr="${esc(a.id)}" aria-expanded="false" title="Show the ${rs.length} comment${rs.length>1?"s":""} behind this note">+${rs.length} comment${rs.length>1?"s":""}</button>`;
    else if(canWrite)h+=`<button type="button" class="rlink" data-rp="${esc(a.id)}" data-w="${w}">${lab}</button>`;
    return h;
  }
  h+=`<div class="thr" data-thread="${esc(a.id)}">`;
  for(const r of rs){
    if(V.redit===r.id+"|"+w){h+=`<div class="rp"><textarea data-k="re${w}:${esc(r.id)}" aria-label="Edit comment">${esc(r.body)}</textarea><div class="acts"><button type="button" data-rsave="${esc(r.id)}" data-mode="edit" data-w="${w}">Save</button><button type="button" data-rcancel data-w="${w}">Cancel</button></div></div>`;continue}
    h+=`<div class="rp"><div class="rb">${esc(r.body)}</div><div class="rm"><span>${esc(r.byName||"Committee member")} · ${fmtShort(r.at)}${r.edited?" · edited":""}</span>${canEditR(r)?`<span class="ra"><button type="button" data-red="${esc(r.id)}" data-w="${w}">Edit</button><button type="button" class="danger" data-rdel="${esc(r.id)}">Delete</button></span>`:""}</div></div>`;
  }
  if(V.replying===k)h+=`<div class="rp new"><textarea data-k="r${k}" placeholder="${mine?"Add to your note…":"Write a reply…"}" aria-label="${lab}"></textarea><div class="acts"><button type="button" data-rsave="${esc(a.id)}" data-mode="new" data-w="${w}">Post</button><button type="button" data-rcancel data-w="${w}">Cancel</button></div></div>`;
  else if(canWrite)h+=`<button type="button" class="rlink" data-rp="${esc(a.id)}" data-w="${w}">${lab}</button>`;
  if(w==="m"&&rs.length)h+=`<button type="button" class="rlink hide" data-thr="${esc(a.id)}" aria-expanded="true">Tuck comments behind</button>`;
  return h+`</div>`;
}
function threadRedraw(annId){const a=S.anns.find(x=>x.id===annId);if(a)drawAnns(a.page);renderSide();layoutNotes()}
function focusReply(k){setTimeout(()=>{const ta=document.querySelector(`#viewer textarea[data-k="${CSS.escape(k)}"]`);if(ta){ta.focus({preventScroll:false});ta.setSelectionRange(ta.value.length,ta.value.length)}},30)}
async function replyClick(t){
  const g=sel=>t.closest(sel);let b;
  if((b=g("[data-full]"))){const id=b.dataset.full;V.full.has(id)?V.full.delete(id):V.full.add(id);threadRedraw(id);return true}
  if((b=g("[data-thr]"))){const id=b.dataset.thr;V.thread.has(id)?V.thread.delete(id):V.thread.add(id);if(!V.thread.has(id)&&V.replying==="m:"+id)V.replying=null;threadRedraw(id);return true}
  if((b=g("[data-rp]"))){const id=b.dataset.rp,w=b.dataset.w||"m";V.replying=w+":"+id;if(w==="m")V.thread.add(id);threadRedraw(id);focusReply("r"+w+":"+id);return true}
  if((b=g("[data-rcancel]"))){const w=b.dataset.w;{const ta=b.closest(".rp")?.querySelector("textarea");if(ta&&document.activeElement===ta)ta.blur()}const id=(V.replying||"").split(":")[1]||(S.replies.find(r=>V.redit&&V.redit.startsWith(r.id))||{}).ann;V.replying=null;V.redit=null;if(id)threadRedraw(id);else renderSide();return true}
  if((b=g("[data-red]"))){const r=S.replies.find(x=>x.id===b.dataset.red);if(!r)return true;V.redit=r.id+"|"+b.dataset.w;threadRedraw(r.ann);focusReply("re"+b.dataset.w+":"+r.id);return true}
  if((b=g("[data-rdel]"))){const r=S.replies.find(x=>x.id===b.dataset.rdel);if(!r)return true;if(!await askDel("this comment"))return true;
    const {error}=await sb.from("replies").delete().eq("id",r.id);if(error){toast(sbErr(error));return true}logGone("reply",r.id);dropReply(r.id);toast("Deleted");return true}
  if((b=g("[data-rsave]"))){const w=b.dataset.w,mode=b.dataset.mode,id=b.dataset.rsave;
    const ta=b.closest(".rp").querySelector("textarea");const v=(ta&&ta.value||"").trim();if(!v){ta&&ta.focus();return true}
    b.disabled=true;if(ta&&document.activeElement===ta)ta.blur();
    if(mode==="new"){const {data,error}=await sb.from("replies").insert({annotation_id:id,body:v}).select().single();
      if(error){b.disabled=false;toast(sbErr(error));return true}V.replying=null;if(w==="m")V.thread.add(id);logAdd("reply+",data.id,id);upsertReply(data);toast("Comment posted")}
    else{{const r0=S.replies.find(x=>x.id===id);if(r0)logOrig("reply~",id,{body:r0.body,edited:r0.edited||null})}
      const {data,error}=await sb.from("replies").update({body:v}).eq("id",id).select();
      if(error||!data||!data.length){b.disabled=false;toast(error?sbErr(error):"You can only change your own comments.");return true}V.redit=null;upsertReply(data[0]);toast("Saved")}
    return true}
  return false;
}
$v("viewer").addEventListener("keydown",e=>{if(e.key==="Enter"&&(e.metaKey||e.ctrlKey)&&e.target.matches?.(".thr textarea")){e.preventDefault();e.target.closest(".rp").querySelector("[data-rsave]")?.click()}
  if(e.key==="Escape"&&e.target.matches?.(".thr textarea")){e.preventDefault();e.stopPropagation();e.target.closest(".rp").querySelector("[data-rcancel]")?.click()}},true);

/* ---------- Discard changes: undo what was done since this document was opened, then close ---------- */
async function discardAndClose(){
  const c=V.draft,pending=c&&!c.id&&(c.val||"").trim()?1:0,n=sessionCount()+pending;
  cmOpen(false);
  if(!n){closeViewer();return}
  if(!await ask({title:`Discard ${n} change${n===1?"":"s"}?`,body:"Notes and comments you added since you opened this document are removed, and anything you edited or resolved goes back to how it was. Notes you deleted stay deleted.",ok:"Discard & close",danger:true}))return;
  const ae=document.activeElement;if(ae&&ae.tagName==="TEXTAREA")ae.blur();
  V.draft=null;V.editing=null;V.editOrig=null;V.replying=null;V.redit=null;
  [...AS.q.keys()].forEach(asDrop);                                  // edits still waiting to save are simply dropped
  await Promise.all([AS.last.draft,c&&c.chain,...AS.run].filter(Boolean)).catch(()=>{});
  let fails=0;
  for(const e of SESSION.log.slice().reverse()){
    try{
      if(e.t==="note+"){const {error}=await sb.from("annotations").delete().eq("id",e.id);if(error)throw error;dropAnn(e.id)}
      else if(e.t==="reply+"){const {error}=await sb.from("replies").delete().eq("id",e.id);if(error)throw error;dropReply(e.id)}
      else if(e.t==="note~"){const {data,error}=await sb.from("annotations").update(e.orig).eq("id",e.id).select();if(error)throw error;if(data&&data[0])upsertAnn(data[0])}
      else if(e.t==="reply~"){const {data,error}=await sb.from("replies").update(e.orig).eq("id",e.id).select();if(error)throw error;if(data&&data[0])upsertReply(data[0])}
    }catch(_){fails++}
  }
  SESSION.log=[];AS.err=false;
  if(fails)toast(`${fails} change${fails===1?"":"s"} couldn't be undone — check your connection`);else toast("Changes discarded");
  closeViewer();
}

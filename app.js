const $=id=>document.getElementById(id);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const zl=g=>(g/100).toLocaleString("pl-PL",{minimumFractionDigits:2,maximumFractionDigits:2})+" zł";
const gr=v=>{const n=Number(String(v).replace(/\s/g,"").replace(",","."));return Number.isFinite(n)?Math.round(n*100):0};
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s));
const sum=r=>r.items.reduce((a,i)=>a+i.g,0);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
let receipts=load("receipts",[]),learned=load("learned",{}),draft=null;
let mode="d",cursor=today().slice(0,7),picked=null;
const COLORS=["#2f6fe0","#e07b24","#1f9d78","#b650b0","#c9a000","#8a94a3"];
const persist=()=>{try{localStorage.setItem("receipts",JSON.stringify(receipts));localStorage.setItem("learned",JSON.stringify(learned));return true}catch{return false}};
navigator.storage?.persist?.();
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");

/* wykresy */
const year=()=>cursor.slice(0,4);
function buckets(){
  if(mode==="d"){const [y,m]=cursor.split("-").map(Number);return Array.from({length:new Date(y,m,0).getDate()},(_,i)=>{const d=String(i+1).padStart(2,"0");return{key:`${cursor}-${d}`,label:(i%5===0)?String(i+1):"",name:`${d}.${cursor.slice(5)}.${y}`}})}
  if(mode==="m")return Array.from({length:12},(_,i)=>{const d=new Date(+year(),i,1);return{key:`${year()}-${String(i+1).padStart(2,"0")}`,label:d.toLocaleDateString("pl-PL",{month:"short"}),name:d.toLocaleDateString("pl-PL",{month:"long",year:"numeric"})}});
  const ys=receipts.map(r=>+r.date.slice(0,4)).concat(+today().slice(0,4));
  const a=Math.min(...ys),b=Math.max(...ys);return Array.from({length:b-a+1},(_,i)=>({key:String(a+i),label:String(a+i),name:String(a+i)}));
}
function group(rows,keyOf){const o=Object.create(null);rows.forEach(x=>o[keyOf(x)]=(o[keyOf(x)]||0)+x.g);return Object.entries(o).sort((a,b)=>b[1]-a[1])}
function bars(box,data){
  const max=Math.max(1,...data.map(d=>d[1])),all=data.reduce((a,d)=>a+d[1],0);
  box.replaceChildren(...data.map(([n,g])=>{const f=el("i");f.style.width=Math.max(0,g/max*100)+"%";
    return el("div",{},el("div",{className:"row"},el("span",{className:"grow"},n),el("span",{className:"num"},zl(g)+(all>0?` · ${Math.round(g/all*100)}%`:""))),el("div",{className:"bar"},f))}));
  if(!data.length)box.append(el("div",{className:"mut"},"Brak wydatków w tym okresie."));
}
function options(sel,first,values){const v=sel.value;sel.replaceChildren(el("option",{value:""},first),...values.map(x=>el("option",{value:x},x)));sel.value=values.includes(v)?v:""}
function render(){
  options($("fCat"),"Wszystkie kategorie",CATS);
  options($("fStore"),"Wszystkie sklepy",[...new Set(receipts.map(r=>r.store))].sort());
  const fc=$("fCat").value,fs=$("fStore").value,bs=buckets();
  document.querySelectorAll("#modes button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.m===mode));
  $("nav").hidden=mode==="y";
  $("period").textContent=mode==="d"?new Date(cursor+"-01T12:00").toLocaleDateString("pl-PL",{month:"long",year:"numeric"}):year();
  const rows=receipts.filter(r=>!fs||r.store===fs).flatMap(r=>r.items.filter(i=>!fc||i.cat===fc).map(i=>({...i,date:r.date,store:r.store,r})));
  const inView=rows.filter(x=>bs.some(b=>x.date.startsWith(b.key)));
  const top=group(inView,x=>x.cat).slice(0,5).map(c=>c[0]);
  const segs=bs.map(b=>{const s=[0,0,0,0,0,0];inView.filter(x=>x.date.startsWith(b.key)).forEach(x=>{const i=top.indexOf(x.cat);s[i<0?5:i]+=x.g});return s.map(v=>Math.max(0,v))});
  const max=Math.max(1,...segs.map(s=>s.reduce((a,b)=>a+b,0)));
  $("chart").replaceChildren(...bs.map((b,n)=>{
    const btn=el("button",{title:b.name,ariaLabel:`${b.name}: ${zl(segs[n].reduce((a,c)=>a+c,0))}`,onclick:()=>{picked=picked===b.key?null:b.key;render()}});
    btn.setAttribute("aria-pressed",picked===b.key);
    segs[n].forEach((v,i)=>{if(v){const s=el("span");s.style.height=v/max*170+"px";s.style.background=COLORS[i];btn.append(s)}});
    btn.append(el("small",{},b.label));return btn}));
  const names=[...top];if(segs.some(s=>s[5]))names[5]="Pozostałe";
  $("legend").replaceChildren(...names.map((n,i)=>{const d=el("i",{className:"dot"});d.style.background=COLORS[i];return el("span",{},d,n)}).filter(Boolean));
  const sel=picked?inView.filter(x=>x.date.startsWith(picked)):inView;
  $("scope").textContent=picked?bs.find(b=>b.key===picked)?.name+" (dotknij słupka ponownie, aby zobaczyć całość)":"Cały widoczny okres. Dotknij słupka, aby zawęzić.";
  $("total").textContent=zl(sel.reduce((a,x)=>a+x.g,0));
  bars($("cats"),group(sel,x=>x.cat));bars($("stores"),group(sel,x=>x.store));
  const list=[...new Set(sel.map(x=>x.r))].sort((a,b)=>b.date.localeCompare(a.date));
  $("list").replaceChildren(...list.slice(0,100).map(r=>{
    const del=el("button",{textContent:"Usuń"});
    del.onclick=()=>{if(!del.dataset.sure){del.dataset.sure=1;del.textContent="Na pewno usunąć?";return}receipts=receipts.filter(x=>x!==r);persist();render()};
    return el("details",{},el("summary",{},el("span",{className:"grow"},`${r.date} · ${r.store}`),el("span",{className:"num"},zl(sum(r)))),
      ...r.items.map(i=>el("div",{className:"row mut"},el("span",{className:"grow"},`${i.name} (${i.cat})`),el("span",{className:"num"},zl(i.g)))),
      el("div",{className:"row"},el("button",{textContent:"Popraw",onclick:()=>openDraft(structuredClone(r))}),del))}));
  if(!list.length)$("list").append(el("div",{className:"mut"},"Brak paragonów."));
  if(list.length>100)$("list").append(el("div",{className:"mut"},"Pokazuję 100 najnowszych. Dotknij słupka, aby zawęzić."));
}
document.querySelectorAll("#modes button").forEach(b=>b.onclick=()=>{mode=b.dataset.m;picked=null;render()});
function move(n){let [y,m]=cursor.split("-").map(Number);const t=y*12+m-1+(mode==="d"?n:n*12);cursor=Math.floor(t/12)+"-"+String(t%12+1).padStart(2,"0");picked=null;render()}
$("prev").onclick=()=>move(-1);$("next").onclick=()=>move(1);
$("fCat").onchange=$("fStore").onchange=render;

/* formularz */
function openDraft(d){draft=d;drawDraft();$("draft").hidden=false;$("draft").scrollIntoView({behavior:"smooth"})}
function closeDraft(){draft=null;$("draft").hidden=true}
function drawDraft(){
  const info=el("div");
  const check=()=>{const s=sum(draft);info.replaceChildren(el("div",{},"Suma pozycji: "+zl(s)));
    const diff=draft.paid!=null?draft.paid-s:0;
    if(diff)info.append(el("div",{className:"warn"},`Na paragonie jest ${zl(draft.paid)}, różnica ${zl(diff)}. Sprawdź pozycje.`),
      el("button",{textContent:"Dodaj różnicę jako pozycję",onclick:()=>{draft.items.push({name:"Różnica",g:diff,cat:"Inne"});drawDraft()}}));
    if(receipts.some(r=>r.id!==draft.id&&r.date===draft.date&&sum(r)===s))info.append(el("div",{className:"warn"},"Masz już wydatek z tą datą i kwotą."))};
  const rows=draft.items.map((i,n)=>{
    const s=el("select",{ariaLabel:"Kategoria",onchange:e=>{i.cat=e.target.value;i.touched=true}},...CATS.map(c=>el("option",{value:c},c)));s.value=i.cat;
    return el("div",{className:"item"},el("input",{value:i.name,placeholder:"Nazwa",ariaLabel:"Nazwa",oninput:e=>i.name=e.target.value}),
      el("input",{value:i.g?(i.g/100).toFixed(2).replace(".",","):"",placeholder:"0,00",ariaLabel:"Cena",inputMode:"decimal",oninput:e=>{i.g=gr(e.target.value);check()}}),
      s,el("button",{textContent:"Usuń",onclick:()=>{draft.items.splice(n,1);drawDraft()}}))});
  const save=()=>{
    const items=draft.items.filter(i=>i.g).map(i=>{const name=i.name.trim()||"Pozycja";if(i.touched)learned[plain(name)]=i.cat;return{name,g:i.g,cat:i.cat}});
    if(!items.length||!validDate(draft.date)){info.append(el("div",{className:"warn"},"Podaj datę i co najmniej jedną pozycję z ceną."));return}
    const r={id:draft.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6),store:draft.store.trim()||"Wydatek",date:draft.date,paid:draft.paid??null,items};
    const before=receipts;receipts=receipts.filter(x=>x.id!==r.id).concat(r);
    if(!persist()){receipts=before;info.append(el("div",{className:"warn"},"Brak miejsca w pamięci przeglądarki. Nie zapisano."));return}
    cursor=r.date.slice(0,7);picked=null;closeDraft();render()};
  check();
  $("draft").replaceChildren(el("h2",{},"Sprawdź przed zapisem"),
    el("div",{className:"row"},el("input",{className:"grow",value:draft.store,placeholder:"Sklep",ariaLabel:"Sklep",oninput:e=>draft.store=e.target.value}),
      el("input",{type:"date",value:draft.date,ariaLabel:"Data",onchange:e=>{draft.date=e.target.value;check()}})),
    ...rows,el("button",{textContent:"Dodaj pozycję",onclick:()=>{draft.items.push({name:"",g:0,cat:"Inne"});drawDraft()}}),info,
    el("div",{className:"row"},el("button",{className:"primary",textContent:"Zapisz",onclick:save}),el("button",{textContent:"Anuluj",onclick:closeDraft})),
    draft.raw?el("details",{},el("summary",{},"Odczytany tekst"),el("pre",{},draft.raw)):"");
}
$("manual").onclick=()=>openDraft({store:"",date:today(),paid:null,items:[{name:"",g:0,cat:"Inne"}]});

/* OCR na telefonie */
async function prepare(file){
  const img=await createImageBitmap(file,{imageOrientation:"from-image"});
  const k=Math.min(2,1600/img.width,Math.sqrt(8e6/(img.width*img.height)));
  const c=el("canvas",{width:Math.round(img.width*k),height:Math.round(img.height*k)}),x=c.getContext("2d");
  x.drawImage(img,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height),p=d.data,w=c.width,h=c.height,W=w+1;
  const gray=new Uint8Array(w*h),I=new Float64Array(W*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let i=0;i<w;i++){const n=y*w+i,v=(p[n*4]*3+p[n*4+1]*6+p[n*4+2])/10;gray[n]=v;row+=gray[n];I[(y+1)*W+i+1]=I[y*W+i+1]+row}}
  /* próg adaptacyjny: radzi sobie z cieniem na paragonie */
  const R=20;
  for(let y=0;y<h;y++)for(let i=0;i<w;i++){const a=Math.max(0,i-R),b=Math.min(w,i+R),t=Math.max(0,y-R),u=Math.min(h,y+R);
    const mean=(I[u*W+b]-I[t*W+b]-I[u*W+a]+I[t*W+a])/((b-a)*(u-t)),n=y*w+i,v=gray[n]<mean*0.88?0:255;p[n*4]=p[n*4+1]=p[n*4+2]=v}
  x.putImageData(d,0,0);return c;
}
let lib;
const loadOcr=()=>lib||=new Promise((ok,no)=>{if(window.Tesseract)return ok();const s=el("script",{src:"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",crossOrigin:"anonymous"});s.onload=ok;s.onerror=()=>{lib=null;s.remove();no(new Error("net"))};document.head.append(s)});
async function scan(e){
  const files=[...e.target.files];e.target.value="";if(!files.length)return;
  const st=$("status");st.className="";st.textContent="Przygotowuję odczyt (za pierwszym razem pobiera silnik, potrzebny internet)…";
  $("cam").disabled=$("gal").disabled=true;let worker;
  try{
    await loadOcr();
    worker=await Tesseract.createWorker("pol",1,{logger:m=>{if(m.status==="recognizing text")st.textContent=`Czytam paragon… ${Math.round(m.progress*100)}%`}});
    await worker.setParameters({tessedit_pageseg_mode:"4",preserve_interword_spaces:"1"});
    let text="";for(const f of files)text+=(await worker.recognize(await prepare(f))).data.text+"\n";
    const r=parseReceipt(text,learned);
    st.textContent=r.items.length?(r.date?"":"Nie odczytałem daty, wstawiłem dzisiejszą."):"Nie rozpoznałem pozycji. Wpisz je ręcznie albo zrób ostrzejsze zdjęcie.";
    openDraft({store:r.store,date:validDate(r.date)?r.date:today(),paid:r.paid,raw:text,items:r.items.length?r.items:[{name:"",g:r.paid||0,cat:"Inne"}]});
  }catch(err){st.className="warn";st.textContent="Odczyt się nie udał. Przy pierwszym użyciu włącz internet i spróbuj ponownie."}
  finally{await worker?.terminate();$("cam").disabled=$("gal").disabled=false}
}
$("cam").onchange=$("gal").onchange=scan;

/* kopia i eksport */
function download(name,data,type){const a=el("a",{href:URL.createObjectURL(new Blob([data],{type})),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$("backup").onclick=()=>download(`paragony-${today()}.json`,JSON.stringify({receipts,learned}),"application/json");
$("csv").onclick=()=>{const q=s=>{s=String(s);if(/^[=+@\t\r]|^-(?!\d)/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
  const l=[["Data","Sklep","Pozycja","Kategoria","Kwota"]];receipts.forEach(r=>r.items.forEach(i=>l.push([r.date,r.store,i.name,i.cat,(i.g/100).toFixed(2).replace(".",",")])));
  download(`wydatki-${today()}.csv`,"﻿"+l.map(r=>r.map(q).join(";")).join("\r\n"),"text/csv")};
$("restore").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{const d=JSON.parse(await f.text());
    const good=d.receipts.filter(r=>r.id&&validDate(r.date)&&typeof r.store==="string"&&Array.isArray(r.items)&&r.items.every(i=>Number.isFinite(i.g)));
    const map=new Map(receipts.map(r=>[r.id,r]));good.forEach(r=>map.set(r.id,r));receipts=[...map.values()];Object.assign(learned,d.learned);
    if(!persist())throw 0;render();$("bstatus").textContent=`Wczytano paragonów: ${good.length}.`}
  catch{$("bstatus").textContent="To nie jest poprawny plik kopii."}};
render();

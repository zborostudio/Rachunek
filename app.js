const $=id=>document.getElementById(id);
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const zl=g=>(g/100).toLocaleString("pl-PL",{minimumFractionDigits:2,maximumFractionDigits:2})+" zł";
const gr=v=>{const n=Number(String(v).replace(/\s/g,"").replace(",","."));return Number.isFinite(n)?Math.round(n*100):0};
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const validDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s));
const sum=r=>r.items.reduce((a,i)=>a+i.g,0);
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
let names=load("names",{}),receipts=load("receipts",[]),learned=load("learned",{}),draft=null;
let shops=load("shops",{}),budgets=load("budgets",{});
function migrate(){
  const fix=(cat,name)=>cat!=="Chemia i kosmetyki"?cat:guessCat(name,"",{})==="Higiena i kosmetyki"?"Higiena i kosmetyki":"Chemia domowa";
  receipts.forEach(r=>r.items.forEach(i=>i.cat=fix(i.cat,i.name)));
  /* wcześniej zapisane znicze i kaucje trafiają do nowych kategorii */
  if(!load("migrated",0)){
    receipts.forEach(r=>r.items.forEach(i=>{const c=guessCat(i.name,"",{});if(c==="Kaucja"||c==="Znicze i cmentarz")i.cat=c}));
    for(const k in learned){const c=guessCat(k,"",{});if(c==="Kaucja"||c==="Znicze i cmentarz")learned[k]=c}
    try{localStorage.setItem("receipts",JSON.stringify(receipts));localStorage.setItem("learned",JSON.stringify(learned));localStorage.setItem("migrated","1")}catch{}
  }
  for(const k in learned)learned[k]=fix(learned[k],k);
}
migrate();
let showAll=false,mode="d",cursor=today().slice(0,7),picked=null;
const COLORS=["#2f6fe0","#e07b24","#1f9d78","#b650b0","#c9a000","#8a94a3"];
const persist=()=>{try{localStorage.setItem("receipts",JSON.stringify(receipts));localStorage.setItem("learned",JSON.stringify(learned));localStorage.setItem("names",JSON.stringify(names));localStorage.setItem("shops",JSON.stringify(shops));localStorage.setItem("budgets",JSON.stringify(budgets));return true}catch{return false}};
navigator.storage?.persist?.();
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");

/* NIP sprzedawcy z odczytanego tekstu: po nim rozpoznaję sklep następnym razem */
const nipOf=text=>{const m=String(text||"").match(/N[I1l|]P\W{0,4}(\d(?:[- ]?\d){9})(?!\d)/i);return m?m[1].replace(/\D/g,""):null};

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
  const list=(showAll?[...receipts]:[...new Set(sel.map(x=>x.r))]).sort((a,b)=>b.date.localeCompare(a.date));
  $("list").replaceChildren(...list.slice(0,100).map(r=>{
    const del=el("button",{textContent:"Usuń"});
    del.onclick=()=>{if(!del.dataset.sure){del.dataset.sure=1;del.textContent="Na pewno usunąć?";return}receipts=receipts.filter(x=>x!==r);persist();render()};
    const twin=receipts.some(o=>o!==r&&o.date===r.date&&sum(o)===sum(r));
    return el("div",{className:"receipt"},el("details",{},el("summary",{},el("span",{className:"grow"},`${r.date} · ${r.store}`,twin?el("span",{className:"warn"}," · możliwy duplikat"):""),el("span",{className:"num"},zl(sum(r)))),
      ...r.items.map(i=>el("div",{className:"row mut"},el("span",{className:"grow"},`${i.name} (${i.cat})`),el("span",{className:"num"},zl(i.g))))),el("div",{className:"col"},el("button",{textContent:"Edytuj",onclick:()=>editReceipt(r)}),del))}));
  if(!list.length)$("list").append(el("div",{className:"mut"},"Brak paragonów."));
  if(list.length>100)$("list").append(el("div",{className:"mut"},"Pokazuję 100 najnowszych. Dotknij słupka, aby zawęzić."));
}
document.querySelectorAll("#modes button").forEach(b=>b.onclick=()=>{mode=b.dataset.m;picked=null;render()});
function move(n){let [y,m]=cursor.split("-").map(Number);const t=y*12+m-1+(mode==="d"?n:n*12);cursor=Math.floor(t/12)+"-"+String(t%12+1).padStart(2,"0");picked=null;render()}
$("prev").onclick=()=>move(-1);$("next").onclick=()=>move(1);
$("fCat").onchange=$("fStore").onchange=render;
$("all").onclick=()=>{showAll=!showAll;$("all").textContent=showAll?"Pokaż tylko wybrany okres":"Pokaż wszystkie paragony";render()};

/* formularz */
function editReceipt(r){const d=structuredClone(r);d.items.forEach(i=>{if(!/^(różnica|pozycja)$/i.test(i.name))i.read=i.name});openDraft(d)}
function openDraft(d){draft=d;drawDraft();$("draft").hidden=false;$("draft").scrollIntoView({behavior:"smooth"})}
function closeDraft(){draft=null;$("draft").hidden=true}
function drawDraft(){
  const info=el("div");
  const check=()=>{const s=sum(draft);info.replaceChildren(el("div",{},"Suma pozycji: "+zl(s)));
    const diff=draft.paid!=null?draft.paid-s:0;
    if(draft.paid==null)info.append(el("div",{className:"warn"},"Nie sprawdzono: wpisz sumę z paragonu w polu wyżej."));
    else if(!diff)info.append(el("div",{},"✓ Zgadza się z sumą na dokumencie."));
    if(diff)info.append(el("div",{className:"warn"},`✗ Nie zgadza się: na dokumencie ${zl(draft.paid)}, różnica ${zl(diff)}.`),
      el("button",{textContent:"Dodaj różnicę jako pozycję",onclick:()=>{draft.items.push({name:"Różnica",g:diff,cat:"Inne"});drawDraft()}}));
    for(const f of findFixes(draft,draft.raw||"",new Date()))
      info.append(el("button",{textContent:"Asystent: "+f.label,onclick:()=>{f.run(draft);drawDraft()}}));
    if(receipts.some(r=>r.id!==draft.id&&r.date===draft.date&&sum(r)===s))info.append(el("div",{className:"warn"},"Masz już wydatek z tą datą i kwotą."))};
  const move=(n,to)=>{const [x]=draft.items.splice(n,1);draft.items.splice(to,0,x);drawDraft();
    $("draft").querySelectorAll(".item")[to].querySelector(`[data-dir="${to<n?"up":"down"}"]`).focus({preventScroll:true})};
  const rows=draft.items.map((i,n)=>{
    const s=el("select",{ariaLabel:"Kategoria",onchange:e=>{i.cat=e.target.value;i.touched=true}},...CATS.map(c=>el("option",{value:c},c)));s.value=i.cat;
    const up=el("button",{textContent:"↑",ariaLabel:"Przesuń wyżej",disabled:!n,onclick:()=>move(n,n-1)});up.dataset.dir="up";
    const down=el("button",{textContent:"↓",ariaLabel:"Przesuń niżej",disabled:n===draft.items.length-1,onclick:()=>move(n,n+1)});down.dataset.dir="down";
    return el("div",{className:"item"},
      el("div",{className:"row tools"},el("strong",{className:"grow"},`${n+1}.`,i.check?el("span",{className:"warn"}," ⚠ sprawdź cenę"):""),up,down,
        el("button",{textContent:"+ pod",ariaLabel:"Wstaw pozycję poniżej",onclick:()=>{draft.items.splice(n+1,0,{name:"",g:0,cat:i.cat});drawDraft()}}),
        el("button",{textContent:"Usuń",onclick:()=>{draft.items.splice(n,1);drawDraft()}})),
      el("input",{value:i.name,placeholder:"Nazwa",ariaLabel:"Nazwa",oninput:e=>i.name=e.target.value}),
      el("input",{value:i.g?(i.g/100).toFixed(2).replace(".",","):"",placeholder:"0,00",ariaLabel:"Cena",inputMode:"decimal",oninput:e=>{i.g=gr(e.target.value);i.check=false;check()}}),
      s)});
  const viewer=draft.preview?.length?el("div",{className:"viewer",hidden:!draft.show},...draft.preview.map((src,n)=>el("img",{src,alt:`Dokument, strona ${n+1}`}))):"";
  const toggle=viewer?el("button",{textContent:draft.show?"Ukryj dokument":"Pokaż dokument",onclick:()=>{draft.show=!draft.show;viewer.hidden=!draft.show;toggle.textContent=draft.show?"Ukryj dokument":"Pokaż dokument"}}):"";
  const save=()=>{
    if(!draft.dupOk&&receipts.some(r=>r.id!==draft.id&&r.date===draft.date&&sum(r)===sum(draft))){
      draft.dupOk=true;info.append(el("div",{className:"warn"},"Ten paragon chyba już jest zapisany (ta sama data i kwota). Dotknij „Zapisz” jeszcze raz, jeśli to inny zakup."));
      info.scrollIntoView({block:"center",behavior:"smooth"});return}
    const items=draft.items.filter(i=>i.g).map(i=>{const name=i.name.trim()||"Pozycja";if(i.read&&name!==i.read)names[plain(i.read)]=name;if(i.touched)learned[plain(name)]=i.cat;return{name,g:i.g,cat:i.cat}});
    if(!items.length||!validDate(draft.date)){info.append(el("div",{className:"warn"},"Podaj datę i co najmniej jedną pozycję z ceną."));return}
    const r={id:draft.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6),store:draft.store.trim()||"Wydatek",date:draft.date,paid:draft.paid??null,items};
    const before=receipts;receipts=receipts.filter(x=>x.id!==r.id).concat(r);
    if(!persist()){receipts=before;info.append(el("div",{className:"warn"},"Brak miejsca w pamięci przeglądarki. Nie zapisano."));return}
    const nip=nipOf(draft.raw);if(nip&&r.store!=="Wydatek"&&r.store!==draft.readStore){shops[nip]=r.store;persist()}
    const month=aMonth(+r.date.slice(0,4),+r.date.slice(5,7)-1),rows=aRows(receipts);
    $("status").className="";$("status").textContent=[`Zapisane. ${month.name}: ${zl(aSum(aIn(rows,month)))}.`,...aBudgets(rows,budgets,month)].join(" ");
    cursor=r.date.slice(0,7);picked=null;closeDraft();render()};
  check();
  const ready=draft.paid!=null&&sum(draft)===draft.paid&&!draft.items.some(i=>i.check);
  const report=draft.notes?.length?el("div",{className:"col"},el("strong",{},"Asystent poprawił odczyt:"),...draft.notes.map(n=>el("div",{},n)),
    el("button",{textContent:"Cofnij te poprawki",onclick:()=>{Object.assign(draft,draft.before);draft.notes=[];drawDraft()}})):"";
  $("draft").replaceChildren(el("h2",{},draft.id?(ready?"Edycja paragonu · ✓ suma się zgadza":"Edycja paragonu"):ready?"✓ Suma się zgadza":"Sprawdź przed zapisem"),report,
    ready?el("button",{className:"primary",textContent:`Zapisz ${zl(draft.paid)}`,onclick:save}):"",toggle,viewer,
    el("div",{className:"row"},el("input",{className:"grow",value:draft.store,placeholder:"Sklep",ariaLabel:"Sklep",oninput:e=>draft.store=e.target.value}),
      el("input",{type:"date",value:draft.date,ariaLabel:"Data",onchange:e=>{draft.date=e.target.value;check()}})),
    el("label",{className:"row"},el("span",{className:"grow"},"Suma na dokumencie"),el("input",{value:draft.paid!=null?(draft.paid/100).toFixed(2).replace(".",","):"",inputMode:"decimal",placeholder:"0,00",oninput:e=>{draft.paid=e.target.value.trim()?gr(e.target.value):null;check()}})),
    ...rows,el("button",{textContent:"Dodaj pozycję",onclick:()=>{draft.items.push({name:"",g:0,cat:"Inne"});drawDraft()}}),info,
    el("div",{className:"row"},el("button",{className:"primary",textContent:"Zapisz",onclick:save}),el("button",{textContent:"Anuluj",onclick:closeDraft})),
    draft.raw?el("details",{},el("summary",{},"Odczytany tekst"),el("pre",{},draft.raw)):"");
}
$("manual").onclick=()=>openDraft({store:"",date:today(),paid:null,items:[{name:"",g:0,cat:"Inne"}]});

/* OCR i PDF na telefonie */
/* przycina ciemne tło wokół paragonu */
function paperBox(src){
  const k=300/src.width,c=el("canvas",{width:300,height:Math.max(1,Math.round(src.height*k))}),x=c.getContext("2d");
  x.drawImage(src,0,0,c.width,c.height);
  const p=x.getImageData(0,0,c.width,c.height).data,g=[],hist=Array(256).fill(0);
  for(let i=0;i<p.length;i+=4){const v=(p[i]*3+p[i+1]*6+p[i+2])/10|0;g.push(v);hist[v]++}
  let total=g.length,all=hist.reduce((a,n,v)=>a+n*v,0),wb=0,sb=0,best=0,t=128;
  for(let v=0;v<256;v++){wb+=hist[v];sb+=hist[v]*v;if(!wb||wb===total)continue;const d=sb/wb-(all-sb)/(total-wb),q=wb*(total-wb)*d*d;if(q>best){best=q;t=v}}
  const range=(len,other,at)=>{let a=-1,b=-1,s=-1;for(let i=0;i<=len;i++){let n=0;if(i<len)for(let j=0;j<other;j++)if(g[at(i,j)]>t)n++;
    if(i<len&&n/other>0.3){if(s<0)s=i}else if(s>=0){if(i-s>len*0.03){if(a<0)a=s;b=i}s=-1}}
    return b-a>len*0.3?[Math.max(0,a-4)/len,Math.min(len,b+4)/len]:[0,1]};
  const [l,r]=range(c.width,c.height,(i,j)=>j*c.width+i),[u,d]=range(c.height,c.width,(i,j)=>i*c.width+j);
  return [l*src.width,u*src.height,(r-l)*src.width,(d-u)*src.height];
}
/* kąt przechyłu: przy dobrym kącie wiersze tekstu dają najostrzejszy profil */
function skew(src){
  const w=500,h=Math.round(src.height*w/src.width),c=el("canvas",{width:w,height:h}),x=c.getContext("2d");
  x.drawImage(src,0,0,w,h);
  const p=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h),pts=[];
  for(let i=0;i<w*h;i++)g[i]=(p[i*4]*3+p[i*4+1]*6+p[i*4+2])/10;
  for(let y=4;y<h-4;y++)for(let i=4;i<w-4;i++){const n=y*w+i;
    if(g[n]<(g[n-4]+g[n+4]+g[n-4*w]+g[n+4*w])/4-25)pts.push(i,y)}
  if(pts.length<400)return 0;
  const sharp=deg=>{const t=Math.tan(deg*Math.PI/180),bins=new Float64Array(h+2*w);
    for(let k=0;k<pts.length;k+=2)bins[Math.round(pts[k+1]-pts[k]*t)+w]++;
    let s=0;for(const v of bins)s+=v*v;return s};
  let best=0,top=sharp(0);const flat=top;
  for(let d=-10;d<=10;d+=0.25){const s=sharp(d);if(s>top){top=s;best=d}}
  return top>flat*1.05?best:0;
}
/* znajduje kartkę (największa jasna plama) i prostuje ją z perspektywy */
function findPaper(src){
  const w=300,h=Math.round(src.height*w/src.width),c=el("canvas",{width:w,height:h}),x=c.getContext("2d");
  x.drawImage(src,0,0,w,h);
  const p=x.getImageData(0,0,w,h).data,g=new Uint8Array(w*h),hist=Array(256).fill(0);
  for(let i=0;i<w*h;i++){g[i]=(p[i*4]*3+p[i*4+1]*6+p[i*4+2])/10;hist[g[i]]++}
  let all=hist.reduce((a,n,v)=>a+n*v,0),wb=0,sb=0,best=0,t=128;
  for(let v=0;v<256;v++){wb+=hist[v];sb+=hist[v]*v;if(!wb||wb===w*h)continue;const d=sb/wb-(all-sb)/(w*h-wb),q=wb*(w*h-wb)*d*d;if(q>best){best=q;t=v}}
  const seen=new Uint8Array(w*h);let top=[];
  for(let s=0;s<w*h;s++){
    if(seen[s]||g[s]<=t)continue;
    const area=[s];seen[s]=1;
    for(let k=0;k<area.length;k++){const n=area[k],i=n%w;
      for(const m of [i?n-1:-1,i<w-1?n+1:-1,n-w,n+w])if(m>=0&&m<w*h&&!seen[m]&&g[m]>t){seen[m]=1;area.push(m)}}
    if(area.length>top.length)top=area;
  }
  if(top.length<w*h*0.15||top.length>w*h*0.9)return null;
  /* druga duża jasna plama (np. dwie strony na zrzucie): nie wolno jej obciąć */
  const bright=hist.reduce((a,n,v)=>a+(v>t?n:0),0);
  if(top.length<bright*0.85)return null;
  /* rogi: skrajne punkty po przekątnych */
  const pick=f=>{let b=null,v=-Infinity;for(const n of top){const q=[n%w,n/w|0],s=f(q[0],q[1]);if(s>v){v=s;b=q}}return b};
  const q=[pick((a,b)=>-a-b),pick((a,b)=>a-b),pick((a,b)=>a+b),pick((a,b)=>b-a)];
  const size=Math.abs(q.reduce((a,[x1,y1],i)=>{const [x2,y2]=q[(i+1)%4];return a+x1*y2-x2*y1},0))/2;
  if(!size||top.length/size<0.75||top.length/size>1.15)return null;
  /* kartka już stoi prosto: nie ma czego prostować */
  const [tl,tr,br,bl]=q,off=Math.max(Math.abs(tl[1]-tr[1]),Math.abs(bl[1]-br[1]),Math.abs(tl[0]-bl[0]),Math.abs(tr[0]-br[0]));
  if(off<w*0.015)return null;
  const k=src.width/w;return q.map(([a,b])=>[a*k,b*k]);
}
function flatten(src){
  const q=findPaper(src);if(!q)return null;
  const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),[tl,tr,br,bl]=q;
  let W=Math.max(len(tl,tr),len(bl,br)),H=Math.max(len(tl,bl),len(tr,br));
  const k=Math.min(1700/W,Math.sqrt(7e6/(W*H)));W=Math.round(W*k);H=Math.round(H*k);
  /* homografia: z prostokąta wyniku na czworokąt kartki */
  const dx1=tr[0]-br[0],dx2=bl[0]-br[0],dx3=tl[0]-tr[0]+br[0]-bl[0],dy1=tr[1]-br[1],dy2=bl[1]-br[1],dy3=tl[1]-tr[1]+br[1]-bl[1];
  const den=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
  const a=tr[0]-tl[0]+g*tr[0],b=bl[0]-tl[0]+h*bl[0],d=tr[1]-tl[1]+g*tr[1],e=bl[1]-tl[1]+h*bl[1];
  const sw=src.width,sh=src.height,s=src.getContext("2d").getImageData(0,0,sw,sh).data;
  const out=el("canvas",{width:W,height:H}),ctx=out.getContext("2d"),img=ctx.createImageData(W,H),o=img.data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const u=x/W,v=y/H,z=g*u+h*v+1,px=Math.max(0,Math.min(sw-1.001,(a*u+b*v+tl[0])/z)),py=Math.max(0,Math.min(sh-1.001,(d*u+e*v+tl[1])/z));
    const ix=px|0,iy=py|0,fx=px-ix,fy=py-iy,n=(iy*sw+ix)*4,m=n+sw*4,at=(y*W+x)*4;
    for(let ch=0;ch<3;ch++)o[at+ch]=(s[n+ch]*(1-fx)+s[n+4+ch]*fx)*(1-fy)+(s[m+ch]*(1-fx)+s[m+4+ch]*fx)*fy;
    o[at+3]=255;
  }
  ctx.putImageData(img,0,0);out.noCrop=true;return out;
}
async function loadPhoto(file){
  const bmp=await createImageBitmap(file,{imageOrientation:"from-image"});
  const k=Math.min(1,2000/bmp.width,Math.sqrt(8e6/(bmp.width*bmp.height)));
  const c=el("canvas",{width:Math.round(bmp.width*k),height:Math.round(bmp.height*k)});
  c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);bmp.close?.();
  const flat=flatten(c);
  return flat?straighten(flat):straighten(c);
}
function straighten(img){
  const deg=skew(img);if(Math.abs(deg)<0.4)return img;
  const c=el("canvas",{width:img.width,height:img.height}),x=c.getContext("2d");
  x.fillStyle="#000";x.fillRect(0,0,c.width,c.height);
  c.noCrop=img.noCrop;x.translate(c.width/2,c.height/2);x.rotate(-deg*Math.PI/180);x.drawImage(img,-img.width/2,-img.height/2);
  return c;
}
function prepare(img,binary,big){
  const [sx,sy,sw,sh]=img.noCrop?[0,0,img.width,img.height]:paperBox(img);
  const k=Math.min(big?3.5:2.5,(big?2600:1800)/sw,Math.sqrt((big?1.2e7:9e6)/(sw*sh)));
  const c=el("canvas",{width:Math.round(sw*k),height:Math.round(sh*k)}),x=c.getContext("2d");
  x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height),p=d.data,w=c.width,h=c.height,W=w+1;
  const gray=new Uint8Array(w*h),I=new Float64Array(W*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let i=0;i<w;i++){const n=y*w+i;gray[n]=(p[n*4]*3+p[n*4+1]*6+p[n*4+2])/10;row+=gray[n];I[(y+1)*W+i+1]=I[y*W+i+1]+row}}
  const R=24;
  for(let y=0;y<h;y++)for(let i=0;i<w;i++){const a=Math.max(0,i-R),b=Math.min(w,i+R),t=Math.max(0,y-R),u=Math.min(h,y+R);
    const mean=(I[u*W+b]-I[t*W+b]-I[u*W+a]+I[t*W+a])/((b-a)*(u-t)),n=y*w+i;
    /* binary: czerń/biel; inaczej szarość z wyrównanym światłem (lepsza dla bladego druku) */
    const v=binary?(gray[n]<mean*0.88?0:255):Math.max(0,Math.min(255,255-(mean*0.97-gray[n])*3));
    p[n*4]=p[n*4+1]=p[n*4+2]=v}
  x.putImageData(d,0,0);return c;
}
const libs={};
const loadScript=src=>libs[src]||=new Promise((ok,no)=>{const s=el("script",{src,crossOrigin:"anonymous"});s.onload=ok;s.onerror=()=>{delete libs[src];s.remove();no(new Error("net"))};document.head.append(s)});
const CDN="https://cdn.jsdelivr.net/npm/";
async function startOcr(){
  if(!window.Tesseract)await loadScript(CDN+"tesseract.js@5.1.1/dist/tesseract.min.js");
  const w=await Tesseract.createWorker("pol",1);
  await w.setParameters({preserve_interword_spaces:"1",user_defined_dpi:"300"});
  return w;
}
/* Tnie stronę na pojedyncze linijki druku. Silnik czytający całą stronę potrafi
   pominąć wiersz (np. z uciętymi literami), więc każdy pas z drukiem czytamy osobno. */
function textBands(bin,sparse=false){
  const w=bin.width,h=bin.height,p=bin.getContext("2d").getImageData(0,0,w,h).data;
  const col=new Uint32Array(w);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p[(y*w+x)*4]<128)col[x]++;
  /* kolumny prawie całe ciemne to tło lub krawędź, nie druk */
  const use=[];for(let x=0;x<w;x++)if(col[x]<h*0.4)use.push(x);
  const cnt=[];
  for(let y=0;y<h;y++){let n=0;for(const x of use)if(p[(y*w+x)*4]<128)n++;cnt.push(n)}
  /* szum (ziarno papieru) daje ciemne punkty w każdym wierszu, więc próg zależy od tego, jak gęsty jest prawdziwy druk */
  const p90=[...cnt].sort((a,b)=>a-b)[Math.floor(h*0.9)],thr=sparse?Math.max(3,w*0.003,p90*0.12):Math.max(3,w*0.003);
  const ink=cnt.map(n=>n>thr&&n<w*0.6);
  const bands=[];let start=-1,gap=0;
  for(let y=0;y<=h;y++){
    if(y<h&&ink[y]){if(start<0)start=y;gap=0}
    else if(start>=0&&(++gap>2||y===h)){const end=y-gap+1;if(end-start>=10)bands.push([start,end]);start=-1;gap=0}
  }
  /* poziomy zakres kartki bez ciemnych marginesów */
  const left=use.length?use[0]+4:0,right=use.length?use.at(-1)-4:w;
  return {bands,left,width:Math.max(1,right-left)};
}
async function readLines(worker,img,say,binary=false,big=false,sparse=false){
  const gray=prepare(img,binary,big),{bands,left,width}=textBands(prepare(img,true,big),sparse),out=[];
  await worker.setParameters({tessedit_pageseg_mode:"7"});
  for(const [n,[a,b]] of bands.entries()){
    if(n%5===0)say(`${Math.round(n/bands.length*100)}%`);
    const top=Math.max(0,a-4),height=Math.min(gray.height,b+4)-top;
    /* pas wyższy niż jedna linijka (sklejone wiersze) czytamy jako kilka linii */
    const tall=height>(big?150:110);
    if(height>400)continue;
    await worker.setParameters({tessedit_pageseg_mode:tall?"6":"7"});
    const c=el("canvas",{width:width+40,height:height+24}),x=c.getContext("2d");
    x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
    x.drawImage(gray,left,top,width,height,20,12,width,height);
    /* śmieci z krawędzi kartki: pionowe kreski, nawiasy */
    let line=(await worker.recognize(c)).data.text.trim().replace(/^[|\[\]!'_]+\s*|^I{1,2}\s+|\s+(?:[|\[\]!'_lI]+|FI)$/g,"");
    /* linia bez czytelnej kwoty na końcu: prawą część czytamy jeszcze raz, tylko cyfry */
    if(!tall&&!/\d[,.]\s?\d\d\s*[A-G]?$/.test(line)&&!/[*×x]\s*\d+\s?[.,]\s?\d\d\s*\.?$/.test(line)&&/[a-zA-Z]{3}|\*/.test(line)){
      const cut=Math.round(width*0.62),r=el("canvas",{width:width-cut+40,height:height+24}),rx=r.getContext("2d");
      rx.fillStyle="#fff";rx.fillRect(0,0,r.width,r.height);rx.drawImage(gray,left+cut,top,width-cut,height,20,12,width-cut,height);
      await worker.setParameters({tessedit_pageseg_mode:"7",tessedit_char_whitelist:"0123456789,.-ABCDEFG "});
      const nums=(await worker.recognize(r)).data.text.trim().replace(/\s+/g," ");
      await worker.setParameters({tessedit_char_whitelist:""});
      const m=nums.match(/-?\d+ ?[,.] ?\d\d\s*[A-G]?$/);
      if(m)line+="   "+m[0];
    }
    out.push(line);
  }
  return out.filter(Boolean).join("\n");
}
/* kilka wariantów odczytu; gdy żaden nie domyka sumy, składamy wynik z ich fragmentów */
async function ocrPages(worker,images,say){
  const all=[];
  const best=await passesOcr(worker,images,say,all);
  if(!best.r.date){
    let date=all.find(o=>o.r.date)?.r.date;
    /* dodatkowe próby tylko po datę */
    /* stopka paragonu (data i godzina) czytana osobno, w powiększeniu */
    const foot=async big=>{for(const img of images){
      const c=prepare(img,false,big),h=Math.round(c.height*0.4),f=el("canvas",{width:c.width,height:h});
      f.getContext("2d").drawImage(c,0,c.height-h,c.width,h,0,0,c.width,h);
      for(const m of ["6","4"]){await worker.setParameters({tessedit_pageseg_mode:m});date||=findDate((await worker.recognize(f)).data.text);if(date)return}}};
    if(!date){say("Szukam daty w stopce…");await foot(true);if(!date)await foot(false)}
    for(const binary of [null,false,true]){
      if(date)break;
      say("Szukam daty…");await worker.setParameters({tessedit_pageseg_mode:"6"});
      for(const img of images){date||=findDate((await worker.recognize(binary===null?img:prepare(img,binary))).data.text)}
    }
    if(date)best.r={...best.r,date};
  }
  return best;
}
async function passesOcr(worker,images,say,reads){
  const top=[];
  const amounts=t=>(t.match(/\d+[,.]\d\d(?!\d)/g)||[]).length;
  /* gdy suma nadal się nie zgadza, asystent czyta dokładniej: większe powiększenie i inna obróbka obrazu */
  const passes=[["lines"],[null,"6"],[false,"6"],[true,"6"],[false,"4"],["lines","sparse"],["lines","bin"],["lines","big"],["lines","bigbin"]];
  let best;
  for(const [n,[binary,psm]] of passes.entries()){
    const pages=[];
    for(const [i,img] of images.entries()){
      const where=(n>=5?"Dokładna analiza, próba ":"Czytam… próba ")+`${n+1} z ${passes.length}, strona ${i+1} z ${images.length}`;
      say(where);
      if(binary==="lines"){pages.push(await readLines(worker,img,t=>say(`${where}, linijka po linijce ${t}`),psm==="bin"||psm==="bigbin",psm==="big"||psm==="bigbin",!!psm));continue}
      await worker.setParameters({tessedit_pageseg_mode:psm});
      pages.push((await worker.recognize(binary===null?img:prepare(img,binary))).data.text);
    }
    pages.forEach((t,i)=>{if(top[i]==null||amounts(t)>amounts(top[i]))top[i]=t});
    for(const set of [pages,top]){const out=parsePages(set,learned);reads.push({...out,s:score(out.r,out.text)})}
    /* odczyt z garstką pozycji, gdy inny widzi ich kilka razy więcej, jest podejrzany */
    const most=Math.max(...reads.map(o=>o.r.items.length));
    reads.forEach(o=>{if(o.s>=1000&&o.r.items.length<most*0.6)o.s-=1000});
    reads.sort((a,b)=>b.s-a.s);best=reads[0];
    /* jedna lub dwie pozycje potwierdzamy jeszcze drugim odczytem */
    if(best.s>=1000&&(n||best.r.items.length>2))break;
    /* po dwóch próbach można już porównywać */
    if(n){for(const base of reads.slice(0,3)){const r=reconcile(base.r,reads.filter(o=>o!==base).map(o=>o.r)),s=score(r,base.text);
      if(s>=1000&&r.items.length>=most*0.6)return{...base,r,s}}}
  }
  return best;
}
async function readPdf(file,say){
  if(!window.pdfjsLib)await loadScript(CDN+"pdfjs-dist@3.11.174/build/pdf.min.js");
  pdfjsLib.GlobalWorkerOptions.workerSrc=CDN+"pdfjs-dist@3.11.174/build/pdf.worker.min.js";
  const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
  const pages=Math.min(doc.numPages,5);let text="";
  for(let n=1;n<=pages;n++)text+=pageText((await (await doc.getPage(n)).getTextContent()).items)+"\n";
  const note=doc.numPages>5?"Przeczytałem tylko 5 pierwszych stron. ":"";
  /* PDF z tekstem czytamy wprost; skan (sam obraz) idzie przez OCR */
  if(text.replace(/\s/g,"").length>40)return{r:parseDocument(text,learned),text,note};
  const images=[];
  for(let n=1;n<=pages;n++){const page=await doc.getPage(n),v=page.getViewport({scale:1}),vp=page.getViewport({scale:1800/v.width});
    const c=el("canvas",{width:vp.width,height:vp.height});c.noCrop=true;await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;images.push(c)}
  const worker=await startOcr();
  try{return{...await ocrPages(worker,images,say),note,images}}finally{await worker.terminate()}
}
function pageText(items){
  const rows=[];
  for(const it of items){if(!it.str.trim())continue;const x=it.transform[4],y=it.transform[5];
    let row=rows.find(r=>Math.abs(r.y-y)<3);if(!row)rows.push(row={y,parts:[]});row.parts.push({x,w:it.width,s:it.str})}
  return rows.sort((a,b)=>b.y-a.y).map(r=>{let end=null,out="";
    for(const p of r.parts.sort((a,b)=>a.x-b.x)){const gap=end==null?0:p.x-end;out+=(gap>8?"   ":gap>1?" ":"")+p.s;end=p.x+p.w}
    return out}).join("\n");
}
async function scan(e){
  const files=[...e.target.files];e.target.value="";if(!files.length)return;
  const st=$("status"),say=t=>st.textContent=t,inputs=["cam","gal","pdf"].map($);
  st.className="";say("Przygotowuję odczyt (za pierwszym razem potrzebny internet). Jeśli suma się nie zgodzi, asystent przeanalizuje zdjęcie dokładniej, to może potrwać…");
  inputs.forEach(i=>i.disabled=true);
  try{
    let out,shots=[];
    if(files[0].type==="application/pdf"||/\.pdf$/i.test(files[0].name))out=await readPdf(files[0],say);
    else{
      const images=[];for(const f of files)images.push(await loadPhoto(f));
      shots=images;
      const worker=await startOcr();
      try{out=await ocrPages(worker,images,say)}finally{await worker.terminate()}
    }
    const {r,text,note=""}=out;
    say(note+(r.items.length?(r.date?"":"Nie odczytałem daty, wstawiłem dzisiejszą."):"Nie rozpoznałem pozycji. Sprawdź kwotę i uzupełnij ręcznie."));
    const preview=(out.images||shots).map(img=>{const k=Math.min(1,900/img.width),c=el("canvas",{width:img.width*k,height:img.height*k});c.getContext("2d").drawImage(img,0,0,c.width,c.height);return c.toDataURL("image/jpeg",0.8)});
    const d={preview,store:shops[nipOf(text)]||r.store,readStore:r.store,date:validDate(r.date)?r.date:today(),paid:r.paid,raw:text,items:r.items.length?r.items.map(i=>({...i,name:near(plain(i.name),names)||i.name,read:i.name})):[{name:"",g:r.paid||0,cat:"Inne"}]};
    /* stan sprzed poprawek: wartości sprzed naprawy cyfr przez parser wracają po "Cofnij" */
    const before={paid:d.paid,date:d.date,items:d.items.map(i=>({...i,g:i.g0??i.g}))};
    d.notes=(r.fixed||[]).map(f=>`Poprawiłem odczytaną cenę, bo suma się nie zgadzała: ${f.name} ${zl(f.from)} → ${zl(f.to)}.`);
    if(r.items.length)d.notes.push(...autoFix(d,text,new Date()));
    if(d.notes.length)d.before=before;
    openDraft(d);
  }catch(err){console.error(err);st.className="warn";say(err.name==="PasswordException"?"Ten PDF jest zabezpieczony hasłem.":err.message==="net"?"Nie udało się pobrać silnika odczytu. Sprawdź internet i spróbuj ponownie.":`Odczyt się nie udał. Szczegóły błędu: ${String(err?.message||err).slice(0,160)}`)}
  finally{inputs.forEach(i=>i.disabled=false)}
}
$("cam").onchange=$("gal").onchange=$("pdf").onchange=scan;

/* asystent */
function answer(text){
  const data={receipts,learned,budgets},{lines,action,open=[]}=ask(text,data,new Date());
  const box=$("answer");box.hidden=false;box.replaceChildren(...lines.map(l=>el("div",{},l.charAt(0).toUpperCase()+l.slice(1))));
  open.forEach(({r})=>box.append(el("button",{textContent:`Edytuj: ${r.date} · ${r.store}`,onclick:()=>editReceipt(r)})));
  if(action){
    const done=msg=>box.replaceChildren(el("div",{},msg));
    box.append(el("div",{className:"row"},el("button",{className:"primary",textContent:action.label,onclick:()=>{const msg=action.run();done(persist()?msg:"Brak miejsca w pamięci przeglądarki.");render()}}),
      el("button",{textContent:"Nie",onclick:()=>done("Nic nie zmieniłem.")})));
  }
}
$("askForm").onsubmit=e=>{e.preventDefault();$("q").blur();answer($("q").value)};
document.querySelectorAll("#quick button").forEach(b=>b.onclick=()=>{$("q").value="";answer(b.dataset.q)});

/* kopia i eksport */
function download(name,data,type){const a=el("a",{href:URL.createObjectURL(new Blob([data],{type})),download:name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$("backup").onclick=()=>download(`paragony-${today()}.json`,JSON.stringify({receipts,learned,names,shops,budgets}),"application/json");
$("csv").onclick=()=>{const q=s=>{s=String(s);if(/^[=+@\t\r]|^-(?!\d)/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
  const l=[["Data","Sklep","Pozycja","Kategoria","Kwota"]];receipts.forEach(r=>r.items.forEach(i=>l.push([r.date,r.store,i.name,i.cat,(i.g/100).toFixed(2).replace(".",",")])));
  download(`wydatki-${today()}.csv`,"﻿"+l.map(r=>r.map(q).join(";")).join("\r\n"),"text/csv")};
$("restore").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;
  try{const d=JSON.parse(await f.text());
    const good=d.receipts.filter(r=>r.id&&validDate(r.date)&&typeof r.store==="string"&&Array.isArray(r.items)&&r.items.every(i=>Number.isFinite(i.g)));
    const map=new Map(receipts.map(r=>[r.id,r]));good.forEach(r=>map.set(r.id,r));receipts=[...map.values()];Object.assign(learned,d.learned);Object.assign(names,d.names);Object.assign(shops,d.shops);Object.assign(budgets,d.budgets);
    migrate();if(!persist())throw 0;render();$("bstatus").textContent=`Wczytano paragonów: ${good.length}.`}
  catch{$("bstatus").textContent="To nie jest poprawny plik kopii."}};
render();

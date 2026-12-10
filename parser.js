const CATS=["Spożywcze","Higiena i kosmetyki","Chemia domowa","Dom i ogród","Samochód","Paliwo i transport","Rachunki i opłaty","Zdrowie","Odzież","Jedzenie na mieście","Rozrywka i hobby","Elektronika","Dzieci","Zwierzęta","Alkohol i tytoń","Znicze i cmentarz","Kaucja","Inne"];
const plain=s=>String(s).toLowerCase().replace(/ł/g,"l").normalize("NFD").replace(/[̀-ͯ]/g,"");
/* słowa kluczowe: dopasowanie od początku wyrazu, kolejność ma znaczenie */
const KEYS=[
["Kaucja","kaucj puszka.?kauc but.?plastik.?kauc"],
["Znicze i cmentarz","znicz wklad.?do.?zn wklad.?zn wiazank chryzantem"],
["Inne","torba"],
["Samochód","plyn.?spr spryskiw olej.silnik plyn.chlodn plyn.hamulc wycieraczk myjnia autoszamp autozap adblue odmrazacz skrobaczk zapach.sam zarowk.?h[147] opon"],
["Higiena i kosmetyki","papier.?velvet papier.?toal velvet bamb szampon odzywka.do mydlo pasta.do.z szczoteczk dezodorant antyperspir zel.pod krem.nivea krem.do balsam podpask tampon wkladki maszynk golenia patyczki platki.kosm chusteczk perfum pomadk"],
["Alkohol i tytoń","piwo wodka wino whisky papieros tyton zubr tyskie zywiec heineken"],
["Zwierzęta","karma whiskas pedigree zwirek felix"],
["Dzieci","pieluch pampers dada zabawk"],
["Chemia domowa","pralek pralk zmywar proszek plyn.do kapsulki odplam recznik.pap domestos persil ludwik worki"],
["Zdrowie","apap ibuprom ibuprofen witamin syrop plaster apteka"],
["Paliwo i transport","verva verya diesf pb95 pb98 benzyna diesel on.ekodiesel lpg autogaz bilet parking"],
["Dom i ogród","srub farba zarowk bateri klej wiertl doniczk nawoz"],
["Odzież","plecak kurtk obuwie sneaker t-shirt czapk dres skarpet koszul spodnie buty bluza majtki"],
["Spożywcze","jaja ogorek guma gumy papryk paprja gouda mandaryn pomaranc lody nap twarog jog skyr tost rurki owsian orkisz chleb bulk bagiet mleko maslo ser serek jogurt smietan jaj jajk szynk kielbas parowk mieso kurczak filet schab wolow wieprz ryba losos pomidor ogorek ziemniak cebul marchew jabl banan cytryn salat papryk woda sok cola pepsi napoj kawa herbat cukier maka ryz makaron olej czekolad baton ciast chips lody pizza ketchup majonez musztard sol"]
];
const STORES=[["Biedronka","biedronka|jeronimo"],["Lidl","lidl"],["Kaufland","kaufland"],["Dino","dino polska"],["Żabka","zabka"],["Auchan","auchan"],["Carrefour","carrefour"],["Netto","netto polska|netto sp\\.|salling"],["Aldi","aldi"],["Stokrotka","stokrotka"],["Lewiatan","lewiatan"],["Rossmann","rossmann"],["Hebe","hebe"],["Orlen","orlen"],["BP","\\bbp\\b"],["Shell","shell"],["Castorama","castorama"],["Leroy Merlin","leroy"],["OBI","\\bobi\\b"],["Media Expert","media expert"],["Pepco","pepco"],["Action","\\baction\\b"],["Nike","nike\\.com|nike retail"],["Inter Cars","inter cars"]];
const STORECAT={"Rossmann":"Higiena i kosmetyki","Hebe":"Higiena i kosmetyki","Inter Cars":"Samochód","Castorama":"Dom i ogród","Leroy Merlin":"Dom i ogród","OBI":"Dom i ogród","Media Expert":"Elektronika","Pepco":"Inne"};
const GROCERY=["Biedronka","Lidl","Kaufland","Dino","Żabka","Auchan","Carrefour","Netto","Aldi","Stokrotka","Lewiatan"];
/* nazwa z OCR różni się o literę lub dwie od zapamiętanej */
function near(n,dict){
  if(dict[n]!=null)return dict[n];
  if(n.length<8)return;
  const max=n.length>=14?2:1;
  for(const k in dict){
    if(Math.abs(k.length-n.length)>max)continue;
    let row=[...Array(k.length+1).keys()];
    for(let i=1;i<=n.length;i++){let d=row[0];row[0]=i;for(let j=1;j<=k.length;j++){const t=row[j];row[j]=Math.min(t+1,row[j-1]+1,d+(n[i-1]===k[j-1]?0:1));d=t}}
    if(row[k.length]<=max&&(n.match(/\d+/g)||[]).join()===(k.match(/\d+/g)||[]).join())return dict[k];
  }
}
function guessCat(name,store,learned={}){
  const known=near(plain(name),learned);if(known)return known;
  const n=plain(String(name).replace(/([a-ząćęłńóśźż.])([A-ZĄĆĘŁŃÓŚŹŻ])/g,"$1 $2"));
  for(const k in learned)if(k[0]==="~"&&new RegExp("(^|[^a-z0-9])"+k.slice(1).replace(/[^a-z0-9 ]/g,"")).test(n))return learned[k];
  for(const [cat,words] of KEYS)for(const w of words.split(" "))
    if(new RegExp("(^|[^a-z0-9])"+w.replace(/\./g,"[ .]*")+(w.length<4?"(?![a-z])":"")).test(n))return cat;
  return STORECAT[store]||(GROCERY.includes(store)?"Spożywcze":"Inne");
}
const money=s=>Math.round(Number(s.replace(/\s/g,"").replace(",","."))*100);
/* typowe pomyłki OCR w kwotach: "5, 49", "5 .49", "O,99", "1O,50" */
function fixOcr(t){
  return t.replace(/[−–—]/g,"-")
    .replace(/(?<![A-Za-zĄ-ż])[0-9OolI|]*\d[0-9OolI|]*(?=\s?[,.]\s?[0-9Oo]{2}(?!\d))|(?<![A-Za-zĄ-ż])[Oo](?=[,.][0-9Oo]{2}(?!\d))/g,m=>m.replace(/[Oo]/g,"0").replace(/[lI|]/g,"1"))
    .replace(/(\d) ?([,.]) ?(\d[0-9Oo]|[Oo]\d)(?![\d.,-])/g,(m,a,s,b)=>a+s+b.replace(/[Oo]/g,"0"))
    /* litery i znaki wstawione zamiast cyfr w kwocie: A→4, %→8, B→8, G→6, S→5, Z→2 */
    .replace(/(?<![A-Za-zĄ-ż0-9])([0-9]*[%ABDGQSZ!|lI][0-9%ABDGQSZ!|lI]*)(?=\s?[,.]\s?\d\d(?!\d))/g,m=>/\d/.test(m)||m.length<=2?m.replace(/[lI|]/g,"1").replace(/[%B]/g,"8").replace(/A/g,"4").replace(/[DQ]/g,"0").replace(/G/g,"6").replace(/S/g,"5").replace(/Z/g,"2").replace(/!/g,"1"):m)
    /* symbol po przecinku: "5,Z9", "5,9%" */
    .replace(/(\d[,.])([%ABDGQSZOog])(\d)(?![\d])/g,(m,a,c,d)=>a+({"%":8,B:8,A:4,D:0,Q:0,O:0,o:0,G:6,S:5,Z:2,g:9})[c]+d)
    .replace(/(\d[,.]\d)([%BGSZg])(?![\dA-Za-zĄ-ż%])/g,(m,a,c)=>a+({"%":8,B:8,G:6,S:5,Z:2,g:9})[c])
    /* ilość "I.000", "1.0O0" */
    .replace(/(?<![A-Za-z0-9])([0-9lI|])\s?([.,])\s?([0-9OD]{3})(?=\s*[x×X*])/g,(m,a,s,b)=>a.replace(/[lI|]/,"1")+s+b.replace(/[OD]/g,"0"));
}
/* ---- naprawa przez sprawdzenie sum ----
   Cyfry, które OCR najczęściej myli. Gdy suma pozycji nie zgadza się z sumą na paragonie,
   szukam jednej (rzadziej dwóch) pozycji, której poprawka o jedną cyfrę daje zgodność. */
const CONFUSE={0:[8,6,9],1:[7],2:[7,3],3:[8,5,9],4:[9,1],5:[6,3,8,9],6:[5,8,0,9],7:[1,2],8:[3,6,0,9,5],9:[4,8,0,3]};
function variants(n){
  const s=String(Math.abs(n)).padStart(3,"0"),out=[];
  for(let k=0;k<s.length;k++)for(const d of CONFUSE[s[k]])out.push(+(s.slice(0,k)+d+s.slice(k+1)));
  return [...new Set(out)].filter(v=>v!==Math.abs(n)).map(v=>n<0?-v:v);
}
function solveSum(items,paid){
  const total=()=>items.reduce((a,i)=>a+i.g,0);
  if(paid==null||!items.length||total()===paid)return[];
  const need=paid-total(),opts=items.map(i=>i.opts||[]);
  /* etap 1: pozycje oznaczone jako niepewne (kolumny się nie zgadzają), wszystkie kombinacje ich wariantów */
  const U=items.map((it,k)=>k).filter(k=>items[k].unsure&&opts[k].length);
  if(U.length&&U.length<=10){
    const choices=U.map(k=>[{g:items[k].g,edit:0},...[...new Map(opts[k].map(o=>[o.g,{g:o.g,edit:1}])).values()]]);
    const sols=[];let steps=0;
    const walk=(n,acc,edits,pick)=>{
      if(steps++>200000)return;
      if(n===U.length){if(acc===need)sols.push({edits,pick:[...pick]});return}
      for(const c of choices[n]){pick.push(c);walk(n+1,acc+c.g-items[U[n]].g,edits+c.edit,pick);pick.pop()}
    };
    walk(0,0,0,[]);
    if(sols.length){
      const min=Math.min(...sols.map(s=>s.edits)),best=sols.filter(s=>s.edits===min);
      if(best.length===1)return best[0].pick.map((c,n)=>{const it=items[U[n]];if(!c.edit)return null;it.g0=it.g0??it.g;const old=it.g;it.g=c.g;it.check=false;it.unsure=false;return{name:it.name,from:old,to:c.g}}).filter(Boolean);
    }
  }
  let hits=[];
  items.forEach((it,a)=>opts[a].forEach(x=>{if(x.g-it.g===need)hits.push([[a,x]])}));
  if(!hits.length&&items.length<=60)
    for(let a=0;a<items.length;a++)for(let b=a+1;b<items.length;b++)
      for(const x of opts[a])for(const y of opts[b])if(x.g-items[a].g+y.g-items[b].g===need)hits.push([[a,x],[b,y]]);
  if(hits.length>1){const sure=hits.filter(h=>h.every(([a])=>items[a].unsure));if(sure.length===1)hits=sure}
  if(hits.length!==1)return[];
  return hits[0].map(([a,x])=>{const it=items[a];it.g0=it.g0??it.g;const old=it.g;it.g=x.g;it.check=false;it.unsure=false;return{name:it.name,from:old,to:x.g}});
}
/* data z przyszłości albo sprzed lat to prawie na pewno błąd odczytu */
function plausible(d){const t=Date.parse(d),now=Date.now();return t<=now+2*864e5&&t>now-800*864e5}
function findDate(text){
  const all=[...text.matchAll(/\b(?:(20\d\d)[-./](\d\d)[-./](\d\d)|(\d{1,2})[-./](\d{1,2})[-./](20\d\d))\b/g)]
    .map(m=>m[1]?`${m[1]}-${m[2]}-${m[3]}`:`${m[6]}-${m[5].padStart(2,"0")}-${m[4].padStart(2,"0")}`);
  const good=all.find(plausible);if(good)return good;
  const year=new Date().getFullYear();
  return all.map(d=>year+d.slice(4)).find(plausible)||null;
}
const knownStore=all=>(STORES.find(([,re])=>new RegExp(re).test(all))||[])[0];
function parseInvoice(text,learned){
  const lines=text.split(/\n/).map(l=>l.trim()).filter(Boolean);
  const AMT=/-?(?<![\d,.])(?:\d{1,3}(?: \d{3})+|\d+)[,.]\d\d(?![\d%]|[,.]\d)/g;
  const CUR=/(-?(?<![\d,.])(?:\d{1,3}(?: \d{3})+|\d+)[,.]\d\d)\s*(?:zł|zl|pln)(?![a-z])/gi;
  let store;
  {const n=lines.findIndex(l=>/^sprzedawca/.test(plain(l)));
    if(n>=0)store=lines[n].replace(/^sprzedawca\s*:?/i,"").split(/\s{2,}|nabywca/i)[0].trim()||(lines[n+1]||"").split(/\s{2,}/)[0]}
    store=(store&&knownStore(plain(store)))||store||knownStore(plain(text));
  const dl=lines.find(l=>/data (wystawienia|faktury)|wystawiono|faktura z dnia/.test(plain(l))&&findDate(l));
  const items=[];let paid=null,gross=null,started=false,done=false,pending=[];
  for(const line of lines){
    const p=plain(line);
    const cur=[...line.matchAll(CUR)].map(m=>m[1]);
    /* gdy kwoty mają "zł", inne liczby (ilość, VAT 23.00) nie są cenami */
    const nums=cur.length?cur:(line.replace(/\s(?:23|8|5|0)[,.]00\s*%?$/,"").match(AMT)||[]);
    if(/do zaplaty|naleznosc ogolem|kwota naleznosci/.test(p)&&nums.length){paid=money(nums.at(-1));done=true;continue}
    if(/^(razem|suma|ogolem|w tym)\b/.test(p)){if(nums.length){gross=money(nums.at(-1));done=true}continue}
    if(/nazwa.*(ilosc|cena|wartosc|brutto|netto)|^l\.?p\.?\b/.test(p)){started=true;pending=[];continue}
    if(/\bopis\b/.test(p)&&!nums.length){started=true;pending=[];continue}
    if(done||/zaplacono|przelew|konto|rachunek bank|termin|stawka/.test(p))continue;
    /* opis łamany na kilka linii */
    if(!nums.length){if(started&&/[a-z]{2}/.test(p))pending.push(line);continue}
    if(nums.length<2){pending=[];continue}
    let name=line.replace(/^\d{1,3}[.)]?\s+/,"");
    name=name.split(/\s+(?=\d+(?:[,.]\d+)?\s*(?:szt|kg|op|usl|godz|mb|m2|m|l|kpl)\b|-?\d[\d ]*[,.]\d\d|\d+\s*%|\d+\s{2,})/i)[0].replace(/\s+(szt|kg|op|usl|kpl)\.?$/i,"").trim();
    if(pending.length)name=[...pending.slice(-2),/^[\d,.]+$/.test(name)?"":name].join(" ").trim();
    pending=[];
    name=name.replace(/^[A-Z]{1,4}\d{3,}(?:-\d+)?\s+/,"").replace(/\s+/g," ");
    if(!/[a-z]{2}/.test(plain(name))||!money(nums.at(-1)))continue;
    items.push({name,g:money(nums.at(-1)),cat:guessCat(name,store,learned)});
  }
  const date=(dl&&findDate(dl))||findDate(text);
  return {store:(store||"Faktura").slice(0,60),date,paid:paid||gross,items};
}
/* im wyższa ocena, tym lepszy odczyt */
function score(r,text=""){
  const s=r.items.reduce((a,i)=>a+i.g,0);
  const rows=(text.match(/\d[.,]\d{3}\s*[x×X]/g)||[]).length;
  return (r.paid!=null&&r.items.length&&s===r.paid&&r.items.length>=rows*0.8?1000:0)+(r.paid!=null?100:0)+(plausible(r.date)?20:0)+Math.min(r.items.length,60)
    -(r.paid?Math.min(90,Math.abs(r.paid-s)/r.paid*90):0);
}
/* tabela "Nazwa PTU Ilość x Cena Wartość" (np. e-paragon z Biedronki) */
const ROW=/^(.*?)\s+(\d{1,3}[.,]\d{3})\s*[x×X*]{0,3}\s+(\d+[.,]\d\d)\s+(\d+[.,]\d\d)\s*$/;
/* kwoty po "ilość x": toleruje "5 29", "5 g9", "5.99" */
function tailAmounts(tail){
  const t=tail.replace(/[gq]/g,"9").replace(/[Oo]/g,"0").replace(/[lI|]/g,"1");
  return [...t.matchAll(/(?<!\d)(\d{1,4})\s?[,. ]\s?(\d\d)(?!\d)/g)].map(m=>+m[1]*100+ +m[2]);
}
function parseTable(text,learned){
  const lines=text.split(/\n/).map(l=>l.trim()).filter(Boolean);
  const store=knownStore(plain(text))||(lines[0]||"").slice(0,40);
  const items=[];let paid=null,vat=0,last=null,broke=false,wait=null;
  /* rabat, którego wiersz z towarem zginął (zwykle na przełomie stron): cena = po rabacie + rabat */
  const settle=()=>{
    if(!wait)return;
    const {off,fin}=wait;wait=null;
    const owner=last&&!last.off&&!/kaucj/.test(plain(last.name))&&off<last.full;
    /* pomylona cyfra w rabacie lub cenie po rabacie to nie to samo co zgubiony wiersz towaru */
    const typo=owner&&fin!=null&&last.full-off!==fin&&(variants(off).includes(last.full-fin)||variants(fin).includes(last.full-off));
    const orphan=fin!=null&&(!owner||(broke&&last.full-off!==fin&&!typo));
    if(orphan){last={name:"",g:fin,full:fin+off,off,fin,price:null,check:true};items.push(last);return}
    if(!owner)return;
    last.off=off;last.fin=fin;last.g=fin??last.full-off;
    if(fin!=null&&fin!==last.full-off)last.check=true;
  };
  for(const line of lines){
    const p=plain(line);let m;
    const row=line.match(/^(.*?)\s+(\d{1,3}[.,]\d{3})\s*[x×X*]{0,3}\s+(.+)$/)||line.match(/^(.*?[A-Za-zĄ-ż]{3}.*?)()\s+[x×X]{1,3}\s+(\d.+)$/);
    if(row){
      settle();
      const qty=Number((row[2]||"1").replace(",",".")),nums=tailAmounts(row[3]);
      const price=nums[0],value=nums.length>1?nums.at(-1):price==null?0:Math.round(qty*price);
      const name=row[1].replace(/\s+(?:brak|je|[|\[(]+\s*\S?|[|\[(]*\s*[A-Ga-g©]c?)(\s+\d[.,]\d{3})?$/,"").replace(/[|\[\s]+$/,"").trim()||"Pozycja";
      last={name,g:value,full:value,off:0,qty,price,check:!value||(value!==price&&Math.round(qty*price)!==value)};
      items.push(last);broke=false;continue;
    }
    if(/^r.?abat|^(opust|upust|znizka)/.test(p)){settle();m=tailAmounts(line.replace(/-\s?(\d{1,3})(\d\d)(?!\d|[.,])/,"-$1,$2"));if(m.length)wait={off:m.at(-1),fin:null};continue}
    if(/^\d+\s?[,. ]\s?[0-9gOo]{2}\s*[A-G]?$/.test(line)){
      /* cena po rabacie wydrukowana na paragonie */
      if(wait){wait.fin=tailAmounts(line)[0];settle()}continue}
    if(/strona\s*\d/.test(p)){broke=true;continue}
    if(/^\.\S/.test(line)&&last){last.name+=line;continue}
    if(/^suma\s*pln|^do zaplaty/.test(p)&&(m=tailAmounts(line)).length){settle();paid=m.at(-1);last=null;continue}
    if(/^sprzed.*(opod|zwol)/.test(p)){settle();m=tailAmounts(line);if(m.length)vat+=m.at(-1);last=null;continue}
    if(/^ptu|^suma|^karta|^gotowka/.test(p)){settle();last=null}
  }
  settle();
  /* brakującą nazwę bierzemy od sąsiada o tej samej cenie przed rabatem */
  items.forEach((i,n)=>{if(!i.name){const twin=[items[n+1],items[n-1]].find(o=>o&&o.name&&o.full===i.full);i.name=twin?twin.name:"Nieodczytana pozycja"}});
  if(paid==null&&vat)paid=vat;
  if(paid!=null){
    let diff=paid-items.reduce((a,i)=>a+i.g,0);
    /* jedna nieczytelna cena wynika z sumy */
    const empty=items.filter(i=>!i.g);
    if(empty.length===1&&diff>0){empty[0].g=diff;diff=0}
    const x=diff&&items.find(i=>i.off&&i.full-i.off-i.g===diff);
    if(x){x.g=x.full-x.off;x.check=false}
    /* pozycje, których kolumny (cena × ilość = wartość, cena po rabacie) się nie zgadzają, mogą mieć pomyloną cyfrę */
    const ok=t=>(t.fin==null||t.full-t.off===t.fin)&&(t.price==null||Math.abs(Math.round(t.qty*t.price)-t.full)<=1);
    const gOf=t=>t.fin??t.full-t.off;
    items.forEach(i=>{
      const t={full:i.full,off:i.off||0,fin:i.fin??null,price:i.price??null,qty:i.qty||1};
      i.unsure=!ok(t)||i.check;
      i.opts=[];
      if(!i.unsure)return;
      for(const k of["full","off","fin","price"])if(t[k]!=null)for(const v of variants(t[k])){const u={...t,[k]:v};if(ok(u)&&gOf(u)>0)i.opts.push({g:gOf(u)})}
      if(!i.opts.length)variants(i.g).forEach(v=>i.opts.push({g:v}));
    });
  }
  const fixed=solveSum(items,paid);
  return {store,date:findDate(text),paid,fixed,items:items.map(i=>({name:i.name,g:i.g,g0:i.g0,check:i.check,cat:guessCat(i.name,store,learned)}))};
}
function parseDocument(raw,learned){
  const text=fixOcr(raw);
  if(text.split(/\n/).filter(l=>ROW.test(l.trim())).length>=2)return parseTable(text,learned);
  return /faktura/.test(plain(text))&&!/paragon\s*fiskalny/.test(plain(text))?parseInvoice(text,learned):parseReceipt(text,learned);
}
/* zrzuty ekranu często zachodzą na siebie: usuń powtórzone linie na łączeniu */
function trimOverlap(a,b){
  const sig=t=>t.split(/\n/).map((l,i)=>({i,s:(l.match(/\d+[.,]\d\d(?!\d)/g)||[]).join("|")})).filter(x=>x.s);
  const x=sig(a),y=sig(b);
  for(let k=Math.min(x.length,y.length,20);k>=3;k--)
    if(x.slice(-k).filter((l,i)=>l.s===y[i].s).length>=Math.max(3,Math.ceil(k*0.75)))return b.split(/\n/).slice(y[k-1].i+1).join("\n");
  return b;
}
/* uzgadnia kilka odczytów: bierze z innych tylko te fragmenty, które domykają sumę */
function reconcile(base,others){
  const total=l=>l.reduce((a,i)=>a+i.g,0);
  const diff=base.paid==null?0:base.paid-total(base.items);
  if(!diff)return base;
  const A=base.items,options=[],seen=new Set();
  for(const o of others){
    const B=o.items,L=Array.from({length:A.length+1},()=>Array(B.length+1).fill(0));
    for(let i=A.length-1;i>=0;i--)for(let j=B.length-1;j>=0;j--)L[i][j]=A[i].g===B[j].g?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
    let i=0,j=0,a=0,b=0;
    const gap=()=>{
      const add=B.slice(b,j),delta=total(add)-total(A.slice(a,i)),key=a+":"+i+":"+add.map(x=>x.g);
      if(delta&&!seen.has(key)){seen.add(key);options.push({from:a,to:i,add,delta})}};
    while(i<A.length&&j<B.length){
      if(A[i].g===B[j].g){gap();i++;j++;a=i;b=j}else if(L[i+1][j]>=L[i][j+1])i++;else j++}
    i=A.length;j=B.length;gap();
  }
  let found=null,steps=0;
  const search=(start,left,chosen)=>{
    if(found||++steps>20000)return;
    if(!left){found=chosen;return}
    if(chosen.length>=4)return;
    for(let n=start;n<options.length;n++){const o=options[n];
      if(chosen.some(c=>o.from<=c.to&&c.from<=o.to))continue;
      search(n+1,left-o.delta,[...chosen,o])}
  };
  search(0,diff,[]);
  if(!found)return base;
  const items=[...A];
  for(const c of found.sort((x,y)=>y.from-x.from))items.splice(c.from,c.to-c.from,...c.add.map(i=>({...i,check:true})));
  return {...base,items};
}
function parsePages(pages,learned){
  const end=t=>/suma\s*pln|do zap/i.test(t)?1:0;
  const list=[...pages].sort((a,b)=>end(a)-end(b));
  const full=list.join("\n"),cut=list.map((t,i)=>i?trimOverlap(list[i-1],t):t).join("\n");
  const a={r:parseDocument(full,learned),text:full},b={r:parseDocument(cut,learned),text:cut};
  /* usuwamy powtórkę tylko wtedy, gdy wynik lepiej pasuje do sumy */
  return score(b.r,b.text)>score(a.r,a.text)?b:a;
}
/* suma: ta kwota, którą potwierdza najwięcej niezależnych linii */
function findTotal(lines){
  const votes=new Map();
  const vote=(l,w)=>{const m=l.match(/(\d{1,5}\s?[,.]\s?\d\d)(?!\d)/g);if(m){const v=money(m.at(-1));if(v)votes.set(v,(votes.get(v)||0)+w)}};
  lines.forEach((l,i)=>{const p=plain(l);
    if(/ptu|vat|obniz|rabat|opust|upust/.test(p))return;
    const w=/^(suma\b|do zap)/.test(p)?3:/^razem\b/.test(p)?2:/^(karta|gotowka)|roz.{0,12}platn|platnosc|sprzed.*opod|^pln\b/.test(p)?2:0;
    if(!w)return;
    if(/\d[,.]\s?\d\d/.test(l))vote(l,w);else if(lines[i+1]&&/^(pln)?\s*\d+[,.]\d\d\s*[a-g]?$/i.test(lines[i+1]))vote(lines[i+1],w);
  });
  return [...votes].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]?.[0]??null;
}
function parseReceipt(text,learned){
  const lines=text.split(/\n/).map(l=>l.trim().replace(/(\d[.,]\d\d)8$/,"$1B")).filter(Boolean),all=plain(text);
  const fuel=/stacja paliw|pb ?9[58]|diese|verva/.test(all);
  const store=knownStore(all)||(fuel?"Stacja paliw":(lines.find(l=>/[A-Za-zĄ-ż]{4}/.test(l))||"").slice(0,40));
  const date=findDate(text);
  const start=lines.findIndex(l=>/paragon\s*fiskalny/.test(plain(l)));
  const items=[];let done=false,pending="";
  const paid=findTotal(lines);
  const END=/(-?\d{1,5}\s?[,.]\s?\d\d)\s*(?:zl|pln)?\s*[a-g]?\s*$/i;
  const QTY=/(\d+(?:[,.]\d+)?)\s*(?:szt\.?|kg|op\.?|l)?\s*[x*×]\s*(\d+[,.]\d\d)\s*=?$/i;
  const calc=m=>m?Math.round(Number(m[1].replace(",","."))*money(m[2])):null;
  lines.forEach((line,n)=>{
    const p=plain(line);
    if(done&&/kaucj|but.*zwrot|puszka.*kauc/.test(p)&&!/suma|razem|lacznie|zwrot kaucji/.test(p)){const v=line.match(END);if(v&&money(v[1])>0)items.push({name:"Kaucja",g:money(v[1]),cat:"Kaucja"});return}
    if(/^suma\s*(obniz|rabat|opust|upust)/.test(p)){done=true;return}
    if(/^(suma|razem|do zaplaty)\b|sprzed.*opod|sprzed.*zwol|^ptu\b|^kwota ptu|roz.{0,12}platn/.test(p)){done=true;return}
    if(done||n<=start)return;
    if(/karta|platnic|platnosc|gotowk|reszta|terminal|blik/.test(p)){pending="";return}
    if(/nip|^ul\.|\d\d-\d\d\d\b|www\.|nr wydr|kasjer|^podsuma|regon|^bdo/.test(p)){pending="";return}
    const v=line.match(END);
    if(/rabat|opust|upust|znizka|obnizk/.test(p)){if(v&&items.length)items.at(-1).g-=Math.abs(money(v[1]));pending="";return}
    /* "ilość*cena" na końcu: wartość stoi w następnej linii */
    if(!v||QTY.test(line)){pending=/[a-z]{3}/.test(p)?line:"";return}
    let g=money(v[1]),name=line.slice(0,v.index).trim();
    let alt=calc(name.match(QTY));
    name=name.replace(QTY,"").replace(/\s+[A-G]$/,"").trim();
    if(!/[a-z]{2}/i.test(plain(name))){alt=alt??calc(pending.match(QTY));name=pending.replace(QTY,"")}
    name=name.replace(/\s+CN\s?\d{6,}.*$/,"").replace(/\s+\d+[.,]\d+\s*[x*×].*$/,"").trim();
    pending="";
    if(!name||!g)return;
    items.push({name,g,alt,cat:guessCat(name,store,learned)});
  });
  /* jeśli jedna źle odczytana cena tłumaczy różnicę, popraw ją z ilości × ceny */
  if(paid!=null){const diff=paid-items.reduce((a,i)=>a+i.g,0);
    const fix=diff&&items.find(i=>i.alt!=null&&Math.abs(i.alt-i.g-diff)<=0);if(fix)fix.g=fix.alt}
  /* linia obniżki zginęła, ale jest "Suma obniżek" i zgadza się z różnicą */
  const dl=lines.find(l=>/^suma\s*(obniz|rabat|opust|upust)/.test(plain(l)));
  const dm=dl&&dl.match(/(\d{1,4})\s?[,.:]\s?(\d\d)\D*$/);
  if(dm&&paid!=null&&items.length&&items.reduce((a,i)=>a+i.g,0)-paid===+dm[1]*100+ +dm[2])items.at(-1).g-=+dm[1]*100+ +dm[2];
  items.forEach(i=>{i.unsure=i.alt!=null&&i.alt!==i.g;i.opts=i.alt!=null&&i.alt===i.g?[]:variants(i.g).map(g=>({g}))});
  const fixed=solveSum(items,paid);
  items.forEach(i=>{delete i.alt;delete i.opts;delete i.unsure});
  return {store,date,paid,fixed,items};
}
if(typeof module!=="undefined")module.exports={reconcile,parsePages,parseDocument,score,parseReceipt,guessCat};

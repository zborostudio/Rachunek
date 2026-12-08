const CATS=["Spożywcze","Chemia i kosmetyki","Dom i ogród","Paliwo i transport","Rachunki i opłaty","Zdrowie","Odzież","Jedzenie na mieście","Rozrywka i hobby","Elektronika","Dzieci","Zwierzęta","Alkohol i tytoń","Inne"];
const plain=s=>String(s).toLowerCase().replace(/ł/g,"l").normalize("NFD").replace(/[̀-ͯ]/g,"");
/* słowa kluczowe: dopasowanie od początku wyrazu, kolejność ma znaczenie */
const KEYS=[
["Alkohol i tytoń","piwo wodka wino whisky papieros tyton zubr tyskie zywiec heineken"],
["Zwierzęta","karma whiskas pedigree zwirek felix"],
["Dzieci","pieluch pampers dada zabawk"],
["Chemia i kosmetyki","szampon mydlo pasta.do proszek plyn.do plyn.d papier.toal recznik.pap domestos persil dezodorant chusteczk worki zel.pod krem.nivea"],
["Zdrowie","apap ibuprom ibuprofen witamin syrop plaster apteka"],
["Paliwo i transport","pb95 pb98 benzyna diesel on.ekodiesel lpg autogaz myjnia bilet parking"],
["Dom i ogród","srub farba zarowk bateri klej wiertl doniczk nawoz"],
["Odzież","plecak kurtk obuwie sneaker t-shirt czapk dres skarpet koszul spodnie buty bluza majtki"],
["Spożywcze","chleb bulk bagiet mleko maslo ser serek jogurt smietan jaj jajk szynk kielbas parowk mieso kurczak filet schab wolow wieprz ryba losos pomidor ogorek ziemniak cebul marchew jabl banan cytryn salat papryk woda sok cola pepsi napoj kawa herbat cukier maka ryz makaron olej czekolad baton ciast chips lody pizza ketchup majonez musztard sol"]
];
const STORES=[["Biedronka","biedronka|jeronimo"],["Lidl","lidl"],["Kaufland","kaufland"],["Dino","dino polska"],["Żabka","zabka"],["Auchan","auchan"],["Carrefour","carrefour"],["Netto","netto polska|netto sp\\.|salling"],["Aldi","aldi"],["Stokrotka","stokrotka"],["Lewiatan","lewiatan"],["Rossmann","rossmann"],["Hebe","hebe"],["Orlen","orlen"],["BP","\\bbp\\b"],["Shell","shell"],["Castorama","castorama"],["Leroy Merlin","leroy"],["OBI","\\bobi\\b"],["Media Expert","media expert"],["Pepco","pepco"],["Action","\\baction\\b"],["Nike","nike\\.com|nike retail"]];
const STORECAT={"Rossmann":"Chemia i kosmetyki","Hebe":"Chemia i kosmetyki","Castorama":"Dom i ogród","Leroy Merlin":"Dom i ogród","OBI":"Dom i ogród","Media Expert":"Elektronika","Pepco":"Inne"};
function guessCat(name,store,learned={}){
  const n=plain(name);
  if(learned[n])return learned[n];
  for(const [cat,words] of KEYS)for(const w of words.split(" "))
    if(new RegExp("(^|[^a-z0-9])"+w.replace(/\./g,"[ .]*")+(w.length<4?"(?![a-z])":"")).test(n))return cat;
  return STORECAT[store]||"Inne";
}
const money=s=>Math.round(Number(s.replace(/\s/g,"").replace(",","."))*100);
/* typowe pomyłki OCR w kwotach: "5, 49", "5 .49", "O,99", "1O,50" */
function fixOcr(t){
  return t.replace(/[−–—]/g,"-")
    .replace(/(?<![A-Za-zĄ-ż])[0-9OolI|]*\d[0-9OolI|]*(?=\s?[,.]\s?[0-9Oo]{2}(?!\d))|(?<![A-Za-zĄ-ż])[Oo](?=[,.][0-9Oo]{2}(?!\d))/g,m=>m.replace(/[Oo]/g,"0").replace(/[lI|]/g,"1"))
    .replace(/(\d) ?([,.]) ?(\d[0-9Oo]|[Oo]\d)(?![\d.,-])/g,(m,a,s,b)=>a+s+b.replace(/[Oo]/g,"0"));
}
function findDate(text){
  let m;
  if(m=text.match(/\b(20\d\d)[-./](\d\d)[-./](\d\d)\b/))return `${m[1]}-${m[2]}-${m[3]}`;
  if(m=text.match(/\b(\d{1,2})[-./](\d{1,2})[-./](20\d\d)\b/))return `${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
  return null;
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
function score(r){
  const s=r.items.reduce((a,i)=>a+i.g,0);
  return (r.paid!=null&&r.items.length&&s===r.paid?1000:0)+(r.paid!=null?100:0)+(r.date?20:0)+Math.min(r.items.length,60)
    -(r.paid?Math.min(90,Math.abs(r.paid-s)/r.paid*90):0);
}
function parseDocument(raw,learned){
  const text=fixOcr(raw);
  return /faktura/.test(plain(text))&&!/paragon\s*fiskalny/.test(plain(text))?parseInvoice(text,learned):parseReceipt(text,learned);
}
function parseReceipt(text,learned){
  const lines=text.split(/\n/).map(l=>l.trim()).filter(Boolean),all=plain(text);
  let store=(STORES.find(([,re])=>new RegExp(re).test(all))||[])[0]||(lines[0]||"").slice(0,40);
  const date=findDate(text);
  const start=lines.findIndex(l=>/paragon\s*fiskalny/.test(plain(l)));
  const items=[];let paid=null,done=false,pending="";
  const END=/(-?\d{1,5}\s?[,.]\s?\d\d)\s*(?:zl|pln)?\s*[a-g]?\s*$/i;
  lines.forEach((line,n)=>{
    const p=plain(line);
    if(done&&/kaucj|but.*zwrot|puszka.*kauc/.test(p)&&!/suma|razem|lacznie|zwrot kaucji/.test(p)){const v=line.match(END);if(v&&money(v[1])>0)items.push({name:"Kaucja",g:money(v[1]),cat:"Inne"});return}
    if(done&&/^do zaplaty/.test(p)){const v=line.match(END);if(v)paid=money(v[1]);return}
    if(/^(suma|razem|do zaplaty)\b/.test(p)&&!/ptu|vat|opust|rabat/.test(p)){const v=line.match(END);if(v&&paid==null)paid=money(v[1]);done=true;return}
    if(/sprzed.*opod|sprzed.*zwol|^ptu\b|^suma ptu/.test(p)){done=true;return}
    if(done||n<=start)return;
    if(/nip|^ul\.|\d\d-\d\d\d\b|www\.|nr wydr|kasjer|^podsuma/.test(p)){pending="";return}
    const v=line.match(END);
    if(!v){pending=/[a-z]{3}/.test(p)?line:"";return}
    let g=money(v[1]),name=line.slice(0,v.index).trim();
    if(/rabat|opust|upust|znizka/.test(p)){if(items.length)items[items.length-1].g-=Math.abs(g);pending="";return}
    const q=name.match(/(\d+(?:[,.]\d+)?)\s*(?:szt\.?|kg|op\.?)?\s*[x*×]\s*(\d+[,.]\d\d)\s*=?$/i);
    const alt=q?Math.round(Number(q[1].replace(",","."))*money(q[2])):null;
    name=name.replace(/\s*\d+(?:[,.]\d+)?\s*(?:szt\.?|kg|op\.?)?\s*[x*×]\s*\d+[,.]\d\d\s*=?$/i,"").replace(/\s+[A-G]$/,"").trim();
    if(!/[a-z]{2}/i.test(plain(name)))name=pending;
    pending="";
    if(!name||!g)return;
    items.push({name,g,alt,cat:guessCat(name,store,learned)});
  });
  /* jeśli jedna źle odczytana cena tłumaczy różnicę, popraw ją z ilości × ceny */
  if(paid!=null){const diff=paid-items.reduce((a,i)=>a+i.g,0);
    const fix=diff&&items.find(i=>i.alt!=null&&i.alt-i.g===diff);if(fix)fix.g=fix.alt}
  items.forEach(i=>delete i.alt);
  return {store,date,paid,items};
}
if(typeof module!=="undefined")module.exports={parseDocument,score,parseReceipt,guessCat};

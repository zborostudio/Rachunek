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
["Odzież","skarpet koszul spodnie buty bluza majtki"],
["Spożywcze","chleb bulk bagiet mleko maslo ser serek jogurt smietan jaj jajk szynk kielbas parowk mieso kurczak filet schab wolow wieprz ryba losos pomidor ogorek ziemniak cebul marchew jabl banan cytryn salat papryk woda sok cola pepsi napoj kawa herbat cukier maka ryz makaron olej czekolad baton ciast chips lody pizza ketchup majonez musztard sol"]
];
const STORES=[["Biedronka","biedronka|jeronimo"],["Lidl","lidl"],["Kaufland","kaufland"],["Dino","dino polska"],["Żabka","zabka"],["Auchan","auchan"],["Carrefour","carrefour"],["Netto","netto"],["Aldi","aldi"],["Stokrotka","stokrotka"],["Lewiatan","lewiatan"],["Rossmann","rossmann"],["Hebe","hebe"],["Orlen","orlen"],["BP","\\bbp\\b"],["Shell","shell"],["Castorama","castorama"],["Leroy Merlin","leroy"],["OBI","\\bobi\\b"],["Media Expert","media expert"],["Pepco","pepco"],["Action","\\baction\\b"]];
const STORECAT={"Rossmann":"Chemia i kosmetyki","Hebe":"Chemia i kosmetyki","Castorama":"Dom i ogród","Leroy Merlin":"Dom i ogród","OBI":"Dom i ogród","Media Expert":"Elektronika","Pepco":"Inne"};
function guessCat(name,store,learned={}){
  const n=plain(name);
  if(learned[n])return learned[n];
  for(const [cat,words] of KEYS)for(const w of words.split(" "))
    if(new RegExp("(^|[^a-z0-9])"+w.replace(/\./g,"[ .]*")+(w.length<4?"(?![a-z])":"")).test(n))return cat;
  return STORECAT[store]||"Inne";
}
const money=s=>Math.round(Number(s.replace(/\s/g,"").replace(",","."))*100);
function parseReceipt(text,learned){
  const lines=text.split(/\n/).map(l=>l.trim()).filter(Boolean),all=plain(text);
  let store=(STORES.find(([,re])=>new RegExp(re).test(all))||[])[0]||(lines[0]||"").slice(0,40);
  let date=null,m;
  if(m=text.match(/\b(20\d\d)[-./](\d\d)[-./](\d\d)\b/))date=`${m[1]}-${m[2]}-${m[3]}`;
  else if(m=text.match(/\b(\d\d)[-./](\d\d)[-./](20\d\d)\b/))date=`${m[3]}-${m[2]}-${m[1]}`;
  const start=lines.findIndex(l=>/paragon\s*fiskalny/.test(plain(l)));
  const items=[];let paid=null,done=false,pending="";
  const END=/(-?\d{1,5}\s?[,.]\s?\d\d)\s*(?:zl|pln)?\s*[a-g]?\s*$/i;
  lines.forEach((line,n)=>{
    const p=plain(line);
    if(/^(suma|razem|do zaplaty)\b/.test(p)&&!/ptu|vat|opust|rabat/.test(p)){const v=line.match(END);if(v&&paid==null)paid=money(v[1]);done=true;return}
    if(/sprzed.*opod|sprzed.*zwol|^ptu\b|^suma ptu/.test(p)){done=true;return}
    if(done||n<=start)return;
    if(/nip|^ul\.|\d\d-\d\d\d\b|www\.|nr wydr|kasjer|^podsuma/.test(p)){pending="";return}
    const v=line.match(END);
    if(!v){pending=/[a-z]{3}/.test(p)?line:"";return}
    let g=money(v[1]),name=line.slice(0,v.index).trim();
    if(/rabat|opust|upust|znizka/.test(p)){if(items.length)items[items.length-1].g-=Math.abs(g);pending="";return}
    name=name.replace(/\s*\d+(?:[,.]\d+)?\s*(?:szt\.?|kg|op\.?)?\s*[x*×]\s*\d+[,.]\d\d\s*=?$/i,"").replace(/\s+[A-G]$/,"").trim();
    if(!/[a-z]{2}/i.test(plain(name)))name=pending;
    pending="";
    if(!name||!g)return;
    items.push({name,g,cat:guessCat(name,store,learned)});
  });
  return {store,date,paid,items};
}
if(typeof module!=="undefined")module.exports={parseReceipt,guessCat};

/* Asystent działający w całości na telefonie: reguły + Twoja historia, bez internetu i opłat. */
const A_MONTHS=["stycz(en|niu|nia)","lut(y|ym|ego)","mar(zec|cu|ca)","kwie(cien|tniu|tnia)","maj(u|a)?","czerw(iec|cu|ca)","lip(iec|cu|ca)","sierp(ien|niu|nia)","wrzes(ien|niu|nia)","pazdziernik(u|a)?","listopad(zie|a)?","grud(zien|niu|nia)"];
const A_NAMES=["styczeń","luty","marzec","kwiecień","maj","czerwiec","lipiec","sierpień","wrzesień","październik","listopad","grudzień"];
const A_CATS=[["Jedzenie na mieście","na miescie|restaurac|fast ?food"],["Spożywcze","spozyw|zywnosc|jedzeni"],["Higiena i kosmetyki","higien|kosmetyk"],["Chemia domowa","chemi|srodki czyst|sprzatani"],["Dom i ogród","\\bdom\\b|\\bdomu\\b|ogrod|remont"],["Paliwo i transport","paliw|benzyn|diesel|tankow|transport"],["Samochód","samoch|\\bauto\\b|\\bauta\\b|\\baucie\\b"],["Rachunki i opłaty","rachunki|oplat|czynsz|\\bprad\\b"],["Zdrowie","zdrowi|\\bleki\\b|\\blekow\\b|aptek"],["Odzież","odziez|ubrani|ciuch"],["Rozrywka i hobby","rozrywk|hobby"],["Elektronika","elektronik"],["Dzieci","\\bdzieci|\\bdziecko"],["Zwierzęta","zwierz"],["Alkohol i tytoń","alkohol|tyton"],["Znicze i cmentarz","znicz|cmentarz"],["Kaucja","kaucj"],["Inne","\\binne\\b|\\binnych\\b"]];
const A_STOP=new Set("ile wydalem wydalam wydalismy wydane wydatki wydatek wydatkow wydaje kupilem kupilam kupilismy kupowalem zaplacilem zaplacilam poszlo kosztuje kosztowal kosztowala kosztowaly cena ceny po za na w we z ze do od i a o u czy co sie mi moje moich mam jest byl byla bylo sa to ten tym tego ta te tej zeszlym zeszly zeszlego poprzednim poprzedni poprzedniego ostatnim ostatnio miesiac miesiacu miesiaca miesiace tydzien tygodniu tygodnia rok roku dzis dzisiaj wczoraj ogolem lacznie razem wszystko wszystkie calosc sklep sklepie sklepy sklepach zakupy zakupow najwiecej najtaniej gdzie ktorym ktory kiedy razy pokaz podaj powiedz prosze juz jeszcze byly kasy pieniedzy zl zlotych".split(" "));

const aPlain=s=>plain(String(s).replace(/([a-ząćęłńóśźż.])([A-ZĄĆĘŁŃÓŚŹŻ])/g,"$1 $2"));
const aWords=s=>aPlain(s).split(/[^a-z0-9]+/).filter(Boolean);
/* polska odmiana: wystarczy wspólny początek */
function aLike(a,b){
  let n=0;while(n<a.length&&n<b.length&&a[n]===b[n])n++;
  const short=Math.min(a.length,b.length);
  return short<3?a===b:n>=Math.max(3,short-2);
}
const aIso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const aShift=(d,days)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+days,12);
function aMonth(y,m){const d=new Date(y,m,1,12);return{from:aIso(d),to:aIso(new Date(d.getFullYear(),d.getMonth()+1,0,12)),name:`${A_NAMES[d.getMonth()]} ${d.getFullYear()}`,month:true,y:d.getFullYear(),m:d.getMonth()}}
function aPeriod(q,now){
  const y=now.getFullYear(),m=now.getMonth(),past="(zeszl|poprzedni|ubiegl|ostatni)\\w*";
  const day=(d,name)=>({from:aIso(d),to:aIso(d),name});
  if(/\bdzis(iaj)?\b/.test(q))return day(now,"dzisiaj");
  if(/\bwczoraj/.test(q))return day(aShift(now,-1),"wczoraj");
  if(/tydz|tygodni/.test(q)){const mon=aShift(now,-((now.getDay()+6)%7)),back=new RegExp(past+" (tydz|tygodni)").test(q)?7:0;
    return{from:aIso(aShift(mon,-back)),to:aIso(aShift(mon,6-back)),name:back?"zeszły tydzień":"ten tydzień"}}
  const yr=q.match(/\b20\d\d\b/);
  for(let i=0;i<12;i++)if(new RegExp("\\b"+A_MONTHS[i]+"\\b").test(q))return aMonth(yr?+yr[0]:i>m?y-1:y,i);
  if(new RegExp(past+" miesia").test(q))return aMonth(y,m-1);
  if(new RegExp(past+" rok|"+past+" roku").test(q))return{from:`${y-1}-01-01`,to:`${y-1}-12-31`,name:`rok ${y-1}`};
  if(yr)return{from:`${yr[0]}-01-01`,to:`${yr[0]}-12-31`,name:`rok ${yr[0]}`};
  if(/\brok(u)?\b/.test(q))return{from:`${y}-01-01`,to:`${y}-12-31`,name:`rok ${y}`};
  if(/ogolem|od poczatku|caly czas|wszystkie lata|kiedykolwiek|w sumie/.test(q))return{from:"0000",to:"9999",name:"cała historia",all:true};
  return null;
}
const aRows=receipts=>receipts.flatMap(r=>r.items.map(i=>({name:i.name,g:i.g,cat:i.cat,date:r.date,store:r.store,id:r.id})));
const aIn=(rows,p)=>rows.filter(x=>x.date>=p.from&&x.date<=p.to);
const aSum=rows=>rows.reduce((a,x)=>a+x.g,0);
const aTop=(rows,key)=>{const o=Object.create(null);rows.forEach(x=>o[x[key]]=(o[x[key]]||0)+x.g);return Object.entries(o).sort((a,b)=>b[1]-a[1])};
const aDay=d=>d.split("-").reverse().join(".");
const aCount=rows=>new Set(rows.map(x=>x.id)).size;

/* porównanie z poprzednim miesiącem; w trwającym miesiącu tylko do tego samego dnia */
function aCompare(rows,p,now){
  const prev=aMonth(p.y,p.m-1),running=aIso(now)>=p.from&&aIso(now)<=p.to;
  const day=String(now.getDate()).padStart(2,"0");
  const before=aIn(rows,prev).filter(x=>!running||x.date.slice(8)<=day);
  return{prev,before,running,label:running?`${prev.name} (do ${now.getDate()}. dnia)`:prev.name};
}
function aBudgets(rows,budgets,p,only){
  return Object.entries(budgets).filter(([k])=>!only||k===only).map(([k,limit])=>{
    const spent=aSum(aIn(rows,p).filter(x=>k==="*"||x.cat===k)),left=limit-spent,name=k==="*"?"Budżet miesięczny":`Budżet „${k}”`;
    return left>=0?`${name}: ${zl(spent)} z ${zl(limit)}, zostało ${zl(left)}.`:`⚠ ${name}: przekroczony o ${zl(-left)} (${zl(spent)} z ${zl(limit)}).`;
  });
}
function aSummary(rows,budgets,p,now){
  const here=aIn(rows,p);
  if(!here.length)return[`${p.name}: nie mam zapisanych wydatków.`];
  const total=aSum(here),out=[`${p.name}: ${zl(total)}, paragonów: ${aCount(here)}.`];
  if(p.month){
    const c=aCompare(rows,p,now);
    if(c.before.length){const d=total-aSum(c.before);out.push(`To o ${zl(Math.abs(d))} ${d>=0?"więcej":"mniej"} niż ${c.label}.`);
      const old=Object.fromEntries(aTop(c.before,"cat"));
      const up=aTop(here,"cat").map(([k,g])=>[k,g-(old[k]||0)]).sort((a,b)=>b[1]-a[1])[0];
      if(up&&up[1]>=2000)out.push(`Najbardziej wzrosło: ${up[0]} (+${zl(up[1])}).`)}
    const days=+p.to.slice(8);
    if(c.running&&now.getDate()>=7&&aCount(here)>=3)out.push(`W tym tempie miesiąc skończy się na ok. ${zl(Math.round(total/now.getDate()*days))}.`);
  }
  out.push("Najwięcej poszło na:",...aTop(here,"cat").slice(0,3).map(([k,g],i)=>`${i+1}. ${k}: ${zl(g)} (${Math.round(g/total*100)}%)`));
  const shop=aTop(here,"store")[0];out.push(`Najdroższy sklep: ${shop[0]} (${zl(shop[1])}).`);
  const dep=aSum(here.filter(x=>x.cat==="Kaucja"));
  if(dep>0)out.push(`Kaucje: ${zl(dep)}. Oddając opakowania, możesz je odzyskać.`);
  if(p.month)out.push(...aBudgets(rows,budgets,p));
  return out;
}
const A_HELP=["Zapytaj na przykład:","• Sprawdź paragony","• Podsumuj ten miesiąc","• Ile wydałem w Biedronce w listopadzie?","• Ile poszło na paliwo w tym roku?","• Gdzie najtaniej masło?","• Ustaw budżet 3000 / budżet na paliwo 500","• Znicze to kategoria Znicze i cmentarz"];

function aCategory(q){return(A_CATS.find(([,re])=>new RegExp(re).test(q))||[])[0]}

/* data={receipts,learned,budgets}; zwraca {lines, action?} */
function ask(question,data,now=new Date()){
  const q=aPlain(question).replace(/[?!]/g," ").replace(/\s+/g," ").trim();
  const rows=aRows(data.receipts),budgets=data.budgets;
  if(!q||/^(pomoc|help|co umiesz|co potrafisz)/.test(q))return{lines:A_HELP};

  if(/sprawdz|bledy|czy (wszystko )?(sie )?zgadza/.test(q)&&!/budzet/.test(q)){
    const bad=audit(data.receipts,now);
    return{lines:bad.length?[`Do sprawdzenia: ${bad.length}.`,...bad.slice(0,6).map(b=>b.text)]:[data.receipts.length?"Sprawdziłem zapisane paragony: nie widzę błędów w sumach ani duplikatów.":"Nie ma jeszcze zapisanych paragonów."],
      open:bad.slice(0,6)};
  }

  /* nauka: "X to kategoria Y", "przenieś X do Y" */
  const teach=q.match(/^(?:zapamietaj:? (?:ze )?|przenies )?(.+?) (?:to (?:jest )?(?:kategoria )?|do kategorii |do |ma byc w (?:kategorii )?|nalezy do (?:kategorii )?)(.+)$/);
  if(teach&&!/^(ile|co|gdzie|kiedy|czy|jak|pokaz|ustaw|budzet)\b/.test(q)){
    const cat=CATS.find(c=>plain(c)===teach[2].trim())||aCategory(teach[2]);
    const words=aWords(teach[1]).filter(w=>w.length>=3&&!A_STOP.has(w));
    if(cat&&words.length){
      const stem=words.map(w=>w.length>4?w.replace(/[aeiouy]$/,""):w).join(" ");
      const hit=i=>new RegExp("(^|[^a-z0-9])"+stem).test(aPlain(i.name));
      const found=rows.filter(hit);
      return{lines:[`Zapamiętać, że „${teach[1].trim()}” to ${cat}?`,found.length?`Zmienię też zapisane pozycje (${found.length}): ${[...new Set(found.map(x=>x.name))].slice(0,4).join(", ")}.`:"Zadziała przy następnych paragonach."],
        action:{label:"Tak, zapamiętaj",run:()=>{
          for(const k in data.learned)if(k[0]!=="~"&&hit({name:k}))data.learned[k]=cat;
          data.learned["~"+stem]=cat;
          data.receipts.forEach(r=>r.items.forEach(i=>{if(hit(i))i.cat=cat}));
          return "Zapamiętane."}}};
    }
  }

  /* budżet */
  if(/budzet|limit/.test(q)){
    const cat=aCategory(q),key=cat||"*",num=q.replace(/\b20\d\d\b/,"").match(/(\d{1,3}(?: \d{3})+|\d+)([,.]\d{1,2})?/);
    if(/usun|skasuj|wylacz/.test(q)){
      if(!(key in budgets))return{lines:["Nie ma takiego budżetu."]};
      return{lines:[`Usunąć budżet ${cat?`„${cat}”`:"miesięczny"}?`],action:{label:"Tak, usuń",run:()=>{delete budgets[key];return "Usunięty."}}};
    }
    if(num){const v=Math.round(Number((num[1]+(num[2]||"")).replace(/\s/g,"").replace(",","."))*100);
      return{lines:[`Ustawić budżet ${cat?`„${cat}”`:"miesięczny"}: ${zl(v)}?`],action:{label:"Tak, ustaw",run:()=>{budgets[key]=v;return "Budżet ustawiony. Będę pilnować."}}}}
    const lines=aBudgets(rows,budgets,aMonth(now.getFullYear(),now.getMonth()),cat);
    return{lines:lines.length?lines:["Nie masz jeszcze budżetu. Napisz np. „ustaw budżet 3000”."]};
  }

  if(!rows.length)return{lines:["Nie mam jeszcze żadnych zapisanych paragonów. Dodaj pierwszy, a zacznę liczyć."]};

  const asked=aPeriod(q,now),thisMonth=aMonth(now.getFullYear(),now.getMonth());
  const cat=aCategory(q);
  const words=aWords(q).filter(w=>w.length>=3&&!A_STOP.has(w)&&!/^\d+$/.test(w)&&!A_MONTHS.some(m=>new RegExp("^"+m+"$").test(w)));
  const stores=[...new Set(rows.map(x=>x.store))];
  const store=stores.find(s=>aWords(s)[0]&&words.some(w=>aLike(w,aWords(s)[0])));
  const about=/ile|wydal|kupi|koszt|cen[ay]|najtan|kiedy|poszlo|zaplac/.test(q);

  if(/podsum|raport|jak (mi )?(idzie|wyglada)|przeglad/.test(q))return{lines:aSummary(rows,budgets,asked||thisMonth,now)};
  if(/prognoz|przewid|skonczy/.test(q)){
    const here=aIn(rows,thisMonth),total=aSum(here);
    return{lines:here.length?[`Do dziś: ${zl(total)}.`,`Przy tym tempie na koniec miesiąca wyjdzie ok. ${zl(Math.round(total/now.getDate()*+thisMonth.to.slice(8)))}.`,...(now.getDate()<7?["To dopiero początek miesiąca, więc prognoza jest mało dokładna."]:[])]:["W tym miesiącu nie ma jeszcze wydatków."]};
  }
  if(/porown|wiecej niz|mniej niz|roznic/.test(q)){
    const p=asked?.month?asked:thisMonth,c=aCompare(rows,p,now),a=aSum(aIn(rows,p)),b=aSum(c.before);
    const old=Object.fromEntries(aTop(c.before,"cat")),neu=Object.fromEntries(aTop(aIn(rows,p),"cat"));
    const diff=[...new Set([...Object.keys(old),...Object.keys(neu)])].map(k=>[k,(neu[k]||0)-(old[k]||0)]).filter(d=>d[1]).sort((x,y)=>Math.abs(y[1])-Math.abs(x[1])).slice(0,5);
    return{lines:[`${p.name}: ${zl(a)}`,`${c.label}: ${zl(b)}`,`Różnica: ${a>=b?"+":"−"}${zl(Math.abs(a-b))}`,...diff.map(([k,g])=>`${k}: ${g>0?"+":"−"}${zl(Math.abs(g))}`)]};
  }

  /* konkretny produkt */
  const catWord=w=>A_CATS.some(([,re])=>new RegExp(re).test(w));
  const product=words.filter(w=>!catWord(w)&&!(store&&aWords(store).some(s=>aLike(w,s))));
  if(about&&product.length){
    const match=x=>{const n=aWords(x.name);return product.every(w=>n.some(t=>aLike(w,t)))};
    const found=rows.filter(x=>x.g>0&&match(x)&&(!store||x.store===store));
    if(found.length){
      if(/najtan|cena|ceny|kosztuj/.test(q)){
        const best=new Map();[...found].sort((a,b)=>a.g-b.g).forEach(x=>{if(!best.has(x.store))best.set(x.store,x)});
        return{lines:["Najniższe zapłacone kwoty za pozycję (wg Twoich paragonów):",...[...best.values()].slice(0,5).map(x=>`${x.store}: ${zl(x.g)}, ${x.name}, ${aDay(x.date)}`),"Uwaga: różne opakowania i ilości nie są przeliczane."]};
      }
      const p=asked||{from:"0000",to:"9999",name:"cała historia"},here=aIn(found,p);
      if(!here.length)return{lines:[`${p.name}: nie ma takiej pozycji.`]};
      const last=[...here].sort((a,b)=>b.date.localeCompare(a.date))[0];
      return{lines:[`„${product.join(" ")}”${store?` w ${store}`:""}, ${p.name}: ${zl(aSum(here))}, pozycji: ${here.length}.`,`Ostatnio: ${aDay(last.date)}, ${last.store}, ${zl(last.g)}.`]};
    }
    if(!cat&&!store&&!/najwi|najdro|sredni|ile razy/.test(q))return{lines:[`Nie znalazłem „${product.join(" ")}” na Twoich paragonach.`]};
  }

  const p=asked||thisMonth;
  let here=aIn(rows,p);
  if(cat)here=here.filter(x=>x.cat===cat);
  if(store)here=here.filter(x=>x.store===store);
  const what=[cat,store&&`sklep ${store}`,p.name].filter(Boolean).join(", ");
  const none={lines:[`${what}: brak wydatków.`]};

  if(/najdroz|najwiekszy (zakup|wydatek|paragon)/.test(q))
    return here.length?{lines:[`Najdroższe pozycje (${what}):`,...[...here].sort((a,b)=>b.g-a.g).slice(0,5).map(x=>`${zl(x.g)}: ${x.name}, ${x.store}, ${aDay(x.date)}`)]}:none;
  if(/najwiecej|na co|ranking|kategori|sklep(y|ach|ie)\b/.test(q)){
    if(!here.length)return none;
    const key=/sklep|gdzie/.test(q)&&!store?"store":cat?"name":"cat";
    return{lines:[`${what}:`,...aTop(here,key).slice(0,6).map(([k,g],i)=>`${i+1}. ${k}: ${zl(g)}`)]};
  }
  if(/sredni/.test(q)){
    if(!here.length)return none;
    const first=here.map(x=>x.date).sort()[0],end=p.to<aIso(now)?p.to:aIso(now);
    const start=p.all?first:p.from,days=Math.max(1,Math.round((Date.parse(end)-Date.parse(start))/864e5)+1);
    return{lines:[`${what}:`,`Średnio na paragon: ${zl(Math.round(aSum(here)/aCount(here)))}.`,`Średnio dziennie: ${zl(Math.round(aSum(here)/days))}.`]};
  }
  if(/ile razy|ostatnie zakupy|ostatni(e)? paragon|kiedy/.test(q)){
    if(!here.length)return none;
    const list=[...new Set(here.map(x=>x.id))].map(id=>{const own=here.filter(x=>x.id===id);return{date:own[0].date,store:own[0].store,g:aSum(own)}}).sort((a,b)=>b.date.localeCompare(a.date));
    return{lines:[`${what}: zakupów ${list.length}.`,...list.slice(0,5).map(x=>`${aDay(x.date)}, ${x.store}: ${zl(x.g)}`)]};
  }
  if(cat||store||asked||/ile|wydal|poszlo|wydatk/.test(q))
    return here.length?{lines:[`${what}: ${zl(aSum(here))}.`,...(cat&&store?[]:aTop(here,cat?"store":"cat").slice(0,3).map(([k,g])=>`${k}: ${zl(g)}`))]}:none;
  return{lines:["Tego pytania nie rozumiem. Jestem prostym asystentem od Twoich wydatków.",...A_HELP]};
}
/* ---- kontrola odczytu ---- */
const aAll=d=>d.items.reduce((a,i)=>a+i.g,0);
/* ile razy kwota występuje w odczytanym tekście */
const aSeen=(text,g)=>(text.match(new RegExp("(?<![\\d,.])"+Math.floor(Math.abs(g)/100)+" ?[.,] ?"+String(Math.abs(g)%100).padStart(2,"0")+"(?!\\d)","g"))||[]).length;
const A_SUMLINE=/suma|razem|zaplat|sprzed|ptu|vat|platn|rozlicz|liczeni|karta|gotow|reszta|obniz|rabat|opust|upust|nip|regon/;

/* lista możliwych poprawek; auto=true tylko, gdy odczytany tekst je potwierdza */
function findFixes(d,text="",now=new Date()){
  const out=[],lines=text.split("\n").map(l=>l.trim()).filter(Boolean),sum=aAll(d);
  /* rok: świeży paragon odczytany jako sprzed roku */
  if(/^\d{4}-/.test(d.date)){
    const fixed=now.getFullYear()+d.date.slice(4),age=(now-Date.parse(d.date))/864e5,fresh=(now-Date.parse(fixed))/864e5;
    if(age>330&&fresh>=-1&&fresh<=30)out.push({auto:!!text,kind:"date",label:`Zmień datę na ${aDay(fixed)}`,done:`Poprawiłem rok w dacie: ${aDay(d.date)} → ${aDay(fixed)}.`,run:x=>{x.date=fixed}});
  }
  const real=d.items.filter(i=>i.g);
  if(!real.length)return out;
  if(d.paid==null){
    if(aSeen(text,sum)>=2)out.push({auto:true,kind:"paid",label:`Ustaw sumę ${zl(sum)}`,done:`Uzupełniłem sumę z paragonu: ${zl(sum)}.`,run:x=>{x.paid=sum}});
    return out;
  }
  const diff=d.paid-sum;
  if(!diff)return out;
  const sure=aSeen(text,d.paid)>=2;
  const price=(item,g,auto,why)=>{const n=d.items.indexOf(item),old=item.g;
    out.push({auto:auto&&sure,kind:"price",label:`${item.name||"Pozycja"}: ${zl(old)} → ${zl(g)}`,done:`${why} ${item.name}: ${zl(old)} → ${zl(g)}.`,run:x=>{x.items[n].g=g;x.items[n].check=false}})};

  /* ilość × cena z paragonu */
  const calc=[...text.matchAll(/(\d+(?:[.,]\d{1,3})?)\s*(?:szt\.?\s*)?[x×*]\s*(\d+[.,]\d\d)/gi)].map(m=>Math.round(Number(m[1].replace(",","."))*Number(m[2].replace(",","."))*100));
  const byCalc=real.filter(i=>!calc.includes(i.g)&&calc.includes(i.g+diff));
  byCalc.forEach(i=>price(i,i.g+diff,byCalc.length===1,"Przeliczyłem ilość × cenę."));

  /* obniżka, której kwoty nie dało się odczytać */
  const cuts=lines.map((l,n)=>[aPlain(l),n]).filter(([l])=>/obni[zs]k|rabat|opust|upust/.test(l)&&!/suma/.test(l));
  if(diff<0&&cuts.length&&!byCalc.length){
    let target=real.length===1?real[0]:null;
    if(!target&&cuts.length===1){
      for(let n=cuts[0][1]-1;n>=Math.max(0,cuts[0][1]-3)&&!target;n--){
        const w=aWords(lines[n]),hit=real.filter(i=>aWords(i.name)[0]?.length>=3&&w.includes(aWords(i.name)[0]));
        if(hit.length)target=hit.at(-1);
      }
    }
    if(target&&-diff<=target.g/2)price(target,target.g+diff,true,`Odjąłem obniżkę ${zl(-diff)}.`);
  }

  /* pominięta pozycja: w tekście jest linia z brakującą kwotą */
  if(diff>0){
    const used=real.map(i=>aWords(i.name)[0]);
    lines.filter(l=>aSeen(l,diff)&&/[a-ząćęłńóśźż]{3}/i.test(l)&&!A_SUMLINE.test(aPlain(l))&&!used.includes(aWords(l)[0])).slice(0,2).forEach(l=>{
      const name=l.replace(/\s+(?:[A-G]\s+)?\d+([.,]\d+)?\s*(szt\.?)?\s*[x×*].*$/i,"").replace(/\s*-?\d+[.,]\d\d\s*[A-G]?$/i,"").trim();
      out.push({auto:false,kind:"add",label:`Dodaj pominięte: ${name} ${zl(diff)}`,done:`Dodałem ${name}.`,run:x=>{x.items.push({name,g:diff,cat:guessCat(name,x.store||"",{})})}});
    });
  }
  /* pozycja policzona dwa razy */
  if(diff<0){
    const twin=real.find(i=>i.g===-diff&&real.some(o=>o!==i&&o.g===i.g&&aPlain(o.name)===aPlain(i.name)));
    if(twin){const n=d.items.lastIndexOf(real.filter(o=>o.g===twin.g&&aPlain(o.name)===aPlain(twin.name)).at(-1));
      out.push({auto:false,kind:"dup",label:`Usuń powtórzone: ${twin.name} ${zl(twin.g)}`,done:`Usunąłem powtórzenie.`,run:x=>{x.items.splice(n,1)}})}
  }
  /* jedna cyfra pomylona (np. 3 i 8) */
  const SWAP={0:"89",1:"7",3:"589",5:"369",6:"58",7:"1",8:"0369",9:"0358"},guess=[];
  real.forEach(i=>{const s=String(i.g);[...s].forEach((c,k)=>{for(const r of SWAP[c]||""){const g=Number(s.slice(0,k)+r+s.slice(k+1));if(g-i.g===diff)guess.push([i,g])}})});
  if(guess.length<=3)guess.filter(([i])=>!out.some(f=>f.kind==="price"&&f.label.startsWith(i.name+":"))).forEach(([i,g])=>price(i,g,false,"Poprawiłem cyfrę."));
  /* to suma została źle odczytana */
  if(aSeen(text,sum)>=2&&!sure)out.push({auto:false,kind:"paid",label:`Suma na paragonie to ${zl(sum)}`,done:`Poprawiłem sumę na ${zl(sum)}.`,run:x=>{x.paid=sum}});
  return out;
}
/* stosuje pewne poprawki i zwraca opisy tego, co zmieniło */
function autoFix(d,text,now){
  const notes=[];
  for(let k=0;k<4;k++){
    const f=findFixes(d,text,now).find(x=>x.auto);
    if(!f)break;
    f.run(d);notes.push(f.done);
  }
  return notes;
}
/* przegląd zapisanych paragonów */
function audit(receipts,now=new Date()){
  const out=[];
  [...receipts].sort((a,b)=>b.date.localeCompare(a.date)).forEach(r=>{
    const why=[],s=aAll(r);
    if(r.paid!=null&&r.paid!==s)why.push(`suma pozycji ${zl(s)}, na paragonie ${zl(r.paid)}`);
    if((now-Date.parse(r.date))<-2*864e5)why.push("data z przyszłości");
    if(receipts.some(o=>o!==r&&o.date===r.date&&aAll(o)===s))why.push("możliwy duplikat");
    if(r.items.some(i=>/^(różnica|pozycja)$/i.test(i.name)))why.push("pozycja bez nazwy");
    if(why.length)out.push({r,text:`${aDay(r.date)}, ${r.store}: ${why.join("; ")}.`});
  });
  return out;
}
if(typeof module!=="undefined")module.exports={ask};

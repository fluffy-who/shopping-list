{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const X='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const CAM='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/></svg>';
const dlg=(id,title,body,foot='')=>`<dialog id="${id}" aria-labelledby="${id}h"><div class="dh"><h2 id="${id}h">${title}</h2><button data-close aria-label="Close">${X}</button></div><div class="db" id="${id}b">${body}</div>${foot}</dialog>`;
$('root').innerHTML=`<header><div class="wrap"><div class="hd"><div><h1>Shopping list</h1><p id="upd"></p></div></div>
</div></header>
<main class="wrap"><label class="ck cmp"><input type="checkbox" id="cmp">Compare with Coop and Famila</label><section class="tot" id="tot" aria-label="Total price of the list in each store"></section><div class="bar"><div class="seg" role="group" aria-label="Which items"><button id="v-buy"></button><button id="v-all"></button></div>
<input type="search" id="q" placeholder="Search in Slovenian or English" aria-label="Search items" autocomplete="off">
<div class="chips" id="chips" role="group" aria-label="Where to buy"></div><p class="hint" id="hint"></p><div class="sum" id="sum"></div></div><div id="list"></div><p class="hint mineis" id="mineis"></p></main>`
+dlg('dd','','')+'<div class="toast" id="toast" role="status" hidden><span></span><button id="undo">Undo</button></div>';

const CATS=['Produce','Dairy and eggs','Meat and fish','Pasta','Pantry','Chilled and frozen','Drinks','Household','Personal care','Other'],UNITS=['kg','L','piece','roll','wash','sheet','m'];
const SIZES={kg:[['g',.001],['kg',1]],L:[['ml',.001],['cl',.01],['L',1]]};
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
const num=v=>{const n=parseFloat(String(v??'').replace(/[€\s]/g,'').replace(',','.'));return isFinite(n)&&n>0?n:null};
const eur=n=>'€'+n.toFixed(2),rd=n=>+n.toFixed(n<.1?3:2),r3=n=>+n.toFixed(3);
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const day=s=>{const [y,m,d]=String(s||'').split('-').map(Number);return y?d+' '+MON[m-1]+(y!==new Date().getFullYear()?' '+y:''):''};
const ls=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('pc2-'+k));localStorage.setItem('pc2-'+k,JSON.stringify(v))}catch{return null}};
const copy=o=>JSON.parse(JSON.stringify(o));
const per=u=>'per '+u;
const sizeText=(s,u)=>u==='kg'?(s<1?r3(s*1000)+' g':r3(s)+' kg'):u==='L'?(s<1?r3(s*1000)+' ml':r3(s)+' L'):r3(s)+' '+u+(s===1||u==='m'?'':u==='wash'?'es':'s');

/* how a price is shown: vegetables and fruit per kg, everything else for the whole pack */
const refSize=it=>it.prices?.spar?.s||Object.values(it.prices||{}).find(p=>p?.s)?.s||1;
const byWeight=(o,it)=>it.unit==='kg'&&o.s===1&&refSize(it)!==1&&!/\b1 kg\b/.test(o.n||'');
const shown=(o,it)=>it.cat==='Produce'&&it.unit==='kg'?{v:o.u,t:'per kg'}:byWeight(o,it)?{v:o.u*refSize(it),t:sizeText(refSize(it),it.unit)}:{v:o.p,t:sizeText(o.s,it.unit)};
const said=(o,it)=>{const x=shown(o,it);return eur(x.v)+(x.t==='per kg'?' ':' for ')+x.t};

const BAKED=JSON.parse($('data').textContent);
let items=new Map(BAKED.items.map(i=>[i.id,i])),stores=BAKED.stores;
const mine=Object.assign({done:{}},ls('mine')),ui=Object.assign({view:'buy',f:'any',q:'',cmp:false},ls('ui')||{},{q:''});
const keep=()=>ls('mine',mine);
/* Every browser has its own list. It starts as a copy of the shared list, and the first change or tick makes it separate: from then on nobody else's changes touch it. Only product names and prices are shared. */
const isOn=(id,it)=>mine.list?!!mine.list[id]:!!it.on;
const ownList=()=>{if(!mine.list){mine.list={};for(const [id,it] of items)if(it.on)mine.list[id]=1}};
const setOn=(id,v)=>{ownList();if(v)mine.list[id]=1;else delete mine.list[id]};
const setMany=(ids,v)=>{ownList();for(const id of ids)setOn(id,v)};
if(!mine.list&&(Object.keys(mine.on||{}).length||Object.keys(mine.done).length)){const o=mine.on||{};ownList();for(const id in o)setOn(id,o[id])}
delete mine.on;delete mine.was;keep();

/* prices */
/* a flyer price can keep the online store price underneath (next). It takes over when the offer ends */
const live=e=>e?.next?.p&&e.until&&e.until<today()?e.next:e;
function eff(it,st){
  const e=live(it.prices?.[st.id]);if(!e)return null;
  const past=!!(e.until&&e.until<today());
  let o=e.p&&e.s?{p:e.p,s:e.s,n:e.n,e,old:past,mem:false}:null;
  if(o&&past&&e.after)o={...o,p:e.after,old:false};
  const m=e.member;
  if(st.card&&m?.p&&m.s&&!past&&(!o||m.p/m.s<o.p/o.s))o={p:m.p,s:m.s,n:m.n||e.n,e,old:false,mem:true};
  if(!o)return null;o.u=o.p/o.s;return o;
}
function look(it){
  let best=null,n=0;const c={};
  for(const s of stores){const o=eff(it,s);if(!o)continue;c[s.id]=o;if(o.old)continue;n++;if(!best||rd(o.u)<rd(best.u))best={...o,st:s}}
  const sp=c.spar;return {c,best,n,save:best&&sp&&!sp.old&&best.st.id!=='spar'?(sp.u-best.u)*sp.s*(it.qty||1):0};
}
const when=o=>{const e=o.e;return o.old?'old, ended '+day(e.until):e.src==='flyer'||e.src==='other'||e.src==='own'||e.src==='shop'?(e.until&&e.until<today()?'regular price':e.src==='other'||e.src==='shop'?'check price':'until '+day(e.until)):day(e.d)};
const long=o=>{const e=o.e,en=e.until?(e.until<today()?(e.after?' The offer has ended.':' It ended on '+day(e.until)+'.'):' Valid until '+day(e.until)+'.'):'';
  return (e.src==='online'?'Online store, '+day(e.d)+'.':e.src==='web'?'Found online on '+day(e.d)+'.':e.src==='receipt'?'From a receipt, '+day(e.d)+'.':e.src==='tag'?'Seen in the store on '+day(e.d)+'.':e.src==='shop'?'From Famila’s online store in Mestre on '+day(e.d)+', so check it in the store.':e.src==='other'?'From the flyer of another store in the chain, so check it in the store.':'From the flyer for this store.')+en};

/* without the comparison only Spar is shown. A Spar price is orange when another store has a current price that is better for the same amount */
const HINT={"on": "Spar prices include member card discounts. Coop and Famila prices are for everyone. Violet is the best value for the amount you get, so a bigger pack can cost more and still win. Offers that have ended don’t count. “Check price” means it comes from another store’s flyer or online store.", "off": "Spar prices include member card discounts. Tap a price to see all stores."};
const elsewhere=l=>{const s=l.c.spar;return !!s&&stores.some(t=>{const o=l.c[t.id];return t.id!=='spar'&&o&&!o.old&&rd(o.u)<rd(s.u)})};

/* list */
const rows=new Map();
function rowHTML(id,it,l){
  const on=isOn(id,it),buy=ui.view==='buy'&&on,t=it.word||it.name,b=l.best;
  const left=buy?`<label class="tick"><input type="checkbox" id="t-${esc(id)}" data-tick="${esc(id)}" ${mine.done[id]?'checked':''} aria-label="Bought ${esc(t)}"></label>`
   :`<button class="plus" id="t-${esc(id)}" data-buy="${esc(id)}" aria-pressed="${on}" aria-label="${on?'Take off':'Put on'} the list: ${esc(t)}"><svg class="i" viewBox="0 0 24 24"><path d="${on?'M4 12l6 6L20 6':'M12 5v14M5 12h14'}"/></svg></button>`;
  const sp=l.c.spar,hi=elsewhere(l),cells=!ui.cmp?`<div class="c${hi?' hi':''}"><b>${sp?eur(shown(sp,it).v):'–'}</b>${sp?`<span>${esc(shown(sp,it).t)}</span>`:''}${esc(sp?when(sp):'no Spar price')}${hi?'<i class="sr">, cheaper elsewhere</i>':''}</div>`:stores.filter((s,i)=>i<3||l.c[s.id]).map(s=>{const o=l.c[s.id];return `<div class="c${o&&!o.old&&l.n>1&&rd(o.u)===rd(b.u)?' best':''}">${esc(s.name)}<b>${o?eur(shown(o,it).v):'–'}</b>${o?`<span>${esc(shown(o,it).t)}</span>`:''}${esc(o?when(o):'no price')}</div>`}).join('');
  return `${left}<button class="nm" id="n-${esc(id)}" data-open="${esc(id)}">${esc(t)}${(it.qty||1)>1?' × '+esc(it.qty):''}<small>${it.word?esc(it.name)+'<br>':''}${ui.cmp&&b&&l.n>1&&b.st.id!=='spar'?esc(b.st.name)+': '+esc(b.n):''}</small></button><div class="cells" data-open="${esc(id)}">${cells}</div>`;
}
/* the whole list in each store, always for the amount in the usual pack, so the stores can be compared */
function totals(all){
  const on=all.filter(x=>isOn(x.id,x.it));
  $('tot').hidden=!on.length;
  const h=`<h2>Your whole list</h2><div class="ts">${stores.filter(s=>ui.cmp||s.id==='spar').map(s=>{let t=0,n=0,old=0,d=0;
    for(const {it,l} of on){const o=l.c[s.id];if(!o)continue;const k=refSize(it)*(it.qty||1);t+=o.u*k;n++;if(o.old)old++;if(l.c.spar)d+=(o.u-l.c.spar.u)*k}
    const miss=on.length-n;
    return `<div class="t"><h3>${esc(s.name)}</h3><b>${n?eur(t):'–'}</b><p>${n} of ${on.length} items</p><p class="ms">${miss?miss+' missing':'Nothing missing'}</p>${old?`<p>${old} old price${old>1?'s':''}</p>`:''}${s.id!=='spar'&&n?`<p class="df">${Math.abs(d)<.5?'Same as Spar':eur(Math.abs(d))+(d<0?' less':' more')+' than Spar'} for the same items</p>`:''}</div>`}).join('')}</div>${ui.cmp?'<p class="hint">A store with many missing items has a lower total. Totals count the amount in the usual Spar pack, in every store.</p>':''}`;
  if($('tot')._h!==h){$('tot')._h=h;$('tot').innerHTML=h}
}
function render(){
  const all=[...items].map(([id,it])=>({id,it,l:look(it)})),view=ui.view==='buy'?all.filter(x=>isOn(x.id,x.it)):all;
  const uf=ui.cmp?ui.f:'any';$('cmp').checked=!!ui.cmp;$('hint').textContent=ui.cmp?HINT.on:HINT.off;$('chips').hidden=!ui.cmp;$('list').classList.toggle('one',!ui.cmp);
  totals(all);
  $('v-buy').textContent=`To buy (${all.filter(x=>isOn(x.id,x.it)&&!mine.done[x.id]).length})`;$('v-all').textContent=`All items (${all.length})`;
  $('v-buy').setAttribute('aria-pressed',ui.view==='buy');$('v-all').setAttribute('aria-pressed',ui.view==='all');
  const newest=all.reduce((m,x)=>{for(const e of Object.values(x.it.prices||{}))if(e?.d>m)m=e.d;return m},'');
  $('upd').textContent=newest?'Prices last updated '+day(newest):'';
  const at=x=>x.l.best?.st.id||'none',cnt={};for(const x of view)if(ui.view==='all'||!mine.done[x.id])cnt[at(x)]=(cnt[at(x)]||0)+1;
  if(ui.f!=='any'&&!stores.some(s=>s.id===ui.f))ui.f='any';
  const ch=[['any','Any store'],...stores.filter(s=>cnt[s.id]||ui.f===s.id).map(s=>[s.id,`Best at ${s.name} (${cnt[s.id]||0})`])],sig=JSON.stringify([ch,ui.f]);
  if($('chips').dataset.s!==sig){const foc=document.activeElement?.dataset?.f;$('chips').dataset.s=sig;$('chips').innerHTML=ch.map(([k,t])=>`<button data-f="${esc(k)}" aria-pressed="${ui.f===k}">${esc(t)}</button>`).join('');if(foc)$('chips').querySelector(`[data-f="${CSS.escape(foc)}"]`)?.focus()}
  /* every typed word must be somewhere in the names or in Spar's Slovenian product name. Hidden search words (find) match from their first letter, and a last vowel is ignored in longer words, so vložke finds vložki. Short words match only at the start of a word, so tea does not find steak. A search in To buy also finds what is not on the list yet */
  const nq=norm(ui.q).trim(),words=nq.split(/\s+/).map(w=>w.length>5?w.replace(/[aeiou]$/,''):w),hit=x=>{if(!nq)return true;const t=norm([x.it.name,x.it.word,(x.it.link||'').split('/p/')[1]?.replace(/-/g,' '),...Object.values(x.it.prices||{}).map(p=>p?.n)].join(' '));const h=' '+norm(x.it.find);const n=' '+t.replace(/[^a-z0-9]+/g,' ');return words.every(w=>h.includes(' '+w)||(/^[a-z]{1,4}$/.test(w)?n.includes(' '+w):t.includes(w)))};
  const show=view.filter(x=>(uf==='any'||at(x)===uf)&&hit(x)),more=nq&&ui.view==='buy'?all.filter(x=>!isOn(x.id,x.it)&&(uf==='any'||at(x)===uf)&&hit(x)):[];
  const save=view.filter(x=>!mine.done[x.id]).reduce((a,x)=>a+x.l.save,0),done=view.filter(x=>mine.done[x.id]);
  const hi=show.filter(x=>!mine.done[x.id]&&elsewhere(x.l)).length,guide=hi?`<span><i class="sw"></i>${hi===1?'1 orange price is':hi+' orange prices are'} cheaper at Coop or Famila.</span>`:'<span></span>';
  const btn=ui.view!=='buy'?'':(done.length?`<button class="quiet" id="untick">Untick all (${done.length})</button>`:'')+(view.length&&!nq&&uf==='any'?'<button class="quiet dang" id="clear">Clear list</button>':''),info=!ui.cmp?guide:ui.view==='buy'&&save>=.5&&!nq?`<span>Buying at the cheapest store saves about <strong>${eur(save)}</strong> compared with Spar.</span>`:'<span></span>';
  $('sum').innerHTML=!ui.cmp||ui.view==='buy'?info+(btn?`<span class="acts">${btn}</span>`:''):'';
  const by=(a,b)=>(a.it.word||a.it.name).localeCompare(b.it.word||b.it.name,'sl'),groups=[],open=show.filter(x=>ui.view==='all'||!mine.done[x.id]);
  for(const c of CATS){const g=open.filter(x=>(CATS.includes(x.it.cat)?x.it.cat:'Other')===c).sort(by);if(g.length)groups.push([c,g])}
  if(ui.view==='buy'){const g=show.filter(x=>mine.done[x.id]).sort(by);if(g.length)groups.push(['Bought',g])}
  if(more.length)groups.push(['Not on your list',more.sort(by)])
  const L=$('list'),want=[],foc=document.activeElement?.id;
  for(const [t,g] of groups){let h=rows.get('h:'+t);if(!h){h=document.createElement('h2');h.textContent=t;rows.set('h:'+t,h)}want.push(h);
    for(const x of g){const html=rowHTML(x.id,x.it,x.l);let r=rows.get(x.id);if(!r){r=document.createElement('div');rows.set(x.id,r)}const c='row'+(ui.view==='buy'&&mine.done[x.id]&&isOn(x.id,x.it)?' done':'');if(r.className!==c)r.className=c;if(r._h!==html){r._h=html;r.innerHTML=html}want.push(r)}}
  if(!want.length){const m=rows.get('msg')||document.createElement('div');rows.set('msg',m);m.className='msg';m.innerHTML=nq||uf!=='any'?'<h2>Nothing matches</h2><p>Try another word, or choose Any store.</p>':ui.view==='buy'?'<h2>Nothing left to buy</h2><p>Open All items and tap the plus next to what you need.</p>'+(back().length?'<button id="back">Put the last list back</button>':''):'<h2>The list is empty</h2><p>Come back later.</p>';want.push(m)}
  let p=L.firstChild;for(const w of want){if(p===w)p=p.nextSibling;else L.insertBefore(w,p)}while(p){const n=p.nextSibling;p.remove();p=n}
  if(foc&&document.activeElement?.id!==foc&&!document.querySelector('dialog[open]'))$(foc)?.focus({preventScroll:true});
  const same=!mine.list||[...items].every(([id,it])=>!!mine.list[id]===!!it.on);
  const mh=mine.list?'This list is yours, saved only in this browser. Changes other people make to their lists don’t change it.'+(same?'':' <button class="quiet" id="shared">Start again from the shared list</button>'):'You are looking at the shared list. When you tick, add or remove something, it becomes your own list in this browser.';
  if($('mineis')._h!==mh){$('mineis')._h=mh;$('mineis').innerHTML=mh}
  if(openId&&$('dd').open)detail(openId);
}

/* saving */
let undoFn=null,tt;
function toast(t,fn,ms=8000){$('toast').firstElementChild.textContent=t;undoFn=fn||null;$('undo').hidden=!fn;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(hide,ms);([...document.querySelectorAll('dialog[open]')].pop()||document.body).append($('toast'))}
function hide(){$('toast').hidden=true;document.body.append($('toast'))}
$('undo').onclick=()=>{const f=undoFn;hide();f?.()};
/* details */
let openId=null;
function detail(id){
  const it=items.get(id);if(!it){$('dd').close();return}openId=id;const l=look(it);$('ddh').textContent=it.word||it.name;
  const spl=it.link&&/^https:\/\//.test(it.link);
  const h=`<p>${esc(it.name)}</p><div class="acts"><button data-a="on">${isOn(id,it)?'Take off my list':'Put on my list'}</button></div>
  ${stores.map(s=>{const o=l.c[s.id],e=it.prices?.[s.id],m=e?.member;
    const mt=m?.p&&!o?.mem?`<p class="w">With the member card: ${esc(m.n&&m.n!==e.n?m.n+', ':'')}${m.s?esc(said({p:m.p,s:m.s,u:m.p/m.s,n:m.n||e.n},it)):eur(m.p)}${e.until?', until '+esc(day(e.until)):''}.</p>`:'';
    if(!o&&!mt)return '';
    return `<div class="sp${o&&l.n>1&&l.best.st.id===s.id?' best':''}"><div><h3>${esc(s.name)}</h3><p>${esc(o?.n||'No price yet')}</p></div><div>${o?`<div class="num">${eur(shown(o,it).v)}</div><p class="r">${esc(shown(o,it).t)}</p>`:''}</div>${o?`<p class="w">${o.mem?'With the card. ':''}${byWeight(o,it)?`Sold by weight, ${eur(o.p)} per kg. `:shown(o,it).t==='per kg'?(o.s===1?'':`${eur(o.p)} for ${esc(sizeText(o.s,it.unit))}. `):it.unit==='kg'||it.unit==='L'?`That is ${eur(o.u)} ${esc(per(it.unit))}. `:''}${esc(long(o))}</p>`:''}${mt}${s.id==='spar'&&spl?`<p class="w"><a href="${esc(it.link)}" target="_blank" rel="noopener">Open it in Spar’s online store</a></p>`:''}</div>`}).join('')}
`;
  const b=$('ddb');if(b._h!==h){const t=$('dd').scrollTop;b._h=h;b.innerHTML=h;$('dd').scrollTop=t}
  if(!$('dd').open){$('dd').showModal();$('dd').scrollTop=0}
}
$('dd').addEventListener('close',()=>{openId=null});
$('ddb').onclick=e=>{const t=e.target.closest('button');if(!t)return;const id=openId,it=items.get(id),a=t.dataset.a,s=t.dataset.s;
  if(a==='on'){{setOn(id,!isOn(id,it));delete mine.done[id];keep();render()}}

};
/* events */
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>{if(d.contains($('toast')))document.body.append($('toast'))}));
const setUi=o=>{Object.assign(ui,o);ls('ui',{view:ui.view,f:ui.f,cmp:ui.cmp});render()};
$('cmp').onchange=e=>setUi({cmp:e.target.checked});$('v-buy').onclick=()=>setUi({view:'buy'});$('v-all').onclick=()=>setUi({view:'all'});$('q').oninput=e=>{ui.q=e.target.value;render()};
$('chips').onclick=e=>{const f=e.target.dataset.f;if(f)setUi({f})};
const back=()=>(ls('last')||[]).filter(id=>items.has(id));
function clearList(){const ids=[...items].filter(([id,it])=>isOn(id,it)).map(x=>x[0]),dn={...mine.done};if(!ids.length)return;ls('last',ids);setMany(ids,false);mine.done={};keep();render();scrollTo(0,0);
  toast(`The list is cleared (${ids.length} item${ids.length>1?'s':''})`,()=>{setMany(ids,true);mine.done=dn;keep();render()},20000)}
$('mineis').onclick=e=>{if(e.target.id!=='shared')return;const was=copy(mine);delete mine.list;mine.done={};keep();render();scrollTo(0,0);toast('This is the shared list again',()=>{Object.assign(mine,was);keep();render()},20000)};
$('sum').onclick=e=>{if(e.target.id==='clear')return clearList();if(e.target.id==='untick'){const was={...mine.done};mine.done={};keep();render();toast('Everything is unticked',()=>{mine.done=was;keep();render()})}};
$('list').onclick=e=>{const b=e.target.closest('button,[data-open]');if(!b)return;if(b.id==='back'){hide();setMany(back(),true);keep();render();return}const d=b.dataset;if(d.open)detail(d.open);else if(d.buy){const it=items.get(d.buy);{setOn(d.buy,!isOn(d.buy,it));delete mine.done[d.buy];keep();render()}}};
$('list').onchange=e=>{const id=e.target.dataset.tick;if(id){ownList();if(e.target.checked)mine.done[id]=1;else delete mine.done[id];keep();render()}};

/* start, then look for newer prices every minute and when the page is opened again */
render();
let last=$('data').textContent;
async function refresh(){try{const r=await fetch('list.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const t=await r.text();if(t===last)return;const d=JSON.parse(t);if(!Array.isArray(d.items))return;last=t;items=new Map(d.items.map(i=>[i.id,i]));stores=d.stores;render()}catch{}}
setInterval(()=>document.hidden||refresh(),60000);document.addEventListener('visibilitychange',()=>document.hidden||refresh());
}

if (/FudoolAndroidUnified/.test(navigator.userAgent)) {
  document.documentElement.classList.add('fudool-android-shell');
}
(()=>{"use strict";
const ar=document.documentElement.lang==='ar',tr=(a,e)=>ar?a:e,pre=ar?'':'/en';
const views=[...document.querySelectorAll('[data-v5-view]')],nav=[...document.querySelectorAll('.v5-nav a')],detail=document.querySelector('#v5-series-detail'),series=document.querySelector('#v5-series'),latest=document.querySelector('#v5-latest'),popular=document.querySelector('#v5-popular');
const offline=location.hostname==='appassets.androidplatform.net'||/FudoolAndroidOffline|FudoolAndroidUnified/.test(navigator.userAgent),nativeApp=/FudoolAndroid/.test(navigator.userAgent);
const config={welcome:['تعرّف على كوكب فضول','Meet Kokab Fodool','brand.webp','puzzle',false],'arabic-letters':['الحروف العربية','Arabic letters','letters.webp','letter-match',true],'arabic-numbers':['الأرقام العربية','Arabic numbers','numbers.webp','counting',true],'english-fun':['الإنجليزية مع لُمعة','English with Lumaa','english-round.webp','english-abc',true],'english-numbers':['الأرقام الإنجليزية مع لُمعة','English numbers with Lumaa','english-numbers-badge.webp','counting',true],mishal:['مغامرات مشعال','Mishaal adventures','mishal.webp','world-mishaal',false],robo:['واو! مع روبّو','Wow with Robo','robo.webp','robo-lab',false],guess:['خمّن مع فضول','Guess with Fudool','guess.webp','sound-quiz',false],'what-if':['ماذا لو؟','What if?','what-if-cover.webp','space-journey',false],'short-stories':['القصص التعليمية','Learning stories','stories-round.webp','memory',false]};
const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
function button(text,cls,fn){const b=node('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}
function link(text,cls,href){const a=node('a',cls,text);a.href=href;return a}
function image(src){const im=node('img');im.src=src;im.alt='';im.loading='lazy';im.decoding='async';return im}
let promise;
function catalog(){return promise||(promise=fetch('/assets/app-learning-v5.json',{cache:offline?'default':'no-cache'}).then(r=>{if(!r.ok)throw Error('catalog');return r.json()}).catch(e=>{promise=null;throw e}))}
let token=0;
// The packaged index always opens immediately. Add only validated public videos.
const savedChannel='fudool-public-catalog-1';
const channelEnabled=location.hostname==='appassets.androidplatform.net';
const room=window.createEpisodeRoom({catalog,openExternal,channelEnabled,ar,tr,node,link,button,image});
const watchEpisode=ep=>room.open(ep.video.slice(-11));
let checked=0, checking=false;
function mergeChannel(base,remote){
 if(!Array.isArray(remote.series)||remote.series.length!==base.series.length||!Array.isArray(remote.latest))throw Error('catalog');
 const merged=JSON.parse(JSON.stringify(base));
 const added=new Set();
 for(const group of merged.series){
  const extra=remote.series.find(x=>x.id===group.id);
  for(const lang of ['ar','en']){
   const local=group[lang].episodes;
   const existing=new Set(local.map(e=>e.video.slice(-11)));
   const fresh=[];
   for(const e of extra[lang].episodes){
    const id=/^https:\/\/www\.youtube\.com\/(?:shorts\/|watch\?v=)([\w-]{11})$/.exec(e.video)?.[1];
    if(!id||typeof e.title!=='string'||e.title.length>180)throw Error('video');
    if(existing.has(id))continue;
    existing.add(id);added.add(id);
    fresh.push({title:e.title,video:e.video,image:'/channel-live/'+id+'.jpg',category:e.category==='numbers'?'numbers':'letters',route:'/series/'+group.id+'/video-'+id+'/'});
   }
   group[lang].episodes=[...fresh,...local];
  }
 }
 const all=merged.series.flatMap(s=>s[ar?'ar':'en'].episodes);
 const latestItems=remote.latest.slice(0,4).map(id=>all.find(e=>e.video.endsWith(id)));
 if(!added.size||latestItems.length!==4||latestItems.some(e=>!e))return false;
 promise=Promise.resolve(merged);
 room.changed();
 const label=document.querySelector('[data-v5-view="learn"] .v5-hero-label');
 if(label)label.textContent=label.textContent.replace(/\d+ (?=فيديو|videos)/,all.length+' ');
 latest.querySelector('.v5-episode-grid').replaceChildren(...latestItems.map(e=>{
  const item=button('','v5-episode',()=>watchEpisode(e));item.dataset.videoKey=(e.video||'').slice(-11);
  const art=node('span','v5-episode-art');
  art.append(image(e.image),node('span','v5-play-circle','▶'));
  item.append(art,node('strong','',e.title));return item;
 }));
 const match=location.hash.match(/^#v5-series-([a-z-]+)/);
 if(match&&config[match[1]])showSeries(match[1]);
 return true;
}
let bundled;
async function refreshChannel(){
 if(!channelEnabled||checking||Date.now()-checked<3600000)return;
 checking=true;
 try{
  bundled??=await catalog();
  if(!checked)try{mergeChannel(bundled,JSON.parse(localStorage.getItem(savedChannel)))}catch{}
  if(!navigator.onLine)return;
  const response=await fetch('/channel-live/catalog',{cache:'no-store',credentials:'omit'});
  if(!response.ok)return;
  const remote=await response.json();
  if(mergeChannel(bundled,remote))localStorage.setItem(savedChannel,JSON.stringify(remote));
  checked=Date.now();
 }catch{}finally{checking=false}
}
if(channelEnabled){
 document.addEventListener('error',event=>{
  const img=event.target;
  if(img instanceof HTMLImageElement&&img.getAttribute('src')?.startsWith('/channel-live/'))img.src='/assets/brand.webp';
 },true);
 const watch=()=>{if(!document.hidden&&location.hash.startsWith('#v5-'))refreshChannel()};
 window.addEventListener('online',()=>{checked=0;refreshChannel()});document.addEventListener('visibilitychange',watch);
 window.addEventListener('hashchange',watch);setInterval(watch,3600000);refreshChannel();
}

function showSeries(id,slug){
 const current=++token,c=config[id];detail.hidden=false;series.hidden=true;latest.hidden=true;if(popular)popular.hidden=true;detail.replaceChildren();
 detail.append(link(tr('كل السلاسل','All series'),'v5-text-button','#v5-watch'));
 const hero=node('div','v5-series-detail-hero'),copy=node('div');copy.append(node('h1','',c[ar?0:1]),node('p','',tr('شاهد الحلقات واختر نشاطك التالي.','Watch episodes and choose your next activity.')));hero.append(copy,image('/assets/'+c[2]));detail.append(hero);
 const holder=node('div','v5-detail-content');holder.append(node('p','app-note',tr('جاري تحميل الحلقات…','Loading episodes…')));detail.append(holder);
 catalog().then(data=>{if(current!==token)return;const group=data.series.find(x=>x.id===(id==='english-numbers'?'english-fun':id));if(!group)throw Error('series');const source=group[ar?'ar':'en'],local=id==='english-numbers'?{...source,episodes:source.episodes.filter(e=>e.category==='numbers')}:source;holder.replaceChildren();
 const actions=node('div','v5-detail-actions');actions.append(link(tr('العب وتدرّب','Play & practise'),'v5-series-open',pre+'/games/'+c[3]+'/'));if(c[4])actions.append(button(tr('أوراق العمل','Worksheets'),'v5-series-open',()=>openExternal(pre+(id==='english-numbers'?'/grown-ups/practice/english-numbers/':'/grown-ups/'))));if(id==='english-fun')actions.append(link(tr('الأرقام الإنجليزية','English numbers'),'v5-series-open','#v5-series-english-numbers'));if(local.playlist)actions.append(button(tr('قائمة يوتيوب','YouTube playlist'),'v5-series-open v5-yt-button',()=>openExternal(local.playlist)));holder.append(actions);
 if(slug){const ep=local.episodes.find(e=>e.route.endsWith('/'+slug+'/'));if(ep){const featured=node('article','v5-episode-focus'),body=node('div');body.append(node('h2','',ep.title),node('p','',tr('شاهد، ثم جرّب أسئلة الحلقة ونشاطها.','Watch, answer and try the activity.')),button(tr('شاهد الحلقة','Watch episode'),'v5-series-open v5-yt-button',()=>watchEpisode(ep)));featured.append(image(ep.image),body);holder.append(featured)}}
 holder.append(node('h2','',tr('كل الحلقات','All episodes')+' · '+local.episodes.length));const grid=node('div','v5-detail-grid');local.episodes.forEach(ep=>{const item=button('','v5-episode',()=>watchEpisode(ep));item.dataset.videoKey=(ep.video||ep.route||'').slice(-11);const art=node('span','v5-episode-art');const cover=image(ep.image);cover.alt=ep.title;art.append(cover,node('span','v5-play-circle','▶'));item.append(art,node('strong','',ep.title));grid.append(item)});holder.append(grid);
 }).catch(()=>{if(current===token)holder.replaceChildren(node('p','app-note',tr('تعذر تحميل المكتبة.','Could not load the library.')),button(tr('إعادة المحاولة','Retry'),'v5-series-open',()=>showSeries(id,slug)))})
}
function route(){const hash=location.hash||'#top';let view='home',match=hash.match(/^#v5-series-([a-z-]+)(?:\/([a-z0-9-]+))?$/);const lesson=hash.match(/^#v5-lesson-([A-Za-z0-9_-]{11})$/);if(lesson)view='episode';else if(hash==='#v5-family')view='family';else if(hash==='#v5-books'||hash.startsWith('#v5-books/'))view='books';else if(hash==='#v5-watch'||match&&config[match[1]])view='learn';else if(hash==='#v5-games')view='games';else if(hash==='#v5-achievements')view='achievements';else if(hash==='#v5-more')view='more';else if(hash==='#v5-worksheets')view='worksheets';else if(hash==='#v5-pages')view='stories';else if(hash==='#v5-pro')view='pro';
 views.forEach(v=>v.hidden=v.dataset.v5View!==view);if(lesson)room.show(lesson[1]);else room.close();document.body.classList.toggle('lr-open',!!lesson);const target={episode:'#v5-watch',home:'#top',family:'#top',books:'#top',learn:'#v5-watch',games:'#v5-games',achievements:'#v5-achievements',more:'#v5-more',worksheets:'#v5-more',stories:'#v5-pages',pro:'#v5-pro'}[view];nav.forEach(a=>{if(a.getAttribute('href')===target)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});if(view==='learn'&&match&&config[match[1]])showSeries(match[1],match[2]);else{token++;detail.hidden=true;series.hidden=false;latest.hidden=false;if(popular)popular.hidden=false}window.scrollTo(0,0)}
// Native WebView can restore a deep scroll position after returning from a game.
if(nativeApp && 'scrollRestoration' in history) history.scrollRestoration='manual';
function resetGamesScroll(){
 if(location.hash!=='#v5-games')return;
 window.scrollTo(0,0);
 requestAnimationFrame(()=>window.scrollTo(0,0));
}
if(nativeApp){
 addEventListener('pageshow',resetGamesScroll);
 nav.filter(a=>a.getAttribute('href')==='#v5-games').forEach(a=>a.addEventListener('click',resetGamesScroll));
}
addEventListener('hashchange',route);route();
// Worksheets are first-class in-app content. Whitelisted PDF links open the native reader directly.
const worksheetRoot=document.querySelector('[data-worksheet-library]'),worksheetAge=document.querySelector('[data-worksheet-age]');
if(worksheetRoot){
 document.querySelectorAll('[data-v5-open-worksheets]').forEach(b=>b.addEventListener('click',()=>location.hash='#v5-worksheets'));
 let sheetFrom='#v5-more';
 const back=document.querySelector('[data-worksheet-back]');
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href="#v5-worksheets"]');
  if(!a)return;
  sheetFrom=location.hash==='#v5-family'?'#v5-family':'#v5-more';
  back.textContent=sheetFrom==='#v5-family'?tr('العودة إلى أدوات الأهل والمعلمين','Back to parents & teachers'):tr('العودة إلى المزيد','Back to More');
 });
 back.addEventListener('click',()=>location.hash=sheetFrom);
 const query=document.querySelector('[data-sheet-search]'), counter=document.querySelector('[data-sheet-count]');
 const normalize=s=>s.normalize('NFD').replace(/[\u064B-\u065F\u0300-\u036f]/g,'').replace(/[إأآ]/g,'ا').trim().toLowerCase();
 let worksheets=[];
 const safePdf=/^\/print\/(?:worksheets\/(?:5-6|7-8|9-10)\/worksheet-\d{2}|(?:ar|en)\/(?:activity-[3579]-0[1-8]|arabic-letter-sounds|arabic-letters|arabic-numbers|count-the-stars|english-abc-sheet|english-letters|english-numbers))\.pdf$/;
 function renderWorksheets(){
  const age=Number(worksheetAge.value)||0;worksheetRoot.replaceChildren();
  const term=normalize(query.value);
  const matches=worksheets.filter(w=>normalize([w.titleAr,w.titleEn,w.skillAr,w.skillEn].join(' ')).includes(term)&&safePdf.test(ar?w.pdfAr:w.pdfEn)&&(!age||age>=w.ageMin&&age<=w.ageMax));
  counter.textContent=tr('عدد النتائج ','Results ')+matches.length+' / '+worksheets.length;
  if(!matches.length){worksheetRoot.append(node('p','app-note',tr('جرّب كلمة أخرى أو غيّر الفئة العمرية.','Try a different word or age group.')));return}
  matches.forEach(w=>{const card=node('a','v5-worksheet-card');card.href=ar?w.pdfAr:w.pdfEn;card.setAttribute('aria-label',tr('افتح ورقة العمل: ','Open worksheet: ')+(ar?w.titleAr:w.titleEn));card.append(node('strong','',ar?w.titleAr:w.titleEn),node('span','',ar?w.skillAr:w.skillEn),node('small','',tr(`العمر ${w.ageMin}–${w.ageMax} · ${w.noteAr||''}`,`Ages ${w.ageMin}–${w.ageMax} · ${w.noteEn||''}`)));worksheetRoot.append(card)});
 }
 query.addEventListener('input',renderWorksheets);
 worksheetAge?.addEventListener('change',renderWorksheets);
 fetch('/assets/worksheets.json',{cache:offline?'default':'no-cache'}).then(r=>{if(!r.ok)throw Error('worksheets');return r.json()}).then(data=>{worksheets=Array.isArray(data.worksheets)?data.worksheets:[];renderWorksheets()}).catch(()=>worksheetRoot.replaceChildren(node('p','app-note',tr('تعذر تحميل أوراق العمل. حاول مجددًا.','Could not load worksheets. Please retry.'))));
}
document.querySelectorAll('[data-v5-episode]').forEach(b=>b.addEventListener('click',()=>{
 const [group,slug]=b.dataset.v5Episode.split('/');
 catalog().then(data=>{const item=data.series.find(g=>g.id===group)?.[ar?'ar':'en'].episodes.find(e=>e.route.endsWith('/'+slug+'/'));if(item)watchEpisode(item);}).catch(()=>{location.hash='v5-series-'+b.dataset.v5Episode});
}));
document.querySelectorAll('[data-v5-open-library]').forEach(b=>b.addEventListener('click',()=>series.scrollIntoView({block:'start'})));
// Open only configured HTTPS destinations. Android handles external browsing; offline assets stay local.
function openExternal(value){
 let u;try{u=new URL(value,'https://kokabfodool.com')}catch{return}
 const tiktok = u.origin === 'https://www.tiktok.com' && u.pathname === '/@kokab_fodool';
 const facebook=u.href==='https://www.facebook.com/1428246047048522';
 if((!facebook && !tiktok && !['https://kokabfodool.com','https://www.youtube.com','https://youtube.com','https://m.youtube.com','https://youtu.be','https://www.instagram.com','https://wa.me'].includes(u.origin))||u.username||u.password)return;
 if(nativeApp)location.assign('/play-app/external/?url='+encodeURIComponent(u.href));else location.assign(u.href);
}
document.querySelectorAll('[data-v5-external]').forEach(b=>b.addEventListener('click',()=>openExternal(b.dataset.v5External)));
const badges=document.querySelector('[data-v5-badges]');if(badges){const stats=document.querySelector('[data-app-stats]');function renderBadges(){const nums=[...stats.querySelectorAll('strong')].map(e=>Number(e.textContent)||0);if(nums.length<3)return;badges.replaceChildren();[['star',nums[0]>=1,tr('أول نجمة','First star')],['medal',nums[0]>=10,tr('مستكشف النجوم','Star explorer')],['crown',nums[1]>=10,tr('بطل التعلّم','Learning hero')],['globe',nums[2]>=5,tr('مغامر فضول','Fudool adventurer')]].forEach(([id,won,title])=>{const card=node('article','v5-badge'+(won?'':' locked'));const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');svg.setAttribute('viewBox','0 0 120 120');use.setAttribute('href','/assets/learning-art.svg#'+id);svg.append(use);card.append(svg,node('strong','',title),node('small','',won?tr('تم الإنجاز','Earned'):tr('واصل اللعب','Keep playing')));badges.append(card)})}new MutationObserver(renderBadges).observe(stats,{childList:true,subtree:true});renderBadges()}
window.addEventListener('family-video',e=>{if(/^[a-zA-Z0-9_-]{11}$/.test(e.detail))room.open(e.detail)});
})();

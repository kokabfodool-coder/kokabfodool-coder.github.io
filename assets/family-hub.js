import {activeProfile,profiles,switchProfile,read} from './profile-state.js?v=2';
import {key,get,save,storyKey,day} from './family-state.js';
import {gameCounts} from './game-age-paths.js?v=6';
import './family-runtime.js';

const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b,pre=ar?'':'/en';
const $=s=>document.querySelector(s);
function node(tag,text,cls){
 const e=document.createElement(tag);
 if(text)e.textContent=text;
 if(cls)e.className=cls;
 return e;
}
function link(url,text){
 const a=node('a',text);a.href=url;return a;
}
const p=activeProfile(),name=player=>player.name||t('المستكشف الأول','First explorer');
const copy=(a,b)=>node('p',t(a,b));
function playerOptions(target,done){
 for(const player of profiles()){
  const b=node('button',null,'f8-player');
  b.type='button';
  const pic=node('img');pic.src='/assets/'+player.avatar+'.webp';pic.alt='';
  b.append(pic,node('strong',name(player)));b.setAttribute('aria-pressed',String(player.id===p.id));
  b.onclick=()=>{
   try{
    if(player.id!==p.id){switchProfile(player.id);location.reload()}
    else done?.();
   }catch{alert(t('تعذّر تبديل اللاعب','Could not switch players'))}
  };
  target.append(b);
 }
}
function picker(force=false){
 if(!force){
  if(profiles().length===1||read('fudool-choose-v8')===false||!['','#top'].includes(location.hash))return;
  try{if(sessionStorage.getItem('fudool-chosen-v8'))return;sessionStorage.setItem('fudool-chosen-v8','1')}catch{return}
 }
 const d=node('dialog',null,'family-dialog');
 d.append(node('h2',t('من يلعب الآن؟','Who is playing?')));
 playerOptions(d,()=>d.close());
 d.append(link(pre+'/app/family/',t('إدارة اللاعبين','Manage players')));
 d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
export function hub(games,stars,completed){
 const more=$('#v5-more');
 if(!more)return;
 const hero=more.querySelector('.v5-more-hero');
 const pic=hero.querySelector('img');pic.src='/assets/'+p.avatar+'.webp';
 hero.querySelector('h1').textContent=name(p);
 hero.querySelector('span').textContent=t('ملفّي','My explorer');
 hero.querySelector('p').textContent=t(stars+' نجمة · '+completed+' مستوى',stars+' stars · '+completed+' levels');
 const choose=node('button',t('تبديل اللاعب','Switch player'),'v5-text-button');
 choose.onclick=()=>picker(true);hero.firstElementChild.append(choose);
 const list=node('div',null,'f8-grid');
 const panels=[
  ['robot',t('الحساب والحفظ','Account & backup'),t('حالة المزامنة والاستعادة','Sync and restore'),pre+'/app/settings/#progress-settings-title'],
  ['lumaa',t('الأهل والمعلمون','Parents & teachers'),t('بلس، المكتبة، أوراق العمل والتقارير','Plus, books, worksheets and reports'),'#v5-family'],
  ['app-icon-192',t('الإعدادات','Settings'),t('الشخصية، الصوت، العرض ووقت اللعب','Avatar, sound, display and play time'),pre+'/app/settings/'],
  ['stories-round',t('مفضلتي','My favourites'),t('الألعاب والحكايات والحلقات','Games, stories and episodes'),'likes'],
  ['mishal',t('المساعدة والتواصل','Help & feedback'),t('اقتراح فكرة أو الإبلاغ عن مشكلة','Suggest an idea or report a problem'),'help'],
  ['brand',t('عن التطبيق','About'),t('الإصدار 8.0.0 والخصوصية','Version 8.0.0 and privacy'),'about']
 ];
 const area=node('section',null,'f8-panel');area.hidden=true;
 for(const [image,title,sub,url] of panels){
  const local=['likes','help','about'].includes(url);
  const button=local?node('button'):link(url);
  button.className='f8-tile';const imageNode=node('img');imageNode.src='/assets/'+image+'.'+(image==='app-icon-192'?'png':'webp');imageNode.alt='';
  const desc=node('span'),description=node('small',sub);
  if(url.includes('progress-settings'))description.dataset.saveState='';
  desc.append(node('strong',title),description);button.append(imageNode,desc);
  if(local)button.onclick=()=>{
   area.hidden=area.dataset.tab===url&&!area.hidden;
   area.dataset.tab=url;
   area.replaceChildren(node('h2',title));
   if(url==='likes')showFavorites(area,games);
   if(url==='help'){
    area.append(link(pre+'/faq/',t('الأسئلة المتكررة','Frequently asked questions')),
     copy('أرسل فكرتك أو وصف المشكلة مع إصدار التطبيق، دون معلومات الطفل.','Send your idea or a description with the version number. Omit child information.'));
    const mail=link('mailto:kokabfodool@gmail.com?subject=Fudool%208.0.0','kokabfodool@gmail.com');
    if(window.FudoolDevice)mail.removeAttribute('href');
    area.append(mail);
   }
   if(url==='about')area.append(copy('8.0.0 · حساب العائلة، حفظ التقدّم، والمفضلة','8.0.0 · Family accounts, saves and favourites'),link(pre+'/privacy/',t('الخصوصية','Privacy')),link(pre+'/app/credits/',t('المصادر والتراخيص','Credits and licences')));
   if(!area.hidden)area.scrollIntoView({block:'nearest'});
  };
  list.append(button);
 }
 const shortcuts=node('div',null,'settings-actions f8-shortcuts');
 shortcuts.append(link('#v5-worksheets',t('تصفح أوراق العمل','Browse worksheets')),link(pre+'/app/settings/',t('الصوت واسم اللاعب','Sound and player name')));
 hero.after(shortcuts,list,area);
 let count=0;
 function addStar(parent,k,title){
  if(parent.parentElement.classList.contains('f8-choice'))return;
  const wrap=node('div',null,'f8-choice');
  parent.replaceWith(wrap);wrap.append(parent);wrap.hidden=parent.hidden;
  if(parent.dataset.gameId)new MutationObserver(()=>wrap.hidden=parent.hidden).observe(parent,{attributes:true,attributeFilter:['hidden']});
  const star=node('button',null,'f8-heart');
  star.type='button';star.dataset.like=k;
  star.setAttribute('aria-label',t('تبديل المفضلة','Toggle favourite'));
  const caption=parent.querySelector('strong');
  if(caption){caption.id='f8-caption-'+(++count);star.setAttribute('aria-describedby',caption.id)}
  function paint(){const on=!!get('likes')[k]?.on;star.textContent=on?'♥':'♡';star.setAttribute('aria-pressed',String(on))}
  star.onclick=e=>{
   e.preventDefault();e.stopPropagation();
   if(p.id!==activeProfile().id)return location.reload();
   const likes=get('likes');
   likes[k]={on:!likes[k]?.on,at:Date.now()};
   try{save('likes',likes);document.querySelectorAll('[data-like]').forEach(b=>b.dispatchEvent(new Event('paint-like')))}catch{}
  };
  star.addEventListener('paint-like',paint);paint();wrap.append(star);
 }
 function decorate(){
  for(const card of document.querySelectorAll('.app-game-card[data-game-id]')){
   if(!card.querySelector('.f8-heart'))addStar(card,'game:'+card.dataset.gameId,card.querySelector('strong').textContent);
  }
  for(const item of document.querySelectorAll('[data-video-key]')){
   const id=item.dataset.videoKey;
   if(/^[\w-]{11}$/.test(id))addStar(item,'video:'+id,item.querySelector('strong')?.textContent||'');
  }
 }
 decorate();
 for(const target of document.querySelectorAll('[data-app-games],#v5-series-detail,#v5-latest')){
  new MutationObserver(list=>{if(list.some(v=>Array.from(v.addedNodes).some(n=>n.nodeType===1&&!n.classList.contains('f8-heart'))))decorate()}).observe(target,{subtree:true,childList:true});
 }
 window.addEventListener('hashchange',()=>{if(location.hash==='#v5-more'&&area.dataset.tab==='likes'&&!area.hidden)showFavorites(area,games)});
 picker();
 window.dispatchEvent(new Event('offline-refresh-family'));
}
async function showFavorites(area,games){
 const likes=get('likes'),books=read(storyKey(p.id))||{},list=node('div',null,'f8-links');
 area.replaceChildren(node('h2',t('مفضلتي','Favourites')),list);
 for(const [id,count,a,b] of games)if(likes['game:'+id]?.on)list.append(link(pre+'/games/'+id+'/',t(a,b)));
 try{
  const [stories,video]=await Promise.all(['/stories/catalog.json','/assets/app-learning-v5.json'].map(url=>fetch(url).then(r=>r.json())));
  for(const story of stories.stories)if(books[story.id]?.favorite)list.append(link('/stories/'+story.id+'/',t(story.titleAr,story.titleEn||story.titleAr)));
  const seen=new Set();
  for(const group of video.series)for(const episode of [...group[ar?'ar':'en'].episodes,...group[ar?'en':'ar'].episodes]){
   const id=episode.video?.slice(-11);
   if(!likes['video:'+id]?.on||seen.has(id))continue;
   seen.add(id);
   const b=node('button',episode.title);b.onclick=()=>window.dispatchEvent(new CustomEvent('family-video',{detail:id}));list.append(b);
  }
  for(const [k,v] of Object.entries(likes))if(k.startsWith('video:')&&v.on&&!seen.has(k.slice(6))){
   const b=node('button',t('حلقة مفضلة','Favourite episode')+' · '+k.slice(6));b.onclick=()=>window.dispatchEvent(new CustomEvent('family-video',{detail:k.slice(6)}));list.append(b);
  }
 }catch{list.append(copy('تعذّر فتح الفهرس.','Could not load catalogue.'))}
 if(!list.childElementCount)list.append(copy('اضغط على القلب في بطاقة اللعبة أو الحلقة، أو اختر «المفضلة» في الحكايات.','Tap a heart on a game or episode, or choose Favourite in Stories.'));
}
export function weekly(plan){
 const section=node('section',null,'f8-panel');
 section.append(node('h2',t('أسبوع '+name(p),name(p)+' · Weekly progress')));
 const history=get('activity');
 function period(start){
  const summary={seconds:0,levels:0,stars:0,rounds:0};
  for(let i=start;i<start+7;i++)for(const k in summary)summary[k]+=history[day(i)]?.[k]||0;
  return summary;
 }
 const now=period(0),before=period(7);
 section.append(copy('آخر 7 أيام مقارنة بالأيام السبعة السابقة على هذا الجهاز. يبدأ القياس بعد التحديث.','Last 7 days versus the preceding 7 on this device. Tracking begins after this update.'));
 const grid=node('div',null,'f8-grid');
 for(const [k,label] of [['seconds',t('دقائق اللعب','Minutes')],['levels',t('مستويات جديدة','New levels')],['stars',t('نجوم جديدة','New stars')],['rounds',t('جولات منجزة','Rounds')]]){
  const value=n=>k==='seconds'?Math.round(n/60):n;
  const card=node('div',null,'f8-stat');card.append(node('strong',value(now[k])+' '+label),node('small',t('سابقًا ','Previously ')+value(before[k])));grid.append(card);
 }
 section.append(grid);
 const age={'3-5':4,'6-7':6,'8-10':9}[plan.age];
 const need=plan.report.filter(x=>x.total).sort((a,b)=>a.threeStars/a.total-b.threeStars/b.total)[0];
 const pick=need?.suggested;
 if(pick)section.append(link(pre+'/games/'+pick.id+'/?from=report&path='+pick.path.age+'&level='+pick.nextLevel,t('نشاط مقترح · '+pick.ar,'Suggested activity · '+pick.en)));
 section.append(link(pre+'/play-app/#v5-worksheets',t('تصفّح أوراق العمل','Browse worksheets')));
 if(plan.explicitAge)fetch('/assets/worksheets.json').then(r=>r.json()).then(c=>{
  const group=need?.id==='math'?/عدد|أرقام|جمع|حساب|طرح|عدّ|رقم|أعداد/:need?.id==='letters'?/حرف|حروف|كلمات|صوت/:/نمط|تفكير|أشكال|تصنيف|ملاحظة/;
  const rows=c.worksheets.filter(w=>age>=w.ageMin&&age<=w.ageMax);
  const w=rows.find(x=>group.test(x.titleAr+' '+x.skillAr))||rows[0];
  const href=w&&t(w.pdfAr,w.pdfEn);
  if(/^\/print\/[a-z0-9/-]+\.pdf$/.test(href))section.append(link(href,t('ورقة مقترحة · '+w.titleAr,'Suggested worksheet · '+w.titleEn)));
 }).catch(()=>{});
 $('[data-learning-report]').before(section);
}

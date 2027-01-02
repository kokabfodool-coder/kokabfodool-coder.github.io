'use strict';
/* Lessons are public content. No answers, drawings or player identifiers go into the cache. */
window.createEpisodeRoom=function({catalog,openExternal,channelEnabled,ar,tr,node,link,button,image}){
 const root=document.querySelector('[data-v5-view="episode"]');
 const lang=ar?'ar':'en', cacheKey='fudool-lesson-cache-v1-'+lang;
 const idPattern=/^[\w-]{11}$/;
 const games=new Set(['vowel-drive','counting','english-abc','spot-differences','planet-engineer','robo-lab','memory','world-mishaal']);
 const pdfPattern=/^\/print\/(?:(?:ar|en)\/(?:activity-[3579]-0[1-8]|arabic-letter-sounds|arabic-letters|arabic-numbers|count-the-stars|english-abc-sheet|english-letters|english-numbers|arabic-letters\/[a-z]{2,8}|english-letters\/[a-z]|(?:arabic|english)-numbers\/(?:[0-9]|10))|worksheets\/(?:5-6|7-8|9-10)\/worksheet-\d{2})\.pdf$/;
 function validate(data){
  if(data.schema!==1||data.lang!==lang||!data.items||!Object.keys(data.items).length)throw Error('schema');
  const valid=s=>typeof s==='string'&&s.length<=600&&s.trim()&&!/[<>]/.test(s);
  const clean=s=>typeof s==='string'?s.replaceAll('<','‹').replaceAll('>','›'):s;
  for(const [id,row] of Object.entries(data.items)){
   // A comparison symbol in a new title must not invalidate the entire offline library.
   for(const key of ['title','goal','question','hint','activity','sheet','play'])row[key]=clean(row[key]);
   if(Array.isArray(row.quiz))row.quiz=row.quiz.map(clean);
   if(!idPattern.test(id)||!games.has(row.game)||!pdfPattern.test(row.pdf)||
      !Array.isArray(row.quiz)||row.quiz.length!==3||row.quiz[1]===row.quiz[2]||
      typeof row.embed!=='boolean'||![row.title,row.goal,row.question,row.hint,row.activity,row.sheet,row.play,...row.quiz].every(valid))throw Error('lesson');
  }
  return data.items;
 }
 async function load(path){
  const res=await fetch(path,{cache:'no-store',credentials:'omit'});
  if(!res.ok)throw Error('unavailable');
  return res.json();
 }
 let saved={},current='',rendered='',returnTo='',offset=0,dirty=false,busy=false,last=0,release=()=>{};
 const local=load('/assets/episode-lessons-'+lang+'.json').then(validate).catch(()=>({}));
 if(channelEnabled){
  try{saved=validate(JSON.parse(localStorage.getItem(cacheKey)))}catch{}
 }
 const available=async id=>{const base=await local;return saved[id]||base[id]};
 async function refresh(force=false){
  if(!channelEnabled||busy||!navigator.onLine||(!force&&Date.now()-last<3600000))return;
  busy=true;
  try{
   const data=await load('/channel-live/lessons-'+lang);
   const next=validate(data);
   // A stale or truncated response cannot drop an already downloaded lesson.
   if(Object.keys(saved).some(key=>!next[key]))return;
   saved=next;
   last=Date.now();
   try{localStorage.setItem(cacheKey,JSON.stringify(data))}catch{}
   changed();
  }catch{}finally{busy=false}
 }
 function changed(){
  if(current&&!dirty&&(!rendered||saved[current]&&JSON.stringify(saved[current])!==rendered))show(current);
 }
 function open(id){
  if(!idPattern.test(id))return;
  returnTo=location.hash||'#top';
  offset=window.scrollY;
  location.hash='v5-lesson-'+id;
 }
 function close(){
  if(!current)return;
  release();release=()=>{};
  current='';rendered='';dirty=false;
  root.replaceChildren();
  if(location.hash===returnTo){
   const top=offset, previous=returnTo;
   requestAnimationFrame(()=>{if(location.hash===previous)window.scrollTo(0,top)});
  }
  returnTo='';
 }
 const paths={
  back:'M10 5l-7 7 7 7M3 12h18',
  question:'M5 17l-2 4 6-2a9 9 0 1 0-4-2M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 2v.3',
  activity:'M10 3h4m-3 0v6L4 19q-1 2 2 2h12q3 0 2-2L13 9V3M8 14q3-2 6 0h2M11 17h.3',
  sheet:'M6 2h8l5 5v15H5V2zm8 0v6h5M8 12h8m-8 4h6',
  arrow:'M6 18L18 6M8 6h10v10',
  undo:'M8 4L2 10l6 5M2 10h12a6 6 0 0 1 0 12',
  check:'M4 12l5 5L20 6'
 };
 function icon(key){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  p.setAttribute('d',paths[key]);svg.append(p);return svg;
 }
 function head(){
  const bar=node('div','lr-head');
  const back=button(tr('الحلقات','Episodes'),'lr-link',()=>{
   if(returnTo)history.back();else location.replace('#v5-watch');
  });
  back.prepend(icon('back'));bar.append(back);
  return bar;
 }
 function fallback(ep){
  return {title:ep.title,embed:false,goal:tr('لاحظ، ثم احكِ ما رأيت.','Observe and retell.'),
   quiz:tr(['ماذا تفعل لتتذكّر مشهدًا؟','أصف تفاصيله','أتجاهل ما رأيت'],['How do you recall a scene?','Describe its details','Ignore what you saw']),
   question:tr('أيّ مشهد تختار لتحكيه لصديق؟','Which scene would you retell to a friend?'),
   hint:tr('ابدأ بشيء رأيته ثم صف ما حدث.','Start with one thing you saw, then describe what happened.'),
   activity:tr('ارسم مشهدين من الحلقة بترتيب حدوثهما.','Draw two scenes in the order you saw them.'),
   pdf:'/print/worksheets/7-8/worksheet-10.pdf',sheet:tr('ترتيب الأحداث','Sequencing'),
   game:'memory',play:tr('ذاكرة فضول','Memory game')};
 }
 function makeQuiz(row){
  const box=node('section','lr-pane lr-quiz');
  box.append(node('h2','',row.quiz[0]));
  const options=node('div','lr-answers'),status=node('p','lr-feedback');
  status.setAttribute('role','status');
  for(const value of (Math.random()<.5?[1,2]:[2,1])){
   const option=button(row.quiz[value],'lr-option',()=>{
    dirty=true;
    const correct=value===1;
    for(const b of options.children){b.classList.remove('lr-retry');b.disabled=correct}
    option.classList.add(correct?'lr-right':'lr-retry');
    if(correct)option.prepend(icon('check'));
    status.className='lr-feedback '+(correct?'lr-good':'lr-again');
    status.textContent=correct?tr('أحسنت! إجابة صحيحة.','Well done! That’s correct.'):tr('حاول مرّة أخرى. يمكنك اختيار الإجابة الثانية.','Try again. You can change your answer.');
   });
   option.setAttribute('dir','auto');options.append(option);
  }
  const extra=node('div','lr-think');
  const hint=node('details'),label=node('summary','',tr('تلميح ومناقشة','Hint and explanation'));
  hint.append(label,node('p','',row.hint));
  extra.append(node('span','lr-tag',tr('فكّر وأجب','Think and tell')),node('h3','',row.question),hint);
  box.append(options,status,extra);
  return box;
 }
 function makeDrawing(box){
  const canvas=node('canvas','lr-paper');
  canvas.width=1000;canvas.height=640;
  canvas.setAttribute('aria-label',tr('ارسم بإصبعك هنا','Draw here with your finger'));
  const ctx=canvas.getContext('2d'), bar=node('div','lr-pens'),lines=[];
  const colors=['#5532ac','#077b73','#c72b62','#ed821c'];
  let ink=colors[0],active=null;
  const names=tr(['بنفسجي','أخضر','وردي','برتقالي'],['Purple','Green','Pink','Orange']);
  colors.forEach((color,i)=>{
   const b=button('','lr-pen',()=>{
    ink=color;
    for(const el of bar.querySelectorAll('.lr-pen'))el.setAttribute('aria-pressed',String(el===b));
   });
   b.setAttribute('aria-pressed',String(!i));b.setAttribute('aria-label',names[i]);bar.append(b);
  });
  const undo=button(tr('تراجع','Undo'),'lr-link lr-undo',()=>{
   lines.pop();ctx.clearRect(0,0,1000,640);lines.forEach(line=>draw(line,0));undo.disabled=!lines.length;
  });
  undo.prepend(icon('undo'));undo.disabled=true;bar.append(undo);
  function draw(line,i){
   const pts=line.points;
   ctx.strokeStyle=line.color;ctx.lineWidth=10;ctx.lineCap='round';ctx.lineJoin='round';
   ctx.beginPath();ctx.moveTo(...pts[i]);
   for(;i<pts.length;i++)ctx.lineTo(...pts[i]);
   ctx.stroke();
  }
  function move(e){
   if(!active||active.id!==e.pointerId||active.points.length>=2000)return;
   const r=canvas.getBoundingClientRect(),p=active.points;
   p.push([(e.clientX-r.left)*1000/r.width,(e.clientY-r.top)*640/r.height]);draw(active,Math.max(0,p.length-2));
  }
  canvas.addEventListener('pointerdown',e=>{
   if(active||!e.isPrimary||e.button!==0)return;
   if(lines.length>=250){limit.hidden=false;return}
   canvas.setPointerCapture(e.pointerId);
   dirty=true;undo.disabled=false;
   active={id:e.pointerId,color:ink,points:[]};lines.push(active);move(e);
  });
  canvas.addEventListener('pointermove',move);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(active?.id===e.pointerId)active=null});
  const limit=node('p','',tr('تراجع عن خط لإضافة خط جديد.','Undo a stroke to add another.'));limit.hidden=true;
  undo.addEventListener('click',()=>limit.hidden=true);
  box.append(bar,canvas,limit,node('small','lr-note',tr('رسمك يبقى هنا حتى تغادر الحلقة.','Your drawing lasts until you leave this episode.')));
 }
 function practice(row){
  const tabs=node('div','lr-tabs'),panes=node('div','lr-panes');
  tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',tr('تعلّم مع الحلقة','Learn with the episode'));
  const quiz=makeQuiz(row),activity=node('section','lr-pane'),sheet=node('section','lr-pane');
  const go=link(row.play,'lr-cta',(ar?'':'/en')+'/games/'+row.game+'/?from=lesson');
  activity.append(node('span','lr-tag',tr('نشاط الحلقة','Episode activity')),node('h2','',row.activity),
   node('p','lr-goal',row.goal),button(tr('افتح ورقة الرسم','Open drawing sheet'),'lr-cta',()=>select(2,true)),
   node('h3','lr-next',tr('لعبة مقترحة','Related game')),go);
  if(channelEnabled){
   const choices=[...quiz.querySelectorAll('.lr-option')].map(el=>el.textContent);
   const params=new URLSearchParams({id:current,title:row.title,prompt:row.quiz[0],first:choices[0],second:choices[1],think:row.question,activity:row.activity});
   const own=link(tr('ورقة الحلقة للطباعة','Print episode sheet'),'lr-cta lr-own','/play-app/lesson-pdf/?'+params);
   own.prepend(icon('sheet'));sheet.append(own);
  }
  const pdf=link(tr('عرض الورقة PDF','View PDF'),'lr-cta lr-pdf',row.pdf);pdf.prepend(icon('sheet'));
  const printable=node('div','lr-print');
  const practiceName=node('div','lr-practice-name');
  practiceName.append(node('small','',tr('تدريب إضافي','More practice')),node('strong','',row.sheet));
  printable.append(practiceName,pdf);
  sheet.append(printable);
  sheet.append(node('span','lr-tag',tr('ورقتي التفاعلية','My drawing sheet')),node('h2','',row.activity));
  makeDrawing(sheet);
  function select(i,focus){
   [...tabs.children].forEach((b,j)=>{
    b.tabIndex=i===j?0:-1;b.setAttribute('aria-selected',String(i===j));panes.children[j].hidden=i!==j;
   });
   if(focus){
    tabs.children[i].focus({preventScroll:true});
    if(i===2||tabs.getBoundingClientRect().top<0||window.innerHeight-tabs.getBoundingClientRect().top<265)tabs.scrollIntoView({block:'start',behavior:'instant'});
   }
  }
  [quiz,activity,sheet].forEach((pane,i)=>{
   const key=['question','activity','sheet'][i];
   const b=button(tr(['الأسئلة','نشاط','ورقة العمل'],['Questions','Activity','Worksheet'])[i],'lr-tab',()=>select(i,true));
   b.prepend(icon(key));b.id='learn-tab-'+key;pane.id='learn-pane-'+key;
   b.setAttribute('role','tab');b.setAttribute('aria-controls',pane.id);
   pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',b.id);
   b.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    select(e.key==='Home'?0:e.key==='End'?2:(i+((e.key==='ArrowLeft')===ar?1:2))%3,true);
   });
   tabs.append(b);panes.append(pane);
  });
  select(0,false);root.append(tabs,panes);
 }
 async function show(id){
  if(current!==id){
   release();rendered='';dirty=false;current=id;
   root.replaceChildren(head(),node('p','lr-note',tr('نجهّز الحلقة…','Loading episode…')));
  }
  try{
   const [data,lesson]=await Promise.all([catalog(),available(id)]);
   if(current!==id||dirty)return;
   const ep=data.series.flatMap(g=>g[lang].episodes).find(x=>x.video.endsWith(id));
   if(!ep)throw Error('episode');
   const row=lesson||fallback(ep),key=JSON.stringify(row);
   if(key===rendered)return;
   release();rendered=key;
   const bar=head();
   const yt=button(tr('فتح في يوتيوب','Open on YouTube'),'lr-link lr-yt',()=>openExternal(ep.video));
   yt.dataset.lessonYoutube='';yt.append(icon('arrow'));bar.append(yt);
   const title=node('h1','lr-title',row.title);title.tabIndex=-1;
   const inline=channelEnabled&&row.embed;
   const play=inline?link('','lr-cover','/play-app/watch/?v='+id):button('','lr-cover',()=>openExternal(ep.video));
   const poster=image(ep.image);poster.loading='eager';
   const label=node('span','lr-play',inline?tr('شاهد الحلقة','Watch episode'):tr('شاهد على يوتيوب','Watch on YouTube'));
   label.prepend(node('span','lr-triangle','▶'));play.append(poster,label);
   const note=node('p','lr-note',tr('الفيديو يحتاج إلى الإنترنت. يمكنك حلّ التمارين الآن.','Video needs internet. You can still do the exercises.'));
   const network=()=>{note.hidden=navigator.onLine;play.hidden=!navigator.onLine||playing;yt.hidden=!navigator.onLine};
   let playing=false;
   const start=()=>{playing=true;dirty=true;network();window.scrollTo(0,0)};
   const stop=()=>{playing=false;network()};
   const events={online:network,offline:network,'episode-start':start,'episode-stop':stop};
   for(const [type,fn] of Object.entries(events))window.addEventListener(type,fn);
   release=()=>{for(const [type,fn] of Object.entries(events))window.removeEventListener(type,fn)};
   network();root.replaceChildren(bar,title,play,note);
   practice(row);title.focus({preventScroll:true});
   if(!lesson)refresh(true);
  }catch{
   if(current!==id)return;
   root.replaceChildren(head(),node('p','lr-note',tr('تعذّر تحميل الحلقة.','Episode unavailable.')),
    button(tr('حاول مجددًا','Try again'),'lr-cta',()=>{refresh(true);show(id)}));
  }
 }
 root.addEventListener('pointerdown',e=>{if(e.target.closest('.lr-tabs,.lr-panes'))dirty=true});
 root.addEventListener('keydown',()=>{if(rendered)dirty=true});
 if(channelEnabled){
  window.addEventListener('online',()=>refresh(true));
  window.addEventListener('hashchange',()=>refresh());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  setInterval(()=>{if(!document.hidden)refresh()},3600000);refresh();
 }
 return {show,open,close,changed};
};

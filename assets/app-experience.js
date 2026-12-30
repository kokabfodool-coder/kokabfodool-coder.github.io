import {worldCover} from './world-art.js?v=1';
import {profiles,activeProfile,switchProfile,addProfile,avatars,scoresFor,read} from './profile-state.js?v=2';
import {ageGroups,ageLabel,agePreferenceKey,gameCounts,pathsForGame,recommendedAge} from './game-age-paths.js?v=6';
import {buildLearningPlan} from './learning-journey-core.js';
import {audioPreferences} from './audio-settings.js?v=1';
import {speak,stopSpeech} from './game-voice.js?v=2';

const games=[["vowel-drive","سيارة الحركات","Arabic Vowel Drive","letters","🚗","mint","car"],["letter-match","صِل الحرف بالصورة","Match Letters to Pictures","letters","بَ","lilac","book"],["letter-hunt","اكتشف الحرف","Arabic Letter Hunt","letters","بَ","lilac","pencil"],["counting","عدّ واختر","Count & Pick","math","123","sun","apple"],["english-abc","العب مع ABC","Play with ABC","letters","ABC","sky","book"],["memory","ذاكرة فضول","Fudool Memory","puzzles","⭐","sun","star"],["trace","اكتب مع لُمعة","Write with Lumaa","letters","✏","lilac","pencil"],["robo-lab","مختبر روبو","Robo Lab","puzzles","🤖","sky","robot"],["puzzle","بازل كوكب فضول","Fudool Puzzle","puzzles","🧩","mint","puzzle"],["sound-quiz","خمّن الصوت","Guess the Sound","puzzles","🎧","sky","headphones"],["fudool-shop","متجر فضول","Fudool Shop","math","🛒","mint","coin"],["word-factory","مصنع الكلمات","Word Factory","letters","ب","lilac","book"],["lumaa-clock","ساعة لُمعة","Lumaa’s Clock","math","🕒","sky","clock"],["code-robo","برمج روبو","Code Robo","puzzles","🤖","sky","robot"],["world-mishaal","حول العالم مع مشعال","Around the World","science","🌍","mint","globe"],["planet-engineer","مهندس الكوكب","Planet Engineer","math","🔶","sun","shapes-diamond"],["healthy-hero","بطل العادات الصحية","Healthy Habits Hero","science","🍎","mint","apple"],["space-journey","رحلة إلى الفضاء","Journey to Space","science","🚀","lilac","rocket"],["spot-differences","اكتشف الاختلافات","Spot the Differences","puzzles","🔍","sun","puzzle"],["grand-challenge","تحدي فضول الكبير","Fudool Grand Challenge","puzzles","🏆","sun","crown"]].map(([id,...info])=>[id,gameCounts.get(id),...info]);
const ar=document.documentElement.lang==='ar',tr=(a,e)=>ar?a:e,pre=ar?'':'/en',profile=activeProfile(),root=document.querySelector('[data-app-dashboard]'),family=document.querySelector('[data-family-dashboard]');
const el=(tag,txt='',cls='')=>{const n=document.createElement(tag);n.textContent=txt;if(cls)n.className=cls;return n};
const name=p=>p.name||tr('المستكشف الأول','First explorer');
const image=(id,cls='')=>{const n=el('img','',cls);n.src='/assets/'+id+'.webp';n.alt='';n.loading='lazy';return n};
function link(text,href,cls=''){const n=el('a',text,cls);n.href=href;return n}
const selectedAge=()=>read(agePreferenceKey(profile.id))==='all' ? 'all' : recommendedAge(profile);
let renderedAge=selectedAge();
const entries=games.map(g=>({g,...scoresFor(g[0],g[1],profile.id)}));
function refreshDashboard(event) {
  if (!event.persisted && event.type === "pageshow") return;
  const current = activeProfile();
  if (selectedAge() !== renderedAge || current.id !== profile.id || current.name !== profile.name ||
      entries.some(entry => {
        const state = scoresFor(entry.g[0], entry.g[1], current.id);
        return state.lastPlayed !== entry.lastPlayed || state.scores.some((n, i) => n !== entry.scores[i]);
      })) location.reload();
}
window.addEventListener('pageshow',refreshDashboard);
window.addEventListener('storage',refreshDashboard);
const sum=a=>a.reduce((n,x)=>n+x,0),stars=sum(entries.map(e=>sum(e.scores))),completed=sum(entries.map(e=>e.scores.filter(Boolean).length));
function stats(target){for(const [num,label] of [[stars,tr('نجمة','Stars')],[completed,tr('مستوى مكتمل','Levels done')],[entries.filter(e=>e.scores.some(Boolean)).length,tr('لعبة بدأت بها','Games explored')]]){const c=el('div','','app-stat');c.append(el('strong',String(num)),el('span',label));target.append(c)}}
function profileList(target){for(const p of profiles()){const b=el('button','','app-profile-choice');b.type='button';b.setAttribute('aria-pressed',String(p.id===profile.id));b.append(image(p.avatar),el('span',name(p)));b.addEventListener('click',()=>{try{switchProfile(p.id);location.reload()}catch{alert(tr('تعذر تبديل الملف.','Could not switch profile.'))}});target.append(b)}}
function card(entry) {
  const [id, count, arabic, english, category, , tone] = entry.g;
  const button = link('', pre + '/games/' + id + '/', 'app-game-card');
  button.dataset.category = category;
  button.dataset.tone = tone;
  button.dataset.gameId = id;
  const art = el('div', '', 'app-game-art');
  art.append(worldCover(id));

  const copy = el('div', '', 'app-game-copy');
  const done = entry.scores.filter(Boolean).length;
  copy.append(el('strong', tr(arabic, english)),
    el('small', tr(done + ' / ' + count + ' مستوى', done + ' / ' + count + ' levels')));
  const bar = el('progress');
  bar.max = count;
  bar.value = done;
  bar.setAttribute('aria-label', tr('تقدم اللعبة', 'Game progress'));
  copy.append(bar, el('span', tr('العب الآن', 'Play now'), 'app-game-cta'));
  button.append(art, copy);
  return button;
}

for (const feature of document.querySelectorAll('[data-featured-world]')) {
  feature.replaceChildren(worldCover(feature.dataset.featuredWorld, true));
}
function mountGameFilters(grid, categories) {
  const cards = entries.map(card);
  grid.append(...cards);
  const key = agePreferenceKey(profile.id);
  const savedAge = renderedAge;
  let age = ageGroups.includes(savedAge) ? savedAge : 'all';
  let category = 'all';
  const filters = el('div', '', 'app-tabs app-age-tabs');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', tr('الفئة العمرية', 'Age group'));
  categories.before(filters);

  function supports(item) {
    return age === 'all' || pathsForGame(item.dataset.gameId).some(path => path.age === age);
  }
  function render() {
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.dataset.appAge === age));
    for (const button of categories.children) {
      const type = button.dataset.category;
      button.disabled = type !== 'all' && !cards.some(item => supports(item) && item.dataset.category === type);
    }
    if (!cards.some(item => supports(item) && item.dataset.category === category)) category = 'all';
    for (const button of categories.children) button.setAttribute('aria-pressed', String(button.dataset.category === category));
    for (const item of cards) {
      const fits = supports(item);
      item.hidden = !fits || (category !== 'all' && item.dataset.category !== category);
      const url = new URL(item.href);
      if (age !== 'all' && fits) url.searchParams.set('path', age);
      else url.searchParams.delete('path');
      item.href = url.href;
    }
  }
  for (const group of ['all', ...ageGroups]) {
    const button = el('button', group === 'all' ? tr('كل الأعمار', 'All ages') : ageLabel(group, ar), 'app-tab');
    button.type = 'button';
    button.dataset.appAge = group;
    button.addEventListener('click', () => {
      if(age===group)return;
      age = group;
      renderedAge=age;
      stopSpeech();
      learning=buildLearningPlan(age,journeyItems);
      renderJourney(root.querySelector('[data-smart-journey]'));
      try { localStorage.setItem(key, JSON.stringify(age));
        localStorage.setItem('fudool-v8:'+profile.id+':identity',JSON.stringify({avatar:profile.avatar,age,at:Date.now()}));signal();
      } catch {signal(false)}
      render();
    });
    filters.append(button);
  }
  for (const [id, label] of [
    ['all', tr('الكل', 'All')], ['letters', tr('الحروف', 'Letters')], ['math', tr('الأرقام', 'Math')],
    ['puzzles', tr('التحديات', 'Challenges')], ['science', tr('الاكتشاف', 'Discovery')],
  ]) {
    const button = el('button', label, 'app-tab');
    button.type = 'button';
    button.dataset.category = id;
    button.addEventListener('click', () => { category = id; render(); });
    categories.append(button);
  }
  render();
}

// All suggestions and skills are derived from existing profile-local game scores.
const journeyItems = entries.map(e => ({
  id:e.g[0], ar:e.g[2], en:e.g[3], category:e.g[4],
  paths:pathsForGame(e.g[0]), scores:e.scores, lastPlayed:e.lastPlayed, checkpoints:e.checkpoints
}));
let learning=buildLearningPlan(renderedAge,journeyItems);
function gameLink(mission,source='journey'){
  return pre + '/games/' + mission.id + '/?from=' + source + '&path=' + encodeURIComponent(mission.path.age) +
    '&level=' + mission.nextLevel;
}
function renderJourney(container){
  if(!container)return;
  const young=learning.age==='3-5' && learning.explicitAge;
  root.classList.toggle('fudool-young-mode',young);
  container.dataset.age=learning.age;
  const age=container.querySelector('[data-journey-age]');
  age.textContent=learning.explicitAge
    ? ageLabel(learning.age,ar)
    : tr('مسار البداية · اختر العمر من الألعاب','Starter path · select age in Games');
  container.querySelector('[data-journey-intro]').textContent=
    tr('المس صورة لتبدأ','Tap a picture to start');
  const area=container.querySelector('[data-journey-missions]');
  area.replaceChildren();
  const message=container.querySelector('[data-journey-message]');
  message.textContent='';
  for(const mission of learning.missions){
    const card=link('',gameLink(mission),'fudool-mission');
    card.dataset.tone=mission.tone;
    card.dataset.gameId=mission.id;
    const picture=el('div','','fudool-mission-cover');
    picture.append(worldCover(mission.id,true));
    const copy=el('div','','fudool-mission-copy');
    copy.append(
      el('small',tr(mission.areaAr,mission.areaEn),'fudool-mission-subject'),
      el('strong',tr(mission.ar,mission.en),'fudool-mission-title'),
      el('span',mission.complete
        ? tr('راجع ما تعلّمته','Review what you learned')
        : mission.resuming ? tr('تابع المستوى '+mission.nextLevel,'Resume level '+mission.nextLevel) : tr('المستوى '+mission.nextLevel,'Level '+mission.nextLevel),'fudool-mission-level')
    );
    const icon=el('span',tr('العب ←','Play →'),'fudool-mission-action');
    card.append(picture,copy,icon);
    area.append(card);
  }
  if(!learning.missions.length)container.querySelector('[data-journey-message]').textContent=
    tr('اختر فئة عمرية من ملف المستكشف لعرض مهامك.','Choose an age group from Explorer profiles to see your missions.');
  const voice=container.querySelector('[data-journey-voice]');
  voice.onclick=()=>{
    const hint=tr('المس صورة اللعبة التي تختارها.','Tap the picture of the game you want.');
    const fallback=()=>{message.textContent=tr('الصوت غير متاح. ','Sound unavailable. ')+hint};
    message.textContent=hint;
    if(!audioPreferences().voice){
      message.textContent=tr('الصوت مكتوم. ','Voice muted. ')+hint;
      return;
    }
    const text=tr('اختر لعبة. ','Pick a game. ')+learning.missions.map(m=>tr(m.ar,m.en)).join('. ');
    try{
      speak(text.length<=140?text:hint,ar?'ar':'en',fallback,{rate:.83,localOnly:true});
    }catch{fallback()}
  };
}
function renderLearningReport(container){
  if(!container)return;
  container.querySelector('[data-report-age]').textContent=name(profile)+' · '+(learning.explicitAge
    ? tr('التقرير لمسار العمر المحدد: ','Report for selected age: ')+ageLabel(learning.age,ar)
    : tr('لم يُحدَّد عمر بعد؛ تعرض المؤشرات جميع مستويات الألعاب.',
      'No age selected; the report includes all game levels.'));
  const grid=container.querySelector('[data-skill-rows]');
  if(location.hash==='#skills')requestAnimationFrame(()=>container.scrollIntoView({block:'start'}));
  for(const skill of learning.report){
    const item=el('article','','fudool-skill-card');
    item.dataset.tone=skill.tone;
    const title=el('h3',tr(skill.ar,skill.en));
    const numbers=el('p',tr(skill.done+' من '+skill.total+' مستويات مكتملة',
      skill.done+' of '+skill.total+' levels completed'));
    const bar=el('progress');bar.max=Math.max(1,skill.total);bar.value=skill.done;
    bar.setAttribute('aria-label',tr('مستويات مكتملة','Completed levels'));
    const stars=el('small',tr(skill.threeStars+' مستويات بـ٣ نجوم • '+skill.stars+' نجمة مجمّعة',
      skill.threeStars+' three-star levels • '+skill.stars+' stars earned'));
    const percent=Math.round(100*skill.done/bar.max);
    title.append(el('bdi',percent+'%','journey-percent'));
    item.append(title,numbers,bar,stars);
    if(skill.practiced.length){
      const details=el('details','','journey-practice');
      details.append(el('summary',tr('ما الذي تدرّبنا عليه؟','What did we practise?')));
      for(const path of skill.practiced)details.append(el('small',tr(path.ar,path.en)));
      item.append(details);
    }
    const next=skill.suggested;
    if(next){
      const action=next.review ? tr('راجعوا معًا','Review together') :
        next.complete ? tr('أعيدوا اللعب للمتعة','Replay for fun') : tr('جرّبوا معًا','Try together');
      const practice=link(action+' · '+tr(next.ar,next.en)+tr('، المستوى ',' · Level ')+next.nextLevel,
        gameLink(next,'family'),'fudool-skill-next');
      item.append(practice,el('small',tr(next.path.ar,next.path.en)));
    }
    grid.append(item);
  }
}
if (root) {
  const greeting = root.querySelector('[data-app-greeting]');
  greeting.textContent = tr('أهلًا، ' + name(profile) + '!', 'Hello, ' + name(profile) + '!');
  root.querySelector('[data-app-avatar]').replaceChildren(image(profile.avatar));
  stats(root.querySelector('[data-app-stats]'));
  // Read only this explorer's progress. The game still decides which round is unlocked.
  const previous = entries.filter(entry =>
    entry.lastPlayed || entry.scores.some(Boolean) || Object.values(entry.checkpoints).some(c => Number.isInteger(c?.round))
  ).sort((a,b) => b.lastPlayed - a.lastPlayed)[0];
  const recent = previous ?? entries.find(entry => entry.g[0] === 'vowel-drive');
  const resume = root.querySelector('[data-app-resume]');
  resume.href = pre + '/games/' + recent.g[0] + '/?continue=1';
  resume.querySelector('strong').textContent = tr(recent.g[2], recent.g[3]);
  const hero = root.querySelector('[data-v5-view="home"] .app-hero');
  const caption = resume.querySelector('[data-resume-caption]');
  caption.textContent = previous ? tr('تابع مغامرتك', 'Continue adventure') : tr('ابدأ مغامرتك', 'Start your adventure');
  resume.querySelector('[data-resume-art]').append(worldCover(recent.g[0]));
  if (hero) {
    const dock = el('div', '', 'f8-continue');
    dock.append(resume);
    if (previous) {
      const done = previous.scores.filter(Boolean).length;
      const last = previous.lastLevel;
      const inRound = Number.isInteger(last) && last >= 0 && last < previous.g[1] &&
        Number.isInteger(previous.checkpoints[last]?.round) && previous.checkpoints[last].round >= 0;
      if (inRound) caption.textContent = tr('تابع المستوى ' + (last + 1), 'Resume level ' + (last + 1));
      const label = done === previous.g[1] ? tr('اكتملت كل المستويات', 'All levels complete')
        : done ? tr('أنجزت ' + done + ' من ' + previous.g[1], done + ' of ' + previous.g[1] + ' complete')
        : tr('أكمل أول مستوى واكسب النجوم', 'Finish a level to earn stars');
      const status = el('small', label, 'f8-game-status');
      resume.querySelector('strong').after(status);
      const awards = link('', '#v5-achievements', 'f8-awards');
      awards.append(el('span', '★ ' + stars + ' · ' + tr('إنجازاتي', 'Achievements')),
        el('span', tr('المستويات المكتملة ', 'Levels completed ') + completed));
      dock.append(awards);
      hero.before(dock);
    } else {
      // Preserve the full catalog and the age filters on first use.
      hero.after(dock);
    }
  }
  mountGameFilters(root.querySelector('[data-app-games]'), root.querySelector('[data-app-tabs]'));
  profileList(root.querySelector('[data-profile-list]'));
  const journey=root.querySelector('[data-smart-journey]');
  renderJourney(journey);
  if(location.hash==='#journey')requestAnimationFrame(()=>journey?.scrollIntoView({block:'start'}));
}
if(family){renderLearningReport(family.querySelector('[data-learning-report]'));family.querySelector('[data-family-name]').textContent=name(profile);profileList(family.querySelector('[data-profile-list]'));stats(family.querySelector('[data-app-stats]'));const rows=family.querySelector('[data-report-rows]');for(const e of entries){const row=el('div','','app-report-row'),bar=el('progress');bar.max=e.g[1];bar.value=e.scores.filter(Boolean).length;bar.setAttribute('aria-label',tr('المستويات المكتملة','Completed levels'));row.append(el('strong',tr(e.g[2],e.g[3])),el('span',bar.value+' / '+bar.max+' · '+sum(e.scores)+' ★'),bar);rows.append(row)}
const form=family.querySelector('form'),status=family.querySelector('[data-profile-message]');if(profiles().length>=6)form.hidden=true;form.addEventListener('submit',e=>{e.preventDefault();try{const fd=new FormData(form);addProfile(String(fd.get('nickname')),String(fd.get('avatar')),String(fd.get('age')));location.reload()}catch{status.textContent=tr('تعذر إنشاء الملف. استخدم اسمًا مستعارًا قصيرًا أو تحقق من مساحة التخزين.','Could not create profile. Use a short nickname or check storage.')}});}

import {hub,weekly} from './family-hub.js';
import {signal} from './family-state.js';
if(root)hub(games,stars,completed);
if(family)weekly(learning);


import {activeProfile,read,avatars} from './profile-state.js?v=2';
import {ageGroups,agePreferenceKey,gameCounts} from './game-age-paths.js?v=6';
import {atomic,key,get,apply,resetGame,signal} from './family-state.js';
import {hasPin,permit,changePin,lock} from './family-guard.js';
import './family-runtime.js';
const ar=document.documentElement.lang==='ar',t=(a,b)=>ar?a:b;
const p=activeProfile(),root=document.querySelector('[data-settings]');
const find=s=>root.querySelector(s);
const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||''});
const fail=()=>signal(false);
function btn(parent,title,fn){
 const b=el('button',title);b.type='button';b.className='button button-white';
 b.onclick=async()=>{try{if(activeProfile().id!==p.id)return location.reload();await fn()}catch{fail()}};
 parent.append(b);return b;
}
function menu(parent,title,options,current,change){
 const label=el('label',title),s=el('select');
 for(const [v,name] of options)s.add(new Option(name,v));
 s.value=current;
 s.onchange=async()=>{
  if(p.id!==activeProfile().id)return location.reload();
  try{if((await change(s.value))===false)s.value=current;else current=s.value}
  catch{s.value=current;fail()}
 };
 label.append(s);parent.append(label);return s;
}
function toggle(parent,title,k,defaultValue,changed=()=>{}){
 const label=el('label'),box=el('input');label.className='settings-check';
 box.type='checkbox';box.checked=read(k)??defaultValue;
 box.onchange=()=>{try{atomic([[k,box.checked]]);changed()}catch{box.checked=!box.checked;fail()}};
 label.append(box,el('strong',title));parent.append(label);
}
function panel(title){
 const card=el('section');card.className='settings-card f8-controls';card.append(el('h2',title));return card;
}
const info=find('[data-player-form]').closest('section');
const status=el('p');status.dataset.saveState='';status.className='settings-note';info.append(status);
function identity(avatar,age){
 const meta={avatar,age,at:Date.now()};
 atomic([[key('identity'),meta],[agePreferenceKey(p.id),age]]);
 signal();
}
const avatar=menu(info,t('الشخصية','Avatar'),avatars.map((v,i)=>[v,t(['لُمعة','روبو','مشعال','كوكب فضول'][i],['Lumaa','Robo','Mishaal','Kokab Fodool'][i])]),p.avatar,v=>identity(v,age.value));
const age=menu(info,t('المسار العمري','Learning path'),[['all',t('كل الأعمار','All ages')],...ageGroups.map(v=>[v,v])],read(agePreferenceKey(p.id))||p.age,v=>identity(avatar.value,v));
const display=find('.settings-preferences');
toggle(display,t('الوضع الليلي','Dark mode'),'fudool-dark-v8',false,()=>window.dispatchEvent(new Event('family-theme')));
toggle(display,t('اختيار اللاعب عند فتح التطبيق','Choose player at startup'),'fudool-choose-v8',true);
menu(display,t('لغة التطبيق','App language'),[['ar','العربية'],['en','English']],ar?'ar':'en',lang=>{
 atomic([['fudool-language-v8',lang]]);location.href=(lang==='ar'?'':'/en')+'/app/settings/';
});
const parent=panel(t('وقت اللعب وحماية الإعدادات','Play time & parental controls'));
const transfer=find('[data-export-progress]').closest('section');
transfer.before(parent);
parent.append(el('p',t('الحدود تخص هذا اللاعب على الجهاز. رمز الأهل اختياري ويحمي الإعدادات الحساسة على هذا الجهاز. احتفظ به في مكان آمن.','Limits apply to this player on this device. Keep the optional device PIN safe.')));
for(const [k,title,choices] of [['daily',t('وقت اللعب اليومي','Daily play time'),[15,30,45,60,90,120]],['rest',t('تذكير بالاستراحة كل','Break reminder every'),[10,15,20,30]]]){
 const opts=choices.map(v=>[v,v+t(' دقيقة',' min')]);
 menu(parent,title,[[0,t('غير مفعّل','Off')],...opts],get('controls')[k]||0,async v=>{
  if(!await permit())return false;
  atomic([[key('controls'),{...get('controls'),[k]:Number(v)}]]);
 });
}
const controls=el('div');controls.className='settings-actions';parent.append(controls);
btn(controls,hasPin()?t('تغيير الرمز','Change PIN'):t('تعيين رمز للأهل','Set parent PIN'),async()=>{await changePin();location.reload()});
if(hasPin())btn(controls,t('إزالة الرمز','Remove PIN'),async()=>{await changePin(true);location.reload()});
const tools=panel(t('إدارة التقدّم','Manage progress'));transfer.after(tools);
import * as games from './family-titles.js';
const select=menu(tools,t('لعبة واحدة فقط','One game only'),games.titles.map(([id,a,b])=>[id,t(a,b)]),gameCounts.keys().next().value,()=>{});
const actions=el('div');actions.className='settings-actions';tools.append(actions);
btn(actions,t('تصفير اللعبة المحدّدة','Reset selected game'),async()=>{
 if(!await permit())return;
 if(get('binding').uid)return alert(t('أوقف المزامنة لهذا الملف أولًا. ستبقى النسخة السحابية محفوظة.','Disconnect sync for this player first. The online copy will remain.'));
 if(!confirm(t('تصفير لعبة ','Reset ')+select.selectedOptions[0].text+' · '+(p.name||t('المستكشف الأول','First explorer'))+'؟'))return;
 resetGame(select.value,p.id);location.reload();
});
if(get('previous').version===2)btn(actions,t('استرجاع آخر نسخة محلية','Recover last local snapshot'),async()=>{
 if(await permit()&&confirm(t('دمج النسخة السابقة مع الاحتفاظ بأفضل النجوم؟','Merge the previous snapshot and keep higher scores?'))){
  apply(get('previous'),p.id);signal();location.reload();
 }
});
const open=btn(parent,t('فتح أدوات الحفظ والحساب','Unlock backups & account'),async()=>{
 if(await permit()){transfer.hidden=false;tools.hidden=false;open.hidden=true;transfer.scrollIntoView()}
});
function protect(){
 lock();open.hidden=!hasPin();transfer.hidden=tools.hidden=hasPin();
}
protect();window.addEventListener('pagehide',protect);
document.addEventListener('visibilitychange',()=>{if(document.hidden)protect()});
window.dispatchEvent(new Event('offline-refresh-family'));
window.addEventListener('pageshow',()=>{if(activeProfile().id!==p.id)location.reload()});
window.addEventListener('storage',()=>{if(activeProfile().id!==p.id)location.reload()});

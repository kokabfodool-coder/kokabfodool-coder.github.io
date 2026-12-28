import {activeProfile,read} from './profile-state.js?v=2';
import {day,track,get,key,atomic} from './family-state.js';
import {permit,hasPin} from './family-guard.js';

const ar=document.documentElement.lang==='ar',tr=(a,b)=>ar?a:b;
const id=activeProfile().id;
const game=location.pathname.match(/^\/(?:en\/)?games\/([a-z-]+)\//);
const home=!!document.querySelector('[data-app-dashboard]');
const pref=()=>get('controls',id);
const style=document.createElement('link');
style.rel='stylesheet';style.href='/assets/family-v8.css';
document.head.append(style);
function theme(){
 document.documentElement.classList.toggle('family-dark',!!read('fudool-dark-v8'));
}
theme();
window.addEventListener('family-theme',theme);
let busy=false,timer,again=false,failed=false;
const status=document.createElement('div');status.className='family-status';status.hidden=true;
status.setAttribute('role','status');
document.body.append(status);
function report(text,warn=false){
 for(const node of document.querySelectorAll('[data-save-state]'))node.textContent=text;
 if(warn){
  status.textContent=text;status.hidden=false;status.classList.add('warning');
 }else if(!failed)status.hidden=true;
}
const offline=()=>tr('بانتظار الاتصال للمزامنة','Waiting for connection');
const local=()=>tr('محفوظ على هذا الجهاز','Saved on this device');
const warning=()=>tr('تعذّر الحفظ على الجهاز. وفّر مساحة قبل المغادرة.','Save failed. Free space before leaving.');
function describe(){
 const b=get('binding',id);
 if(failed)return report(warning(),true);
 if(!b.uid)return report(local());
 if(!navigator.onLine)return report(offline());
 report(b.last?tr('آخر مزامنة ','Last sync ')+new Date(b.last).toLocaleString(ar?'ar':'en'):tr('المزامنة معلّقة','Sync pending'));
}
async function flush(){
 if(!(home||game||document.querySelector('[data-reader]'))||!get('binding',id).uid||document.hidden||failed||!navigator.onLine||activeProfile().id!==id)return describe();
 if(busy){again=true;return}
 busy=true;
 try{
  const {backgroundSync}=await import('./family-cloud.js');
  const changed=await backgroundSync(id,home);
  if(changed&&home&&activeProfile().id===id)location.reload();
  else describe();
 }catch{
  report(navigator.onLine?tr('تعذّرت المزامنة. راجع حساب ولي الأمر.','Sync failed. Check parent account.'):offline());
  clearTimeout(timer);timer=setTimeout(flush,60000);
 }finally{busy=false;if(again){again=false;queue()}}
}
function queue(){
 clearTimeout(timer);describe();
 if(get('binding',id).uid)timer=setTimeout(flush,1800);
}
window.addEventListener('family-save',e=>{
 if(!e.detail){failed=true;report(warning(),true);return}
 queue();
});
window.addEventListener('online',flush);
window.addEventListener('offline',describe);
window.addEventListener('offline-refresh-family',describe);
window.addEventListener('pageshow',event=>{
 if(activeProfile().id!==id){location.reload();return}
 if(event.persisted)queue();
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)queue()});
if(home)queue();
else describe();
if(home)setInterval(()=>{if(!document.hidden&&get('binding',id).uid)flush()},120000);

if(game){
 let previous=performance.now(),pending=0,dialog,reminder=0,lastInteraction=Date.now();
 const leave=(end)=>{
  if(dialog?.open)return;
  dialog=document.createElement('dialog');dialog.className='family-dialog';
  const note=document.createElement('p');
  note.textContent=end?tr('انتهى وقت اللعب لليوم. نلتقي غدًا!','Today’s play time is over. See you tomorrow!'):tr('حان وقت استراحة قصيرة للعينين.','Time for a short screen break.');
  const exit=document.createElement('a');
  exit.href=(ar?'':'/en')+'/play-app/';exit.textContent=tr('الرئيسية','Home');
  const more=document.createElement('button');
  more.textContent=end?tr('ولي الأمر · 10 دقائق إضافية','Parent · 10 more minutes'):tr('متابعة','Continue');
  more.onclick=async()=>{
   if(end){
    if(!await permit())return;
    if(!hasPin()&&!confirm(tr('السماح بعشر دقائق إضافية؟','Allow ten more minutes?')))return;
    const extra=get('extra',id);
    try{atomic([[key('extra',id),{date:day(),seconds:(extra.date===day()?extra.seconds:0)+600}]])}catch{return report(warning(),true)}
   }
   previous=performance.now();dialog.close();dialog.remove();
  };
  dialog.oncancel=e=>{if(end)e.preventDefault()};
  dialog.append(note,exit,more);document.body.append(dialog);dialog.showModal();
 };
 function tick(force=false){
  const now=performance.now(),delta=Math.min(5,(now-previous)/1000);previous=now;
  if(activeProfile().id!==id||dialog?.open)return;
  if(!document.hidden&&Date.now()-lastInteraction<90000)pending+=delta;
  if(pending>=10||force){
   track({seconds:Math.floor(pending)},id);pending%=1;
  }
  if(document.hidden)return;
  const {daily,rest}=pref(),extra=get('extra',id);
  const seconds=(get('activity',id)[day()]?.seconds||0)+pending;
  if(daily&&seconds>=daily*60+(extra.date===day()?extra.seconds:0))return leave(true);
  const mark=rest?Math.floor(seconds/(rest*60)):0;
  if(mark>reminder&&reminder>=0)leave(false);
  reminder=mark;
 }
 reminder=pref().rest?Math.floor((get('activity',id)[day()]?.seconds||0)/(pref().rest*60)):0;
 for(const e of ['pointerdown','keydown'])document.addEventListener(e,()=>lastInteraction=Date.now());
 setInterval(()=>tick(),2000);tick();
 document.addEventListener('visibilitychange',()=>tick(true));window.addEventListener('pagehide',()=>tick(true));
}
if(home&&/FudoolAndroidUnified/.test(navigator.userAgent)&&!location.hash){
 const lang=read('fudool-language-v8');
 if(['ar','en'].includes(lang)&&lang!==document.documentElement.lang)location.replace((lang==='en'?'/en':'')+'/play-app/#top');
}

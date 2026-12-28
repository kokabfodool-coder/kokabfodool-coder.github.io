import {read} from './profile-state.js?v=2';
const pinKey='fudool-device-guard-v8';
const ar=document.documentElement.lang==='ar', t=(a,b)=>ar?a:b;
let expiry=0;
let unlocked='',inFlight;
export const hasPin=()=>!!read(pinKey);
export function lock(){unlocked=''}
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock()});
window.addEventListener('pagehide',lock);
async function derive(code,salt){
 const enc=new TextEncoder();
 const k=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
 const expanded=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:600000,hash:'SHA-256'},k,256);
 return btoa(String.fromCharCode(...new Uint8Array(expanded)));
}
function promptCode(title){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog'),form=document.createElement('form'),label=document.createElement('label');
  dialog.className='family-dialog';form.method='dialog';
  label.textContent=title;
  const input=Object.assign(document.createElement('input'),{type:'password',inputMode:'numeric',pattern:'[0-9]{4,8}',maxLength:8,required:true,autocomplete:'off'});
  const ok=Object.assign(document.createElement('button'),{value:'yes',textContent:t('تأكيد','Confirm')});
  const cancel=Object.assign(document.createElement('button'),{value:'no',textContent:t('إلغاء','Cancel'),formNoValidate:true});
  form.onsubmit=e=>{e.preventDefault();dialog.close(e.submitter?.value||'yes')};
  label.append(input);form.append(label,ok,cancel);dialog.append(form);
  dialog.addEventListener('close',()=>{const value=dialog.returnValue==='yes'?input.value:'';dialog.remove();resolve(value)},{once:true});
  document.body.append(dialog);dialog.showModal();input.focus();
 });
}
async function verify(){
 const saved=read(pinKey);
 if(!saved||(saved.hash===unlocked&&Date.now()<expiry))return true;
 if(saved.until>Date.now()){alert(t('انتظر دقيقة ثم حاول مجددًا.','Wait a minute before trying again.'));return false}
 const code=await promptCode(t('رمز ولي الأمر','Parent PIN'));
 if(!code)return false;
 if(await derive(code,saved.salt)!==saved.hash){
  const attempts=(saved.attempts||0)+1;
  localStorage.setItem(pinKey,JSON.stringify({...saved,attempts,until:attempts%5?0:Date.now()+60000}));
  alert(t('الرمز غير صحيح.','Incorrect PIN.'));return false;
 }
 if(read(pinKey)?.hash!==saved.hash)return false;
 localStorage.setItem(pinKey,JSON.stringify({hash:saved.hash,salt:saved.salt}));
 expiry=Date.now()+120000;unlocked=saved.hash;return true;
}
export function permit(){
 return inFlight??=verify().finally(()=>{inFlight=null});
}
export async function changePin(remove=false){
 lock();if(!await permit())return;
 if(remove){localStorage.removeItem(pinKey);lock();return}
 const pass=await promptCode(t('رمز جديد من 4 إلى 8 أرقام','New PIN (4–8 digits)'));
 if(!pass)return;
 if(pass!==await promptCode(t('تأكيد الرمز','Confirm PIN')))return alert(t('الرمزان مختلفان','PINs do not match'));
 const salt=crypto.randomUUID();
 const hash=await derive(pass,salt);
 localStorage.setItem(pinKey,JSON.stringify({salt,hash}));lock();
}

// New snapshots never overwrite a legacy slot. The opaque owner also protects
// against two devices independently assigning their first player to slot one.
import {activeProfile,profiles,read,addProfile,profilesKey,activeKey} from './profile-state.js?v=2';
import {snapshot,combine,apply,check,atomic,get,key} from './family-state.js';
import {request} from './parent-backup.js?v=2';

const base='https://firestore.googleapis.com/v1/';
const path=(config,uid,n)=>{
 check(/^[\w-]{1,128}$/.test(uid)&&/^[1-6]$/.test(n));
 return 'projects/'+config.projectId+'/databases/(default)/documents/familySync/'+uid+'/slots/'+n;
};
export function disconnect(id){
 const binding=get('binding',id);
 if(binding.uid)atomic([[key('disconnected',id),binding],[key('binding',id),undefined]]);
}
const headers=(token)=>({token});
async function fetchRemote(name,token){
 try{
  const doc=await request(base+name,headers(token)),fields=doc.fields;
  const owner=fields.owner.stringValue;
  check(/^[0-9a-f-]{36}$/.test(owner)&&doc.updateTime);
  return {owner,time:doc.updateTime,data:JSON.parse(fields.payload.stringValue)};
 }catch(e){if(e.status===404)return null;throw e}
}
export async function listSlots(config,uid,token){
 return Promise.all([1,2,3,4,5,6].map(n=>fetchRemote(path(config,uid,n),token)));
}
export function recover(remote,uid,n,name){
 check(remote&&name.trim()&&profiles().length<6);
 check(!profiles().some(p=>get('binding',p.id).owner===remote.owner));
 const old=localStorage.getItem(activeKey),rows=localStorage.getItem(profilesKey);
 const {avatar,age}=remote.data.profile;
 const created=addProfile(name,avatar,age);
 try{
  apply(remote.data,created.id,{identity:true,remember:false,
   binding:{uid,n,owner:remote.owner,last:Date.now()}});
 }catch(e){
  // The active key stores a raw ID, not a JSON-encoded string.
  for(const [k,v] of [[profilesKey,rows],[activeKey,old]]){
   if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);
  }
  throw e;
 }
}
export async function enable(config,uid,token,id){
 const slots=await listSlots(config,uid,token);
 check(activeProfile().id===id&&!get('binding',id).uid);
 const previous=get('disconnected',id);
 const existing=previous.uid===uid&&previous.owner&&slots[previous.n-1]?.owner===previous.owner;
 const n=existing?previous.n:slots.findIndex(x=>!x)+1;
 if(!n)throw Error('no free slot');
 const binding={uid,n,owner:existing?previous.owner:crypto.randomUUID()};
 // Reserve locally first so that interrupted requests can be reconciled.
 atomic([[key('binding',id),binding]]);
 try{await sync(config,uid,token,id,true)}
 catch(e){if(e.message==='wrong profile')atomic([[key('binding',id),undefined]]);throw e}
}
export async function sync(config,uid,token,id,pull=false){
 const binding=get('binding',id);
 const name=path(config,uid,binding.n),sessionKey='fudool-parent-session-v1:'+config.projectId;
 const valid=()=>activeProfile().id===id&&binding.uid===uid&&get('binding',id).owner===binding.owner&&read(sessionKey)?.uid===uid;
 for(let attempt=0;attempt<3;attempt++){
  check(valid());
  const remote=await fetchRemote(name,token);
  if(remote&&remote.owner!==binding.owner)throw Error('wrong profile');
  check(valid());
  const local=snapshot(id);
  const combined=remote?combine(local,remote.data):local;
  const payload=JSON.stringify(combined);
  if(payload!==JSON.stringify(remote?.data)){
   const update={name,fields:{owner:{stringValue:binding.owner},payload:{stringValue:payload}}};
   const currentDocument=remote?{updateTime:remote.time}:{exists:false};
   try{
    await request(base+name.split('/documents/')[0]+'/documents:commit',
     {method:'POST',token,data:{writes:[{update,currentDocument}]}});
   }catch(e){
    if(attempt<2&&([409,412].includes(e.status)||['ALREADY_EXISTS','FAILED_PRECONDITION'].includes(e.code)))continue;
    throw e;
   }
  }
  check(valid());
  // Never replace a running game's board or a reader's pending page.
  const changed=JSON.stringify(local)!==payload;
  if(pull&&changed&&JSON.stringify(snapshot(id))!==JSON.stringify(local))continue;
  if(pull&&changed)apply(combined,id,{identity:true});
  atomic([[key('binding',id),{...binding,last:Date.now()}]]);
  return changed;
 }
 throw Error('concurrent local change');
}
export async function backgroundSync(id,pull){
 const binding=get('binding',id);
 if(!binding.uid)return;
 const config=await request('/assets/parent-backup-config.json');
 if(!config.familySync)return;
 const storage='fudool-parent-session-v1:'+config.projectId,session=read(storage);
 if(!session?.verified||session.uid!==binding.uid)return;
 const fresh=await request('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(config.apiKey),
  {method:'POST',form:{grant_type:'refresh_token',refresh_token:session.refreshToken}});
 check(fresh.user_id===session.uid&&fresh.id_token&&fresh.refresh_token&&read(storage)?.refreshToken===session.refreshToken);
 atomic([[storage,{...session,refreshToken:fresh.refresh_token}]]);
 return sync(config,session.uid,fresh.id_token,id,pull);
}

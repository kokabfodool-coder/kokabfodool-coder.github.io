import assert from 'node:assert/strict';
import {addProfile,activeProfile,prefix,read,switchProfile} from '../assets/profile-state.js?v=2';
import {snapshot,key,storyKey,get} from '../assets/family-state.js';
globalThis.document={documentElement:{lang:'ar'}};
const {enable,listSlots,sync,recover,backgroundSync,disconnect}=await import('../assets/family-cloud.js');
const config={projectId:'test-fudool',familySync:true};
const db=new Map();
let revisions=0,network=true,conflict=false;
const uid='mock-parent',token='mock';
const sessionKey='fudool-parent-session-v1:'+config.projectId;
const put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
function device(){
 const map=new Map();
 globalThis.localStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 put(sessionKey,{uid,refreshToken:'refresh',verified:true});
 return localStorage;
}
globalThis.fetch=async(url,params)=>{
 if(!network)throw Error('offline');
 const reply=(v,status=200)=>({ok:status===200,status,json:async()=>v});
 if(url==='/assets/parent-backup-config.json')return reply(config);
 if(url.startsWith('https://securetoken.'))return reply({refresh_token:'new',user_id:uid,id_token:token});
 assert.equal(params.headers.Authorization,'Bearer '+token);
 assert(url.startsWith('https://firestore.googleapis.com/v1/projects/test-fudool/'));
 if(url.endsWith(':commit')){
  const [{update,currentDocument}]=JSON.parse(params.body).writes;
  const name=update.name;
  if(conflict){conflict=false;return reply({error:{status:'FAILED_PRECONDITION'}},412)}
  assert.deepEqual(currentDocument,db.has(name)?{updateTime:db.get(name).updateTime}:{exists:false});
  db.set(name,{fields:update.fields,updateTime:'version'+(++revisions)});
  assert(!params.body.includes('Private'));
  return reply({});
 }
 const name=url.split('/v1/')[1];return db.has(name)?reply(db.get(name)):reply({},404);
};
const first=device();
const a=addProfile('Private A','robot','6-7');
put(prefix()+'counting',{scores:[3,1],lastPlayed:16,lastLevel:2,checkpoints:{2:{round:1,mistakes:0}}});
put(storyKey(a.id),{fox:{page:2,at:12,favorite:true}});
await enable(config,uid,token,a.id);
const b=addProfile('Private B','lumaa','3-5');put(prefix()+'memory',{scores:[2]});
await enable(config,uid,token,b.id);
assert.equal(db.size,2);
const slots=await listSlots(config,uid,token);
assert.equal(slots.filter(Boolean).length,2);
assert(!slots[0].data.levels.includes('memory'));
assert(!slots[1].data.levels.includes('counting'));
// A failed restore must not switch the selected sibling or leave partial records.
const interrupted=device();
const sibling=addProfile('Existing','robot','6-7');
put(prefix()+'memory',{scores:[3]});
const original=interrupted.setItem;
for(const suffix of ['fudool-active-profile-v1',':game:counting',':binding']){
 const touched=new Set();
 interrupted.setItem=(k,v)=>{
  if(k.endsWith(suffix))throw Error('quota');
  if(!interrupted.getItem(k))touched.add(k);
  original(k,v);
 };
 assert.throws(()=>recover(slots[0],uid,1,'New'),/quota/);
 assert.equal(activeProfile().id,sibling.id);
 assert.equal(JSON.parse(interrupted.getItem('fudool-profiles-v1')).length,1);
 for(const k of touched)assert.equal(interrupted.getItem(k),null);
 assert(snapshot().levels.includes('memory:3'));
}
console.log('PASS failed recovery preserves active sibling and leaves no partial replica');
const second=device();
recover(slots[0],uid,1,'Private A2');
const c=activeProfile().id;
assert.throws(()=>recover(slots[0],uid,1,'duplicate'));
assert.equal(snapshot().games.counting.checkpoints[2].round,1);
assert.equal(snapshot().stories.fox.favorite,true);
put(prefix()+'counting',{scores:[1,3],lastPlayed:120,lastLevel:1});
network=false;await assert.rejects(backgroundSync(c,true));
assert(snapshot().levels.includes('counting:13'));
network=true;conflict=true;await backgroundSync(c,true);
assert(snapshot().levels.includes('counting:33'));
const bound=get('binding');
put(key('binding'),{...bound,n:2});
await assert.rejects(sync(config,uid,token,c,true),/wrong profile/);
put(key('binding'),bound);assert(!snapshot().levels.includes('memory'));
globalThis.localStorage=first;switchProfile(a.id);
await backgroundSync(a.id,true);assert(snapshot().levels.includes('counting:33'));
disconnect(a.id);await enable(config,uid,token,a.id);
assert.equal(db.size,2);assert.equal(get('binding').n,1);
const after=revisions;assert.equal(await backgroundSync(a.id,true),false);assert.equal(revisions,after);
switchProfile(b.id);assert(!snapshot().levels.includes('counting'));
console.log('PASS isolated family slots, two devices, duplicates, wrong owner, conflict retry, offline, convergence');
const {closeFamily}=await import('../assets/family-delete.js');
let phase=0;
const fake=async(url,options)=>{
 if(!url.endsWith(':commit')){
  if(url.endsWith('/slots/1'))return {fields:{v:'sample'},updateTime:'version1'};
  throw Object.assign(Error(),{status:404});
 }
 const writes=options.data.writes;
 if(!phase++)assert.equal(writes.length,12);
 else{assert.equal(writes.length,2);assert(writes.every(w=>w.currentDocument.exists===false&&w.update.fields.v==='sample'))}
};
await assert.rejects(closeFamily({config,uid,token,request:fake,auth:async action=>{
 if(action==='delete')throw Error('interrupted');
 return {users:[{localId:uid}]};
}}),/restored/);
assert.equal(phase,2);
console.log('PASS interrupted account deletion restores data only after identity confirmation');

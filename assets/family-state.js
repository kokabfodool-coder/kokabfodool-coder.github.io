import {activeProfile,profiles,prefix,read,avatars} from './profile-state.js?v=2';
import {gameCounts,ageGroups,agePreferenceKey} from './game-age-paths.js?v=6';
import {snapshotLevels,mergeLevels,unpackLevels} from './progress-transfer.js?v=1';

export const limit=262144;
export const key=(type,id=activeProfile().id)=>'fudool-v8:'+id+':'+type;
export const storyKey=id=>'fudool-pages-v1:'+id;
export const get=(type,id)=>read(key(type,id))??{};
export function check(ok){if(!ok)throw Error('invalid family data')}
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const nat=(x,n=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=n;
const slug=id=>/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)&&id.length<120&&!Object.hasOwn(Object.prototype,id);
export function atomic(changes){
 const before=[];
 try{
  for(const [k,v] of changes){
   const old=localStorage.getItem(k);
   const next=v===undefined?null:JSON.stringify(v);
   if(old===next)continue;
   if(next===null)localStorage.removeItem(k);else localStorage.setItem(k,next);
   before.push([k,old]);
  }
 }catch(e){
  for(const [k,v] of before.reverse())v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
  throw e;
 }
}
export function signal(ok=true){
 if(typeof window==='undefined')return;
 window.dispatchEvent(new CustomEvent('family-save',{detail:ok}));
}
export function save(type,value,id=activeProfile().id){
 try{atomic([[key(type,id),value]])}catch(e){signal(false);throw e}
 signal();
}
const only=(x,fields)=>Object.keys(x).every(k=>fields.includes(k));
function validate(snapshot){
 check(only(snapshot,['version','levels','games','stories','likes','profile']));
 const {version,levels,games,stories,likes,profile}=snapshot;
 check(version===2&&record(games)&&record(stories)&&record(likes)&&record(profile));
 check(new TextEncoder().encode(JSON.stringify(snapshot)).length<=limit);
 for(const [id,stars] of unpackLevels(levels)) check(stars.length<=gameCounts.get(id));
 check(only(profile,['age','avatar','at'])&&avatars.includes(profile.avatar)&&['all',...ageGroups].includes(profile.age)&&nat(profile.at));
 for(const [id,g] of Object.entries(games)){
  const count=gameCounts.get(id);
  check(count&&record(g)&&only(g,['lastPlayed','lastLevel','checkpoints','orders','agePath'])&&(!g.agePath||ageGroups.includes(g.agePath))&&nat(g.lastPlayed)&&nat(g.lastLevel,count-1)&&record(g.checkpoints)&&record(g.orders));
  for(const [i,c] of Object.entries(g.checkpoints))check(String(+i)===i&&nat(+i,count-1)&&record(c)&&only(c,['round','mistakes'])&&nat(c.round,999)&&nat(c.mistakes));
  for(const [i,o] of Object.entries(g.orders))check(String(+i)===i&&nat(+i,count-1)&&Array.isArray(o)&&o.length<=256&&new Set(o).size===o.length&&o.every(n=>nat(n,o.length-1)));
 }
 for(const [id,s] of Object.entries(stories)){
  check(slug(id)&&record(s)&&only(s,['at','favorite','page','completed','quizPassed'])&&nat(s.at??0)&&nat(s.page??0,10000));
  for(const k of ['completed','quizPassed','favorite'])check(s[k]===undefined||typeof s[k]==='boolean');
 }
 for(const [id,v] of Object.entries(likes)){
  const [kind,value,...rest]=id.split(':');
  check(!rest.length&&((kind==='game'&&gameCounts.has(value))||(kind==='video'&&/^[A-Za-z0-9_-]{11}$/.test(value)))&&record(v)&&only(v,['at','on'])&&nat(v.at)&&typeof v.on==='boolean');
 }
 return snapshot;
}
export function snapshot(id=activeProfile().id){
 const p=profiles().find(x=>x.id===id);
 check(p);
 const games={};
 for(const [game] of gameCounts){
  const g=read(prefix(id)+game);
  if(!g)continue;
  const {lastPlayed=0,lastLevel=0,checkpoints={},orders={}}=g;
  games[game]={lastPlayed,lastLevel,checkpoints,orders};
  if(ageGroups.includes(g.agePath))games[game].agePath=g.agePath;
 }
 const profile={avatar:p.avatar,age:read(agePreferenceKey(id))||p.age,at:get('identity',id).at??0};
 return validate({version:2,levels:snapshotLevels(id),games,stories:read(storyKey(id))??{},likes:get('likes',id),profile});
}
function newer(a,b){return !a||b.at>(a.at??0)?b:a}
export function combine(left,right){
 validate(left);validate(right);
 const games={...left.games},stories={...left.stories},likes={...left.likes};
 for(const [id,b] of Object.entries(right.games)){
  const a=games[id];
  if(!a){games[id]=b;continue}
  const [older,recent]=a.lastPlayed>=b.lastPlayed?[b,a]:[a,b];
  const checkpoints={...older.checkpoints,...recent.checkpoints};
  const orders={...older.orders,...recent.orders};
  if(!recent.checkpoints[recent.lastLevel]&&unpackLevels((recent===a?left:right).levels).get(id)?.[recent.lastLevel])delete checkpoints[recent.lastLevel];
  games[id]={...recent,orders,checkpoints};
 }
 for(const [id,b] of Object.entries(right.stories)){
  const a=stories[id];
  stories[id]={...newer(a,b),completed:!!(a?.completed||b.completed),quizPassed:!!(a?.quizPassed||b.quizPassed)};
 }
 for(const [id,b] of Object.entries(right.likes))likes[id]=newer(likes[id],b);
 return validate({version:2,levels:mergeLevels(left.levels,right.levels),games,stories,likes,profile:newer(left.profile,right.profile)});
}
export function apply(data,id,{identity=false,remember=true,binding}={}){
 check(id===activeProfile().id);
 const old=snapshot(id),next=combine(old,data);
 const changes=[],stars=unpackLevels(next.levels);
 let restored=0;
 for(const [game] of gameCounts){
  const k=prefix(id)+game,prev=read(k)??{},g=next.games[game];
  if(!g&&!stars.has(game))continue;
  const scores=stars.get(game)??prev.scores??[];
  const prevStars=unpackLevels(old.levels).get(game)??[];
  restored+=scores.filter((n,i)=>n>(prevStars[i]??0)).length;
  changes.push([k,{...prev,...g,scores:[...scores,...(prev.scores??[]).slice(scores.length)]}]);
 }
 if(remember)changes.unshift([key('previous',id),old]);
 if(identity){
  const meta=next.profile;
  changes.push([key('identity',id),meta],[agePreferenceKey(id),meta.age]);
 }
 changes.push([storyKey(id),next.stories],[key('likes',id),next.likes]);
 if(binding)changes.push([key('binding',id),binding]);
 atomic(changes);
 return restored;
}
export function resetGame(game,id){
 check(gameCounts.has(game)&&activeProfile().id===id&&!get('binding',id).uid);
 const saved=snapshot(id),changes=[[key('previous',id),saved],[prefix(id)+game,undefined]];
 const legacy=read('kokab-games-v2');
 if(id==='default'&&legacy?.[game]){
  const copy={...legacy};delete copy[game];changes.push(['kokab-games-v2',copy]);
 }
 atomic(changes);
}
export function day(offset=0){
 const now=new Date();now.setDate(now.getDate()-offset);
 return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
}
export function track(delta,id=activeProfile().id){
 try{
  const days=get('activity',id),d=day(),entry=days[d]??{seconds:0,stars:0,levels:0,rounds:0};
  for(const [k,v] of Object.entries(delta))entry[k]+=v;
  days[d]=entry;
  for(const k of Object.keys(days))if(k<day(55))delete days[k];
  atomic([[key('activity',id),days]]);
 }catch{signal(false)}
}

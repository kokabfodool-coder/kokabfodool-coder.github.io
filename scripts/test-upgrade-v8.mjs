// Exercise only synthetic storage, never a browser or live account.
import assert from 'node:assert/strict';
import * as p from '../assets/profile-state.js?v=2';
import {gameCounts} from '../assets/game-age-paths.js?v=6';
import * as transfer from '../assets/progress-transfer.js?v=1';

const records=new Map();
let blocked='';
globalThis.localStorage={
 getItem:key=>records.get(key)??null,
 setItem(key,value){if(key===blocked)throw Error('quota'); records.set(key,String(value))},
 removeItem:key=>records.delete(key)
};
const put=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
put('kokab-games-v2',{memory:[3]});
put('fudool-games-v1:counting',{scores:[2],lastPlayed:128,lastLevel:1,checkpoints:{1:{round:2,mistakes:1}}});
const original=transfer.snapshotLevels();
assert.match(original,/memory:3/);
assert.match(original,/counting:2/);
const a=p.addProfile('نجمة','lumaa','3-5');
for(const [id,count] of gameCounts)put(p.prefix()+id,{scores:Array(count).fill(3)});
const full=transfer.snapshotLevels();
assert.equal(full.match(/3/g).length,521);
const b=p.addProfile('روبوت','robot','6-7');
assert.equal(transfer.snapshotLevels(),'');
blocked=p.prefix()+'memory';
assert.throws(()=>transfer.restoreLevels(full));
assert.equal(transfer.snapshotLevels(),'');
blocked='';
assert.equal(transfer.restoreLevels(full),521);
assert.equal(transfer.restoreLevels(original),0);
assert.equal(transfer.snapshotLevels(a.id),full);
p.switchProfile('default');
assert.equal(transfer.snapshotLevels(),original);
assert.equal(p.scoresFor('counting',30).checkpoints[1].round,2);
console.log('PASS 521 levels, legacy, isolation, interrupted transfer and high scores');
const v=await import('../assets/family-state.js');
const empty=v.snapshot();
put(v.storyKey('default'),{sample:{page:2,favorite:true,completed:true}});
put(v.key('likes'),{'game:memory':{on:true,at:250}});
const expanded=v.snapshot();
assert(!JSON.stringify(expanded).includes('نجمة'));
const c=p.addProfile('ج','robot','all');
const before=new Map(records);
blocked=v.storyKey(c.id);
assert.throws(()=>v.apply(expanded,c.id));
assert.deepEqual(records,before);
blocked='';
v.apply(expanded,c.id);
assert.equal(v.snapshot().stories.sample.page,2);
assert.equal(p.scoresFor('counting',30).checkpoints[1].round,2);
assert.equal(v.snapshot().likes['game:memory'].on,true);
assert.throws(()=>v.apply(expanded,a.id));
assert.throws(()=>v.apply({...expanded,games:{oops:{}}},c.id));
v.resetGame('memory',c.id);
assert(!transfer.snapshotLevels().includes('memory'));
assert(transfer.snapshotLevels().includes('counting'));
v.apply(v.get('previous'),c.id);
assert.equal(transfer.snapshotLevels(),original);
assert.equal(transfer.snapshotLevels(a.id),full);
put(v.key('binding'),{uid:'test'});assert.throws(()=>v.resetGame('memory',c.id));
assert.equal(transfer.snapshotLevels(),original);
v.track({seconds:12,rounds:2});assert.equal(v.get('activity')[v.day()].seconds,12);
p.switchProfile('default');assert.deepEqual(v.get('activity'),{});
v.resetGame('memory','default');
assert(!transfer.snapshotLevels().includes('memory'));
v.apply(v.get('previous'),'default');
assert.equal(transfer.snapshotLevels(),original);
console.log('PASS full file, story, likes, rounds, rollback, per-game reset, weekly isolation');

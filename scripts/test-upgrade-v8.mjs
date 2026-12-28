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

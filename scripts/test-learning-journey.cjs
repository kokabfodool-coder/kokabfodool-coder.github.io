#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {resolve} = require('node:path');

(async()=>{
  const source = fs.readFileSync(resolve(__dirname,'../assets/learning-journey-core.js'),'utf8');
  const {buildLearningPlan} = await import('data:text/javascript,'+encodeURIComponent(source));
  const path = (age,first,last)=>({age,first,last,ar:'مهارة',en:'Skill'});
  const items=[
    {id:'letters',ar:'الحروف',en:'Letters',category:'letters',paths:[path('3-5',1,3),path('6-7',4,5)],scores:[2,0,0,3,0],lastPlayed:9},
    {id:'numbers',ar:'العد',en:'Count',category:'math',paths:[path('3-5',1,2),path('6-7',3,4)],scores:[0,0,1,0],lastPlayed:2},
    {id:'science',ar:'العلوم',en:'Science',category:'science',paths:[path('6-7',1,2)],scores:[0,0],lastPlayed:0},
    {id:'puzzles',ar:'ألغاز',en:'Puzzles',category:'puzzles',paths:[path('3-5',1,2)],scores:[3,3],lastPlayed:10},
  ];
  const original=JSON.stringify(items);
  const early=buildLearningPlan('3-5',items);
  assert.equal(early.explicitAge,true);
  assert.equal(early.missions.length,3);
  assert.equal(early.missions.find(m=>m.areaId==='letters').nextLevel,2);
  assert.equal(early.missions.find(m=>m.areaId==='discovery').complete,true);
  assert.equal(early.report.find(r=>r.id==='letters').total,3);
  assert.equal(early.report.find(r=>r.id==='letters').done,1);
  const older=buildLearningPlan('6-7',items);
  assert.equal(older.missions.find(m=>m.areaId==='letters').nextLevel,5);
  assert.equal(older.missions.find(m=>m.areaId==='math').nextLevel,4);
  assert.equal(older.missions.find(m=>m.areaId==='discovery').id,'science');
  const noAge=buildLearningPlan('all',items);
  assert.equal(noAge.explicitAge,false);
  assert.equal(noAge.report.find(r=>r.id==='letters').total,5);
  assert.equal(noAge.report.find(r=>r.id==='letters').done,2);
  assert.equal(JSON.stringify(items),original,'must never mutate saved progress');
  assert.equal(buildLearningPlan('3-5',[]).missions.length,0);
  const partial={...items[0],scores:[3,0,2],lastPlayed:11};
  const paused={...partial,id:'paused',scores:[0,0,0],checkpoints:{0:{round:2,mistakes:0}}};
  assert.equal(buildLearningPlan('3-5',[partial,paused]).missions[0].id,'paused');
  const gap=buildLearningPlan('3-5',[partial]);
  assert.equal(gap.missions[0].nextLevel,2);
  assert.equal(gap.report[0].suggested.nextLevel,3);
  assert.equal(gap.report[0].stars,5);
  const repeat=buildLearningPlan('3-5',[{...partial,scores:[3,1,2]}]);
  assert.equal(repeat.missions[0].nextLevel,2);
  assert.equal(repeat.report[0].threeStars,1);
  assert.equal(buildLearningPlan('3-5',[partial,{...partial,id:'older',lastPlayed:3}]).missions[0].id,'older');
  const {pathsForGame,gameCounts,ageGroups}=await import('../assets/game-age-paths.js');
  const {scoresFor}=await import('../assets/profile-state.js');
  const fixture={'kokab-games-v2':{counting:[3,1]},'fudool-games-v1:counting':{scores:[2,2]},
    'fudool-profile-v1:p-test:game:counting':{scores:[1,0]}};
  global.localStorage={getItem:key=>JSON.stringify(fixture[key]??null)};
  assert.deepEqual(scoresFor('counting',2,'default').scores,[3,2]);
  assert.deepEqual(scoresFor('counting',2,'p-test').scores,[1,0]);
  const app=fs.readFileSync(resolve(__dirname,'../assets/app-experience.js'),'utf8');
  const games=JSON.parse(app.match(/const games=(\[.*?\])\.map/)[1]);
  assert.equal(games.length,20);
  let checked=0;
  for(const age of ageGroups){
    const curriculum=games.map(([id,ar,en,category])=>({id,ar,en,category,paths:pathsForGame(id),scores:[]}));
    const plan=buildLearningPlan(age,curriculum);
    assert.equal(new Set(plan.missions.map(m=>m.id)).size,3);
    for(const game of curriculum){
      assert.equal(new Set(game.paths.flatMap(p=>p.numbers)).size,gameCounts.get(game.id));
      const path=game.paths.find(p=>p.age===age);
      if(!path){assert.equal(buildLearningPlan(age,[game]).missions.length,0);continue}
      for(const level of path.numbers){
        const scores=Array(gameCounts.get(game.id)).fill(3);
        scores[level-1]=0;
        const one=buildLearningPlan(age,[{...game,scores}]);
        assert.equal(one.missions[0].nextLevel,level);
        assert(level===path.first || scores[path.numbers[path.numbers.indexOf(level)-1]-1]>0);
        assert.equal(one.report.reduce((n,a)=>n+a.stars,0),(path.numbers.length-1)*3);
        checked++;
      }
    }
  }
  assert.equal(checked,500);
  console.log('PASS: every curriculum level',checked);
  console.log('PASS: learning journeys, next unlocked level, age filtering, parent metrics, data integrity');
})().catch(err=>{console.error(err);process.exitCode=1});

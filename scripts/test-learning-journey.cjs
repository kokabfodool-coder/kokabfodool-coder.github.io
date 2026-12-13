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
  console.log('PASS: learning journeys, next unlocked level, age filtering, parent metrics, data integrity');
})().catch(err=>{console.error(err);process.exitCode=1});

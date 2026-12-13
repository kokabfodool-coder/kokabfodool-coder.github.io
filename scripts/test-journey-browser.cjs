const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin='http://127.0.0.1:8769';
const server=require('node:child_process').spawn('python3',['-m','http.server','8769','--bind','127.0.0.1','--directory','build/qa/site'],{stdio:'ignore'});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FUDOOL_CHROMIUM});
  try{
    fs.mkdirSync('build/journey',{recursive:true});
    for(const lang of ['ar','en'])for(const width of [320,390,768,1280]){
      const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
      const base=origin+(lang==='ar'?'':'/en');
      await page.goto(base+'/play-app/');
      await page.evaluate(()=>{
        localStorage.setItem('fudool-profiles-v1',JSON.stringify([{id:'p-test',name:'Test',avatar:'lumaa',age:'3-5'}]));
        localStorage.setItem('fudool-active-profile-v1','p-test');
        localStorage.setItem('fudool-profile-v1:p-test:game:counting','{"scores":[2,0]}');
        localStorage.setItem('kokab-games-v2','{"counting":[3,3]}');
      });
      await page.reload();
      const cards=page.locator('.fudool-mission');
      await cards.first().waitFor();
      assert.equal(await cards.count(),3);
      assert.equal(await page.locator('.app-game-card').count(),20);
      const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2 &&
        [...document.querySelectorAll('.fudool-mission,.fudool-skill-card')].every(e=>e.scrollWidth<=e.clientWidth+2)),lang+width);
      await fit();
      const timing=await page.evaluate(async()=>{
        const start=performance.now();
        const images=[...document.querySelectorAll('.fudool-mission img')];
        await Promise.all(images.map(img=>img.decode()));
        const samples=[];
        let previous=performance.now();
        for(let i=0;i<25;i++){
          await new Promise(requestAnimationFrame);
          window.scrollBy(0,20);
          samples.push(performance.now()-previous);
          previous=performance.now();
        }
        return {loadMs:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
          decodeMs:Math.round(previous-start-samples.reduce((a,b)=>a+b,0)),
          slowFrames:samples.filter(t=>t>50).length};
      });
      console.log(lang,width,JSON.stringify(timing));
      await page.evaluate(()=>{window.FudoolDevice={say:(text,lang)=>window.speechTest={text,lang},stopVoice(){}}});
      await page.click('[data-journey-voice]');
      const speech=await page.evaluate(()=>window.speechTest);
      assert.equal(speech.lang,lang);
      assert(speech.text.length<=140 && speech.text.length>10);
      await page.evaluate(()=>{delete window.FudoolDevice;window.speechSynthesis.getVoices=()=>[]});
      await page.click('[data-journey-voice]');
      assert.match(await page.textContent('[data-journey-message]'),/غير متاح|unavailable/);
      await page.locator('[data-smart-journey]').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
      await page.locator('[data-smart-journey]').screenshot({path:'build/journey/'+lang+width+'.png'});
      await page.goto(base+'/play-app/#v5-games');
      for(const age of ['6-7','8-10','3-5']){
        await page.click('[data-app-age="'+age+'"]');
        assert.equal(await cards.count(),3);
        for(const url of await cards.evaluateAll(nodes=>nodes.map(n=>n.href)))assert.equal(new URL(url).searchParams.get('path'),age);
      }
      await page.goto(base+'/play-app/#top');
      const count=page.locator('.fudool-mission[data-game-id="counting"]');
      assert.match(await count.getAttribute('href'),/level=2$/);
      await count.click();
      await page.locator('.game-progress:visible').first().waitFor();
      assert.match(await page.locator('.game-progress:visible').first().textContent(),/ 2 ·/);
      const back=page.locator('.premium-game-back');
      assert.equal(await back.getAttribute('href'),(lang==='ar'?'':'/en')+'/play-app/#journey');
      await back.click();
      await cards.first().waitFor();
      assert.equal(new URL(page.url()).hash,'#journey');
      await page.goto(base+'/app/family/');
      const math=page.locator('.fudool-skill-card[data-tone="mint"]');
      await math.waitFor();
      assert.equal(await math.locator('progress').evaluate(e=>e.value),1);
      assert.match(await math.locator('a').getAttribute('href'),/counting.*level=1$/);
      await fit();
      await math.locator('summary').click();
      assert(await math.locator('details small').isVisible());
      await page.locator('[data-learning-report]').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
      await page.locator('[data-learning-report]').screenshot({path:'build/journey/report-'+lang+width+'.png'});
      await page.locator('.app-profile-choice').first().click();
      await page.waitForFunction(()=>document.querySelector('.fudool-skill-card[data-tone="mint"] progress')?.value===2);
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('fudool-profile-v1:p-test:game:counting')).scores[0]),2);
      if(width===390 || width===320){
        await page.addInitScript(()=>{
          window.pulses=0;
          window.FudoolDevice={tick(){window.pulses++},say(text,lang){window.lastNumber=[text,lang]},stopVoice(){}};
        });
        await page.goto(base+'/app/settings/');
        const motion=page.locator('[data-app-preference="reduce-motion"]');
        const touch=page.locator('[name="fudool-haptics-v1"]');
        assert.equal(await touch.isChecked(),false);
        if(width===320){await motion.check();await touch.check()}
        for(const [id,selector] of [['counting','.count-token'],['memory','.memory-start'],['vowel-drive','.drive-car']]){
          await page.goto(base+'/games/'+id+'/?path=3-5&level=1');
          const control=page.locator(selector).first();
          await control.waitFor();
          assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-quiet-play')),width===320);
          if(id==='counting'){
            await control.click();
            assert.equal(await page.textContent('.count-lab-value'),'1');
            assert.deepEqual(await page.evaluate(()=>window.lastNumber),['1',lang]);
            assert.equal(await page.evaluate(()=>window.pulses),width===320?1:0);
            if(width===320)assert.equal(await page.locator('.play-flight').count(),0);
            await page.click('.count-reset');
            assert.equal(await page.textContent('.count-lab-value'),'0');
          }
          if(id==='memory'){
            await control.click();
            await page.locator('.extra-memory-card').first().click();
            assert.equal(await page.locator('.extra-memory-card.revealed').count(),1);
          }
          await page.locator('.play-pilot').screenshot({animations:'disabled',path:'build/journey/'+id+'-'+lang+width+'.png'});
        }
      }
      assert.deepEqual(errors,[]);
      console.log('PASS',lang,width);
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());

const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const server=require('node:child_process').spawn('python3',['-m','http.server','8774','--bind','127.0.0.1','--directory','build/qa/site'],{stdio:'ignore'});
const games=fs.readdirSync('games',{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FUDOOL_CHROMIUM});
 try{
  const failures=[];
  fs.mkdirSync('build/journey',{recursive:true});
  for(const [width,height,lang] of [[320,568,'ar'],[390,844,'en'],[740,360,'ar']]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',hasTouch:true});
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8774/')?r.continue():r.abort());
   page.on('pageerror',err=>failures.push(String(err)));
   for(const game of games){
    await page.goto('http://127.0.0.1:8774'+(lang==='en'?'/en':'')+'/games/'+game+'/?level=1');
    await page.locator('html.playing-round').waitFor({timeout:5000});
    const measure=async()=>page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const board=document.querySelector('.game-board:not([hidden])');
      const icon=document.querySelector('.download-app-bubble').getBoundingClientRect();
      const bounds=board.getBoundingClientRect();
      const clipped=[...board.querySelectorAll('button,input,canvas,h2,.game-feedback')].some(el=>{
        const r=el.getBoundingClientRect();
        return r.width && r.height && (r.left < -1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<0);
      });
      return {scale:board.style.getPropertyValue('--round-size'),clipped,bottom:Math.round(bounds.bottom),scrollY,
        overlap:icon.bottom>bounds.top || icon.width>45 || !!document.querySelector('.download-app-bubble__copy')?.offsetWidth};
    });
    if(width===320)await page.screenshot({path:'build/journey/phone-'+game+'.png'});
    const first=await measure();
    if(width===740 && ['counting','vowel-drive','memory','fudool-shop'].includes(game)){
      await page.screenshot({path:'build/journey/wide-'+game+'.png'});
    }
    if(game==='counting'){
      const choices=await page.locator('#game-data').evaluate(el=>JSON.parse(el.textContent).levels[0].rounds[0]);
      const answer=String(choices[2][choices[3]]);
      await page.locator('.count-token').first().tap();
      await page.locator('[data-options] .game-option').filter({hasText:new RegExp('^'+answer+'$')}).tap();
      const next=page.locator('[data-next]');
      await next.waitFor({timeout:4000});
      const before=await measure();
      if(before.scrollY||before.clipped||before.overlap)failures.push([width,game,'answer',before]);
      await next.tap();
    }
    if(game==='memory')await page.locator('.memory-start').tap();
    if(game==='vowel-drive')await page.locator('.drive-gate').first().tap();
    await page.mouse.wheel(0,450);
    const after=await measure();
    console.log(width,game,JSON.stringify(after));
    if(first.clipped||first.overlap||first.scrollY||after.scrollY||after.clipped||after.overlap||after.bottom>height)failures.push([width,game,after]);
   }
   await page.close();
  }
  assert.equal(games.length,20);
  assert.deepEqual(failures,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());

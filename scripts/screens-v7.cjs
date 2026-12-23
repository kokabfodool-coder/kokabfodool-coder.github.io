// Visual regression suite. Isolated browser contexts with synthetic saves.
const {chromium} = require('playwright');
const {spawn} = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const output='build/worlds-v7';
const base='http://127.0.0.1:8777';
const server=spawn('python3',['-m','http.server','8777','--bind','127.0.0.1'],{stdio:'ignore'});
const errors=[];
const sizes=[];
fs.mkdirSync(output,{recursive:true});
async function take(page,name){
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:output+'/'+name+'.png',animations:'disabled'});
}
async function check(page,name){
  await page.waitForFunction(()=>document.querySelector('[data-voyage]') && document.querySelector('html.playing-round'));
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const info=await page.evaluate(()=>{
    const board=document.querySelector('.game-board:not([hidden])');
    const rect=board.getBoundingClientRect();
    const overflow=[...board.querySelectorAll('button:not([hidden]),.game-progress,h2,.game-feedback')].filter(el=>{
      const b=el.getBoundingClientRect();
      return b.width>0&&(b.left < -2 || b.top < -2 || b.right>innerWidth+2 || b.bottom>innerHeight+2)
    }).map(b=>b.className);
    return {view:document.querySelector('[data-voyage]').dataset.view,scale:board.style.getPropertyValue('--round-size'),bottom:Math.round(rect.bottom),height:innerHeight,overflow};
  });
  sizes.push({name,...info});
  if(info.overflow.length)errors.push([name,info.overflow]);
}
async function open(browser,id,width=390,height=844,lang='',native=true,save=null){
  const p=await browser.newPage({viewport:{width,height},...(native?{userAgent:'Mozilla/5.0 FudoolAndroidUnified'}:{}),
    reducedMotion:width===320?'reduce':'no-preference'});
  p.on('pageerror',err=>errors.push([id,err.message]));
  p.on('response',resp=>{if(resp.url().includes('/assets/')&&!resp.ok())errors.push([id,resp.url()])});
  p.setDefaultTimeout(10000);
  if(save)await p.addInitScript(({id,save})=>localStorage.setItem('fudool-games-v1:'+id,JSON.stringify(save)),{id,save});
  await p.goto(base+lang+'/games/'+id+'/');
  await p.waitForSelector('[data-voyage] .world-trail .voyage-leg');
  await p.waitForSelector('.voyage-path path',{state:'attached'});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),id+' map overflow');
  return p;
}
async function round(browser,id){
  const p=await open(browser,id);
  await take(p,id+'-map');
  await p.locator('.game-level:not(:disabled)').first().click();
  await check(p,id);
  if(id==='counting'){
    const clean=await p.evaluate(()=>{
      const theme=document.querySelector('[data-voyage]');
      return !getComputedStyle(theme,'::after').backgroundImage.includes('counting.webp') &&
        getComputedStyle(theme.querySelector('.count-guide')).display==='none';
    });
    assert(clean,'Counting page must not show stray stars');
  }
  await take(p,id);
  await p.close();
}
async function extras(b){
  const id='vowel-drive';
  const page=await open(b,id,390,844,'',true,{scores:Array(13).fill(3),checkpoints:{13:{round:0,mistakes:0}}});
  await page.locator('[data-age-path="6-7"]').click();
  await page.waitForSelector('.voyage-leg[data-view=sea]');
  await take(page,'progress');
  await page.locator('[data-level-number="14"]').click();
  await check(page,'sea');
  assert.equal(sizes.at(-1).view,'sea');
  await take(page,'sea');
  await page.close();
  // Preserve mathematical order in RTL and honour non-contiguous appended levels.
  const maths=await open(b,'grand-challenge',390,844,'',true,{scores:Array(7).fill(3)});
  await maths.locator('[data-level-number="8"]').click();
  await check(maths,'subtraction');
  assert.equal(await maths.locator('.game-cue .new-picture').evaluate(el=>getComputedStyle(el).direction),'ltr');
  await take(maths,'subtraction');
  await maths.close();
  const compare=await open(b,'counting',390,844,'',true,{scores:Array(10).fill(3)});
  await compare.locator('[data-age-path="6-7"]').click();
  await compare.locator('[data-level-number="11"]').click();
  await check(compare,'comparison');
  for(let i=0;i<8;i++){
    const text=await compare.locator('.extra-cue').innerText();
    const [a,b]=text.split('?').map(Number);
    assert(Number.isFinite(a)&&Number.isFinite(b));
    const sign=a<b?'<':a>b?'>':'=';
    const option=compare.locator('.game-options .game-option').filter({hasText:new RegExp('^'+sign+'$')});
    assert.equal(await option.evaluate(n=>getComputedStyle(n).direction),'ltr');
    await option.click();
    assert.equal(await option.getAttribute('data-state'),'correct');
    if(!i)await take(compare,'comparison');
    if(i<7)await compare.locator('[data-next]').click();
  }
  await compare.close();
  const appended=await open(b,'counting',390,844,'',true,{scores:Array(31).fill(3)});
  await appended.locator('[data-age-path="3-5"]').click();
  await appended.waitForSelector('.voyage-leg[data-view=sea]');
  await appended.locator('[data-level-number="32"]').click();
  await check(appended,'appended');
  assert.equal(sizes.at(-1).view,'sea');
  await appended.close();
  const workshop=await open(b,'word-factory',390,844,'',true,{scores:Array(15).fill(3)});
  await workshop.locator('[data-level-number="16"]').scrollIntoViewIfNeeded();
  await take(workshop,'orbit-map');
  await workshop.locator('[data-level-number="16"]').click();
  await check(workshop,'orbit');
  assert.equal(sizes.at(-1).view,'orbit');
  await take(workshop,'orbit');
  await workshop.close();
  const r=await open(b,id,390,844,'',true,{scores:[],checkpoints:{0:{round:11,mistakes:0}}});
  await r.locator('[data-path-play]').click();
  const answer=await r.locator('#drive-data').evaluate(n=>JSON.parse(n.textContent).levels[0].rounds[11].vowel);
  await r.locator('[data-vowel="'+answer+'"]').click();
  await r.waitForFunction(()=>{
    const gate=document.querySelector('.drive-gate[data-result=correct]').getBoundingClientRect();
    const car=document.querySelector('.drive-car').getBoundingClientRect();
    return car.left>=gate.left && car.right<=gate.right && car.top>=gate.top && car.bottom<=gate.bottom;
  });
  await r.locator('[data-drive-next]').click();
  await r.waitForSelector('[data-level-result]:not([hidden])');
  await check(r,'reward');
  await take(r,'reward');
  await r.locator('[data-level-menu]:visible').click();
  assert.equal(await r.locator('[data-level-number="1"]').getAttribute('data-reward-state'),'complete');
  await r.close();
  for(const game of ['fudool-shop','robo-lab','vowel-drive','letter-match','memory','trace','word-factory']){
    for(const [w,h,lang,native] of [[320,568,'/en',true],[844,390,'',true],[1280,800,'/en',false]]){
      const pg=await open(b,game,w,h,lang,native);
      await pg.locator('[data-path-play]').click();
      await check(pg,game+w);
      await take(pg,game+w);
      await pg.close();
    }
  }
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.FUDOOL_CHROMIUM});
  try{
    const games=fs.readdirSync('games',{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name);
    assert.equal(games.length,20);
    while(games.length)await Promise.all(games.splice(0,3).map(id=>round(browser,id)));
    await extras(browser);
    assert.deepEqual(errors,[]);
    console.log('PASS bilingual phone, landscape, reduced motion, progress, results and desktop views');
  }finally{
    fs.writeFileSync(output+'/results.json',JSON.stringify({sizes,errors},null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());

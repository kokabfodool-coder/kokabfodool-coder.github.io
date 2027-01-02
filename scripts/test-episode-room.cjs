const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const shell='https://appassets.androidplatform.net';
const types={'.css':'text/css','.js':'application/javascript','.json':'application/json','.html':'text/html;charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const data=filename=>JSON.parse(fs.readFileSync('assets/'+filename+'.json'));
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.FUDOOL_CHROMIUM});
 try{
  for(const lang of ['ar','en']){
   const p=await browser.newPage({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0 Mobile Safari/537.36 FudoolAndroidUnified',serviceWorkers:'block'});
   p.setDefaultTimeout(6500);
   const errors=[],external=[];
   p.on('pageerror',e=>errors.push(e.message));
   const feed=data('app-learning-v5'),lessons=data('episode-lessons-'+lang);
   const sample='0UAA6tuxiDM',row=lessons.items[sample],fresh='Test-vID_01';
   const original=feed.series.flatMap(g=>g[lang].episodes);
   assert.equal(original.length,Object.keys(lessons.items).length);
   for(const ep of original)assert(lessons.items[ep.video.slice(-11)]);
   for(const locale of ['ar','en'])feed.series[0][locale].episodes.unshift({video:'https://www.youtube.com/shorts/'+fresh,title:'New '+locale});
   feed.latest.unshift(fresh);
   const extra={...row,title:'Test <b> '+lang,quiz:['New prompt?','Yes','No']};
   const downloaded={...lessons,items:{...lessons.items,[fresh]:extra}};
   let mode='offline';
   await p.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!==shell){external.push(u.hostname);return r.abort()}
    if(u.pathname.startsWith('/channel-live/')){
     if(mode!=='offline'&&u.pathname.endsWith('/catalog'))return r.fulfill({json:feed});
     if(mode!=='offline'&&u.pathname.endsWith('/lessons-'+lang))return r.fulfill({json:downloaded});
     return r.fulfill({status:503});
    }
    const file='.'+u.pathname+(u.pathname.endsWith('/')?'index.html':'');
    if(!fs.existsSync(file))return r.fulfill({status:404});
    return r.fulfill({body:fs.readFileSync(file),contentType:types[path.extname(file)]||'application/octet-stream'});
   });
   const start=shell+(lang==='ar'?'':'/en')+'/play-app/';
   const q=s=>p.locator('.lesson-room '+s);
   const hasText=async(s,t)=>assert.equal(await q(s).textContent(),t);
   const noOverflow=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.goto(start+'#v5-watch');
   await p.locator('#v5-latest [data-v5-episode]').first().click();
   await q('.lr-quiz h2').waitFor();
   await q('.lr-head button').first().click();
   await p.waitForURL('**/#v5-watch');
   await p.locator('[data-v5-episode="arabic-letters/dad-light"]').first().click();
   assert.match(await q('.lr-pdf').getAttribute('href'),/arabic-letters\/daad\.pdf$/);
   await p.goBack();
   await p.locator('#v5-series a[href="#v5-series-what-if"]').first().click();
   await p.locator('[data-video-key="'+sample+'"]').first().click();
   await q('.lr-quiz h2').waitFor();
   await hasText('.lr-quiz h2',row.quiz[0]);
   assert.equal(await q('.lr-cover').getAttribute('href'),'/play-app/watch/?v='+sample);
   await noOverflow();
   const shot=async name=>{
    if(!process.env.ROOM_SHOTS)return;
    await p.evaluate(()=>document.fonts.ready);
    await p.screenshot({path:process.env.ROOM_SHOTS+'/'+lang+'-'+name+'.png'});
   };
   await shot('play');
   const answer=async i=>q('.lr-option').filter({hasText:row.quiz[i]}).first().click();
   await answer(2);assert.equal(await q('.lr-retry').count(),1);
   await answer(1);assert.equal(await q('.lr-right').count(),1);
   await q('summary').click();await hasText('details p',row.hint);
   await p.evaluate(()=>window.dispatchEvent(new Event('episode-start')));
   assert(await q('.lr-cover').isHidden());
   await p.evaluate(()=>window.dispatchEvent(new Event('episode-stop')));
   await q('#learn-tab-activity').click();await hasText('#learn-pane-activity h2',row.activity);
   assert.equal(await q('.lr-next+a').getAttribute('href'),(lang==='ar'?'':'/en')+'/games/'+row.game+'/?from=lesson');
   await q('#learn-pane-activity button').click();
   assert.equal(await q('.lr-pdf').getAttribute('href'),row.pdf);
   const worksheet=new URL(await q('.lr-own').getAttribute('href'),shell);
   assert.equal(worksheet.pathname,'/play-app/lesson-pdf/');
   assert.equal(worksheet.searchParams.get('id'),sample);
   assert.equal(worksheet.searchParams.get('activity'),row.activity);
   assert.equal(worksheet.searchParams.get('prompt'),row.quiz[0]);
   assert.deepEqual(['first','second'].map(k=>worksheet.searchParams.get(k)).sort(),row.quiz.slice(1).sort());
   await q('.lr-pen').nth(1).click();
   const paper=q('.lr-paper');
   await paper.scrollIntoViewIfNeeded();
   const pixels=()=>paper.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n));
   const b=await paper.boundingBox();
   await p.mouse.move(b.x+30,b.y+38);await p.mouse.down();
   await p.mouse.move(b.x+100,b.y+80,{steps:12});await p.mouse.up();
   assert(await pixels());await shot('sheet');
   await q('#learn-tab-question').click();assert.equal(await q('.lr-right').count(),1);
   await q('#learn-tab-sheet').click();assert(await pixels());await q('.lr-undo').click();assert(!(await pixels()));
   await p.setViewportSize({width:320,height:650});await noOverflow();
   await p.evaluate(()=>window.scrollTo(0,0));await shot('small');
   await p.goto(start+'#v5-watch');
   mode='new';
   await p.evaluate(()=>window.dispatchEvent(new Event('online')));
   const newest=p.locator('#v5-latest [data-video-key="'+fresh+'"]');
   await newest.click();await q('.lr-quiz h2').filter({hasText:'New prompt?'}).waitFor();
   await hasText('.lr-title','Test ‹b› '+lang);assert.equal(await q('.lr-title b').count(),0);
   mode='offline';
   await p.reload();await hasText('.lr-quiz h2',extra.quiz[0]);
   await p.evaluate(()=>window.dispatchEvent(new Event('online')));
   await noOverflow();
   mode='broken';extra.pdf='https://bad.invalid/untrusted.pdf';extra.quiz[0]='bad';
   await p.reload();
   await hasText('.lr-quiz h2','New prompt?');assert.equal(await q('.lr-pdf').getAttribute('href'),row.pdf);
   assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
   await p.unrouteAll({behavior:'wait'});await p.close();
   console.log(lang,original.length,'lessons, quiz, hint, drawing, PDF, game, live refresh, offline fallback and bad response checks passed');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

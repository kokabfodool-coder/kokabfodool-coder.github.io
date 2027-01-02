const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const cp=require('node:child_process');
const server=cp.spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
const origin='http://127.0.0.1:8765';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 let browser;
 try {
  for(let i=0;i<20;i++){try{await fetch(origin);break}catch{await sleep(250)}}
  browser=await chromium.launch({headless:true, executablePath:process.env.FUDOOL_CHROMIUM});
  fs.mkdirSync('build/v5-screenshots',{recursive:true});
  for(const lang of ['ar','en']) for(const width of [320,390,768,1280]){
   const page=await browser.newPage({viewport:{width,height:844}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const siteHome=origin+(lang==='ar'?'/':'/en/');
   await page.goto(siteHome,{waitUntil:'load'});
   const entry=page.locator('.home-page > #book-library:first-child .book-promo-link');
   assert.equal(await page.locator('#book-library').count(),1);
   assert.equal(await entry.getAttribute('href'),new URL(siteHome).pathname+'play-app/#v5-family');
   assert(await entry.evaluate(async a=>{
     await a.querySelector('img').decode();
     const r=a.getBoundingClientRect();
     return r.top>=0 && r.bottom<innerHeight && r.left>=0 && r.right<=innerWidth &&
       r.bottom<=document.querySelector('.home-hero').getBoundingClientRect().top+1 &&
       a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
   }),'Family entry above hero, fully visible and clickable');
   const entryText=await entry.innerText();
   const checkPlus=async()=>{
     const summary=page.locator('#book-library .book-promo-copy > span');
     const plus=lang==='ar'?'خدمات كوكب فضول بلس':'Kokab Fodool Plus services';
     assert((await summary.innerText()).includes(plus));
     // Arabic glyphs may overhang the CSS line box. Check the rendered lines
     // against the actual card and any ancestor that clips its contents.
     const bounds=await summary.evaluate(async s=>{
       await document.fonts.ready;
       const link=s.closest('a'), card=link.getBoundingClientRect();
       const range=document.createRange();
       range.selectNodeContents(s);
       const lines=[...range.getClientRects()].filter(r=>r.width>0);
       const inside=box=>lines.every(r=>r.top>=box.top-1 && r.bottom<=box.bottom+1 &&
         r.left>=box.left-1 && r.right<=box.right+1);
       let fits=lines.length>0 && inside(card) && card.top>=0 && card.bottom<=innerHeight;
       for(let el=s;el!==link;el=el.parentElement){
         if(getComputedStyle(el).overflow!=='visible') fits= fits && inside(el.getBoundingClientRect());
       }
       return {fits,lines:lines.length,top:card.top,bottom:card.bottom,
         content:[s.scrollWidth,s.scrollHeight],box:[s.clientWidth,s.clientHeight]};
     });
     assert(bounds.fits,'Family card '+lang+' '+width+' '+JSON.stringify(bounds));
   };
   await checkPlus();
   await entry.click();
   await page.locator('[data-v5-view="family"]').waitFor({state:'visible'});
   assert.equal(await page.locator('.family-title + .family-grid a').count(),3);
   await page.locator('[data-v5-view="family"] > .family-back').click();
   await page.locator('[data-v5-view="home"]').waitFor({state:'visible'});
   assert.equal((await page.locator('#book-library .book-promo-link').innerText()).trim(),entryText.trim());
   await checkPlus();
   console.log('PASS website family entry and app card show Plus without clipping',lang,width);
   await page.goto(origin+(lang==='ar'?'/play-app/':'/en/play-app/'),{waitUntil:'networkidle'});
   const visible=async v=>{await page.locator('[data-v5-view="'+v+'"]').waitFor({state:'visible',timeout:8000});};
   const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow '+lang+' '+width);
  await visible('home');await fit();
  await page.locator('#book-library a[href="#v5-family"]').click();
  await visible('family');await fit();
  const tools=page.locator('.family-title + .family-grid a');
  assert.deepEqual(await tools.evaluateAll(items=>items.map(a=>a.hash)),['#v5-books','#v5-worksheets','#v5-pro']);
  await tools.first().click();await visible('books');
  await page.locator('.family-volume').first().click();
  const sample=page.locator('a.family-sample[href$="/sample.pdf"]');
  await sample.waitFor();
  const samplePath=await sample.getAttribute('href');
  assert.match(samplePath,/^\/books\/[^/]+\/sample[.]pdf$/);
  const volume=JSON.parse(fs.readFileSync('books/catalog.json','utf8')).books.find(b=>b.ar+'sample.pdf'===samplePath);
  assert(volume,'Sample must belong to a catalog book');
  if(volume.amazonUrl){
    const purchase=page.locator('a.family-sample[href^="https://www.amazon.com/dp/"]');
    await purchase.waitFor();
    assert.equal(await purchase.getAttribute('href'),volume.attribution?.site||volume.amazonUrl);
  }
  await fit();await page.locator('[data-v5-view="books"] > .family-back').click();
  await tools.nth(1).click();await visible('worksheets');
  await page.locator('.v5-worksheet-card').first().waitFor();
  assert.equal(await page.locator('.v5-worksheet-card').count(),75);
  for(const age of ['3','5','7','9']){
    await page.locator('[data-worksheet-age]').selectOption(age);
    assert.equal(await page.locator('.v5-worksheet-card[href*="activity-"]').count(),8);
  }
  await page.locator('[data-sheet-search]').fill(lang==='ar'?'الروبوت':'Robot');
  assert.equal(await page.locator('.v5-worksheet-card').count(),1);
  await page.locator('[data-sheet-search]').fill('');
  await page.locator('[data-worksheet-age]').selectOption('');
  await page.locator('[data-worksheet-back]').click();await visible('family');
  await tools.nth(2).click();await visible('pro');await fit();
  assert.match(await page.locator('.plus-reels button').getAttribute('data-v5-external'),/^https:\/\/wa[.]me\/971505918238/);
  await page.locator('.v5-nav a[href="#top"]').click();await visible('home');
  assert.equal(await page.locator('.v5-cast-grid .v5-mascot-art').count(),4);
  assert.deepEqual(await page.locator('.v5-cast-grid img').evaluateAll(images=>images.map(image=>image.getAttribute('src').split('/').pop())),['mascot-lumaa.webp','mascot-fudool.webp','mascot-mishal.webp','robot.webp']);
  assert.equal(await page.locator('.v5-cast-grid > a').evaluateAll(cards=>new Set(cards.map(card=>Math.round(card.getBoundingClientRect().top))).size),width<=700?2:1);
  assert.equal(await page.locator('.v5-home-shortcuts .v5-shortcut').count(),1);
  assert.equal(await page.locator('.v5-home-shortcuts a[href*="shorts"]').count(),0);
  assert.equal(await page.locator('.v5-featured-scene .world-cover-scene').count(),3);
   assert.equal(await page.locator('.v5-nav use[href*="fudool-premium-art.svg"]').count(),5);
   assert((await page.locator('.v5-nav a[aria-current="page"]').count())===1);
   assert.equal(await page.locator('.v5-nav a').count(),6);
   assert.equal(await page.locator('.v5-nav a[href="#v5-pages"]').innerText(),lang==='ar'?'الحكايات':'Stories');
   const storyTab=page.locator('.v5-nav a[href="#v5-pages"]');
   const seriesTab=page.locator('.v5-nav a[href="#v5-watch"]');
   assert.equal(await seriesTab.innerText(),lang==='ar'?'الحلقات':'Episodes');
   assert.equal(await seriesTab.locator('use').getAttribute('href'),'/assets/fudool-premium-art.svg#series');
   await storyTab.click();await visible('stories');await fit();
   await page.locator('[data-v5-view="stories"] .pages-card').first().waitFor();
   assert.equal(await storyTab.getAttribute('aria-current'),'page');
   await page.locator('.v5-nav a[href="#top"]').click();await visible('home');
   assert.equal(await page.locator('.v5-daily use[href*="fudool-premium-art.svg#crown"]').count(),1);
   await page.screenshot({path:'build/v5-screenshots/'+lang+'-'+width+'-home.png',fullPage:true});
   await page.locator('.v5-nav a[href="#v5-watch"]').click();await visible('learn');await fit();
   assert.equal(await page.locator('#v5-series .v5-series').count(),10);
   await page.screenshot({path:'build/v5-screenshots/'+lang+'-'+width+'-learn.png',fullPage:true});
   const whatIfCover=page.locator('.v5-cover > img[src="/assets/what-if-cover.webp"]');
   await whatIfCover.scrollIntoViewIfNeeded();
   const verifyTile=async img=>assert(await img.evaluate(async el=>{
     await el.decode();
     const box=el.getBoundingClientRect();
     const tile=getComputedStyle(el.parentElement,'::before');
     return Math.abs(box.width-box.height)<1 && box.width>0 &&
       getComputedStyle(el).clipPath.startsWith('circle(') &&
       tile.backgroundColor==='rgb(255, 255, 255)' && Math.abs(parseFloat(tile.width)-box.width)<1;
   }), 'What If cover and white tile');
   await verifyTile(whatIfCover);
   if(width===390) await whatIfCover.locator('..').screenshot({path:'build/v5-screenshots/'+lang+'-what-if-card.png'});
   await page.locator('a[href="#v5-series-what-if"]').last().click();
   const hero=page.locator('.v5-series-detail-hero > img[src="/assets/what-if-cover.webp"]');
   await hero.waitFor();
   await verifyTile(hero);
   await fit();
   await seriesTab.click();await visible('learn');
   await page.locator('a[href="#v5-series-arabic-letters"]').last().click();
   await page.waitForSelector('#v5-series-detail .v5-detail-grid .v5-episode');
   assert.equal(await page.locator('#v5-series-detail .v5-detail-grid .v5-episode').count(),JSON.parse(fs.readFileSync('assets/app-learning-v5.json','utf8')).series.find(s=>s.id==='arabic-letters')[lang].episodes.length);
   await page.locator('.v5-nav a[href="#v5-games"]').click();await visible('games');await fit();
   assert.equal(await page.locator('[data-app-games] .app-game-card').count(),20);
   assert.equal(await page.locator('[data-app-games] .world-cover-scene').count(),20);
   await page.screenshot({path:'build/v5-screenshots/'+lang+'-'+width+'-games.png',fullPage:true});
   await page.locator('.v5-nav a[href="#v5-achievements"]').click();await visible('achievements');await fit();
   await page.waitForSelector('.v5-badge');assert.equal(await page.locator('.v5-badge').count(),4);
   await page.locator('.v5-nav a[href="#v5-more"]').click();await visible('more');await fit();
   assert.equal(await page.locator('.v5-social-card').count(),0);
   assert.equal(await page.locator('.v5-social-mini .v5-social').count(),5);
   assert.equal(await page.locator('.family-social button').evaluateAll(btn=>new Set(btn.map(b=>b.offsetWidth+'x'+b.offsetHeight)).size),1);
   await page.screenshot({path:'build/v5-screenshots/'+lang+'-'+width+'-more.png',fullPage:true});
   assert.deepEqual(errors,[],lang+' '+width+' JS errors');
   await page.close();
   console.log('PASS',lang,width,'six views / 20 games / catalogue / direct links / no overflow');
  }
  // Check shared art and actual level entry for all twenty games in both languages.
  const ids=["vowel-drive","letter-match","letter-hunt","counting","english-abc","memory","trace","robo-lab","puzzle","sound-quiz","fudool-shop","word-factory","lumaa-clock","code-robo","world-mishaal","planet-engineer","healthy-hero","space-journey","spot-differences","grand-challenge"];
  for(const lang of ['ar','en']){
   const page=await browser.newPage({viewport:{width:390,height:844}});
   const prefix=lang==='ar'?'':'/en';
   await page.goto(origin+prefix+'/games/',{waitUntil:'networkidle'});
   assert.equal(await page.locator('.premium-library-card .world-cover-scene').count(),20);
   for(const id of ids){
    await page.goto(origin+prefix+'/games/'+id+'/',{waitUntil:'domcontentloaded'});
    const map=page.locator('[data-level-map]');
    await map.waitFor({state:'visible',timeout:10000});
    const cover=page.locator('.premium-game-heading .world-cover-scene');
    await cover.waitFor({state:'visible'});
    assert(await cover.evaluate(async image=>{ await image.decode(); return image.naturalWidth===720; }),id+' cover');
    assert.equal(await page.locator('.premium-game-heading .world-cover-scene').count(),1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'game map overflow '+lang+' '+id);
    await map.locator('button.game-level:not(:disabled)').first().click();
    await page.waitForFunction(()=>[...document.querySelectorAll('.game-board')].some(b=>!b.hidden&&!b.matches('.game-levels,.game-result')));
    if(id==='vowel-drive'){
     const audioUrl='/assets/vowel-drive-audio-v3/1.mp3?v=2';
     const requestPromise=page.waitForRequest(request=>request.url().includes(audioUrl),{timeout:10000});
     const responsePromise=page.waitForResponse(response=>response.url().includes(audioUrl),{timeout:10000});
     assert.equal(await page.locator('[data-drive-listen]').isEnabled(),true);
     await page.locator('[data-drive-listen]').click();
     const [request,response]=await Promise.all([requestPromise,responsePromise]);
     assert.equal(new URL(request.url()).searchParams.get('v'),'2');
     assert.equal(response.status(),200);
     await page.waitForFunction(()=>document.querySelector('[data-drive-listen-label]')?.textContent.trim()===(document.documentElement.lang==='ar'?'أعد الاستماع':'Listen again'),{timeout:10000});
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'game play overflow '+lang+' '+id);
    if(['vowel-drive','counting','robo-lab','space-journey','grand-challenge'].includes(id))await page.screenshot({path:'build/v5-screenshots/'+lang+'-game-'+id+'.png',fullPage:true});
   }
   await page.close();console.log('PASS website/game artwork and levels',lang,ids.length);
  }
  // Verify all catalog covers load on the website and in the actual application grids.
  const catalog=JSON.parse(fs.readFileSync('assets/app-learning-v5.json','utf8'));
  for(const lang of ['ar','en']){
   const page=await browser.newPage({viewport:{width:390,height:844}});
   const prefix=lang==='ar'?'':'/en';
   await page.goto(origin+prefix+'/app/',{waitUntil:'networkidle'});
   assert.equal(await page.locator('.apk-card').count(),1);
   assert.equal(await page.locator('[data-release-mode="unified"]').count(),1);
   assert.equal(await page.locator('[data-release-mode="offline"], [data-release-mode="online"]').count(),0);
   // Marketing links: no navigation to external stores; check computed destinations only.
   const appPath=origin+prefix+'/app/';
   const mediaSources=[['ig','instagram'],['fb','facebook'],['yt','youtube'],['tt','tiktok'],['instagram','instagram'],['facebook','facebook'],['youtube','youtube'],['tiktok','tiktok'],['unexpected','website']];
   const getPlayTag=async(selector)=>{
    const href=await page.locator(selector).getAttribute('href');const url=new URL(href);
    assert.equal(url.origin,'https://play.google.com');assert.equal(url.searchParams.get('id'),'kokab.fodool');
    return url.searchParams.get('referrer');
   };
   assert.equal(await getPlayTag('[data-social-play]'),'utm_source=website&utm_campaign=app_'+lang);
   for(const [incoming,source] of mediaSources){
    await page.goto(appPath+'?utm_source='+incoming+'&utm_campaign=profile&unknown=ignored',{waitUntil:'load'});
    const tag='utm_source='+source+'&utm_campaign='+(source==='website'?'app_'+lang:'profile');
    assert.equal(await getPlayTag('[data-social-play]'),tag);
    assert.equal(await getPlayTag('[data-release-mode="unified"]'),tag);
    assert.equal(await getPlayTag('a.download-app-bubble'),tag);
   }
   await page.goto(appPath+'?utm_source=instagram&utm_campaign=arbitrary',{waitUntil:'load'});
   assert.equal(await getPlayTag('[data-social-play]'),'utm_source=instagram&utm_campaign=app');
   for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:844});
    assert(await page.locator('[data-social-play]').evaluate(a=>{const r=a.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&r.height>=44&&a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))}),'App CTA must be visible and usable on '+lang+' '+width);
   }
   await page.setViewportSize({width:390,height:844});
   await page.goto(origin+prefix+'/?utm_source=ig&utm_campaign=profile',{waitUntil:'load'});
   const sourceLink=page.locator('.home-actions a[href*="/app/?utm_source=instagram"]');
   assert.equal(await sourceLink.count(),1);
   assert.equal(await getPlayTag('a.download-app-bubble'),'utm_source=instagram&utm_campaign=profile');
   assert.equal(await page.locator('footer a[href="https://www.facebook.com/kokabfodool"]').count(),1);
   const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent());
   assert.equal(schema["@graph"].find(n=>n["@type"]==="Organization").sameAs.length,4);
   await page.goto(origin+prefix+'/',{waitUntil:'load'});
   assert.equal(await getPlayTag('a.download-app-bubble'),'utm_source=website&utm_campaign=shortcut');
   const android=await browser.newPage({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36'});
   await android.goto(origin+prefix+'/?utm_source=ig&utm_campaign=profile',{waitUntil:'load'});
   const androidCta=android.locator('.family-install a');
   await androidCta.waitFor();
   assert.equal(new URL(await androidCta.getAttribute('href')).searchParams.get('referrer'),'utm_source=instagram&utm_campaign=profile');
   await android.close();
   const noJs=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:844}});
   await noJs.goto(appPath,{waitUntil:'load'});
   assert.equal(await noJs.locator('[data-social-play]').getAttribute('href'),'https://play.google.com/store/apps/details?id=kokab.fodool');
   await noJs.close();

   await page.goto(origin+prefix+'/episodes/',{waitUntil:'networkidle'});
   const coverCheck=async selector=>page.locator(selector).evaluateAll(imgs=>Promise.all(imgs.map(async image=>{
    image.loading='eager';
    try{await image.decode()}catch{}
    return {
     src:image.getAttribute('src'),
     route:image.closest('.episode-card')?.querySelector('a')?.getAttribute('href'),
     ok:image.naturalWidth>0&&image.naturalHeight>0,
     fit:getComputedStyle(image).objectFit,
    };
   })));
   const seriesCards=page.locator('.episode-series-card');
   assert.equal(await seriesCards.count(),catalog.series.length);
   assert.equal(await seriesCards.locator('img').count(),0);
   assert.equal(await seriesCards.locator('img, picture, svg').count(),0);
   assert.equal(await seriesCards.locator('.episode-series-description').count(),catalog.series.length);
   const seriesDescriptions=await seriesCards.locator('.episode-series-description').allTextContents();
   assert(seriesDescriptions.every(description=>description.trim().length>=30),JSON.stringify(seriesDescriptions));
   assert.equal(await seriesCards.locator('a[aria-describedby]').count(),catalog.series.length);
   const seriesRoutes=await page.locator('.episode-series-card > a').evaluateAll(links=>links.map(link=>new URL(link.href).pathname));
   assert.equal(seriesRoutes.length,catalog.series.length);
   assert(seriesRoutes.every(route=>route.startsWith(`${prefix}/series/`)),JSON.stringify(seriesRoutes));
   await page.goto(origin+prefix+'/series/english-fun/',{waitUntil:'networkidle'});
   assert(await page.locator('#english-number-episodes').count());
   await page.goto(origin+prefix+'/play-app/',{waitUntil:'networkidle'});
   for(const group of catalog.series){
    await page.evaluate(id=>location.hash='v5-series-'+id,group.id);
    const cards=page.locator('#v5-series-detail .v5-detail-grid .v5-episode');
    await cards.first().waitFor();
    await page.waitForFunction(n=>document.querySelectorAll('#v5-series-detail .v5-detail-grid .v5-episode').length===n,group[lang].episodes.length);
    const covers=await coverCheck('#v5-series-detail .v5-detail-grid .v5-episode-art img');
    assert.deepEqual(covers.map(cover=>cover.src),group[lang].episodes.map(episode=>episode.image));
    assert(covers.every(x=>x.ok&&x.fit==='contain'),JSON.stringify(covers.filter(x=>!x.ok||x.fit!=='contain')));
   }
   await page.evaluate(()=>location.hash='v5-series-english-numbers');
   await page.waitForFunction(()=>document.querySelector('#v5-series-detail h1')?.textContent.includes(document.documentElement.lang==='ar'?'الأرقام الإنجليزية':'English numbers'));
   await page.waitForSelector('#v5-series-detail .v5-detail-grid .v5-episode');
   assert.equal(await page.locator('#v5-series-detail .v5-detail-grid .v5-episode').count(),catalog.series.find(s=>s.id==='english-fun')[lang].episodes.filter(e=>e.category==='numbers').length);
   await page.screenshot({path:'build/v5-screenshots/'+lang+'-english-numbers.png',fullPage:true});
   await page.close();
   console.log('PASS website and app catalogue covers, English numbers',lang);
  }
  for(const lang of ['ar','en']) for(const mode of ['Unified']){
   const page=await browser.newPage({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 FudoolAndroid'+mode});
   let opened=null;
   await page.route('**/play-app/external/?url=*',async route=>{opened=new URL(route.request().url()).searchParams.get('url');await route.fulfill({status:200,body:'native interception simulated'})});
   const prefix=lang==='ar'?'':'/en';
   const home=origin+prefix+'/play-app/';
   await page.goto(home,{waitUntil:'networkidle'});
   assert.equal(await page.locator('#v5-gate').count(),0);
   await page.locator('.v5-nav a[href="#v5-watch"]').click();
   await page.locator('a[href="#v5-series-english-numbers"]').last().click();
   await page.waitForSelector('#v5-series-detail .v5-detail-grid .v5-episode');
   await page.locator('#v5-series-detail .v5-detail-grid .v5-episode').first().click();
   await page.waitForSelector('.lesson-room .lr-quiz h2');
   assert.match(page.url(),/#v5-lesson-[A-Za-z0-9_-]{11}$/);
   await page.locator('[data-lesson-youtube]').click();
   await page.waitForURL('**/play-app/external/?url=*');
   assert.equal(opened,catalog.series.find(s=>s.id==='english-fun')[lang].episodes.find(e=>e.category==='numbers').video);
   await page.goto(home,{waitUntil:'networkidle'});
   await page.locator('.v5-nav a[href="#v5-more"]').click();
   for(const host of ['www.youtube.com','www.instagram.com','www.tiktok.com','www.facebook.com','kokabfodool.com']){
    await page.locator('.v5-social-card[data-v5-external*="'+host+'"], .v5-social[data-v5-external*="'+host+'"]').click();
    await page.waitForURL('**/play-app/external/?url=*');
    assert.equal(new URL(opened).hostname,host);
    await page.goto(home,{waitUntil:'networkidle'});
    await page.locator('.v5-nav a[href="#v5-more"]').click();
   }
   await page.close();console.log('PASS direct episode and social navigation',lang,mode);
  }
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});

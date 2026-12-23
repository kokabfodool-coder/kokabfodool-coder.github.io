const {chromium}=require(process.cwd()+'/node_modules/playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
const server=spawn('python3',['-m','http.server','8714','--bind','127.0.0.1'],{stdio:'ignore'});
const root='http://127.0.0.1:8714';
(async()=>{
 for(let attempt=0;attempt<20;attempt++){
  if(await fetch(root+'/stories/').then(response=>response.ok).catch(()=>false))break;
  await wait(100);
 }
 const browser=await chromium.launch({executablePath:process.env.FUDOOL_CHROMIUM});
 try {
 const route='/stories/robo-little-seed/';
 for(const width of [320,390,800,1280]){
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage();
  page.on('pageerror', error=>console.error(error));
  await page.goto(root+'/stories/');
  await page.getByRole('link',{name:'روبو والبذرة الصغيرة'}).waitFor();
  await page.getByRole('link',{name:'مشعال والبالون الأزرق'}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('[name="age"]').selectOption('3');
  await page.getByRole('link',{name:'مشعال والبالون الأزرق'}).waitFor();
  assert.equal(await page.getByRole('link',{name:'روبو والبذرة الصغيرة'}).count(),0);
  await page.locator('[name="age"]').selectOption('7');
  await page.getByRole('link',{name:'فضّول وسرّ الحديقة'}).waitFor();
  assert.equal(await page.locator('.pages-card').count(),3);
  await page.locator('[name="age"]').selectOption('5');
  await page.locator('.pages-card').filter({has:page.getByRole('link',{name:'روبو والبذرة الصغيرة',exact:true})}).getByRole('button',{name:'المفضلة'}).click();
  await page.locator('[name="status"]').selectOption('favorite');
  await page.getByRole('link',{name:'روبو والبذرة الصغيرة'}).click();
  await page.getByText('1/7',{exact:true}).waitFor();
  assert.equal(await page.locator('[dir=rtl]').count(),1);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const frame=page.locator('.pages-book > figure');
  await frame.dispatchEvent('pointerdown',{pointerType:'touch',clientX:30,clientY:60});
  await frame.dispatchEvent('pointerup',{pointerType:'touch',clientX:130,clientY:64});
  await page.getByText('2/7',{exact:true}).waitFor();
  await page.reload();
  await page.getByText('2/7',{exact:true}).waitFor();
  await page.getByRole('button',{name:'تكبير النص'}).click();
  assert.equal(await page.getByRole('button',{name:'تكبير النص'}).getAttribute('aria-pressed'),'true');
  for(let i=0;i<5;i++)await page.getByRole('button',{name:'التالي',exact:true}).click();
  await page.getByRole('button',{name:'إنهاء القصة'}).click();
  for(const value of ['0','1','2']) await page.locator(`input[name="${value}"][value="0"]`).check();
  await page.getByRole('button',{name:'تحقّق من إجاباتي'}).click();
  await page.getByText(/حصلت على نجمتين/).waitFor();
  await page.getByRole('button',{name:'تحقّق من إجاباتي'}).click();
  await page.getByText(/أجبت عن جميع الأسئلة/).waitFor();
  await page.getByRole('button',{name:'تنزيل القصة'}).click();
  await page.getByText('القصة جاهزة للقراءة دون إنترنت.').waitFor();
  await context.setOffline(true);
  await page.reload();
  await page.getByText('7/7',{exact:true}).waitFor();
  await page.locator('.pages-book > figure img').evaluate(image=>image.decode());
  await page.getByRole('link',{name:'كل القصص'}).click();
  await page.getByText(/نجوم القراءة: 3/).waitFor();
  await context.setOffline(false);
  await page.goto(root+route);
  await page.getByRole('button',{name:'حذف التنزيل'}).click();
  await page.getByText('حُذفت القصة المنزّلة.').waitFor();
  await page.goto(root);
  await page.locator('.fudool-pages-promo a').click();
  await page.getByRole('link',{name:'مشعال والبالون الأزرق'}).click();
  await page.getByText('1/6',{exact:true}).waitFor();
  const portrait = await page.locator('.pages-book > figure img').evaluate(async image=>{
    await image.decode();
    return image.naturalHeight / image.naturalWidth;
  });
  assert.equal(portrait,1.25);
  const balloonCaption = page.locator('.pages-book > figure figcaption');
  assert(await balloonCaption.isVisible());
  assert.equal(await balloonCaption.evaluate(caption=>getComputedStyle(caption).clipPath),'none');
  const fontSize = await balloonCaption.evaluate(caption=>parseFloat(getComputedStyle(caption).fontSize));
  await page.getByRole('button',{name:'تكبير النص'}).click();
  assert(await balloonCaption.evaluate(caption=>parseFloat(getComputedStyle(caption).fontSize)) > fontSize);
  for(let i=0;i<5;i++) await page.getByRole('button',{name:'التالي',exact:true}).click();
  await page.getByText('6/6',{exact:true}).waitFor();
  await page.getByRole('button',{name:'إنهاء القصة'}).click();
  for(const value of ['0','1','2']) await page.locator(`input[name="${value}"][value="${value}"]`).check();
  await page.getByRole('button',{name:'تحقّق من إجاباتي'}).click();
  await page.getByText(/حصلت على نجمتين/).waitFor();
  await page.getByRole('button',{name:'تنزيل القصة'}).click();
  await page.getByText('القصة جاهزة للقراءة دون إنترنت.').waitFor();
  await context.setOffline(true);
  await page.reload();
  await page.getByText('6/6',{exact:true}).waitFor();
  await page.locator('.pages-book > figure img').evaluate(image=>image.decode());
  await page.getByRole('link',{name:'كل القصص'}).click();
  await page.getByText(/نجوم القراءة: 6/).waitFor();
  await context.close();
  console.log('PASS reader, filters, progress, quiz, awards and offline width='+width);
 }
 for(const [id, title, age, total, answers] of [
  ['fudool-garden-mystery','فضّول وسرّ الحديقة','7',9,[0,1,2,0,1]],
  ['clean-energy-city','رحلة إلى مدينة الطاقة النظيفة','9',8,[0,1,2,0,1,2]],
  ["lumaa-colorful-breakfast","لمعة ووجبة الألوان","3",6,[0,1,1]],
  ["robo-block-tower","روبو وبرج المكعبات","5",7,[1,0,1]],
  ["fudool-sealed-letter","فضّول والرسالة المغلقة","7",9,[0,1,0,2,1]],
  ["mishaal-mysterious-news","مشعال والخبر الغامض","9",9,[0,1,2,1,0,2]],
 ]){
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const page=await context.newPage();
  await page.goto(root+'/stories/');
  await page.locator('[name="age"]').selectOption(age);
  await page.getByRole('link',{name:title}).click();
  assert.equal(new URL(page.url()).pathname,'/stories/'+id+'/');
  for(let i=1;i<=total;i++){
   await page.getByText(i+'/'+total,{exact:true}).waitFor();
   await page.locator('.pages-book > figure img').evaluate(image=>image.decode());
   assert(await page.locator('.pages-book > figure figcaption').innerText());
   if(i<total) await page.getByRole('button',{name:'التالي',exact:true}).click();
  }
  await page.getByRole('button',{name:'إنهاء القصة'}).click();
  for(const [index,answer] of answers.entries()) await page.locator(`input[name="${index}"][value="${answer}"]`).check();
  await page.getByRole('button',{name:'تحقّق من إجاباتي'}).click();
  await page.getByText(/حصلت على نجمتين/).waitFor();
  await page.getByRole('button',{name:'تنزيل القصة'}).click();
  await page.getByText('القصة جاهزة للقراءة دون إنترنت.').waitFor();
  await context.setOffline(true);
  await page.reload();
  await page.getByText(total+'/'+total,{exact:true}).waitFor();
  await page.locator('.pages-book > figure img').evaluate(image=>image.decode());
  await context.close();
  console.log('PASS all pages, comprehension quiz and offline reread: '+id);
 }
 const reader = await browser.newPage({viewport:{width:320,height:570}});
 for(const {id,pageCount} of require('../stories/catalog.json').stories){
  const story = require('../stories/'+id+'/story.json');
  assert.equal(story.pages.length,pageCount);
  await reader.goto(root+'/play-app/');
  await reader.locator('.v5-nav a[href="#v5-pages"]').click();
  await reader.getByRole('link',{name:story.titleAr,exact:true}).click();
  await reader.getByRole('button',{name:'تكبير الصورة'}).click();
  const enlarged = reader.getByRole('dialog');
  const caption = enlarged.locator('figcaption');
  const art = enlarged.locator('.pages-illustration');
  const next = enlarged.getByRole('button',{name:'التالي'});
  for(const [index,storyPage] of story.pages.entries()){
   await enlarged.getByText((index+1)+'/'+pageCount,{exact:true}).waitFor();
   await art.locator('img').evaluate(image=>image.decode());
   assert.equal(await enlarged.locator('.pages-running-title').innerText(),story.titleAr);
   const layout = story.embeddedText ? 'story-print' : storyPage.embeddedText ? 'page-print' : 'square';
   assert.equal(await enlarged.locator('figure').getAttribute('data-artwork'),layout);
   assert(storyPage.text.trim());
   assert.equal(await caption.innerText(),storyPage.text);
   const artBounds = await art.boundingBox();
   const textBounds = await caption.boundingBox();
   assert(Math.abs(artBounds.width - artBounds.height) <= 1);
   assert.equal(await art.evaluate(node=>getComputedStyle(node).overflow),'hidden');
   assert(textBounds.height > 1 && textBounds.y >= artBounds.y + artBounds.height - 1, id+' page '+(index+1));
   assert(await caption.evaluate(text=>getComputedStyle(text).clipPath === 'none'));
   if(index+1 < pageCount) await next.click();
  }
  assert(await next.isDisabled());
  await enlarged.getByRole('button',{name:'السابق'}).click();
  assert.equal(await caption.innerText(),story.pages[pageCount-2].text);
  await enlarged.getByRole('button',{name:'إغلاق'}).click();
  console.log('PASS book template, enlarged illustrations and captions: '+id+' ('+pageCount+' pages)');
 }
 await reader.close();
 const zoomPage=await browser.newPage({viewport:{width:360,height:740},hasTouch:true});
 await zoomPage.addInitScript(()=>{
  window.turns=[];
  HTMLMediaElement.prototype.play=function(){
   window.turns.push({file:new URL(this.src).pathname,volume:this.volume});
   return Promise.resolve();
  };
  localStorage.setItem('fudool-audio-levels-v1',JSON.stringify({effects:35}));
 });
 await zoomPage.goto(root+'/play-app/');
 await zoomPage.locator('.v5-nav a[href="#v5-pages"]').click();
 await zoomPage.getByRole('link',{name:'فضّول وسرّ الحديقة'}).click();
 await zoomPage.getByRole('button',{name:'تكبير الصورة'}).click();
 const dialog=zoomPage.getByRole('dialog');
 await dialog.getByText('1/9',{exact:true}).waitFor();
 assert(await dialog.getByRole('button',{name:'السابق'}).isDisabled());
 await dialog.getByRole('button',{name:'التالي'}).click();
 await dialog.getByText('2/9',{exact:true}).waitFor();
 assert.deepEqual(await zoomPage.evaluate(()=>window.turns),[{file:'/assets/story-page-turn.wav',volume:.35}]);
 const zoomArt=dialog.locator('img');
 await zoomArt.dispatchEvent('pointerdown',{pointerType:'touch',clientX:25,clientY:60});
 await zoomArt.dispatchEvent('pointerup',{pointerType:'touch',clientX:125,clientY:62});
 await dialog.getByText('3/9',{exact:true}).waitFor();
 await zoomPage.evaluate(()=>localStorage.setItem('fudool-game-sound','off'));
 await dialog.press('ArrowRight');
 await dialog.getByText('2/9',{exact:true}).waitFor();
 assert.equal(await zoomPage.evaluate(()=>window.turns.length),2);
 await dialog.getByRole('button',{name:'إغلاق'}).click();
 await zoomPage.locator('.pages-book > .pages-actions .pages-counter').getByText('2/9',{exact:true}).waitFor();
 await zoomPage.getByRole('link',{name:'كل القصص'}).click();
 await zoomPage.locator('.v5-nav a[href="#v5-pages"][aria-current="page"]').waitFor();
 await zoomPage.locator('.v5-nav a[href="#v5-watch"]').click();
 await zoomPage.locator('[data-v5-view="learn"]').waitFor();
 await zoomPage.close();
 console.log('PASS bottom Stories navigation, enlarged pagination, RTL swipe and muted effects');
 const native=await browser.newPage({userAgent:'Mozilla/5.0 FudoolAndroidUnified'});
 await native.goto(root+'/play-app/');
 await native.locator('.fudool-pages-promo a').click();
 await native.getByRole('link',{name:'مشعال والبالون الأزرق'}).waitFor();
 await native.goto(root+'/play-app/#v5-more');
 await native.locator('[data-v5-external*="tiktok"]').click();
 await native.waitForURL(/external.*tiktok/);
 await native.goto(root+'/app/family/');
 for(const lang of ['', '/en']){
  await native.goto(root+lang+'/app/family/');
  const bookLink=native.locator('#family-books a[data-parent-social]');
  assert.equal(await bookLink.getAttribute('href'),lang+'/play-app/#v5-books');
  await bookLink.click();
  await native.locator('.family-volume').first().waitFor();
  assert.equal(new URL(native.url()).hash,'#v5-books');
  await native.locator('.family-volume').first().click();
  await native.locator('.family-sample').first().waitFor();
  assert.equal(new URL(native.url()).pathname,lang+'/play-app/');
 }
 console.log('PASS TikTok handoff and embedded Arabic and English book navigation');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.kill());

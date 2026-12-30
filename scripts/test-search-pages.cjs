// Run with the other pre-deploy Chromium checks. No third-party requests are sent.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const root='http://127.0.0.1:8727';
const youtube='https://www.youtube-nocookie.com/embed/';
const server=spawn('python3',['-m','http.server','8727','--bind','127.0.0.1'],{stdio:'ignore'});
(async()=>{
  let browser;
  try{
    for(let i=0;i<35;i++){
      try{if((await fetch(root)).ok)break}catch{}
      await new Promise(r=>setTimeout(r,180));
    }
    if(!JSON.parse(fs.readFileSync('scripts/youtube-public.json','utf8')).childDirectedDesignationVerified){
      console.log('Embeds inactive by site policy');return;
    }
    browser=await chromium.launch({headless:true,executablePath:process.env.FUDOOL_CHROMIUM});
    const group=JSON.parse(fs.readFileSync('assets/app-learning-v5.json','utf8')).series.find(x=>x.id==='guess');
    for(const [path,width,cover] of [
      ['/series/arabic-letters/dad-light/',360,true],
      [group.en.episodes[0].route,1280,false],
      ['/en/series/arabic-letters/sheen-sun/',390,true]
    ]){
      const page=await browser.newPage({viewport:{width,height:835},serviceWorkers:'block'});
      const external=[],errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',async route=>{
        const url=route.request().url();
        if(url.startsWith(root+'/'))return route.continue();
        external.push(url);
        return route.fulfill({contentType:'text/html',body:'<!doctype html><p>Player stub</p>'});
      });
      await page.goto(root+path,{waitUntil:'load'});
      const frame=page.locator('iframe[data-watch-player]');
      const src=await frame.getAttribute('src');
      assert(src.startsWith(youtube));
      assert(!src.includes('autoplay'));
      const preview=page.frameLocator('iframe[data-watch-player]').locator('[data-open-player]');
      await preview.waitFor({timeout:6000});
      await preview.locator('img').evaluate(img=>img.decode());
      assert.deepEqual(external,[],'No external connection before the viewer chooses to watch');
      assert(await frame.isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile layout overflow');
      const request=page.waitForRequest(req=>req.url()===src,{timeout:9000});
      if(cover)await preview.click();else await page.locator('button[data-load-video]').click();
      await request;
      assert.deepEqual(errors,[]);
      assert.deepEqual(external,[src]);
      assert.equal(await frame.getAttribute('srcdoc'),null);
      await page.close();
    }
    console.log('PASS local poster, explicit playback, no pre-click requests, bilingual mobile and desktop video pages');
  }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});

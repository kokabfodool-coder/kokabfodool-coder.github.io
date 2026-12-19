const {chromium}=require(process.cwd()+'/node_modules/playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
const server=spawn('python3',['-m','http.server','8715','--bind','127.0.0.1'],{stdio:'ignore'});
const root='http://127.0.0.1:8715';
(async()=>{
  let ready=false;
  for(let attempt=0;attempt<30;attempt++){
    if(await fetch(root+'/books/').then(response=>response.ok).catch(()=>false)){ready=true;break;}
    await wait(100);
  }
  assert(ready,'Static test server did not start');
  const browser=await chromium.launch({executablePath:process.env.FUDOOL_CHROMIUM});
  try{
    for(const width of [320,390,800,1280]){
      const context=await browser.newContext({viewport:{width,height:900}});
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(String(error)));
      await page.goto(root+'/books/');
      const card=page.locator('.book-card[data-book-id="72-space-maze-missions"]');
      await card.waitFor();
      assert(await card.isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Arabic library overflows at '+width);
      assert.equal(await card.locator('[data-book-buy]').getAttribute('hidden')!==null,true,'Unverified Amazon action should remain hidden');

      await page.locator('[data-book-search]').fill('72 Space Maze Missions');
      assert(await card.isVisible(),'Search should find the book');
      await page.locator('[data-book-search]').fill('not-a-real-book');
      assert.equal(await card.isVisible(),false);
      assert(await page.locator('[data-book-empty]').isVisible());
      await page.locator('[data-book-search]').fill('');

      await page.locator('[data-filter-age]').selectOption('9-12');
      assert.equal(await card.isVisible(),false,'Age filter should hide non-overlapping age ranges');
      await page.locator('[data-filter-age]').selectOption('6-8');
      assert(await card.isVisible(),'Age filter should include overlapping age ranges');
      await page.locator('[data-filter-category]').selectOption('mazes');
      assert(await card.isVisible());
      await page.locator('[data-filter-language]').selectOption('en');
      assert(await card.isVisible());
      await page.locator('[data-filter-category]').selectOption('activity');
      assert(await card.isVisible());

      await page.goto(root+'/en/books/72-space-maze-missions/');
      await page.getByRole('heading',{level:1,name:'72 Space Maze Missions'}).waitFor();
      assert.equal(await page.locator('[data-book-buy]').getAttribute('hidden')!==null,true);
      const sample=page.locator('a[download][href$="sample.pdf"]');
      assert(await sample.count()>=2);
      const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
      assert(schema['@graph'].some(node=>node['@type']==='Book' && node.numberOfPages===100));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'English details overflow at '+width);

      await page.goto(root+'/books/');
      await context.setOffline(true);
      await page.locator('[data-filter-age]').selectOption('6-8');
      assert(await card.isVisible(),'Static cards and filters must remain usable offline');
      assert.deepEqual(errors,[]);
      await context.close();
      console.log('PASS books search, age/topic/language filters, SEO, safe purchase fallback and responsive/offline width='+width);
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.kill());

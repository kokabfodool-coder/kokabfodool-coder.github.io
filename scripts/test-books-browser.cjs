const {chromium}=require(process.cwd()+'/node_modules/playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
const server=spawn('python3',['-m','http.server','8715','--bind','127.0.0.1'],{stdio:'ignore'});
const catalog=require('../books/catalog.json').books;
async function checkBuy(scope,id){
  const book=catalog.find(b=>b.id===id);assert(book);
  const link=scope.locator('[data-book-buy]');
  if(!book.amazonUrl){assert(await link.isHidden(),'Draft should have no buy action: '+id);return;}
  await link.waitFor({state:'visible',timeout:6000});
  const target=new URL(await link.getAttribute('href'));
  assert.equal(target.origin+target.pathname,book.amazonUrl);
  if(['B0HXMSXK87','B0HXMT9JJG'].includes(book.asin)){
    assert.match(target.searchParams.get('maas')||'',/^maas_adg_[A-F0-9]{32}_afap_abs$/);
    assert.equal(target.searchParams.get('tag'),'maas');
  }
}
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
      await checkBuy(card,'72-space-maze-missions');

      const ocean=page.locator('.book-card[data-book-id="72-ocean-puzzle-missions"]');
      const dinosaur=page.locator('.book-card[data-book-id="72-dinosaur-puzzle-missions"]');
      assert(await dinosaur.isVisible());
      await page.locator('[data-book-search]').fill('الديناصورات');
      assert(await dinosaur.isVisible() && !await card.isVisible() && !await ocean.isVisible());
      await page.locator('[data-book-search]').fill('');
      assert(await ocean.isVisible());
      await page.locator('[data-book-search]').fill('المحيط');
      assert(await ocean.isVisible() && !await card.isVisible());
      await page.locator('[data-book-search]').fill('72 Space Maze Missions');
      assert(!await ocean.isVisible());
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

      for (const prefix of ['', '/en']) {
        await page.goto(root+prefix+'/books/');
        const jungle=page.locator('.book-card[data-book-id="72-jungle-puzzle-missions"]');
        await page.locator('[data-book-search]').fill(prefix ? 'Jungle' : 'الغابة');
        assert.equal(await page.locator('.book-card:visible').count(),1);
        assert(await jungle.isVisible());
        await jungle.locator('.button-primary').click();
        assert.equal(new URL(page.url()).pathname,prefix+'/books/72-jungle-puzzle-missions/');
        await checkBuy(page,'72-jungle-puzzle-missions');
        const samplePath='/books/72-jungle-puzzle-missions/sample.pdf';
        assert.equal(await page.locator('.books-hero a[download]').getAttribute('href'),samplePath);
        assert.equal(await page.locator('.books-previews img').count(),3);
        await page.locator('.books-previews').scrollIntoViewIfNeeded();
        await page.locator('article img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Jungle page overflow at '+width);
        const sampleResponse=await page.request.get(root+samplePath);
        assert(sampleResponse.ok() && (await sampleResponse.body()).toString('ascii',0,5)==='%PDF-');
        await page.goto(root+prefix+'/books/72-dinosaur-puzzle-missions/');
        await checkBuy(page,'72-dinosaur-puzzle-missions');
        assert.equal(await page.locator('.books-previews img').count(),3);
        assert.equal(await page.locator('.books-hero a[download]').getAttribute('href'),'/books/72-dinosaur-puzzle-missions/sample.pdf');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Dinosaur page overflow at '+width);
        await page.goto(root+prefix+'/books/72-ocean-puzzle-missions/');
        await checkBuy(page,'72-ocean-puzzle-missions');
        assert.equal(await page.locator('.books-previews img').count(),3);
        assert.equal(await page.locator('.books-hero a[download]').getAttribute('href'),'/books/72-ocean-puzzle-missions/sample.pdf');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Ocean page overflow at '+width);
      }
      await page.goto(root+'/en/books/72-space-maze-missions/');
      await page.getByRole('heading',{level:1,name:'72 Space Maze Missions'}).waitFor();
      await checkBuy(page,'72-space-maze-missions');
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

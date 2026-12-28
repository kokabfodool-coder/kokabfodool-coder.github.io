const assert=require('node:assert/strict');
module.exports=async function testHub(browser,origin){
 for(const lang of ['ar','en']){
  const ctx=await browser.newContext({viewport:{width:360,height:820},serviceWorkers:'block'});
  const page=await ctx.newPage(),errors=[];
  page.setDefaultTimeout(9000);
  page.on('pageerror',e=>errors.push(e.message));
  const home=origin+(lang==='ar'?'':'/en');
  await page.goto(home+'/play-app/#v5-games');
  const heart=page.locator('[data-like="game:counting"]');
  assert.equal(await heart.getAttribute('aria-describedby'),null);
  assert.equal(await heart.locator('xpath=ancestor::a').count(),0);
  await heart.click();
  assert.equal(await heart.getAttribute('aria-pressed'),'true');
  assert(page.url().endsWith('#v5-games'));
  await page.locator('.v5-nav [href="#v5-more"]').click();
  const tiles=page.locator('#v5-more .f8-tile');
  assert.equal(await tiles.count(),6);
  await tiles.nth(3).click();
  await page.locator('.f8-links a[href$="/games/counting/"]').waitFor();
  await tiles.nth(2).click();
  await page.locator('[data-volume=music]').waitFor();
  const avatar=page.locator('[aria-labelledby=player-settings-title] select').first();
  await avatar.selectOption('mishal');
  await page.getByRole('checkbox',{name:lang==='ar'?'الوضع الليلي':'Dark mode'}).check();
  await page.waitForSelector('html.family-dark');await page.reload();await page.waitForSelector('html.family-dark');
  assert.equal(await avatar.inputValue(),'mishal');
  await page.locator('.f8-controls button').first().click();
  for(let i=0;i<2;i++){
   const input=page.locator('dialog[open] input');
   await input.fill('5432');await page.locator('dialog[open] button').first().click();
  }
  await page.waitForFunction(()=>localStorage.getItem('fudool-device-guard-v8')!==null);
  await page.locator('[data-export-progress]').waitFor({state:'hidden'});
  await page.getByRole('button',{name:lang==='ar'?'فتح أدوات الحفظ والحساب':'Unlock backups & account'}).click();
  await page.locator('dialog[open] input').fill('5432');
  await page.locator('dialog[open] button').first().click();
  await page.locator('[data-export-progress]').waitFor();
  await page.goto(home+'/app/family/');
  await page.locator('.f8-stat').first().waitFor();
  assert.equal(await page.locator('.f8-stat').count(),4);
  await page.goto(home+'/games/counting/?level=1');
  await page.evaluate(()=>{
   localStorage.setItem('fudool-v8:default:controls',JSON.stringify({daily:15}));
   const now=new Date(),date=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
   localStorage.setItem('fudool-v8:default:activity',JSON.stringify({[date]:{seconds:901,levels:0,rounds:0,stars:0}}));
  });
  await page.locator('dialog.family-dialog[open]').waitFor();
  assert.deepEqual(errors,[]);
  await ctx.close();
  console.log('PASS '+lang+' More, favourite, avatar, dark mode, PIN, weekly report and daily limit');
 }
};

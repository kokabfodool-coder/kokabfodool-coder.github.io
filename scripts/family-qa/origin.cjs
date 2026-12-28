// Test only the official sign-in control on a local preview. No account, token or login.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='https://kokabfodool.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',locale:'en-US'});
  const page=await ctx.newPage();
  const failures=[];
  page.on('console',msg=>{
   if(/origin is not allowed/i.test(msg.text()))failures.push('origin refused');
   else if(/GSI_LOGGER/.test(msg.text())&&msg.type()==='error')failures.push('provider error');
   else if(/violates.*(directive|policy)/i.test(msg.text()))failures.push('CSP warning');
  });
  page.on('response',r=>{
   const u=new URL(r.url());
   if(u.hostname==='accounts.google.com'){
    console.log('Identity Services',u.pathname.slice(0,45),r.status());
    if(r.status()>=400)failures.push('provider HTTP '+r.status());
   }
  });
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin){
    const local=path.resolve('.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    if(!local.startsWith(process.cwd()+'/')||!fs.existsSync(local))return route.abort();
    return route.fulfill({path:local});
   }
   if(['https://accounts.google.com','https://www.gstatic.com','https://fonts.gstatic.com'].includes(u.origin))return route.continue();
   return route.abort();
  });
  await page.goto(origin+'/en/app/settings/');
  await page.getByRole('button',{name:'Sign in with Google'}).click({timeout:9000});
  const button=page.frameLocator('iframe[src^="https://accounts.google.com/gsi/"]').getByRole('button').first();
  const visible=await button.waitFor({state:'visible',timeout:12000}).then(()=>true,()=>false);
  await page.waitForTimeout(2000);
  console.log('GSI visible',visible,'diagnostic',failures);
  assert(visible&&!failures.filter(f=>f!=='CSP warning').length);
  console.log('PASS official Google control in isolated preview. No credentials entered.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err.name);process.exitCode=1});

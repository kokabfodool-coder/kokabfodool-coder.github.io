// Show the official account chooser without selecting an account or submitting credentials.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='https://kokabfodool.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',locale:'en-US'});
  const page=await ctx.newPage();
  await page.addInitScript(()=>window.addEventListener('securitypolicyviolation',e=>console.log('CSP',e.effectiveDirective,e.blockedURI.split('?')[0].slice(0,80))));
  page.on('console',msg=>{if(msg.text().startsWith('CSP'))console.log(msg.text())});
  ctx.on('response',r=>{
   const u=new URL(r.url());
   if(u.origin!==origin&&(r.status()>=400||r.request().isNavigationRequest()||u.hostname==='identitytoolkit.googleapis.com'))console.log('Provider',u.hostname,u.pathname.slice(0,48),r.status());
  });
  await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin===origin){
    const local=path.resolve('.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
    if(!local.startsWith(process.cwd()+'/')||!fs.existsSync(local))return route.abort();
    return route.fulfill({path:local});
   }
   if(u.protocol==='https:'&&['accounts.google.com','www.gstatic.com','fonts.gstatic.com','apis.google.com','kokab-fodool.firebaseapp.com','identitytoolkit.googleapis.com','ssl.gstatic.com','accounts.gstatic.com','fonts.googleapis.com','www.google.com','www.googleapis.com','accounts.youtube.com','fonts.gstatic.com','lh3.googleusercontent.com'].includes(u.hostname))return route.continue();
   console.log('Skipped domain',u.hostname);return route.abort();
  });
  await page.goto(origin+'/en/app/settings/');
  await page.getByRole('button',{name:'Sign in with Google'}).click({timeout:9000});
  const btn=page.getByRole('button',{name:'Continue to Google'});
  await btn.waitFor({timeout:15000});
  const popupEvent=page.waitForEvent('popup',{timeout:15000});
  await btn.click();
  const popup=await popupEvent;
  popup.on('pageerror',e=>console.log('Failure category',e.message.match(/auth\/[a-z-]+/)?.[0]||e.name));
  popup.on('console',e=>{if(e.type()==='error')console.log('Provider console',e.text().match(/auth\/[a-z-]+/)?.[0]||'Error')});
  await popup.waitForURL('https://accounts.google.com/**',{timeout:20000});
  await popup.getByText('Email or phone',{exact:true}).first().waitFor({state:'visible',timeout:15000});
  const input=popup.locator('input:not([type=hidden]):visible').first();
  const visible=await input.waitFor({state:'visible',timeout:20000}).then(()=>true,()=>false);
  console.log('Google account entry visible:',visible);
  assert((await popup.locator('body').innerText()).includes('kokab-fodool.firebaseapp.com'));
  assert(visible&&new URL(popup.url()).origin==='https://accounts.google.com');
  await popup.close();
  console.log('PASS Firebase sign-in popup reached Google. No credentials entered.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err.name);process.exitCode=1});

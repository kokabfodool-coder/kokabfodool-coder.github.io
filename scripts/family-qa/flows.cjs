// Synthetic identities only. Never use a signed-in context or a live provider.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const origin='https://kokabfodool.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 fs.mkdirSync('family-review',{recursive:true});
 try{
  const db=new Map();
  for(const kind of ['website','android']){
   const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
   if(kind==='android')await context.addInitScript(()=>window.FudoolDevice={emailBackupAvailable:()=>true,parentGoogleSignIn:()=>window.fudoolGoogleResult('mock-id')});
   const page=await context.newPage(),errors=[];
   page.setDefaultTimeout(10000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url()),p=url.pathname;
    if(url.origin===origin){
     if(p==='/assets/parent-backup-config.json')return route.fulfill({json:{apiKey:'AIza'+'x'.repeat(35),projectId:'demo-fudool',googleClientId:'123-abc.apps.googleusercontent.com',familySync:true}});
     const local=path.resolve('.'+p+(p.endsWith('/')?'index.html':''));
     if(!local.startsWith(process.cwd()+'/')||!fs.existsSync(local))return route.abort();
     return route.fulfill({path:local});
    }
    const send=(json,status=200)=>route.fulfill({status,json,headers:{'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'}});
    if(req.method()==='OPTIONS')return send({});
    if(url.hostname==='www.gstatic.com')return route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':origin},body:p.endsWith('firebase-app.js')?'export const initializeApp=()=>({})':`
     export const initializeAuth=()=>({}), signOut=async()=>{}, GoogleAuthProvider=class {};
     export const signInWithPopup=async()=>({user:{uid:'mock',email:'demo@example.invalid',refreshToken:'mock-refresh',
      getIdTokenResult:async()=>({token:'mock-token',expirationTime:new Date(Date.now()+3600000).toISOString()})}});
    `});
    if(p.endsWith(':signInWithIdp')){
     assert.equal(new URLSearchParams(req.postDataJSON().postBody).get('id_token'),'mock-id');
     return send({localId:'mock',email:'demo@example.invalid',idToken:'mock-token',refreshToken:'mock-refresh',expiresIn:3600});
    }
    if(p.endsWith(':lookup'))return send({users:[{localId:'mock',emailVerified:true}]});
    if(url.hostname==='securetoken.googleapis.com')return send({user_id:'mock',id_token:'mock-token',refresh_token:'mock-refresh'});
    if(url.hostname==='firestore.googleapis.com'){
     if(req.headers().authorization!=='Bearer mock-token')return send({},401);
     if(p.endsWith(':commit')){
      const [{update}]=req.postDataJSON().writes;
      assert(!JSON.stringify(update).includes('DemoNickname'));
      db.set(update.name,{fields:update.fields,updateTime:new Date().toISOString()});
      return send({});
     }
     const record=db.get(p.slice(4));return record?send(record):send({},404);
    }
    return route.abort();
   });
   await page.goto(origin+'/play-app/#v5-more');
   await page.locator('.f8-tile').first().waitFor();
   await page.screenshot({path:'family-review/'+kind+'-more.png'});
   await page.goto(origin+'/en/app/settings/');
   await page.getByRole('button',{name:'Sign in with Google'}).click();
   if(kind==='website')await page.getByText('Continue to Google').click();
   await page.getByText('demo@example.invalid').filter({visible:true}).first().waitFor();
   if(kind==='website'){
    await page.evaluate(()=>localStorage.setItem('fudool-games-v1:counting',JSON.stringify({scores:[3,2],checkpoints:{2:{round:1,mistakes:0}},lastLevel:2,lastPlayed:1})));
    page.once('dialog',x=>x.accept());
    await page.getByRole('button',{name:'Enable player sync'}).click();
    await page.getByText('Player linked.').waitFor();
    assert.equal(db.size,1);
    await page.goto(origin+'/play-app/#v5-games');
    await page.locator('[data-like="game:counting"]').click();
    await page.waitForTimeout(3000);
    assert(JSON.parse([...db.values()][0].fields.payload.stringValue).likes['game:counting'].on);
   }else{
    const answer=async d=>d.accept(d.message().includes('number')?'1':'DemoNickname');
    page.on('dialog',answer);
    await page.getByRole('button',{name:'Recover family player'}).click();
    await page.getByText('DemoNickname',{exact:true}).first().waitFor();
    const verified=await page.evaluate(()=>{
     const id=localStorage.getItem('fudool-active-profile-v1');
     const game=JSON.parse(localStorage.getItem('fudool-profile-v1:'+id+':game:counting'));
     return game.scores[0]===3&&game.checkpoints[2].round===1&&JSON.parse(localStorage.getItem('fudool-v8:'+id+':likes'))['game:counting'].on;
    });
    assert(verified);
   }
   assert.deepEqual(errors,[]);await context.close();
   console.log('PASS simulated Google flow '+kind+', opt-in and isolated recovery');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

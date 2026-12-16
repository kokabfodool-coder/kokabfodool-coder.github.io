const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert');
const {spawn}=require('child_process');
const server=spawn('python3',['-m','http.server','8327','--bind','127.0.0.1'],{stdio:'ignore'});
const origin='http://127.0.0.1:8327',shell='https://appassets.androidplatform.net';
(async()=>{
 const b=await chromium.launch();
 try{
 fs.mkdirSync('build/journey',{recursive:true});
 const opts={viewport:{width:360,height:640},deviceScaleFactor:3,userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/132.0 Mobile Safari/537.36',serviceWorkers:'block'};
 const web=await b.newPage(opts);
 await web.goto(origin+'/');
 await web.locator('.family-install button').click({timeout:6000});
 await web.reload();assert.equal(await web.locator('.family-install').count(),0);
 await web.goto(origin+'/app/');
 assert(await web.locator('img[src*="play-qr"]').evaluate(e=>e.naturalWidth>0));
 await web.locator('.app-device-grid button').first().click({timeout:6000});
 await web.locator('dialog[open] button').click();
 for(const lang of ['ar','en']){
 const p=await b.newPage({...opts,userAgent:opts.userAgent+' FudoolAndroidUnified'});
 const data=JSON.parse(fs.readFileSync('assets/app-learning-v5.json'));
 const id='dailyTest01';
 for(const l of ['ar','en'])data.series[0][l].episodes.unshift({title:'Daily '+l,video:'https://www.youtube.com/shorts/'+id});
 data.latest.unshift(id);
 let mode='base';
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin!==shell)return r.abort();
 if(u.pathname==='/channel-live/catalog')return mode==='new'?r.fulfill({json:data}):r.fulfill({status:503});
 if(u.pathname.startsWith('/channel-live/'))return r.abort();
 const res=await r.fetch({url:origin+u.pathname+u.search});
 return r.fulfill({response:res});
 });
 const start=shell+(lang==='ar'?'':'/en')+'/play-app/';
 for(const [i,hash] of ['top','v5-games','v5-watch','v5-pages'].entries()){
 await p.goto(start+'#'+hash);
 await p.waitForTimeout(900);
 await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:'build/journey/store-'+lang+'-'+i+'.png'});
 }
 for(mode of ['new','offline']){
 await p.reload();
 await p.locator('#v5-latest strong').filter({hasText:'Daily '+lang}).waitFor({state:'attached',timeout:6000});
 assert.equal(await p.locator('#v5-latest strong').count(),4);
 }
 await p.unrouteAll({behavior:'wait'});
 await p.close();
 const banner=await b.newPage({viewport:{width:1024,height:500}});
 const ar=lang==='ar';
 await banner.goto(origin+"/assets/");
 await banner.setContent(`<html dir="${ar?'rtl':'ltr'}"><style>@font-face{font-family:app;src:url(${origin}/assets/${ar?'noto-arabic-bold':'nunito'}.woff2)}body{margin:0;display:flex;align-items:center;justify-content:space-evenly; background:linear-gradient(130deg,#241258,#5033ad);font:700 34px app,sans-serif;color:#ffdb6f;text-align:center}strong{font-size:58px;color:white;display:block;line-height:1.6}img{border-radius:80px;width:324px}</style><img src="${origin}/assets/app-icon-512.png"><div><strong>${ar?'كوكب فضول':'Kokab Fodool'}</strong>${ar?'٢٠ لعبة و٥٢١ مستوى':'20 games · 521 levels'}<br>${ar?'بالعربية والإنجليزية':'Arabic and English'}</div></html>`);
 await banner.evaluate(()=>document.fonts.ready);
 await banner.screenshot({path:'build/journey/feature-'+lang+'.png'});
 await banner.close();
 }
 console.log('PASS: install dismissal, QR, zoom, Arabic and English live and cached catalog');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());

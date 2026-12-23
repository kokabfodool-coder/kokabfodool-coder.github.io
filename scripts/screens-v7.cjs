const {chromium}=require("playwright"),fs=require("fs"),http=require('http'),path=require('path');
const dir=process.env.DIR||'.';
fs.mkdirSync('build/worlds-v7',{recursive:true});
const server=http.createServer((req,res)=>{const p=decodeURI(req.url.split('?')[0]);const f=dir+p+(p.endsWith('/')?'index.html':'');if(!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end('error');return}res.setHeader('content-type',({'.html':'text/html; charset=UTF-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg','.json':'application/json'})[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res)});
(async()=>{
server.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const root='http://127.0.0.1:'+server.address().port;
const b=await chromium.launch({executablePath:process.env.FUDOOL_CHROMIUM,args:['--no-sandbox']});
try{let args=process.argv.slice(2),w=+(process.env.W||390),h=+(process.env.H||844),pre=process.env.EN?'/en':'';
if(!args.length)args=fs.readdirSync(dir+'/games').filter(x=>!x.includes('.'));
while(args.length){await Promise.all(args.splice(0,4).map(async name=>{
const [id,q]=name.split('@'),title=(process.env.TAG||'')+name;
const p=await b.newPage({viewport:{width:w,height:h},...(process.env.WEB?{}:{userAgent:'Mozilla/5.0 FudoolAndroidUnified'}),reducedMotion:process.env.RM?'reduce':'no-preference'});
p.on('pageerror',e=>console.error(name,e.message));p.setDefaultTimeout(4500);
await p.goto(root+pre+'/games/'+id+'/'+(q?'?level='+q:''));await p.waitForTimeout(190);
const map=p.locator('[data-level-map]');const save=async(s)=>{await p.waitForTimeout(150);await p.screenshot({path:'build/worlds-v7/'+title+s+'.png',fullPage:!!process.env.FULL});fs.writeFileSync('build/worlds-v7/'+title+s+'.txt',await p.locator('body').evaluate(el=>el.innerHTML.replace(/<script[^>]*>[\s\S]*?<\/script>/g,'').replace(/></g,'>\n<')))};
if(await map.isVisible()){await save('-map');await map.locator('button.game-level:not(:disabled)').first().click()}
await p.waitForTimeout(420);
if(process.env.RESULT){await p.evaluate(()=>{const r=document.querySelector('[data-level-result]');document.querySelectorAll('.game-board').forEach(b=>b.hidden=b!==r)})}
await save('');await p.close()
}))}}finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});

const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const server=require('node:child_process').spawn('python3',['-m','http.server','8782','--bind','127.0.0.1','--directory','build/qa/site'],{stdio:'ignore'});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.FUDOOL_CHROMIUM});
 try{
  fs.mkdirSync('build/journey',{recursive:true});
  for(const lang of ['ar','en']){
   const page=await browser.newPage({viewport:{width:360,height:740},serviceWorkers:'block',hasTouch:true});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8782/')?r.continue():r.abort());
   const base='http://127.0.0.1:8782/'+(lang==='en'?'en/':'')+'games/';
   await page.addInitScript(()=>{
    for(const [id,n] of [['letter-match',12],['english-abc',15],['letter-hunt',15]]){
     const key='fudool-games-v1:'+id;
     if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({scores:Array(n).fill(2)}));
    }
   });
   let pairs=0;
   for(let level=1;level<=14;level++){
    await page.goto(base+'letter-match/?level='+level);
    await page.locator('.match-letter').first().waitFor({timeout:5000});
    const count=await page.locator('#match-data').evaluate((el,n)=>JSON.parse(el.textContent).levels[n-1].rounds.length,level);
    for(let i=0;i<count;i++){
     const correct=await page.evaluate(async()=>{
      const cards=[...document.querySelectorAll('.match-letter')];
      const data=JSON.parse(document.querySelector('#match-data').textContent);
      const entries=Object.values(data.letters);
      const mode=document.querySelector('[data-match-puzzle]').dataset.mode;
      const ar=document.documentElement.lang==='ar';
      const labels=[...document.querySelectorAll('.match-lane > p')].map(p=>p.textContent);
      const expected=mode==='audio' ? (ar?'الأصوات':'Sounds') : ['position','word'].includes(mode) ? (ar?'الكلمات':'Words') : (ar?'الصور':'Pictures');
      if(labels[1]!==expected || (mode==='word-picture' && labels[0]!== (ar?'الكلمات':'Words')))throw Error('Incorrect activity labels');
      const clean=s=>s.replace(/\p{M}/gu,'');
      const answers=[];
      for(const el of cards){
       const item=entries.find(v=>v.id===el.dataset.matchKey);
       const pic=document.querySelector('.match-picture[data-match-key="'+item.id+'"]');
       if(!pic||el.textContent!==(mode==='word-picture'?item.example:item.cue))throw Error(item.id);
       if(mode==='position'){
        if(clean(pic.textContent.replace('□',item.cue))!==clean(item.example))throw Error(item.example);
       }else if(!clean(item.example).startsWith(clean(item.cue)))throw Error(item.example);
       if(mode==='picture'||mode==='word-picture'){
        const image=pic.querySelector('img');
        if(image)await image.decode();
        else if(!pic.querySelector('[data-atlas]'))throw Error('Missing art for '+item.example);
       }
       answers.push([el,pic]);
      }
      if(new Set(cards.map(c=>c.textContent)).size!==cards.length)throw Error('Duplicate clue');
      return answers.length;
     });
     if([3,13,14].includes(level)&&!i)await page.screenshot({path:'build/journey/match-'+lang+level+'.png'});
     await page.evaluate(()=>{
      const cards=[...document.querySelectorAll('.match-letter')];
      const picture=card=>document.querySelector('.match-picture[data-match-key="'+card.dataset.matchKey+'"]');
      const audio=document.querySelector('[data-match-puzzle]').dataset.mode==='audio';
      if(!audio){
       cards[0].click();picture(cards[1]).click();
       if(picture(cards[1]).disabled||!document.querySelector('[data-match-feedback][data-state="wrong"]'))throw Error('Wrong match accepted');
      }
      for(const card of cards){
       card.click();
       if(audio)picture(card).click();
       picture(card).click();
       if(!card.disabled||!picture(card).disabled)throw Error('Could not connect '+card.textContent);
      }
      const next=document.querySelector('[data-match-next]');
      if(next.hidden||scrollY)throw Error('Missing next or page scrolled');
      next.click();
     });
     pairs+=correct;
    }
    await page.locator('[data-level-result]').waitFor({timeout:5000});
   }
   const scores=await page.evaluate(()=>JSON.parse(localStorage.getItem('fudool-games-v1:letter-match')).scores);
   assert(scores.slice(0,12).every(v=>v>=2)&&scores[12]>0&&scores[13]>0);
   assert.deepEqual(errors,[]);
   console.log('PASS',lang,pairs,'connections across all 14 levels, wrong choices and saved stars');
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());

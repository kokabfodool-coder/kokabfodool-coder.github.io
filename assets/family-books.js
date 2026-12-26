(() => {
function countBook(book,source){
  try{
    const endpoint='https://kokabfodool-clicks.onrender.com/click/'+book+'/'+source;
    if(!navigator.sendBeacon?.(endpoint,'1'))fetch(endpoint,{method:'POST',body:'1',keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{});
  }catch{}
}
function registerBook(a,id,src){
  const key={'72-space-maze-missions':'space','72-dinosaur-puzzle-missions':'dino','72-ocean-puzzle-missions':'ocean','72-jungle-puzzle-missions':'jungle'}[id];
  if(!key)return;
  const track=e=>{if(e.type==='click'||e.button===1)countBook(key,src)};
  a.addEventListener('click',track);a.addEventListener('auxclick',track);
}

  const root=document.querySelector('[data-family-books]');
  if(!root)return;
  const ar=document.documentElement.lang==='ar',tr=(x,y)=>ar?x:y;
  const native=/FudoolAndroid/.test(navigator.userAgent)||location.hostname==='appassets.androidplatform.net';
  const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e};
  const label=x=>x?.[ar?'ar':'en']||x?.en||'';
  const link=(href,title,cls)=>{const a=node('a',cls,title);a.href=href;return a};
  const page=()=>location.hash.split('/')[1]||'';
  const active=()=>/^#v5-books(\/|$)/.test(location.hash);
  const valid=b=>b&&/^[a-z0-9-]{1,90}$/.test(b.id)&&label(b.title)&&b.cover==='/books/'+b.id+'/media/cover.webp'&&b.sample==='/books/'+b.id+'/sample.pdf'&&Array.isArray(b.previews);
  const image=(src,alt,local)=>{
    const img=node('img','');img.src=local?'/assets/embedded'+src:src;img.alt=alt;
    img.decoding='async';
    if(native&&!local)img.onerror=()=>{img.onerror=null;img.src='/assets/embedded'+src};
    return img;
  };
  let books=[],localIds=new Set(),loading=false,updated=0;
  function render(){
    const id=page(),b=books.find(x=>x.id===id);
    const part=document.createDocumentFragment();
    if(!b){
      part.append(node('h1','',''+tr('مكتبة كتب كوكب فضول','Kokab Fodool book library')),
        node('p','family-lead',tr('اختر كتابًا لمشاهدة صفحاته وقراءة عيّنته المجانية.','Choose a book to preview its pages and read the free sample.')));
      const grid=node('div','family-shelf');
      for(const book of books){
        const a=link('#v5-books/'+book.id,'','family-volume');
        a.append(image(book.cover,label(book.coverAlt),localIds.has(book.id)),node('strong','',label(book.title)),
          node('small','',tr('العمر ','Ages ')+book.minimumAge+'–'+book.maximumAge+tr(' · عيّنة مجانية',' · Free sample')));
        grid.append(a);
      }
      part.append(grid);
    }else{
      part.append(link('#v5-books',tr('كل الكتب','All books'),'family-back'));
      const hero=node('div','family-book-hero'), info=node('div','');
      info.append(node('h1','',label(b.title)),node('p','',label(b.subtitle)),node('small','',b.pages+tr(' صفحة · باللغة الإنجليزية',' pages · English')));
      hero.append(image(b.cover,label(b.coverAlt),localIds.has(id)),info);
      part.append(hero,link(b.sample,tr('اقرأ العيّنة المجانية','Read the free sample')+' · '+b.samplePages+tr(' صفحات',' pages'),'family-sample'),node('p','family-lead',label(b.description)));
      const pages=node('div','family-previews');
      for (const item of b.previews.slice(0,8)){
        if(!item.image?.startsWith('/books/'+id+'/media/')||!/^\/books\/[a-z0-9-]+\/media\/[a-z0-9-]+\.webp$/.test(item.image))continue;
        const f=node('figure','');f.append(image(item.image,label(item.alt),localIds.has(id)),node('figcaption','',label(item.title)));pages.append(f);
      }
      part.append(pages,node('h2','',tr('فكرة للأهل والمعلمين','A tip for families')),node('p','family-lead',label(b.parentTip)));
      if (b.amazonUrl && /^https:\/\/(?:www\.)?amazon\.(?:com|ae|co\.uk|sa|ca)\/dp\/[A-Z0-9]{10}\/?$/.test(b.amazonUrl)){
        const target=({"https://www.amazon.com/dp/B0HXMSXK87":"https://www.amazon.com/dp/B0HXMSXK87?maas=maas_adg_AB9700FD2E6463F1BDB64E3322779A63_afap_abs&ref_=aa_maas&tag=maas","https://www.amazon.com/dp/B0HXMT9JJG":"https://www.amazon.com/dp/B0HXMT9JJG?maas=maas_adg_8D08E0848CCFF026921AF82DFCDA2683_afap_abs&ref_=aa_maas&tag=maas"})[b.amazonUrl]||b.amazonUrl;
        const dest=native?'/play-app/external/?url='+encodeURIComponent(target):target;
        const buyBook=link(dest,tr('الكتاب الورقي على أمازون','Paperback on Amazon'),'family-sample');registerBook(buyBook,b.id,'app');part.append(buyBook);
      }
    }
    root.replaceChildren(part);
  }
  async function read(path){
    const res=await fetch(path,{cache:'no-store'});
    if(!res.ok)throw Error('catalog');
    const data=await res.json();
    const list=data.books.filter(valid);
    if(!list.length)throw Error('empty');
    return list;
  }
  async function show(){
    if(!active())return;
    if(books.length)render();
    if(loading||Date.now()-updated<60000)return;
    loading=true;
    try{
      if(!books.length){
        root.replaceChildren(node('p','family-lead',tr('جارٍ فتح الكتب…','Opening books…')));
        if(native){
          try{
            books=await read('/assets/embedded/books/catalog.json');localIds=new Set(books.map(x=>x.id));
            if(active())render();
          }catch{}
        }
      }
      const current=await read('/books/catalog.json');
      updated=Date.now();
      if(JSON.stringify(current)!==JSON.stringify(books)){
        books=current;
        if(active())render();
      }
    }catch{
      if(!books.length){
        const retry=node('button','family-back',tr('إعادة المحاولة','Try again'));retry.onclick=show;
        root.replaceChildren(node('p','family-lead',tr('تعذر فتح المكتبة.','Library unavailable.')),retry);
      }
    }finally{loading=false}
  }
  addEventListener('hashchange',show);addEventListener('online',show);show();
})();

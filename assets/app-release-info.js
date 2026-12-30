(()=>{
 const ar=document.documentElement.lang==='ar';
 const target='https://play.google.com/store/apps/details?id=kokab.fodool';
 // Only forward known campaign labels, never arbitrary query parameters or player data.
 const incoming=new URLSearchParams(location.search);
 const source=incoming.get('utm_source')||incoming.get('src');
 const network=['youtube','instagram','facebook','tiktok'].includes(source)?source:'website';
 const topic=incoming.get('utm_campaign');
 const campaign=network==='website'?'app_'+(ar?'ar':'en'):
   (['harakat','abc','robo','numbers','stories','parents','weekly'].includes(topic)?topic:'app');
 const tag='utm_source='+network+'&utm_campaign='+campaign;
 for(const a of document.querySelectorAll('[data-release-mode], a.download-app-bubble')){
   a.href=target+(network==='website'?'':'&'+tag)+'&referrer='+encodeURIComponent(tag);
   a.removeAttribute('download');
 }
 for(const figure of document.querySelectorAll('.app-device-grid figure')){
   const img=figure.querySelector('img');
   if(!img||!window.HTMLDialogElement)continue;
   const trigger=document.createElement('button');
   trigger.type='button';trigger.setAttribute('aria-label',(ar?'تكبير ':'Enlarge ')+img.alt);
   img.replaceWith(trigger);trigger.append(img);
   trigger.onclick=()=>{
     const dialog=document.createElement('dialog');
     dialog.className='preview-dialog';
     const close=document.createElement('button');
     close.className='button button-primary';close.textContent=ar?'إغلاق':'Close';
     close.onclick=()=>dialog.close();
     dialog.onclose=()=>dialog.remove();
     dialog.append(img.cloneNode(),close);document.body.append(dialog);dialog.showModal();
   };
 }
})();

(()=>{
 const ar=document.documentElement.lang==='ar';
 const target='https://play.google.com/store/apps/details?id=kokab.fodool';
 // Only forward known campaign labels, never arbitrary query parameters or player data.
 const params=new URLSearchParams(location.search);
 const aliases={ig:'instagram',fb:'facebook',yt:'youtube',tt:'tiktok'};
 const raw=(params.get('utm_source')||params.get('src')||'').trim().toLowerCase();
 const source=Object.prototype.hasOwnProperty.call(aliases,raw)?aliases[raw]:raw;
 const network=['youtube','instagram','facebook','tiktok'].includes(source)?source:'website';
 const socialCampaigns=['app','profile','story','pinned_post','harakat','abc','robo','numbers','stories','parents','weekly'];
 const topic=params.get('utm_campaign');
 const origin=params.get('from');
 const part=['lesson','game','worksheet'].includes(origin)?origin:'app';
 const campaign=network==='website'?part+'_'+(ar?'ar':'en'):(socialCampaigns.includes(topic)?topic:'app');
 const tag='utm_source='+network+'&utm_campaign='+campaign;
 for(const a of document.querySelectorAll('[data-release-mode], [data-social-play], a.download-app-bubble')){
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

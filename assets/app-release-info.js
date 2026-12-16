(()=>{
 const ar=document.documentElement.lang==='ar';
 const target='https://play.google.com/store/apps/details?id=kokab.fodool';
 for(const a of document.querySelectorAll('[data-release-mode]')){
   a.href=target+'&referrer='+encodeURIComponent('utm_source=website&utm_campaign=app_'+(ar?'ar':'en'));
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

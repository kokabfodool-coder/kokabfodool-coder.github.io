const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(__dirname+'/../assets/app-release-info.js','utf8');
for(const lang of ['ar','en']){
  for(const platform of ['youtube','instagram','facebook','tiktok','website','invalid']){
    for(const campaign of ['harakat','abc','robo','numbers','parents','stories','weekly','bad-input']){
      const link = {removeAttribute(){}}, sticky = {removeAttribute(){}};
      const search='?utm_source='+platform+'&utm_campaign='+campaign+'&player=private';
      vm.runInNewContext(source,{URLSearchParams,location:{search},document:{
        documentElement:{lang},querySelectorAll:s=>[...(s.includes('[data-release-mode]')?[link]:[]),
          ...(s.includes('a.download-app-bubble')?[sticky]:[])]
      }});
      assert.ok(link.href);
      assert.equal(sticky.href,link.href);
      const target = new URL(link.href), params=target.searchParams;
      assert.equal(target.origin+target.pathname,'https://play.google.com/store/apps/details');
      assert.equal(params.get('id'),'kokab.fodool');
      assert.doesNotMatch(link.href,/private|player|invalid|bad-input/);
      const ref=new URLSearchParams(params.get('referrer'));
      const social=!['invalid','website'].includes(platform);
      assert.equal(ref.get('utm_source'),social?platform:'website');
      assert.equal(ref.get('utm_campaign'),social?(campaign==='bad-input'?'app':campaign):'app_'+lang);
      if(social)assert.equal(params.get('utm_source'),platform);
    }
  }
}
console.log('All Play attribution links passed in Arabic and English.');

import os, tempfile, shutil, json, re
from pathlib import Path
import channel_sync as sync
from unittest.mock import patch
assert sync.category('🎮 طفلك يحب الألعاب؟')=='welcome'
sample='''<feed><author><uri>https://www.youtube.com/channel/{}</uri></author>'''.format(sync.CHANNEL)
titles=['Learn Letter Z &amp; "Zebra"','ماذا لو تجمّد البحر؟','تجربة روبو','حرف الجيم','قصة القمر '+('نور '*21),
        'تطبيق العائلة','الرقم خمسة','Learn Number 6','عالم مشعال','لغز القمر','تطبيق العائلة']
for i,title in enumerate(titles):
    vid=f'demoVideo{i:02}'
    kind='shorts/' if i%2 else 'watch?v='
    sample+=f'<entry><videoId>{vid}</videoId><channelId>{sync.CHANNEL}</channelId><published>2026-12-15T22:00:{i:02}Z</published><title>{title}</title><link href="https://www.youtube.com/{kind}{vid}"/></entry>'
sample+='</feed>'
with tempfile.TemporaryDirectory() as d:
    # Execute only on a disposable copy.
    for f in ['assets','scripts','series','episodes','play-app','shorts','en','games','learn','grown-ups','app']:
        shutil.copytree(f,Path(d)/f)
    for f in ['index.html','offline-pack.json','video-sitemap.xml','sitemap.xml']:
        shutil.copy(f,d)
    for url in json.loads(sync.PACK.read_text())["files"]:
        f=Path(url[1:]+("index.html" if url.endswith("/") else ""))
        if not (Path(d)/f).exists():
            (Path(d)/f).parent.mkdir(parents=True,exist_ok=True)
            shutil.copy(f,Path(d)/f)
    os.chdir(d)
    for func in sync.B.values():
        if hasattr(func,'__globals__') and 'ROOT' in func.__globals__:func.__globals__['ROOT']=Path.cwd()
    fixture=next(Path('assets/channel').glob('*.jpg')).read_bytes()
    with patch.object(sync,'download',return_value=fixture):
        sync.update(sample)
        first=sync.APP.read_bytes()
        sync.update(sample)
        assert first==sync.APP.read_bytes()
        for lang in ('ar','en'):
            entries=[e for z in json.loads(first)['series'] for e in z[lang]['episodes'] if 'demoVideo' in e['video']]
            assert len(entries)==len(titles)==len({e['title'] for e in entries})
            assert len({e['route'].split('/series/')[1].split('/')[0] for e in entries})==9
            for e in entries:
                s=Path(e['route'][1:]+'index.html').read_text()
                assert e['video'] in s and e['title'] in json.dumps(json.loads(sync.B['LD'].search(s)[1]),ensure_ascii=False).replace('\\"','"')
                parent=e['route'].rstrip('/').rsplit('/',1)[0]+'/'
                assert e['route'] in Path(parent[1:]+'index.html').read_text()
                assert parent in Path(('en/' if lang=='en' else '')+'episodes/index.html').read_text()
                desc=sync.B['Metadata'](s).meta['description']
                assert 50<=len(desc)<=160
            index=Path(('en/' if lang=='en' else '')+'episodes/index.html').read_text()
            graph=json.loads(sync.B['LD'].search(index)[1])['@graph']
            listing=next(x for x in graph if x['@type']=='ItemList')['itemListElement']
            assert len(listing)==len(json.loads(first)['series'])
            for group in json.loads(first)['series']:
                count=len(group[lang]['episodes'])
                card=next(c for c in index.split('<article class="episode-series-card">')[1:] if 'series-description-'+group['id']+'"' in c.split('</article>')[0])
                assert f'class="episode-series-count">{count} ' in card
        try:sync.update(sample.replace(sync.CHANNEL,'other'))
        except AssertionError:pass
        else:raise AssertionError('wrong channel accepted')
        assert first==sync.APP.read_bytes()
    print('Passed bilingual insertion, deduplication and channel checks')

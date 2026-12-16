import os, tempfile, shutil, json, re
from pathlib import Path
import channel_sync as sync
from unittest.mock import patch
sample='''<feed><author><uri>https://www.youtube.com/channel/{}</uri></author>'''.format(sync.CHANNEL)
for i,title in enumerate(['Learn Letter Z &amp; "Zebra"','ماذا لو تجمّد البحر؟','تجربة روبو','حرف الجيم','قصة القمر']):
    vid='demoVideo0'+str(i)
    sample+=f'<entry><videoId>{vid}</videoId><channelId>{sync.CHANNEL}</channelId><published>2026-12-15T22:00:0{i}Z</published><title>{title}</title><link href="https://www.youtube.com/shorts/{vid}"/></entry>'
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
            assert len(entries)==5
            for e in entries:
                s=Path(e['route'][1:]+'index.html').read_text()
                assert e['video'] in s and e['title'] in json.dumps(json.loads(sync.B['LD'].search(s)[1]),ensure_ascii=False).replace('\\"','"')
                assert e['route'] in Path(('en/' if lang=='en' else '')+'episodes/index.html').read_text()
        try:sync.update(sample.replace(sync.CHANNEL,'other'))
        except AssertionError:pass
        else:raise AssertionError('wrong channel accepted')
        assert first==sync.APP.read_bytes()
    print('Passed bilingual insertion, deduplication and channel checks')

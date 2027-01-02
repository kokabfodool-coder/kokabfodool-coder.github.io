"""Incremental import of public channel entries. Run from repository root."""
from pathlib import Path
from datetime import datetime, timezone
from html import escape, unescape
import argparse, json, re, time, urllib.request, xml.etree.ElementTree as ET, runpy

from lesson_pages import classify, channel_copy

B=runpy.run_path('scripts/build-learning-presence.py')
CHANNEL='UCeq2UrVt3XakxjVu-Oh9Tyw'
SITE=B['SITE']
APP=Path('assets/app-learning-v5.json')
SHORT=Path('assets/shorts-catalog.json')
META=Path('scripts/youtube-public.json')
PACK=Path('offline-pack.json')
FEED='https://www.youtube.com/feeds/videos.xml?channel_id='+CHANNEL
UPLOADS='UU'+CHANNEL[2:]
PLAYLIST='https://www.youtube.com/feeds/videos.xml?playlist_id='+UPLOADS

def public_feed():
    # Fail closed. Only official XML from the configured channel may add lessons.
    for attempt,url in enumerate((FEED,PLAYLIST,FEED,PLAYLIST,FEED)):
        try:
            data=download(url,3000000)
            root=ET.fromstring(data)
            if not root.findall('{*}entry'):raise ValueError('Empty public feed')
            if url==PLAYLIST:
                pid=root.findtext('{*}playlistId')
                if pid:assert pid==UPLOADS,'Unexpected playlist'
            list(rows(data))  # validate author, every video and publication date before use
            print('Verified public feed:', 'channel' if url==FEED else 'uploads playlist')
            return data
        except (OSError,ET.ParseError,ValueError) as failure:
            if attempt==4:raise
            print('YouTube feed unavailable:',type(failure).__name__,getattr(failure,'code',''))
            time.sleep((2,8,20,45)[attempt])
    raise RuntimeError('No verified public channel feed')

def save(path,obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def download(url,limit):
    with urllib.request.urlopen(url,timeout=30) as stream:
        data=stream.read(limit+1)
        if len(data)>limit: raise ValueError('oversized response')
        return data
def category(title):
    return classify(title)
def rows(xml):
    root=ET.fromstring(xml)
    author=root.findtext('{*}author/{*}uri')
    if author:assert author=='https://www.youtube.com/channel/'+CHANNEL
    else:assert root.findtext('{*}playlistId')==UPLOADS and root.findtext('{*}channelId')==CHANNEL
    entries=root.findall('{*}entry')
    assert entries,'Empty feed, refusing to publish'
    for item in entries:
        vid=item.findtext('{*}videoId')
        assert re.fullmatch('[a-zA-Z0-9_-]{11}',vid) and item.findtext('{*}channelId')==CHANNEL
        date=item.findtext('{*}published')
        if datetime.fromisoformat(date)>datetime.now(timezone.utc):continue
        title=' '.join(item.findtext('{*}title').split()).replace('Kawkab Fudool','Kokab Fodool')
        assert title and len(title)<=180
        short='/shorts/' in item.find('{*}link').get('href','')
        desc=item.findtext('{*}group/{*}description','')
        summary=' '.join(s.strip() for s in desc.splitlines() if not re.search(r'https?://|#|@|اشترك|subscribe',s,re.I)).replace('Kawkab Fudool','Kokab Fodool')[:260]
        yield vid,title,date,short,summary
def recount(images=()):
    pack=json.loads(PACK.read_text())
    for im in images:
        if im not in pack['files']:pack['files'].append(im)
    pack['bytes']=sum(Path(p[1:]+('index.html' if p.endswith('/') else '')).stat().st_size for p in pack['files'])
    import hashlib
    pack['version']='daily-'+hashlib.sha256(APP.read_bytes()+str(pack['bytes']).encode()).hexdigest()[:16]
    save(PACK,pack)
def graph_update(s,rows):
    ld=B['LD'].search(s)
    graph=json.loads(ld[1])
    listing=next(x for x in graph['@graph'] if x['@type']=='ItemList')
    listing.update(B['item_list'](listing['name'],listing['@id'],[(e['title'],e['route']) for e in rows]))
    return s[:ld.start(1)]+B['script_json'](graph)+s[ld.end(1):]
def refresh_directory(lang,groups):
    """The directory lists series. Individual lessons belong only on series pages."""
    path=B['target'](B['to_route'](lang,'episodes'))
    listings=[]
    def card(m):
        html=m[0]
        route=re.search(r'href="([^"]+)"',html)[1]
        key=route.rstrip('/').split('/')[-1]
        assert route==B['to_route'](lang,'series/'+key)
        title=unescape(re.search(r'<h2>(.*?)</h2>',html,re.S)[1])
        listings.append(dict(title=title,route=route))
        n=len(groups[key][lang]['episodes'])
        unit=('episode' if n==1 else 'episodes') if lang=='en' else ('حلقات' if 3<=n%100<=10 else 'حلقة')
        html,count=re.subn(r'\d+ (?:حلقات|حلقة|episodes?)',f'{n} {unit}',html)
        assert count==2,route
        return html
    s=re.sub(r'<article class="episode-series-card">.*?</article>',card,path.read_text(),flags=re.S)
    assert len(listings)==len(groups)==len({x['route'] for x in listings})
    path.write_text(graph_update(s,listings))

def lesson(lang,g,e,info,summary):
    en=lang=='en'
    vid=e['video'][-11:]
    title=e['title']
    desc=info['lessonCopy'][3 if en else 1]
    goal=escape(desc)
    assert 50<=len(desc)<=160
    slug=e['route'].strip('/').split('/')[-1]
    section='series/'+g+'/'+slug
    route=e['route']
    url=SITE+route
    template=B['target'](B['to_route'](lang,'series/short-stories/little-umbrella')).read_text()
    old=B['Metadata'](template)
    label=escape(title)
    s=B['LD'].sub('',template).replace('/series/short-stories/little-umbrella/','/'+section+'/')
    s=s.replace(old.meta['description'],escape(desc)).replace(old.meta['og:title'],label+' | '+B['BRAND'][lang]).replace('/assets/episode-little-umbrella.webp',e['image'])
    s=re.sub('<title>.*?</title>',lambda m:'<title>'+label+' | '+B['BRAND'][lang]+'</title>',s)
    stage=' short-stage' if '/shorts/' in e['video'] else ''
    link='Watch on YouTube' if en else 'شاهد على يوتيوب'
    back='Episodes' if en else 'مكتبة الحلقات'
    s=s[:s.index('<main')] + f'''<main id="main"><div class="wrap lesson-shell">
    <a href="{B['to_route'](lang,'series/'+g)}">{back}</a>
    <p class="age-label">{'Family activity' if en else 'نشاط عائلي'}</p><h1 dir="auto">{label}</h1>
    <div class="lesson-grid"><div class="video-column"><div class="video-stage{stage}" data-player>
    <a class="video-cover" href="{e['video']}" target="_blank" rel="noopener"><img src="{e['image']}" alt="{label}"><span class="video-play"><span class="play-icon"></span></span></a></div>
    <div class="button-row video-actions"><a class="button button-white" href="{e['video']}" target="_blank" rel="noopener">{link}</a></div></div>
    <div class="lesson-content"><p dir="auto">{escape(summary or title)}</p><p>{goal}</p></div></div></div></main>''' +s.split('</main>',1)[1]
    s,objective=B['show_episode'](s,lang,g,e,info)
    s=B['replace_social'](s,title,desc,SITE+e['image'])
    page,graph=B['graph_base'](B['Metadata'](s),section,[])
    resource=B['to_learning'](lang,page['@id'],title,desc,kind='Lesson',topics=[objective])
    video={'@type':'VideoObject','@id':url+'#video','name':title,'description':summary or desc,'thumbnailUrl':SITE+e['image'],'uploadDate':info['publishedAt'],'embedUrl':B['video_player'](vid),'url':e['video'],'isFamilyFriendly':True}
    resource['video']={'@id':video['@id']}
    page['mainEntity']={'@id':resource['@id']}
    graph.extend([page,resource,video])
    path=B['target'](route)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(B['inject_head'](s,'<script type="application/ld+json">'+B['script_json']({'@context':B['SCHEMA'],'@graph':graph})+'</script>'))
    return video
def update(xml):
    app=json.loads(APP.read_text()); shorts=json.loads(SHORT.read_text()); meta=json.loads(META.read_text())
    groups={s['id']:s for s in app['series']}
    assert meta['channel']==CHANNEL and meta['childDirectedDesignationVerified']
    seen=set(meta['items'])
    timestamps={r[0]:r[2] for r in rows(xml)}
    fresh=sorted({x[0]:x for x in rows(xml) if x[0] not in seen}.values(),key=lambda x:x[2])
    print(len(fresh),'new videos')
    if not fresh:return
    assert len(fresh)==len({r[0] for r in fresh})
    maps=ET.parse('video-sitemap.xml').getroot()
    urls=[(x.text,'en' if x.text.startswith(SITE+'/en/') else 'ar') for x in ET.parse('sitemap.xml').findall('{*}url/{*}loc')]
    used={e['title'] for z in groups.values() for l in ('ar','en') for e in z[l]['episodes']}
    used.update(t for row in json.loads(Path('scripts/search-episodes.json').read_text()).values() for t in row[::2])
    images=[]
    for vid,title,date,short,summary in fresh:
        g=category(title)
        img='/assets/channel/'+vid+'.jpg'
        data=download('https://i.ytimg.com/vi/'+vid+'/hqdefault.jpg',1000000)
        assert data.startswith(b'\xff\xd8') and len(data)>1000
        Path(img[1:]).write_bytes(data);images.append(img)
        info=meta['items'][vid]=dict(publishedAt=date,uploadDate=date,youtubeTitle=title,embeddable=True)
        video='https://www.youtube.com/'+('shorts/' if short else 'watch?v=')+vid
        copy=channel_copy(g,title,len(groups[g]['ar']['episodes'])+1,used)
        info.update(lessonCopy=copy,lessonImportedOn=datetime.now(timezone.utc).date().isoformat())
        if short:shorts['items'].insert(0,dict(id=vid,title=copy[0],url=video,image=img,en=copy[2]))
        for lang in ['ar','en']:
            text=copy[2 if lang=='en' else 0]
            route=B['to_route'](lang,'series/'+g+'/video-'+vid.encode().hex())
            e=dict(route=route,image=img,title=text,video=video)
            if g=='english-fun':e['category']='numbers' if re.search('number|count|رقم|عدد',title,re.I) else 'letters'
            groups[g][lang]['episodes'].insert(0,e)
            urls.append((SITE+route,lang))
            v=lesson(lang,g,e,info,summary if lang=='ar' else '')
            if lang=='ar':
                def put(node,tag,value):
                    ET.SubElement(node,'{'+B['VIDEO_NS']+'}'+tag).text=value
                u=ET.SubElement(maps,'{'+B['XML_NS']+'}url')
                ET.SubElement(u,'{'+B['XML_NS']+'}loc').text=SITE+route
                video_node=ET.SubElement(u,'{'+B['VIDEO_NS']+'}video')
                for key,k in [('thumbnail_loc','thumbnailUrl'),('title','name'),('description','description'),('player_loc','embedUrl'),('publication_date','uploadDate')]:put(video_node,key,v[k])
            cat=' data-category="'+e['category']+'"' if 'category' in e else ''
            card=f'<article class="episode-card" data-tone="violet"{cat}><a href="{route}"><div class="episode-art portrait-cover"><img src="{img}" loading="lazy" decoding="async" alt=""></div><div class="episode-caption"><h3 dir="auto">{escape(text)}</h3></div></a></article>'
            path=B['target'](B['to_route'](lang,'series/'+g))
            s=path.read_text()
            pattern=r'<article class="episode-card"[^>]*'
            if 'category' in e:
                pattern+='data-category="'+e['category']+'"'
            anchor=re.search(pattern,s[s.index('<main'):])
            assert anchor, (lang,g)
            pos=s.index('<main')+anchor.start()
            path.write_text(graph_update(s[:pos]+card+s[pos:],groups[g][lang]['episodes']))
    for lang in ['ar','en']:
        refresh_directory(lang,groups)
        catalog={e['video'][-11:]:e for z in groups.values() for e in z[lang]['episodes']}
        latest=sorted(catalog,key=lambda k:timestamps.get(k,meta['items'][k]['publishedAt']),reverse=True)[:4]
        page=B['target'](B['to_route'](lang,'play-app'));s=page.read_text()
        reels=''.join('<button class="v5-episode" type="button" data-v5-episode="'+('/'.join(e['route'].strip('/').split('/')[-2:]))+'"><span class="v5-episode-art"><img src="'+e['image']+'" loading="lazy" alt=""><span class="v5-play-circle">▶</span></span><strong dir="auto">'+escape(e['title'])+'</strong></button>' for e in map(catalog.get,latest))
        s=re.sub(r'(id="v5-latest".*?<div class="v5-episode-grid">).*?(</div>\s*</section>)',lambda m:m[1]+reels+m[2],s,count=1,flags=re.S)
        page.write_text(re.sub(r'\d+ (?=فيديو في المكتبة|videos in the library)',str(len(catalog))+' ',s))
        home=B['target'](B['to_route'](lang))
        s=B['enrich_home'](home.read_text(),lang,catalog,{'latest':latest})
        preview=iter(shorts['items'][:3])
        def tile(_):
            item=catalog[next(preview)['id']]
            return '<a class="shorts-preview-card" href="'+item['route']+'"><img loading="lazy" src="'+item['image']+'" alt=""><span dir="auto">'+escape(item['title'])+'</span></a>'
        s=re.sub('<a class="shorts-preview-card".*?</a>',tile,s,count=3,flags=re.S)
        home.write_text(re.sub(r'(?<=القصيرة \()\d+|\d+(?= Shorts)',str(len(shorts['items'])),s))
        p=B['target'](B['to_route'](lang,'shorts'))
        p.write_text(re.sub(r'\d+(?= Shorts| مقاطع| مقطع)',str(len(shorts['items'])),p.read_text()))
    B['public_sitemap'](urls)
    ET.register_namespace('video',B['VIDEO_NS']);ET.indent(maps)
    ET.ElementTree(maps).write('video-sitemap.xml',encoding='UTF-8',xml_declaration=True)
    meta['checkedOn']=shorts['checkedOn']=datetime.now(timezone.utc).date().isoformat()
    app["latest"]=latest
    save(APP,app);save(SHORT,shorts);save(META,meta);recount(images)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--feed',type=Path)
    args=parser.parse_args()
    update(args.feed.read_bytes() if args.feed else public_feed())

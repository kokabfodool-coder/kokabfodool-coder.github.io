#!/usr/bin/env python3
"""Enrich the static Pages build after generating the book catalogue.
Run on a clean checkout. Android assets, progress, consent and game logic are independent.
"""
from collections import defaultdict
from copy import deepcopy
import lesson_pages as lp
import episode_content
import html
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://kokabfodool.com"
PLAYER = "https://www.youtube-nocookie.com/embed/"
CSS = '/assets/search-pages.css?v=2'
XML = 'http://www.sitemaps.org/schemas/sitemap/0.9'
VID = 'http://www.google.com/schemas/sitemap-video/1.1'
ALT = 'http://www.w3.org/1999/xhtml'
STAMP = '<!-- public-search-20261230 -->'
LD = re.compile(r'(<script type="application/ld\+json">)(.*?)(</script>)', re.S)
ESC = html.escape
XML_LOC = '{' + XML + '}loc'
VS = '{' + VID + '}'
def read(p):
    return json.loads((ROOT / p).read_text(encoding='utf8'))

def dest(path):
    assert path.startswith('/') and path.endswith('/') and '..' not in path
    return ROOT / path.strip('/') / 'index.html'

def tr(english, ar, en):
    return en if english else ar

# Dates are for explicit editorial changes only. Never refresh dates on a routine build.
EDITORIAL_DATE = '2026-12-30'
INFO = {
 '/app/':('تحميل كوكب فضول لأندرويد | ألعاب حروف وأرقام للأطفال',
 'حمّل كوكب فضول مجانًا من Google Play. اكتشف 20 لعبة لتعلّم الحروف والأرقام والعلوم بالعربية والإنجليزية للأطفال من 3 إلى 10 سنوات، مع ألعاب تعمل دون إنترنت.'),
 '/en/app/':('Kokab Fodool for Android | Arabic & English Games for Kids',
 'Get Kokab Fodool free on Google Play. Explore 20 offline games in Arabic and English for ages 3–10, from letter sounds and counting to science.'),
 '/grown-ups/worksheets/':('أوراق عمل للأطفال للطباعة حسب العمر | كوكب فضول',
 'اختر ورقة عمل تناسب عمر طفلك من 3 إلى 10 سنوات. تصفّح تمارين الحروف والأرقام والقراءة والعلوم والرياضيات، ثم افتح الورقة واطبعها في البيت أو الصف.'),
 '/en/grown-ups/worksheets/':('Printable Arabic Worksheets by Age | Kokab Fodool',
 'Browse printable Arabic worksheets for ages 3 to 10. Choose an age group, then print activities for letters, numbers, reading, maths or science.'),
 '/learn/shop-addition/':('تعليم الجمع للأطفال بلعبة متجر المنزل | كوكب فضول',
 'علّم طفلك الجمع بنشاط منزلي بسيط. ضع أسعارًا صغيرة على كتاب وقلم ثم اجمعا النقاط على الإيصال وجرّبا لعبة متجر فضول.'),
 '/stories/batboota-rain-drop/':('بطبوطة وقطرة المطر | قصة قصيرة للأطفال عن الخوف والشجاعة',
 'اقرأ مع طفلك كيف تغلّبت بطبوطة على خوفها من المطر. قصة مصوّرة عن الأزهار وبرك الماء وقوس قزح، مع سؤال صغير للنقاش بعد الحكاية.'),
 '/stories/':('حكايات كوكب فضول | قصص عربية مصوّرة للأطفال قبل النوم',
 'اختر قصة عربية قصيرة لتقرأها مع طفلك قبل النوم. اكتشفوا حكايات عن الصداقة والشجاعة والطبيعة، وتصفّحوا الصور معًا.'),
 '/books/':('مكتبة كوكب فضول | كتب متاهات وألغاز للأطفال مع عينات مجانية',
 'تصفّح كتب أنشطة للأطفال في الغابة والمحيط والفضاء وعالم الديناصورات. شاهد الصفحات الداخلية وحمّل عيّنة مجانية للطباعة قبل اختيار الكتاب.'),
 '/en/books/':('Activity Books for Kids | Free Puzzle and Maze Samples',
 'Explore Kokab Fodool puzzle and maze books about jungles, oceans, dinosaurs and space. Preview the pages and print a free activity sample for your child.'),
}
FOCUS = {
 'dad-light':('الضاد','ضَ','ضَوْء','daad','اسمع صوت الضاد في كلمة ضَوْء، ثم اختر الصورة المناسبة وتدرّب على كتابة الحرف بورقة عمل قابلة للطباعة.'),
 'sheen-sun':('الشين','شَ','شَمْس','sheen','شاهد حرف الشين مع لُمعة، وانطق شَ مثل شَمْس. اختبر طفلك بسؤال مصوّر ثم اطبع ورقة حرف الشين للتدرّب على كتابته.'),
 'ghayn-cloud':('الغين','غَ','غَيْمَة','ghayn','تعلّم نطق حرف الغين بالفتحة في كلمة غَيْمَة. شاهد الفيديو، ثم جرّب السؤال المصوّر واطبع ورقة حرف الغين لطفلك.'),
}
REFRESH = {
 '/games/spot-differences/':('لعبة إيجاد الفروق بين صورتين للأطفال | 36 مستوى','قارن صورتين وابحث عن الخانات المختلفة في 36 مستوى متدرّجًا. جرّب مثال النجمة والصاروخ ثم العب مجانًا على الهاتف أو الكمبيوتر.'),
 '/games/english-abc/':('لعبة الحروف الإنجليزية للأطفال | طابق الحرف بالصورة','ابدأ بحرف A وكلمة Apple مع صورة التفاحة، ثم طابق الحروف الإنجليزية الكبيرة والصغيرة وكوّن كلمات من ثلاثة أحرف في لعبة مجانية.'),
 '/grown-ups/practice/arabic-letters/sheen/':('ورقة عمل حرف الشين PDF | تتبّع وكتابة ش للطباعة','نزّل ورقة الشين المجانية بمقاس A4 لتتبّع ش وكتابته. شاهد شَ مثل شَمْس وشُ مثل شُبّاك، ثم جرّب لعبة اكتشف الحرف مع طفلك.'),
 '/stories/layan-magic-clock/':('ليان وساعة الزمن العجيبة | قصة مصوّرة للأطفال','تجد ليان في ورشة جدّها ساعة توقف الزمن. اقرأ القصة المصوّرة مع طفلك ثم اختارا وقتًا للّعب وآخر للواجبات وجرّبا لعبة الساعة.'),
}
INFO.update(REFRESH)
for slug,(letter,sound,word,sheet,desc) in FOCUS.items():
    INFO['/series/arabic-letters/'+slug+'/']=(f'حرف {letter} للأطفال | {sound} مثل {word} مع فيديو وورقة عمل',desc)

def metadata(t, title, desc):
    assert 50<=len(desc)<=160, (title, len(desc))
    t=re.sub(r'<title>.*?</title>',lambda m:'<title>'+ESC(title)+'</title>',t,count=1,flags=re.S)
    def update(m):
        tag=m[0]
        key=re.search(r'(?:name|property)="([^"]+)"',tag)
        if not key: return tag
        k=key[1]
        if k in ('og:title','twitter:title'): v=title
        elif k in ('description','og:description','twitter:description'): v=desc
        else: return tag
        return re.sub(r'content="[^"]*"',lambda x:'content="'+ESC(v)+'"',tag,count=1)
    return re.sub(r'<meta\b[^>]*>',update,t)

def rich(t, path, cards, copy, vid, player, name, desc):
    def ld(m):
        data=json.loads(m[2])
        for obj in data['@graph']:
            typ=obj['@type']
            if typ=='ItemList':
                for i in obj.get('itemListElement',[]):
                    target=urlsplit(i.get('url','')).path
                    if target in cards: i['name']=cards[target]
            if copy and typ in ('WebPage','CollectionPage','LearningResource'):
                obj.update(name=copy[0],description=copy[1])
            if copy and typ=='BreadcrumbList' and obj.get('itemListElement'):
                last=obj['itemListElement'][-1]
                if last.get('item')==SITE+path: last['name']=name or copy[0].split(' | ')[0]
            if path in ('/app/','/en/app/') and 'SoftwareApplication' in typ:
                obj.pop('softwareVersion',None)
                obj['description']=copy[1]
                obj.update(url=SITE+path, **{'@id':SITE+path+'#android'})
                obj['offers']['url']=obj['downloadUrl']
                if path.startswith('/en/'): obj.update(name='Kokab Fodool', alternateName='كوكب فضول')
            if path in ('/app/','/en/app/') and typ=='WebPage':
                obj['mainEntity']={'@id':SITE+path+'#android'}
            if not vid: continue
            video={'@id':SITE+path+'#video'}
            if typ=='WebPage':
                obj.update(mainEntity=video,video=video,about={'@id':SITE+path+'#resource'})
            elif typ=='LearningResource':
                obj.update(video=video)
                goal=re.search(r'<section class="episode-objectives"><h2>.*?</h2><p>([^<]+)</p>',t)
                if goal:obj['teaches']=[html.unescape(goal[1])]
                if vid==lp.GUIDE:obj['audience']={'@type':'EducationalAudience','educationalRole':'parent'}
                ages=re.search(r'<p class="age-label">[^<]*?(\d+)(?: إلى |–)(\d+)',t)
                if ages:obj['typicalAgeRange']=ages[1]+'-'+ages[2]
            elif typ=='VideoObject':
                assert obj['embedUrl']==player, path
                obj.update(name=name,description=desc,mainEntityOfPage={'@id':SITE+path+'#page'})
                obj['@id']=video['@id']
        return m[1]+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+m[3]
    return LD.sub(ld,t)

def watch(t,path,ep,english,vid,title,desc,edited):
    assert re.fullmatch('[A-Za-z0-9_-]{11}',vid)
    cover=ep['image']
    assert re.fullmatch(r'/assets/[A-Za-z0-9_./-]+',cover) and '..' not in cover
    player=PLAYER+vid
    # Visible, first-party player cover. No DNS preconnect, third-party request or
    # autoplay on page load. The same embed URL is used in HTML, JSON-LD and XML.
    label=tr(english,'فتح مشغّل الفيديو','Load video player')
    direction,lang=('ltr','en') if english else ('rtl','ar')
    preview=(f'<!doctype html><html lang="{lang}" dir="{direction}" class="kf-preview"><head>'
             f'<meta charset="utf-8"><meta name="referrer" content="strict-origin-when-cross-origin">'
             f'<title>{ESC(title)}</title><link rel="stylesheet" href="{CSS}"></head>'
             f'<body><a data-open-player href="{player}" aria-label="{label}">'
             f'<img alt="{ESC(title)}" src="{cover}" fetchpriority="high">'
             '<span aria-hidden="true"></span></a></body></html>')
    frame=(f'<iframe data-watch-player title="{ESC(title)}" width="560" height="315" '
           f'referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" '
           f'allowfullscreen srcdoc="{ESC(preview)}" src="{player}"></iframe>')
    t,n=re.subn(r'(<div class="video-stage[^"]*" data-player>)\s*<a class="video-cover"[^>]*>.*?</a>\s*</div>',
                lambda m:m[1]+frame+'</div>',t,count=1,flags=re.S)
    assert n==1, ('player template changed',path)
    t,n=re.subn(r'frame-src (?:&#39;none&#39;|\x27none\x27)',"frame-src &#39;self&#39; "+PLAYER,t,count=1)
    assert n==1, ('unexpected player policy',path)
    t=t.replace('class="wrap lesson-shell"','class="wrap lesson-shell kf-watch"',1)
    t=t.replace('/assets/site.js?v=16','/assets/site.js?v=17')
    t=t.replace('max-image-preview:large','max-image-preview:large,max-video-preview:-1',1)
    t=re.sub(r'(<button [^>]*data-load-video="[^"]+"[^>]*data-video-title=")[^"]*(" hidden>)[^<]*</button>',
             lambda m:m[1]+ESC(title)+m[2]+label+'</button>',t,count=1)
    note=tr(english,'يُحمَّل مشغّل YouTube بعد اختيارك فقط. اضغط تشغيل للمشاهدة.','YouTube loads only when you choose the player. Press play to watch.')
    t=re.sub(r'<p class="video-note">.*?</p>',lambda m:'<p class="video-note">'+note+'</p>',t,count=1,flags=re.S)
    if edited:
        t=re.sub(r'<h1\b[^>]*>.*?</h1>',lambda m:'<h1>'+ESC(title)+'</h1>',t,count=1,flags=re.S)
        t,n=re.subn(r'(<!-- /learning-episode-objectives -->)\s*<p dir="auto">.*?</p>\s*<p>[^<]*</p>',
                    lambda m:m[1]+'<p>'+ESC(desc)+'</p>',t,count=1,flags=re.S)
        assert n==1,path
    return t

def links(catalog,by_video,paths):
    out=defaultdict(dict)
    def add(p,target,name):
        assert p in paths and target in paths and target!=p,(p,target)
        out[p][target]=name
    for english in (False,True):
        lang='en' if english else 'ar'
        prefix='/en' if english else ''
        def both(a,b,ar,en):
            add(prefix+a,prefix+b,tr(english,ar,en))
        for path in ('/learn/','/learn/arabic-letters/','/learn/early-math/','/learn/parent-blog/','/app/'):
            both(path,'/grown-ups/worksheets/','أوراق عمل للطباعة حسب العمر','Printable worksheets by age')
        for path in ('/learn/early-math/','/games/fudool-shop/'):
            both(path,'/learn/shop-addition/','علّم طفلك الجمع بلعبة متجر المنزل','Practise addition with a pretend shop')
        both('/learn/shop-addition/','/games/fudool-shop/','جرّب لعبة متجر فضول','Play Fudool Shop')
        both('/learn/shop-addition/','/grown-ups/practice/arabic-numbers/','أوراق الأرقام العربية','Arabic number worksheets')
        for vid,parents,ar,en in [
          ('3eBHHhFL1iU',['/grown-ups/practice/arabic-letters/thaa/','/learn/arabic-vowels/','/learn/short-vowels/'],'حرف الثاء بالضمة مع لُمعة','Thaa with damma and Lumaa'),
          ('jnLBh1i9VrA',['/learn/simple-science/','/games/space-journey/'],'لماذا لا نشعر بدوران الأرض؟','Why can’t we feel Earth spinning?')]:
            if (lang,vid) in by_video:
                for p in parents: add(prefix+p,by_video[lang,vid],tr(english,ar,en))
        for slug,(letter,_,_,sheet,_) in FOCUS.items():
            both('/grown-ups/practice/arabic-letters/'+sheet+'/','/series/arabic-letters/'+slug+'/',
                 'شاهد حلقة حرف '+letter,'Watch the '+sheet.capitalize()+' episode')
        both('/app/','/games/letter-hunt/','جرّب لعبة اكتشف الحرف','Try the Arabic letter hunt')
        both('/app/','/games/counting/','جرّب لعبة العد','Try the counting game')
        both('/games/','/books/','كتب ألغاز للأطفال مع عينات للطباعة','Puzzle books with free printable samples')
        both('/learn/','/books/','اختر كتاب أنشطة لطفلك','Choose an activity book')
        both('/books/','/grown-ups/worksheets/','المزيد من أوراق العمل','More printables')
        for book in catalog['books']:
            route=book[lang]
            mapping={
              '72-jungle-puzzle-missions':('/series/guess/','خمّن مع فضول','Guess with Fodool'),
              '72-dinosaur-puzzle-missions':('/learn/differences/','تدريب على اكتشاف الفروق','Practise spotting differences'),
              '72-ocean-puzzle-missions':('/series/guess/three-hearts/','أي حيوان له ثلاثة قلوب؟','Which animal has three hearts?'),
              '72-space-maze-missions':('/learn/robot-steps/','نشاط للاتجاهات والخطوات','Practise directions and steps'),
            }
            topic,ar,en=mapping.get(book['id'],('/learn/parent-blog/','أنشطة للأهل','Family activities'))
            add(prefix+topic,route,tr(english,'كتاب ','')+book['title'][lang]+tr(english,' • عينة مجانية',' • Free sample'))
            add(route,prefix+topic,tr(english,ar,en))
            add(route,prefix+'/grown-ups/worksheets/',tr(english,'أوراق عمل حسب العمر','Worksheets by age'))
    for p in ('/learn/simple-science/','/learn/sequence-story/','/series/short-stories/','/learn/shadow/'):
        add(p,'/stories/batboota-rain-drop/','قصة بطبوطة وقطرة المطر')
    for p in ('/learn/parent-blog/','/series/short-stories/','/learn/sequence-story/','/books/','/grown-ups/'):
        add(p,'/stories/','قصص مصوّرة للقراءة مع طفلك')
    add('/stories/','/learn/sequence-story/','نشاط لترتيب أحداث القصة')
    add('/stories/batboota-rain-drop/','/learn/sequence-story/','رتّب أحداث القصة مع طفلك')
    add('/stories/batboota-rain-drop/','/learn/simple-science/','اكتشف تجارب العلوم للأطفال')
    add('/stories/robo-little-seed/','/learn/simple-science/','تجارب علمية بسيطة')
    add('/stories/fudool-garden-mystery/','/series/guess/','خمّن مع فضول')
    add('/stories/sunken-city-secrets/','/series/guess/three-hearts/','اكتشف كائنات المحيط')
    add('/learn/simple-science/','/stories/robo-little-seed/','قصة روبو والبذرة الصغيرة')
    add('/learn/daily-routine/','/stories/layan-magic-clock/','قصة ليان والساعة السحرية')
    stories={
      'layan-magic-clock':('ليان وساعة الزمن العجيبة','learn/read-clock','games/lumaa-clock'),
      'clean-energy-city':('رحلة إلى مدينة الطاقة النظيفة','learn/simple-science','games/planet-engineer'),
      'fox-friendship-lantern':('الثعلب وفانوس الصداقة','series/short-stories','learn/sequence-story'),
      'fudool-garden-mystery':('فضّول وسرّ الحديقة','series/guess','games/spot-differences'),
      'fudool-sealed-letter':('فضّول والرسالة المغلقة','learn/build-words','games/word-factory'),
      'lumaa-colorful-breakfast':('لمعة ووجبة الألوان','games/healthy-hero','learn/daily-routine'),
      'mishaal-mysterious-news':('مشعال والخبر الغامض','series/mishal','learn/sequence-story'),
      'mishal-blue-balloon':('مشعال والبالون الأزرق','series/mishal','games/world-mishaal'),
      'robo-block-tower':('روبو وبرج المكعبات','learn/robot-steps','games/code-robo'),
      'robo-little-seed':('روبو والبذرة الصغيرة','series/robo','learn/simple-science'),
      'sunken-city-secrets':('أسرار المدينة الغارقة','series/guess/three-hearts','books/72-ocean-puzzle-missions'),
      'batboota-rain-drop':('بطبوطة وقطرة المطر','learn/simple-science','series/short-stories'),
    }
    for key,(title,first,second) in stories.items():
        route='/stories/'+key+'/'
        for target in (first,second):
            add('/'+target+'/',route,'قصة '+title)
            label=html.unescape(re.search(r'<h1[^>]*>(.*?)</h1>',dest('/'+target+'/').read_text(),re.S)[1])
            add(route,'/'+target+'/',re.sub('<[^>]+>','',label).strip())
    for prefix in ('','/en'):
        en=bool(prefix)
        for book in catalog['books']:
            target=book['en' if en else 'ar']
            similar={'72-space-maze-missions':'space-journey','72-ocean-puzzle-missions':'spot-differences',
                      '72-dinosaur-puzzle-missions':'puzzle','72-jungle-puzzle-missions':'memory'}.get(book['id'])
            if similar:
                game=prefix+'/games/'+similar+'/'
                add(game,target,tr(en,'عيّنة للطباعة من ','Printable sample from ')+book['title']['en' if en else 'ar'])
                add(target,game,tr(en,'جرّب لعبة مرتبطة بالكتاب','Try a related game'))
        for game,sheet in [('english-abc','english-letters/a'),('letter-hunt','arabic-letters/sheen'),('counting','arabic-numbers/5')]:
            add(prefix+'/games/'+game+'/',prefix+'/grown-ups/practice/'+sheet+'/',
                tr(en,'جرّب ورقة عمل للطباعة','Try a printable worksheet'))
    return out

def page_links(t,path,targets):
    already={html.unescape(u) for u in re.findall(r'<a\b[^>]*?href="([^"]+)"',t)}
    children=''.join(f'<a href="{k}">{ESC(v)}</a>' for k,v in targets.items() if k not in already)
    if children:
        heading=tr(path.startswith('/en/'),'أنشطة مرتبطة','Related activities')
        if path=='/stories/batboota-rain-drop/':
            heading='ماذا ساعد بطبوطة على تجاوز خوفها؟'
        block=f'<section class="kf-next"><h2>{heading}</h2><div>{children}</div></section>'
        t=t.replace('</main>',block+'</main>',1)
    return t

def update_card(m, labels):
    if m[1] in labels and 'shorts-preview-card' in m[0]:
        return re.sub(r'(<span dir="auto">).*?(</span>)',lambda h:h[1]+ESC(labels[m[1]])+h[2],m[0],count=1,flags=re.S)
    return re.sub(r'(<h3\b[^>]*>).*?(</h3>)', lambda h:h[1]+ESC(labels[m[1]])+h[2],
                  m[0],count=1,flags=re.S) if m[1] in labels else m[0]

def write_map(m,name):
    ET.register_namespace('',XML)
    ET.register_namespace('xhtml',ALT)
    ET.register_namespace('video',VID)
    ET.indent(m,space='  ')
    (ROOT/name).write_text(ET.tostring(m,encoding='utf-8',xml_declaration=True).decode()+'\n')

def main():
    page_map=ET.parse(ROOT/'sitemap.xml').getroot()
    refs={node.findtext(XML_LOC).removeprefix(SITE):node for node in page_map}
    assert len(refs)==len(page_map)
    if STAMP in dest('/').read_text(): raise RuntimeError('Use a fresh checkout for the Pages build')
    catalog=read('assets/app-learning-v5.json')
    verified=read('scripts/youtube-public.json')
    active=verified.get('childDirectedDesignationVerified') is True
    edited=read('scripts/search-episodes.json')
    lessons=lp.Lessons(catalog,verified,edited,read('scripts/lesson-notes.json'))
    media,labels,by_id={},{},{}
    for series in catalog['series']:
        for lang in ('ar','en'):
            offset=2 if lang=='en' else 0
            for ep in series[lang]['episodes']:
                k=ep['route']
                vid=ep['video'][-11:]
                assert k in refs and k not in media
                media[k]=ep
                by_id[lang,vid]=k
                if vid in edited:
                    title,desc=edited[vid][offset:offset+2]
                    labels[k]=title
                    INFO[k]=(title+tr(lang=='en',' | كوكب فضول',' | Kokab Fodool'),desc)
    cross=links(read('books/catalog.json'),by_id,refs)
    lessons.link(cross,refs,labels)
    # Localize the public short-video cards, too. Never rewrite the app sync manifest in a Pages build.
    shorts=read('assets/shorts-catalog.json')
    for item in shorts['items']:
        if item['id'] in edited:item['title'],item['en']=edited[item['id']][::2]
    (ROOT/'assets/shorts-catalog.json').write_text(json.dumps(shorts,ensure_ascii=False,indent=2)+'\n')
    videos={}
    if active:
        vmap=ET.parse(ROOT/'video-sitemap.xml').getroot()
        original={node.findtext(XML_LOC).removeprefix(SITE):node for node in vmap}
        assert original
    changed=set()
    for path,ref in refs.items():
        f=dest(path)
        t=old=f.read_text(encoding='utf8')
        english=path.startswith('/en/')
        copy=INFO.get(path)
        ep=media.get(path)
        vid=player=name=desc=None
        if path in ('/','/en/'):
            prefix='/en' if english else ''
            t=t.replace('href="'+prefix+'/grown-ups/#printable-practice"','href="'+prefix+'/grown-ups/worksheets/"',1)
            assert 'href="'+prefix+'/grown-ups/worksheets/"' in t
        if path=='/en/':
            t=t.replace('A little world.<br/><span>Big discoveries!</span>','Play Arabic and English games <br><span>for kids ages 3–10</span>',1)
        if path in ('/app/','/en/app/'):
            t=t.replace('/assets/app-release-info.js?v=7','/assets/app-release-info.js?v=8')
            heading=tr(english,'تحميل كوكب فضول لأندرويد','Download Kokab Fodool for Android')
            lead=tr(english,'20 لعبة تعليمية مجانية بالعربية والإنجليزية للأطفال من 3 إلى 10 سنوات. جرّب الحروف والعدّ والعلوم حتى دون اتصال بالإنترنت.',
                '20 free Arabic and English learning games for ages 3–10. Practise letters, numbers and science offline.')
            t=re.sub(r'<h1>.*?</h1><p>.*?</p>',lambda m:'<h1>'+heading+'</h1><p>'+lead+'</p>',t,count=1,flags=re.S)
        if ep and active:
            vid=ep['video'][-11:]
            assert verified['items'][vid].get('embeddable') is not False, path
            player=PLAYER+vid
            name=labels.get(path,ep['title'])
            if copy: desc=copy[1]
            else:
                desc=html.unescape(re.search(r'<meta name="description" content="([^"]+)"',t)[1])
            if path in INFO and path not in labels: name=copy[0].split(' مع فيديو')[0]
            t=watch(t,path,ep,english,vid,name,desc,vid in edited)
            t=lessons.render(t,path,vid,name,vid in edited)
            if path in original or (english and path[3:] in original):
                src=original[path[3:] if english else path]
                node=deepcopy(src)
                node.find(XML_LOC).text=SITE+path
                video=node.find(VS+'video')
                assert video.findtext(VS+'player_loc')==player
                video.find(VS+'title').text=name[:100]
                video.find(VS+'description').text=desc
                videos[path]=node
        if copy: t=metadata(t,*copy)
        if vid or re.fullmatch(r'/(?:en/)?games/[^/]+/',path) or re.fullmatch(r'/(?:en/)?grown-ups/practice/[^/]+/[^/]+/',path):
            t=lp.family_action(t,path,vid)
        if path in cross and '/grown-ups/practice/' in path:
            for target,caption in cross[path].items():
                t=re.sub(r'(<a [^>]*href="'+re.escape(target)+r'"[^>]*>)(?:الحلقة المرتبطة|Related episode)(?=<span|</a>)',
                         lambda m:m[1]+ESC(caption),t)
        t=lp.example(t,path)
        if path in cross: t=page_links(t,path,cross[path])
        if '/series/' in t and ('episode-caption' in t or 'video-' in t):
            t=re.sub(r'<a\b[^>]*?href="(/(?:en/)?series/[^/"]+/[^/"]+/)"[^>]*>.*?</a>',
                     lambda m:update_card(m,labels),t,flags=re.S)
        if t!=old or (ep and active) or (path.startswith(('/series/','/en/series/')) and not ep):
            t=rich(t,path,labels,copy,vid,player,name,desc)
        if t==old: continue
        if any(mark in t for mark in ('kf-watch','kf-next','kf-family','kf-sample')):
            t=t.replace('</head>',f'<link rel="stylesheet" href="{CSS}">\n</head>',1)
        t=t.replace('</head>',STAMP+'\n</head>',1)
        assert STAMP in t
        f.write_text(t, encoding='utf8')
        changed.add(path)
        # Derived dates change only for a new lesson or an actual revision of a page.
        date=lessons.dates.get(path)
        if not date and (path in cross or path in REFRESH or 'kf-family' in t or path in ('/en/','/')):
            date=lp.RELEASE
        if not date and path in INFO:date=EDITORIAL_DATE
        if date:
            mod=ref.find('{'+XML+'}lastmod')
            if mod is None:
                mod=ET.Element('{'+XML+'}lastmod')
                ref.insert(1,mod)
            mod.text=max(date,mod.text or '')
    if active:
        assert all(x in videos for x in original)
        assert len(videos)==len(media), (len(videos),len(media))
        vmap[:]=[videos[k] for k in sorted(videos)]
        write_map(vmap,'video-sitemap.xml')
    write_map(page_map,'sitemap.xml')
    for page,targets in cross.items():
        text=dest(page).read_text()
        assert all('href="'+k+'"' in text for k in targets),page
    for path,title in labels.items():
        listing=path.rsplit('/',2)[0]+'/'
        assert ESC(title) in dest(listing).read_text(),(path,title)
    if active:
        for path,episode in media.items():
            text=dest(path).read_text()
            assert text.count('class="kf-task"')==1 and 'data-watch-player' in text,path
            assert ('data-lesson-sheet' in text) != ('data-print hidden' in text),path
            if path.startswith('/en/'):
                assert re.search('[A-Za-z]{2}',videos[path].findtext(VS+'video/'+VS+'title')),path
    episode_content.export(ROOT/'assets')
    print('Search build:',len(changed),'pages,',len(labels),'localized episode titles,',len(videos),'video entries')
if __name__=='__main__': main()

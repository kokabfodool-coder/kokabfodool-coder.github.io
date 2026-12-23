#!/usr/bin/env python3
"""Generate crawlable bilingual book pages and sitemap entries from books/catalog.json."""
from __future__ import annotations
import argparse
import html
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://kokabfodool.com'
SITEMAP_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'
XHTML_NS = 'http://www.w3.org/1999/xhtml'
ET.register_namespace('', SITEMAP_NS)
ET.register_namespace('xhtml', XHTML_NS)


def esc(value):
    return html.escape(str(value), quote=True)


def loc(obj, lang):
    return obj[lang]


def route_file(url):
    path = ROOT / url.strip('/')
    return path / 'index.html' if url.endswith('/') else path


def validate(catalog):
    assert catalog.get('schemaVersion') == 2, 'Expected schemaVersion 2'
    books = catalog.get('books')
    categories = catalog.get('categories')
    assert isinstance(books, list) and isinstance(categories, dict)
    assert books, 'The public library must contain at least one book'
    ids = set()
    for b in books:
        assert re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', b['id'])
        assert b['id'] not in ids, f'Duplicate book id: {b["id"]}'
        ids.add(b['id'])
        for field in ('title', 'subtitle', 'description'):
            assert all(isinstance(b[field].get(lang), str) and b[field][lang].strip() for lang in ('ar', 'en')), (b['id'], field)
        assert b['language'] in ('ar', 'en')
        assert isinstance(b['minimumAge'], int) and isinstance(b['maximumAge'], int) and 0 <= b['minimumAge'] <= b['maximumAge'] <= 18
        assert isinstance(b['pages'], int) and b['pages'] > 0
        assert b['format'] in ('paperback', 'hardcover', 'ebook')
        assert set(b['categories']) and set(b['categories']) <= set(categories), b['id']
        assert all(set(categories[c]) >= {'ar', 'en'} for c in b['categories'])
        assert b['status'] in ('coming-soon', 'available')
        if b['status'] == 'coming-soon':
            assert b.get('asin') is None and b.get('amazonUrl') is None, b['id']
        else:
            asin = b.get('asin') or ''
            u = urlsplit(b.get('amazonUrl') or '')
            assert re.fullmatch(r'[A-Z0-9]{10}', asin), b['id']
            assert u.scheme == 'https' and u.hostname in {'www.amazon.com','www.amazon.co.uk','www.amazon.ca','www.amazon.com.au','www.amazon.de','www.amazon.fr','www.amazon.ae','www.amazon.sa'}
            assert not u.username and not u.password and not u.port and u.path == '/dp/' + asin and not u.query and not u.fragment, b['id']
        expected_ar = f'/books/{b["id"]}/'
        expected_en = f'/en/books/{b["id"]}/'
        assert b['ar'] == expected_ar and b['en'] == expected_en, b['id']
        for asset in (b['cover'], b['sample'], *(p['image'] for p in b['previews'])):
            assert asset.startswith('/books/' + b['id'] + '/') and '..' not in asset.split('/'), (b['id'], asset)
            assert (ROOT / asset.lstrip('/')).is_file(), (b['id'], asset)
        assert b['sample'].endswith('/sample.pdf') and 1 <= b['samplePages'] <= 12
        assert 1 <= len(b['previews']) <= 8 and len(b['highlights']) <= 8
        for item in [*b['previews'], *b['highlights']]:
            if 'title' in item:
                assert all(item['title'].get(x) for x in ('ar','en'))
            if 'alt' in item:
                assert all(item['alt'].get(x) for x in ('ar','en'))
            if 'ar' in item:
                assert item['ar'] and item['en']
    return books, categories


def page_head(lang, title, description, canonical, image, page_type='website', jsonld=None):
    # Use a complete introductory sentence for long snippets. Keep the full page copy.
    if len(description) > 160:
        end = description.rfind('. ', 0, 161)
        if end >= 49:
            description = description[:end + 1]
    alternate = canonical.removeprefix(SITE)
    ar = alternate.removeprefix('/en') if alternate.startswith('/en/') else alternate
    en = '/en' + ar
    graph = ''
    if jsonld is not None:
        payload = json.dumps(jsonld, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        graph = f'<script type="application/ld+json">{payload}</script>'
    return f'''<!doctype html>
<html lang="{lang}" dir="{'ltr' if lang == 'en' else 'rtl'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f8f6ff"><meta name="referrer" content="strict-origin-when-cross-origin"><meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self' data:; frame-src 'none'"><meta name="robots" content="index,follow,max-image-preview:large">
<title>{esc(title)}</title><meta name="description" content="{esc(description)}">
<link rel="canonical" href="{esc(canonical)}"><link rel="alternate" hreflang="ar" href="{SITE}{esc(ar)}"><link rel="alternate" hreflang="en" href="{SITE}{esc(en)}"><link rel="alternate" hreflang="x-default" href="{SITE}{esc(ar)}">
<meta property="og:site_name" content="{'Kokab Fodool' if lang == 'en' else 'كوكب فضول'}"><meta property="og:type" content="{page_type}"><meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(description)}"><meta property="og:url" content="{esc(canonical)}"><meta property="og:image" content="{SITE}{esc(image)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{esc(title)}"><meta name="twitter:description" content="{esc(description)}"><meta name="twitter:image" content="{SITE}{esc(image)}">
<link rel="icon" type="image/webp" href="/assets/brand.webp"><link rel="stylesheet" href="/assets/site.css?v=16"><link rel="stylesheet" href="/books/library.css?v=2">{graph}<script defer src="/books/library.js?v=5"></script>
</head>'''


def header(lang, book=None):
    en = lang == 'en'
    home = '/en/' if en else '/'
    grown = '/en/grown-ups/' if en else '/grown-ups/'
    library = '/en/books/' if en else '/books/'
    other = (book['ar'] if book else '/books/') if en else (book['en'] if book else '/en/books/')
    if en:
        brand, parents, lib, other_label, nav = 'Kokab Fodool', 'For parents', 'Book library', 'العربية', 'Main navigation'
        skip, home_label, crumb_lib = 'Skip to content', 'Home', 'Book library'
    else:
        brand, parents, lib, other_label, nav = 'كوكب فضول', 'للأهالي', 'مكتبة الكتب', 'English', 'التنقل الرئيسي'
        skip, home_label, crumb_lib = 'تخطَّ إلى المحتوى', 'الرئيسية', 'مكتبة الكتب'
    switch_attrs = ' hreflang="ar" lang="ar"' if en else ' hreflang="en" lang="en"'
    return f'''<body class="books-page"><a class="skip" href="#main">{skip}</a>
<header class="books-head"><div class="wrap"><a class="wordmark" href="{home}"><img src="/assets/brand.webp" width="44" height="44" alt=""><span>{brand}</span></a><nav aria-label="{nav}"><a href="{grown}">{parents}</a><a href="{library}">{lib}</a><a href="{other}"{switch_attrs}>{other_label}</a></nav></div></header>'''


def status_text(lang):
    return 'Coming soon on Amazon' if lang == 'en' else 'قريبًا على أمازون'


def library_page(lang, books, categories):
    en = lang == 'en'
    route = '/en/books/' if en else '/books/'
    title = 'Kokab Fodool Books | Children’s Activity Books' if en else 'مكتبة كتب كوكب فضول | كتب أنشطة للأطفال'
    description = ('Explore children’s activity books, real page previews and free printable samples from Kokab Fodool.' if en else 'تصفّح كتب أنشطة كوكب فضول للأطفال، وشاهد الصفحات الداخلية وحمّل عينات مجانية للطباعة.')
    first = books[0]
    home_label = 'Home' if en else 'الرئيسية'
    crumb = 'Book library' if en else 'مكتبة الكتب'
    h1 = 'The Kokab Fodool book library' if en else 'مكتبة كتب كوكب فضول'
    intro = ('Screen-free learning adventures for families. Browse real previews, filter by age and topic, and try a free sample.' if en else 'مغامرات تعليمية بعيدًا عن الشاشة. تصفّح معاينات حقيقية، وصفِّ الكتب حسب العمر والنوع واللغة، وجرّب عينة مجانية.')
    heading = 'Browse books' if en else 'تصفّح الكتب'
    search_label = 'Search books' if en else 'ابحث في الكتب'
    age_label = 'Age' if en else 'العمر'
    type_label = 'Topic' if en else 'النوع'
    language_label = 'Book language' if en else 'لغة الكتاب'
    all_label = 'All' if en else 'الكل'
    ages = [('3-5','Ages 3–5' if en else '3–5 سنوات'),('6-8','Ages 6–8' if en else '6–8 سنوات'),('9-12','Ages 9–12' if en else '9–12 سنة'),('13-18','Ages 13+' if en else '13 سنة فأكثر')]
    options = ''.join(f'<option value="{code}">{label}</option>' for code,label in ages)
    cat_opts = ''.join(f'<option value="{esc(cid)}">{esc(labels[lang])}</option>' for cid,labels in sorted(categories.items()))
    langs = sorted({b['language'] for b in books})
    lang_opts = ''.join(f'<option value="{x}">{("English" if x == "en" else "Arabic") if en else ("الإنجليزية" if x == "en" else "العربية")}</option>' for x in langs)
    cards=[]
    for b in books:
        path = b[lang]
        book_title=loc(b['title'],lang)
        alt=loc(b.get('coverAlt', b['title']),lang)
        age=(f"ages {b['minimumAge']}–{b['maximumAge']}" if en else f"{b['minimumAge']}–{b['maximumAge']} سنوات")
        language=('English' if b['language']=='en' else 'Arabic') if en else ('بالإنجليزية' if b['language']=='en' else 'بالعربية')
        page_text=f"{b['pages']} pages" if en else f"{b['pages']} صفحة"
        cat_ids=' '.join(b['categories'])
        searchable=' '.join([book_title,loc(b['title'],'en'),loc(b['title'],'ar'),loc(b['subtitle'],lang),loc(b['description'],lang),*(categories[c][lang] for c in b['categories'])])
        buy_label='View on Amazon' if en else 'عرض على أمازون'
        preview_label='Preview book' if en else 'معاينة الكتاب'
        cards.append(f'''<article class="book-card" data-book-id="{esc(b['id'])}" data-search="{esc(searchable)}" data-language="{esc(b['language'])}" data-categories="{esc(cat_ids)}" data-min-age="{b['minimumAge']}" data-max-age="{b['maximumAge']}"><a class="book-card-cover" href="{path}"><img src="{esc(b['cover'])}" width="796" height="1030" alt="{esc(alt)}" loading="lazy"></a><div><span class="book-status" data-book-status>{status_text(lang)}</span><h3>{esc(book_title)}</h3><p class="book-card-description">{esc(loc(b['description'],lang))}</p><p class="book-card-meta">{esc(age)} · {esc(page_text)} · {esc(language)}</p><div class="book-actions"><a class="button button-primary" href="{path}">{preview_label}</a><a class="button book-buy" data-book-buy hidden target="_blank" rel="noopener noreferrer">{buy_label}</a></div></div></article>''')
    schema={'@context':'https://schema.org','@graph':[
      {'@type':'WebPage','@id':SITE+route+'#page','url':SITE+route,'name':title,'description':description,'inLanguage':lang,'breadcrumb':{'@id':SITE+route+'#breadcrumbs'}},
      {'@type':'BreadcrumbList','@id':SITE+route+'#breadcrumbs','itemListElement':[{'@type':'ListItem','position':1,'name':home_label,'item':SITE+('/en/' if en else '/')},{'@type':'ListItem','position':2,'name':crumb,'item':SITE+route}]},
      {'@type':'ItemList','@id':SITE+route+'#book-list','itemListElement':[{'@type':'ListItem','position':i,'url':SITE+b[lang]} for i,b in enumerate(books,1)]}
    ]}
    main=f'''<main class="wrap books-main" id="main" tabindex="-1"><nav class="books-breadcrumb" aria-label="{'Breadcrumb' if en else 'مسار الصفحة'}"><a href="{'/en/' if en else '/'}">{home_label}</a><span aria-hidden="true">/</span><span aria-current="page">{crumb}</span></nav>
<section class="books-hero books-hero-library"><div><p class="book-label">{'For parents and teachers' if en else 'للأهل والمعلمين'}</p><h1>{h1}</h1><p>{intro}</p><div class="book-actions"><a class="book-cta" href="#catalog">{heading}</a></div></div><a href="{first[lang]}" aria-label="{esc(loc(first['title'],lang))}"><img class="books-cover" src="{esc(first['cover'])}" width="796" height="1030" alt="{esc(loc(first.get('coverAlt',first['title']),lang))}" fetchpriority="high"></a></section>
<section class="books-section" id="catalog"><h2>{heading}</h2><p>{'Find a good fit for your family. The full book stays with its publisher; only previews and short free samples are offered here.' if en else 'اختر ما يناسب طفلك. يبقى الكتاب الكامل لدى ناشره؛ ونوفّر هنا معاينات وعينات مجانية قصيرة فقط.'}</p><form class="book-filters" data-book-filters role="search"><label><span>{search_label}</span><input type="search" data-book-search placeholder="{'Title, topic or activity' if en else 'عنوان أو موضوع أو نشاط'}" autocomplete="off"></label><label><span>{age_label}</span><select data-filter-age><option value="">{all_label}</option>{options}</select></label><label><span>{type_label}</span><select data-filter-category><option value="">{all_label}</option>{cat_opts}</select></label><label><span>{language_label}</span><select data-filter-language><option value="">{all_label}</option>{lang_opts}</select></label></form><p class="book-results" data-book-results aria-live="polite"></p><div class="book-grid" data-book-grid>{''.join(cards)}</div><p class="book-empty" data-book-empty hidden>{'No books match these filters yet.' if en else 'لا توجد كتب تطابق خيارات البحث حاليًا.'}</p></section></main>'''
    footer=f'''<footer class="books-footer"><div class="wrap"><span>© 2026 {'Kokab Fodool' if en else 'كوكب فضول'}</span><nav aria-label="{'Site links' if en else 'روابط الموقع'}"><a href="{'/en/grown-ups/' if en else '/grown-ups/'}">{'For parents' if en else 'للأهالي'}</a> · <a href="{'/en/privacy/' if en else '/privacy/'}">{'Privacy' if en else 'الخصوصية'}</a> · <a href="{'/en/' if en else '/'}">{home_label}</a></nav></div></footer></body></html>'''
    return page_head(lang,title,description,SITE+route,first['cover'],jsonld=schema)+'\n'+header(lang)+'\n'+main+footer+'\n'


def detail_page(lang, b, categories):
    en=lang=='en'; route=b[lang]; canonical=SITE+route
    title=loc(b['title'],lang)
    heading=f"{title} | {'Kokab Fodool Books' if en else 'كوكب فضول'}"
    description=loc(b['description'],lang)
    parent_label='For parents and teachers' if en else 'للأهل والمعلمين'
    status=status_text(lang)
    book_lang=('English' if b['language']=='en' else 'Arabic') if en else ('بالإنجليزية' if b['language']=='en' else 'بالعربية')
    age=(f"Ages {b['minimumAge']}–{b['maximumAge']}" if en else f"{b['minimumAge']}–{b['maximumAge']} سنوات")
    pages=(f"{b['pages']} pages" if en else f"{b['pages']} صفحة")
    fmt={'paperback':('Paperback','كتاب ورقي'),'hardcover':('Hardcover','غلاف مقوّى'),'ebook':('E-book','كتاب إلكتروني')}[b['format']][0 if en else 1]
    sample_label=('Download free sample' if en else 'تحميل العينة المجانية')
    sample_note=(f"Free sample · {b['samplePages']} pages · PDF" if en else f"عينة مجانية · {b['samplePages']} صفحات · PDF")
    previews=[]
    for p in b['previews']:
        previews.append(f'<figure><a href="{esc(b["sample"])}" download aria-label="{sample_label}"><img src="{esc(p["image"])}" loading="lazy" alt="{esc(loc(p["alt"],lang))}"></a><figcaption>{esc(loc(p["title"],lang))}</figcaption></figure>')
    facts=''.join(f'<li>{esc(categories[c][lang])}</li>' for c in b['categories'])
    features=''.join(f'<li>{esc(loc(x,lang))}</li>' for x in b['highlights'])
    buy=('View on Amazon' if en else 'عرض الكتاب على أمازون')
    avail_note=('The Amazon link will appear here when the book is available.' if en else 'سيظهر رابط الشراء هنا عند توفّر الكتاب على أمازون.')
    crumb_home='Home' if en else 'الرئيسية'; crumb_library='Book library' if en else 'مكتبة الكتب'
    parent_tip = esc(loc(b['parentTip'], lang)) if b.get('parentTip') else None
    sample_description=('Try a short selection of real pages. Only this free sample is offered here; the complete book is not hosted on this site.' if en else 'جرّب عينة قصيرة من الصفحات الحقيقية. المتاح هنا هذه العينة المجانية فقط؛ ولا يستضيف الموقع الكتاب الكامل.')
    schema={'@context':'https://schema.org','@graph':[
      {'@type':'WebPage','@id':canonical+'#page','url':canonical,'name':heading,'description':description,'inLanguage':lang,'breadcrumb':{'@id':canonical+'#breadcrumbs'}},
      {'@type':'BreadcrumbList','@id':canonical+'#breadcrumbs','itemListElement':[{'@type':'ListItem','position':1,'name':crumb_home,'item':SITE+('/en/' if en else '/')},{'@type':'ListItem','position':2,'name':crumb_library,'item':SITE+('/en/books/' if en else '/books/')},{'@type':'ListItem','position':3,'name':title,'item':canonical}]},
      {'@type':'Book','@id':canonical+'#book','name':loc(b['title'],'en'),'alternateName':loc(b['title'],'ar'),'description':description,'inLanguage':b['language'],'numberOfPages':b['pages'],'bookFormat':'https://schema.org/'+{'paperback':'Paperback','hardcover':'Hardcover','ebook':'EBook'}[b['format']],'publisher':{'@type':'Organization','name':'Kokab Fodool'},'audience':{'@type':'PeopleAudience','suggestedMinAge':b['minimumAge'],'suggestedMaxAge':b['maximumAge']},'image':SITE+b['cover'],'url':canonical}
    ]}
    main=f'''<main class="wrap books-main" id="main" tabindex="-1"><nav class="books-breadcrumb" aria-label="{'Breadcrumb' if en else 'مسار الصفحة'}"><a href="{'/en/' if en else '/'}">{crumb_home}</a><span aria-hidden="true">/</span><a href="{'/en/books/' if en else '/books/'}">{crumb_library}</a><span aria-hidden="true">/</span><span aria-current="page">{esc(title)}</span></nav><article data-book-id="{esc(b['id'])}"><section class="books-hero"><div><span class="book-status" data-book-status>{status}</span><h1>{esc(title)}</h1><p class="book-label">{esc(loc(b['subtitle'],lang))}</p><p>{esc(description)}</p><ul class="book-meta"><li>{age}</li><li>{book_lang}</li><li>{pages}</li><li>{fmt}</li>{facts}</ul><div class="book-actions"><a class="book-cta" href="{esc(b['sample'])}" download>{sample_note}</a><a class="book-cta book-buy sample-cta" data-book-buy hidden target="_blank" rel="noopener noreferrer">{buy}</a></div><p data-book-availability-note class="books-note">{avail_note}</p></div><img class="books-cover" src="{esc(b['cover'])}" alt="{esc(loc(b.get('coverAlt',b['title']),lang))}" width="796" height="1030" fetchpriority="high"></section>
<section class="books-section"><h2>{'What’s inside' if en else 'ماذا ستجد في الكتاب؟'}</h2><ul class="books-highlights">{features}</ul></section>
<section class="books-section" id="preview"><h2>{'Preview real pages' if en else 'شاهد صفحات من الكتاب'}</h2><p>{sample_description}</p><div class="books-previews">{''.join(previews)}</div><div class="book-actions"><a class="button button-primary" href="{esc(b['sample'])}" download>{sample_label} · {b['samplePages']} {'pages' if en else 'صفحات'}</a></div></section>
<section class="books-info"><h2>{parent_label}</h2><p>{parent_tip or sample_description}</p><p class="books-note">{('Book language: ' if en else 'لغة الكتاب: ')}{book_lang} · {('Age range: ' if en else 'الفئة العمرية: ')}{age}</p></section></article></main>'''
    return page_head(lang,heading,description,canonical,b['cover'],'book',schema)+'\n'+header(lang,b)+'\n'+main+f'<footer class="books-footer"><div class="wrap"><span>© 2026 {"Kokab Fodool" if en else "كوكب فضول"}</span><nav aria-label="{"Site links" if en else "روابط الموقع"}"><a href="{"/en/grown-ups/" if en else "/grown-ups/"}">{"For parents" if en else "للأهالي"}</a> · <a href="{"/en/privacy/" if en else "/privacy/"}">{"Privacy" if en else "الخصوصية"}</a> · <a href="{"/en/books/" if en else "/books/"}">{"Book library" if en else "مكتبة الكتب"}</a></nav></div></footer></body></html>\n'


def build_sitemap(book_urls):
    path=ROOT/'sitemap.xml'
    tree=ET.parse(path); root=tree.getroot()
    url_tag='{'+SITEMAP_NS+'}url'; loc_tag='{'+SITEMAP_NS+'}loc'
    for element in list(root.findall(url_tag)):
        loc_node=element.find(loc_tag)
        if loc_node is not None:
            route=urlsplit(loc_node.text or '').path
            if route == '/books/' or route == '/en/books/' or route.startswith('/books/') or route.startswith('/en/books/'):
                root.remove(element)
    routes=['/books/','/en/books/']+book_urls
    for route in routes:
        element=ET.SubElement(root,url_tag)
        ET.SubElement(element,loc_tag).text=SITE+route
        ar=route.removeprefix('/en') if route.startswith('/en/') else route
        en='/en'+ar
        for language,target in [('ar',ar),('en',en),('x-default',ar)]:
            ET.SubElement(element,'{'+XHTML_NS+'}link',{'rel':'alternate','hreflang':language,'href':SITE+target})
    ET.indent(root,space='  ')
    return ET.tostring(root,encoding='utf-8',xml_declaration=True).decode('utf-8')+'\n'


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true',help='fail if generated pages or sitemap are stale')
    args=parser.parse_args()
    catalog=json.loads((ROOT/'books/catalog.json').read_text())
    books,categories=validate(catalog)
    outputs={
      'books/index.html':library_page('ar',books,categories),
      'en/books/index.html':library_page('en',books,categories),
    }
    urls=[]
    for b in books:
        for lang in ('ar','en'):
            route=b[lang]
            outputs[str(route_file(route).relative_to(ROOT))]=detail_page(lang,b,categories)
            urls.append(route)
    outputs['sitemap.xml']=build_sitemap(urls)
    stale=[]
    for name,content in outputs.items():
        target=ROOT/name
        if args.check:
            if not target.is_file() or target.read_text()!=content: stale.append(name)
        else:
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_text(content)
    if stale:
        raise SystemExit('Generated book files are stale: '+', '.join(stale)+'; run python3 scripts/build-books.py')
    print(('Verified' if args.check else 'Generated'),len(books),'books,',len(outputs)-1,'bilingual pages and sitemap entries')

if __name__=='__main__':
    main()

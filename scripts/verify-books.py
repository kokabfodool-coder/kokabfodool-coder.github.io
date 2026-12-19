from pathlib import Path
from html.parser import HTMLParser
import json, xml.etree.ElementTree as ET
R=Path(__file__).resolve().parents[1]
routes=['/books/','/en/books/','/books/72-space-maze-missions/','/en/books/72-space-maze-missions/']
class Page(HTMLParser):
    def __init__(self,s):
        super().__init__();self.tags=[]; self.feed(s)
    def handle_starttag(self,t,a): self.tags.append((t,dict(a)))
def file_for(path):
    return R/path.strip('/')/('index.html' if path.endswith('/') else '')
site='https://kokabfodool.com';sm=ET.parse(R/'sitemap.xml')
ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9','x':'http://www.w3.org/1999/xhtml'}
entries={node.findtext('s:loc',namespaces=ns):node for node in sm.findall('s:url',ns)}
assert len(entries)==len(sm.findall('s:url',ns))
for r in routes:
    p=file_for(r);s=p.read_text();html=Page(s);suffix=r.removeprefix('/en') if r.startswith('/en/') else r
    assert len([a for t,a in html.tags if t=='h1'])==1
    assert [a['href'] for t,a in html.tags if t=='link' and a.get('rel')=='canonical']==[site+r]
    assert {a['hreflang']:a['href'] for t,a in html.tags if t=='link' and a.get('rel')=='alternate'}=={'ar':site+suffix,'en':site+'/en'+suffix,'x-default':site+suffix}
    assert {a.get('hreflang'):a.get('href') for a in entries[site+r].findall('x:link',ns)}=={'ar':site+suffix,'en':site+'/en'+suffix,'x-default':site+suffix}
    if '72-space' in r:
        buy=[a for t,a in html.tags if 'data-book-buy' in a];assert len(buy)==1 and 'hidden' in buy[0] and 'href' not in buy[0]
        assert len([a for t,a in html.tags if t=='a' and 'download' in a])>=4
    for t,a in html.tags:
        if t in ('img','script','link','a'):
            path=a.get('src') or a.get('href') or ''
            if path.startswith('/books/') or path.startswith('/en/books/'):
                path=path.split('?')[0].split('#')[0]
                assert file_for(path).is_file(),(r,path)
    print('PASS SEO and local links',r)
for pref in ['', 'en/']:
    for r in ['index.html','grown-ups/index.html']:
        s=(R/(pref+r)).read_text();p=Page(s);assert any(t=='a' and a.get('href')=='/'+pref+'books/' for t,a in p.tags)
    p=Page((R/(pref+'app/family/index.html')).read_text())
    assert any(t=='a' and a.get('href')==site+'/'+pref+'books/' and 'data-parent-social' in a for t,a in p.tags)
    assert any(t=='script' and a.get('src')=='/assets/parent-social.js' for t,a in p.tags)
assert (R/'books/72-space-maze-missions/sample.pdf').read_bytes().startswith(b'%PDF-')
cat=json.loads((R/'books/catalog.json').read_text());b=cat['books'][0]
assert b['pages']==100
assert b['status'] in {'coming-soon','available'}
if b['status']=='coming-soon':assert b['amazonUrl'] is None and b['asin'] is None
assert b['sample'].endswith('sample.pdf')
assert len([p for p in (R/'books/72-space-maze-missions').rglob('*.pdf')])==1
pack=json.loads((R/'offline-pack.json').read_text());assert len(pack['files'])==len(set(pack['files']))
assert all('/'+pre+r in pack['files'] for pre in ['', 'en/'] for r in ['app/family/','grown-ups/'])
print('PASS local links, app route, sample content, release metadata and catalogue')

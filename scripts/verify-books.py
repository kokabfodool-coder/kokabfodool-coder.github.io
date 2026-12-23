#!/usr/bin/env python3
"""Validate every catalog book, its bilingual pages, parent entry and free sample."""
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import shutil
import subprocess
import xml.etree.ElementTree as ET

R = Path(__file__).resolve().parents[1]
SITE = 'https://kokabfodool.com'
NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9', 'x': 'http://www.w3.org/1999/xhtml'}

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(); self.tags=[]; self.feed(text)
    def handle_starttag(self, tag, attrs): self.tags.append((tag, dict(attrs)))

def route_file(route):
    path = R / route.strip('/')
    return path / 'index.html' if route.endswith('/') else path

catalog = json.loads((R/'books/catalog.json').read_text())
assert catalog['schemaVersion'] == 2
books = catalog['books']
assert books and len({b['id'] for b in books}) == len(books)
sitemap = ET.parse(R/'sitemap.xml').getroot()
entries = {node.findtext('s:loc', namespaces=NS): node for node in sitemap.findall('s:url', NS)}
assert len(entries) == len(sitemap.findall('s:url', NS))
expected_samples = set()

for book in books:
    assert book['sample'].startswith('/')
    sample = R / book['sample'].lstrip('/')
    expected_samples.add(sample.resolve())
    raw = sample.read_bytes()
    assert raw.startswith(b'%PDF-') and len(raw) <= 5_000_000, (book['id'], len(raw))
    if shutil.which('pdfinfo'):
        info = subprocess.run(['pdfinfo', str(sample)], check=True, capture_output=True, text=True).stdout
        pages = re.search(r'^Pages:\s+(\d+)', info, re.M)
        assert pages and int(pages.group(1)) == book['samplePages'] <= 12, (book['id'], info)
    for asset in [book['cover'], *(p['image'] for p in book['previews'])]:
        assert (R/asset.lstrip('/')).is_file(), (book['id'], asset)

    for lang in ('ar','en'):
        route = book[lang]
        page = route_file(route)
        text = page.read_text()
        parsed = Page(text)
        canonicals = [a.get('href') for t,a in parsed.tags if t == 'link' and a.get('rel') == 'canonical']
        assert canonicals == [SITE+route], (route, canonicals)
        alternates = {a.get('hreflang'): a.get('href') for t,a in parsed.tags if t == 'link' and a.get('rel') == 'alternate'}
        ar_route = book['ar']; en_route = book['en']
        assert alternates == {'ar': SITE+ar_route, 'en': SITE+en_route, 'x-default': SITE+ar_route}, (route, alternates)
        assert sum(t == 'h1' for t,_ in parsed.tags) == 1
        assert sum(t == 'article' and a.get('data-book-id') == book['id'] for t,a in parsed.tags) == 1
        record = entries.get(SITE+route)
        assert record is not None, route
        map_alts = {a.get('hreflang'): a.get('href') for a in record.findall('x:link', NS)}
        assert map_alts == alternates, (route, map_alts)
        ld = [a for t,a in parsed.tags if t == 'script' and a.get('type') == 'application/ld+json']
        assert len(ld) == 1
        match = re.search(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)
        assert match
        data = json.loads(match.group(1))
        book_nodes = [node for node in data['@graph'] if node.get('@type') == 'Book']
        assert len(book_nodes) == 1 and book_nodes[0]['numberOfPages'] == book['pages']
        assert book_nodes[0]['url'] == SITE+route
        buy = [a for t,a in parsed.tags if 'data-book-buy' in a]
        assert len(buy) == 1 and 'hidden' in buy[0] and 'href' not in buy[0]
        for tag,attrs in parsed.tags:
            if tag in ('img','script','link','a'):
                target = attrs.get('src') or attrs.get('href') or ''
                if target.startswith(('/books/','/en/books/')):
                    target = target.split('?',1)[0].split('#',1)[0]
                    assert route_file(target).is_file(), (route,target)
        print('PASS bilingual SEO and assets', route)

for route in ('/books/','/en/books/'):
    p=Page(route_file(route).read_text())
    assert sum(t == 'h1' for t,_ in p.tags) == 1
    assert len([1 for t,a in p.tags if t == 'article' and a.get('data-book-id')]) == len(books)
    assert any(t == 'input' and 'data-book-search' in a for t,a in p.tags)
    assert any(t == 'select' and 'data-filter-age' in a for t,a in p.tags)
    assert any(t == 'select' and 'data-filter-category' in a for t,a in p.tags)
    assert any(t == 'select' and 'data-filter-language' in a for t,a in p.tags)
    assert SITE+route in entries

pdfs = {p.resolve() for p in (R/'books').rglob('*.pdf')}
assert pdfs == expected_samples, (pdfs, expected_samples)
pack = json.loads((R/'offline-pack.json').read_text())
assert len(pack['files']) == len(set(pack['files']))
assert all('/'+prefix+route in pack['files'] for prefix in ('','en/') for route in ('app/family/','grown-ups/'))
assert not any(path.startswith(('/books/','/en/books/')) for path in pack['files']), 'Book pages must stay online and out of the offline APK.'
for prefix, expected_href in (('', SITE+'/books/'), ('en/', SITE+'/en/books/')):
    family=Page((R/(prefix+'app/family/index.html')).read_text())
    assert any(t == 'a' and a.get('href') == expected_href and 'data-parent-social' in a for t,a in family.tags)
    assert any(t == 'script' and a.get('src','').split('?')[0] == '/assets/parent-social.js' for t,a in family.tags)
print(f'PASS: {len(books)} catalog books; generated AR/EN pages, filters, sitemap, family links and {len(expected_samples)} short PDF sample(s).')

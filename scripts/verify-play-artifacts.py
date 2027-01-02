"""Compare the AAB and APK content against the published offline pack inputs."""
from pathlib import Path
import json
import episode_content
import sys
import re
from urllib.parse import unquote
from zipfile import ZipFile

out = Path(sys.argv[1])
pack = json.loads(Path('offline-pack.json').read_text())
paths = [unquote(url.lstrip('/')) + ('index.html' if url.endswith('/') else '')
         for url in pack['files']]
paths.extend(str(path) for path in sorted(Path('print').glob('*/*.pdf')))
lessons=json.loads(json.dumps(episode_content.library()))  # JSON represents tuples as arrays.
for artifact, prefix in [('apk', ''), ('aab', 'base/')]:
    matches = sorted(out.glob('Kawkab-Fudool-*.' + artifact))
    assert len(matches) == 1, matches
    with ZipFile(matches[0]) as archive:
        names = archive.namelist()
        assert not any(name.endswith('.so') for name in names), 'Unexpected native library'
        assert ('base/dex/classes.dex' if prefix else 'classes.dex') in names
        for locale,expected in lessons.items():
            data=json.loads(archive.read(prefix+'assets/site/assets/episode-lessons-'+locale+'.json'))
            assert data==expected and data['items']
            for pdf in {lesson['pdf'] for lesson in data['items'].values()}:
                assert archive.read(prefix+'assets/site'+pdf).startswith(b'%PDF'), pdf
            print(locale, len(data['items']), 'offline episodes and linked PDFs verified')
        for path in paths:
            assert archive.read(prefix + 'assets/site/' + path) == Path(path).read_bytes(), path
        for lang in ('', 'en/'):
            home = archive.read(prefix + 'assets/site/' + lang + 'play-app/index.html').decode()
            assert 'href="#v5-family"' in home and 'href="#v5-books"' in home
            assert 'href="#v5-pro"' in home and 'href="#v5-worksheets"' in home
            assert 'https://www.facebook.com/1428246047048522' in home
            assert f'data-v5-external="/{lang}books/"' not in home
            cover = re.search(r'class="book-promo-art"[^>]*>\s*<img[^>]*src="(/assets/[^"]+\.webp)"', home)
            assert cover and cover.group(1) in pack['files'], 'Book promo cover must be available offline'
            assert archive.read(prefix + 'assets/site' + cover.group(1)).startswith(b'RIFF')
        embedded = prefix+'assets/site/assets/embedded'
        assert archive.read(embedded+'/books/catalog.json') == Path('books/catalog.json').read_bytes()
        for b in json.loads(Path('books/catalog.json').read_text())['books']:
            for item in [b['cover'],b['sample'],*(x['image'] for x in b['previews'])]:
                assert archive.read(embedded+item) == Path(item[1:]).read_bytes()
        for ws in json.loads(Path('assets/worksheets.json').read_text())['worksheets']:
            for key in ('pdfAr','pdfEn'):
                assert archive.read(prefix+'assets/site'+ws[key]).startswith(b'%PDF')
    print(artifact.upper(), len(paths), 'exact shared assets; no native libraries')

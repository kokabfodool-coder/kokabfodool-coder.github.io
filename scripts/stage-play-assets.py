"""Stage the shared offline pack, worksheet library and launcher icon for Android."""
import json
from pathlib import Path
import re
import shutil
import sys
from urllib.parse import unquote

assets, resources = map(Path, sys.argv[1:])
site = assets / 'site'
if site.exists():
    shutil.rmtree(site)
manifest = json.loads(Path('offline-pack.json').read_text())
for url in manifest['files']:
    relative = Path(unquote(url.lstrip('/')) + ('index.html' if url.endswith('/') else ''))
    target = site / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(relative, target)
# Android serves /assets/ locally. Keep the library itself behind the parent
# gate online, but include the cover shown by each offline home screen.
for prefix in ('', 'en/'):
    home = site / prefix / 'play-app/index.html'
    html = home.read_text(encoding='utf-8')
    covers = set(re.findall(r'src="(/books/[a-z0-9-]+/media/cover\.webp)"', html))
    if 'book-promo-art' in html and len(covers) != 1:
        raise ValueError(f'Expected one book promo cover on {home}')
    for cover in covers:
        local_cover = '/assets/' + cover.removeprefix('/books/')
        target = site / local_cover.lstrip('/')
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(cover.lstrip('/'), target)
        html = html.replace(f'src="{cover}"', f'src="{local_cover}"')
    home.write_text(html, encoding='utf-8')

for relative in sorted(Path('print').rglob('*.pdf')):
    target = site / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(relative, target)
icon = resources / 'drawable' / 'app_icon.png'
icon.parent.mkdir(parents=True, exist_ok=True)
shutil.copyfile('assets/app-icon-512.png', icon)

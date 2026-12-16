"""Check picture semantics, unambiguous solutions and advertised totals in both languages."""
from pathlib import Path
import json
import re
import operator

def data(page):
    match = re.search(r'<script id="(?:game|drive|match)-data" type="application/json">(.*?)</script>',
                      page.read_text(), re.S)
    return json.loads(match[1])

def calc(expression):
    match = re.search(r'(\d+)\s*([+×−-])\s*(\d+)', expression)
    if match:
        op = {'+': operator.add, '×': operator.mul, '−': operator.sub, '-': operator.sub}
        return op[match[2]](int(match[1]), int(match[3]))

def check_task(game, level, task):
    if isinstance(task, list):
        if game == 'counting':
            number, _, choices, index, *math = task
            assert number == choices[index]
            if math:
                assert calc(math[0]['expression']) == number
        elif game in ('letter-hunt', 'english-abc'):
            clue, choices, index, *modes = task
            answer = choices[index]
            if not modes:
                assert [i for i,c in enumerate(choices) if c[1].startswith(clue)] == [index]
            elif modes[0] == 'initial':
                assert clue[1].startswith(answer)
            elif modes[0] == 'word-start':
                assert clue.startswith(answer)
            elif modes[0] == 'word-end':
                assert clue.endswith(answer)
            elif modes[0] == 'word-middle':
                assert answer in re.sub('[ً-ْ]', '', clue)[1:-1]
            elif modes[0] == 'lowercase':
                assert answer == clue.lower()
        return
    if not isinstance(task, dict):
        return
    kind = task.get('kind')
    if kind in ('quiz','pattern','clock','magnet-distance'):
        choices, answer = task['choices'], task['answer']
        assert len(choices) == len(set(choices))
        if isinstance(answer, int):
            assert 0 <= answer < len(choices)
        else:
            assert answer in choices
    if kind == 'clock':
        start = task['hour']*60 + task['minute']
        if level <= 11:
            if level == 11:
                start += int(re.search(r'\d+',task['prompt'])[0])
            assert answer == f'{(start//60)%12 or 12}:{start%60:02}'
        else:
            hour, minute = map(int,re.search(r'(\d+):(\d+)',task['prompt']).groups())
            assert (hour*60 + minute - start)%720 == int(answer)
    elif game == 'grand-challenge' and kind == 'quiz':
        result = calc(task.get('cue',''))
        if result is not None:
            assert result == int(answer)
    elif kind == 'spot':
        assert len(task['before']) == len(task['after'])
        assert set(task['differences']) == {i for i,(x,y) in enumerate(zip(task['before'],task['after'])) if x != y}
    elif kind == 'magnet-distance' and level >= 16:
        count = int(re.search(r'\d+',task['question'])[0])
        target = count if level == 16 else task['clips'] - count
        assert task['results'].count(target) == 1 and task['results'][answer] == target
    elif kind == 'recorded-sound':
        source = Path(task['audio']).stem
        assert task['soundId'] == source
        aliases = {'sheep-field':'sheep', 'dog-alt':'dog', 'water':'tap'}
        assert task['answer'] == aliases.get(source, source)
        assert [c['id'] for c in task['choices']].count(task['answer']) == 1

baseline = {}
for root in (Path('.'), Path('en')):
    games = {p.parent.name:data(p) for p in (root/'games').glob('*/index.html')}
    counts = {name:len(d['levels']) for name,d in games.items()}
    assert len(counts) == 20 and sum(counts.values()) == 521
    for page in (root/'index.html', root/'games/index.html'):
        cards = re.findall('data-game-id="([^"]+)" data-level-count="([0-9]+)"', page.read_text())
        assert {name:int(n) for name,n in cards} == counts, page
    letters = games['letter-match']['letters']
    for key, name in {'ظ':'gazelle','ل':'player','ه':'pyramid','ض':'light'}.items():
        assert letters[key]['image'] == '/assets/match-' + name + '.webp'
    for key, art in {'ق':'full-moon','extra-د':'rooster','ذ':'gold','extra-ذ':'gold','extra-ر':'pomegranate-fruit'}.items():
        assert letters[key]['art'] == art
    for game, d in games.items():
        if game == 'english-abc':
            clues = {task['choices'][task['answer']]:task['cue'] for task in d['levels'][14]['rounds']}
            for name in ['Igloo','Jam','Queen','Xylophone']:
                assert clues[name] == 'art:' + name.lower()
        if game == 'counting':
            assert d['levels'][16]['rounds'][0]['choices'][0] == 'art:red'
        sizes = [len(level['rounds']) for level in d['levels']]
        assert baseline.setdefault(game,sizes) == sizes
        for i, level in enumerate(d['levels'], 1):
            for j, task in enumerate(level['rounds'], 1):
                try:
                    check_task(game,i,task)
                except AssertionError as error:
                    raise AssertionError((root,game,i,j,task)) from error
    assert sum(map(sum,baseline.values())) == 2394
    print('PASS',root,'521 levels and 2394 rounds')

def robo_signature(level):
    return tuple((task.get('kind'),task.get('size'),tuple(map(tuple,task.get('path',[]))),
                  tuple(map(tuple,task.get('walls',[]))),task.get('limit'),tuple(task.get('program',[])))
                 for task in level['rounds'])

ar_robo = data(Path('games/code-robo/index.html'))['levels']
en_robo = data(Path('en/games/code-robo/index.html'))['levels']
assert len(ar_robo) == len(en_robo) == 36
assert all(robo_signature(a) == robo_signature(e) for a,e in zip(ar_robo,en_robo))

labels = {'Triangle':'مثلث','Square':'مربع','Circle':'دائرة','Rhombus':'مُعين','Rectangle':'مستطيل'}
ar_planet = data(Path('games/planet-engineer/index.html'))['levels']
en_planet = data(Path('en/games/planet-engineer/index.html'))['levels']
for level, (ar_level,en_level) in enumerate(zip(ar_planet[:5],en_planet[:5]),1):
    assert [t['kind'] for t in ar_level['rounds']] == [t['kind'] for t in en_level['rounds']]
    for ar_task,en_task in zip(ar_level['rounds'],en_level['rounds']):
        if en_task['kind'] == 'quiz':
            assert ar_task['cue'] == en_task['cue']
            assert ar_task['choices'] == [labels[x] for x in en_task['choices']]
            assert ar_task['answer'] == labels[en_task['answer']]
        elif en_task['kind'] == 'pattern':
            for key in ('sequence','choices','answer'):
                assert ar_task[key] == en_task[key],(level,key)

for game, keys in {'sound-quiz':('audio','soundId','answer','choices'),
                   'spot-differences':('before','after','differences','cols')}.items():
    ar_levels = data(Path(f'games/{game}/index.html'))['levels']
    en_levels = data(Path(f'en/games/{game}/index.html'))['levels']
    assert len(ar_levels) == len(en_levels)
    for level,(ar_level,en_level) in enumerate(zip(ar_levels,en_levels),1):
        for ar_task,en_task in zip(ar_level['rounds'],en_level['rounds']):
            for key in keys:
                if key == 'choices' and game == 'sound-quiz':
                    assert [(c['id'],c.get('art')) for c in ar_task[key]] == [(c['id'],c.get('art')) for c in en_task[key]],(game,level,key)
                else:
                    assert ar_task[key] == en_task[key],(game,level,key)
print('PASS bilingual parity for Robo maps, core sound/difference data, and Planet Engineer levels 1–5')

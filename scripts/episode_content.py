"""Generate the same read-only learning library for Pages and the offline Android bundle."""
from pathlib import Path
from html import unescape
import json
import re
import lesson_pages as lessons

ROOT=Path(__file__).resolve().parents[1]
def read(name):
    return json.loads((ROOT/name).read_text(encoding='utf-8'))

# The activity sheet is always specific to the episode. Offer a related local PDF as well.
EXTRA={
    'robo':'age-9-10-06', 'guess':'age-7-8-11', 'what-if':'activity-9-06',
    'short-stories':'age-7-8-10','mishal':'age-5-6-11','welcome':'letter-picture',
    'arabic-letters':'arabic-letters-kit','english-fun':'english-letters-pack','arabic-numbers':'arabic-numbers-pack'
}
MATCHES={
    'activity-9-03':'0UAA6tuxiDM 4K7qeooubgs IzTa0uXJJeY',
    'age-5-6-09':'pUTS4gnq0pM il4DPdmCBw4 f3wzCNgIxW0',
    'age-7-8-07':'hdu0Vs68uks SXB1uq9xr_Q 5aRGITaRNe0',
    'age-7-8-08':'rPsMj7peUCE RaVc84fgIyI',
    'activity-7-01':'p_-OtgQm6rE Q-l6wgIZ_qo 8j5sFTzdtSA',
    'age-5-6-12':'JVATe0PkQe4 8jYrG_gwZxA VEDE1Q04xqg L0NSryaXrfA vVaVshhfnq0 BEX4F8zhbxY OYomgtTWWyg IDFTAIjKHrI DlQrydhhRwU',
    'age-5-6-10':'wkMheI8jACo 5hqEMRTGnfE Kp1oqqkNBws',
    'activity-7-08':'Y9JAojMnm1c 5K5A40JKRKo Knzl4SZtc30 XGQuJloUrGY',
    'activity-7-04':'q9LaDeYqlPU s46SrK0PZbE oRPCgEbTni4',
    'age-7-8-12':'0Zw-tt_f4sA','activity-9-04':'LzhHW6pEuwU',
    'age-7-8-05':'r0hmfCtfQHI R-rZ1tdhHvY jnLBh1i9VrA',
    'activity-5-01':'1WdVtAJMGoA z2dbIcF94do ZdK2GLpUzEk LcOD71xUF5U',
}
RELATED={vid:tag for tag,ids in MATCHES.items() for vid in ids.split()}
# Safe process questions for brand-new subjects, without speculating about the answer.
DEFAULT={
 'guess':('ما الذي يساعدك على حل اللغز؟','مقارنة الأدلّة','الاختيار دون النظر','What helps solve a riddle?','Comparing clues','Guessing without looking'),
 'what-if':('كيف نختبر فكرة «ماذا لو»؟','نقارن الخيال بالواقع','نعدّ كل خيال حقيقة','How do we explore a what-if question?','Compare imagination with reality','Treat every idea as fact'),
 'robo':('ماذا ندوّن بعد التجربة؟','ما لاحظناه فعلًا','ما تمنّيناه فقط','What should we record after an experiment?','What we observed','Only what we wished for'),
 'short-stories':('كيف نرتّب أحداث القصة؟','نبدأ بما حدث أولًا','نخلط المشاهد','How do we retell a story in order?','Start with the first event','Mix up the scenes'),
 'mishal':('كيف تصف مكان المغامرة؟','أذكر ما رأيته فيه','أغيّر كل التفاصيل','How can you describe the setting?','Recall what you saw','Change all the details'),
 'welcome':('ما الذي يعزّز التعلّم؟','جرّب مثالًا آخر','تخطَّ كل تدريب','What helps you learn?','Try another example','Skip all practice'),
 'english-fun':('كيف تتدرّب على كلمة جديدة؟','أنطقها وأربطها بصورة','أتجاهل صوتها','How can you practise a new word?','Say it and match a picture','Ignore its sound'),
 'arabic-numbers':('كيف تعدّ مجموعة؟','أعدّ كل عنصر مرّة','أعدّ العنصر نفسه مرارًا','How can you count a set?','Count each item once','Count one item repeatedly'),
 'arabic-letters':('ماذا نلاحظ عند نطق الحرف؟','صوته','لون الورقة','What do you listen for in a letter?','Its sound','The paper colour')
}

def skill_quiz(key,en):
    cat,k,mark=key
    if cat=='arabic-letters':
        i=lessons.SLUGS.index(k)
        if mark and len(lessons.EXAMPLES[mark][i])>2:
            good=lessons.EXAMPLES[mark][i]
            other=lessons.EXAMPLES['َ' if mark!='َ' else 'ُ'][i]
            if len(other)>2:
                return (f'Which word begins with {good[:2]}?' if en else f'أيّ كلمة تبدأ بالصوت «{good[:2]}»؟',good,other)
        return (f'Find the letter {lessons.EN[i]}.' if en else 'أين حرف '+lessons.NAMES[i]+'؟',lessons.LETTERS[i],lessons.LETTERS[(i+1)%28])
    if cat=='english-letters':
        return (f'Find the lowercase form of {k.upper()}.' if en else f'ما الشكل الصغير للحرف {k.upper()}؟',k,chr((ord(k)-96)%26+97))
    number=int(k)
    label=k if cat=='english-numbers' else k.translate(str.maketrans('0123456789','٠١٢٣٤٥٦٧٨٩'))
    dots=lambda n:' '.join('●'*n) if n else ('None' if en else 'لا نقاط')
    return (f'Which set shows {label}?' if en else f'أيّ مجموعة تمثّل العدد {label}؟',dots(number),dots(number-1 if number else 1))

def library():
    quiz={}
    for line in (ROOT/'scripts/episode-questions.txt').read_text(encoding='utf8').splitlines():
        if not line.strip() or line.startswith('#'):continue
        vid,*fields=line.split('|')
        assert vid not in quiz and len(fields)==6 and all(fields),vid
        quiz[vid]=fields
    meta=read('scripts/youtube-public.json')
    app=read('assets/app-learning-v5.json')
    edits=read('scripts/search-episodes.json')
    source=lessons.Lessons(app,meta,edits,read('scripts/lesson-notes.json'))
    # A reviewed choice question can refine the instant, series-based exercise.
    for vid,note in source.notes.items():
        if 'quiz' not in note:continue
        rows=note['quiz']
        for lang in ('ar','en'):
            assert len(rows[lang])==3 and all(isinstance(field,str) and 0<len(field)<=175 and not re.search('[<>]|https?://',field) for field in rows[lang]),vid
            assert rows[lang][1].strip()!=rows[lang][2].strip(),vid
        quiz[vid]=rows['ar']+rows['en']
    sheets={w['id']:w for w in read('assets/worksheets.json')['worksheets']}
    assert set(quiz)<=set(source.cards)
    result={}
    for lang in ('ar','en'):
        out={}
        en=lang=='en'
        for group in app['series']:
            for ep in group[lang]['episodes']:
                vid=ep['video'][-11:]
                assert re.fullmatch('[A-Za-z0-9_-]{11}',vid) and vid not in out
                kind,key=source.cards[vid]
                title=edits[vid][2*en] if vid in edits else ep['title']
                question,hint,activity,goal,game=source.exercise(vid,title,en)
                if not goal:
                    original=(ROOT/ep['route'].strip('/')/'index.html').read_text(encoding='utf8')
                    goal=unescape(re.search(r'<section class="episode-objectives">\s*<h2>.*?</h2>\s*<p>([^<]+)</p>',original,re.S)[1])
                if key:
                    check=skill_quiz(key,en)
                    sheet='/print/'+lang+'/'+key[0]+'/'+key[1]+'.pdf'
                    label=('Number worksheet' if en else 'ورقة العدد') if key[0].endswith('numbers') else ('Letter worksheet' if en else 'ورقة الحرف')
                    letter=lessons.LETTERS[lessons.SLUGS.index(key[1])] if key[0]=='arabic-letters' else key[1].upper()
                    label+=' '+letter
                else:
                    row=quiz.get(vid,DEFAULT[kind])
                    check=row[3*en:3*en+3]
                    item=sheets[RELATED.get(vid,EXTRA[kind])]
                    sheet,label=item['pdf'+lang.title()],item['title'+lang.title()]
                assert check[1]!=check[2] and len(check)==3
                assert sheet.startswith('/print/') and '..' not in sheet
                assert all(0<len(v)<=600 for v in [title,goal,question,hint,activity,label,*check])
                out[vid]=dict(title=title,goal=goal,quiz=check,question=question,hint=hint,
                  activity=activity,pdf=sheet,sheet=label,game=game[0],play=game[1+en],
                  embed=meta.get('childDirectedDesignationVerified') is True and meta['items'][vid].get('embeddable') is True)
        assert set(out)==set(source.cards)
        result[lang]=dict(schema=1,lang=lang,items=out)
    return result

def export(directory):
    directory.mkdir(parents=True,exist_ok=True)
    for lang,data in library().items():
        payload=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode('utf8')
        assert len(payload)<1500000
        (directory/f'episode-lessons-{lang}.json').write_bytes(payload)
        print('Lesson library',lang,len(data['items']),'videos,',len(payload),'bytes')

if __name__=='__main__':
    export(ROOT/'assets')

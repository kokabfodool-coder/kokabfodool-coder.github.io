"""Public channel → bilingual lesson cards. No network, profile data or generated factual answers."""
from collections import defaultdict
from html import escape
import re

RELEASE = '2027-01-02'
GUIDE = '2xMkfkGzwds'
PILOT = {'/series/guess/mystery-sound/', '/series/arabic-letters/alif-lion/', '/series/english-fun/one-apple/'}
LETTERS = 'أبتثجحخدذرزسشصضطظعغفقكلمنهوي'
NAMES = 'الألف الباء التاء الثاء الجيم الحاء الخاء الدال الذال الراء الزاي السين الشين الصاد الضاد الطاء الظاء العين الغين الفاء القاف الكاف اللام الميم النون الهاء الواو الياء'.split()
SLUGS = 'alif baa taa thaa jeem haa khaa daal dhaal raa zay seen sheen saad daad tah zah ayn ghayn faa qaaf kaaf laam meem noon ha waw yaa'.split()
EN = 'Alif Baa Taa Thaa Jeem Ḥaa Khaa Daal Dhaal Raa Zay Seen Sheen Saad Daad Ṭaa Ẓaa Ayn Ghayn Faa Qaaf Kaaf Laam Meem Noon Haa Waw Yaa'.split()
VOWELS = {'َ':('الفتحة','fatha','a'),'ُ':('الضمة','damma','u'),'ِ':('الكسرة','kasra','i')}
# Examples are for practice. Never assume that an unknown word was spoken in the clip.
EXAMPLES = {
 'َ':'أَسَد بَطَّة تَاج ثَعْلَب جَمَل حَمَامَة خَرُوف دَجَاجَة ذَهَب رَغِيف زَرَافَة سَمَكَة شَمْس صَارُوخ ضَوْء طَاوُوس ظَبْي عَسَل غَيْمَة فَرَاشَة قَمَر كَعْكَة لَيْمُون مَطَر نَمِر هَدِيَّة وَرْدَة يَد'.split(),
 'ُ':'أُرْجُوحَة بُرْتُقَالَة تُفَّاحَة ثُعْبَان جُبْن حُوت خُبْز دُبّ ذُرَة رُمَّان زُجَاجَة سُلَحْفَاة شُبَّاك صُنْدُوق ضُحَى طُيُور ظُفْر عُصْفُور غُرَاب فُرْشَاة قُفْل كُرَة لُعْبَة مُوز نُجُوم هُدْهُد وُرُود يُوسُف'.split(),
 'ِ':'إِبْرَة بِطِّيخ تِمْسَاح ثِيَاب جِسْر حِصَان خِيَار دِيك ذِئْب رِيشَة زِرّ سِتَار شِرَاع صِفْر ضِرْس طِفْل ظِلّ عِنَب غِزَال فِيل قِطَّة كِتَاب لِسَان مِفْتَاح نِظَام هِلَال وِسَادَة يِ'.split(),
}
# Yaa with kasra is uncommon at the start of familiar words. Use the sound alone.

assert len(LETTERS)==len(SLUGS)==len(NAMES)==len(EN)==28
for mark, words in EXAMPLES.items():
    assert len(words)==28 and all(w[0].replace('إ','أ')==c and w[1]==mark for w,c in zip(words,LETTERS))

def plain(text):
    return re.sub('[ً-ٟـٰ]', '',text).translate(str.maketrans('إآأ٠١٢٣٤٥٦٧٨٩','ااا0123456789')).lower()

def letter(text):
    low=plain(text)
    if re.search(r'للاهل|للمعلمين|تطبيق|تصنيف|[Pp]arents', low): return None
    n=next((i for i,name in enumerate(NAMES) if re.search(r'(?:^|\s)'+plain(name)+r'(?:\s|$|[|،?!؟])',low)),None)
    if n is None:
        m=re.search(r'(?:^|\s)(?:حرف\s+)?([اأإبتثجحخدذرزسشصضطظعغفقكلمنهوي])(?:[َُِ])?(?=\s|$|…)',text)
        if m: n=LETTERS.index(re.sub('[اإ]','أ',m[1]))
    if n is None: return None
    mark=next((v for v,(name,en,_) in VOWELS.items() if name[2:] in low or name in low or en in low),None)
    ch=LETTERS[n]
    if not mark:
        m=re.search(r'(?<![ء-ي])'+('[أإ]' if ch=='أ' else ch)+r'([َُِ])',text)
        if m:mark=m[1]
    return n,mark

def classify(title):
    t=plain(title)
    for group,pattern in (
        ('welcome',r'طفلك يحب الالعاب|جولة في (?:عالم|كوكب)|اكتشفوا كوكب|للاهل|للوالدين|للمعلمين|تطبيق (?:كوكب|العائلة)|for parents'),
        ('what-if',r'ماذا لو|what if'),
        ('english-fun',r'learn (?:the )?(?:letter|number)|[a-z] is for|english|انجليزي|حرف\s+[a-z]\b|\bletter [a-z]\b'),
        ('arabic-letters',r'حرف|حروف|بالضمة|بالفتحة|بالكسرة|الحركات القصيرة'),
        ('arabic-numbers',r'(?:^|\s)(?:ال)?(?:رقم|ارقام|عدد|اعداد|العد)\b'),
        ('short-stories',r'قص[ةص]|حكاية|حكايات|story'),
        ('guess',r'خمن|لغز|الغاز|guess|من الحيوان|من يحمل|من يبني'),
        ('robo',r'روبو|تجرب|experiment|مختبر|science'),
        ('welcome',r'منصة|تطبيق|hassn')):
        if re.search(pattern,t): return group
    if re.search(r'^[^ء-ي]*[أإبتثجحخدذرزسشصضطظعغفقكلمنهوي][َُِ](?:\s|…)',title) and letter(title):
        return 'arabic-letters'
    return 'mishal'

def skill(g,title):
    if g=='arabic-letters':
        key=letter(title)
        if key:return 'arabic-letters',SLUGS[key[0]],key[1]
    if g=='english-fun':
        m=re.search(r'(?:\b(?:letter|حرف)\s+|\b)([a-z])\b',plain(title))
        if m and not re.search(r'number|الرقم|رقم ',plain(title)):return 'english-letters',m[1],None
    if g in ('arabic-numbers','english-fun'):
        s=plain(title)
        m=re.search(r'(?<!\d)(10|[0-9])(?!\d)',s)
        num=m[1] if m else next((str(i) for i,x in enumerate('صفر واحد اثنان ثلاثة اربعة خمسة ستة سبعة ثمانية تسعة عشرة'.split()) if re.search(r'\b(?:ال)?'+x+r'\b',s)),None)
        if num is not None:return ('english-numbers' if g=='english-fun' else g),num,None
    return None

# An unknown subject receives a listening task, never a fabricated literal translation.
THEMES={
 'guess':('لغز مصوّر','Guess from the Clues','تتبّع الأدلة وخمّن الجواب قبل كشفه.','Pause before the reveal and explain which clue supports your guess.'),
 'what-if':('تجربة خيالية','What If? A Prediction Challenge','قارن بين ما يحدث عادة وما قد يتغيّر في الخيال.','Compare the imagined change with everyday life and draw a prediction.'),
 'mishal':('استكشاف مع مشعال','Explore with Mishal','ابحث عن تفصيل جديد واربطه بحياتك اليومية.','Find a detail in the scene and connect it to everyday life.'),
 'robo':('مختبر روبو','Robo’s Science Lab','توقّع النتيجة، ثم قارنها بما شاهدته في التجربة.','Predict the outcome and compare it with what you observe on screen.'),
 'short-stories':('حكاية قصيرة','Story Time','رتّب الأحداث وتخيّل نهاية أخرى للحكاية.','Put the events in order and draw a different ending to the story.'),
 'welcome':('دليل الأسرة','Family Guide','اختر مع طفلك مهارة ثم جرّبا نشاطًا مناسبًا لها.','Choose a learning goal together and try a matching activity.'),
 'arabic-letters':('الحروف العربية','Arabic Letter Sounds','انطق الحرف وجرّب كتابته على الورق.','Listen for the letter sound, then trace it together on paper.'),
 'english-fun':('الإنجليزية','English for Kids','استمع إلى اللفظ ثم صِل الصوت بالصورة.','Listen, repeat the word and match what you hear to a picture.'),
 'arabic-numbers':('تعليم الأرقام','Counting in Arabic','عدّ عناصر الصورة ومثّل العدد بالرسم.','Count one object at a time and draw a matching set of dots.')
}
TOPICS={'المراة':'Mirrors','انعكاس':'Reflections','الجاذبية':'Gravity','الجليد':'Ice','القمر':'the Moon','الشمس':'the Sun','الارض':'Earth','الفضاء':'Space','النجوم':'Stars','الضوء':'Light','الظل':'Shadows','الصوت':'Sound','البرق':'Lightning','المطر':'Rain','الرياح':'Wind','الغيوم':'Clouds','الماء':'Water','البحر':'the Sea','المحيط':'the Ocean','الشجر':'Trees','النبات':'Plants','البذور':'Seeds','المغناطيس':'Magnets','الالوان':'Colours','الديناصور':'Dinosaurs','النحل':'Bees','الفيل':'Elephants','الطائر':'Birds','الحيوان':'Animals','السمك':'Fish','الاسد':'Lions','الارنب':'Rabbits','الصداقة':'Friendship','الاعتذار':'Saying Sorry','التعاون':'Teamwork','الوقت':'Time','الحروف':'Letters','الارقام':'Numbers'}
TOPICS.update({'الشجر':'Trees','الاشجار':'Trees','الحديقة':'Gardens','التربة':'Soil','الجبال':'Mountains','البركان':'Volcanoes','البراكين':'Volcanoes','السماء':'the Sky','الطائرة':'Planes','الحوت':'Whales','الطيور':'Birds','الفراشة':'Butterflies','الاسماك':'Fish','السلاحف':'Turtles','الثعلب':'Foxes','الدلفين':'Dolphins','الاخطبوط':'Octopuses','الهواء':'Air','البالون':'Balloons','الثلج':'Snow','الحرارة':'Heat','الحديد':'Iron','الصابون':'Soap','الملح':'Salt','الكهرباء':'Electricity','الانسان':'People','الاسنان':'Teeth','القلب':'the Heart','الحواس':'the Senses','الحركة':'Motion','الصبر':'Patience','الاعتذار':'Apologies','الخوف':'Fear','النظافة':'Cleanliness','المدرسة':'School','الكتاب':'Books','القراءة':'Reading','الصف':'the Classroom','الساعة':'Clocks','الامارات':'the UAE'})

def channel_copy(group,title,number,used):
    ar,en,ar_task,en_task=THEMES[group]
    clean=re.sub(r'\s+',' ',re.sub(r'https?://\S+|[#@]\S+','',title)).strip(' |–-')
    subject=clean.split('|')[0].strip(' –-')[:76].strip()
    a=subject if re.search('[ء-ي]',subject) else f'{ar} للأطفال · {subject or number}'
    b=subject if re.search('[a-zA-Z]{2}',subject) and not re.search('[ء-ي]',subject) else ''
    key=skill(group,clean)
    if key:
        cat,k,v=key
        if cat=='arabic-letters':
            i=SLUGS.index(k)
            b='Arabic '+EN[i]
            if v:
                example=EXAMPLES[v][i]
                a='حرف '+NAMES[i]+' ب'+VOWELS[v][0]+' | تدريب على '+example[:2]
                b+=' with '+VOWELS[v][1].title()+' | Practise '+example[:2]
                ar_task=f'استمع لصوت الحرف ثم تدرّب على {example} واطبع ورقة الحرف.'
                en_task=f'Listen for the short {VOWELS[v][2]} sound, try {example} and print the letter worksheet.'
        elif cat=='english-letters':
            a=f'حرف {k.upper()} بالإنجليزية للأطفال | الكبير والصغير'
            b=b or f'English Letter {k.upper()} | Match {k.upper()} and {k}'
        else:
            b=f'Count to {k} in '+('Arabic' if cat=='arabic-numbers' else 'English') if k!='0' else 'The Number Zero for Kids'
    if group=='what-if' and 'انعكاس' in plain(a) and 'المراة' in plain(a):
        b='What If Mirrors Stopped Showing Reflections?'
    if len(b)<2 or not re.search(r'[A-Za-z]{2}',b):
        topics=list(dict.fromkeys(v for k,v in TOPICS.items() if k in plain(clean)))[:2]
        b=en+' | '+(' and '.join(topics) if topics else 'Activity '+str(number))
    def unique(s):
        s=s[:84].strip()
        if s in used:
            base=s[:71].strip()
            i=number
            while base+' · '+str(i) in used:i+=1
            s=base+' · '+str(i)
        used.add(s)
        return s
    a,b=unique(a),unique(b)
    def desc(name,task):
        line=name+' — '+task
        if len(line)<50:line+=(' جرّب نشاط الحلقة مع أسرتك.' if task==ar_task else ' Try the activity with your family.')
        if len(line)>160:line=name+' — '+('شاهد الدرس وجرّب نشاطه مع أسرتك.' if task==ar_task else 'Watch the lesson and try its activity together.')
        return line
    return [a,desc(a,ar_task),b,desc(b,en_task)]

# Question, reasoning prompt, and a hands-on task. A reveal is opt-in (never in a quiz title).
TASKS={
'guess':(
 ('أيّ دليل يؤيّد تخمينك؟','Which clue supports your guess?'),
 ('أوقف الفيديو قبل كشف الحل. هل يطابق تخمينك كلّ الأدلة أم دليلًا واحدًا؟','Pause before the answer. Does your guess fit every clue or just one?'),
 ('ارسم دليلين، ثم أخفِ أحدهما ودع شخصًا آخر يحاول التخمين.','Draw two clues. Cover one and invite someone else to guess.')),
'robo':(
 ('ما الذي تغيّر بين بداية المشهد ونهايته؟','What changed between the first and last scenes?'),
 ('صِف شيئًا رأيته أولًا، ثم اذكر تفسيرًا محتملًا. ما الملاحظة التي تدعمه؟','Describe one observation, then suggest an explanation. What evidence supports it?'),
 ('اقسم ورقة إلى خانتين. ارسم توقّعك في الأولى وما شاهدته في الثانية. قارن الرسمين مع شخص بالغ.','Divide a page in two. Draw your prediction and the result, then compare the pictures with an adult.')),
'what-if':(
 ('ما أول فرق ستلاحظه لو حدث هذا التغيير؟','What is the first difference you would notice?'),
 ('حدّد ما تغيّر في الخيال، ثم اربطه بنتيجة واحدة. ابدأ بعبارة «إذا حدث ذلك فقد…».','Name the imagined change and one possible consequence. Start with “If that happened, then…”'),
 ('ارسم المشهد نفسه مرتين، كما هو اليوم وكما تتخيّله بعد التغيير. ضع دائرة حول الفارق.','Draw the scene twice, as it is today and as you imagine it. Circle the difference.')),
'short-stories':(
 ('ما القرار الذي غيّر مجرى القصة؟','Which choice changed the story?'),
 ('عد إلى المشهد الذي اتّخذت فيه الشخصية قرارها. كيف كان يمكن أن تنتهي القصة لو غيّرته؟','Find the moment a character made a choice. Imagine how a different choice could change the ending.'),
 ('ارسم البداية والمشكلة والحل في ثلاث خانات. غطِّ الخانة الأخيرة ودع صديقًا يقترح نهاية.','Draw the beginning, problem and ending in three boxes. Hide the last box and invite a different ending.')),
'mishal':(
 ('ما التفصيل الذي سترويه لصديقك؟','Which detail would you tell a friend about?'),
 ('اختر مشهدًا واحدًا. اذكر أين حدث وما لفت انتباهك فيه.','Pick one scene. Explain where it happened and what caught your attention.'),
 ('ارسم بطاقة بريدية عن المشهد. اكتب على ظهرها سؤالًا تحب أن تبحث عنه مع أسرتك.','Draw a postcard of the scene. On the back, write a question to explore with your family.')),
'welcome':(
 ('أيّ مهارة نبدأ بها اليوم؟','Which skill shall we try first?'),
 ('اختارا مهمة واحدة يستطيع الطفل شرحها بكلماته بعد اللعب.','Choose one task your child can explain in their own words after playing.'),
 ('جرّبا جولة قصيرة. ارسما مثالًا على الورق ثم تبادلا الأدوار ليشرح الطفل طريقته.','Play one short round. Draw an example and swap roles so your child can explain the strategy.')),
'arabic-letters':(
 ('أي صوت سمعته أولًا؟','Which sound came first?'),
 ('ردّد الكلمة ببطء وأشر إلى الحرف الأول.','Repeat the word slowly and point to its first letter.'),
 ('اكتب الحرف ثم ابحث عن كلمة أخرى تبدأ به.','Write the letter and find another word starting with it.')),
'english-fun':(
 ('أيّ كلمة إنجليزية تتذكّر؟','Which English word do you remember?'),
 ('استمع مرة أخرى واربط الصوت بصورة.','Listen again and pair the sound with a picture.'),
 ('ارسم ما سمعت وسمّه بالإنجليزية.','Draw what you heard and name it in English.')),
'arabic-numbers':(
 ('كيف تتأكّد من العدّ؟','How can you check the count?'),
 ('أشر إلى كل عنصر مرة واحدة.','Point to each object once.'),
 ('ارسم مجموعة نقاط ثم عدّها من الجهة الأخرى.','Draw dots and count them again from the other side.'))
}
# Editorial overrides teach only what can be established from a particular episode.
QUESTIONS={
 '2xMkfkGzwds':('كيف تعرف أن طفلك ميّز الحركة؟','How can you check that your child heard the vowel?',
  'انطق شَ ثم شُ دون الإشارة إلى الجواب. اطلب من طفلك أن ينطق صوت شُبّاك الأول.','Say شَ and شُ without pointing. Ask your child for the first sound in شُبّاك.'),
 'v9XIhY3Gf60':('كيف تفرّق بين ذيل يتوازن به الحيوان وذيل يمسك غصنًا؟','How can you tell a balancing tail from one that grips?',
  'راقب هل يلتفّ الذيل حول الغصن ويمسكه. تستطيع بعض القرود فعل ذلك.','Look for the tail wrapping around and holding a branch. Some monkeys have a tail that can grip.'),
 '8jYrG_gwZxA':('ماذا تقول لطفل يجلس وحده؟','What could you say to someone sitting alone?',
  'يمكنك أن تسأل «هل تحب أن تلعب معنا؟» وتنتظر الردّ.','Try “Would you like to play with us?” and wait for the reply.'),
 'L0NSryaXrfA':('كيف تساعد زميلًا جديدًا على الانضمام دون ضغط؟','How can you welcome a classmate without putting pressure on them?',
  'عرّفه بنفسك واعرض عليه أن يلعب أو يتفرّج أولًا. احترم اختياره.','Introduce yourself and offer a choice to play or watch first. Respect the answer.'),
 'JVATe0PkQe4':('ما أول جملة تقولها إذا هدمت قلعة صديقك بالخطأ؟','What would you say if you knocked over a friend’s castle?',
  '«أنا آسف لأنني هدمت القلعة. هل أساعدك في بنائها؟»','“I’m sorry I knocked it over. Can I help you rebuild?”'),
 'VEDE1Q04xqg':('كيف يحوّل كريم اعتذاره إلى مساعدة؟','How could Kareem follow his apology with action?',
  'يمكنه أن يسأل صديقه عمّا يحتاجه ويساعد في بناء القلعة إذا وافق.','He can ask his friend what would help and offer to rebuild the castle together.'),
 'Yk_WPlJVtOU':('ما الخطوة الأولى نحو أمنيتك لعام 2027؟','What first step could you take towards a wish for 2027?',
  'إذا أردت قراءة قصص أكثر، اختر قصة قصيرة لتقرأها مع أسرتك اليوم.','To read more stories, choose one short story to read with your family today.'),
 'jnLBh1i9VrA':('لماذا لا نرى الهواء من حولنا يمرّ بسرعة دوران الأرض؟','Why does the air around us not rush past at Earth’s rotation speed?',
  'ندور مع الأرض، ويدور معنا الغلاف الجوي عمومًا. لذلك لا يمرّ الهواء بنا بسرعة دوران الكوكب.','We rotate with Earth, and the atmosphere generally rotates with it. The air does not sweep past us at the planet’s rotation speed.'),
 'wkMheI8jACo':('أيهما يصل إلينا أولًا، ضوء البرق أم صوت الرعد؟','Which reaches us first, the flash or the thunder?',
  'الضوء أسرع بكثير من الصوت، لذلك نرى الوميض قبل سماع الرعد من المكان البعيد.','Light travels much faster than sound. We see a distant flash before hearing the thunder.'),
 'hdu0Vs68uks':('من أين جاءت القطرات على خارج الكوب البارد؟','Where did the drops on the outside of the cold cup come from?',
  'برد بخار الماء الموجود في الهواء قرب الكوب وتكاثف إلى قطرات.','Water vapour in the air cooled near the cup and condensed into drops.'),
 'Knzl4SZtc30':('لماذا يبقى جزء من قطعة الجليد فوق سطح الماء؟','Why does part of an ice cube stick out of water?',
  'الجليد أقل كثافة من الماء السائل، لذلك يطفو.','Ice is less dense than liquid water, so it floats.'),
 'XGQuJloUrGY':('أين سترسم الجليد في الواقع وأين سترسمه في الخيال؟','Where would you draw ice in real life and in the imaginary scene?',
  'في الواقع يطفو الجليد على الماء. تخيّل أن القطع تهبط إلى القاع ثم قارن الرسمين.','Real ice floats on water. Imagine pieces sinking to the bottom and compare the pictures.'),
 'pUTS4gnq0pM':('كيف ستمثّل صوتًا خافتًا وآخر مرتفعًا على الورق؟','How would you draw a quiet sound and a loud sound?',
  'جرّب خطًا رفيعًا وآخر سميكًا. هذه طريقة للرسم من خيالك.','Try a thin line and a thick line. This is an imaginary visual code.'),
}
GAMES={
 'arabic-letters':('vowel-drive','سيارة الحركات','Vowel Drive'),
 'arabic-numbers':('counting','لعبة العدّ','Counting game'),
 'english-fun':('english-abc','لعبة الحروف الإنجليزية','English ABC'),
 'guess':('spot-differences','اكتشف الاختلافات','Spot the differences'),
 'what-if':('planet-engineer','مهندس الكوكب','Planet Engineer'),
 'robo':('robo-lab','مختبر روبو','Robo Lab'),
 'short-stories':('memory','ذاكرة فضول','Memory game'),
 'mishal':('world-mishaal','عالم مشعال','Mishal’s world'),
 'welcome':('vowel-drive','سيارة الحركات','Vowel Drive')
}

def task(group,vid,key,en):
    i=int(en)
    q,hint,practice=[pair[i] for pair in TASKS[group]]
    if vid in QUESTIONS:
        row=QUESTIONS[vid]
        q,hint=row[i],row[2+i]
    if vid in ('JVATe0PkQe4','8jYrG_gwZxA','Yk_WPlJVtOU','v9XIhY3Gf60'):
        practice={
         'JVATe0PkQe4':('ارسم القلعة قبل إصلاحها وبعده. اختر جزءًا تساعد صديقك على بنائه.','Draw the castle before and after repair. Choose one part to help rebuild.'),
         '8jYrG_gwZxA':('مثّل الدعوة إلى اللعب مع شخص من الأسرة ثم تبادلا الدورين.','Act out the invitation with a family member and swap roles.'),
         'Yk_WPlJVtOU':('ارسم أمنيتك، ثم ارسم بجانبها خطوة يمكنك تنفيذها هذا الأسبوع.','Draw your wish and a step you can take this week.'),
         'v9XIhY3Gf60':('ارسم غصنًا وذيلًا يلتفّ حوله. أين يبقى مجال للحركة؟','Draw a branch with a tail wrapped around it. What can still move?')
        }[vid][i]
    if not key:return q,hint,practice
    cat,k,v=key
    if cat=='arabic-letters' and v:
        n=SLUGS.index(k)
        word=EXAMPLES[v][n]
        other=EXAMPLES['َ' if v!='َ' else 'ُ'][n]
        if len(word)>2:
            q=(f'ما حركة الحرف الأول في «{word}»؟ هل تسمع الصوت نفسه في «{other}»؟',
               f'What vowel begins {word}? Does {other} start with the same sound?')[i]
            hint=(f'نقرأ {word[:2]} ب{VOWELS[v][0]} في {word}، ونقرأ {other[:2]} في {other}. تغيّرت الحركة وبقي الحرف.',
                  f'Read {word[:2]} with {VOWELS[v][1]} in {word}. Compare it with {other[:2]} in {other}. The short vowel changes.')[i]
            practice=(f'اكتب {word[:2]} و{other[:2]} في بطاقتين. اطلب من شخص أن يقول إحدى الكلمتين، ثم ارفع بطاقة الصوت المناسب.',
                      f'Write {word[:2]} and {other[:2]} on two cards. Ask someone to say one of the words and hold up its matching sound.')[i]
    elif cat=='english-letters':
        q=(f'كيف تكتب الحرف {k.upper()} بشكله الصغير؟',f'Which lowercase letter matches {k.upper()}?')[i]
        hint=(f'الحرف الكبير {k.upper()} يقابله الحرف الصغير {k}.',f'Uppercase {k.upper()} pairs with lowercase {k}.')[i]
        practice=(f'اكتب {k.upper()} و{k} على بطاقتين وابحث عن الشكلين على غلاف كتاب إنجليزي.',f'Write {k.upper()} and {k} on separate cards. Look for both on an English book cover.')[i]
    elif cat.endswith('numbers'):
        q=(f'كم نقطة ترسم لتمثّل العدد {k}؟',f'How many dots would show the number {k}?')[i]
        dots='● ' * int(k)
        hint=(f'أشر إلى كل نقطة مرة واحدة. {dots}',f'Touch each dot once. {dots}')[i] if dots else ('اترك المربع فارغًا.','Leave the box empty.')[i]
        practice=(f'ارسم مربعًا فيه {k} من النقاط، ثم أضف نقطة واحدة وعُدّ من جديد.',f'Draw a box with {k} dots. Add one more dot and count again.')[i]
    return q,hint,practice

class Lessons:
    def __init__(self,catalog,verified,edited,notes):
        self.notes={}
        for vid,note in notes.items():
            assert re.fullmatch('[A-Za-z0-9_-]{11}',vid) and vid in verified['items'] and 'lessonCopy' in verified['items'][vid],vid
            assert re.fullmatch(r'20[0-9]{2}-[01][0-9]-[0-3][0-9]',note['updated'])
            for lang in ('ar','en'):
                row=note[lang]
                assert len(row)==5 and all(isinstance(s,str) and 1<len(s)<=480 and not re.search(r'[<>]|https?://',s) for s in row),vid
                assert len(row[0])<=90 and 50<=len(row[1])<=160,vid
                assert re.search('[A-Za-z]{2}' if lang=='en' else '[ء-ي]',row[0]),vid
            assert note['en'][0]!=note['ar'][0]
            edited[vid]=note['ar'][:2]+note['en'][:2]
            self.notes[vid]=note
        self.cards={}
        self.dates={}
        self.groups=defaultdict(list)
        self.versions={}
        self.by_video={}
        self.original={}
        self.automatic=set()
        for series in catalog['series']:
            for ep in series['ar']['episodes']:
                vid=ep['video'][-11:]
                info=verified['items'][vid]
                g='welcome' if vid==GUIDE else series['id']
                if info.get('lessonCopy') and vid not in edited:
                    edited[vid]=info['lessonCopy']
                    self.automatic.add(vid)
                    source=info.get('youtubeTitle','').split('#')[0].strip(' |')
                    if re.search('[ء-ي]',source):self.original[vid]=source
                ar=edited[vid][0] if vid in edited else ep['title']
                key=skill(g,ar) or skill(g,info.get('youtubeTitle',''))
                self.cards[vid]=(g,key)
                self.by_video[vid]=ep['route']
                date=max(RELEASE,info.get('lessonImportedOn',info['publishedAt'][:10]))
                if vid in self.notes:date=max(date,self.notes[vid]['updated'])
                self.versions[vid]=date
                for pre in ('','/en'):
                    path=pre+ep['route']
                    for route in (path,path.rsplit('/',2)[0]+'/',pre+'/',pre+'/episodes/',pre+'/shorts/'):
                        self.touch(route,date)
                    if key:
                        sheet=pre+'/grown-ups/practice/'+key[0]+'/'+key[1]+'/'
                        self.groups[sheet].append((path,vid,key[2]))
                        self.touch(sheet,date)
    def touch(self,path,date):
        self.dates[path]=max(self.dates.get(path,''),date)
    def link(self,cross,refs,labels):
        for sheet,episodes in self.groups.items():
            en=sheet.startswith('/en/')
            pre='/en' if en else ''
            assert sheet in refs,sheet
            cat,slug=sheet.strip('/').split('/')[-2:]
            game=GAMES['arabic-letters' if cat=='arabic-letters' else ('english-fun' if cat=='english-letters' else 'arabic-numbers')]
            cross[sheet][pre+'/games/'+game[0]+'/']=game[1+en]
            if cat=='arabic-letters':
                cross[sheet][pre+'/games/letter-hunt/']=('اكتشف الحرف','Arabic letter hunt')[en]
            for path,vid,mark in episodes:
                def name(v,m):
                    if cat=='arabic-letters' and m:
                        ex=EXAMPLES[m][SLUGS.index(slug)]
                        return (f'{ex[:2]} ب{VOWELS[m][0]} · {ex}',f'{VOWELS[m][1].title()} · {ex}')[en]
                    return labels.get(pre+self.by_video[v],('شاهد الحلقة','Watch the lesson')[en])
                caption=name(vid,mark)
                if caption in cross[sheet].values():caption=labels.get(path,caption)
                cross[sheet][path]=caption
                if cat=='arabic-letters':
                    for target,v,m in episodes:
                        if m and m!=mark and name(v,m) not in cross[path].values():
                            cross[path][target]=name(v,m)
                            self.touch(path,self.versions[v])
        for pre in ('','/en'):
            en=bool(pre)
            if '0UAA6tuxiDM' in self.by_video:
                cross[pre+self.by_video['0UAA6tuxiDM']][pre+'/learn/shadow/']=('كيف يتكوّن الظل؟','How does a shadow form?')[en]
            for vid,other in [('8jYrG_gwZxA','L0NSryaXrfA'),('JVATe0PkQe4','VEDE1Q04xqg'),('Knzl4SZtc30','XGQuJloUrGY')]:
                if vid in self.by_video and other in self.by_video:
                    a,b=pre+self.by_video[vid],pre+self.by_video[other]
                    cross[a][b]=labels[b]
                    cross[b][a]=labels[a]
            for vid,parents in [
                (GUIDE,['grown-ups','app','series/welcome']),
                ('0UAA6tuxiDM',['learn/shadow','learn/simple-science']),
                ('3eBHHhFL1iU',['learn/first-sounds','learn/letter-dots']),
                ('jnLBh1i9VrA',['series/what-if','games/robo-lab'])]:
                if vid in self.by_video:
                    target=pre+self.by_video[vid]
                    for parent in parents:cross[pre+'/'+parent+'/'][target]=labels[target]
        for path,items in cross.items():
            assert path in refs and set(items)<=set(refs),(path,set(items)-set(refs))

    def exercise(self,vid,title,en):
        def tr(a,b):return b if en else a
        group,key=self.cards[vid]
        q,hint,activity=task(group,vid,key,en)
        if vid in self.automatic and not key:
            subject=title.split('|')[0].strip()
            if not en and subject.endswith('؟') and group in ('robo','guess','what-if','mishal'):
                q=subject+' '+('ما الدليل الذي اخترته؟' if group=='guess' else 'ما توقّعك قبل المشاهدة؟')
            elif en and ' | ' in title and 'Activity ' not in title:
                topic=title.split(' | ',1)[1]
                q=topic+' · '+q
        if vid in self.notes:q,hint,activity=self.notes[vid]['en' if en else 'ar'][2:]
        goal=''
        if vid=='0UAA6tuxiDM':
            goal=tr('يتتبّع الطفل مسار الضوء من الوجه إلى المرآة ثم إلى العين.','Trace the path of light from a face to a mirror and back to the eye.')
        elif group=='welcome':
            goal=tr('يختار الأهل مهارة واحدة ويلاحظون كيف يطبّقها الطفل أثناء اللعب.','Choose one skill and notice how your child uses it while playing.')
        elif key:
            cat,k,mark=key
            if cat=='arabic-letters' and mark:
                w=EXAMPLES[mark][SLUGS.index(k)]
                goal=tr(f'يميّز الطفل صوت {w[:2]} ب{VOWELS[mark][0]} ويتدرّب على كتابته.',f'Hear and write {w[:2]} with {VOWELS[mark][1]}, the short {VOWELS[mark][2]} vowel.')
            if cat=='english-letters':
                goal=tr(f'يميّز الطفل الحرف {k.upper()} ويربطه بشكله الصغير {k}.',f'Match uppercase {k.upper()} with lowercase {k}.')
            if cat.endswith('numbers'):
                goal=tr(f'يربط الطفل الرقم {k} بمجموعة تمثّل قيمته.',f'Match the number {k} to a set of the same size.')
        game=GAMES['arabic-numbers' if key and key[0].endswith('numbers') else group]
        if vid=='0UAA6tuxiDM':game=GAMES['robo']
        return q,hint,activity,goal,game

    def render(self,text,path,vid,title,auto):
        en=path.startswith('/en/')
        pre='/en' if en else ''
        def tr(a,b):return b if en else a
        group,key=self.cards[vid]
        q,hint,activity,goal,game=self.exercise(vid,title,en)
        if auto:
            if group=='welcome':age=tr('للأهل والمعلّمين','For parents and teachers')
            else:
                ages={'arabic-letters':(4,7),'arabic-numbers':(3,6),'english-fun':(4,7),'mishal':(5,10),'robo':(6,10),'what-if':(6,10),'short-stories':(4,8),'guess':(5,9)}
                lo,hi=ages[group]
                age=tr(f'نشاط مقترح لعمر {lo} إلى {hi} سنوات',f'Suggested activity for ages {lo}–{hi}')
            text=re.sub(r'<p class="age-label">.*?</p>',lambda m:'<p class="age-label">'+age+'</p>',text,count=1)
        if goal:
            text=re.sub(r'(<section class="episode-objectives"><h2>.*?</h2><p>).*?(</p>)',lambda m:m[1]+goal+m[2],text,count=1,flags=re.S)
        # Show a distinct exercise alongside the poster. Keep authored interactive quizzes.
        if key:
            href=pre+'/grown-ups/practice/'+key[0]+'/'+key[1]+'/'
            label=tr('اطبع ورقة الحرف','Print the letter worksheet') if key[0].endswith('letters') else tr('اطبع ورقة العدد','Print the number worksheet')
            button=f'<a class="kf-practice" data-lesson-sheet href="{href}">{label}</a>'
        else:
            button='<button type="button" class="kf-practice" data-print hidden>'+tr('اطبع نشاط الحلقة','Print this activity')+'</button>'
        text,n=re.subn(r'<p class="video-note">.*?</p>',lambda m:m[0]+button,text,count=1,flags=re.S)
        assert n==1,path
        options=[game]
        if group=='welcome':options.extend((GAMES['english-fun'],GAMES['robo']))
        if key and key[0]=='arabic-letters':options.append(('letter-hunt','اكتشف الحرف','Arabic letter hunt'))
        if group in ('welcome','what-if','mishal','guess','robo','short-stories'):
            options.append(('worksheets','أوراق عمل حسب العمر','Worksheets by age'))
        actions=[]
        for row in options:
            href=pre+('/grown-ups/worksheets/' if row[0]=='worksheets' else '/games/'+row[0]+'/')
            actions.append(f'<a class="button button-white" href="{href}">{row[1+en]}</a>')
        # Retain the existing topic guide without repeating game buttons.
        def links(match):
            old=re.findall(r'<a [^>]*href="[^"]*/learn/[^"]*"[^>]*>.*?</a>',match[0])
            if group=='arabic-letters':
                old.extend(re.findall(r'<a [^>]*href="[^"]*/games/trace/"[^>]*>.*?</a>',match[0]))
            if group=='welcome':old=[]
            return '<div class="learning-crosslinks">'+''.join(actions+old[:2])+'</div>'
        text,n=re.subn(r'<div class="learning-crosslinks">.*?</div>',links,text,count=1,flags=re.S)
        assert n==1,path
        lesson=('<section class="kf-task" aria-labelledby="kf-question"><h2 id="kf-question">'+escape(q)+'</h2>'
                 '<details><summary>'+tr('فكّر ثم افتح التلميح','Think first, then see a hint')+'</summary><p>'+escape(hint)+'</p></details>'
                 '<h3>'+tr('نشاط على الورق','Try it on paper')+'</h3><p>'+escape(activity)+'</p>'
                 '<div class="kf-draw" aria-hidden="true"></div></section>')
        marker='<!-- /learning-episode-objectives -->'
        if auto:
            text,n=re.subn(r'('+re.escape(marker)+r'\s*<p>.*?</p>)',lambda m:m[0]+lesson,text,count=1,flags=re.S)
            assert n==1,path
        else:
            text=text.replace(marker,marker+lesson,1)
        # Preserve an English page with a clearly labeled source title when no direct translation is available.
        if en and vid in self.original and group not in ('arabic-letters','english-fun','arabic-numbers'):
            original=escape(self.original[vid])
            text=text.replace('<section class="kf-task"',f'<p class="kf-original">Original video title · <bdi lang="ar" dir="auto">{original}</bdi></p><section class="kf-task"',1)
        # Keep the original language switch, breadcrumbs, learning goals and playback consent.
        if path in PILOT:
            text=text.replace('lesson-shell kf-watch','lesson-shell kf-watch kf-pilot',1)
            text=re.sub(r'(<div class="lesson-header">.*?</h1>)(<p>.*?</p>)(\s*</div>\s*<div class="lesson-grid">.*?<div class="lesson-content">)',lambda m:m[1]+m[3]+m[2],text,count=1,flags=re.S)
        return text

def family_action(t,path,vid):
    en=path.startswith('/en/')
    prefix='/en' if en else ''
    source='lesson' if vid else ('game' if '/games/' in path else 'worksheet')
    label=('للأهل · تحميل تطبيق كوكب فضول للأندرويد','For parents · Download Kokab Fodool for Android')[en]
    cta=f'<p class="kf-family"><a href="{prefix}/app/?from={source}">{label}</a></p>'
    if path.endswith('/games/letter-hunt/'):
        marker='<p data-result-badges'
        assert marker in t
        t=t.replace(marker,'<a class="kf-practice" data-earned-sheet hidden></a>'+marker,1)
        t=t.replace('</head>','<script src="/assets/letter-sheet.js?v=1" defer></script></head>',1)
    return t.replace('</main>',cta+'</main>',1)

def example(t,path):
    en=path.startswith('/en/')
    route=path.removeprefix('/en')
    p=lambda ar,eng:eng if en else ar
    if route=='/games/english-abc/':
        heading=p('جرّب حرف A','Try the letter A')
        visual='<span class="kf-sprite kf-apple" role="img" aria-label="'+p('تفّاحة','Apple')+'"></span><b lang="en" dir="ltr">A a · Apple</b>'
        note=p('ابدأ بصوت الحرف في Apple. اختر التفّاحة ثم ابحث عن الحرف الصغير a.','Say Apple, choose the picture of the apple and look for lowercase a.')
    elif route=='/games/spot-differences/':
        heading=p('ما الذي تغيّر بين الصورتين؟','What changed between the two pictures?')
        visual=''.join('<div class="kf-strip" role="img" aria-label="'+p(ar,eng)+'"><i class="kf-sprite kf-'+name+'"></i><i class="kf-sprite kf-butterfly"></i><i class="kf-sprite kf-apple"></i></div>' for name,ar,eng in [('star','نجمة، فراشة، تفاحة','Star, butterfly, apple'),('rocket','صاروخ، فراشة، تفاحة','Rocket, butterfly, apple')])
        note=p('حلّ المثال','Check the example')
        note='<details><summary>'+note+'</summary>'+p('أخذ الصاروخ مكان النجمة. بقيت الفراشة والتفاحة كما هما.','The rocket replaced the star. The butterfly and apple stayed the same.')+'</details>'
    elif route.startswith('/books/72-'):
        content={
         '72-space-maze-missions':('ارسم طريق الصاروخ بإصبعك أولًا. أين ستنعطف؟ تتبّع المسار بقلم ثم عُد إلى آخر تفرّع إذا وجدت طريقًا مغلقًا.','Trace a rocket route with your finger. Where will you turn? Use a pencil and go back to the last junction if you reach a dead end.'),
         '72-jungle-puzzle-missions':('انظر إلى الآثار قرب النهر. انسخ كل حرف تعثر عليه في الطريق ثم اقرأ الحروف بالترتيب. ما اسم الحيوان؟','Study the tracks by the river. Copy each letter you collect, then read the letters in order. Can you name the animal?'),
         '72-dinosaur-puzzle-missions':('ارسم ست خانات. اكتب حرفًا بعد كل مهمة، ثم اجمع الحروف واقترح تفسيرًا للشكل الحلزوني في الصخرة.','Draw six boxes. Record one letter after each mission. Put the letters together and explain the spiral in the rock.'),
         '72-ocean-puzzle-missions':('تتبّع مسار الغواصة على الخريطة، ثم قارن مشهدَي البحر جزءًا جزءًا. غطِّ نصف الصورة لتحدّد أول فرق.','Trace the submarine route on the map. Compare the sea scenes one section at a time. Cover half the picture to spot the first difference.')}
        key=route.split('/')[2]
        if key not in content:return t
        heading=p('نشاط مع العيّنة المجانية','Try the free sample together')
        visual=''
        note=content[key][en]
    else:return t
    sample=f'<section class="kf-sample"><h2>{heading}</h2><div dir="ltr">{visual}</div>{note}</section>'
    if route.startswith('/games/'):
        return t.replace('<p class="kf-family">',sample+'<p class="kf-family">',1)
    return t.replace('</main>',sample+'</main>',1)

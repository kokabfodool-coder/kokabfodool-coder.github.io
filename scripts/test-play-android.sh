#!/usr/bin/env bash
set -euo pipefail

package=kokab.fodool
activity="$package/com.kokabfodool.shell.MainActivity"
version=$(sed -nE "s/.*versionName '([^']+)'.*/\1/p" android-app/build.gradle)
code=$(sed -nE "s/.*versionCode ([0-9]+).*/\1/p" android-app/build.gradle)
test -n "$version" && test -n "$code"
apk="build/play/Kawkab-Fudool-$version.apk"
mkdir -p build/play-device

adb shell wm size 390x844
adb shell wm density 160
adb shell input keyevent 82
if [[ ${1:-} == --journey-debug ]]; then
  apk=$(find build/play-gradle/outputs/apk/debug -name '*.apk' -print -quit)
else
  # Only a Play build signed with the same key can be an upgrade fixture.
  if [[ -n ${FUDOOL_PREVIOUS_PLAY_APK:-} ]]; then
    adb install "$FUDOOL_PREVIOUS_PLAY_APK"
  fi
fi
adb install -r "$apk"
adb shell dumpsys package "$package" | grep -F "versionCode=$code"
adb shell dumpsys package "$package" | grep -F "versionName=$version"
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1
if [[ ${1:-} == --journey-debug ]]; then
  adb logcat -T 1 chromium:V AndroidRuntime:E ActivityManager:W WebViewFactory:I '*:S' > build/play-device/webview.txt &
  logger_pid=$!
  trap 'kill "$logger_pid" 2>/dev/null || true' EXIT
fi
adb shell am start -W -n "$activity"

find_label() {
  local label=$1 tap=$2 node_class=${3:-}
  local scroll_target=${4:-bottom}
  python3 - "$label" "$tap" "$node_class" "$scroll_target" <<'PY'
import re
import subprocess
import sys
import time
import unicodedata
import xml.etree.ElementTree as ET

label, tap, node_class, scroll_target = sys.argv[1:]
def normalize(text):
    return ''.join(c for c in unicodedata.normalize('NFKD', text)
                   if not unicodedata.combining(c) and unicodedata.category(c) != 'Cf').strip()

needle = normalize(label)
story_cover = label in ('فضّول وسرّ الحديقة', 'رحلة إلى مدينة الطاقة النظيفة')
story_reader = story_cover or label in ('صفحات فضول', 'التالي', 'كل القصص', 'تكبير الصورة', 'إغلاق')
visible = []
for attempt in range(15):
    dump = subprocess.run(['adb','shell','uiautomator','dump','/sdcard/fudool-ui.xml'], capture_output=True)
    if dump.returncode == 0:
        xml = subprocess.check_output(['adb','exec-out','cat','/sdcard/fudool-ui.xml'])
        if xml.startswith(b'<?xml'):
            root = ET.fromstring(xml)
            candidates = []
            visible = []
            behind_navigation = False
            for node in root.iter('node'):
                x1,y1,x2,y2 = map(int,re.findall(r'\d+',node.get('bounds','')))
                if x2 <= x1 or y2 <= y1:
                    continue
                captions = [normalize(node.get(key, '')) for key in ('text', 'content-desc', 'hint')]
                visible.extend(text for text in captions if text)
                exact = needle in captions
                # A partial game title also matches its favourite button. Wait
                # for the actual title to scroll into the viewport before tapping.
                if label in ('الحكايات','الحلقات','الرئيسية','اكتب مع لُمعة','سيارة الحركات','مختبر روبو','ذاكرة فضول') and not exact: continue
                if node_class:
                    if node.get('class') != node_class or node.get('enabled') != 'true':
                        continue
                    if not any(needle in text for text in captions):
                        continue
                    exact = True
                elif not any(needle in text for text in captions):
                    continue
                clickable = node.get('clickable') == 'true'
                if tap == 'yes' and not (exact or clickable):
                    continue
                center_y = (y1+y2)//2
                if story_cover and clickable:
                    center_y = min(center_y, y1+35)
                if tap == 'yes' and label not in ('الألعاب', 'المزيد', 'الحكايات', 'الحلقات', 'الرئيسية') and center_y >= (1130 if story_reader else 740):
                    behind_navigation = True
                    continue
                priority = (not clickable, not exact) if story_cover else (not exact, not clickable)
                point = (str((x1+x2)//2),str(center_y))
                candidates.append((priority,point))
            if candidates:
                _, point = min(candidates)
                if tap == 'yes':
                    subprocess.run(['adb','shell','input','tap',*point],check=True)
                if tap == 'yes': print('Tap position:',point)
                print('Android UI:', label, 'tapped' if tap == 'yes' else 'visible', flush=True)
                sys.exit(0)
            # Some WebView versions omit the book subtree after returning from
            # the zoom dialog. Request keyboard focus to refresh accessibility.
            # Still require the exact page number and the real Next control.
            if label in ('1/8', '2/8') and attempt in (1, 4, 7, 10) and any(normalize('مدينة الطاقة النظيفة') in v for v in visible):
                subprocess.run(['adb','shell','input','keyevent','KEYCODE_TAB'],check=True)
                time.sleep(.5)
                continue
            if behind_navigation:
                subprocess.run(['adb','shell','input','swipe','193','690','193','490','280'],check=True)
                time.sleep(.5)
                continue
    if attempt in (3,6,9,12):
        start_y, end_y = ('370', '725') if scroll_target == 'top' else ('1110' if story_reader else '725', '370')
        subprocess.run(['adb','shell','input','swipe','193',start_y,'193',end_y,'350'],check=True)
    time.sleep(1)
print('Visible controls:', visible, flush=True)
# Preserve the actual failed screen and WebView accessibility tree for diagnosis.
with open('build/play-device/android-failure.png', 'wb') as output:
    subprocess.run(['adb','exec-out','screencap','-p'], stdout=output, check=False)
with open('build/play-device/android-failure.xml', 'wb') as output:
    subprocess.run(['adb','exec-out','cat','/sdcard/fudool-ui.xml'], stdout=output, check=False)
with open('build/play-device/android-failure-logcat.txt', 'wb') as output:
    subprocess.run(['adb','logcat','-d','-t','1500','chromium:V','AndroidRuntime:E','*:S'], stdout=output, check=False)
raise SystemExit('Offline Android view did not display: ' + label)
PY
}

if [[ ${1:-} == --journey-debug ]]; then
  sleep 4
  adb exec-out screencap -p > build/play-device/start.png
  find_label 'سيارة الحركات' no
  adb exec-out screencap -p > build/play-device/journey.png
  find_label 'سيارة الحركات' yes
  find_label 'الجولة 1' no
  adb exec-out screencap -p > build/play-device/round.png
  adb shell input keyevent 4
  find_label "سيارة الحركات" no
  exit 0
fi

if [[ ${1:-} == --channel ]]; then
  sleep 4
  find_label 'الحلقات' yes
  find_label 'فيديو في المكتبة' no
  adb exec-out screencap -p > build/play-device/videos.png
  find_label 'حرف الضاد' yes
  find_label 'فكّر وأجب' no
  adb exec-out screencap -p > build/play-device/episode.png
  find_label 'ورقة العمل' yes
  find_label 'ورقة الحلقة للطباعة' yes
  find_label 'صفحة 1 / 1' no
  adb exec-out screencap -p > build/play-device/lesson-pdf.png
  find_label 'رجوع إلى التطبيق' yes
  adb exec-out screencap -p > build/play-device/lesson-drawing.png
  find_label 'عرض الورقة' yes
  find_label 'صفحة 1' no
  find_label 'رجوع إلى التطبيق' yes
  echo "PASS Offline lesson, generated episode PDF and additional letter PDF"
  find_label 'الحكايات' yes
  find_label 'فضّول وسرّ الحديقة' no
  find_label 'الرئيسية' yes
  find_label 'سيارة الحركات' yes
  find_label 'الجولة 1' no
  # Verify the parent notice without launching a social app.
  adb shell am force-stop "$package"
  adb shell am start -W -n "$activity"
  find_label 'المزيد' yes
  find_label 'Instagram' yes
  find_label 'للأهل فقط' no
  find_label 'فتح الرابط' no
  adb exec-out cat /sdcard/fudool-ui.xml > build/play-device/social-notice.xml
  if grep -Eq 'android.widget.EditText|×' build/play-device/social-notice.xml; then
    echo "Unexpected maths challenge when opening a social link" >&2
    exit 1
  fi
  adb shell input keyevent KEYCODE_BACK
  find_label 'Instagram' no
  echo "PASS Social link notice has no maths entry and can be cancelled."
  adb shell am force-stop "$package"
  adb shell am start -W -n "$activity"
  find_label 'للأهل والمعلمين' yes
  find_label 'مكتبة الكتب' yes
  find_label 'ألغاز الغابة' yes
  find_label 'اقرأ العيّنة المجانية' yes
  find_label 'صفحة 1 / 8' no
  find_label 'التالي' yes
  find_label 'صفحة 2 / 8' no
  echo "PASS Native book reader and private offline samples"
  adb shell am force-stop "$package"
  adb shell am start -W -n "$activity"
  find_label 'للأهل والمعلمين' yes
  find_label 'أوراق العمل' yes
  find_label 'الحروف العربية' yes
  find_label 'صفحة 1' no
  echo "PASS Family centre opens native worksheet reader"
  # A fresh emulator with no account. Preview the player without starting playback.
  if [[ ${GITHUB_REF:-} == refs/heads/release/episode-lessons-8-1 ]]; then
    adb shell am force-stop "$package"
    adb shell cmd connectivity airplane-mode disable
    adb shell svc wifi enable
    adb shell svc data enable
    sleep 5
    adb shell am start -W -n "$activity"
    find_label 'الحلقات' yes
    find_label 'حرف الضاد' yes
    find_label 'شاهد الحلقة' yes
    find_label 'إغلاق الفيديو' no
    sleep 4
    adb exec-out screencap -p > build/play-device/lesson-video.png
    find_label 'إغلاق الفيديو' yes
    find_label 'فكّر وأجب' no
    echo "PASS Isolated embedded player opens and closes within the episode"
  fi
  exit 0
fi

adb shell wm size 820x1280
adb shell wm density 160
adb shell am force-stop "$package"
adb shell am start -W -n "$activity"
find_label 'الحكايات' no
adb exec-out screencap -p > build/play-device/android-home-safe-bars.png
find_label 'الحكايات' yes
adb shell input swipe 385 1090 385 490 300
find_label 'فضّول وسرّ الحديقة' yes
find_label '1/9' no
find_label 'التالي' yes
find_label '2/9' no
find_label 'تكبير الصورة' yes
find_label 'إغلاق' no
find_label 'التالي' yes
find_label '3/9' no
find_label 'أخرج عدسته المكبّرة وفحص التربة' no
adb exec-out screencap -p > build/play-device/android-zoom-reader.png
find_label 'إغلاق' yes
adb exec-out screencap -p > build/play-device/android-offline-garden.png
find_label 'كل القصص' yes
adb shell input swipe 385 1090 385 490 300
find_label 'رحلة إلى مدينة الطاقة النظيفة' yes
if ! find_label '1/8' no; then
  # Isolate a stale WebView accessibility tree after the zoom dialog.
  # Only retry if the expected story loaded and the reader subtree is absent.
  python3 - <<'PYRETRY'
import xml.etree.ElementTree as ET
tree = ET.parse('build/play-device/android-failure.xml')
captions = ' '.join(n.get(k,'') for n in tree.iter() for k in ('text','content-desc'))
if 'مدينة الطاقة النظيفة' not in captions or 'التالي' in captions or '/8' in captions:
    raise SystemExit('Unexpected story or page state')
PYRETRY
  echo "Retrying clean energy from a cold start after an incomplete UI dump"
  for file in build/play-device/android-failure*; do mv "$file" "${file/failure/reader-first-dump}"; done
  adb shell am force-stop "$package"
  adb shell am start -W -n "$activity"
  find_label 'الحكايات' yes
  adb shell input swipe 385 1090 385 490 300
  find_label 'رحلة إلى مدينة الطاقة النظيفة' yes
  find_label '1/8' no
fi
find_label 'التالي' yes
find_label '2/8' no
adb exec-out screencap -p > build/play-device/android-offline-clean-energy.png
echo "PASS Android $version opens and turns pages in both new stories in airplane mode."

adb shell am force-stop "$package"
adb shell wm size 390x844
adb shell wm density 160
adb shell am start -W -n "$activity"

find_label 'المزيد' yes
find_label 'تصفح أوراق العمل' yes
find_label 'الحروف العربية' yes
find_label 'صفحة 1' no
adb exec-out screencap -p > build/play-device/android-offline-pdf.png
find_label 'رجوع إلى التطبيق' yes
find_label 'العودة إلى المزيد' yes
find_label 'الصوت واسم اللاعب' yes '' top
find_label 'اسم اللاعب' no
find_label 'مستويات الصوت' no
find_label 'اسم اللاعب' yes android.widget.EditText top
adb shell input text 'Fudool'
adb shell input keyevent 4
find_label 'حفظ الاسم' yes '' top
find_label 'حُفظ اسم اللاعب' no
adb exec-out screencap -p > build/play-device/android-offline-settings.png
find_label 'الرئيسية' yes '' top
find_label 'أهلًا، Fudool!' no
find_label 'الألعاب' yes
find_label 'سيارة الحركات' yes
find_label 'ابدأ المستوى 1' no
find_label '6–7 سنوات' yes
find_label 'ابدأ المستوى 4' yes
find_label 'المستوى 4' no
find_label 'الجولة 1' no
find_label 'انطلق' no
adb exec-out screencap -p > build/play-device/android-offline-drive.png

adb shell input keyevent KEYCODE_BACK
sleep 1
adb shell input swipe 193 225 193 720 300
adb shell input swipe 193 225 193 720 300
find_label 'التحديات' yes
find_label 'مختبر روبو' yes
find_label '8–10 سنوات' yes
find_label 'ابدأ المستوى 11' yes
find_label 'يريد روبو معرفة أثر الضوء' no
find_label 'كمية الضوء فقط' yes
find_label 'الجولة التالية' yes
find_label 'تجربة ذوبان الثلج' no
find_label 'شغّل المؤقّت' no
adb exec-out screencap -p > build/play-device/android-offline-robo.png

adb shell input keyevent KEYCODE_BACK
sleep 1
adb shell input swipe 193 225 193 720 300
adb shell input swipe 193 225 193 720 300
find_label 'التحديات' yes
find_label 'ذاكرة فضول' yes
find_label 'ابدأ المستوى 1' yes
find_label 'احفظ أماكن الصور' no
find_label 'ابدأ المطابقة' yes
find_label 'بطاقة مغلقة' no
adb exec-out screencap -p > build/play-device/android-offline-memory.png
adb shell input keyevent KEYCODE_BACK
sleep 1
adb shell input swipe 193 225 193 720 300
adb shell input swipe 193 225 193 720 300
find_label 'الحروف' yes
find_label 'اكتب مع لُمعة' yes
sleep 2
find_label '8–10 سنوات' yes
find_label 'ابدأ المستوى 11' yes
find_label 'اسمع الكلمة واكتبها على السطر' no
find_label 'معيار النجاح' no
find_label 'اسمع الكلمة' yes
find_label 'استمع ببطء' yes
adb exec-out screencap -p > build/play-device/android-offline-writing.png
echo "PASS Android $version opens settings, dictation, memory and age-based games in airplane mode."

adb shell am force-stop "$package"
adb shell wm size 800x1280
adb shell wm density 160
adb shell am start -W -n "$activity"
find_label 'المزيد' yes
find_label 'تصفح أوراق العمل' yes
find_label 'الحروف العربية' yes
find_label 'صفحة 1' no
adb exec-out screencap -p > build/play-device/android-tablet-pdf.png
adb shell cat /proc/meminfo | head -6 > build/play-device/device-memory.txt
adb shell dumpsys meminfo "$package" > build/play-device/app-memory.txt
adb shell getconf PAGE_SIZE > build/play-device/emulator-page-size.txt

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
  python3 - "$label" "$tap" "$node_class" <<'PY'
import re
import subprocess
import sys
import time
import unicodedata
import xml.etree.ElementTree as ET

label, tap, node_class = sys.argv[1:]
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
                captions = [normalize(node.get(key, '')) for key in ('text', 'content-desc')]
                visible.extend(text for text in captions if text)
                exact = needle in captions
                if label in ('الحكايات','الحلقات','الرئيسية') and not exact:continue
                if node_class:
                    if node.get('class') != node_class or node.get('enabled') != 'true':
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
                print('Android UI:', label, 'tapped' if tap == 'yes' else 'visible', flush=True)
                sys.exit(0)
            if behind_navigation:
                subprocess.run(['adb','shell','input','swipe','193','690','193','490','280'],check=True)
                time.sleep(.5)
                continue
    if attempt in (3,6,9,12):
        subprocess.run(['adb','shell','input','swipe','193', '1110' if story_reader else '725','193','370','350'],check=True)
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


sleep 4
find_label 'الحلقات' yes
find_label '118 فيديو' no
find_label 'ماذا لو اختفت حقوقي' no
adb exec-out screencap -p > build/play-device/videos.png
find_label 'الحكايات' yes
find_label 'فضّول وسرّ الحديقة' no
adb exec-out screencap -p > build/play-device/stories.png
find_label 'الرئيسية' yes
find_label 'سيارة الحركات' yes
find_label 'الجولة 1' no
adb exec-out screencap -p > build/play-device/round.png
echo "PASS signed Android 16 offline catalogue, stories and first game"

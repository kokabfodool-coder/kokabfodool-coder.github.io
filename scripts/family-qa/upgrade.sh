#!/usr/bin/env bash
# Disposable emulator only. Reuse the same visible-control helper as the Android smoke suite.
set -euo pipefail
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
mkdir -p build/play-device
sed -n '/^find_label() {$/,/^}$/p' scripts/test-play-android.sh >build/find-label.sh
source build/find-label.sh
package=kokab.fodool
start() {
 adb shell am force-stop "$package"
 adb shell am start -W -n "$package/com.kokabfodool.shell.MainActivity"
}
adb shell wm size 390x844
adb shell wm density 160
adb shell input keyevent 82
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
adb shell svc data disable
adb install build/old/*.apk
start
find_label 'المزيد' yes
find_label 'الصوت واسم اللاعب' yes
find_label 'اسم اللاعب' yes android.widget.EditText top
adb shell input text 'Explorer'
adb shell input keyevent 4
find_label 'حفظ الاسم' yes '' top
find_label 'حُفظ اسم اللاعب' no
adb shell wm size 820x1280
start
find_label 'الحكايات' yes
adb shell input swipe 385 1090 385 490 300
find_label 'فضّول وسرّ الحديقة' yes
find_label '1/9' no
find_label 'التالي' yes
find_label '2/9' no
start
find_label 'الحكايات' yes
adb shell input swipe 385 1090 385 490 300
find_label 'فضّول وسرّ الحديقة' yes
find_label '2/9' no
adb shell am force-stop "$package"
adb install -r build/new/*.apk
adb shell dumpsys package "$package" | grep -F 'versionName=8.0.0'
start
find_label 'أهلًا، Explorer!' no
find_label 'الحكايات' yes
adb shell input swipe 385 1090 385 490 300
find_label 'فضّول وسرّ الحديقة' yes
find_label '2/9' no
echo 'PASS signed in-place upgrade 7.0.1 to 8.0.0 retains local player and reading position offline'

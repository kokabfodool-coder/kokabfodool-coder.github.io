#!/usr/bin/env bash
# Reuse production game assertions against an already signed package in a fresh emulator.
set -euo pipefail
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
sed -n '1,/^if \[\[ .* == --channel/p' scripts/test-play-android.sh | sed '$d' >build/games.sh
echo "find_label 'الرئيسية' yes" >>build/games.sh
sed -n "/^find_label 'الألعاب' yes/,$ p" scripts/test-play-android.sh >>build/games.sh
bash -n build/games.sh
bash build/games.sh

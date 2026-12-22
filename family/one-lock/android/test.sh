#!/usr/bin/env bash
# 가상 폰에서 확인: 안내 화면 → 권한 켜기 → 아이콘 → 화면이 켜진 채 잠금화면
set -euo pipefail
APK=$1; OUT=$2; mkdir -p "$OUT"
PKG=io.github.ereverse01.onelock
ICON="am start -W -n $PKG/.LockActivity"
locked() { adb shell dumpsys window | grep -qE 'isKeyguardShowing=true|mShowingLockscreen=true|KeyguardShowing=true|showing=true'; }
awake()  { adb shell dumpsys power | grep -q 'mWakefulness=Awake'; }
state()  { adb shell dumpsys power | grep mWakefulness= ; adb shell dumpsys window | grep -iE 'showing=' || true; }

adb install -r "$APK"
adb shell locksettings set-pin 1234
adb shell input keyevent 82; sleep 2
adb shell input text 1234; adb shell input keyevent 66; sleep 3
echo '== 시작 상태'; state
if locked; then echo '준비 실패: 이미 잠겨 있음'; exit 1; fi

adb shell "$ICON"; sleep 3
adb exec-out screencap -p > "$OUT/setup.png"
adb shell dumpsys activity activities | grep -q "ResumedActivity.*SetupActivity" || { echo '안내 화면이 안 나옴'; exit 1; }

adb shell settings put secure enabled_accessibility_services $PKG/$PKG.LockService
adb shell settings put secure accessibility_enabled 1
sleep 3; adb shell input keyevent 3; sleep 2

for i in 1 2; do
  adb logcat -c
  adb shell "$ICON" || true
  sleep 4
  echo "== $i번째 누른 뒤"; state
  adb exec-out screencap -p > "$OUT/locked$i.png"
  adb logcat -d | grep -iE 'Going to sleep|Waking up|FATAL|onelock' || true
  locked || { echo '잠기지 않음'; exit 1; }
  awake  || { echo '화면이 다시 켜지지 않음'; exit 1; }
  adb shell input keyevent 82; sleep 2
  adb shell input text 1234; adb shell input keyevent 66; sleep 3
  if locked; then echo 'PIN으로 풀리지 않음'; exit 1; fi
done
echo '통과'

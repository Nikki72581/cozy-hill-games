#!/bin/bash
# Starts an emulated phone and runs android-check.mjs on it (.github/workflows/android.yml).
#
# Graphics: GitHub's machines have no graphics card, so the emulator draws in software.
# Use swangle_indirect. The other choice, swiftshader_indirect, is an old engine that
# crashes the whole emulator when our games open. Tested Dec 25, 2026: the same app
# crashed it in nearly every run, with play counts on, off or removed, and ran
# cleanly on swangle_indirect.
export ANDROID_AVD_HOME=$HOME/.android/avd
"$ANDROID_HOME/emulator/emulator" -avd phone -no-window -no-audio -no-boot-anim -no-snapshot \
  -gpu swangle_indirect -memory 4096 > emulator.log 2>&1 &
phone=$!
timeout 420 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' \
  || { tail -8 emulator.log | sed 's/^/::error::The emulated phone did not start: /'; exit 1; }
adb install -r android/app/build/outputs/apk/debug/app-debug.apk || exit 1
node scripts/android-check.mjs
result=$?
if [ $result != 0 ] && ! kill -0 $phone 2>/dev/null; then echo '::error::The emulator program itself stopped'; fi
kill $phone 2>/dev/null
exit $result

#!/bin/bash
# Starts an emulated phone and runs android-check.mjs on it (.github/workflows/android.yml).
# GitHub's machines have no graphics card, and the emulator program sometimes crashes
# while drawing 3D. Only then does this start a fresh phone and try again, up to 3 times.
# If the phone is still running, the failure is real and is reported as one.
export ANDROID_AVD_HOME=$HOME/.android/avd
for try in 1 2 3; do
  "$ANDROID_HOME/emulator/emulator" -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -wipe-data \
    -gpu swiftshader -feature -Vulkan -memory 4096 -cores 3 > emulator.log 2>&1 &
  phone=$!
  timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' \
    && adb install -r android/app/build/outputs/apk/debug/app-debug.apk \
    && node scripts/android-check.mjs > check.log 2>&1
  result=$?
  if [ $result = 0 ]; then cat check.log; echo "::notice::Passed on try $try"; kill $phone; exit 0; fi
  sleep 3
  if kill -0 $phone 2>/dev/null; then cat check.log; kill $phone; exit 1; fi
  grep '^::error' check.log | sed 's/^::error::/::warning::Emulator crashed, not the app: /'
  adb kill-server
done
echo '::error::The emulator crashed 3 times, so the app was not fully tried'
exit 1

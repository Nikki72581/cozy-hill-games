#!/bin/bash
# Opens the built app on an iPhone simulator and checks that the page and the
# phone's own code can talk to each other (.github/workflows/ios.yml). Debug
# builds log every call the page makes, so this looks for the ones made at launch.
# With "preview", checks the separate 2.0 test app, which has no Game Center.
set -e
BUNDLE=com.cozyhillgames.app
[ "$1" = preview ] && BUNDLE=com.cozyhillgames.preview
APP=build/Build/Products/Debug-iphonesimulator/App.app
ID=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
print([p['udid'] for r in sorted(d) if 'iOS' in r for p in d[r] if p['name'].startswith('iPhone')][-1])")
xcrun simctl boot "$ID" 2> /dev/null || true # it may be running already
xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl install "$ID" "$APP"
xcrun simctl launch --console-pty "$ID" "$BUNDLE" > app.log 2>&1 &
for i in $(seq 1 180); do
  sleep 2
  if [ "$1" = preview ]; then
    if grep -q 'GameCenter' app.log; then echo '::error::The 2.0 test app reached for Game Center'; exit 1; fi
    if grep -q 'LocalNotifications addListener' app.log; then
      sleep 5
      if grep -iE 'not implemented|JS Eval error|GameCenter' app.log; then echo '::error::The 2.0 test app opened with an error'; exit 1; fi
      xcrun simctl io "$ID" screenshot preview.png
      echo '::notice::The 2.0 test app opened on a simulator'
      exit 0
    fi
  elif grep -q 'GameCenter addListener' app.log && grep -q 'LocalNotifications addListener' app.log; then
    if grep -iE 'not implemented|JS Eval error' app.log; then echo '::error::The app opened with an error'; exit 1; fi
    if grep -q 'GameCenter connect' app.log; then echo '::error::Game Center started without being asked'; exit 1; fi
    echo '::notice::Opened on a simulator. Reminders and Game Center are both connected to the page, and Game Center waits to be asked'
    exit 0
  fi
done
echo "::error::The page did not reach reminders or Game Center: $(tail -c 700 app.log | tr '\n' ' ')"
exit 1

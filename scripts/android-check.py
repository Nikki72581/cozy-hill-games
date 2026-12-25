"""Opens the built app on an Android emulator and tries it (.github/workflows/android.yml).

Opens every game, checks that Back returns to the home screen, and saves
screenshots in android-check/. It answers "Don't count my play" first, so
these visits never reach the real play counts.
"""
import json, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

APP = 'com.cozyhillgames.app'
OUT = 'android-check'
os.makedirs(OUT, exist_ok=True)


def adb(*a, binary=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=90)
    return r.stdout if binary else r.stdout.decode(errors='replace')


def screen():
    """Everything readable on screen: [(text, (left, top, right, bottom))]"""
    adb('shell', 'rm', '-f', '/sdcard/ui.xml')
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml')
    xml = adb('shell', 'cat', '/sdcard/ui.xml')
    try:
        root = ET.fromstring(xml[xml.index('<?xml'):])
    except (ValueError, ET.ParseError):
        return []
    found = []
    for n in root.iter('node'):
        text = ' '.join(filter(None, (n.get('text'), n.get('content-desc')))).strip()
        if text:
            found.append((text, tuple(map(int, re.findall(r'\d+', n.get('bounds'))))))
    return found


def wait_for(text, seconds=60):
    end = time.time() + seconds
    while time.time() < end:
        for t, b in screen():
            if text.lower() in t.lower() and b[2] > b[0] and b[3] > b[1]:
                return b
        time.sleep(1)
    shot('problem')
    sys.exit(f'::error::Never saw "{text}". On screen: {[t for t, _ in screen()][:25]}')


def tap(b):
    adb('shell', 'input', 'tap', str((b[0] + b[2]) // 2), str((b[1] + b[3]) // 2))


def shot(name):
    with open(f'{OUT}/{name}.png', 'wb') as f:
        f.write(adb('exec-out', 'screencap', '-p', binary=True))


def in_front():
    return APP in ''.join(l for l in adb('shell', 'dumpsys', 'activity', 'activities').splitlines() if 'ResumedActivity' in l)


adb('logcat', '-c')
adb('shell', 'am', 'start', '-W', '-n', f'{APP}/.MainActivity')
tap(wait_for("Don't count my play", 120))
wait_for('Your games')
time.sleep(1)
shot('home')

height = int(re.findall(r'x(\d+)', adb('shell', 'wm', 'size'))[-1])
for game in json.load(open('games.json'))['games']:
    name, tagline = game['name'], game['tagline']
    for _ in range(6):
        hit = [b for t, b in screen() if tagline.lower() in t.lower() and b[3] - b[1] > 8 and b[3] < height * .93]
        if hit:
            break
        adb('shell', 'input', 'swipe', '300', str(int(height * .7)), '300', str(int(height * .45)), '400')
        time.sleep(1)
    else:
        shot('problem')
        sys.exit(f'::error::Could not find {name} on the home screen')
    tap(hit[0])
    time.sleep(8)
    shot(game['id'])
    if any('Your games' in t for t, _ in screen()):
        sys.exit(f'::error::{name} did not open')
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    wait_for('Your games')
    if not in_front():
        sys.exit(f'::error::Back from {name} left the app')
    print(f'{name}: opened, and Back went home')

adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
time.sleep(3)
if in_front():
    sys.exit('::error::Back on the home screen did not leave the app')

errors = [l for l in adb('logcat', '-d').splitlines() if 'FATAL EXCEPTION' in l or ('Capacitor/Console' in l and ' E ' in l)]
for l in errors[:10]:
    print(f'::warning::{l[:300]}')
if any('FATAL' in l for l in errors):
    sys.exit('::error::The app crashed')
print('::notice::All five games opened, Back went home from each, and Back on the home screen left the app')

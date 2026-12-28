"""The home page's pictures.

    python3 docs/art/home.py SHOTS KINDRED app/art              # pip install numpy opencv-python-headless pillow
    python3 docs/art/home.py --site SHOTS KINDRED website/public/art     the same tiles for the website: bigger, a little taller, no banner

SHOTS holds pictures of the games themselves, GAME-light.png and GAME-dark.png, with nothing covering the puzzle:
  untangle        Woodland Cabin, level 2, on a 900 by 700 screen
  spheresweeper   Garden, level 1 before the first tap, on a 900 by 700 screen
  sandfall        Classic Paper, scene 1 before the first tap, on a 402 by 874 phone
  pour            Winter Frost, level 4, on a 402 by 874 phone
KINDRED is a copy of that game's repo: its tile is laid out here from its own Candy Shop cards.

GAME-light.webp, GAME-dark.webp   each game's tile. Every game shows off a different theme
hill.webp                         the banner: the little house at night, in layers of cut paper
Make them again whenever a theme's artwork changes.
"""
import cv2, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
SHOTS, KINDRED, OUT = sys.argv[-3:]
SITE = '--site' in sys.argv; W, H, K2 = (560, 385, 1.6) if SITE else (560, 350, 1); SIZE = round(W * K2), round(H * K2)
save = lambda im, name, q=82: im.convert('RGB').save(f'{OUT}/{name}.webp', quality=q, method=6)

CROPS = dict(untangle=(900, 60, 158, 828), spheresweeper=(900, 59, 88, 843), sandfall=(402, 36, 126, 366), pour=(402, 0, 150, 402))  # how wide the screen is, then left, top and right
for game, (wide, x0, y0, x1) in CROPS.items():
    if game in ('untangle', 'pour'): y0 -= (x1 - x0) * (H - 350) / W / 2       # a taller tile shows a little more above and below
    else: trim = (x1 - x0) * (1 - 350 / H) / 2; x0 += trim; x1 -= trim          # or a little less at the sides, where the game's own bar is too close
    for t in ('light', 'dark'): im = Image.open(f'{SHOTS}/{game}-{t}.png').convert('RGB'); k = im.width / wide; save(im.crop(tuple(round(v * k) for v in (x0, y0, x1, y0 + (x1 - x0) * H / W))).resize(SIZE, Image.LANCZOS), f'{game}-{t}')

# ---- Kindred: a word on each side of a card back, on the iced table
S = 3; font = ImageFont.truetype(f'{KINDRED}/fonts/CabinCondensed-SemiBold.woff2', 40 * S)
multiply = lambda tex, a, b, w, h: Image.fromarray((np.asarray(tex.convert('RGB').resize((w, h), Image.LANCZOS)).astype(np.float32) / 255 * (np.array(a, np.float32) * (1 - np.linspace(0, 1, h)[:, None, None]) + np.array(b, np.float32) * np.linspace(0, 1, h)[:, None, None])).astype(np.uint8))
for t, cloth, face, line, edge, ink in (('light', ((216, 200, 240), (203, 185, 232)), ((255, 255, 255), (255, 244, 247)), '#f0b7c7', '#e497ad', '#4a2533'), ('dark', ((63, 53, 104), (52, 43, 90)), ((88, 70, 120), (73, 58, 103)), '#8a74b4', '#17112c', '#fbe9f4')):
    im = multiply(Image.open(f'{KINDRED}/assets/candy/icing.webp'), *cloth, W * S, W * S).crop((0, 0, W * S, H * S)).convert('RGBA'); cw, ch, r = 156 * S, 211 * S, 20 * S
    def card(x, y, turn, word):
        shape = Image.new('L', (cw, ch)); ImageDraw.Draw(shape).rounded_rectangle((0, 0, cw - 1, ch - 1), r, fill=255); body = multiply(Image.open(f'{KINDRED}/assets/shared/paper.webp').resize((cw, cw)).crop((0, 0, cw, cw)), *face, cw, ch); d = ImageDraw.Draw(body)
        if word: d.rounded_rectangle((8 * S, 8 * S, cw - 8 * S, ch - 8 * S), r - 7 * S, outline=line, width=S + 1); d.text((cw / 2, ch / 2), word, font=font, fill=ink, anchor='mm')
        else: b = 7 * S; inner = Image.new('L', (cw - 2 * b, ch - 2 * b)); ImageDraw.Draw(inner).rounded_rectangle((0, 0, cw - 2 * b - 1, ch - 2 * b - 1), r - b, fill=255); body.paste(Image.open(f'{KINDRED}/assets/candy/back-{t}.webp').convert('RGB').resize(inner.size, Image.LANCZOS), (b, b), inner)
        full = Image.new('RGBA', (cw + 80 * S, ch + 80 * S)); full.paste(edge, (40 * S, 44 * S), shape); full.paste(body, (40 * S, 40 * S), shape); full = full.rotate(turn, Image.BICUBIC); a = full.getchannel('A'); at = (round(x * S - full.width / 2), round(y * S - full.height / 2))
        shade = Image.new('RGBA', full.size, (40, 18, 60, 0)); shade.putalpha(a.filter(ImageFilter.GaussianBlur(9 * S)).point(lambda v: int(v * .45))); im.alpha_composite(shade, (at[0] + 4 * S, at[1] + 9 * S)) if min(at) >= 0 else im.paste(shade, (at[0] + 4 * S, at[1] + 9 * S), shade); im.paste(full, at, full)
    dy = (H - 350) // 2; card(118, 184 + dy, 9, 'FERN'); card(442, 184 + dy, -9, 'MOSS'); card(280, 170 + dy, 0, None); save(im.resize(SIZE, Image.LANCZOS), f'kindred-{t}')

if SITE: sys.exit()

# ---- the banner, drawn the way Kindred's Classic Paper card back is
K, U, V = 12, 160, 80
grain = np.asarray(Image.open(f'{KINDRED}/assets/shared/paper.webp').convert('L').resize((512, 512), Image.LANCZOS)).astype(np.float32); grain /= grain.mean()
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32); blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
h, w = V * K, U * K; sheet = lambda n: (1 + (np.roll(np.tile(grain, (h // 512 + 1, w // 512 + 1)), (n * 97, n * 61), (0, 1))[:h, :w] - 1) * 1.6)[..., None]; count = [1]
def poly(p): m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.round(np.asarray(p, float) * K * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return m.astype(np.float32) / 255
def down(m, y, x): return cv2.warpAffine(m, np.float32([[1, 0, x], [0, 1, y]]), (w, h))
def lay(m, color, lift):
    """One sheet of paper on top: its shadow, then its color with a bright cut edge along the top left."""
    global im
    count[0] += 1
    for s, off, k in ((lift * 1.5, lift, .42), (lift * .35, lift * .3, .25)): im = im * (1 - blur(down(m, off, off * .55), s)[..., None] * k)
    c = hexc(color) * sheet(count[0]); c = c + (255 - c) * np.clip(m - blur(down(m, 3, 2), 1), 0, 1)[..., None] * .30; im = im * (1 - m[..., None]) + c * m[..., None]
def score(x, y, m, k=.10):
    global im
    for d, v in ((0, 0.), (3.5, 255.)): a = np.zeros((h, w), np.uint8); cv2.polylines(a, [np.round((np.stack([x, y], 1) * K + (0, d)) * 16).astype(np.int32)], False, 255, 3, cv2.LINE_AA, 4); a = (blur(a.astype(np.float32) / 255, 1) * m * k)[..., None]; im = im * (1 - a) + v * a
im = hexc('#1d3645') * sheet(1); x = np.linspace(-6, U + 6, 300); below = lambda y: poly([*zip(x, y), (U + 6, V + 9), (-6, V + 9)])
for i in range(5): lay(below(2 + i * 9 + 1.6 * np.sin(x / U * 7.5 + i * .6 + 1)), ('#213d4d', '#1b3342')[i % 2], 4)
disc = lambda r: poly([(127 + r * np.cos(a), 19 + r * np.sin(a)) for a in np.linspace(0, 6.2832, 120)])
for r, c in ((16.5, '#2b4a5a'), (13.2, '#3d5c69'), (10, '#f3d7a4')): lay(disc(r), c, 5)
def pine(px, py, s): [lay(poly([(px - a * s, py - up * s), (px + a * s, py - up * s), (px, py - (up + b) * s)]), '#1d463f', 3) for a, b, up in ((4.6, 6.6, 0), (3.7, 5.8, 3.4), (2.7, 5, 6.6))]
for j, (c, base, amp, phase, f) in enumerate((('#38566a', 45, 8, 1.2, 1.5), ('#2f6660', 62, 5, 3.6, 1.05), ('#22504a', 73, 3, .4, .9))):
    line = lambda q: base + amp * np.sin(np.asarray(q) / U * 6.2832 * f + phase); y = line(x); m = below(y); lay(m, c, 9); [score(x, y + d, m) for d in (2, 4)]
    if j == 1:
        for px, s in ((113, .7), (151, .95), (156.5, .7)): pine(px, float(line(px)) + 1, s)
        hx, hy, s = 134, float(line(134)) + 1.2, .92
        for p, c2, lift in (([(-9, 0), (-9, -9), (9, -9), (9, 0)], '#16282f', 5), ([(-11.5, -8.4), (0, -17.5), (11.5, -8.4)], '#0f1f26', 5), ([(-2.4, -2.6), (-2.4, -7.3), (2.4, -7.3), (2.4, -2.6)], '#ffc766', 1.5)): lay(poly([(hx + a * s, hy + b * s) for a, b in p]), c2, lift)
glow = np.exp(-(np.hypot(np.arange(w)[None] / K - hx, np.arange(h)[:, None] / K - hy + 4.6) / 6) ** 2)[..., None] * .20; im = im + (hexc('#ffc766') - im) * glow
save(Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).resize((1120, 560), Image.LANCZOS), 'hill', 84)

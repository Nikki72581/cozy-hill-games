"""Puts every icon in its place, in every size, from the pictures in docs/art/icons.

    python3 docs/art/icons.py ..        # the folder holding all six repos; pip install pillow

NAME.webp         the icon, 1024 pixels square. NAME-round.webp is the same with more room around it, for Android,
                  which cuts icons to its own shape.

How the pictures were made: each shows one of the 2.0 themes, from the game's own artwork.
  cozy-hill       the little house at sunset in cut paper, drawn like the home page's banner (home.py)
  untangle        Woodland Cabin's cube, with a level made for the icon: three arrows, one on each side
  spheresweeper   Garden, level 1, with the first patch open and one flag
  sandfall        the River Valley scene
  pour            Winter Frost's shelf and three of its bottles
  kindred         Candy Shop's card back on two blank cards
"""
import sys
from pathlib import Path
from PIL import Image
HERE, ALL = Path(__file__).parent / 'icons', Path(sys.argv[1])
GAMES = dict(untangle='public/', spheresweeper='public/', sandfall='', pour='', kindred='')
master = lambda name: Image.open(HERE / f'{name}.webp').convert('RGB')
def put(name, size, to, fmt='png', colors=0):
    im = master(name).resize((size, size), Image.LANCZOS); to = ALL / to; to.parent.mkdir(parents=True, exist_ok=True)
    if fmt == 'webp': im.save(to, quality=86, method=6)
    else: (im.quantize(colors, dither=Image.Dither.FLOYDSTEINBERG) if colors else im).save(to, optimize=True)
for game, public in GAMES.items():
    at = f'{game}/{public}icons'
    put(game, 192, f'{at}/icon-192.png'); put(game, 512, f'{at}/icon-512.png', colors=256); put(f'{game}-round', 512, f'{at}/icon-round-512.png', colors=256)
    put(game, 180, f'{at}/apple-touch-icon.png'); put(game, 64, f'{at}/favicon.png'); put(game, 256, f'{at}/icon.webp', 'webp')
    for other in [*GAMES, 'cozy-hill']:
        if other != game: put(other, 160, f'{at}/games/{other}.webp', 'webp')
main = 'cozy-hill-games'
put('cozy-hill', 1024, f'{main}/resources/icon-1024.png'); put('cozy-hill', 1024, f'{main}/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png')
put('cozy-hill', 512, f'{main}/store/google-play/icon-512.png')
for at in ('app/icons', 'website/public/icons'): put('cozy-hill', 180, f'{main}/{at}/icon-180.png'); put('cozy-hill', 64, f'{main}/{at}/favicon.png')
put('cozy-hill', 1024, f'{main}/website/public/icons/icon-1024.png'); put('cozy-hill', 256, f'{main}/website/public/icons/cozy-hill.webp', 'webp')

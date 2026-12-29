set -e
# The icons are kept in public/icons, so a build doesn't depend on another site being up.
# If a game's icon changes, copy the new one there (games: public/icons/icon.svg in untangle,
# and public/icons/games/ for the others; the app: app/icons and resources in this repo).
cd public
for n in sandfall pour kindred spheresweeper untangle cozy-hill; do test -s icons/$n.svg; done
test -s icons/icon-180.png
test -s icons/icon-1024.png
# Analytics and footer links are now present in the source HTML.
# Verify that the build preserved these required elements.
grep -q '_vercel/insights/script.js' index.html
grep -q 'href="/support"' index.html
grep -q 'href="/privacy"' index.html
test -s fonts/ManropeVariable.ttf
for n in sandfall untangle pour kindred spheresweeper; do test -s art/$n.svg; done
# The timeline page, with the markers its weekly update uses.
for m in UPDATED "THIS WEEK" NEXT STORY; do grep -q "<!-- $m" timeline/index.html && grep -q "<!-- /$m -->" timeline/index.html; done
test -s timeline/timeline.css

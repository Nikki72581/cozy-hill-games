set -e
# The icons come from docs/art/icons.py in this repo.
cd public
test -s icons/cozy-hill.webp; test -s icons/favicon.png
test -s icons/icon-180.png
test -s icons/icon-1024.png
# Analytics and footer links are now present in the source HTML.
# Verify that the build preserved these required elements.
grep -q '_vercel/insights/script.js' index.html
grep -q 'href="/support"' index.html
grep -q 'href="/privacy"' index.html
test -s fonts/ManropeVariable.ttf
for n in sandfall untangle pour kindred spheresweeper; do test -s art/$n-light.webp; test -s art/$n-dark.webp; done
# The timeline still uses the old drawings. Move it to the new pictures when 2.0 is out, then delete the SVGs.
for n in sandfall untangle pour kindred spheresweeper; do test -s art/$n.svg; test -s icons/$n.svg; done
test -s icons/cozy-hill.svg
# The timeline page, with the markers its weekly update uses.
for m in UPDATED "THIS WEEK" NEXT STORY; do grep -q "<!-- $m" timeline/index.html && grep -q "<!-- /$m -->" timeline/index.html; done
test -s timeline/timeline.css

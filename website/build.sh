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

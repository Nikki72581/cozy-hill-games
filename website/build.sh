set -e
G=https://raw.githubusercontent.com/Nikki72581
U=$G/untangle/6441457d4e6c4d1f5fa4e8da11433c748015544d/public/icons
C=$G/cozy-hill-games/171c10b5070c6da13a51ee61055f272cfa84f5c0
mkdir -p public/icons && cd public/icons
for n in sandfall pour kindred spheresweeper; do curl -fsSLo $n.svg $U/games/$n.svg; done
curl -fsSLo untangle.svg $U/icon.svg
curl -fsSLo cozy-hill.svg $C/app/icons/icon.svg
curl -fsSLo icon-180.png $C/app/icons/icon-180.png
curl -fsSLo icon-1024.png $C/resources/icon-1024.png
# Analytics and footer links are now present in the source HTML.
# Verify that the build preserved these required elements.
cd ..
grep -q '_vercel/insights/script.js' index.html
grep -q 'href="/support"' index.html
grep -q 'href="/privacy"' index.html
test -s fonts/ManropeVariable.ttf
for n in sandfall untangle pour kindred spheresweeper; do test -s art/$n.svg; done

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
# Count visits with Vercel Web Analytics
cd ..
sed -i 's#</head>#<script defer src="/_vercel/insights/script.js"></script>\n</head>#' index.html
grep -q '_vercel/insights/script.js' index.html
# The home page's footer gets its Privacy and Support links here.
sed -i 's#<p>© 2026 Cozy Hill Games</p></div></footer>#<p>© 2026 Cozy Hill Games</p><nav aria-label="Footer"><a href="/privacy">Privacy</a><a href="/support">Support</a></nav></div></footer>#; s#^footer img{width:48px;border-radius:12px}$#&footer div{flex-wrap:wrap}footer nav{display:flex;gap:20px;margin-left:auto}footer nav a{display:inline-flex;align-items:center;min-height:44px;text-underline-offset:3px}#' index.html
grep -q 'href="/support"' index.html
grep -q 'footer nav a{' index.html

"""Contact sheet of the drum renders. Usage: python3 -I sheet.py <renders dir>"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

D = sys.argv[1]
ARCHIVO = os.environ.get('ARCHIVO')
LABELS = {
    '01-kit-pair-studio': 'Player’s pair, studio',
    '02-kit-red-clay': 'Kit bucket in red, soft clay',
    '03-kit-red-icon': 'Icon view, crossed sticks',
    '04-busker-stack-game': 'Busker’s stack, as in game',
    '05-player-stack-studio': 'Player’s stack, studio',
    '06-red-double-stands': 'Double bucket on stands',
    '07-paint-lineup': 'Every paint in the shop',
    '08-kit-faceted-closeup': 'As played: 16 facets',
    'r01-chrome': 'Remix: chrome', 'r02-lacquer': 'Remix: black lacquer, white head', 'r03-clay-tall': 'Remix: tall soft clay',
    'r04-jelly': 'Remix: orange jelly plastic', 'r05-gold': 'Remix: gold trophy', 'r06-two-tone': 'Remix: squat two-tone',
    'r07-neon': 'Remix: neon rim', 'r08-stack': 'Remix: three-bucket stack', 'r09-frost': 'Remix: frosted glass',
}
TITLE = os.environ.get('TITLE', 'Bucket Battle · drum renders from the game’s own models')
names = [n for n in LABELS if os.path.exists(os.path.join(D, n + '.png'))]
CW, M, LH = 760, 48, 56
font = ImageFont.truetype(ARCHIVO, 26) if ARCHIVO else ImageFont.load_default()
big = ImageFont.truetype(ARCHIVO, 46) if ARCHIVO else font
tiles = []
for n in names:
    im = Image.open(os.path.join(D, n + '.png')).convert('RGB')
    wide = im.width > im.height
    w = CW * 2 + M if wide else CW
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    tiles.append((n, im, wide))
rows, row = [], []
for t in tiles:
    if t[2]:
        if row: rows.append(row); row = []
        rows.append([t])
    else:
        row.append(t)
        if len(row) == 2: rows.append(row); row = []
if row: rows.append(row)
W = M * 3 + CW * 2
H = 150 + sum(max(t[1].height for t in r) + LH + M for r in rows)
sheet = Image.new('RGB', (W, H), (251, 244, 230))
d = ImageDraw.Draw(sheet)
d.text((M, 50), TITLE, fill=(28, 23, 20), font=big)
y = 150
for r in rows:
    x = M
    for n, im, _ in r:
        sheet.paste(im, (x, y))
        d.text((x, y + im.height + 12), f"{n.split('-')[0].lstrip('r')}  {LABELS[n]}", fill=(76, 64, 56), font=font)
        x += im.width + M
    y += max(t[1].height for t in r) + LH + M
sheet.save(os.path.join(D, 'contact-sheet.jpg'), quality=90)
print('contact-sheet.jpg', W, H)

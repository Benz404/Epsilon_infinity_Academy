"""Makes every logo/icon file from tools/logo-source.jpg (the round seal on a white square).
Run:  python3 tools/make-logo.py     (needs Pillow; dev only, the site itself does not need it)"""
from PIL import Image, ImageChops, ImageDraw
import os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(root, 'assets', 'img')
src = Image.open(os.path.join(root, 'tools', 'logo-source.jpg')).convert('RGB')
# 1. find the circle: everything that is not (almost) white
diff = ImageChops.difference(src, Image.new('RGB', src.size, (255, 255, 255))).convert('L').point(lambda v: 255 if v > 24 else 0)
l, t, r, b = diff.getbbox()
cx, cy, rad = (l + r) / 2, (t + b) / 2, max(r - l, b - t) / 2 + 1
# 2. crop a square around it, then cut a smooth circular edge so no white corners show on cream or dark backgrounds
S = 4  # supersample for a clean edge
side = int(round(rad * 2))
sq = src.crop((int(cx - rad), int(cy - rad), int(cx - rad) + side, int(cy - rad) + side)).resize((side * S // S, side * S // S))
big = sq.resize((1024, 1024), Image.LANCZOS)
mask = Image.new('L', (1024 * S, 1024 * S), 0)
ImageDraw.Draw(mask).ellipse((0, 0, 1024 * S - 1, 1024 * S - 1), fill=255)
mask = mask.resize((1024, 1024), Image.LANCZOS)
logo = big.convert('RGBA'); logo.putalpha(mask)
def save(img, name, **kw): img.save(os.path.join(out, name), optimize=True, **kw)
save(logo.resize((512, 512), Image.LANCZOS), 'logo-512.png')          # structured data + sharing
for n in (128, 256):                                                    # header/footer and loader (WebP keeps them small)
    save(logo.resize((n, n), Image.LANCZOS), 'logo-%d.webp' % n, quality=92, method=6)
save(logo.resize((64, 64), Image.LANCZOS), 'favicon-64.png')
paper = (250, 247, 240, 255)
def tile(n, pad):
    bg = Image.new('RGBA', (n, n), paper); k = n - 2 * pad
    bg.alpha_composite(logo.resize((k, k), Image.LANCZOS), (pad, pad)); return bg.convert('RGB')
save(tile(180, 14), 'apple-touch-icon.png'); save(tile(192, 16), 'icon-192.png'); save(tile(512, 40), 'icon-512.png')
print('logo files written', (l, t, r, b))

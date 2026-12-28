#!/usr/bin/env python3
"""Offline versions: XyrmaMobile.apk and the Windows folder. Run after ../build.sh:  python3 build_offline.py OUTDIR"""
import base64, io, os, shutil, sys, zipfile
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'android'))
import apk, dex

VERSION_CODE, VERSION = 6, '1.5'
VENDOR = os.path.join(HERE, 'vendor')
CDN = '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>'
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'out')
os.makedirs(OUT, exist_ok=True)

def read(*p):
    with open(os.path.join(*p), 'rb') as f:
        return f.read()


def page(app):
    html = read(HERE, '..', '..', 'xyrma-mobile.html').decode()
    faces = ''.join('@font-face{font-family:"%s";src:url(data:font/ttf;base64,%s) format("truetype");font-weight:100 900;font-display:block}\n'
                    % (name, base64.b64encode(read(VENDOR, file)).decode()) for name, file in (('Exo 2', 'Exo2.ttf'), ('Unbounded', 'Unbounded.ttf')))
    lines = [l for l in html.split('\n') if not (l.startswith('<link') and 'fonts.g' in l)]
    html = '\n'.join(lines)
    assert html.count(CDN) == 1
    html = html.replace(CDN, '<script src="three.min.js"></script>\n<script>window.%s = true;</script>' % ('XYRMA_APP' if app else 'XYRMA_PC'))
    html = html.replace('<style>[hidden]', '<style>\n' + faces + '</style>\n<style>[hidden]', 1)
    assert 'fonts.googleapis' not in html and 'cdnjs' not in html
    return html.encode()


def icon(size):
    s = 768
    grad = Image.new('RGB', (s, s))
    stops = [(255, 61, 154), (255, 138, 61), (255, 210, 58)]
    d = ImageDraw.Draw(grad)
    for i in range(2 * s):
        t = i / (2 * s - 1) * 2
        a, b = stops[min(int(t), 1)], stops[min(int(t), 1) + 1]
        f = t - min(int(t), 1)
        d.line([(i, 0), (0, i)], fill=tuple(round(a[k] + (b[k] - a[k]) * f) for k in range(3)), width=2)
    mask = Image.new('L', (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=s // 4, fill=255)
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    img.paste(grad, (0, 0), mask)
    font = ImageFont.truetype(os.path.join(VENDOR, 'Unbounded.ttf'), 430)
    font.set_variation_by_axes([900])
    ImageDraw.Draw(img).text((s / 2, s / 2), 'X', font=font, fill=(11, 10, 22, 255), anchor='mm')
    return img.resize((size, size), Image.LANCZOS)


LICENSES = [('three.js (MIT)', 'three-LICENSE.txt'), ('Exo 2 (OFL)', 'Exo2-OFL.txt'), ('Unbounded (OFL)', 'Unbounded-OFL.txt')]
licenses = ''.join('==== %s ====\n%s\n\n' % (n, read(VENDOR, f).decode()) for n, f in LICENSES).encode()

MUSIC = {n: read(HERE, '..', 'music', n) for n in ('theme.mp3', 'theme-vocal.mp3')}

# ---------- Android ----------
png = io.BytesIO()
icon(192).save(png, 'PNG')
entries = [('AndroidManifest.xml', apk.manifest(VERSION_CODE, VERSION), True), ('classes.dex', dex.build_dex(), True),
           ('resources.arsc', apk.resources(), False), ('res/icon.png', png.getvalue(), False),
           ('assets/index.html', page(True), True), ('assets/three.min.js', read(VENDOR, 'three.min.js'), True),
           ('assets/licenses.txt', licenses, True)]
entries += [('assets/music/' + n, d, False) for n, d in MUSIC.items()]
key = os.path.join(HERE, 'android', 'xyrma-key.pem')
with open(os.path.join(OUT, 'XyrmaMobile.apk'), 'wb') as f:
    f.write(apk.sign(*apk.make_zip(entries), key))

# ---------- Windows ----------
def bat(text):
    return text.replace('\n', '\r\n').encode()


win = {
    'game/index.html': page(False),
    'game/three.min.js': read(VENDOR, 'three.min.js'),
    'game/licenses.txt': licenses,
    'Play.bat': bat(read(HERE, 'windows', 'Play.bat').decode()),
    'server.ps1': bat(read(HERE, 'windows', 'server.ps1').decode()),
    'README.txt': b'\xef\xbb\xbf' + bat(read(HERE, 'windows', 'README.txt').decode()),
}
win.update({'game/music/' + n: d for n, d in MUSIC.items()})
ico = io.BytesIO()
icon(256).save(ico, 'ICO', sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
win['game/icon.ico'] = ico.getvalue()
with zipfile.ZipFile(os.path.join(OUT, 'XyrmaMobile-Windows.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    for name, data in win.items():
        z.writestr('Xyrma Mobile/' + name, data)
for f in ('XyrmaMobile.apk', 'XyrmaMobile-Windows.zip'):
    print(f, os.path.getsize(os.path.join(OUT, f)))

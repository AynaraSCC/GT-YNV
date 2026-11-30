# Genera los GIFs animados del Golden Ticket, uno por número (assets/tickets/000.gif … 999.gif).
# Uso: python3 tools/generar-tickets-gif.py <carpeta-fuentes> assets/tickets 0-999
# La carpeta de fuentes debe tener: cg600.ttf (Cormorant Garamond 600), cg500i.ttf (Cormorant Garamond 500 itálica), dm600.ttf (DM Sans 600).
# Requiere: pip install pillow numpy  (y Pillow con soporte "raqm" para los números alineados).
import sys, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FONTS = sys.argv[1]; OUT = sys.argv[2]; NUMS = sys.argv[3]
W, H = 520, 296
BG = (11, 10, 8)
TX, TY, TW, TH = 24, 20, 472, 252          # rectángulo del ticket
INK = (36, 26, 12)

f_num = ImageFont.truetype(f"{FONTS}/cg600.ttf", 128, layout_engine=ImageFont.Layout.RAQM)
f_ita = ImageFont.truetype(f"{FONTS}/cg500i.ttf", 23)
f_sm = ImageFont.truetype(f"{FONTS}/dm600.ttf", 12)
f_xs = ImageFont.truetype(f"{FONTS}/dm600.ttf", 10)

def spaced(d, xy, text, font, fill, spacing=3.2, anchor="l"):
    w = sum(d.textlength(c, font=font) + spacing for c in text) - spacing
    x, y = xy
    if anchor == "r": x -= w
    if anchor == "m": x -= w / 2
    for c in text:
        d.text((x, y), c, font=font, fill=fill)
        x += d.textlength(c, font=font) + spacing

def star(d, cx, cy, r, fill):
    k = r * 0.22
    d.polygon([(cx, cy - r), (cx + k, cy - k), (cx + r, cy), (cx + k, cy + k), (cx, cy + r), (cx - k, cy + k), (cx - r, cy), (cx - k, cy - k)], fill=fill)

# --- base dorada (sin número) ---
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
t = np.clip(((xx - TX) / TW) * 0.75 + ((yy - TY) / TH) * 0.25, 0, 1)
stops = [(0, (150, 115, 58)), (0.48, (236, 214, 158)), (0.62, (226, 198, 136)), (1, (160, 123, 62))]
gold = np.zeros((H, W, 3), np.float32)
for (a, ca), (b, cb) in zip(stops, stops[1:]):
    m = (t >= a) & (t <= b); u = ((t - a) / (b - a))[m][:, None]
    gold[m] = np.array(ca) * (1 - u) + np.array(cb) * u

mask = Image.new("L", (W, H), 0); md = ImageDraw.Draw(mask)
md.rounded_rectangle([TX, TY, TX + TW, TY + TH], radius=6, fill=255)
for cx in (TX, TX + TW):  # muescas laterales
    md.ellipse([cx - 16, TY + TH / 2 - 16, cx + 16, TY + TH / 2 + 16], fill=0)
mask_np = np.asarray(mask, np.float32)[..., None] / 255

shadow = Image.new("L", (W, H), 0); ImageDraw.Draw(shadow).rounded_rectangle([TX + 4, TY + 10, TX + TW + 4, TY + TH + 10], radius=8, fill=150)
shadow = np.asarray(shadow.filter(ImageFilter.GaussianBlur(10)), np.float32)[..., None] / 255
bg = np.array(BG, np.float32) * (1 - shadow * 0.0)  # sin sombra: el fondo debe ser idéntico al del correo

def compose(gold_layer):
    return gold_layer * mask_np + bg * (1 - mask_np)

base = Image.fromarray(compose(gold).astype(np.uint8))
d = ImageDraw.Draw(base)
line = (120, 90, 40)
d.rounded_rectangle([TX + 14, TY + 14, TX + TW - 14, TY + TH - 14], radius=3, outline=(128, 96, 44), width=1)
spaced(d, (TX + 32, TY + 28), "GOLDEN TICKET", f_sm, INK)
spaced(d, (TX + TW - 32, TY + 28), "YENOVA CUPCAKES", f_sm, INK, anchor="r")
d.line([TX + 32, TY + 52, TX + TW - 32, TY + 52], fill=line, width=1)
d.line([TX + 32, TY + TH - 52, TX + TW - 32, TY + TH - 52], fill=line, width=1)
spaced(d, (TX + 32, TY + TH - 38), "NOCHE DE GALA", f_xs, INK, spacing=3)
d.text((TX + TW - 32, TY + TH - 45), "A night to remember", font=f_ita, fill=INK, anchor="ra")
star(d, TX + TW / 2, TY + TH - 32, 7, INK)
spaced(d, (TX + 32, TY + 72), "Nº", f_xs, INK, spacing=2)
base_np = np.asarray(base, np.float32)

SPARKS = [(TX + 64, TY + 110, 8), (TX + TW - 70, TY + 92, 10), (TX + TW - 100, TY + 180, 6), (TX + 95, TY + 178, 5)]
N_SHINE = 8

def frames_for(num):
    txt = Image.new("L", (W, H), 0)
    ImageDraw.Draw(txt).text((W / 2, TY + TH / 2 - 2), num, font=f_num, fill=255, anchor="mm", features=["lnum"])
    tm = np.asarray(txt, np.float32)[..., None] / 255
    # número con leve relieve
    emb = Image.fromarray((tm[..., 0] * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    em = np.asarray(emb, np.float32)[..., None] / 255
    shifted = np.roll(np.roll(em, 2, axis=0), 1, axis=1)
    img0 = base_np * (1 - shifted * 0.18) + np.array([255, 240, 200]) * shifted * 0.18 * 0  # sombra clara
    img0 = img0 * (1 - tm) + np.array(INK, np.float32) * tm
    frames = []
    diag = (xx - TX) + (yy - TY) * 0.55
    span = TW + TH * 0.55
    for i in range(N_SHINE + 1):
        img = img0.copy()
        if i < N_SHINE:
            c = -80 + (span + 160) * i / (N_SHINE - 1)
            band = np.exp(-((diag - c) / 30) ** 2)[..., None] * mask_np * 0.55
            img = img * (1 - band) + 255 * band
        im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
        dd = ImageDraw.Draw(im)
        for k, (sx, sy, r) in enumerate(SPARKS):
            s = 0.5 + 0.5 * math.sin(i / N_SHINE * 2 * math.pi + k * 1.7)
            if i == N_SHINE: s = 0.8
            star(dd, sx, sy, r * (0.4 + 0.8 * s), (255, 248, 225))
        frames.append(im)
    return frames

# paleta común (una sola para todos los números: rápido y consistente)
sample = frames_for("888")
strip = Image.new("RGB", (W, H * 3)); [strip.paste(sample[j], (0, H * k)) for k, j in enumerate((0, 3, N_SHINE))]
PAL = strip.quantize(colors=96, method=Image.Quantize.MAXCOVERAGE)
# forzar que el color de fondo exista exacto en la paleta (para que se funda con el correo)
_p = PAL.getpalette()[:96 * 3]
_i = min(range(96), key=lambda k: sum((_p[k * 3 + j] - BG[j]) ** 2 for j in range(3)))
_p[_i * 3:_i * 3 + 3] = list(BG)
PAL.putpalette(_p)

os.makedirs(OUT, exist_ok=True)
a, b = map(int, NUMS.split("-"))
for n in range(a, b + 1):
    num = f"{n:03d}"
    fr = [f.quantize(palette=PAL, dither=Image.Dither.NONE) for f in frames_for(num)]
    dur = [85] * N_SHINE + [1800]
    fr[0].save(f"{OUT}/{num}.gif", save_all=True, append_images=fr[1:], duration=dur, loop=0, optimize=True, disposal=1)
print("ok")

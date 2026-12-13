# Dış tren: retro-fütüristik buharlı lokomotif gövdesi (tekerlekler/biyeller ayrı). Koordinatlar three.js'te verilir
# (ön = -z, kabin z ~2.75); dtcommon.T Blender'a çevirir. Materyal adları skin yuvalarıyla aynı: body/brass/dark/trim/glow.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math
import dtmodel
import dtcommon
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.2, 1.1, 0.55)
reset()
body = mat('body', '#6f5aa8', metal=0.5, rough=0.35)
brass = mat('brass', '#d9a441', metal=0.9, rough=0.28)
dark = mat('dark', '#2a2630', metal=0.6, rough=0.45)
trim = mat('trim', '#e8c76a', metal=0.9, rough=0.25)
glow = mat('glow', '#ffe6a8', emit='#ffe6a8', emit_strength=3.0)

# ------------------------------------------------------------ Şasi, yürüme platformları, korkuluk
box3('sasi', (2.3, 0.45, 9.4), (0, 0.95, 0.4), dark, bevel=0.03)
box3('sasi_alt', (1.6, 0.3, 9.0), (0, 0.62, 0.4), dark, bevel=0.02)
for sx in (-1, 1):
    box3('platform', (0.32, 0.08, 6.8), (sx * 1.28, 1.25, -0.8), dark, bevel=0.015)
    box3('platform_serit', (0.04, 0.12, 6.8), (sx * 1.44, 1.18, -0.8), trim, bevel=0.008)
    # baklava şeritleri
    for i in range(22):
        box3('baklava', (0.2, 0.012, 0.05), (sx * 1.28, 1.296, -4.0 + i * 0.3), trim)
    # korkuluk
    tube3('korkuluk', [(sx * 1.42, 1.75, -4.0), (sx * 1.42, 1.75, 1.2)], 0.022, brass, sides=8)
    tube3('korkuluk_alt', [(sx * 1.42, 1.5, -3.6), (sx * 1.42, 1.5, 1.2)], 0.015, brass, sides=6)
    for z in (-3.6, -2.2, -0.8, 0.6, 1.2):
        tube3('korkuluk_dikme', [(sx * 1.42, 1.29, z), (sx * 1.42, 1.75, z)], 0.02, brass, sides=6)
        sphere3('korkuluk_top', 0.04, (sx * 1.42, 1.77, z), brass, segs=8, rings=4)
    # kazan tutamağı
    tube3('kazan_tutamak', [(sx * 1.08, 2.8, -4.2), (sx * 1.08, 2.8, 1.0)], 0.02, brass, sides=8)
    for z in (-3.8, -2.4, -1.0, 0.4):
        tube3('tutamak_dikme', [(sx * 1.08, 2.8, z), (sx * 0.9, 2.62, z)], 0.015, brass, sides=6)
    # rüya ışığı şeridi (kazan yanı) ve braketleri
    box3('isik_serit', (0.05, 0.05, 5.2), (sx * 1.0, 1.55, -1.3), glow)
    for z in (-3.5, -2.1, -0.7, 0.7):
        box3('isik_braket', (0.2, 0.05, 0.08), (sx * 0.92, 1.55, z), dark)

# ------------------------------------------------------------ Kazan
cylz('kazan', 1.02, 5.6, (0, 2.15, -1.3), body, sides=72)
riv = []
for z in (-3.6, -2.2, -0.8, 0.6):
    torusz('kazan_bant', 1.04, 0.06, (0, 2.15, z), trim, major=48, minor=6)
    for i in range(32):
        a = 2 * math.pi * i / 32
        riv.append(((1.1 * math.cos(a), 2.15 + 1.1 * math.sin(a), z), (math.cos(a), math.sin(a), 0)))
rivets3('kazan_percin', riv, brass, r=0.03, h=0.02, n=5)
# kazan boyuna dikişi
box3('kazan_dikis', (0.06, 0.02, 5.4), (0, 3.18, -1.3), trim)
# kazan altı gövde gölgesi: alt kuşak
box3('kazan_kusak', (0.9, 0.1, 5.2), (0, 1.1, -1.3), dark, bevel=0.01)
for z in (-3.0, -1.3, 0.4):
    box3('kazan_ayak', (1.0, 0.45, 0.25), (0, 1.35, z), dark, bevel=0.02)

# ------------------------------------------------------------ Duman kutusu ve yıldızlı ön kapak
cylz('duman_kutusu', 1.08, 1.2, (0, 2.15, -4.4), dark, sides=64)
torusz('duman_halka_a', 1.09, 0.05, (0, 2.15, -3.8), trim, major=48, minor=6)
torusz('duman_halka_b', 1.09, 0.05, (0, 2.15, -5.0), trim, major=48, minor=6)
torusz('duman_isik', 1.1, 0.018, (0, 2.15, -3.8), glow, major=48, minor=5)
lathe_z('on_kapak', [(0.98, 0), (0.98, 0.03), (0.9, 0.06), (0.62, 0.1), (0.3, 0.12), (0.0, 0.125)],
        (0, 2.15, -5.0), dark, sides=56)
torusz('kapak_cerceve', 0.98, 0.06, (0, 2.15, -5.02), trim, major=48, minor=6)
star = []
for i in range(10):
    a = math.pi / 2 + i * math.pi / 5
    rr = 0.55 if i % 2 == 0 else 0.23
    star.append((rr * math.cos(a), 2.15 + rr * math.sin(a)))
xy_extrude3('yildiz', star, -5.15, -5.105, trim)
cylz('kapak_kol', 0.1, 0.1, (0, 2.15, -5.17), brass, sides=20, bevel=0.01)
riv = []
for i in range(16):
    a = 2 * math.pi * i / 16
    riv.append(((0.8 * math.cos(a), 2.15 + 0.8 * math.sin(a), -5.0 - 0.07 * (1 - 0.64 * math.cos(0))), (0, 0, -1)))
rivets3('kapak_percin', riv, brass, r=0.03, h=0.02, n=5)
for i in range(8):
    a = 2 * math.pi * i / 8 + math.pi / 8
    box3('kapak_kenet', (0.16, 0.1, 0.07), (1.0 * math.cos(a), 2.15 + 1.0 * math.sin(a), -5.09), brass,
         rot=(0, 0, math.degrees(a)))

# ------------------------------------------------------------ Baca
lathe_v('baca', [(0.5, 3.1), (0.44, 3.18), (0.37, 3.3), (0.34, 3.5), (0.34, 3.9), (0.38, 4.12), (0.5, 4.33),
                 (0.6, 4.55), (0.62, 4.68), (0.6, 4.72), (0.54, 4.72), (0.52, 4.65)], (0, 0, -4.3), dark, sides=48)
torusv('baca_halka', 0.6, 0.06, (0, 4.68, -4.3), trim, major=36, minor=6)
torusv('baca_bilezik', 0.355, 0.035, (0, 3.45, -4.3), brass, major=32, minor=6)
torusv('baca_taban', 0.47, 0.04, (0, 3.2, -4.3), trim, major=32, minor=6)

# ------------------------------------------------------------ Buhar ve kum domları, valf
lathe_v('buhar_dom', [(0.62, 3.0), (0.62, 3.12), (0.56, 3.24), (0.45, 3.38), (0.36, 3.52), (0.3, 3.62), (0.2, 3.72),
                      (0.1, 3.8), (0.0, 3.82)], (0, 0, -2.2), brass, sides=40, cap=False)
torusv('buhar_dom_halka', 0.6, 0.045, (0, 3.14, -2.2), trim, major=36, minor=6)
torusv('buhar_dom_halka2', 0.34, 0.03, (0, 3.58, -2.2), trim, major=28, minor=5)
lathe_v('emniyet_valfi', [(0.07, 3.82), (0.07, 3.9), (0.05, 3.95), (0.04, 4.1), (0.06, 4.14), (0.06, 4.2), (0.03, 4.25),
                          (0.0, 4.27)], (0, 0, -2.2), brass, sides=16, cap=False)
lathe_v('kum_dom', [(0.5, 3.0), (0.5, 3.1), (0.45, 3.2), (0.36, 3.32), (0.28, 3.42), (0.18, 3.52), (0.08, 3.58), (0.0, 3.6)],
        (0, 0, -0.6), brass, sides=36, cap=False)
torusv('kum_dom_halka', 0.5, 0.04, (0, 3.1, -0.6), trim, major=32, minor=6)
box3('kum_boru', (0.05, 0.05, 0.5), (0, 3.5, -0.3), brass)

# ------------------------------------------------------------ Çan ve düdük
box3('can_semer', (0.6, 0.1, 0.5), (0, 3.2, -1.4), dark, bevel=0.02)
for sx in (-1, 1):
    box3('can_destek', (0.06, 0.55, 0.12), (sx * 0.3, 3.45, -1.4), dark, bevel=0.01)
lathe_v('can', [(0.37, 3.3), (0.33, 3.34), (0.27, 3.42), (0.2, 3.56), (0.14, 3.68), (0.06, 3.76), (0.0, 3.78)],
        (0, 0, -1.4), brass, sides=36, cap=False)
cylx('can_mil', 0.025, 0.7, (0, 3.74, -1.4), dark, sides=10)
lathe_v('dudu', [(0.09, 3.1), (0.09, 3.2), (0.06, 3.25), (0.06, 3.4), (0.1, 3.45), (0.1, 3.62), (0.08, 3.66), (0.0, 3.68)],
        (0.3, 0, 0.9), brass, sides=20, cap=False)
cylv('dudu_kol', 0.012, 0.28, (0.3, 3.78, 0.9), brass, sides=6)

# ------------------------------------------------------------ Silindirler
for sx in (-1, 1):
    cylz('silindir', 0.36, 1.4, (sx * 1.15, 1.35, -3.3), dark, sides=32, bevel=0.01)
    torusz('silindir_halka', 0.37, 0.04, (sx * 1.15, 1.35, -2.6), trim, major=32, minor=5)
    torusz('silindir_halka', 0.37, 0.04, (sx * 1.15, 1.35, -4.0), trim, major=32, minor=5)
    lathe_z('silindir_kapak', [(0.34, 0), (0.3, 0.05), (0.2, 0.09), (0.0, 0.1)], (sx * 1.15, 1.35, -4.0), brass, sides=28)
    lathe_z('silindir_kapak', [(0.34, 0), (0.3, -0.05), (0.2, -0.09), (0.0, -0.1)], (sx * 1.15, 1.35, -2.6), brass, sides=28)
    box3('buhar_sandigi', (0.4, 0.3, 1.0), (sx * 1.15, 1.78, -3.3), dark, bevel=0.02)
    tube3('buhar_borusu', [(sx * 1.0, 1.95, -3.6), (sx * 0.85, 2.3, -3.9), (sx * 0.7, 2.6, -4.1)], 0.07, brass, sides=8)
    box3('silindir_destek', (0.1, 0.35, 0.5), (sx * 0.9, 1.1, -3.3), dark)
    for i in range(6):
        a = 2 * math.pi * i / 6
        cylz('silindir_civata', 0.02, 0.05, (sx * 1.15 + 0.31 * math.cos(a) * 0.0, 1.35 + 0.3 * math.sin(a), -4.12 - 0.0), brass,
             sides=6)

# ------------------------------------------------------------ Kabin
box3('kabin', (2.5, 2.4, 2.6), (0, 2.55, 2.75), body, bevel=0.03)
box3('kabin_etek', (2.56, 0.35, 2.66), (0, 1.5, 2.75), dark, bevel=0.015)
box3('kabin_kusak', (2.54, 0.06, 2.64), (0, 2.1, 2.75), trim)
# çatı (kemer) + saçak
arch = []
for i in range(17):
    x = -1.4 + 2.8 * i / 16
    arch.append((x, 3.8 + 0.34 * (1 - (x / 1.4) ** 2)))
poly = [(-1.4, 3.8), (1.4, 3.8)] + [(x, y) for (x, y) in reversed(arch)][1:-1]
xy_extrude3('cati', poly, 1.15, 4.35, dark)
box3('saçak_on', (2.84, 0.1, 0.1), (0, 3.82, 1.12), trim, bevel=0.01)
box3('saçak_arka', (2.84, 0.1, 0.1), (0, 3.82, 4.38), trim, bevel=0.01)
for sx in (-1, 1):
    box3('saçak_yan', (0.1, 0.1, 3.3), (sx * 1.4, 3.82, 2.75), trim, bevel=0.01)
    box3('cati_isik', (0.04, 0.04, 3.0), (sx * 1.34, 3.9, 2.75), glow)
lathe_v('havalik', [(0.3, 4.08), (0.3, 4.16), (0.18, 4.28), (0.18, 4.34), (0.3, 4.42), (0.3, 4.46), (0.0, 4.5)], (0, 0, 3.4), brass,
        sides=28, cap=False)
box3('cati_dikis', (0.1, 0.03, 3.0), (0, 4.14, 2.2), trim)
riv = []
for z in [1.35 + 0.2 * i for i in range(15)]:
    for sx in (-1, 1):
        riv.append(((sx * 1.3, 3.74, z), (sx, 0.0, 0)))
rivets3('cati_percin', riv, brass, r=0.025, h=0.02, n=4)


def window(sx, y, z, w, h):
    box3('pencere', (0.03, h, w), (sx * 1.262, y, z), glow)
    xc = sx * 1.275
    box3('pencere_cerceve', (0.04, 0.07, w + 0.14), (xc, y + h / 2 + 0.03, z), trim, bevel=0.005)
    box3('pencere_cerceve', (0.04, 0.07, w + 0.14), (xc, y - h / 2 - 0.03, z), trim, bevel=0.005)
    box3('pencere_cerceve', (0.04, h, 0.07), (xc, y, z - w / 2 - 0.03), trim, bevel=0.005)
    box3('pencere_cerceve', (0.04, h, 0.07), (xc, y, z + w / 2 + 0.03), trim, bevel=0.005)


for sx in (-1, 1):
    window(sx, 2.95, 2.45, 0.9, 0.8)
    window(sx, 2.95, 3.45, 0.5, 0.8)
    riv = []
    for z in [1.6 + 0.25 * i for i in range(10)]:
        riv.append(((sx * 1.26, 1.72, z), (sx, 0, 0)))
        riv.append(((sx * 1.26, 2.12, z), (sx, 0, 0)))
    rivets3('kabin_percin', riv, brass, r=0.025, h=0.02, n=4)
    tube3('kabin_tutamak', [(sx * 1.32, 1.5, 1.55), (sx * 1.32, 2.9, 1.55)], 0.02, brass, sides=6)
for sx in (-0.62, 0.62):
    box3('on_pencere', (0.6, 0.6, 0.03), (sx, 3.0, 1.43), glow)
    box3('on_pencere_cerceve', (0.74, 0.07, 0.04), (sx, 3.34, 1.42), trim, bevel=0.005)
    box3('on_pencere_cerceve', (0.74, 0.07, 0.04), (sx, 2.66, 1.42), trim, bevel=0.005)
    box3('on_pencere_cerceve', (0.07, 0.6, 0.04), (sx - 0.34, 3.0, 1.42), trim, bevel=0.005)
    box3('on_pencere_cerceve', (0.07, 0.6, 0.04), (sx + 0.34, 3.0, 1.42), trim, bevel=0.005)

# ------------------------------------------------------------ Tender bölmesi, kömür
box3('tender', (2.3, 1.4, 0.7), (0, 1.9, 4.35), dark, bevel=0.03)
box3('tender_kapak', (2.1, 0.06, 0.6), (0, 2.62, 4.35), trim)
box3('tender_kusak', (2.34, 0.06, 0.74), (0, 1.5, 4.35), trim)
box3('tender_kusak', (2.34, 0.06, 0.74), (0, 2.3, 4.35), trim)
box3('kuplaj', (0.3, 0.25, 1.0), (0, 1.0, 4.9), dark, bevel=0.015)
riv = [((x, 1.9, 4.71), (0, 0, 1)) for x in [-1.0 + 0.25 * i for i in range(9)]]
rivets3('tender_percin', riv, brass, r=0.025, h=0.02, n=4)
for (x, z, s) in [(-0.6, 4.3, 0.22), (-0.2, 4.45, 0.26), (0.3, 4.3, 0.24), (0.65, 4.45, 0.2), (0.0, 4.25, 0.3), (-0.4, 4.5, 0.18)]:
    sphere3('komur', s, (x, 2.7, z), dark, scale=(1.0, 0.7, 1.0), segs=8, rings=5)

# ------------------------------------------------------------ Far, yan fenerler
cylz('far', 0.42, 0.7, (0, 3.15, -4.75), dark, sides=40, bevel=0.02)
torusz('far_halka', 0.4, 0.06, (0, 3.15, -5.1), trim, major=40, minor=6)
lathe_z('far_cam', [(0.34, 0), (0.32, 0.03), (0.2, 0.06), (0.0, 0.07)], (0, 3.15, -5.1), glow, sides=36)
box3('far_siperlik', (0.9, 0.05, 0.4), (0, 3.62, -4.95), brass, bevel=0.01)
for i in range(8):
    a = 2 * math.pi * i / 8
    cylz('far_civata', 0.02, 0.04, (0.45 * math.cos(a), 3.15 + 0.45 * math.sin(a), -5.12), brass, sides=6)
for sx in (-1, 1):
    box3('fener', (0.28, 0.36, 0.28), (sx * 0.95, 1.55, -5.05), brass, bevel=0.02)
    box3('fener_cam', (0.2, 0.24, 0.04), (sx * 0.95, 1.55, -5.2), glow)
    box3('fener_dikme', (0.1, 0.5, 0.1), (sx * 0.95, 1.2, -5.05), dark)

# ------------------------------------------------------------ Mahmuz, tampon
box3('tampon_kirisi', (2.4, 0.25, 0.35), (0, 0.95, -5.2), dark, bevel=0.02)
for i in range(7):
    x = (i - 3) * 0.34
    box3('mahmuz', (0.12, 0.95, 0.1), (x, 0.62, -5.5 + abs(x) * 0.2), trim, bevel=0.01, rot=(math.degrees(0.75), 0, 0))
box3('mahmuz_serit', (2.2, 0.07, 0.07), (0, 0.45, -5.65), dark, bevel=0.01)
box3('mahmuz_serit', (2.2, 0.07, 0.07), (0, 0.75, -5.35), dark, bevel=0.01)
for sx in (-1, 1):
    cylz('tampon', 0.1, 0.25, (sx * 0.8, 0.95, -5.45), dark, sides=20)
    cylz('tampon_bas', 0.15, 0.05, (sx * 0.8, 0.95, -5.62), brass, sides=24)
# kuyruk tamponları
for sx in (-1, 1):
    cylz('tampon_arka', 0.1, 0.25, (sx * 0.8, 1.0, 4.9), dark, sides=20)

low_bevels(1)
dtcommon.join_all('loko_')
finish(budget=25000)

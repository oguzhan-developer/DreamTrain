# Dış tren: perçinli yolcu vagonu (tekerlekler oyunda ayrı instanced). three koordinatları; uzunluk 8.2 (z), genişlik 2.5.
# Materyaller: body, dark, trim, glow.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math
import dtmodel
import dtcommon
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.2, 1.0, 0.45)
reset()
body = mat('body', '#6f5aa8', metal=0.5, rough=0.35)
dark = mat('dark', '#2a2630', metal=0.6, rough=0.45)
trim = mat('trim', '#e8c76a', metal=0.9, rough=0.25)
glow = mat('glow', '#ffe6a8', emit='#ffe6a8', emit_strength=3.0)
L = 8.2
H = L / 2

box3('govde', (2.5, 2.1, L), (0, 2.25, 0), body, bevel=0.03)
box3('etek', (2.2, 0.35, L + 0.2), (0, 1.1, 0), dark, bevel=0.02)
# kemerli çatı
arch = []
for i in range(17):
    x = -1.25 + 2.5 * i / 16
    arch.append((x, 3.3 + 0.28 * (1 - (x / 1.25) ** 2)))
poly = [(-1.25, 3.3), (1.25, 3.3)] + [(x, y) for (x, y) in reversed(arch)][1:-1]
xy_extrude3('cati', poly, -H, H, body)
box3('cati_gecit', (0.8, 0.1, L - 1.2), (0, 3.63, 0), dark, bevel=0.015)
for z in (-2.4, 0.0, 2.4):
    lathe_v('havalik', [(0.2, 3.62), (0.2, 3.7), (0.12, 3.8), (0.12, 3.84), (0.2, 3.9), (0.2, 3.93), (0.0, 3.95)], (0, 0, z), dark,
            sides=20, cap=False)
for sx in (-1, 1):
    box3('saçak', (0.08, 0.08, L + 0.05), (sx * 1.27, 3.3, 0), trim, bevel=0.01)
    box3('kusak_alt', (0.04, 0.1, L), (sx * 1.27, 1.45, 0), trim)
    box3('kusak_ust', (0.04, 0.08, L), (sx * 1.27, 3.2, 0), trim)
    for i in range(5):
        z = -3.1 + i * 1.55
        box3('pencere', (0.04, 0.9, 1.05), (sx * 1.255, 2.45, z), glow)
        xc = sx * 1.27
        box3('cerceve', (0.04, 0.07, 1.19), (xc, 2.45 + 0.485, z), trim, bevel=0.005)
        box3('cerceve', (0.04, 0.07, 1.19), (xc, 2.45 - 0.485, z), trim, bevel=0.005)
        box3('cerceve', (0.04, 0.9, 0.07), (xc, 2.45, z - 0.56), trim, bevel=0.005)
        box3('cerceve', (0.04, 0.9, 0.07), (xc, 2.45, z + 0.56), trim, bevel=0.005)
        box3('cerceve', (0.03, 0.04, 1.05), (xc, 2.45, z), trim)   # orta çıta
    for z in (-3.9, -2.325, -0.775, 0.775, 2.325, 3.9):
        box3('dikme', (0.05, 1.75, 0.07), (sx * 1.275, 2.33, z), trim, bevel=0.005)
    riv = []
    for k in range(27):
        z = -3.9 + k * 0.3
        riv.append(((sx * 1.29, 1.45, z), (sx, 0, 0)))
        riv.append(((sx * 1.29, 3.2, z), (sx, 0, 0)))
        riv.append(((sx * 1.28, 1.85, z), (sx, 0, 0)))
    rivets3('percin', riv, trim, r=0.022, h=0.018, n=4)
    # etek perçinleri
    # korkuluk basamak
    box3('basamak', (0.3, 0.06, 0.5), (sx * 1.2, 0.9, -3.8), dark, bevel=0.01)
    box3('basamak', (0.3, 0.06, 0.5), (sx * 1.2, 0.9, 3.8), dark, bevel=0.01)

# uç duvarlar, kapılar, tamponlar
for sz in (-1, 1):
    box3('kapi', (1.1, 1.9, 0.12), (0, 2.1, sz * (H + 0.1)), dark, bevel=0.015)
    box3('kapi_cerceve', (1.2, 0.06, 0.14), (0, 3.08, sz * (H + 0.1)), trim, bevel=0.005)
    box3('kapi_cerceve', (1.2, 0.06, 0.14), (0, 1.12, sz * (H + 0.1)), trim, bevel=0.005)
    for sx in (-1, 1):
        box3('kapi_cerceve', (0.06, 1.9, 0.14), (sx * 0.6, 2.1, sz * (H + 0.1)), trim, bevel=0.005)
        cylz('tampon', 0.1, 0.3, (sx * 0.7, 1.1, sz * (H + 0.25)), dark, sides=16)
        cylz('tampon_bas', 0.15, 0.05, (sx * 0.7, 1.1, sz * (H + 0.42)), trim, sides=20)
    box3('kapi_pencere', (0.5, 0.45, 0.04), (0, 2.5, sz * (H + 0.17)), glow)
    cylz('kapi_kolu', 0.025, 0.1, (0.3, 2.0, sz * (H + 0.2)), trim, sides=8)
    lathe_z('uc_lamba', [(0.1, 0), (0.1, 0.03), (0.06, 0.06), (0.0, 0.07)], (0, 3.15, sz * (H + 0.04)) if sz < 0 else (0, 3.15, H + 0.04), glow, sides=16)
    G[glow][-1].rotation_euler = (math.radians(-90 if sz < 0 else 90), 0, 0)
box3('kuplaj', (0.3, 0.25, 1.2), (0, 1.0, H + 0.5), dark, bevel=0.015)

# bojiler
for bz in (-2.8, 2.8):
    box3('boji_capraz', (2.0, 0.2, 0.3), (0, 0.72, bz), dark, bevel=0.015)
    cylv('boji_pim', 0.2, 0.3, (0, 0.85, bz), dark, sides=20)
    for sx in (-1, 1):
        box3('boji_kiris', (0.14, 0.3, 2.4), (sx * 0.78, 0.7, bz), dark, bevel=0.015)
        for wz in (-0.7, 0.7):
            box3('yatak', (0.14, 0.32, 0.32), (sx * 1.24, 0.5, bz + wz), dark, bevel=0.015)
            box3('yay', (0.1, 0.08, 0.5), (sx * 0.78, 0.9, bz + wz), trim, bevel=0.008)
            box3('yay_ayak', (0.4, 0.2, 0.12), (sx * 1.0, 0.7, bz + wz), dark)
    box3('boji_yatak', (2.0, 0.25, 0.1), (0, 0.55, bz), dark)

low_bevels(1)
dtcommon.join_all('vagon_')
finish(budget=12000)

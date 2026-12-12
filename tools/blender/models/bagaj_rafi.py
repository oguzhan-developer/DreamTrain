# Orient Express tarzı pirinç bagaj rafı. Üst yüzey z=0, duvar +X (x=0.225), uzunluk Y'de 1.7 m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
L = 1.7
XF, XW = -0.225, 0.225
parts = []

# Boylamasına ince çubuklar (üstleri z=0)
r = 0.005
for i in range(15):
    x = -0.185 + i * 0.0275
    parts.append(cyl('cubuk', r=r, h=L - 0.03, loc=(x, 0, -r), rot=(90, 0, 0), sides=6, material=pirinc))

# Ön yuvarlak boru, arka boru, uç boruları
parts.append(cyl('on_boru', r=0.016, h=L, loc=(XF + 0.016, 0, -0.016), rot=(90, 0, 0), sides=20, material=pirinc))
parts.append(cyl('arka_boru', r=0.011, h=L, loc=(XW - 0.014, 0, -0.011), rot=(90, 0, 0), sides=14, material=pirinc))
for sy in (-1, 1):
    parts.append(cyl('uc_boru', r=0.01, h=0.43, loc=(0, sy * (L / 2 - 0.01), -0.01), rot=(0, 90, 0), sides=12, material=pirinc))
    parts.append(sphere('uc_top', r=0.019, loc=(XF + 0.016, sy * (L / 2 + 0.002), -0.016), segs=14, rings=8, material=pirinc))

# Alt enine kaburgalar
for k in range(9):
    y = -0.76 + k * 0.19
    parts.append(box('kaburga', size=(0.4, 0.012, 0.007), loc=(0, y, -0.0125 - 0.0035 + 0.0), material=pirinc))

# İnce ön korkuluk (z <= 0.04) ve küçük dikmeler
parts.append(cyl('korkuluk', r=0.0045, h=L - 0.02, loc=(XF + 0.016, 0, 0.034), rot=(90, 0, 0), sides=8, material=pirinc))
for k in range(5):
    y = -0.76 + k * 0.38
    parts.append(cyl('dikme', r=0.004, h=0.034, loc=(XF + 0.016, y, 0.017), sides=8, material=pirinc))
    parts.append(sphere('dikme_top', r=0.0075, loc=(XF + 0.016, y, 0.037), segs=10, rings=6, material=pirinc))

def bez(p0, p1, p2, n):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
            for t in [i / (n - 1) for i in range(n)]]

def spiral(cx, cz, r0, r1, a0, turns, n, y):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        a = a0 + t * turns * 2 * math.pi
        rr = r0 + (r1 - r0) * t
        pts.append((cx + rr * math.cos(a), y, cz + rr * math.sin(a)))
    return pts

# Süslü konsollar
for y in (-0.7, 0.0, 0.7):
    # duvar plakası
    parts.append(box('plaka', size=(0.008, 0.04, 0.3), loc=(XW - 0.004, y, -0.17), material=pirinc, bevel=0.003))
    for z in (-0.03, -0.3):
        parts.append(cyl('vida', r=0.008, h=0.006, loc=(XW - 0.009, y, z), rot=(0, 90, 0), sides=10, material=pirinc))
    # üst taşıyıcı bar
    parts.append(box('ust_bar', size=(0.43, 0.025, 0.01), loc=(0, y, -0.0135 - 0.0035), material=pirinc, bevel=0.002))
    # ana kıvrım kol: duvar altından öne
    parts.append(tube_path('kol', bez((XW - 0.012, y, -0.30), (0.1, y, -0.08), (XF + 0.04, y, -0.024), 9), r=0.0055, material=pirinc))
    # iç destek kıvrımı
    parts.append(tube_path('kol2', bez((XW - 0.012, y, -0.2), (0.12, y, -0.1), (-0.02, y, -0.024), 7), r=0.0045, material=pirinc))
    # spiral kıvrımlar
    parts.append(tube_path('sp1', spiral(0.14, -0.215, 0.04, 0.009, 0.4, 1.3, 10, y), r=0.004, sides=4, material=pirinc))
    parts.append(tube_path('sp2', spiral(-0.12, -0.075, 0.035, 0.008, math.pi + 0.5, 1.25, 9, y), r=0.004, sides=4, material=pirinc))

join('pirinc_raf', parts)
finish(budget=4500)

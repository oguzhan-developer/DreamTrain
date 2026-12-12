# Pencere altı katlanır ahşap masa. Üst yüzey z=0, duvar +X (x=0.16), 0.32 x 0.4 m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ahsap = mat('ahsap', '#6a4428', rough=0.55)
koyu = mat('koyu_ahsap', '#4a2e1a', rough=0.55)

XF, XW, HY, T = -0.16, 0.16, 0.2, 0.035

def outline(inset, rc, n=6):
    """Ön köşeleri yuvarlak (r=rc), arka köşeleri keskin tabla dış hattı (saat yönü tersi)."""
    x0, x1, y0, y1 = XF + inset, XW - inset * 0.0, -HY + inset, HY - inset
    pts = [(x1, y0), (x1, y1)]
    for cx, cy, a0 in ((x0 + rc, y1 - rc, 0.0), (x0 + rc, y0 + rc, 90.0)):
        pass
    # ön-üst köşe (y1, x0): merkez (x0+rc, y1-rc), açı 90..180
    for i in range(n + 1):
        a = math.radians(90 + 90 * i / n)
        pts.append((x0 + rc + rc * math.cos(a), y1 - rc + rc * math.sin(a)))
    # ön-alt köşe (y0, x0): merkez (x0+rc, y0+rc), açı 180..270
    for i in range(n + 1):
        a = math.radians(180 + 90 * i / n)
        pts.append((x0 + rc + rc * math.cos(a), y0 + rc + rc * math.sin(a)))
    return pts

# Tabla: iki katman (ana levha + hafif içeri alınmış koyu alt pervaz)
extrude_poly('tabla', outline(0.0, 0.06), -T, 0.0, material=ahsap, bevel=0.0045)
extrude_poly('pervaz', outline(0.008, 0.052), -T - 0.012, -T + 0.002, material=koyu, bevel=0.002)

# Pirinç kakma çizgisi (üst yüzeye gömülü, z~0)
ink = outline(0.016, 0.045)
tube_path('kakma', [(x, y, 0.0) for x, y in ink] + [(ink[0][0], ink[0][1], 0.0)], r=0.0016, material=pirinc, sides=4)
# Ön kenarda ikinci ince profil çizgisi
tube_path('kakma2', [(XF + 0.03, -0.12, 0.0), (XF + 0.03, 0.12, 0.0)], r=0.0013, material=pirinc, sides=4)

parts = []
# Duvar plakası (düşey), menteşe plakası
parts.append(box('duvar_plaka', size=(0.008, 0.3, 0.26), loc=(XW + 0.004, 0, -0.13), material=pirinc, bevel=0.003))
parts.append(box('mente_plaka', size=(0.024, 0.13, 0.006), loc=(XW - 0.02, 0, -T - 0.003), material=pirinc, bevel=0.0015))
# Menteşe mafsalı: üç boğum
for k, yy in enumerate((-0.04, 0.0, 0.04)):
    parts.append(cyl('mente', r=0.0065, h=0.036, loc=(XW - 0.012, yy, -T - 0.0065), rot=(90, 0, 0), sides=14, material=pirinc))
parts.append(cyl('mente_pim', r=0.0035, h=0.13, loc=(XW - 0.012, 0, -T - 0.0065), rot=(90, 0, 0), sides=8, material=pirinc))
# Vidalar
for (yy, zz) in ((-0.13, -0.05), (0.13, -0.05), (-0.13, -0.24), (0.13, -0.24)):
    parts.append(cyl('vida', r=0.0065, h=0.004, loc=(XW - 0.002, yy, zz), rot=(0, 90, 0), sides=10, material=pirinc))
for yy in (-0.055, 0.055):
    parts.append(cyl('vida2', r=0.005, h=0.004, loc=(XW - 0.024, yy, -T - 0.009), sides=10, material=pirinc))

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

# Klasik üçgen konsollar
for y in (-0.12, 0.12):
    parts.append(box('ust_kol', size=(0.24, 0.014, 0.006), loc=(0.04, y, -T - 0.012 - 0.003), material=pirinc, bevel=0.0015))
    parts.append(tube_path('egik_kol', bez((-0.075, y, -T - 0.012 - 0.003), (0.0, y, -0.2), (XW - 0.008, y, -0.25), 14), r=0.0055, material=pirinc, sides=10))
    parts.append(tube_path('sp', spiral(0.105, -0.088, 0.035, 0.008, math.pi / 2, 1.25, 10, y), r=0.004, material=pirinc, sides=10))
    parts.append(sphere('kol_top', r=0.009, loc=(-0.08, y, -T - 0.015), segs=10, rings=6, material=pirinc))

join('pirinc_aksam', parts)
finish(budget=3200)

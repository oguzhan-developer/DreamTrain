# Yemekli vagon mutfağı: ocak tezgâhı (önü kanatlar için AÇIK dolap gövdesi, çelik tezgâh + ocak gözü boşluğu), tarif tezgâhı (çekmeceli), çinili arkalık, bakır davlumbaz + baca, kepçe askısı.
# Orijin: ocağın zemindeki merkezi (oyunda KX, F, stoveZ). Duvar -X (x=-0.35), ön yüz +X. Oyun +Z = Blender -Y: ocak Y=±0.65, tarif tezgâhı Y -0.645..-1.005.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from yemek import *

init()
set_preview([((2.6, 1.8, 1.9), (-0.2, -0.2, 1.1), 38), ((2.4, -2.6, 1.7), (-0.2, 0.0, 1.0), 36), ((1.6, 0.0, 0.7), (0.0, 0.0, 0.7), 45)],
            [((3.0, 1.0, 3.2), (0, 0, 1.0), 1100, 3.0), ((2.0, -3.0, 2.0), (0, 0, 1.0), 500, 2.0)])

Y0, Y1 = -1.005, 0.65

# ---- gövde
B('ahsap', 'kaide', -0.35, 0.30, Y0, Y1, 0.0, 0.06)
B('ahsap', 'dolap_taban', -0.35, 0.335, -0.65, 0.65, 0.05, 0.06)
B('ahsap', 'arka', -0.35, -0.33, Y0, Y1, 0.06, 0.90)
B('ahsap', 'ic_tavan', -0.35, 0.335, -0.65, 0.65, 0.86, 0.90)
B('maun', 'yan_a', -0.35, 0.335, 0.61, 0.65, 0.06, 0.90, 0.006, 1)
B('maun', 'yan_b', -0.35, 0.335, -0.65, -0.61, 0.06, 0.90, 0.006, 1)
B('maun', 'uc_pano', -0.25, 0.25, 0.65, 0.658, 0.14, 0.80, 0.004, 1)
B('ahsap', 'uc_pano_ic', -0.20, 0.20, 0.658, 0.664, 0.20, 0.74)
# tarif tezgâhı gövdesi + çekmeceler
B('maun', 'tarif_govde', -0.35, 0.335, Y0, -0.65, 0.06, 0.90, 0.006, 1)
for (z0, z1) in ((0.12, 0.45), (0.49, 0.84)):
    B('maun', 'cekmece', 0.335, 0.347, -0.99, -0.67, z0, z1, 0.004, 1)
    B('ahsap', 'cekmece_ic', 0.347, 0.352, -0.95, -0.71, z0 + 0.05, z1 - 0.05)
    zm = (z0 + z1) / 2
    C('pirinc', 'tutacak', 0.008, 0.12, (0.372, -0.83, zm), rot=(90, 0, 0), sides=10)
    for yy in (-0.77, -0.89):
        C('pirinc', 'tutacak_ayak', 0.006, 0.026, (0.362, yy, zm), rot=(0, 90, 0), sides=8)
# menteşe namluları (kanatlar kodda; bunlar kanat eksenindedir)
for yy in (-0.63, 0.63):
    for zz in (0.22, 0.70):
        C('pirinc', 'mentese', 0.011, 0.11, (0.355, yy, zz), sides=10)
# ---- çelik tezgâh üstü (ocak gözü boşluk) + yuvarlak ön kenar
top = B('celik', 'tezgah', -0.37, 0.37, -1.015, 0.67, 0.90, 0.94, 0.004, 1)
cut = cyl('kesici', r=0.25, h=0.3, loc=(0, 0, 0.92), sides=40, material=M['demir'])
holed(top, cut)
C('celik', 'tezgah_kenar', 0.018, 1.685, (0.37, (0.67 - 1.015) / 2, 0.92), rot=(90, 0, 0), sides=12)
T('demir', 'goz_halka', 0.256, 0.012, (0, 0, 0.941), major=40, minor=6)
# ocak düğme şeridi
B('demir', 'dugme_serit', 0.335, 0.346, -0.45, 0.45, 0.863, 0.898, 0.004, 1)
for yy in (-0.3, 0.0, 0.3):
    C('pirinc', 'dugme', 0.019, 0.024, (0.357, yy, 0.88), rot=(0, 90, 0), sides=14)
    C('pirinc', 'dugme_tac', 0.008, 0.008, (0.372, yy, 0.88), rot=(0, 90, 0), sides=8)

# ---- çinili duvar arkalığı
B('derz', 'derz', -0.35, -0.342, -1.015, 0.67, 0.94, 1.30)
TW, TH, GAP = 0.12, 0.09, 0.008
span = 0.67 + 1.015
ncol = 14
cw = span / ncol
for name, mn, rows in (('cini', 'cini', (0, 1, 2)), ('cini_mavi', 'cini_mavi', (3,))):
    bm = bmesh.new()
    for r in rows:
        z0 = 0.94 + r * 0.09 + GAP / 2
        z1 = z0 + 0.09 - GAP
        for c in range(ncol):
            y0 = -1.015 + c * cw + GAP / 2
            y1 = y0 + cw - GAP
            xa, xb = -0.342, -0.334
            v = [bm.verts.new(p) for p in ((xa, y0, z0), (xa, y1, z0), (xa, y1, z1), (xa, y0, z1),
                                           (xb, y0, z0), (xb, y1, z0), (xb, y1, z1), (xb, y0, z1))]
            for f in ((4, 5, 6, 7), (0, 3, 2, 1) if False else (4, 7, 3, 0), (5, 1, 2, 6), (4, 0, 1, 5), (7, 6, 2, 3)):
                bm.faces.new([v[i] for i in f])
    mk('fayans_' + name, bm, mn, smooth=False)
B('pirinc', 'fayans_serit', -0.35, -0.328, -1.015, 0.67, 1.30, 1.316, 0.004, 1)

# ---- davlumbaz + baca
def hood_ring(t):
    k = (1 - t) ** 1.7
    w = 0.20 + (0.66 - 0.20) * k
    h = 0.20 + (0.86 - 0.20) * k
    cx = -0.22 + (-0.02 + 0.22) * k
    z = 1.62 + 0.38 * t
    r = min(w, h) * 0.3
    return [(cx + x, y, z) for (x, y) in rrect(w, h, r, 2)]
loft('bakir', 'davlumbaz', [hood_ring(k / 7) for k in range(8)])
TUBE('pirinc', 'davlumbaz_cerceve', hood_ring(0.0), r=0.012, sides=6, closed=True)
TUBE('pirinc', 'davlumbaz_cerceve2', hood_ring(0.45), r=0.007, sides=4, closed=True)
bot = [(x - 0.02, y) for (x, y) in rrect(0.60, 0.80, 0.06, 2)]
prism_z('demir', 'davlumbaz_filtre', bot, 1.605, 1.622)
for yy in (-0.24, -0.08, 0.08, 0.24):
    B('celik', 'filtre_cubuk', -0.30, 0.26, yy - 0.01, yy + 0.01, 1.598, 1.608)
C('demir', 'baca', 0.09, 1.2, (-0.22, 0, 2.56), sides=20)
for zz in (2.02, 2.5, 3.0):
    T('pirinc', 'baca_halka', 0.095, 0.012, (-0.22, 0, zz), major=24, minor=5)
for zz in (2.5, 3.0):
    B('pirinc', 'baca_kelepce', -0.35, -0.22, -0.016, 0.016, zz - 0.014, zz + 0.014, 0.003, 1)
C('pirinc', 'baca_flans', 0.16, 0.02, (-0.22, 0, 3.15), sides=24)
T('pirinc', 'baca_flans_halka', 0.12, 0.01, (-0.22, 0, 3.135), major=24, minor=5)

# ---- kepçe / kevgir askısı
TUBE('pirinc', 'ask_cubuk', [(-0.28, 0.30, 1.5), (-0.28, 0.62, 1.5)], r=0.008, sides=8)
for yy in (0.31, 0.61):
    B('pirinc', 'ask_destek', -0.35, -0.28, yy - 0.008, yy + 0.008, 1.488, 1.512, 0.002, 1)
    S('pirinc', 'ask_top', 0.012, (-0.28, yy, 1.5), segs=8, rings=4)
for yy in (0.37, 0.46, 0.55):
    T('pirinc', 'kanca', 0.012, 0.0025, (-0.28, yy, 1.485), rot=(90, 0, 0), major=12, minor=4)
# kepçe
TUBE('celik', 'kepce_sap', [(-0.28, 0.37, 1.473), (-0.28, 0.37, 1.20)], r=0.006, sides=6)
S('celik', 'kepce_kase', 0.05, (-0.255, 0.37, 1.16), scale=(0.7, 1, 0.9), segs=14, rings=7)
# kevgir
TUBE('celik', 'kevgir_sap', [(-0.28, 0.46, 1.473), (-0.28, 0.46, 1.30)], r=0.006, sides=6)
C('celik', 'kevgir_disk', 0.05, 0.005, (-0.27, 0.46, 1.25), rot=(0, 90, 0), sides=20)
T('celik', 'kevgir_cerceve', 0.05, 0.004, (-0.27, 0.46, 1.25), rot=(0, 90, 0), major=20, minor=4)
# tahta kaşık
TUBE('maun', 'kasik_sap', [(-0.28, 0.55, 1.473), (-0.28, 0.55, 1.27)], r=0.007, sides=6)
S('maun', 'kasik_kase', 0.03, (-0.275, 0.55, 1.22), scale=(0.45, 0.7, 1.5), segs=10, rings=6)

# ---- tarif notunun asıldığı pano (not kodda, x=-0.335'te)
B('ahsap', 'pano', -0.35, -0.339, -0.865, -0.515, 1.345, 1.755, 0.004, 1)
for yy in (-0.865, -0.515):
    pass

done('ocak', budget=6000)

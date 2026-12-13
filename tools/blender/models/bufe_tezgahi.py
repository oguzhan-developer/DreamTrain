# Yemekli vagon büfe tezgâhı: kapaklı ahşap gövde, çelik tezgâh, çinili arkalık, bakır semaver (Y=+0.32), sandviç tabağı + cam fanus (Y=-0.32), çay bardakları.
# Orijin: tezgâhın zemindeki merkezi (oyunda KX, F, buffetZ). Duvar -X, ön +X. Oyun +Z = Blender -Y: çay (z-0.32) Y=+0.32, sandviç (z+0.32) Y=-0.32.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from yemek import *

init()
M['cay'] = mat('cay', '#9a4a14', rough=0.15, alpha=0.75)
set_preview([((2.6, 1.7, 1.9), (-0.1, 0.0, 1.0), 38), ((2.3, -1.9, 1.7), (0.0, -0.2, 1.0), 40), ((1.8, 0.0, 0.8), (0.0, 0.0, 0.7), 48)],
            [((3.0, 1.0, 3.2), (0, 0, 1.0), 1100, 3.0), ((2.0, -3.0, 2.0), (0, 0, 1.0), 500, 2.0)])

# ---- gövde
B('ahsap', 'kaide', -0.35, 0.30, -0.65, 0.65, 0.0, 0.06)
B('ahsap', 'arka', -0.35, -0.33, -0.65, 0.65, 0.06, 0.90)
for sg in (-1, 1):
    y0, y1 = (0.61, 0.65) if sg > 0 else (-0.65, -0.61)
    B('maun', 'yan', -0.35, 0.335, y0, y1, 0.06, 0.90, 0.006, 1)
    yo = 0.65 if sg > 0 else -0.658
    B('maun', 'yan_pano', -0.25, 0.25, yo, yo + 0.008, 0.14, 0.80, 0.004, 1)
B('ahsap', 'taban', -0.35, 0.335, -0.61, 0.61, 0.06, 0.12)
B('ahsap', 'ic_tavan', -0.35, 0.335, -0.61, 0.61, 0.86, 0.90)
B('maun', 'ust_serit', 0.335, 0.347, -0.61, 0.61, 0.84, 0.90, 0.004, 1)
B('maun', 'alt_serit', 0.335, 0.347, -0.61, 0.61, 0.06, 0.13, 0.004, 1)
B('maun', 'orta_sutun', 0.335, 0.347, -0.025, 0.025, 0.13, 0.84, 0.004, 1)
# iki kapak (statik): çerçeve + içbükey pano + pirinç tokmak
for (y0, y1, ky) in ((0.025, 0.61, 0.07), (-0.61, -0.025, -0.07)):
    B('maun', 'kapak', 0.335, 0.348, y0, y1, 0.13, 0.84, 0.004, 1)
    B('ahsap', 'kapak_pano', 0.348, 0.354, y0 + 0.07, y1 - 0.07, 0.20, 0.77, 0.004, 1)
    B('maun', 'kapak_pano_ic', 0.354, 0.358, y0 + 0.13, y1 - 0.13, 0.26, 0.71, 0.003, 1)
    S('pirinc', 'tokmak', 0.019, (0.37, ky, 0.48), segs=10, rings=5)
    C('pirinc', 'tokmak_plaka', 0.028, 0.006, (0.358, ky, 0.48), rot=(0, 90, 0), sides=14)
# ---- tezgâh üstü
B('celik', 'tezgah', -0.37, 0.37, -0.67, 0.67, 0.90, 0.94, 0.004, 1)
C('celik', 'tezgah_kenar', 0.018, 1.34, (0.37, 0, 0.92), rot=(90, 0, 0), sides=12)
# ---- çinili arkalık
B('derz', 'derz', -0.35, -0.342, -0.67, 0.67, 0.94, 1.21)
ncol = 11
cw = 1.34 / ncol
for name, mn, rows in (('cini', 'cini', (0, 1)), ('cini_mavi', 'cini_mavi', (2,))):
    bm = bmesh.new()
    for r in rows:
        z0 = 0.94 + r * 0.09 + 0.004
        z1 = z0 + 0.082
        for c in range(ncol):
            y0 = -0.67 + c * cw + 0.004
            y1 = y0 + cw - 0.008
            xa, xb = -0.342, -0.334
            v = [bm.verts.new(p) for p in ((xa, y0, z0), (xa, y1, z0), (xa, y1, z1), (xa, y0, z1),
                                           (xb, y0, z0), (xb, y1, z0), (xb, y1, z1), (xb, y0, z1))]
            for f in ((4, 5, 6, 7), (4, 7, 3, 0), (5, 1, 2, 6), (4, 0, 1, 5), (7, 6, 2, 3)):
                bm.faces.new([v[i] for i in f])
    mk('fayans_' + name, bm, mn, smooth=False)
B('pirinc', 'fayans_serit', -0.35, -0.328, -0.67, 0.67, 1.21, 1.226, 0.004, 1)

# ---- semaver (Y=+0.32, x=-0.04)
SX, SY, SZ = -0.04, 0.32, 0.94
LA('bakir', 'semaver_govde', [(0.0, 0.0), (0.07, 0.0), (0.08, 0.012), (0.066, 0.026), (0.06, 0.045), (0.10, 0.075), (0.12, 0.12),
                              (0.126, 0.175), (0.12, 0.23), (0.105, 0.285), (0.088, 0.31), (0.07, 0.322), (0.0, 0.322)],
   loc=(SX, SY, SZ), sides=24)
LA('pirinc', 'semaver_kapak', [(0.072, 0.318), (0.08, 0.33), (0.062, 0.352), (0.034, 0.372), (0.014, 0.384), (0.026, 0.392),
                                (0.02, 0.404), (0.0, 0.408)], loc=(SX, SY, SZ), sides=24)
T('pirinc', 'semaver_kusak', 0.127, 0.006, (SX, SY, SZ + 0.175), major=24, minor=5)
T('pirinc', 'semaver_kusak2', 0.07, 0.005, (SX, SY, SZ + 0.04), major=24, minor=5)
for sg in (-1, 1):
    T('pirinc', 'semaver_kulp', 0.032, 0.006, (SX, SY + sg * 0.138, SZ + 0.24), rot=(90, 0, 0), major=16, minor=5)
# musluk (+X)
C('pirinc', 'musluk', 0.009, 0.075, (SX + 0.145, SY, SZ + 0.08), rot=(0, 90, 0), sides=10)
C('pirinc', 'musluk_agiz', 0.012, 0.03, (SX + 0.178, SY, SZ + 0.065), sides=10, r2=0.008)
B('pirinc', 'musluk_kol', SX + 0.14, SX + 0.165, SY - 0.004, SY + 0.004, SZ + 0.09, SZ + 0.098, 0.002, 1)
S('pirinc', 'musluk_top', 0.012, (SX + 0.165, SY, SZ + 0.1), segs=8, rings=4)
C('pirinc', 'damla_tepsisi', 0.055, 0.008, (SX + 0.178, SY, SZ + 0.004), sides=20)

# ---- çay bardakları tepsisi (Y=+0.57)
C('pirinc', 'tepsi', 0.09, 0.008, (0.02, 0.56, 0.944), sides=24)
T('pirinc', 'tepsi_kenar', 0.09, 0.004, (0.02, 0.56, 0.948), major=24, minor=4)
for (gx, gy) in ((0.0, 0.53), (0.04, 0.59), (-0.015, 0.595)):
    LA('cam', 'bardak', [(0.0, 0.0), (0.02, 0.0), (0.024, 0.03), (0.03, 0.085), (0.032, 0.095), (0.029, 0.095), (0.0, 0.01)],
       loc=(gx, gy, 0.948), sides=10)
    LA('cay', 'cay', [(0.0, 0.004), (0.02, 0.004), (0.026, 0.03), (0.028, 0.065), (0.0, 0.065)], loc=(gx, gy, 0.948), sides=10)
    T('pirinc', 'bardak_tutac', 0.026, 0.003, (gx, gy, 0.948 + 0.015), major=14, minor=4)

# ---- sandviç tabağı + cam fanus (Y=-0.32)
PX, PY, PZ = 0.0, -0.32, 0.94
LA('porselen', 'ayakli_tabak', [(0.0, 0.0), (0.09, 0.0), (0.095, 0.008), (0.06, 0.02), (0.035, 0.04), (0.03, 0.06), (0.07, 0.07),
                                 (0.17, 0.076), (0.205, 0.086), (0.208, 0.092), (0.2, 0.092), (0.17, 0.084), (0.0, 0.084)],
   loc=(PX, PY, PZ), sides=24)
T('pirinc', 'tabak_filet', 0.2, 0.004, (PX, PY, PZ + 0.09), major=24, minor=4)
top = PZ + 0.084
tri = [(0.065, 0.0), (-0.0325, 0.0563), (-0.0325, -0.0563)]
for i in range(5):
    a = 2 * math.pi * i / 5 + 0.3
    ca, sa = math.cos(a), math.sin(a)
    cx, cy = PX + 0.095 * ca, PY + 0.095 * sa
    rot = a + math.pi

    def tp(s):
        return [(cx + s * (x * math.cos(rot) - y * math.sin(rot)), cy + s * (x * math.sin(rot) + y * math.cos(rot))) for (x, y) in tri]
    prism_z('ekmek', 'ekmek_alt', tp(1.0), top, top + 0.012)
    prism_z('peynir', 'peynir', tp(0.93), top + 0.012, top + 0.017)
    prism_z('marul', 'marul', tp(1.07), top + 0.017, top + 0.021)
    prism_z('ekmek', 'ekmek_ust', tp(1.0), top + 0.021, top + 0.034)
LA('cam', 'fanus', [(0.2, 0.0), (0.2, 0.01), (0.198, 0.05), (0.185, 0.11), (0.16, 0.16), (0.12, 0.195), (0.07, 0.215), (0.03, 0.225), (0.0, 0.228)],
   loc=(PX, PY, top + 0.002), sides=24, cap=False)
T('pirinc', 'fanus_halka', 0.2, 0.005, (PX, PY, top + 0.01), major=28, minor=4)
S('pirinc', 'fanus_tutac', 0.02, (PX, PY, top + 0.238), segs=10, rings=5)

done('bufe', budget=6000)

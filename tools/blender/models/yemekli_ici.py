# Yemekli vagon atmosfer donanımı: duvar apliği (4), pencere perdeleri + korniş/lambrekenler, tavan süs kirişleri. Orijin: vagonun zemin merkezi; x yanal (duvarlar ±1.6), Blender Y = -(oyun z).
# Pencereler oyun z = -2.4, 0, 2.4 (Blender Y = +2.4, 0, -2.4); sağ duvar (+x) üç pencere, sol duvarda yalnızca ortadaki pencerenin perdesi var (mutfak/büfe diğerlerinin önünde).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from yemek import *

init()
set_preview([((-1.2, -4.6, 2.0), (0.6, 0.5, 1.9), 42), ((-1.4, 3.8, 2.4), (1.2, 0.0, 2.2), 45)],
            [((0, -3.0, 3.0), (0, 0, 2.2), 1000, 4.0), ((0, 3.0, 3.0), (0, 0, 2.2), 600, 4.0)])

HW = 1.6
CEIL = 3.16

# ---- duvar apliği
for sg in (-1, 1):
    for yy in (-1.2, 1.2):
        zc = 1.92
        wx = sg * HW

        def X(d):
            return sg * (HW - d)
        x0, x1 = sorted((X(0.0), X(0.012)))
        prism_x('pirinc', 'aplik_levha', [(yy + y, zc + z) for (y, z) in rrect(0.10, 0.24, 0.035, 2)], x0, x1, smooth=True)
        S('pirinc', 'aplik_rozet', 0.028, (X(0.016), yy, zc), scale=(0.35, 1, 1), segs=10, rings=5)
        TUBE('pirinc', 'aplik_kol', [(X(0.014), yy, zc - 0.02), (X(0.08), yy, zc - 0.03), (X(0.13), yy, zc + 0.02), (X(0.145), yy, zc + 0.07)], r=0.008, sides=6)
        LA('pirinc', 'aplik_kupa', [(0.0, 0.0), (0.03, 0.0), (0.038, 0.014), (0.0, 0.014)], loc=(X(0.145), yy, zc + 0.07), sides=14)
        C('isik', 'aplik_abajur', 0.032, 0.095, (X(0.145), yy, zc + 0.14), sides=14, r2=0.056)
        T('pirinc', 'aplik_halka', 0.056, 0.0035, (X(0.145), yy, zc + 0.188), major=14, minor=4)
        S('pirinc', 'aplik_tepe', 0.012, (X(0.145), yy, zc + 0.2), segs=8, rings=4)


# ---- perdeler
def drape(sg, yc, w=0.26, top=2.40, bot=1.05):
    bm = bmesh.new()
    nu, nv = 10, 5
    V = []
    for j in range(nv + 1):
        v = j / nv
        z = top - v * (top - bot)
        flare = 1 + 0.3 * v
        row = []
        for i in range(nu + 1):
            u = i / nu
            y = yc + (u - 0.5) * w * flare
            x = sg * (HW - 0.05 - 0.02 * math.sin(2 * math.pi * 3 * u + v * 0.8))
            row.append(bm.verts.new((x, y, z)))
        V.append(row)
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
    mk('perde', bm, 'kadife', smooth=True)


def window_dress(sg, wy):
    xr = sg * (HW - 0.06)
    for ss in (-1, 1):
        yc = wy + ss * 0.93
        drape(sg, yc)
        # saçak şeridi + bağ kancası
        x0, x1 = sorted((sg * (HW - 0.03), sg * (HW - 0.075)))
        S('pirinc', 'perde_kanca', 0.016, (sg * (HW - 0.045), wy + ss * 0.81, 1.62), segs=8, rings=4)
    # korniş çubuğu + lambreken
    TUBE('pirinc', 'korniş_cubuk', [(xr, wy - 1.12, 2.50), (xr, wy + 1.12, 2.50)], r=0.012, sides=8)
    for ss in (-1, 1):
        S('pirinc', 'korniş_ucluk', 0.024, (xr, wy + ss * 1.13, 2.50), segs=10, rings=5)
    x0, x1 = sorted((sg * (HW - 0.01), sg * (HW - 0.1)))
    B('kadife_koyu', 'lambreken', x0, x1, wy - 0.95, wy + 0.95, 2.37, 2.46, 0.008, 1)
    B('pirinc', 'lambreken_serit', x0, x1, wy - 0.95, wy + 0.95, 2.365, 2.375)


for wy in (2.4, 0.0, -2.4):
    window_dress(1, wy)
window_dress(-1, 0.0)

# ---- tavan süs kirişleri (Blender Y = -oyun z)
for yb in (2.0, -0.8, -3.6):
    B('ahsap', 'kiris', -HW, HW, yb - 0.075, yb + 0.075, 3.05, CEIL, 0.008, 1)
    for sy in (-1, 1):
        B('pirinc', 'kiris_serit', -HW, HW, yb + sy * 0.075 - 0.003, yb + sy * 0.075 + 0.003, 3.05, 3.062)
    for sg in (-1, 1):
        prism_y('ahsap', 'kiris_destek', [(sg * HW, 3.05), (sg * (HW - 0.3), 3.05), (sg * HW, 2.82)], yb - 0.055, yb + 0.055)
        S('pirinc', 'kiris_ucu', 0.022, (sg * (HW - 0.01), yb, 2.84), segs=8, rings=4)
    LA('pirinc', 'kiris_rozet', [(0.0, 0.0), (0.13, 0.0), (0.13, -0.01), (0.1, -0.02), (0.05, -0.03), (0.0, -0.036)], loc=(0, yb, 3.05), sides=24)

done('yemekli_ici', budget=6000)

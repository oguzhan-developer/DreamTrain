# Yemekli vagon masa takımı: örtülü masa (pirinç lamba, tuzluk, vazo, tabaklar) + iki karşılıklı kadife kapitone koltuk. Orijin: masanın zemindeki merkezi; duvar +X, koltuklar Y=±0.6, sırtları dışa.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from yemek import *

init()
set_preview([((-1.7, -2.3, 1.9), (0.0, 0.0, 0.55), 38), ((1.9, 1.9, 1.7), (0.0, 0.0, 0.7), 40)],
            [((-1.5, -2.0, 3.0), (0, 0, 0.5), 900, 2.5), ((2.0, 1.5, 2.5), (0, 0, 0.6), 400, 2.0)])


def seat(s):
    """s=+1: koltuk Y=+0.6'da, sırtı +Y'de. (a = merkezden sırta doğru derinlik)"""
    cy = 0.6 * s

    def Y(a):
        return cy + s * a

    def Bs(mn, name, x0, x1, a0, a1, z0, z1, bevel=0.0, segs=2):
        ya, yb = Y(a0), Y(a1)
        return B(mn, name, x0, x1, min(ya, yb), max(ya, yb), z0, z1, bevel, segs)

    # alt kasa: kaide, gövde, kaş çıtası, panolar
    Bs('ahsap', 'kaide', -0.33, 0.33, -0.215, 0.215, 0.0, 0.05, 0.008, 1)
    Bs('ahsap', 'govde', -0.30, 0.30, -0.19, 0.19, 0.05, 0.37, 0.01, 1)
    Bs('ahsap', 'kas', -0.345, 0.345, -0.23, 0.23, 0.37, 0.395, 0.008, 1)
    for x0, x1 in ((-0.25, -0.03), (0.03, 0.25)):
        Bs('maun', 'pano_on', x0, x1, -0.196, -0.188, 0.10, 0.32, 0.004, 1)
    Bs('maun', 'pano_yan', -0.304, -0.296, -0.12, 0.12, 0.10, 0.32, 0.004, 1)
    Bs('maun', 'pano_yan2', 0.296, 0.304, -0.12, 0.12, 0.10, 0.32, 0.004, 1)
    # minder
    Bs('kadife', 'minder', -0.35, 0.35, -0.245, 0.245, 0.395, 0.52, 0.03, 2)
    for bx in (-0.14, 0.14):
        for ba in (-0.08, 0.1):
            ya = Y(ba)
            S('kadife_koyu', 'dugme_m', 0.013, (bx, ya, 0.518), scale=(1, 1, 0.55), segs=8, rings=4)
    # sırt: kemerli döşeme + ahşap çerçeve
    def ztop(x):
        return 1.14 + 0.065 * (1 - (x / 0.36) ** 2)
    arc = [(0.315 - 0.63 * k / 8, ztop(0.315 - 0.63 * k / 8) - 0.012) for k in range(9)]
    poly = [(-0.315, 0.55), (0.315, 0.55)] + arc
    ya, yb = Y(0.205), Y(0.29)
    prism_y('kadife', 'sirt', poly, min(ya, yb), max(ya, yb), smooth=True)
    for sx in (-1, 1):
        x0, x1 = (0.315, 0.36) if sx > 0 else (-0.36, -0.315)
        Bs('ahsap', 'dikme', x0, x1, 0.19, 0.30, 0.395, 1.15, 0.008, 1)
        S('pirinc', 'kupe', 0.028, (sx * 0.338, Y(0.245), 1.19), segs=10, rings=5)
    TUBE('ahsap', 'sirt_ust', [(x, Y(0.245), ztop(x) + 0.012) for x in [-0.36 + 0.72 * k / 10 for k in range(11)]], r=0.02, sides=6)
    Bs('ahsap', 'sirt_alt', -0.35, 0.35, 0.19, 0.30, 0.50, 0.55, 0.008, 1)
    # kapitone düğmeler (elmas dizilim)
    for (bx, bz) in ((-0.2, 0.72), (0.0, 0.72), (0.2, 0.72), (-0.1, 0.84), (0.1, 0.84), (-0.2, 0.96), (0.0, 0.96), (0.2, 0.96), (-0.1, 1.07), (0.1, 1.07)):
        S('kadife_koyu', 'dugme_s', 0.014, (bx, Y(0.2), bz), scale=(1, 0.5, 1), segs=8, rings=4)


seat(1)
seat(-1)

# ------------------------------------------------------------- masa
TZ = 0.70
# ayak: tornalı sütun ve kaide
LA('ahsap', 'masa_ayak', [(0.0, 0.0), (0.20, 0.0), (0.20, 0.018), (0.17, 0.04), (0.11, 0.065), (0.055, 0.10), (0.04, 0.16),
                           (0.05, 0.24), (0.04, 0.32), (0.042, 0.45), (0.055, 0.56), (0.085, 0.65), (0.10, 0.69), (0.0, 0.70)],
   sides=20)
C('pirinc', 'masa_halka', 0.052, 0.018, (0, 0, 0.165), sides=20)
C('pirinc', 'masa_halka2', 0.06, 0.016, (0, 0, 0.60), sides=20)
B('ahsap', 'masa_tabla', -0.36, 0.36, -0.35, 0.35, TZ, 0.735, 0.008, 1)
# örtü: üst, etek
B('krem', 'orto_ust', -0.375, 0.375, -0.37, 0.37, 0.735, 0.746, 0.004, 1)
for sx in (-1, 1):
    B('krem', 'orto_etek_x', sx * 0.365, sx * 0.375, -0.37, 0.37, 0.66, 0.746)
for sy in (-1, 1):
    B('krem', 'orto_etek_y', -0.365, 0.365, sy * 0.36, sy * 0.37, 0.66, 0.746)
# örtü kenar şeridi (bordo)
for sy in (-1, 1):
    B('kadife', 'orto_serit_y', -0.365, 0.365, sy * 0.371, sy * 0.375, 0.66, 0.69)
for sx in (-1, 1):
    B('kadife', 'orto_serit_x', sx * 0.376, sx * 0.38, -0.37, 0.37, 0.66, 0.69)
TOP = 0.746
# lamba
LA('pirinc', 'lamba_taban', [(0.0, 0.0), (0.05, 0.0), (0.052, 0.008), (0.04, 0.018), (0.022, 0.03), (0.012, 0.05), (0.022, 0.065),
                              (0.012, 0.08), (0.01, 0.11), (0.0, 0.11)], loc=(0.27, 0.0, TOP), sides=20)
C('isik', 'abajur', 0.078, 0.095, (0.27, 0.0, TOP + 0.165), sides=24, r2=0.042)
T('pirinc', 'abajur_alt', 0.078, 0.004, (0.27, 0.0, TOP + 0.118), major=24, minor=5)
T('pirinc', 'abajur_ust', 0.042, 0.004, (0.27, 0.0, TOP + 0.212), major=20, minor=5)
S('pirinc', 'abajur_tepe', 0.012, (0.27, 0.0, TOP + 0.225), segs=10, rings=6)
# tabaklar
for ty in (-0.21, 0.21):
    LA('porselen', 'tabak', [(0.0, 0.0), (0.045, 0.0), (0.05, 0.004), (0.08, 0.012), (0.092, 0.019), (0.094, 0.021), (0.088, 0.019),
                              (0.075, 0.011), (0.05, 0.007), (0.0, 0.007)], loc=(-0.03, ty, TOP), sides=22)
    T('pirinc', 'tabak_filet', 0.086, 0.0025, (-0.03, ty, TOP + 0.019), major=22, minor=4)
# tuzluk-biberlik
for ty in (-0.035, 0.035):
    LA('krem', 'tuzluk', [(0.0, 0.0), (0.017, 0.0), (0.02, 0.012), (0.02, 0.038), (0.015, 0.05), (0.0, 0.05)], loc=(-0.26, ty, TOP), sides=12)
    C('pirinc', 'tuzluk_kapak', 0.015, 0.014, (-0.26, ty, TOP + 0.057), sides=12)
# vazo + çiçek
LA('porselen', 'vazo', [(0.0, 0.0), (0.03, 0.0), (0.04, 0.012), (0.05, 0.04), (0.045, 0.07), (0.025, 0.09), (0.03, 0.108),
                          (0.036, 0.115), (0.03, 0.115), (0.02, 0.1), (0.0, 0.1)], loc=(0.12, 0.0, TOP), sides=18)
for (fx, fy, fz) in ((0.0, 0.0, 0.2), (0.025, 0.012, 0.17), (-0.022, -0.01, 0.175)):
    TUBE('yaprak', 'sap', [(0.12, 0.0, TOP + 0.09), (0.12 + fx * 0.8, fy * 0.8, TOP + 0.12 + fz * 0.4), (0.12 + fx, fy, TOP + fz)], r=0.0035, sides=4)
    S('cicek', 'cicek', 0.02, (0.12 + fx, fy, TOP + fz + 0.008), scale=(1, 1, 0.8), segs=10, rings=6)
S('yaprak', 'yaprak1', 0.022, (0.14, 0.02, TOP + 0.12), scale=(1, 0.5, 0.3), segs=8, rings=4)
S('yaprak', 'yaprak2', 0.022, (0.095, -0.02, TOP + 0.115), scale=(1, 0.5, 0.3), segs=8, rings=4)

done('takim', budget=7000)

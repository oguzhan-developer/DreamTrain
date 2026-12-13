# Ahşap yük paleti: alt tahtalar, üç kızak, aralıklı üst tahtalar, çivi başları. Orijin: zemin merkezi; 0.96 x 0.96 x 0.14 m; üst yüz z=0.14.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel

dtmodel.PREVIEW_DIR_VEC = (1.1, -1.2, 0.8)
reset()
tahta = mat('palet', '#b88a52', rough=0.8)
tahta_k = mat('palet_koyu', '#8a6238', rough=0.85)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)

S = 0.96
H = 0.14


def B(name, size, loc, m, bevel=0.004, seg=1):
    o = box(name, size=size, loc=loc, material=m, bevel=bevel)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


# alt tahtalar (X boyunca, 3 adet: uçlarda + ortada)
for y in (-0.4, 0.0, 0.4):
    B('alt_tahta', (S, 0.12, 0.022), (0, y, 0.011), tahta_k)
# kızaklar (Y boyunca), arada blok görünümü için çentikli
for x in (-0.4, 0.0, 0.4):
    B('kizak', (0.09, S, 0.096), (x, 0, 0.022 + 0.048), tahta, bevel=0.005)
    for y in (-0.2, 0.2):
        B('kizak_cenik', (0.092, 0.12, 0.04), (x, y, 0.022 + 0.02), tahta_k, bevel=0)
# üst tahtalar (7 adet, aralıklı)
for k in range(7):
    y = -0.42 + k * 0.14
    B('ust_tahta', (S, 0.115, 0.024), (0, y, H - 0.012), tahta, bevel=0.004)
    for x in (-0.4, 0.0, 0.4):
        pass

finish(budget=3000)

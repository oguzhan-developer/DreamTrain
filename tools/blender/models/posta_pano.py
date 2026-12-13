# Posta vagonu kırmızı pano: kırmızı levha, pirinç çerçeve, krem plaka ve pirinç posta borusu (posthorn). Duvar y=0, yüz -Y. 0.9 x 0.3 m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel

dtmodel.PREVIEW_DIR_VEC = (0.5, -1.4, 0.4)
reset()
kirmizi = mat('pano_kirmizi', '#b82424', rough=0.5)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
krem = mat('krem', '#f4e6c4', rough=0.85)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)


def B(name, size, loc, m, bevel=0.006, seg=2):
    o = box(name, size=size, loc=loc, material=m, bevel=bevel)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


BW, BH = 0.9, 0.3
B('levha', (BW, 0.03, BH), (0, -0.015, 0), kirmizi, bevel=0.01)
fb = 0.022
B('cerceve_ust', (BW, 0.014, fb), (0, -0.036, BH / 2 - fb / 2), pirinc)
B('cerceve_alt', (BW, 0.014, fb), (0, -0.036, -BH / 2 + fb / 2), pirinc)
for sx in (-1, 1):
    B('cerceve_yan', (fb, 0.014, BH - 2 * fb), (sx * (BW / 2 - fb / 2), -0.036, 0), pirinc)
    for sz in (-1, 1):
        sphere('rozet', r=0.016, loc=(sx * (BW / 2 - fb / 2), -0.046, sz * (BH / 2 - fb / 2)), material=pirinc, segs=10, rings=6, scale=(1, 0.6, 1))
B('plaka', (0.5, 0.012, 0.18), (0, -0.036, 0), krem, bevel=0.008)
B('plaka_serit_ust', (0.5, 0.004, 0.008), (0, -0.044, 0.07), pirinc, bevel=0)
B('plaka_serit_alt', (0.5, 0.004, 0.008), (0, -0.044, -0.07), pirinc, bevel=0)
# posta borusu: spiral halka + açılan ağız + ağızlık (krem plakanın ortasında)
HX, HZ = -0.0, 0.0
torus('boru_halka', R=0.048, r=0.009, loc=(HX, -0.052, HZ), rot=(90, 0, 0), material=demir, major=32, minor=10)
cyl('boru_kol', r=0.009, h=0.17, loc=(HX + 0.048 + 0.085, -0.052, HZ - 0.048 + 0.0), rot=(0, 90, 0), sides=10, material=demir)
cyl('boru_agiz', r=0.045, r2=0.009, h=0.07, loc=(HX + 0.048 + 0.205, -0.052, HZ - 0.048), rot=(0, 90, 0), sides=20, material=demir)
cyl('boru_agiz_halka', r=0.047, h=0.006, loc=(HX + 0.048 + 0.24, -0.052, HZ - 0.048), rot=(0, 90, 0), sides=20, material=pirinc, smooth=False)
cyl('agizlik', r=0.011, h=0.03, loc=(HX - 0.07, -0.052, HZ - 0.048), rot=(0, 90, 0), sides=10, material=pirinc)
for sx in (-1, 1):
    cyl('vida', r=0.008, h=0.006, loc=(sx * 0.27, -0.045, 0.0), rot=(90, 0, 0), sides=10, material=pirinc, smooth=False)

finish(budget=3000)

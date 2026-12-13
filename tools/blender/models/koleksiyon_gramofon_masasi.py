# Gramofon masası: 0.9 x 0.7 x 0.8 m, panelli iki kapaklı maun dolap, pirinç tokmak, deri kaplı üst. Orijin: zemin merkezi; kapaklar -Y... ön yüz Blender +Y (three -Z), üst yüzey Z=0.80.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel
dtmodel.PREVIEW_DIR_VEC = (1.0, 1.2, 0.7)
reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
kadife = mat('kadife', '#8a2a3a', rough=0.85)
def bev(o, seg=3):
    o.modifiers['bevel'].segments = seg
    return o
Wd, Dp = 0.9, 0.7
bev(box('kaide', size=(Wd, Dp, 0.08), loc=(0, 0, 0.04), material=ahsap, bevel=0.01))
bev(box('govde', size=(Wd - 0.06, Dp - 0.06, 0.6), loc=(0, -0.0, 0.38), material=ahsap, bevel=0.01))
for sx in (-1, 1):
    for sy in (-1, 1):
        box('kose_sutun', size=(0.045, 0.045, 0.6), loc=(sx * (Wd / 2 - 0.035), sy * (Dp / 2 - 0.035), 0.38), material=maun, bevel=0.01)
# iki kapak (ön +Y)
for sx in (-1, 1):
    x = sx * 0.2
    bev(box('kapak', size=(0.37, 0.022, 0.5), loc=(x, Dp / 2 - 0.015, 0.38), material=ahsap, bevel=0.007))
    bev(box('kapak_panel', size=(0.27, 0.014, 0.38), loc=(x, Dp / 2 + 0.0, 0.38), material=maun, bevel=0.012))
    box('kapak_cita', size=(0.17, 0.006, 0.26), loc=(x, Dp / 2 + 0.01, 0.38), material=ahsap, bevel=0.004)
    sphere('tokmak', r=0.018, loc=(sx * 0.03, Dp / 2 + 0.025, 0.40), material=pirinc, segs=12, rings=8)
    cyl('tokmak_plaka', r=0.026, h=0.004, loc=(sx * 0.03, Dp / 2 + 0.012, 0.40), rot=(90, 0, 0), sides=14, material=pirinc, smooth=False)
# yan panel çıtaları
for sx in (-1, 1):
    box('yan_panel', size=(0.012, 0.44, 0.4), loc=(sx * (Wd / 2 - 0.012), 0, 0.38), material=maun, bevel=0.01)
# üst plaka (profilli) + deri iç + pirinç filet
bev(box('ust', size=(Wd + 0.04, Dp + 0.04, 0.05), loc=(0, 0, 0.775), material=maun, bevel=0.014), 4)
box('ust_deri', size=(Wd - 0.1, Dp - 0.1, 0.004), loc=(0, 0, 0.8), material=kadife, smooth=False)
tube_path('ust_pirinc', [(-Wd / 2 + 0.045, -Dp / 2 + 0.045, 0.803), (Wd / 2 - 0.045, -Dp / 2 + 0.045, 0.803), (Wd / 2 - 0.045, Dp / 2 - 0.045, 0.803), (-Wd / 2 + 0.045, Dp / 2 - 0.045, 0.803)], r=0.003, material=pirinc, closed=True, sides=6)
# ayak topuzları
for sx in (-1, 1):
    for sy in (-1, 1):
        sphere('ayak', r=0.024, loc=(sx * (Wd / 2 - 0.04), sy * (Dp / 2 - 0.04), 0.012), material=pirinc, segs=12, rings=8)
finish(budget=4200)

# Mutfak yükseltmesi 3+: mavi cam vazo, yeşil yapraklar ve iki çiçek.
# ORİJİN: masa örtüsü yüzeyinde vazonun alt merkezi (F+0.748). three bbox: x ±0.09, y 0..0.22, z ±0.09
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.2, 0.4)
reset()
cam = mat('cam', '#5a8fc8', metal=0.2, rough=0.1)
yaprak = mat('yaprak', '#4f9a5a', rough=0.7)
pembe = mat('cicek_pembe', '#f2a7c3', rough=0.6)
sari = mat('cicek_sari', '#ffd36b', rough=0.6)
lathe_v('vazo', [(0.0, 0.0), (0.04, 0.0), (0.044, 0.006), (0.05, 0.04), (0.04, 0.09), (0.025, 0.115), (0.03, 0.14), (0.0, 0.14)], (0, 0, 0), cam, sides=24)
tube3('sap1', [(0, 0.12, 0), (0.0, 0.17, -0.01), (-0.02, 0.2, -0.02)], 0.004, yaprak, sides=6)
tube3('sap2', [(0, 0.12, 0), (0.015, 0.17, 0.01), (0.04, 0.19, 0.03)], 0.004, yaprak, sides=6)
for (x, y, z, s) in ((0.0, 0.16, 0.0, 1.0), (-0.04, 0.15, 0.03, 0.9), (0.04, 0.14, -0.03, 0.9), (0.0, 0.18, 0.04, 0.8), (-0.03, 0.17, -0.04, 0.8)):
    sphere3('yaprak', 0.032 * s, (x, y, z), yaprak, scale=(1.0, 0.5, 0.7), segs=8, rings=4)
for (x, y, z, c, r) in ((-0.02, 0.2, -0.02, pembe, 0.026), (0.04, 0.19, 0.03, sari, 0.022)):
    sphere3('cicek_orta', r * 0.5, (x, y + 0.004, z), sari if c is pembe else pembe, segs=8, rings=4)
    for k in range(6):
        a = k * math.pi / 3
        sphere3('petal', r * 0.5, (x + math.cos(a) * r * 0.7, y, z + math.sin(a) * r * 0.7), c, scale=(1, 0.5, 1), segs=6, rings=3)
low_bevels(1)
join_all('vazo_')
finish(budget=1500, lods=False)

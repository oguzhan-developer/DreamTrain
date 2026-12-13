# Konfor yükseltmesi 3: koridor halısı - bordo, pirinç şeritler, ortada altın baklavalar, uçlarda saçak. 0.7 x 9.0 m.
# ORİJİN: halı merkezi, y=0 = vagon zemini (halı y≈0.009..0.022). three bbox: x ±0.35, y 0.008..0.024, z ±4.6
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.4, 0.9)
reset()
bordo = mat('hali', '#7a1426', rough=0.95)
koyu = mat('hali_koyu', '#4a0a18', rough=0.95)
pirinc = mat('pirinc', '#d9a441', metal=0.6, rough=0.45)
L = 9.0
box3('hali', (0.7, 0.01, L), (0, 0.014, 0), bordo, bevel=0.003)
box3('ic_alan', (0.5, 0.004, L - 0.3), (0, 0.0185, 0), koyu)
for sx in (-1, 1):
    box3('serit_dis', (0.03, 0.005, L - 0.1), (sx * 0.325, 0.0195, 0), pirinc)
    box3('serit_ic', (0.012, 0.005, L - 0.3), (sx * 0.265, 0.0195, 0), pirinc)
z = -L / 2 + 0.8
while z < L / 2 - 0.5:
    sphere3('baklava', 0.12, (0, 0.0195, z), pirinc, scale=(1.0, 0.04, 1.6), segs=4, rings=2)
    sphere3('baklava_ic', 0.07, (0, 0.0215, z), bordo, scale=(1.0, 0.04, 1.6), segs=4, rings=2)
    z += 1.5
# saçaklar
for sz in (-1, 1):
    for k in range(-17, 18):
        box3('sacak', (0.014, 0.006, 0.12), (k * 0.02, 0.011, sz * (L / 2 + 0.05)), pirinc)
low_bevels(1)
join_all('hali_')
finish(budget=2500, lods=False)

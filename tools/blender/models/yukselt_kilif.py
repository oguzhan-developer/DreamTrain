# Konfor yükseltmesi 1: koltuk minderine turkuaz tüflü kılıf (0.74 x 0.52), pirinç düğmeler, dikiş şeridi.
# ORİJİN: koltuk merkezi, zemin (y=0 = vagon zemini); kılıf yüzeyi y≈0.55. three bbox: x ±0.37, y 0.52..0.56, z ±0.26
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.2, 0.8)
reset()
kumas = mat('kilif', '#2a8c92', rough=0.9)
serit = mat('kilif_serit', '#1c6a70', rough=0.9)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
box3('minder', (0.74, 0.03, 0.52), (0, 0.535, 0), kumas, bevel=0.012)
for sx in (-1, 1):
    box3('pervaz_x', (0.012, 0.012, 0.5), (sx * 0.365, 0.545, 0), serit, bevel=0.004)
for sz in (-1, 1):
    box3('pervaz_z', (0.72, 0.012, 0.012), (0, 0.545, sz * 0.255), serit, bevel=0.004)
for ix in (-0.22, 0.0, 0.22):
    for iz in (-0.12, 0.12):
        sphere3('dugme', 0.012, (ix, 0.553, iz), pirinc, scale=(1, 0.5, 1), segs=8, rings=4)
for ix in (-0.11, 0.11):
    box3('dikis', (0.004, 0.003, 0.4), (ix, 0.551, 0), serit)
low_bevels(1)
join_all('kilif_')
finish(budget=1500, lods=False)

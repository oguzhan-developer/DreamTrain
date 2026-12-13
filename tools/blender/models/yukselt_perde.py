# Konfor yükseltmesi 5: pencere perdeleri - iki tarafta pileli turkuaz kadife perde (pirinç bağlı), üstte saçak ve pirinç korniş.
# Duvar +X tarafında (iç = -X); ORİJİN: perde düzleminin merkezi (duvar yüzünden 0.07 içeride), y=0 = vagon zemini, pencere merkezi z=0.
# Perde panelleri z=±0.84. three bbox: x -0.06..0.04, y 0.8..2.47, z ±1.06
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

from dtcommon import *
dtmodel.PREVIEW_DIR_VEC = (-1.2, 1.2, 0.5)
reset()
kadife = mat('kadife', '#1e6b70', rough=0.9)
kadife_k = mat('kadife_koyu', '#154e52', rough=0.9)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
for sz in (-1, 1):
    zc = sz * 0.84
    # pileler: 8 dikey şerit, dönüşümlü dışa/içe
    for k in range(8):
        zz = zc + (k - 3.5) * 0.026
        off = (-0.02 if k % 2 else 0.015)
        box3('pile', (0.03, 1.55, 0.03), (off, 1.6, zz), kadife if k % 2 else kadife_k, bevel=0.006)
    # pirinç bağ (tutturma)
    box3('bag', (0.06, 0.04, 0.24), (-0.012, 1.3, zc), pirinc, bevel=0.008)
    sphere3('bag_dugme', 0.014, (-0.045, 1.3, zc), pirinc, segs=8, rings=4)
    # alt saçak (püskül)
    for k in range(8):
        zz = zc + (k - 3.5) * 0.026
        sphere3('puskul', 0.012, (-0.01, 0.82, zz), pirinc, scale=(1, 1.6, 1), segs=6, rings=3)
# saçak (valans): ön yüz festonlu
box3('sacak', (0.05, 0.2, 2.1), (0, 2.37, 0), kadife, bevel=0.006)
for k in range(-10, 11):
    sphere3('feston', 0.05, (-0.03, 2.27, k * 0.1), kadife_k, scale=(0.5, 0.8, 1.0), segs=8, rings=4)
box3('korniş', (0.02, 0.025, 2.1), (-0.04, 2.27 - 0.025, 0), pirinc, bevel=0.004)
for sz in (-1, 1):
    sphere3('korniş_uc', 0.025, (-0.04, 2.245, sz * 1.06), pirinc, segs=10, rings=5)
low_bevels(1)
join_all('perde_')
finish(budget=3500, lods=False)

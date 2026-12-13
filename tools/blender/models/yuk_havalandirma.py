# Yük vagonu tavan havalandırma şeridi: koyu çerçeve içinde yatay ızgara kanatçıkları (yük vagonunda pencere yok). Uzunluk 2.5 (x), derinlik 0.1 (z).
# ORİJİN: şeridin merkezi; oyunda (0, F+2.65, 0). three bbox: x ±1.25, y -0.02..0.03, z ±0.05
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (0.6, 1.2, 0.9)
reset()
koyu = mat('koyu', '#20202a', metal=0.5, rough=0.5)
demir = mat('demir', '#3a3a46', metal=0.7, rough=0.4)
box3('cerceve_arka', (2.5, 0.01, 0.1), (0, -0.015, 0), koyu, bevel=0.003)
for sz in (-1, 1):
    box3('cerceve_boy', (2.5, 0.04, 0.01), (sz * 0.045, 0.005, 0), koyu, bevel=0.003)
for sx in (-1, 1):
    box3('cerceve_en', (0.012, 0.04, 0.1), (sx * 1.244, 0.005, 0), koyu, bevel=0.003)
for k in range(-30, 31):
    box3('kanatcik', (0.02, 0.012, 0.085), (k * 0.04, 0.0, 0), demir, rot=(0, 0, 0))
for k in range(-4, 5):
    box3('baglanti', (0.012, 0.03, 0.09), (k * 0.3, 0.008, 0), koyu)
low_bevels(1)
join_all('hava_')
finish(budget=1800, lods=False)

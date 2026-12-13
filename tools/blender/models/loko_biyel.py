# Lokomotif bağlantı kolu (biyel): düz çelik kol, iki uçta göbekler ve cıvatalar. Uzunluk 3.6 (z).
# ORİJİN: kolun orta noktası (animasyonda tekerlek kranklarına göre konumlanır). three bbox: x ±0.07, y ±0.09, z ±1.805
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.4, -0.8, 0.5)
reset()
celik = mat('celik', '#d8d8e0', metal=0.95, rough=0.2)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
box3('kol', (0.07, 0.1, 3.4), (0, 0, 0), celik, bevel=0.012)
for sy in (-1, 1):
    box3('kol_kenar', (0.1, 0.018, 3.3), (0, sy * 0.05, 0), celik, bevel=0.004)
for sz in (-1, 1):
    cylx('gobek', 0.085, 0.12, (0, 0, sz * 1.72), celik, sides=24, bevel=0.008)
    cylx('gobek_kapak', 0.045, 0.14, (0, 0, sz * 1.72), pirinc, sides=14)
    for k in range(6):
        a = k * math.pi / 3
        cylx('civata', 0.009, 0.135, (0, math.sin(a) * 0.065, sz * 1.72 + math.cos(a) * 0.065), celik, sides=6)
cylx('orta_pim', 0.05, 0.11, (0, 0, 0), pirinc, sides=14)
low_bevels(1)
join_all('biyel_')
finish(budget=2000, lods=False)

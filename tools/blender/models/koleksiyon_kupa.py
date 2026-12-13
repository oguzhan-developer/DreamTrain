# Koleksiyon vagonu başarım kupası (altın, hafif ışıldayan): kaideli kadeh, iki kulp, yıldız.
# ORİJİN: raf yüzeyinde kupanın alt merkezi. three bbox: x ±0.095, y 0..0.27, z ±0.07
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.2, 1.0, 0.4)
reset()
altin = mat('altin', '#ffd36b', metal=0.9, rough=0.25, emit='#ffb830', emit_strength=0.5)
koyu = mat('kaide', '#4a2e1a', rough=0.5)
lathe_v('kaide', [(0.0, 0.0), (0.06, 0.0), (0.06, 0.012), (0.05, 0.022), (0.0, 0.022)], (0, 0, 0), koyu, sides=24)
lathe_v('kupa', [(0.0, 0.022), (0.048, 0.022), (0.048, 0.034), (0.028, 0.044), (0.014, 0.07), (0.012, 0.1), (0.026, 0.112), (0.02, 0.118), (0.045, 0.16), (0.068, 0.27), (0.062, 0.27), (0.04, 0.17), (0.0, 0.135)], (0, 0, 0), altin, sides=28)
torusv('agiz', 0.065, 0.005, (0, 0.27, 0), altin, major=28, minor=6)
for sx in (-1, 1):
    tube3('kulp', [(sx * 0.055, 0.23, 0), (sx * 0.09, 0.225, 0), (sx * 0.098, 0.18, 0), (sx * 0.078, 0.14, 0), (sx * 0.04, 0.15, 0)], 0.008, altin, sides=8)
sphere3('yildiz', 0.014, (0, 0.2, 0.052), altin, scale=(1, 1, 0.4), segs=8, rings=4)
low_bevels(1)
join_all('kupa_')
finish(budget=1800, lods=False)

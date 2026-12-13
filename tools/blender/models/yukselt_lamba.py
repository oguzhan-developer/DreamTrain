# Konfor yükseltmesi 4: pencere masası lambası - pirinç ayak, ince gövde, ampul, yeşil abajur.
# ORİJİN: masa üstünde lambanın alt merkezi (y=0 masa yüzeyi F+0.77). three bbox: x ±0.10, y 0..0.34, z ±0.10
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.2, 0.5)
reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ampul = mat('ampul', '#ffe6a0', emit='#ffd070', emit_strength=3.0)
abajur = mat('abajur', '#2f6b4a', rough=0.5)
lathe_v('ayak', [(0.0, 0.0), (0.05, 0.0), (0.05, 0.008), (0.038, 0.016), (0.02, 0.026), (0.012, 0.034), (0.0, 0.034)], (0, 0, 0), pirinc, sides=24)
cylv('govde', 0.011, 0.2, (0, 0.13, 0), pirinc, sides=12)
for y in (0.08, 0.16):
    torusv('halka', 0.016, 0.006, (0, y, 0), pirinc, major=14, minor=5)
sphere3('ampul', 0.045, (0, 0.215, 0), ampul, segs=16, rings=8)
lathe_v('abajur', [(0.045, 0.34), (0.052, 0.335), (0.1, 0.2), (0.097, 0.195), (0.045, 0.32), (0.0, 0.325)], (0, 0, 0), abajur, sides=28, cap=False)
torusv('abajur_kenar', 0.099, 0.004, (0, 0.198, 0), pirinc, major=28, minor=5)
low_bevels(1)
join_all('lamba_')
finish(budget=2500, lods=False)

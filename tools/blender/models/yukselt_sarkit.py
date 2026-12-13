# Mutfak yükseltmesi 5: tavandan sarkan lamba - tavan rozeti, pirinç askı çubuğu, koni abajur, parlayan ampul.
# ORİJİN: tavana tutunma noktası (y=0 tavan altı; oyunda F+3.15'e konur), aşağı doğru -0.88'e uzanır.
# three bbox: x ±0.16, y -0.88..0.01, z ±0.16
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.0, 0.1)
reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ampul = mat('ampul', '#ffe6a0', emit='#ffd070', emit_strength=3.0)
lathe_v('rozet', [(0.0, 0.01), (0.07, 0.01), (0.07, 0.0), (0.05, -0.012), (0.02, -0.02), (0.0, -0.02)], (0, 0, 0), pirinc, sides=24)
cylv('cubuk', 0.012, 0.66, (0, -0.35, 0), pirinc, sides=10)
for y in (-0.2, -0.5):
    torusv('halka', 0.018, 0.006, (0, y, 0), pirinc, major=14, minor=5)
lathe_v('abajur', [(0.03, -0.71), (0.04, -0.7), (0.16, -0.87), (0.155, -0.875), (0.03, -0.72), (0.0, -0.72)], (0, 0, 0), pirinc, sides=32, cap=False)
torusv('abajur_kenar', 0.158, 0.006, (0, -0.872, 0), pirinc, major=32, minor=6)
sphere3('ampul', 0.09, (0, -0.85, 0), ampul, segs=16, rings=8)
low_bevels(1)
join_all('sarkit_')
finish(budget=2500, lods=False)

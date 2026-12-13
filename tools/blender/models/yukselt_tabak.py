# Mutfak yükseltmesi 4+: altın porselen servis tabağı (çap 0.26): geniş kenar, çukur orta, yaldızlı bant.
# ORİJİN: masa örtüsü yüzeyinde tabağın alt merkezi (F+0.748). Küçük tabak için 0.77 ölçekle yerleştirilir. three bbox: x ±0.13, y 0..0.024, z ±0.13
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.4, 0.9)
reset()
altin = mat('altin', '#e8c060', metal=0.8, rough=0.3)
krem = mat('porselen', '#f6ecd0', rough=0.4)
lathe_v('tabak', [(0.0, 0.002), (0.06, 0.002), (0.085, 0.01), (0.125, 0.022), (0.13, 0.024), (0.13, 0.02), (0.12, 0.016), (0.085, 0.006), (0.06, 0.0), (0.0, 0.0)], (0, 0, 0), altin, sides=40, cap=False)
lathe_v('ic', [(0.0, 0.0035), (0.058, 0.0035), (0.08, 0.011), (0.11, 0.021), (0.0, 0.021)], (0, 0, 0), krem, sides=40, cap=False)
lathe_v('ic2', [(0.0, 0.004), (0.056, 0.004), (0.078, 0.0115)], (0, 0, 0), krem, sides=40, cap=False)
torusv('bant', 0.1, 0.0025, (0, 0.0175, 0), altin, major=40, minor=5)
torusv('bant2', 0.07, 0.002, (0, 0.0105, 0), altin, major=40, minor=5)
low_bevels(1)
join_all('tabak_')
finish(budget=1500, lods=False)

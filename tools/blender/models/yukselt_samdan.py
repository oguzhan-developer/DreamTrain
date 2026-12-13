# Mutfak yükseltmesi 2+: pirinç şamdan - kaideli, mum ve alev.
# ORİJİN: masa örtüsü yüzeyinde şamdanın alt merkezi (F+0.748). three bbox: x ±0.055, y 0..0.20, z ±0.055
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.2, 0.4)
reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
mum = mat('mum', '#f4ecd8', rough=0.7)
alev = mat('alev', '#ffd070', emit='#ffb040', emit_strength=4.0)
lathe_v('samdan', [(0.0, 0.0), (0.055, 0.0), (0.055, 0.008), (0.04, 0.016), (0.018, 0.03), (0.012, 0.05), (0.02, 0.07), (0.012, 0.078), (0.012, 0.09), (0.032, 0.098), (0.032, 0.104), (0.0, 0.104)], (0, 0, 0), pirinc, sides=24)
cylv('mum', 0.012, 0.08, (0, 0.144, 0), mum, sides=14)
sphere3('alev', 0.014, (0, 0.2, 0), alev, scale=(0.8, 2.0, 0.8), segs=8, rings=6)
low_bevels(1)
join_all('samdan_')
finish(budget=1500, lods=False)

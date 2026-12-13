# Mutfak yükseltmesi 4-5: krem ince masa örtüsü, lacivert şerit, altın dantel. 0.84 (x) x 0.76 (z).
# ORİJİN: örtü merkezi, y=0 örtü yüzeyi (F+0.742). three bbox: x ±0.42, y -0.006..0.014, z ±0.38
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

from yukselt import tablecloth
reset()
tablecloth(mat('ortu', '#f6e8c8', rough=0.9), mat('serit', '#2a4a8a', rough=0.8), mat('dantel', '#e8c060', metal=0.6, rough=0.4))
low_bevels(1)
join_all('ortu_')
finish(budget=2200, lods=False)

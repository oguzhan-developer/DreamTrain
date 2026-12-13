# Mutfak yükseltmesi 1-3: beyaz masa örtüsü, kırmızı şerit, dantel kenar. 0.84 (x) x 0.76 (z).
# ORİJİN: örtü merkezi, y=0 örtü yüzeyi (oyunda masa üstünün F+0.742'sine konur). three bbox: x ±0.42, y -0.006..0.014, z ±0.38
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

from yukselt import tablecloth
reset()
tablecloth(mat('ortu', '#f4f4ff', rough=0.9), mat('serit', '#c03a3a', rough=0.8), mat('dantel', '#e6e6f4', rough=0.85))
low_bevels(1)
join_all('ortu_')
finish(budget=2200, lods=False)

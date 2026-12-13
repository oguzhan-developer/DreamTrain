# Dış tren vagon penceresindeki yolcu silüeti (tek figür, ince): omuzlar, boyun, baş, şapka. Koyu tek materyal (oyun kendi rengini verir).
# ORİJİN: gövde merkezi (oyunda penceredeki oturan yolcunun gövde ortası, y=2.15); figür x'te ince (0.05), yüzü ±X'e açık.
# three bbox: x ±0.03, y -0.25..0.76, z ±0.32
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.6, -0.6, 0.3)
reset()
sil = mat('sil', '#14101c', rough=0.9)
sphere3('govde', 1.0, (0, 0.0, 0), sil, scale=(0.025, 0.26, 0.31), segs=16, rings=10)
box3('omuz', (0.05, 0.14, 0.58), (0, 0.15, 0), sil, bevel=0.012)
cylv('boyun', 0.07, 0.16, (0, 0.34, 0), sil, sides=12)
sphere3('bas', 1.0, (0, 0.47, 0), sil, scale=(0.025, 0.21, 0.19), segs=16, rings=10)
cylv('sapka_kenar', 0.26, 0.02, (0, 0.62, 0), sil, sides=24)
low_bevels(1)
join_all('siluet_')
finish(budget=1200, lods=False)

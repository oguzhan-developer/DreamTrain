# Konfor yükseltmesi 2: koltuk sırt başlığı - pirinç plaka (0.76 x 0.13), kabartma çerçeve ve uç kapakları.
# ORİJİN: başlığın x,z merkezi, y=0 = vagon zemini; plaka y≈1.22. three bbox: x ±0.38, y 1.2..1.245, z ±0.065
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.2, 0.8)
reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
koyu = mat('koyu', '#8a5a1a', metal=0.8, rough=0.4)
box3('plaka', (0.76, 0.035, 0.13), (0, 1.2225, 0), pirinc, bevel=0.01)
box3('cerceve_ust', (0.7, 0.01, 0.01), (0, 1.243, 0.045), koyu, bevel=0.002)
box3('cerceve_alt', (0.7, 0.01, 0.01), (0, 1.243, -0.045), koyu, bevel=0.002)
for sx in (-1, 1):
    cylz('uc_kapak', 0.02, 0.134, (sx * 0.37, 1.2225, 0), koyu, sides=14)
    sphere3('rozet', 0.016, (sx * 0.3, 1.244, 0), pirinc, scale=(1, 0.5, 1), segs=10, rings=4)
sphere3('rozet', 0.02, (0, 1.245, 0), pirinc, scale=(1, 0.5, 1), segs=12, rings=4)
low_bevels(1)
join_all('baslik_')
finish(budget=1000, lods=False)

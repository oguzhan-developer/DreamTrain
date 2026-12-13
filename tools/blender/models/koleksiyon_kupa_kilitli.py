# Koleksiyon vagonu henüz kazanılmamış başarım yeri: gri taş kaide, üstünde kilit yuvası ve kilit.
# ORİJİN: raf yüzeyinde alt merkez. three bbox: x ±0.05, y 0..0.14, z ±0.05
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.2, 1.0, 0.5)
reset()
tas = mat('tas', '#555560', rough=0.8)
demir = mat('demir', '#2a2630', metal=0.7, rough=0.4)
lathe_v('kaide', [(0.0, 0.0), (0.05, 0.0), (0.05, 0.01), (0.04, 0.02), (0.04, 0.1), (0.045, 0.105), (0.045, 0.12), (0.0, 0.12)], (0, 0, 0), tas, sides=24)
# kilit: gövde + kanca
box3('kilit', (0.04, 0.032, 0.018), (0, 0.136, 0.0), demir, bevel=0.004)
tube3('kilit_kanca', [(-0.013, 0.152, 0), (-0.013, 0.168, 0), (-0.005, 0.176, 0), (0.005, 0.176, 0), (0.013, 0.168, 0), (0.013, 0.152, 0)], 0.004, demir, sides=6)
cylz('anahtar_deligi', 0.005, 0.004, (0, 0.136, 0.01), tas, sides=10)
low_bevels(1)
join_all('kilitli_')
finish(budget=1000, lods=False)

# Sıkışan kapı uyarı lambası: pirinç tabanlı, koruma kafesli küçük kırmızı sinyal lambası (cam kısmı 'lamba_cam', kodda parlak materyal).
# Orijin: kürenin merkezi; tabla aşağıda (Blender -Z), tel kafes etrafında. Yarıçap ~0.07.
# Beklenen three.js bbox: x,z ±0.08, y -0.10 .. +0.09.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
cam = mat('lamba_cam', '#ff3030', emit='#ff3030', emit_strength=2.0)
sphere('lamba_cam', r=0.07, loc=(0, 0, 0), material=cam, segs=24, rings=12)
cyl('taban', r=0.055, h=0.03, loc=(0, 0, -0.085), sides=24, material=pirinc, bevel=0.004)
cyl('boyun', r=0.04, h=0.03, loc=(0, 0, -0.055), sides=24, material=pirinc, bevel=0.003)
torus('halka_ust', R=0.058, r=0.008, loc=(0, 0, 0.045), material=pirinc, major=24, minor=6)
torus('halka_alt', R=0.066, r=0.008, loc=(0, 0, -0.035), material=pirinc, major=24, minor=6)
import math as _m
for i in range(6):
    a = _m.radians(i * 60)
    cyl('tel', r=0.005, h=0.12, loc=(0.075 * _m.cos(a), 0.075 * _m.sin(a), 0.0), sides=6, material=pirinc)
cyl('tepe', r=0.02, h=0.02, loc=(0, 0, 0.08), sides=18, material=pirinc, bevel=0.003)
finish(budget=1000, lods=False)

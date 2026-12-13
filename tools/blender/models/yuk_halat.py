# Halat bobini: iki katlı sarılı kalın halat, bağ iplikleri ve serbest ucu. Orijin: zemin merkezi, çap ~0.72 m, boy 0.14 m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, math

dtmodel.PREVIEW_DIR_VEC = (1.0, -1.2, 0.9)
reset()
kenevir = mat('halat', '#b89a68', rough=0.95)
koyu = mat('halat_koyu', '#8a6f46', rough=0.95)
ip = mat('ip', '#4a3220', rough=0.9)

r = 0.03   # halat yarıçapı
# iki kat: alt kat 6 halka, üst kat 5 halka (araya oturur)
for layer in range(2):
    nrings = 5 if layer == 0 else 4
    for k in range(nrings):
        R0 = 0.14 + k * 0.066 + (0.033 if layer else 0)
        zc = r + layer * (r * 1.7)
        torus('halka', R=R0, r=r, loc=(0, 0, zc), material=kenevir if (k + layer) % 2 == 0 else koyu, major=24, minor=6)
# dış serbest uç: dışarı kıvrılan halat
pts = []
for i in range(10):
    t = i / 9
    a = math.radians(40 - 150 * t)
    rad = 0.47 + 0.22 * t
    pts.append((rad * math.cos(a), rad * math.sin(a), r + 0.01 * (1 - t) * 0))
tube_path('serbest_uc', pts, r=r * 0.95, material=kenevir, sides=6)
sphere('uc_dugum', r=r * 1.1, loc=pts[-1], material=koyu, segs=10, rings=6)
# bağlama ipi: üç yerde bobini saran ince halka
for a in (20, 140, 260):
    ar = math.radians(a)
    c = 0.33
    tube_path('bag', [(0.12 * math.cos(ar), 0.12 * math.sin(ar), 0.1), (0.43 * math.cos(ar), 0.43 * math.sin(ar), 0.105),
                      (0.43 * math.cos(ar), 0.43 * math.sin(ar), 0.02)], r=0.007, material=ip, sides=6)

finish(budget=5000)

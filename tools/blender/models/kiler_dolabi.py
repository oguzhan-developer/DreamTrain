# Yemekli vagon kiler (malzeme) dolabı: boy dolap gövdesi, 4 raf (üstleri 0.07/0.52/0.97/1.42), korniş. Ön yüz kanatlar için AÇIK.
# Orijin: dolabın zemindeki merkezi (oyunda KX, F, cupZ). Duvar -X, ön +X; genişlik Y ±0.5.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from yemek import *

init()
set_preview([((2.6, 1.6, 1.9), (0, 0, 0.95), 38), ((2.2, 0.0, 1.0), (0, 0, 0.95), 42)],
            [((3.0, 1.2, 3.0), (0, 0, 1.0), 1000, 3.0), ((2.5, -2.0, 2.0), (0, 0, 1.0), 400, 2.0)])

SHELF_Y = [0.07, 0.52, 0.97, 1.42]

B('ahsap', 'kaide', -0.35, 0.31, -0.5, 0.5, 0.0, 0.06)
B('ahsap', 'arka', -0.35, -0.33, -0.5, 0.5, 0.06, 1.88)
for k in range(9):
    yy = -0.4 + 0.1 * k
    B('maun', 'arka_serit', -0.33, -0.325, yy - 0.035, yy + 0.035, 0.08, 1.84)
for sg in (-1, 1):
    y0, y1 = (0.46, 0.50) if sg > 0 else (-0.50, -0.46)
    B('maun', 'yan', -0.35, 0.335, y0, y1, 0.06, 1.86, 0.006, 1)
    yo = 0.50 if sg > 0 else -0.508
    B('ahsap', 'yan_pano', -0.2, 0.2, yo, yo + 0.008, 0.30, 1.62, 0.004, 1)
    B('maun', 'yan_pano_ic', -0.14, 0.14, yo + (0.008 if sg > 0 else -0.004), yo + (0.012 if sg > 0 else 0.0), 0.5, 1.4)
B('ahsap', 'tavan', -0.35, 0.335, -0.5, 0.5, 1.84, 1.88)
# korniş (XZ profili Y boyunca)
prism_y('ahsap', 'kornis', [(-0.35, 1.86), (0.335, 1.86), (0.35, 1.875), (0.35, 1.89), (0.375, 1.905), (0.375, 1.925),
                            (0.395, 1.945), (0.395, 1.975), (-0.35, 1.975)], -0.53, 0.53)
B('pirinc', 'kornis_serit', 0.373, 0.379, -0.52, 0.52, 1.93, 1.942, 0.002, 1)
# raflar + ön dudak
for sy in SHELF_Y:
    B('ahsap', 'raf', -0.33, 0.33, -0.46, 0.46, sy - 0.04, sy)
    B('maun', 'raf_dudak', 0.31, 0.335, -0.46, 0.46, sy - 0.04, sy + 0.028, 0.003, 1)
# menteşe namluları (kanat eksenleri: Y=±0.5)
for sg in (-1, 1):
    for zz in (0.30, 0.95, 1.60):
        C('pirinc', 'mentese', 0.012, 0.1, (0.36, sg * 0.5, zz), sides=10)

done('kiler', budget=5000)

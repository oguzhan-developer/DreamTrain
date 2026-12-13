# Fotoğraf masası: yuvarlak, tek ayaklı; kadife kaplı üst, pirinç kenar, tornalı gövde, üç pençe ayak. Orijin: zemin merkezi; üst yüzey Z=0.75.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel
dtmodel.PREVIEW_DIR_VEC = (1.0, -1.2, 0.7)

reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
kadife = mat('kadife', '#8a2a3a', rough=0.85)
krem = mat('krem', '#f4e6c4', rough=0.8)

R = 0.31
# üst: maun plaka (kenar profilli), pirinç halka, kadife iç, krem şerit
lathe('ust_plaka', [(0.0, 0.69), (0.28, 0.69), (R + 0.005, 0.695), (R + 0.015, 0.705), (R + 0.015, 0.725), (R + 0.005, 0.738),
                    (R - 0.01, 0.74), (R - 0.01, 0.742), (0.0, 0.742)], sides=48, material=maun)
lathe('ust_pirinc', [(R - 0.012, 0.739), (R - 0.012, 0.752), (R - 0.02, 0.752), (R - 0.02, 0.739)], sides=48, material=pirinc, cap=False)
lathe('ust_kadife', [(0.0, 0.748), (R - 0.02, 0.748), (R - 0.02, 0.75), (0.0, 0.75)], sides=48, material=kadife)
lathe('ust_krem', [(0.19, 0.7505), (0.21, 0.7505), (0.21, 0.7515), (0.19, 0.7515)], sides=48, material=krem, cap=False, smooth=False)
# etek (üstün altı): çan profili
lathe('etek', [(0.04, 0.60), (0.09, 0.62), (0.2, 0.66), (0.27, 0.69), (0.27, 0.695), (0.1, 0.685), (0.05, 0.64)], sides=40, material=ahsap)
# tornalı gövde
lathe('govde', [(0.0, 0.08), (0.05, 0.08), (0.055, 0.12), (0.035, 0.15), (0.04, 0.2), (0.06, 0.26), (0.032, 0.32), (0.028, 0.4),
                (0.05, 0.46), (0.058, 0.5), (0.04, 0.54), (0.032, 0.6), (0.0, 0.6)], sides=28, material=ahsap)
for z, r in ((0.15, 0.04), (0.32, 0.036), (0.5, 0.06), (0.585, 0.036)):
    cyl('govde_halka', r=r, h=0.012, loc=(0, 0, z), sides=28, material=pirinc, smooth=False)
# üç pençe ayak
for i in range(3):
    a = math.radians(90 + 120 * i)
    pts = []
    for k in range(9):
        t = k / 8
        rr = 0.04 + 0.2 * t
        zz = 0.1 - 0.085 * (t ** 1.5) + 0.015 * math.sin(t * math.pi)
        pts.append((math.cos(a) * rr, math.sin(a) * rr, zz))
    tube_path('ayak', pts, r=0.026, material=ahsap, sides=8)
    ex, ey, ez = pts[-1]
    sphere('top_pirinc', r=0.022, loc=(ex, ey, ez - 0.002), material=pirinc, segs=12, rings=8)
finish(budget=4200)

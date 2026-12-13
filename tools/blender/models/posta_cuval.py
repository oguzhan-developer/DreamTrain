# Posta çuvalı: kıvrımlı bez gövde, ip bağı, çıkık kulaklar, kırmızı posta mührü ve pirinç künye. Orijin: zemin merkezi, boy ~0.46 m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, math

dtmodel.PREVIEW_DIR_VEC = (1.0, -1.3, 0.7)
reset()
bez = mat('cuval', '#c9b48a', rough=0.95)
ip = mat('ip', '#6a4428', rough=0.9)
kirmizi = mat('muhur_kirmizi', '#c02a2a', rough=0.5)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
krem = mat('krem', '#f4e6c4', rough=0.85)

profile = [(0.0, 0.0), (0.10, 0.004), (0.165, 0.035), (0.195, 0.10), (0.195, 0.17), (0.17, 0.25), (0.12, 0.32), (0.07, 0.355),
           (0.045, 0.375), (0.042, 0.39), (0.06, 0.41), (0.095, 0.455), (0.075, 0.48), (0.03, 0.485), (0.0, 0.48)]
g = lathe('govde', profile, sides=20, material=bez, cap=False)
# kıvrımlar: yarıçapı açıya ve yüksekliğe bağlı dalgalandır
me = g.data
for v in me.vertices:
    r = math.hypot(v.co.x, v.co.y)
    if r < 1e-5:
        continue
    a = math.atan2(v.co.y, v.co.x)
    f = 1 + 0.07 * math.sin(4 * a + v.co.z * 9) * min(1.0, r / 0.15) + 0.03 * math.sin(7 * a - v.co.z * 15)
    v.co.x *= f
    v.co.y *= f
# bel bağı
torus('bag', R=0.05, r=0.011, loc=(0, 0, 0.385), material=ip, major=16, minor=6)
torus('bag2', R=0.047, r=0.008, loc=(0, 0, 0.372), material=ip, major=16, minor=6)
# bağ uçları
for sx in (-1, 1):
    tube_path('ip_ucu', [(sx * 0.04, -0.045, 0.38), (sx * 0.07, -0.07, 0.34), (sx * 0.09, -0.07, 0.30)], r=0.006, material=ip, sides=6)
# alt kulaklar
for sx in (-1, 1):
    sphere('kulak', r=0.04, loc=(sx * 0.15, 0.0, 0.035), material=bez, segs=8, rings=4, scale=(1, 1.4, 0.8))
# mühür yaması + künye
box('yama', size=(0.13, 0.008, 0.1), loc=(0, -0.186, 0.17), material=krem, bevel=0.002, smooth=False)
box('muhur', size=(0.09, 0.01, 0.06), loc=(0, -0.19, 0.17), material=kirmizi, bevel=0.003, smooth=False)
box('kunye', size=(0.04, 0.004, 0.025), loc=(0.07, -0.062, 0.33), rot=(0, 0, 0), material=pirinc, bevel=0, smooth=False)

finish(budget=2500)

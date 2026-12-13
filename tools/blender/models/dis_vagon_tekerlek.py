# Dış tren vagon tekerleği (instanced): bandajlı jant, flanş, 8 kollu göbek, karşı ağırlık. Çap 0.96, genişlik 0.18.
# Koordinatlar doğrudan Blender'da: X = dingil ekseni (three X ile aynı). ORİJİN: göbek merkezi. three bbox: x ±0.09, y ±0.48, z ±0.48
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel, dtcommon
from dtcommon import *
dtmodel.PREVIEW_DIR_VEC = (1.6, -0.6, 0.5)
reset()
celik = mat('wheel', '#2a2630', metal=0.8, rough=0.4)
R = 0.48
add(celik, torus('bandaj', R=R - 0.04, r=0.05, loc=(0, 0, 0), rot=(0, 90, 0), material=celik, major=40, minor=8))
add(celik, cyl('flans', r=R, h=0.02, loc=(-0.08, 0, 0), rot=(0, 90, 0), sides=40, material=celik, bevel=0.004))
add(celik, cyl('web', r=R * 0.86, h=0.04, loc=(0, 0, 0), rot=(0, 90, 0), sides=40, material=celik))
add(celik, cyl('gobek', r=0.1, h=0.18, loc=(0, 0, 0), rot=(0, 90, 0), sides=20, material=celik, bevel=0.01))
add(celik, cyl('gobek_kapak', r=0.06, h=0.2, loc=(0, 0, 0), rot=(0, 90, 0), sides=14, material=celik, bevel=0.008))
for i in range(8):
    a = i * math.pi / 4
    c = R * 0.5
    add(celik, box('kol', size=(0.1, 0.05, R * 0.78), loc=(0.0, -math.sin(a) * c, math.cos(a) * c), rot=(math.degrees(a), 0, 0), material=celik, bevel=0.005))
# karşı ağırlık (dönüşü belli eder)
add(celik, box('karsi_agirlik', size=(0.12, 0.2, 0.16), loc=(0.0, 0, R * 0.62), material=celik, bevel=0.01))
add(celik, cyl('pim', r=0.04, h=0.2, loc=(0.0, 0, -R * 0.55), rot=(0, 90, 0), sides=12, material=celik, bevel=0.005))
low_bevels(1)
join_all('tekerlek_')
finish(budget=2000, lods=False)

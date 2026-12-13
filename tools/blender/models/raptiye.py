# Tarif notunu duvara tutturan pirinç raptiye: yuvarlak kubbeli baş + ince disk. Orijin: duvar/kâğıt temas noktası; baş +X yönünde (oda içine) çıkar.
# Beklenen three.js bbox: x 0..+0.02, y ±0.02, z ±0.02.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
prev((0.008, 0, 0), 0.05)
tcyl('pirinc', 'disk', (0.0015, 0, 0), 0.04, 0.003, r=(0, 0, math.pi / 2), sides=24)
tlathe('pirinc', 'kubbe', [(0.0, 0.0), (0.014, 0.0), (0.0145, 0.002), (0.012, 0.008), (0.007, 0.0135), (0.0, 0.015)], p=(0.003, 0, 0), sides=24, cap=False).rotation_euler = (0, math.radians(90), 0)
fin(200)

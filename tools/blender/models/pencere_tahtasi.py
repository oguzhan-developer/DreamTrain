# Kırık pencereyi kapatan üç tahta (çivili, hafif eğri). Orijin: pencere açıklığının merkezi (oyunda duvar yüzeyinden 1 cm içeride).
# Tahta boyu three +z ekseninde (Blender Y), duvar normali x. Beklenen three.js bbox: x ±0.03, y ±0.56, z ±0.875.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['tahta'] = mat('tahta', '#b08050', rough=0.85)
M['tahta_orta'] = mat('tahta_orta', '#9a7044', rough=0.85)
M['tahta_koyu'] = mat('tahta_koyu', '#6a4a2a', rough=0.9)
prev((0, 0, 0), 1.8)
for (mn, y, rx) in (('tahta', 0.42, 0.08), ('tahta_orta', 0.0, -0.06), ('tahta', -0.42, 0.05)):
    tbox(mn, 'tahta', (0, y, 0), (0.04, 0.24, 1.75), r=(rx, 0, 0), bevel=0.006, segs=1)
    for dz in (-0.2, 0.15, 0.4):
        tbox('tahta_koyu', 'tahil', (0.0205, y, dz), (0.002, 0.012, 0.5), r=(rx, 0, 0))
    for z in (-0.78, 0.78):
        tcyl('celik', 'civi', (0.026, y + z * math.sin(rx) * 0.0, z), 0.026, 0.014, r=(0, 0, math.pi / 2), sides=10)
        tcyl('demir', 'civi_halka', (0.0215, y, z), 0.04, 0.003, r=(0, 0, math.pi / 2), sides=12)
fin(900)

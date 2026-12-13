# Kiler malzemesi: hasır sepet içinde meyve/sebze. 'govde' = ana ürün (malzeme rengi), 'koyu' = koyu tonlu ürün; sepet ve yaprak sabit renk.
# Orijin: sepetin taban merkezi (y=0). Beklenen three.js bbox: x ±0.09, y 0..0.185, z ±0.09.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 14
LIM['sph'] = (10, 5)
M['govde'] = mat('govde', '#d84a3a', rough=0.45)
M['koyu'] = mat('koyu', '#8a2a20', rough=0.45)
M['hasir'] = mat('hasir', '#9a6a38', rough=0.9)
M['hasir_koyu'] = mat('hasir_koyu', '#6e4a24', rough=0.9)
prev((0, 0.09, 0), 0.2)
tlathe('hasir', 'sepet', [(0.0, 0.0), (0.07, 0.0), (0.085, 0.04), (0.09, 0.08), (0.084, 0.08), (0.079, 0.04), (0.0, 0.01)][0:6] + [(0.0, 0.01)], sides=24)
# hasır örgü: yatay halkalar
for y in (0.02, 0.05):
    r = 0.07 + (y / 0.08) * 0.021
    tlathe('hasir_koyu', 'orgu', [(r, y - 0.005), (r + 0.003, y - 0.005), (r + 0.003, y + 0.005), (r, y + 0.005)], sides=24, cap=False)
tlathe('hasir_koyu', 'kenar', [(0.083, 0.076), (0.094, 0.076), (0.094, 0.087), (0.083, 0.087)], sides=24, cap=False)
# kulp
tarc('hasir_koyu', 'kulp', (0, 0.08, 0), 0.088, 0.09, r=0.006, a0=0.0, a1=math.pi, n=8, sides=4)
# ürünler
tsph('govde', 'urun', (0.0, 0.105, 0.0), (0.14, 0.09, 0.14), segs=16, rings=8)
tsph('govde', 'urun', (0.04, 0.14, 0.02), 0.06, segs=12, rings=6)
tsph('koyu', 'urun_koyu', (-0.04, 0.13, -0.03), 0.05, segs=12, rings=6)
tsph('govde', 'urun', (-0.03, 0.14, 0.04), 0.05, segs=12, rings=6)
for (x, z) in ((0.04, 0.02), (-0.04, -0.03)):
    tsph('yaprak', 'yaprak', (x + 0.004, 0.172 if x > 0 else 0.157, z), (0.03, 0.004, 0.016), r=(0, 0.6, 0.3), segs=8, rings=4)
    tcyl('ahsap', 'sap', (x, 0.172 if x > 0 else 0.157, z), 0.004, 0.014, sides=6)
fin(800)

# Durak hediye sandığı: ahşap sandık, hafif kubbeli kapak, pirinç kuşak ve köşe bağları, ön kilit. Eski ölçü: 0.5x0.32x0.36 gövde, 0.54x0.06x0.4 kapak.
# Orijin: sandığın zemin merkezi. Ön yüz three +z. Beklenen three.js bbox: x ±0.27, y 0..0.40, z ±0.20.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
prev((0, 0.2, 0), 0.55)
tbox('maun', 'govde', (0, 0.16, 0), (0.5, 0.32, 0.36), bevel=0.01, segs=2)
for i in range(1, 4):
    tbox('ahsap', 'tahta_derz', (0, 0.08 * i, 0.1805), (0.48, 0.004, 0.003))
    tbox('ahsap', 'tahta_derz', (0, 0.08 * i, -0.1805), (0.48, 0.004, 0.003))
# kubbeli kapak
tbox('maun', 'kapak', (0, 0.345, 0), (0.54, 0.05, 0.4), bevel=0.012, segs=3)
tsph('maun', 'kapak_kubbe', (0, 0.37, 0), (0.53, 0.07, 0.39), segs=20, rings=8)
# pirinç kuşaklar
for x in (-0.15, 0.15):
    tbox('pirinc', 'kusak', (x, 0.2, 0), (0.05, 0.345, 0.372), bevel=0.004, segs=1)
    tbox('pirinc', 'kusak_kapak', (x, 0.366, 0), (0.05, 0.02, 0.41), bevel=0.004, segs=1)
for sx in (-1, 1):
    for sz in (-1, 1):
        tbox('pirinc', 'kose', (sx * 0.252, 0.03, sz * 0.172), (0.03, 0.06, 0.03), bevel=0.004, segs=1)
        tbox('pirinc', 'kose', (sx * 0.252, 0.29, sz * 0.172), (0.03, 0.06, 0.03), bevel=0.004, segs=1)
# kilit plakası + anahtar deliği
tbox('pirinc', 'kilit', (0, 0.325, 0.2), (0.08, 0.075, 0.016), bevel=0.004, segs=2)
tcyl('demir', 'anahtar_deligi', (0, 0.325, 0.2085), 0.012, 0.003, r=(math.pi / 2, 0, 0), sides=12)
tbox('demir', 'anahtar_deligi_cizgi', (0, 0.314, 0.2085), (0.004, 0.016, 0.003))
# yan tutamaklar: pirinç halka
for sx in (-1, 1):
    ttor('pirinc', 'tutamak', (sx * 0.275, 0.22, 0), 0.03, 0.006, rot=(0, 0, math.pi / 2), major=20, minor=6)
fin(1000)

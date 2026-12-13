# Elde taşınan ilk yardım çantası: beyaz sert çanta, ön yüzde kırmızı haç, tutacak ve iki çelik mandal. Gövde merkezi y=-0.05 (eski koordinat).
# Orijin: eldeki duruş noktası. Beklenen three.js bbox: x ±0.16, y -0.16..+0.08, z ±0.07.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['beyaz'] = mat('beyaz', '#f4f0e8', rough=0.45)
M['kirmizi'] = mat('kirmizi', '#d82a2a', rough=0.5)
M['gri'] = mat('gri', '#c4c8cf', rough=0.4)
prev((0, -0.05, 0), 0.36)
W, H, D, Y0 = 0.32, 0.22, 0.12, -0.05
tbox('beyaz', 'alt', (0, Y0 - 0.04, 0), (W, H * 0.56, D), bevel=0.016, segs=3)
tbox('beyaz', 'kapak', (0, Y0 + 0.06, 0), (W + 0.004, H * 0.44, D + 0.004), bevel=0.016, segs=3)
tbox('gri', 'derz', (0, Y0 + 0.0, 0), (W + 0.008, 0.006, D + 0.008))
tbox('kirmizi', 'hac_a', (0, Y0 + 0.01, D / 2 + 0.002), (0.16, 0.05, 0.006), bevel=0.002, segs=1)
tbox('kirmizi', 'hac_b', (0, Y0 + 0.01, D / 2 + 0.002), (0.05, 0.16, 0.006), bevel=0.002, segs=1)
tbox('kirmizi', 'hac_arka_a', (0, Y0 + 0.01, -D / 2 - 0.002), (0.16, 0.05, 0.006), bevel=0.002, segs=1)
tbox('kirmizi', 'hac_arka_b', (0, Y0 + 0.01, -D / 2 - 0.002), (0.05, 0.16, 0.006), bevel=0.002, segs=1)
for x in (-0.09, 0.09):
    tbox('gri', 'mandal', (x, Y0 + 0.002, D / 2 + 0.006), (0.04, 0.034, 0.012), bevel=0.003, segs=1)
    tbox('gri', 'mandal_dil', (x, Y0 - 0.02, D / 2 + 0.008), (0.014, 0.03, 0.006))
for x in (-0.06, 0.06):
    tbox('gri', 'sap_baglanti', (x, Y0 + H / 2 + 0.005, 0), (0.022, 0.012, 0.04), bevel=0.003, segs=1)
tbox('kirmizi', 'sap', (0, Y0 + H / 2 + 0.022, 0), (0.16, 0.014, 0.036), bevel=0.005, segs=2)
for x in (-0.06, 0.06):
    tbox('kirmizi', 'sap_kol', (x, Y0 + H / 2 + 0.014, 0), (0.016, 0.02, 0.036))
for sx in (-1, 1):
    tbox('gri', 'kose', (sx * (W / 2 - 0.004), Y0 - H / 2 + 0.01, 0), (0.012, 0.024, D + 0.004), bevel=0.002, segs=1)
fin(800)

# Elde taşınan bavul (bavul görevi): deri bavul, kayış, pirinç köşeler, üst tutacak. Eski koordinatlarla aynı: gövde merkezi y=-0.05.
# Orijin: eldeki duruş noktası (kodda carry() ile ölçeklenir). Beklenen three.js bbox: x ±0.20, y -0.20..+0.17, z ±0.06.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['deri'] = mat('deri', '#7a4a2a', rough=0.6)
M['deri_koyu'] = mat('deri_koyu', '#4a2c18', rough=0.65)
M['kayis'] = mat('kayis', '#3a2414', rough=0.7)
prev((0, -0.02, 0), 0.45)
W, H, D, Y0 = 0.40, 0.30, 0.12, -0.05
tbox('deri', 'govde', (0, Y0, 0), (W, H, D), bevel=0.024, segs=3)
tbox('deri_koyu', 'kapak_dikis', (0, Y0 + 0.04, 0), (W + 0.004, 0.012, D + 0.004), bevel=0.003, segs=1)
for z in (-1, 1):
    for y in (Y0 - H / 2 + 0.006, Y0 + H / 2 - 0.006):
        tbox('deri_koyu', 'biye', (0, y, z * D / 2), (W - 0.04, 0.008, 0.008))
for x in (-0.1, 0.1):
    tbox('kayis', 'kayis', (x, Y0, 0), (0.035, H + 0.005, D + 0.006), bevel=0.003, segs=1)
    tbox('pirinc', 'toka', (x, Y0 + 0.07, D / 2 + 0.006), (0.044, 0.032, 0.008), bevel=0.003, segs=1)
    tbox('kayis', 'toka_dil', (x, Y0 + 0.07, D / 2 + 0.011), (0.012, 0.022, 0.004))
for sx in (-1, 1):
    for sy in (-1, 1):
        for sz in (-1, 1):
            tbox('pirinc', 'kose', (sx * (W / 2 - 0.012), Y0 + sy * (H / 2 - 0.012), sz * (D / 2 - 0.008)), (0.032, 0.032, 0.026), bevel=0.004, segs=1)
for x in (-0.04, 0.04):
    tbox('pirinc', 'kilit', (x, Y0 + 0.11, D / 2 + 0.006), (0.028, 0.024, 0.008), bevel=0.003, segs=1)
# tutacak: pirinç bağlantılar ve deri sap (eski 0.13 / 0.04 yüksekliği)
for x in (-0.055, 0.055):
    tbox('pirinc', 'sap_baglanti', (x, Y0 + H / 2 + 0.006, 0), (0.026, 0.014, 0.04), bevel=0.003, segs=1)
tarc('deri_koyu', 'sap', (0, Y0 + H / 2 + 0.008, 0), 0.055, 0.04, r=0.009, sides=8)
fin(1200)

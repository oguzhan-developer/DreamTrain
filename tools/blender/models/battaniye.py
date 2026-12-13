# Elde taşınan battaniye: katlanmış kırmızı yün battaniye, altın kenar şeridi, saçaklar. Eski koordinat: merkez y=-0.06.
# Orijin: eldeki duruş noktası. Beklenen three.js bbox: x ±0.19, y -0.11..-0.01, z ±0.125.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['yun'] = mat('yun', '#c0392b', rough=0.95)
M['yun_koyu'] = mat('yun_koyu', '#962a20', rough=0.95)
M['serit'] = mat('serit', '#f2d27a', rough=0.9)
prev((0, -0.06, 0), 0.36)
# üst üste binmiş katlar (hafif şişkin, dalgalı kenar)
for i, (dy, dz, w, d) in enumerate(((0.0, 0.0, 0.34, 0.24), (0.026, 0.002, 0.335, 0.236), (0.05, -0.002, 0.33, 0.232), (0.073, 0.0, 0.326, 0.228))):
    tbox('yun' if i % 2 == 0 else 'yun_koyu', 'kat', (0, -0.105 + dy + 0.0125, dz), (w, 0.025, d), bevel=0.011, segs=3)
# altın şeritler (üstte ve yan kenarda)
tbox('serit', 'serit_ust_a', (0, -0.0305, -0.07), (0.3, 0.002, 0.022))
tbox('serit', 'serit_ust_b', (0, -0.0305, 0.07), (0.3, 0.002, 0.022))
for z in (-0.121, 0.121):
    pass
for sx in (-1, 1):
    tbox('serit', 'serit_yan', (sx * 0.1635, -0.06, 0.0), (0.004, 0.09, 0.19))
# saçaklar: iki kısa kenarda
for sx in (-1, 1):
    for k in range(13):
        z = -0.108 + k * 0.018
        tbox('serit', 'sacak', (sx * 0.178, -0.0985, z), (0.022, 0.006, 0.005), r=(0, 0, 0.1 * sx))
# kıvrım yumuşatma
tsph('yun', 'kivrim', (0.17, -0.06, 0), (0.03, 0.095, 0.23), segs=10, rings=6)
tsph('yun', 'kivrim', (-0.17, -0.06, 0), (0.03, 0.095, 0.23), segs=10, rings=6)
fin(1000)

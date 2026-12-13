# Elde taşınan tahta (pencere kapatmak için): eskimiş çam tahta, tahıl oluklar, çivi izleri, yuvarlatılmış uçlar.
# Orijin: tahtanın merkezi. Boy X ekseni boyunca. Beklenen three.js bbox: x ±0.35, y ±0.03, z ±0.10 (kodda bir Group ile döndürülür/ötelenir).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['tahta'] = mat('tahta', '#b08050', rough=0.85)
M['tahta_koyu'] = mat('tahta_koyu', '#8a6038', rough=0.9)
M['tahta_acik'] = mat('tahta_acik', '#c8996a', rough=0.85)
prev((0, 0, 0), 0.75)
tbox('tahta', 'govde', (0, 0, 0), (0.70, 0.06, 0.20), bevel=0.008, segs=2)
# tahıl: boydan boya ince oluklar ve açık lifler
for i, z in enumerate((-0.07, -0.025, 0.03, 0.075)):
    tbox('tahta_koyu', 'tahil', (0.0, 0.0302, z), (0.66 - 0.05 * (i % 2), 0.002, 0.006))
for i, (x, z) in enumerate(((-0.18, 0.05), (0.12, -0.05), (0.24, 0.07))):
    tbox('tahta_acik', 'lif', (x, 0.0302, z), (0.14, 0.002, 0.012))
# budak
tcyl('tahta_koyu', 'budak', (-0.08, 0.0306, -0.02), 0.04, 0.002, sides=16)
tcyl('tahta', 'budak_ic', (-0.08, 0.0312, -0.02), 0.022, 0.002, sides=16)
# eski çivi delikleri ve paslı çiviler
for x in (-0.31, 0.31):
    for z in (-0.06, 0.06):
        tcyl('demir', 'civi_delik', (x, 0.0304, z), 0.02, 0.002, sides=12)
tcyl('celik', 'civi', (0.31, 0.034, 0.06), 0.012, 0.008, sides=8)
tcyl('celik', 'civi', (-0.31, 0.034, -0.06), 0.012, 0.008, sides=8)
# uç yarıkları
tbox('tahta_koyu', 'yarik', (0.34, 0.0302, 0.0), (0.04, 0.002, 0.004))
tbox('tahta_koyu', 'yarik', (-0.34, 0.0302, 0.03), (0.04, 0.002, 0.004))
fin(800)

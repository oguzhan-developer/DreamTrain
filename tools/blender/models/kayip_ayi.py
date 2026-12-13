# Kayıp eşya: oturan oyuncak ayı: peluş gövde, açık renk karın/ağız/kulak içi, dikiş, kurdele papyon, patiler. Yerde durur (taban y=0).
# Orijin: yer üzerinde, ayının oturma merkezi. Beklenen three.js bbox: x ±0.12, y 0..0.33, z -0.07..+0.13.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sph'] = (8, 4)
M['pelus'] = mat('pelus', '#a8744a', rough=0.95)
M['pelus_acik'] = mat('pelus_acik', '#e0b888', rough=0.95)
M['pelus_koyu'] = mat('pelus_koyu', '#8a5020', rough=0.95)
M['burun'] = mat('burun', '#2a1a14', rough=0.3)
M['goz'] = mat('goz', '#141010', rough=0.15)
M['papyon'] = mat('papyon', '#c83a4a', rough=0.7)
prev((0, 0.16, 0.02), 0.36)
tsph('pelus', 'govde', (0, 0.1, 0), (0.15, 0.17, 0.13), segs=20, rings=12)
tsph('pelus_acik', 'karin', (0, 0.095, 0.05), (0.09, 0.11, 0.04), segs=14, rings=8)
tsph('pelus', 'bas', (0, 0.24, 0.005), (0.13, 0.12, 0.12), segs=20, rings=12)
tsph('pelus_acik', 'agiz', (0, 0.225, 0.055), (0.06, 0.045, 0.045), segs=12, rings=8)
tsph('burun', 'burun', (0, 0.24, 0.078), (0.022, 0.016, 0.014), segs=10, rings=6)
tbox('burun', 'agiz_cizgi', (0, 0.213, 0.0775), (0.003, 0.016, 0.002))
for x in (-0.028, 0.028):
    tsph('goz', 'goz', (x, 0.262, 0.058), 0.014, segs=10, rings=6)
for x in (-0.05, 0.05):
    tsph('pelus', 'kulak', (x, 0.3, -0.005), (0.045, 0.045, 0.025), segs=12, rings=6)
    tsph('pelus_acik', 'kulak_ici', (x, 0.3, 0.006), (0.028, 0.028, 0.01), segs=10, rings=6)
for s in (-1, 1):
    tsph('pelus', 'kol', (s * 0.075, 0.13, 0.03), (0.045, 0.1, 0.045), r=(0.5, 0, s * 0.5), segs=12, rings=8)
    tsph('pelus', 'bacak', (s * 0.05, 0.035, 0.045), (0.06, 0.11, 0.06), r=(math.pi / 2 - 0.3, 0, 0), segs=12, rings=8)
    tcyl('pelus_acik', 'pati_tabani', (s * 0.05, 0.04, 0.095), 0.045, 0.008, r=(math.pi / 2 - 0.3, 0, 0), sides=14)
tbox('pelus_koyu', 'dikis', (0, 0.095, 0.0715), (0.004, 0.07, 0.003))
for k in range(5):
    tbox('pelus_koyu', 'dikis_capraz', (0, 0.07 + k * 0.013, 0.0716), (0.014, 0.003, 0.002))
# papyon
tcyl('papyon', 'papyon_sol', (-0.025, 0.185, 0.055), 0.03, 0.04, r=(0, 0, math.pi / 2), d2=0.004, sides=10)
tcyl('papyon', 'papyon_sag', (0.025, 0.185, 0.055), 0.03, 0.04, r=(0, 0, -math.pi / 2), d2=0.004, sides=10)
tsph('papyon', 'dugum', (0, 0.185, 0.06), 0.016, segs=10, rings=6)
fin(1300)

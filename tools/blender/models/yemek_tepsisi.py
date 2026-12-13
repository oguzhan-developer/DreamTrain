# Elde taşınan sıcak yemek: çelik tepsi (kenarlı), porselen tabak, pilav-köfte-yeşillik, çatal/kaşık, peçete. Eski koordinat: tepsi y=-0.09.
# Orijin: eldeki duruş noktası. Beklenen three.js bbox: x ±0.18, y -0.0975..-0.012, z ±0.13.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['pilav'] = mat('pilav', '#f1e4b8', rough=0.8)
M['kofte'] = mat('kofte', '#8a4a24', rough=0.7)
M['yemek'] = mat('yemek', '#d9a05a', rough=0.7)
M['pecete'] = mat('pecete', '#c8506a', rough=0.9)
prev((0, -0.07, 0), 0.4)
tbox('celik', 'tepsi', (0, -0.0925, 0), (0.36, 0.01, 0.26), bevel=0.003, segs=1)
for (p, s) in (((0, -0.083, 0.128), (0.36, 0.014, 0.006)), ((0, -0.083, -0.128), (0.36, 0.014, 0.006)), ((0.178, -0.083, 0), (0.006, 0.014, 0.25)), ((-0.178, -0.083, 0), (0.006, 0.014, 0.25))):
    tbox('celik', 'tepsi_kenar', p, s, bevel=0.002, segs=1)
tlathe('porselen', 'tabak', [(0.0, -0.0825), (0.07, -0.0825), (0.105, -0.077), (0.115, -0.0675), (0.112, -0.0665), (0.1, -0.0735), (0.06, -0.0775), (0.0, -0.0775)], p=(0, 0, 0.0), sides=36)
tlathe('cini_mavi', 'tabak_serit', [(0.110, -0.0678), (0.1145, -0.0676), (0.1145, -0.0672), (0.110, -0.0672)], sides=36, cap=False)
# pilav yığını (tanecik hissi: birkaç küçük küre) ve köfteler
tsph('pilav', 'pilav', (-0.025, -0.06, 0.01), (0.12, 0.05, 0.1), segs=20, rings=8)
for (x, z, a) in ((0.04, -0.02, 0), (0.055, 0.03, 0.5), (0.02, 0.05, 1.0)):
    tsph('kofte', 'kofte', (x, -0.0555, z), (0.045, 0.028, 0.032), r=(0, a, 0), segs=12, rings=6)
for (x, z) in ((-0.07, -0.035), (-0.045, -0.05), (-0.01, -0.045)):
    tsph('marul', 'yesillik', (x, -0.047, z), (0.025, 0.014, 0.02), segs=8, rings=4)
tsph('yemek', 'sos', (0.0, -0.0715, -0.01), (0.15, 0.006, 0.12), segs=20, rings=4)
# çatal-kaşık ve peçete
tbox('celik', 'kasik_sap', (0.12, -0.0845, 0.05), (0.1, 0.004, 0.012), r=(0, 0.4, 0), bevel=0.001, segs=1)
tsph('celik', 'kasik_kase', (0.163, -0.0838, 0.034), (0.03, 0.006, 0.022), r=(0, 0.4, 0), segs=12, rings=6)
tbox('celik', 'catal_sap', (0.12, -0.0845, 0.085), (0.1, 0.004, 0.01), r=(0, 0.4, 0), bevel=0.001, segs=1)
for k in (-1, 0, 1):
    tbox('celik', 'catal_dis', (0.169 + k * 0.001, -0.0845, 0.066 + k * 0.008), (0.03, 0.003, 0.003), r=(0, 0.4, 0))
tbox('pecete', 'pecete', (-0.14, -0.0865, -0.07), (0.07, 0.012, 0.07), r=(0, 0.3, 0), bevel=0.004, segs=2)
fin(1300)

# Elde taşınan çay: tabak, ince belli cam bardak (çay dolu), kaşık. Orijin: eski koordinatla aynı (tabak y=-0.07, bardak merkezi y=-0.025).
# Beklenen three.js bbox: x ±0.085, y -0.076..+0.018, z ±0.08.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['cay'] = mat('cay', '#9a3a14', rough=0.15, alpha=0.9)
M['bardak'] = mat('bardak', '#f2f6f8', rough=0.08, alpha=0.35)
prev((0, -0.04, 0), 0.18)
# tabak: oluklu, yaldız kenarlı
tlathe('krem', 'tabak', [(0.0, -0.0765), (0.04, -0.0765), (0.07, -0.0725), (0.082, -0.066), (0.08, -0.0645), (0.07, -0.0665), (0.045, -0.0695), (0.0, -0.0695)], sides=32)
tlathe('pirinc', 'tabak_yaldiz', [(0.080, -0.0645), (0.082, -0.066), (0.0825, -0.0658), (0.0805, -0.0642)], sides=32, cap=False)
# ince belli bardak: dışı ve dibi (yarı saydam cam)
tlathe('bardak', 'bardak', [(0.0, -0.0695), (0.018, -0.0695), (0.02, -0.065), (0.019, -0.04), (0.017, -0.026), (0.019, -0.01), (0.027, 0.006), (0.031, 0.0155),
                            (0.0295, 0.0155), (0.0255, 0.006), (0.0175, -0.01), (0.0155, -0.026), (0.017, -0.04), (0.0185, -0.064), (0.0, -0.064)], sides=20)
tcyl('cay', 'cay', (0, -0.0035, 0), 0.052, 0.008, sides=20, d2=0.058)
tlathe('pirinc', 'bardak_agzi', [(0.0292, 0.0148), (0.0292, 0.0162), (0.0318, 0.0162), (0.0318, 0.0148)], sides=20, cap=False)
# kaşık: tabak üstünde, çelik
tbox('celik', 'kasik_sap', (0.056, -0.0635, 0.02), (0.07, 0.003, 0.008), r=(0, 0.4, 0), bevel=0.001, segs=1)
tsph('celik', 'kasik_kase', (0.09, -0.0625, 0.0105), (0.03, 0.006, 0.02), r=(0, 0.4, 0), segs=12, rings=6)
fin(1000)

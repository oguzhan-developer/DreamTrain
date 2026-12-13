# Kayıp eşya: deri gözlük kılıfı (kapağı açık) ve yanında yuvarlak camlı tel çerçeve gözlük, saplar katlı. Yerde durur (taban y=0).
# Orijin: yer üzerinde, kılıf x=-0.11, gözlük x=0.03..0.115. Oyunda 1.3 ölçeklenir. Beklenen three.js bbox: x -0.2..+0.15, y 0..0.075, z -0.1..0.06.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 14
M['kilif'] = mat('kilif', '#5a2a2a', rough=0.55)
M['astar'] = mat('astar', '#8a3a3a', rough=0.9)
M['tel'] = mat('tel', '#c8a050', metal=0.85, rough=0.3)
M['cam_g'] = mat('cam_g', '#cfe8f0', rough=0.03, alpha=0.3)
prev((-0.03, 0.03, -0.02), 0.34)
# kılıf: alt yarı (yuvarlak sırtlı kutu) + içi astar, açık kapak yana yatık
tbox('kilif', 'kilif_alt', (-0.11, 0.022, 0.0), (0.17, 0.044, 0.09), bevel=0.016, segs=3)
tbox('astar', 'astar', (-0.11, 0.0445, 0.0), (0.158, 0.002, 0.078))
tbox('kilif', 'kilif_kapak', (-0.11, 0.025, -0.075), (0.17, 0.012, 0.085), r=(-1.25, 0, 0), bevel=0.005, segs=2)
tbox('astar', 'kapak_astar', (-0.11, 0.033, -0.073), (0.158, 0.002, 0.075), r=(-1.25, 0, 0))
tbox('pirinc', 'klips', (-0.11, 0.04, 0.046), (0.02, 0.014, 0.006), bevel=0.002, segs=1)
tbox('pirinc', 'mentese', (-0.11, 0.043, -0.04), (0.04, 0.006, 0.008))
# gözlük: iki çerçeve halkası, köprü, katlı saplar, burun pedleri
for x in (0.03, 0.115):
    ttor('tel', 'cerceve', (x, 0.036, 0.02), 0.034, 0.0035, rot=(math.pi / 2 - 0.25, 0, 0), major=28, minor=6)
    tcyl('cam_g', 'cam', (x, 0.036, 0.02), 0.066, 0.002, r=(math.pi / 2 - 0.25, 0, 0), sides=24)
tarc('tel', 'kopru', (0.0725, 0.044, 0.0185), 0.014, 0.012, r=0.003, a0=0.1, a1=math.pi - 0.1, n=8, sides=5)
for (x, ang) in ((0.0, 0.35), (0.147, -0.35)):
    tbox('tel', 'sap', (x + (0.035 if x == 0.0 else -0.035), 0.012, -0.02), (0.09, 0.005, 0.005), r=(0, ang, 0))
    tsph('tel', 'mentese', (x + (0.003 if x == 0.0 else -0.003), 0.03, 0.02), 0.007, segs=8, rings=4)
for x in (0.055, 0.09):
    tsph('kilif', 'burun_ped', (x, 0.012, 0.012), (0.012, 0.012, 0.016), segs=8, rings=4)
fin(900)

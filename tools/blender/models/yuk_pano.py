# Yük vagonu ön duvar panosu: pirinç levha, perçinli çerçeve, koyu iç levha üzerinde kabartma sandık simgesi (bantlı).
# ORİJİN: panonun merkezi, DUVAR yüzeyinde (arka y/z=0); yüz three +Z'ye (odaya) bakar. Oyunda (0, F+2.7, -len/2+0.1).
# three bbox: x ±0.45, y ±0.15, z 0..0.06
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (0.5, -1.4, 0.4)
reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
koyu = mat('koyu', '#2a2630', metal=0.6, rough=0.45)
ahsap = mat('ahsap', '#9a6a3a', rough=0.7)
box3('levha', (0.9, 0.3, 0.025), (0, 0, 0.0125), pirinc, bevel=0.008)
box3('ic', (0.66, 0.2, 0.014), (0, 0, 0.032), koyu, bevel=0.004)
for sx in (-1, 1):
    for sy in (-1, 1):
        sphere3('percin', 0.011, (sx * 0.41, sy * 0.125, 0.027), pirinc, scale=(1, 1, 0.6), segs=8, rings=4)
for sx in (-1, 1):
    box3('cerceve_y', (0.014, 0.22, 0.012), (sx * 0.34, 0, 0.037), pirinc, bevel=0.003)
for sy in (-1, 1):
    box3('cerceve_x', (0.69, 0.014, 0.012), (0, sy * 0.107, 0.037), pirinc, bevel=0.003)
# sandık simgesi
box3('sandik', (0.2, 0.14, 0.02), (0, 0, 0.049), ahsap, bevel=0.005)
for sx in (-1, 1):
    box3('sandik_bant', (0.016, 0.145, 0.008), (sx * 0.07, 0, 0.06), pirinc)
box3('sandik_capraz1', (0.24, 0.014, 0.006), (0, 0, 0.061), pirinc, rot=(0, 0, 35))
box3('sandik_capraz2', (0.24, 0.014, 0.006), (0, 0, 0.061), pirinc, rot=(0, 0, -35))
# yan: iki ok/vida
for sx in (-1, 1):
    cylz('vida', 0.012, 0.01, (sx * 0.29, 0, 0.045), pirinc, sides=10)
low_bevels(1)
join_all('pano_')
finish(budget=1500, lods=False)

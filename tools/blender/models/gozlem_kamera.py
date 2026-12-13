# Gözlem vagonu körüklü fotoğraf makinesi (eski tip): deri kaplı gövde, pirinç lens tüpü ve halkaları, vizör/flaş, kurma düğmeleri.
# ORİJİN: gövdenin merkezi (makine masaya konunca masa yüzeyinden 0.07 yukarıda). Obje -Z'ye (three) bakar: lens -Z'de.
# three bbox (yerleştirilince, ölçeksiz): x ±0.12, y -0.075..0.11, z -0.17..0.05
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.2, 0.6)
reset()
deri = mat('deri', '#2a2a30', rough=0.55)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
krom = mat('krom', '#c8ccd4', metal=0.9, rough=0.2)
cam = mat('cam', '#1a2a3a', metal=0.3, rough=0.05, emit='#4a7aa8', emit_strength=0.25)

box3('govde', (0.24, 0.15, 0.10), (0, 0, 0), deri, bevel=0.012)
box3('ust_plaka', (0.24, 0.012, 0.10), (0, 0.081, 0), pirinc, bevel=0.003)
box3('alt_plaka', (0.24, 0.012, 0.10), (0, -0.081, 0), pirinc, bevel=0.003)
# ön yüz çerçevesi ve körük
box3('on_cerceve', (0.2, 0.12, 0.012), (0, 0, -0.056), pirinc, bevel=0.004)
box3('korukte', (0.12, 0.09, 0.03), (0, 0, -0.075), deri, bevel=0.006)
for i in range(3):
    box3('koruk_kat', (0.13 - i * 0.004, 0.10 - i * 0.004, 0.004), (0, 0, -0.065 - i * 0.012), deri)
# lens tüpü: halkalar + cam
cylz('lens_tup', 0.05, 0.05, (0, 0, -0.105), pirinc, sides=32, bevel=0.003)
cylz('lens_halka', 0.058, 0.012, (0, 0, -0.12), krom, sides=32, bevel=0.003)
cylz('lens_halka2', 0.054, 0.012, (0, 0, -0.138), pirinc, sides=32, bevel=0.003)
cylz('lens_cam', 0.04, 0.01, (0, 0, -0.158), cam, sides=32)
cylz('lens_cam_cerceve', 0.045, 0.008, (0, 0, -0.152), krom, sides=32)
# üst: vizör/flaş kutusu, kurma düğmeleri, deklanşör
box3('vizor', (0.05, 0.03, 0.05), (-0.07, 0.096, 0), pirinc, bevel=0.005)
box3('vizor_cam', (0.03, 0.018, 0.004), (-0.07, 0.098, -0.026), cam)
cylv('kurma', 0.018, 0.02, (0.07, 0.092, 0.0), krom, sides=24, bevel=0.002)
cylv('kurma_tac', 0.022, 0.006, (0.07, 0.104, 0.0), pirinc, sides=24)
cylv('deklansor', 0.008, 0.014, (0.01, 0.087, 0.03), krom, sides=12)
# köşe vidaları + askı halkaları
for sx in (-1, 1):
    for sy in (-1, 1):
        sphere3('vida', 0.006, (sx * 0.108, sy * 0.062, 0.049), krom, segs=8, rings=4)
    torusz('aski', 0.014, 0.003, (sx * 0.124, 0.03, 0.0), krom, major=12, minor=4)
    box3('aski_kulak', (0.01, 0.025, 0.02), (sx * 0.119, 0.03, 0), pirinc)
low_bevels(1)
join_all('kamera_')
finish(budget=2500, lods=False)

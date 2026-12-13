# Koleksiyon vagonu tren maketi (raf için minyatür buharlı lokomotif). Materyaller: body, trim, glow (kaplama renginde boyanır), dark.
# ORİJİN: raf yüzeyinde maketin merkezi (y=0 raf). Maket -Z'ye (three) bakar: far/baca önde.
# three bbox: x ±0.055, y 0..0.19, z -0.20..0.17
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.2, 1.0, 0.6)
reset()
body = mat('body', '#d9a441', metal=0.5, rough=0.35)
trim = mat('trim', '#e8c76a', metal=0.9, rough=0.25)
glow = mat('glow', '#ffe6a8', emit='#ffe6a8', emit_strength=2.0)
dark = mat('dark', '#2a2630', metal=0.6, rough=0.45)
box3('sasi', (0.09, 0.025, 0.36), (0, 0.04, -0.01), dark, bevel=0.004)
cylz('kazan', 0.036, 0.20, (0, 0.092, -0.05), body, sides=20)
for z in (-0.12, -0.05, 0.02):
    torusz('kazan_bant', 0.037, 0.004, (0, 0.092, z), trim, major=20, minor=5)
cylz('duman_kutusu', 0.038, 0.03, (0, 0.092, -0.165), dark, sides=20)
lathe_v('baca', [(0.012, 0.115), (0.014, 0.14), (0.02, 0.16), (0.02, 0.165), (0.0, 0.165)], (0, 0, -0.14), dark, sides=14)
lathe_v('kubbe', [(0.0, 0.126), (0.02, 0.128), (0.02, 0.14), (0.01, 0.152), (0.0, 0.153)], (0, 0, -0.02), trim, sides=14)
box3('kabin', (0.085, 0.085, 0.09), (0, 0.098, 0.11), body, bevel=0.004)
box3('kabin_cati', (0.095, 0.01, 0.105), (0, 0.145, 0.11), dark, bevel=0.003)
box3('kabin_pencere', (0.088, 0.03, 0.04), (0, 0.108, 0.11), glow)
cylz('far', 0.016, 0.012, (0, 0.092, -0.185), glow, sides=14)
for sx in (-1, 1):
    for z in (-0.12, -0.03, 0.06):
        cylx('teker', 0.03 if z > 0 else 0.026, 0.012, (sx * 0.048, 0.03 if z > 0 else 0.026, z), trim, sides=14)
    box3('mahmuz', (0.01, 0.02, 0.025), (sx * 0.03, 0.02, -0.19), trim, rot=(0, 0, 0))
low_bevels(1)
join_all('maket_')
finish(budget=1500, lods=False)

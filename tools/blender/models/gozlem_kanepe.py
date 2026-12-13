# Gözlem vagonu kadife kanepe (2.1 m): tüfte düğmeli sırt, üç minder, tomar kolçaklar, ahşap kaide. Orijin: zemin merkezi; duvar tarafı +X, sırt +X'te.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (-1.0, -1.1, 0.7)

reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
kadife = mat('kadife', '#8a2a3a', rough=0.85)
koyu = mat('kadife_koyu', '#5a1624', rough=0.95)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)

L = 2.1
def bev(o, w=0, seg=3):
    o.modifiers['bevel'].segments = seg
    return o

# kaide + ayaklar
bev(box('kaide', size=(0.56, L - 0.02, 0.09), loc=(0, 0, 0.115), material=ahsap, bevel=0.015))
bev(box('kaide_pervaz', size=(0.58, L, 0.025), loc=(0, 0, 0.18), material=maun, bevel=0.008), 0.008, 2)
box('pirinc_serit', size=(0.01, L - 0.2, 0.03), loc=(-0.285, 0, 0.115), material=pirinc, smooth=False)
for sx in (-1, 1):
    for sy in (-1, 1):
        lathe('ayak', [(0.0, 0.0), (0.022, 0.0), (0.03, 0.02), (0.022, 0.05), (0.034, 0.07), (0.03, 0.07)],
              loc=(sx * 0.23, sy * (L / 2 - 0.06), 0.0), sides=10, material=ahsap)
        cyl('ayak_pirinc', r=0.026, h=0.008, loc=(sx * 0.23, sy * (L / 2 - 0.06), 0.004), sides=14, material=pirinc, smooth=False)

# üç oturak minderi (ön kenarı bullnose) + dikiş şeritleri
W = (L - 0.16) / 3
for i in range(3):
    y = -L / 2 + 0.08 + W * (i + 0.5)
    c = box('minder', size=(0.46, W - 0.012, 0.2), loc=(-0.04, y, 0.30), material=kadife, bevel=0.07)
    bev(c, 0.07, 3)
    sphere('minder_dugme', r=0.012, loc=(-0.04, y, 0.402), material=pirinc, segs=8, rings=4)

# sırt: dikilmiş ahşap panel + iki sıra tüflü yastık
box('sirt_panel', size=(0.05, L - 0.02, 0.8), loc=(0.275, 0, 0.58), material=ahsap, bevel=0.012)
rows = [0.50, 0.74]
for i in range(3):
    y = -L / 2 + 0.08 + W * (i + 0.5)
    for zc in rows:
        b = box('sirt_yastik', size=(0.11, W - 0.014, 0.23), loc=(0.20, y, zc), material=kadife, bevel=0.045)
        bev(b, 0.045, 3)
        for dy in (-0.15, 0.15):
            sphere('dugme', r=0.0115, loc=(0.138, y + dy, zc), material=pirinc, segs=8, rings=4)
            cyl('dugme_halka', r=0.018, h=0.006, loc=(0.141, y + dy, zc), rot=(0, 90, 0), sides=10, material=koyu, smooth=False)

# üst korkuluk: yuvarlatılmış çıta + pirinç topuz
bev(box('ust_cita', size=(0.09, L, 0.07), loc=(0.255, 0, 1.0), material=maun, bevel=0.025), 0.025, 3)
tube_path('ust_pirinc', [(0.208, -L / 2 + 0.1, 1.0), (0.208, L / 2 - 0.1, 1.0)], r=0.007, material=pirinc, sides=8)
for sy in (-1, 1):
    sphere('topuz', r=0.035, loc=(0.255, sy * (L / 2 - 0.01), 1.0), material=pirinc, segs=12, rings=8)

# tomar kolçaklar: ahşap yan panel + yuvarlak kadife rulo + pirinç kapak
for sy in (-1, 1):
    y = sy * (L / 2 - 0.035)
    bev(box('kolcak_panel', size=(0.54, 0.06, 0.4), loc=(0, y, 0.38), material=ahsap, bevel=0.012), 0.012, 3)
    for sd in (-1, 1):
        box('panel_cita', size=(0.3, 0.008, 0.24), loc=(0.0, y + sd * 0.033, 0.40), material=maun, bevel=0.004)
    cyl('kolcak_rulo', r=0.055, h=0.5, loc=(0, y, 0.61), rot=(0, 90, 0), sides=14, material=kadife)
    for sx in (-1, 1):
        cyl('rulo_kapak', r=0.056, h=0.012, loc=(sx * 0.255, y, 0.61), rot=(0, 90, 0), sides=14, material=pirinc, smooth=False)
        sphere('rulo_dugme', r=0.014, loc=(sx * 0.263, y, 0.61), material=pirinc, segs=8, rings=4)

for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type == 'BEVEL' and m.segments > 2:
            m.segments = 2

finish(budget=5000)

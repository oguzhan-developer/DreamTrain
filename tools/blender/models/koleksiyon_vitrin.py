# Müze vitrini (3.4 m): kapaklı alt dolap, iki raf, pirinç korkuluklu camsız gövde (cam oyunda), kornişli üst, aydınlatma şeritleri.
# Orijin: zemin, raf merkezi. Duvar +X (x=+0.18), ön yüz -X (x=-0.17), uzunluk Y. Raf üst yüzeyleri Z=0.60 ve 1.20.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (-1.0, -1.1, 0.6)

reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
kadife = mat('kadife_koyu', '#5a1624', rough=0.95)
isik_m = mat('isik', '#ffe2a8', rough=0.4, emit='#ffd48a', emit_strength=3)

L = 3.4

def bev(o, seg=2):
    o.modifiers['bevel'].segments = seg
    return o

def xz_extrude(name, poly, y0, y1, material, smooth=False):
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for (x, z) in poly]
    b = [bm.verts.new((x, y1, z)) for (x, z) in poly]
    n = len(poly)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, smooth)

# alt dolap
box('kaide', size=(0.32, L, 0.07), loc=(0.01, 0, 0.035), material=ahsap, bevel=0.008)
box('dolap', size=(0.33, L - 0.02, 0.46), loc=(0.015, 0, 0.30), material=ahsap, bevel=0.008)
nd = 4
dw = (L - 0.04) / nd
for i in range(nd):
    y = -L / 2 + 0.02 + dw * (i + 0.5)
    bev(box('kapak', size=(0.022, dw - 0.014, 0.40), loc=(-0.155, y, 0.30), material=ahsap, bevel=0.006))
    box('kapak_panel', size=(0.014, dw - 0.14, 0.27), loc=(-0.168, y, 0.30), material=maun, bevel=0.01)
    box('kapak_cita', size=(0.006, dw - 0.2, 0.19), loc=(-0.176, y, 0.30), material=ahsap, bevel=0.003)
    ky = y + (0.3 * dw if i % 2 == 0 else -0.3 * dw) / 1.0 * 0.5
    sphere('tokmak', r=0.015, loc=(-0.185, ky, 0.40), material=pirinc, segs=12, rings=8)
    cyl('tokmak_plaka', r=0.022, h=0.004, loc=(-0.178, ky, 0.40), rot=(0, 90, 0), sides=14, material=pirinc, smooth=False)
# tezgah plakası + pirinç kenar
bev(box('tezgah', size=(0.37, L, 0.04), loc=(0.0, 0, 0.58), material=maun, bevel=0.012), 3)
box('tezgah_serit', size=(0.006, L - 0.04, 0.016), loc=(-0.19, 0, 0.585), material=pirinc, smooth=False)
# üst raf + pirinç korkuluk
bev(box('raf', size=(0.33, L, 0.03), loc=(0.01, 0, 1.185), material=maun, bevel=0.01))
tube_path('raf_korkuluk', [(-0.152, -L / 2 + 0.02, 1.22), (-0.152, L / 2 - 0.02, 1.22)], r=0.005, material=pirinc, sides=8)
# dikmeler (5): ahşap, pirinç taban ve başlık
for i in range(5):
    y = -L / 2 + 0.03 + (L - 0.06) * i / 4
    bev(box('dikme', size=(0.04, 0.04, 0.9), loc=(-0.15, y, 1.03), material=ahsap, bevel=0.007))
    cyl('dikme_taban', r=0.029, h=0.014, loc=(-0.15, y, 0.607), sides=14, material=pirinc, smooth=False)
    sphere('dikme_basi', r=0.024, loc=(-0.15, y, 1.505), material=pirinc, segs=12, rings=8)
    box('arka_dikme', size=(0.03, 0.03, 0.9), loc=(0.15, y, 1.03), material=ahsap, bevel=0.005)
# üst kornişi: profil + denticul sırası
xz_extrude('kornis', [(0.18, 1.50), (-0.20, 1.50), (-0.20, 1.53), (-0.17, 1.545), (-0.17, 1.56), (-0.12, 1.57), (-0.12, 1.60),
                      (0.0, 1.62), (0.18, 1.62)], -L / 2, L / 2, maun)
for k in range(int(L / 0.1) - 1):
    y = -L / 2 + 0.1 + 0.1 * k
    box('disli', size=(0.012, 0.045, 0.028), loc=(-0.206, y, 1.515), material=pirinc, smooth=False)
# aydınlatma şeritleri (üst kornişin altı, raf altı)
box('isik_serit', size=(0.02, L - 0.12, 0.012), loc=(-0.12, 0, 1.494), material=isik_m, smooth=False)
box('isik_serit', size=(0.02, L - 0.12, 0.012), loc=(-0.12, 0, 1.168), material=isik_m, smooth=False)
# orta çıta: kadife astarlı arka şeritler (dolap üstü arkası)
box('arka_serit', size=(0.012, L - 0.1, 0.05), loc=(0.17, 0, 0.64), material=kadife, smooth=False)
finish(budget=6500)

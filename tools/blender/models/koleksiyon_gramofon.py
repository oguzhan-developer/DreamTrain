# Gramofon: maun kasa, plak (oluklu), pikap kolu, kıvrık pirinç boru ve genişleyen boru ağzı (horn), kurma kolu. Orijin: tabla yüzeyi merkezi; boru ağzı Blender -Y (three +Z).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (1.0, -1.1, 0.6)
reset()
maun = mat('maun', '#7a3f22', rough=0.45)
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
plak = mat('plak', '#16141a', rough=0.35)
etiket = mat('bordo', '#8a2a3a', rough=0.7)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.4)
def bev(o, seg=3):
    o.modifiers['bevel'].segments = seg
    return o
# kasa
bev(box('kasa', size=(0.42, 0.42, 0.15), loc=(0, 0, 0.075), material=maun, bevel=0.018), 4)
box('kasa_cita', size=(0.435, 0.435, 0.02), loc=(0, 0, 0.02), material=ahsap, bevel=0.006)
box('kasa_ust', size=(0.38, 0.38, 0.008), loc=(0, 0, 0.154), material=ahsap, bevel=0.003)
for sx in (-1, 1):
    for sy in (-1, 1):
        sphere('ayak', r=0.018, loc=(sx * 0.18, sy * 0.18, 0.0), material=pirinc, segs=10, rings=6)
# tabla + plak (olukları)
cyl('tabla', r=0.165, h=0.012, loc=(0, 0.02, 0.16), sides=40, material=pirinc, smooth=False)
lathe('plak', [(0.0, 0.166), (0.155, 0.166), (0.155, 0.168), (0.12, 0.1685), (0.1, 0.168), (0.09, 0.1685), (0.07, 0.168), (0.045, 0.1685), (0.045, 0.168), (0.0, 0.168)],
      loc=(0, 0.02, 0), sides=40, material=plak)
lathe('plak_etiket', [(0.0, 0.1685), (0.04, 0.1685), (0.04, 0.1705), (0.0, 0.1705)], loc=(0, 0.02, 0), sides=24, material=etiket, smooth=False)
cyl('igne', r=0.005, h=0.02, loc=(0, 0.02, 0.18), sides=10, material=pirinc)
# pikap kolu: sağ arka köşeden plağa
tube_path('kol', [(0.17, 0.14, 0.2), (0.17, 0.11, 0.21), (0.10, 0.06, 0.198), (0.045, 0.01, 0.185)], r=0.006, material=pirinc, sides=8)
cyl('kol_taban', r=0.02, h=0.04, loc=(0.17, 0.14, 0.175), sides=16, material=pirinc)
box('kafa', size=(0.03, 0.02, 0.012), loc=(0.04, 0.008, 0.183), material=demir, bevel=0.003)
# kurma kolu (yan)
tube_path('kurma', [(0.21, 0.0, 0.075), (0.26, 0.0, 0.075), (0.28, 0.0, 0.055), (0.28, 0.0, 0.025)], r=0.006, material=pirinc, sides=8)
sphere('kurma_top', r=0.016, loc=(0.28, 0.0, 0.025), material=maun, segs=10, rings=6)
# boru ağzı: tabanda boyun, S eğri, üstel genişleyen ağız
def horn(pts, radii, sides=24):
    bm = bmesh.new()
    rings = []
    ax = Vector((1, 0, 0))
    for i, p in enumerate(pts):
        a = Vector(pts[max(i - 1, 0)]); b = Vector(pts[min(i + 1, len(pts) - 1)])
        t = (b - a).normalized()
        n = t.cross(ax).normalized()   # tangent ve X'e dik
        ring = []
        for k in range(sides):
            ang = 2 * math.pi * k / sides
            q = Vector(p) + (ax * math.cos(ang) + n * math.sin(ang)) * radii[i]
            ring.append(bm.verts.new(q))
        rings.append(ring)
    for r in range(len(rings) - 1):
        for k in range(sides):
            k2 = (k + 1) % sides
            bm.faces.new((rings[r][k], rings[r][k2], rings[r + 1][k2], rings[r + 1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('horn'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('horn', me); bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, 'horn', pirinc, 0, True)
def bez(p0, p1, p2, p3, n):
    out = []
    for i in range(n):
        t = i / (n - 1)
        out.append(tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d for a, b, c, d in zip(p0, p1, p2, p3)))
    return out
N = 22
path = bez((0.0, 0.12, 0.17), (0.0, 0.18, 0.5), (0.0, 0.05, 0.62), (0.0, -0.22, 0.52), N)
radii = [0.013 * math.exp(math.log(0.2 / 0.013) * ((i / (N - 1)) ** 1.9)) for i in range(N)]
horn(path, radii, 24)
# ağız kenar halkası + boyun manşonu
ey, ez = path[-1][1], path[-1][2]
t_end = (Vector(path[-1]) - Vector(path[-2])).normalized()
tr = torus('agiz_halka', R=0.2, r=0.007, loc=(0.0, ey, ez), material=pirinc, major=24, minor=8)
tr.rotation_euler = Vector((0, 0, 1)).rotation_difference(t_end).to_euler()
cyl('boyun', r=0.026, h=0.03, loc=(0.0, 0.12, 0.17), sides=16, material=pirinc)
finish(budget=4200)

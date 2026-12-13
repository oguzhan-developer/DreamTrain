# Duvar çerçevesi: yaldızlı profilli kasa, krem pasparto, peyzaj tablo (gün batımı, tepeler, tren hattı). Orijin: çerçeve merkezi, yüz -X; duvar +X (X=0 duvar).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (-1.0, -0.6, 0.2)
reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
krem = mat('krem', '#f4e6c4', rough=0.85)
gok = mat('resim_gok', '#e7a35d', rough=0.9)
tepe1 = mat('resim_tepe', '#4a5a7a', rough=0.9)
tepe2 = mat('resim_tepe_koyu', '#2c3550', rough=0.9)
gunes = mat('resim_gunes', '#f6d98a', rough=0.9)
W, Hh = 0.62, 0.44
def frame_profile(name, w, h, material):
    """Dikdörtgen halka: kesit (d, genişlik) profilini dört kenara süpürür."""
    bw = 0.045
    prof = [(0.0, 0.0), (0.0, bw), (0.012, bw), (0.02, bw - 0.012), (0.032, bw - 0.012), (0.036, bw - 0.006), (0.036, 0.012), (0.026, 0.004), (0.012, 0.0)]
    # (d: duvardan öne doğru -X yönünde, k: dıştan içe)
    bm = bmesh.new()
    rings = []
    corners = [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)]  # (y, z)
    ring_pts = []
    for (d, k) in prof:
        pts = []
        for ci, (cy, cz) in enumerate(corners):
            iy = cy - math.copysign(k, cy)
            iz = cz - math.copysign(k, cz)
            pts.append((-d, iy, iz))
        ring_pts.append(pts)
    # köşeleri 1 kez kullanan dört yamuk bant (miter)
    verts = [[bm.verts.new(p) for p in ring] for ring in ring_pts]
    n = len(corners)
    for r in range(len(verts) - 1):
        for c in range(n):
            c2 = (c + 1) % n
            bm.faces.new((verts[r][c], verts[r][c2], verts[r + 1][c2], verts[r + 1][c]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, False)
frame_profile('kasa', W, Hh, pirinc)
box('arka', size=(0.01, W - 0.02, Hh - 0.02), loc=(-0.005, 0, 0), material=ahsap)
box('pasparto', size=(0.012, W - 0.1, Hh - 0.1), loc=(-0.02, 0, 0), material=krem, bevel=0.002)
# tablo (içte): gök, güneş, iki tepe katmanı
iw, ih = W - 0.17, Hh - 0.17
box('gok', size=(0.006, iw, ih), loc=(-0.028, 0, 0), material=gok, smooth=False)
cyl('gunes', r=0.04, h=0.002, loc=(-0.0315, 0.06, 0.03), rot=(0, 90, 0), sides=24, material=gunes, smooth=False)
def hill(name, ybase, amp, z0, material, d, seed):
    n = 16
    pts = [(-iw / 2 + iw * i / (n - 1), z0 + amp * (0.5 + 0.5 * math.sin(i * 0.7 + seed)) * (0.6 + 0.4 * math.cos(i * 0.3 + seed * 2))) for i in range(n)]
    poly = [(-iw / 2, -ih / 2)] + [(y, min(z, ih / 2)) for (y, z) in pts] + [(iw / 2, -ih / 2)]
    bm = bmesh.new()
    a = [bm.verts.new((-d, y, z)) for (y, z) in poly]
    bm.faces.new(a)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, False)
hill('tepe_uzak', 0, 0.1, -0.02, tepe1, 0.0325, 0.3)
hill('tepe_yakin', 0, 0.07, -0.1, tepe2, 0.035, 2.0)
# köşe rozetleri ve üst asma kanca
for sy in (-1, 1):
    for sz in (-1, 1):
        sphere('rozet', r=0.012, loc=(-0.04, sy * (W / 2 - 0.0225), sz * (Hh / 2 - 0.0225)), material=pirinc, segs=10, rings=6)
cyl('plaka', r=0.012, h=0.004, loc=(-0.02, 0, -Hh / 2 - 0.0), rot=(0, 90, 0), sides=12, material=pirinc, smooth=False)
finish(budget=1500, lods=False)

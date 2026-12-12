# 1920'ler lokomotif makinist koltuğu: dökme demir 4 kollu ayak, tornalı sütun, kapitone bordo deri arkalık, pirinç detaylar.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (1.0, 1.25, 0.8)  # önizleme ön yüzden baksın (arkalık -Y'de)

reset()
demir = mat('demir', '#2a2630', metal=0.6, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
deri = mat('deri', '#8a2a3a', rough=0.8)


def _mk(name, bm, material, smooth=True):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, smooth)


def bez(p0, p1, p2, n):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
            for t in [i / (n - 1) for i in range(n)]]


def rotz(p, ang):
    c, s = math.cos(ang), math.sin(ang)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2])


# ---- Ayak: 4 kollu dökme demir
for k in range(4):
    a = math.radians(45 + 90 * k)
    pts = [rotz(p, a) for p in [(0.07, 0, 0.115), (0.18, 0, 0.1), (0.29, 0, 0.07), (0.34, 0, 0.045)]]
    tube_path('kol', pts, r=0.021, sides=6, material=demir)
    px, py, _ = rotz((0.345, 0, 0), a)
    cyl('pabuc', r=0.036, h=0.036, loc=(px, py, 0.018), sides=10, material=demir)
    cyl('pabuc_pirinc', r=0.026, h=0.006, loc=(px, py, 0.039), sides=8, material=pirinc, smooth=False)

# ---- Sütun (torna)
prof = [(0.12, 0.05), (0.12, 0.075), (0.09, 0.10), (0.065, 0.14), (0.05, 0.18), (0.044, 0.22), (0.044, 0.26),
        (0.056, 0.29), (0.056, 0.31), (0.044, 0.34), (0.04, 0.45), (0.048, 0.50), (0.048, 0.52), (0.04, 0.55),
        (0.04, 0.62), (0.055, 0.66), (0.07, 0.675)]
lathe('sutun', prof, sides=20, material=demir)
for z, R in ((0.20, 0.046), (0.30, 0.058), (0.51, 0.05)):
    lathe('bilezik', [(R + 0.004, z - 0.014), (R + 0.011, z - 0.008), (R + 0.011, z + 0.008), (R + 0.004, z + 0.014)],
          sides=16, material=pirinc, cap=False)

# ---- Oturak: demir tabla + deri minder
cyl('tabla_disk', r=0.095, h=0.02, loc=(0, 0, 0.665), sides=16, material=pirinc)
box('tabla', size=(0.54, 0.5, 0.03), loc=(0, 0.005, 0.675), material=demir, bevel=0.01)
mind = box('minder', size=(0.60, 0.55, 0.09), loc=(0, 0.005, 0.735), material=deri, bevel=0.04)
mind.modifiers['bevel'].segments = 3
# perçin şeridi: minder yan ve ön yüzünde
RZ = 0.725
for y in [-0.2 + 0.067 * i for i in range(7)]:
    for sx in (-1, 1):
        sphere('percin', r=0.0075, loc=(sx * 0.3, y, RZ), material=pirinc, segs=6, rings=3)
for x in [-0.25 + 0.0625 * i for i in range(9)]:
    sphere('percin', r=0.0075, loc=(x, 0.28, RZ), material=pirinc, segs=6, rings=3)

# ---- Arkalık: kavisli, kapitone
XH, Z0, Z1 = 0.30, 0.82, 1.38
NX, NZ = 18, 16
T = 0.05


def curve(x):
    return 0.045 * (x / XH) ** 2


def fall(x, z):
    d = min(XH - abs(x), x + XH, z - Z0, Z1 - z)
    return max(0.0, min(1.0, d / 0.06))


bm = bmesh.new()
F = [[None] * (NZ + 1) for _ in range(NX + 1)]
for i in range(NX + 1):
    x = -XH + 2 * XH * i / NX
    for j in range(NZ + 1):
        z = Z0 + (Z1 - Z0) * j / NZ
        f = math.cos(math.pi * x / 0.1) * math.cos(math.pi * (z - 1.1) / 0.1)
        h = -0.012 * f * fall(x, z)
        F[i][j] = bm.verts.new((x, -0.27 + curve(x) + h, z))
for i in range(NX):
    for j in range(NZ):
        bm.faces.new((F[i][j], F[i + 1][j], F[i + 1][j + 1], F[i][j + 1]))
# arka çevre halkası
loop_idx = [(i, 0) for i in range(NX + 1)] + [(NX, j) for j in range(1, NZ + 1)] + \
           [(i, NZ) for i in range(NX - 1, -1, -1)] + [(0, j) for j in range(NZ - 1, 0, -1)]
back = []
for (i, j) in loop_idx:
    v = F[i][j].co
    back.append(bm.verts.new((v.x, -0.27 - T + curve(v.x), v.z)))
front_loop = [F[i][j] for (i, j) in loop_idx]
n = len(loop_idx)
for k in range(n):
    m = (k + 1) % n
    bm.faces.new((front_loop[k], back[k], back[m], front_loop[m]))
bm.faces.new(list(reversed(back)))
_mk('arkalik', bm, deri)

# düğmeler (çukur noktalarında: f = +1)
for ia in range(-3, 4):
    for ib in range(-5, 6):
        if (ia + ib) % 2 != 0:
            continue
        x = ia * 0.1
        z = 1.1 + ib * 0.1
        if abs(x) > XH - 0.05 or z < Z0 + 0.05 or z > Z1 - 0.05:
            continue
        sphere('dugme', r=0.0105, loc=(x, -0.27 + curve(x) - 0.012 + 0.002, z), material=pirinc, segs=6, rings=3)

# pirinç çerçeve (ön yüzde, çevrede) + üst şerit
fy = lambda x: -0.27 + curve(x) + 0.002
mx, mz0, mz1 = XH - 0.012, Z0 + 0.012, Z1 - 0.012
xs = [-mx + 2 * mx * i / 8 for i in range(9)]
fr = [(x, fy(x), mz0) for x in xs] + [(mx, fy(mx), mz0 + (mz1 - mz0) * j / 4) for j in range(1, 4)] + \
     [(x, fy(x), mz1) for x in reversed(xs)] + [(-mx, fy(-mx), mz1 - (mz1 - mz0) * j / 4) for j in range(1, 4)]
tube_path('cerceve', fr, r=0.007, sides=6, closed=True, material=pirinc)
top = [(-XH - 0.012 + 2 * (XH + 0.012) * i / 8, -0.295 + curve(-XH - 0.012 + 2 * (XH + 0.012) * i / 8), Z1 + 0.012)
       for i in range(9)]
tube_path('ust_serit', top, r=0.014, sides=8, material=pirinc)
for sx in (-1, 1):
    sphere('uc_top', r=0.02, loc=(sx * (XH + 0.012), -0.295 + curve(XH + 0.012), Z1 + 0.012), segs=10, rings=6, material=pirinc)

# arkalık demir destek kolları
for sx in (-1, 1):
    x = sx * 0.15
    tube_path('destek', bez((x, -0.22, 0.67), (x, -0.30, 0.74), (x, -0.315, 0.98), 5), r=0.014, sides=6, material=demir)

# ---- Ayak dayama
cyl('dayama', r=0.014, h=0.40, loc=(0, 0.25, 0.30), rot=(0, 90, 0), sides=10, material=pirinc)
for sx in (-1, 1):
    sphere('dayama_uc', r=0.02, loc=(sx * 0.2, 0.25, 0.30), material=pirinc, segs=10, rings=6)
tube_path('dayama_kol', [(0, 0.04, 0.30), (0, 0.25, 0.30)], r=0.014, sides=8, material=demir)
tube_path('dayama_destek', bez((0, 0.045, 0.40), (0, 0.15, 0.36), (0, 0.25, 0.30), 6), r=0.01, sides=6, material=demir)

for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type == 'BEVEL' and m.width < 0.03:
            m.segments = 1

finish(budget=4500)

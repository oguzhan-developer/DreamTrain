# 1920'ler tarzı tek kişilik tren koltuğu: ahşap kasa, bordo chesterfield kadife, pirinç detaylar.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (1.0, 1.25, 0.8)  # önizleme ön yüzden baksın

reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
kadife = mat('kadife', '#8a2a3a', rough=0.9)
koyu = mat('kadife_koyu', '#5a1624', rough=0.95)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.35)
krem = mat('krem', '#f0e2c4', rough=0.85)


def _mk(name, bm, material, smooth=True):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, smooth)


def poly_extrude(name, poly, x0, x1, material, smooth=True):
    """YZ düzlemindeki çokgeni X boyunca uzatır."""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for (y, z) in poly]
    b = [bm.verts.new((x1, y, z)) for (y, z) in poly]
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    return _mk(name, bm, material, smooth)


def arch_tube(name, x_half, y, z_base, rise, r, sides, material, n=15):
    """X boyunca kemerli (ortası yukarı) yuvarlak kesitli çubuk."""
    bm = bmesh.new()
    rings = []
    for k in range(n):
        x = -x_half + 2 * x_half * k / (n - 1)
        zc = z_base + rise * (1 - (x / x_half) ** 2)
        rings.append([bm.verts.new((x, y + r * math.cos(2 * math.pi * i / sides),
                                    zc + r * math.sin(2 * math.pi * i / sides))) for i in range(sides)])
    for k in range(n - 1):
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((rings[k][i], rings[k + 1][i], rings[k + 1][j], rings[k][j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return _mk(name, bm, material)


# ---- Ayaklar + alt kasa
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * 0.325, sy * 0.215
        cyl('ayak', r=0.028, r2=0.02, h=0.18, loc=(x, y, 0.09), sides=12, material=ahsap)
        cyl('ayak_basi', r=0.024, h=0.012, loc=(x, y, 0.006), sides=12, material=pirinc, smooth=False)
box('kasa', size=(0.72, 0.5, 0.07), loc=(0, 0, 0.215), material=ahsap, bevel=0.012)
box('kasa_pervaz', size=(0.70, 0.48, 0.02), loc=(0, 0.0, 0.26), material=ahsap, bevel=0.006)

# ---- Oturak minderi: ön kenarı bullnose (büyük yuvarlatma)
mind = box('minder', size=(0.60, 0.40, 0.24), loc=(0, 0.05, 0.40), material=kadife, bevel=0.085)
mind.modifiers['bevel'].segments = 4

# ---- Kolçaklar: yan panel (gömük) + çerçeve çıtaları, kollukluk
for sx in (-1, 1):
    x = sx * 0.33
    box('yan_panel', size=(0.06, 0.5, 0.44), loc=(x, 0, 0.48), material=ahsap, bevel=0.008)
    for side in (-1, 1):
        xf = x + side * 0.03 + side * 0.004   # panelin dış/iç yüzünde 8 mm çıkıntı
        for zc, hh in ((0.673, 0.04), (0.297, 0.04)):  # üst/alt çıta
            box('cita', size=(0.008, 0.48, hh), loc=(xf, 0, zc), material=ahsap, smooth=False)
        for yc in (-0.22, 0.22):                        # dikey çıtalar
            box('cita', size=(0.008, 0.04, 0.37), loc=(xf, yc, 0.485), material=ahsap, smooth=False)
    box('kolluk', size=(0.075, 0.46, 0.035), loc=(x, 0.01, 0.72), material=ahsap, bevel=0.015)
    cyl('kolluk_on', r=0.0375, h=0.075, loc=(x, 0.24, 0.72), rot=(0, 90, 0), sides=14, material=ahsap)
    box('ust_pirinc', size=(0.07, 0.03, 0.008), loc=(x, 0.0, 0.742), material=pirinc, smooth=False)

# ---- Arkalık: yan dikmeler, alt arka panel, kadife gövde
box('arka_panel', size=(0.6, 0.04, 0.26), loc=(0, -0.23, 0.39), material=ahsap, bevel=0.008)
for sx in (-1, 1):
    box('dikme', size=(0.055, 0.1, 0.72), loc=(sx * 0.33, -0.2, 0.84), material=ahsap, bevel=0.012)
box('arka_govde', size=(0.60, 0.1, 0.64), loc=(0, -0.2, 0.84), material=kadife, bevel=0.04)

# ---- Kemerli ahşap taç + iki uçta pirinç topuz
arch_tube('tac', 0.37, -0.2, 1.19, 0.045, 0.04, 10, ahsap)
for sx in (-1, 1):
    sphere('topuz', r=0.03, loc=(sx * 0.385, -0.2, 1.19), material=pirinc, segs=10, rings=6)

# ---- Chesterfield kapitone: 5 sıra, sıra başına 4 / 3 düğme
YF = -0.15
rows = [0.60 + 0.09 * k for k in range(5)]
btn = {}
for k, z in enumerate(rows):
    btn[k] = (-0.225, -0.075, 0.075, 0.225) if k % 2 == 0 else (-0.15, 0.0, 0.15)
for k, z in enumerate(rows):
    for x in btn[k]:
        cyl('dugme_halka', r=0.02, h=0.006, loc=(x, YF - 0.001, z), rot=(90, 0, 0), sides=8, material=koyu, smooth=False)
        sphere('dugme', r=0.0125, loc=(x, YF - 0.005, z), material=pirinc, segs=6, rings=4)
    # hücre yastıkçıkları: sıra yüksekliğinde, düğmeler arasında
    xs = sorted(btn[k])
    mids = [(xs[i] + xs[i + 1]) / 2 for i in range(len(xs) - 1)]
    if k % 2 == 1:
        mids = [-0.225] + mids + [0.225]
    for mx in mids:
        sphere('yastik', r=0.045, loc=(mx, YF, z), material=kadife, segs=8, rings=3, scale=(1.0, 0.3, 0.95))

# ---- Dantelli krem baş örtüsü: arkalığın üstünden öne sarkan, kıvrık, fistolu
path = [(-0.238, 1.235), (-0.228, 1.274), (-0.19, 1.294), (-0.155, 1.274), (-0.134, 1.225),
        (-0.130, 1.16), (-0.131, 1.10), (-0.126, 1.05)]
t = 0.007
outer, inner = [], []
for i, (py, pz) in enumerate(path):
    a = path[max(i - 1, 0)]
    b = path[min(i + 1, len(path) - 1)]
    dy, dz = b[0] - a[0], b[1] - a[1]
    l = math.hypot(dy, dz)
    ny, nz = -dz / l, dy / l
    outer.append((py + ny * t / 2, pz + nz * t / 2))
    inner.append((py - ny * t / 2, pz - nz * t / 2))
poly_extrude('basortu', outer + list(reversed(inner)), -0.17, 0.17, krem)
ey, ez = path[-1]
N = 7
r_teeth = 0.34 / N / 2
for i in range(N):
    x = -0.17 + r_teeth + i * 2 * r_teeth
    cyl('fisto', r=r_teeth, h=0.007, loc=(x, ey, ez), rot=(90, 0, 0), sides=10, material=krem, smooth=False)

for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type == 'BEVEL' and m.width < 0.03:
            m.segments = 2

finish(budget=5000)

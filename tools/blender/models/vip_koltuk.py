# VIP vagonu kanatlı bordo kadife berjer: maun kasa, yuvarlak kollar, kapitone arkalık, altın düğme ve şerit. Ön yüz +Y, arkalık -Y.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (1.0, 1.25, 0.8)

reset()
maun = mat('maun', '#7a3f22', rough=0.45)
kadife = mat('kadife_bordo', '#5a1020', rough=0.8)
koyu = mat('kadife_koyu', '#3a0b16', rough=0.9)
altin = mat('altin', '#e8c060', metal=0.9, rough=0.3)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)


def B(name, size, loc, m, bevel=0.01, seg=2, rot=(0, 0, 0), smooth=True):
    o = box(name, size=size, loc=loc, rot=rot, material=m, bevel=bevel, smooth=smooth)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


def arch_tube(name, x_half, y, z_base, rise, r, sides, material, n=13):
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
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, True)


# ---- Ayaklar (burgulu konik) + pirinç pabuç
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * 0.325, sy * 0.255
        cyl('ayak', r=0.034, r2=0.022, h=0.13, loc=(x, y, 0.065), sides=10, material=maun)
        cyl('pabuc', r=0.026, h=0.014, loc=(x, y, 0.007), sides=10, material=pirinc, smooth=False)

# ---- Alt kasa + altın şeritler
B('kasa', (0.74, 0.60, 0.14), (0, 0, 0.20), maun, bevel=0.015)
B('kasa_pervaz', (0.76, 0.62, 0.02), (0, 0, 0.275), maun, bevel=0.008)
B('altin_serit_on', (0.70, 0.008, 0.018), (0, 0.303, 0.20), altin, bevel=0, smooth=False)
B('altin_serit_alt', (0.70, 0.008, 0.012), (0, 0.303, 0.145), altin, bevel=0, smooth=False)
for sx in (-1, 1):
    B('altin_serit_yan', (0.008, 0.56, 0.018), (sx * 0.372, 0, 0.20), altin, bevel=0, smooth=False)
# püskül: ön eteğin altında altın saçak
for i in range(11):
    cyl('saçak', r=0.009, h=0.05, loc=(-0.322 + i * 0.0644, 0.306, 0.108), sides=6, material=altin, smooth=False)

# ---- Oturak: bullnose kadife minder
mind = B('minder', (0.50, 0.46, 0.20), (0, 0.07, 0.395), kadife, bevel=0.075, seg=3)
B('minder_ip', (0.505, 0.012, 0.012), (0, 0.30, 0.43), altin, bevel=0, smooth=False)

# ---- Yuvarlak kollar: gövde + yuvarlak ruloluk + ön kıvrım topuzu + altın şerit
for sx in (-1, 1):
    x = sx * 0.315
    B('kol', (0.11, 0.54, 0.30), (x, 0.0, 0.42), kadife, bevel=0.03)
    cyl('kol_rulo', r=0.07, h=0.56, loc=(x, 0.0, 0.595), rot=(90, 0, 0), sides=12, material=kadife)
    sphere('kol_on', r=0.07, loc=(x, 0.28, 0.595), material=kadife, segs=12, rings=6)
    B('kol_serit', (0.012, 0.50, 0.012), (sx * 0.372, 0.0, 0.50), altin, bevel=0, smooth=False)

# ---- Arkalık: gövde + öne dönük kanatlar
B('arka', (0.54, 0.16, 0.95), (0, -0.23, 0.745), kadife, bevel=0.05, seg=3)
for sx in (-1, 1):
    B('kanat', (0.10, 0.36, 0.72), (sx * 0.325, -0.11, 0.86), kadife, bevel=0.04, seg=3, rot=(0, 0, sx * -9))
    sphere('kanat_topuz', r=0.028, loc=(sx * 0.34, -0.24, 1.26), material=altin, segs=8, rings=5)
    B('kanat_serit', (0.012, 0.30, 0.012), (sx * 0.378, -0.1, 0.62), altin, bevel=0, smooth=False)

# ---- Kemerli altın taç ve orta rozet
arch_tube('tac', 0.26, -0.23, 1.2, 0.05, 0.016, 8, altin)
sphere('tac_rozet', r=0.04, loc=(0, -0.23, 1.265), material=altin, segs=10, rings=6, scale=(1.2, 0.6, 0.9))
for sx in (-1, 1):
    sphere('tac_yan', r=0.022, loc=(sx * 0.13, -0.23, 1.26), material=altin, segs=6, rings=4)

# ---- Kapitone: 5 sıra, sıra başına 3 / 2 altın düğme, hücre yastıkları
YF = -0.15
rows = [0.52 + 0.14 * k for k in range(5)]
for k, z in enumerate(rows):
    xs = (-0.16, 0.0, 0.16) if k % 2 == 0 else (-0.08, 0.08)
    for x in xs:
        sphere('dugme', r=0.014, loc=(x, YF - 0.004, z), material=altin, segs=6, rings=4)
    cells = [-0.22] + [(xs[i] + xs[i + 1]) / 2 for i in range(len(xs) - 1)] + [0.22] if k % 2 == 1 else \
        [(xs[i] + xs[i + 1]) / 2 for i in range(len(xs) - 1)] + [-0.235, 0.235]
    for cx in cells:
        sphere('yastik', r=0.07, loc=(cx, YF, z), material=koyu if k % 2 else kadife, segs=8, rings=3, scale=(1.0, 0.32, 0.95))

for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type == 'BEVEL' and m.width < 0.03:
            m.segments = 1

finish(budget=3500)

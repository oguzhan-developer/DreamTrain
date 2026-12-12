# Durak şalteri sabit gövdesi: koyu demir kutu, uyarı şeritleri, pirinç çerçeveli turkuaz pano, yarıklı pirinç kapak.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh

reset()
demir = mat('demir', '#2a2630', metal=0.6, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
turkuaz = mat('pano', '#0e4a58', rough=0.5)
sari = mat('uyari_sari', '#f2c94c', rough=0.6)
siyah = mat('uyari_siyah', '#1a1a1e', rough=0.7)


def xz_extrude(name, poly, y0, y1, material):
    """XZ düzlemindeki çokgeni Y boyunca (y0..y1) uzatır."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for (x, z) in poly]
    b = [bm.verts.new((x, y1, z)) for (x, z) in poly]
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, False)


def clip(poly, nx, nz, d):
    """Sutherland-Hodgman: nx*x + nz*z <= d yarı düzlemi."""
    out = []
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        fp, fq = nx * p[0] + nz * p[1] - d, nx * q[0] + nz * q[1] - d
        if fp <= 0:
            out.append(p)
        if (fp < 0 < fq) or (fq < 0 < fp):
            t = fp / (fp - fq)
            out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
    return out


# ---- Gövde + flanş
box('govde', size=(0.30, 0.30, 0.88), loc=(0, 0, 0.46), material=demir, bevel=0.012)
box('flans', size=(0.36, 0.36, 0.02), loc=(0, 0, 0.01), material=demir, bevel=0.005)
for sx in (-1, 1):
    for sy in (-1, 1):
        cyl('flans_vida', r=0.011, h=0.008, loc=(sx * 0.166, sy * 0.166, 0.024), sides=6, material=pirinc, smooth=False)

# ---- Alt kısım uyarı şeritleri (ön yüz y=-0.15)
XW, ZA, ZB = 0.13, 0.05, 0.40
box('serit_zemin', size=(2 * XW, 0.004, ZB - ZA), loc=(0, -0.152, (ZA + ZB) / 2), material=siyah, smooth=False)
rect = [(-XW, ZA), (XW, ZA), (XW, ZB), (-XW, ZB)]
step = 0.07
c = -XW + ZA
while c < XW + ZB:
    poly = rect
    poly = clip(poly, 1, 1, c + step / 2)      # x+z <= c+step/2
    poly = clip(poly, -1, -1, -c)               # x+z >= c
    if len(poly) >= 3:
        xz_extrude('serit', poly, -0.154, -0.157, sari)
    c += step

# ---- Ön pano: pirinç çerçeve + turkuaz yüzey
PZ0, PZ1, PW, B = 0.43, 0.77, 0.27, 0.02
pc = (PZ0 + PZ1) / 2
box('pano', size=(PW - 2 * B + 0.004, 0.008, PZ1 - PZ0 - 2 * B + 0.004), loc=(0, -0.154, pc), material=turkuaz, smooth=False)
fy, ft = -0.158, 0.016
box('cerceve_ust', size=(PW, ft, B), loc=(0, fy, PZ1 - B / 2), material=pirinc, bevel=0.003)
box('cerceve_alt', size=(PW, ft, B), loc=(0, fy, PZ0 + B / 2), material=pirinc, bevel=0.003)
for sx in (-1, 1):
    box('cerceve_yan', size=(B, ft, PZ1 - PZ0 - 2 * B), loc=(sx * (PW / 2 - B / 2), fy, pc), material=pirinc, bevel=0.003)
    for z in (PZ0 + B / 2, PZ1 - B / 2):
        sphere('cerceve_percin', r=0.0065, loc=(sx * (PW / 2 - B / 2), fy - ft / 2, z), material=pirinc, segs=8, rings=4)
for z in (0.41, 0.80):
    box('bant', size=(0.312, 0.312, 0.012), loc=(0, 0, z), material=pirinc, bevel=0.003)

# ---- Üst kapak plakası (yarıklı) z 0.90..0.94
ZC, TH = 0.92, 0.04
HX, HY, SW, SL = 0.17, 0.17, 0.025, 0.13
for sx in (-1, 1):
    box('kapak_yan', size=(HX - SW, 2 * HY, TH), loc=(sx * (SW + (HX - SW) / 2), 0, ZC), material=pirinc, bevel=0.004)
    box('kapak_uc', size=(2 * SW, HY - SL, TH), loc=(0, sx * (SL + (HY - SL) / 2), ZC), material=pirinc, bevel=0.004)
for sx in (-1, 1):
    for sy in (-1, 1):
        sphere('kapak_vida', r=0.008, loc=(sx * 0.15, sy * 0.15, 0.94), material=pirinc, segs=8, rings=4, scale=(1, 1, 0.5))
# çentik blokları
for sy in (-1, 1):
    box('centik', size=(0.09, 0.022, 0.022), loc=(0, sy * 0.12, 0.951), material=pirinc, bevel=0.004)
    box('centik_oluk', size=(0.03, 0.026, 0.006), loc=(0, sy * 0.12, 0.964), material=demir, smooth=False)

for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type == 'BEVEL' and m.width < 0.03:
            m.segments = 2

finish(budget=3000)

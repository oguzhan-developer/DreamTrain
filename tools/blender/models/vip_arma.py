# VIP vagonu taç arması duvar panosu: maun levha, altın çerçeve, bordo kadife iç, altın taç (mücevherli), defne dalları. Duvar y=0, panonun yüzü -Y.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh

dtmodel.PREVIEW_DIR_VEC = (0.5, -1.4, 0.4)
reset()
maun = mat('maun', '#7a3f22', rough=0.45)
kadife = mat('kadife_bordo', '#5a1020', rough=0.8)
altin = mat('altin', '#e8c060', metal=0.9, rough=0.3)
yesil = mat('defne', '#3f6b3a', rough=0.6)
rubin = mat('rubin', '#d82a4a', metal=0.2, rough=0.2)
inci = mat('inci', '#f4e6c4', rough=0.3)


def B(name, size, loc, m, bevel=0.01, seg=2):
    o = box(name, size=size, loc=loc, material=m, bevel=bevel)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


def xz_extrude(name, poly, y0, y1, material, bevel=0.0):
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
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, bevel, False)


BW, BH = 1.2, 0.62
# levha + iç kadife
B('levha', (BW, 0.04, BH), (0, -0.02, 0), maun, bevel=0.012)
B('ic_kadife', (BW - 0.1, 0.012, BH - 0.1), (0, -0.046, 0), kadife, bevel=0.01)
# altın çerçeve (4 çıta) + köşe rozetleri
fb = 0.045
B('cerceve_ust', (BW, 0.03, fb), (0, -0.055, BH / 2 - fb / 2), altin, bevel=0.008)
B('cerceve_alt', (BW, 0.03, fb), (0, -0.055, -BH / 2 + fb / 2), altin, bevel=0.008)
for sx in (-1, 1):
    B('cerceve_yan', (fb, 0.03, BH - 2 * fb), (sx * (BW / 2 - fb / 2), -0.055, 0), altin, bevel=0.008)
    for sz in (-1, 1):
        sphere('rozet', r=0.032, loc=(sx * (BW / 2 - fb / 2), -0.075, sz * (BH / 2 - fb / 2)), material=altin, segs=8, rings=5, scale=(1, 0.5, 1))
# iç ince altın kenar
B('ic_ust', (BW - 0.1, 0.008, 0.01), (0, -0.056, BH / 2 - 0.058), altin, bevel=0)
B('ic_alt', (BW - 0.1, 0.008, 0.01), (0, -0.056, -BH / 2 + 0.058), altin, bevel=0)

# taç silueti (x, z): 5 uç
S, OZ = 0.8, 0.075
base = [(-0.28, -0.12), (0.28, -0.12), (0.28, -0.02), (0.3, 0.16), (0.2, 0.04), (0.15, 0.2), (0.075, 0.05),
        (0.0, 0.27), (-0.075, 0.05), (-0.15, 0.2), (-0.2, 0.04), (-0.3, 0.16), (-0.28, -0.02)]
crown = [(x * S, z * S + OZ) for x, z in base]
xz_extrude('tac', crown, -0.052, -0.088, altin, bevel=0.006)
# taç tabanı bandı ve mücevherler
B('tac_bant', (0.58 * S + 0.01, 0.04, 0.05), (0, -0.088, -0.095 * S + OZ + 0.0), altin, bevel=0.01)
for x, z in ((-0.3, 0.16), (-0.15, 0.2), (0.0, 0.27), (0.15, 0.2), (0.3, 0.16)):
    sphere('inci', r=0.02, loc=(x * S, -0.098, z * S + OZ + 0.022), material=inci, segs=10, rings=6)
for x in (-0.19, 0.0, 0.19):
    sphere('rubin', r=0.026, loc=(x * S * 1.3, -0.114, -0.095 * S + OZ), material=rubin, segs=10, rings=6, scale=(1, 0.55, 1))
for x in (-0.095, 0.095):
    sphere('inci_bant', r=0.015, loc=(x * S * 1.3, -0.112, -0.095 * S + OZ), material=inci, segs=8, rings=5, scale=(1, 0.55, 1))

# taç altı madalyonu
ROZ = -0.155
cyl('madalyon_dis', r=0.115, h=0.02, loc=(0, -0.056, ROZ), rot=(90, 0, 0), sides=24, material=altin, bevel=0.003)
cyl('madalyon_ic', r=0.095, h=0.02, loc=(0, -0.062, ROZ), rot=(90, 0, 0), sides=24, material=kadife)
torus('madalyon_halka', R=0.082, r=0.007, loc=(0, -0.073, ROZ), rot=(90, 0, 0), material=altin, major=24, minor=8)
sphere('madalyon_ic_top', r=0.035, loc=(0, -0.075, ROZ), material=altin, segs=12, rings=7, scale=(1, 0.5, 1))

# defne dalları: taç yanından madalyonun altına inen iki yay
cx, cz, rx, rz = 0.0, -0.02, 0.40, 0.22
for side in (-1, 1):
    for i in range(9):
        a = math.radians(5 + 70 * i / 8)
        px, pz = side * rx * math.cos(a), cz - rz * math.sin(a)
        phi = math.atan2(-rz * math.cos(a), -side * rx * math.sin(a))
        for off in (-1, 1):
            leaf = sphere('yaprak', r=0.04, loc=(0, 0, 0), material=yesil, segs=6, rings=3,
                          scale=(1.0, 0.18, 0.42))
            leaf.rotation_euler = (0, -(phi + off * math.radians(28)), 0)
            leaf.location = (px, -0.07 - 0.004 * off, pz + off * 0.016)
        if i % 3 == 1:
            sphere('meyve', r=0.012, loc=(px, -0.082, pz), material=rubin, segs=6, rings=4)

finish(budget=5000)

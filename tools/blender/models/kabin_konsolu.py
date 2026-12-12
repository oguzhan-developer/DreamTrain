# 1920'ler buharlı lokomotif makinist kontrol masası. Orijin: ön duvarın zemindeki ortası, sürücü tarafı Blender -Y.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (0.55, -1.2, 0.8)  # sürücü tarafından bak

reset()
govde_m = mat('ahsap_koyu', '#4a2e1a', rough=0.55)
maun = mat('maun', '#7a3f22', rough=0.5)
acik = mat('ahsap_acik', '#6a4428', rough=0.6)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
isik_m = mat('isik', '#ffb347', rough=0.3, emit='#ffb347', emit_strength=3)
deri = mat('deri', '#2f4a3a', metal=0.0, rough=0.75)

XH = 1.3
SLOPE = 0.182
FY = -1.0


def zt(y):
    """Üst panelin üst yüzey düzlemi."""
    return 1.05 + SLOPE * (-y - 0.6)


def _obj_from_bm(name, bm, material, smooth):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, smooth)


def yz_extrude(name, poly, x0, x1, material, smooth=False):
    """YZ çokgenini X boyunca uzatır."""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for (y, z) in poly]
    b = [bm.verts.new((x1, y, z)) for (y, z) in poly]
    n = len(poly)
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return _obj_from_bm(name, bm, material, smooth)


def xz_extrude(name, poly, y0, y1, material, smooth=False):
    """XZ çokgenini Y boyunca uzatır."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for (x, z) in poly]
    b = [bm.verts.new((x, y1, z)) for (x, z) in poly]
    n = len(poly)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return _obj_from_bm(name, bm, material, smooth)


def sweep(name, rings, closed_path, material, smooth=True):
    """rings[k][s]: kapalı profilin k. noktasının yol üzerindeki s. konumu (3B). Profil kapalı çokgendir."""
    bm = bmesh.new()
    V = [[bm.verts.new(p) for p in ring] for ring in rings]
    K, S = len(V), len(V[0])
    segs = S if closed_path else S - 1
    for k in range(K):
        k2 = (k + 1) % K
        for s in range(segs):
            s2 = (s + 1) % S
            bm.faces.new((V[k][s], V[k][s2], V[k2][s2], V[k2][s]))
    if not closed_path:
        bm.faces.new([V[k][0] for k in range(K)])
        bm.faces.new([V[k][-1] for k in reversed(range(K))])
    return _obj_from_bm(name, bm, material, smooth)


def wrap_sweep(name, prof, material, smooth=True, yb=-0.1):
    """Profil (d dışa kayma, z) gövdenin ön + iki yan yüzünü sarar (köşeler gönyeli)."""
    rings = [[(-XH - d, yb, z), (-XH - d, FY - d, z), (XH + d, FY - d, z), (XH + d, yb, z)] for d, z in prof]
    return sweep(name, rings, False, material, smooth)


def bx(*a, seg=1, **k):
    o = box(*a, **k)
    for m_ in o.modifiers:
        m_.segments = seg
    return o


wood, mah, lit, brass, glow, skin = [], [], [], [], [], []

# --- Gövde (altta 7 cm içe çekik koyu tekme boşluğu) ---
wood.append(bx('govde', size=(2 * XH, 0.9, 0.87), loc=(0, -0.55, 0.09 + 0.435), material=govde_m, bevel=0.008))
wood.append(bx('tekme', size=(2 * XH - 0.14, 0.83, 0.09), loc=(0, -0.1 - 0.415, 0.045), material=govde_m))

# --- Üst eğik panel: ahşap gövde düzlemin 4 mm altında, deri kaplamanın üstü tam düzlem ---
y0, y1 = -1.0, -0.2
DZ = 0.004
panel = yz_extrude('ust_panel', [(y0, 0.9), (y0, zt(y0) - DZ), (y1, zt(y1) - DZ), (y1, 0.9)], -XH, XH, govde_m)
wood.append(panel)

# Deri kaplama (kenardan ~4 cm içeride), üst yüzeyi tam düzlem
LA, LB = -0.955, -0.245
LX = XH - 0.045
leather = yz_extrude('deri_kaplama', [(LA, zt(LA) - 0.008), (LB, zt(LB) - 0.008), (LB, zt(LB)), (LA, zt(LA))], -LX, LX, deri)
skin.append(leather)

# Pirinç pervaz çerçevesi: kenardan 4 cm içeride, düzlemin en fazla +0.008 üstünde
H = 0.008
def top_strip(ya, yb, xa, xb):
    w = (yb - ya)
    c = 0.003
    poly = [(ya, zt(ya) - DZ), (yb, zt(yb) - DZ), (yb, zt(yb) + H - c), (yb - c, zt(yb - c) + H),
            (ya + c, zt(ya + c) + H), (ya, zt(ya) + H - c)]
    brass.append(yz_extrude('pervaz', poly, xa, xb, pirinc))
FO, FI = XH - 0.04, XH - 0.056
top_strip(-0.96, -0.944, -FO, FO)
top_strip(-0.256, -0.24, -FO, FO)
top_strip(-0.96, -0.24, -FO, -FI)
top_strip(-0.96, -0.24, FI, FO)

# --- Profilli korniş (gövde ile üst panel arasında, ön + yanlar) ---
cornice = [(0, 0.96), (0.03, 0.96), (0.034, 0.964), (0.034, 0.972), (0.026, 0.978), (0.018, 0.982), (0.016, 0.99),
           (0.022, 0.996), (0.03, 1.002), (0.03, 1.010), (0.022, 1.016), (0.008, 1.02), (0, 1.02)]
mah.append(wrap_sweep('kornis', cornice, maun, yb=-0.32))

# --- Pirinç bant (korniş altı) ve profilli süpürgelik ---
band = [(0, 0.9), (0.012, 0.9), (0.016, 0.904), (0.016, 0.956), (0.012, 0.96), (0, 0.96)]
brass.append(wrap_sweep('ust_bant', band, pirinc))
plinth = [(0, 0.09), (0.03, 0.09), (0.034, 0.1), (0.034, 0.11), (0.022, 0.118), (0.022, 0.135), (0.03, 0.142),
          (0.03, 0.16), (0.012, 0.175), (0, 0.18)]
brass.append(wrap_sweep('supurgelik', plinth, pirinc))

# --- Çerçeveli dolgu paneli (ön ve yan yüzler) ---
PZ0, PZ1 = 0.24, 0.86
FRAME = [(0, 0), (0, 0.010), (-0.004, 0.014), (-0.012, 0.014), (-0.016, 0.010), (-0.026, 0.007), (-0.03, 0.002), (-0.03, 0)]


def make_panel(axis, sg, cu, w, h=PZ1 - PZ0, zc=(PZ0 + PZ1) / 2):
    if axis == 'y':
        P = lambda u, v, b: (cu + u, FY - b, v)
    else:
        P = lambda u, v, b: (sg * (XH + b), cu + u, v)

    def pbox(nm, ww, hh, b0, b1, mat_, bevel, lst):
        t = b1 - b0
        loc = P(0, zc, (b0 + b1) / 2)
        size = (ww, t, hh) if axis == 'y' else (t, ww, hh)
        lst.append(bx(nm, size=size, loc=loc, material=mat_, bevel=bevel, seg=2 if bevel >= 0.004 else 1))

    pbox('maun_dolgu', w, h, 0, 0.008, maun, 0.002, mah)
    # profilli pirinç çerçeve
    fw, fh = w - 0.04, h - 0.04
    rings = []
    for a, b in FRAME:
        bb = 0.008 + b
        rings.append([P(sx * (fw / 2 + a), zc + sz * (fh / 2 + a), bb) for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
    brass.append(sweep('cerceve', rings, True, pirinc, smooth=False))
    # yükseltilmiş pahlı iç dolgu + onun üstünde ikinci kademe
    pbox('ic_dolgu', w - 0.09, h - 0.09, 0, 0.016, acik, 0.006, lit)
    pbox('ic_kademe', w - 0.22, h - 0.22, 0, 0.021, maun, 0.006, mah)
    # köşe perçinleri
    for sx in (-1, 1):
        for sz in (-1, 1):
            p = P(sx * (w / 2 - 0.03), zc + sz * (h / 2 - 0.03), 0.0245)
            rot = (90, 0, 0) if axis == 'y' else (0, 90, 0)
            brass.append(cyl('percin', r=0.006, h=0.005, loc=p, rot=rot, sides=8, material=pirinc))
    # iç dolgu köşelerinde pirinç kıvrımlar
    for sx in (-1, 1):
        for sz in (-1, 1):
            cx_, cz_ = sx * (w / 2 - 0.078), zc + sz * (h / 2 - 0.078)
            a0 = math.atan2(sz, sx)
            pts = []
            for i in range(8):
                t = i / 7
                ang = a0 + t * 1.4 * 2 * math.pi * sx * sz
                r_ = 0.025 + (0.005 - 0.025) * t
                pts.append(P(cx_ + r_ * math.cos(ang), cz_ + r_ * math.sin(ang), 0.0175))
            brass.append(tube_path('kivrim', pts, r=0.0028, sides=4, material=pirinc))


# Ön yüz: 5 panel
PW = 0.44
for i in range(5):
    make_panel('y', 1, (i - 2) * 0.5, PW)
# Paneller arası oyma dikey pilastırlar
for px in (-0.75, -0.25, 0.25, 0.75):
    lit.append(bx('pilastir', size=(0.04, 0.014, 0.72), loc=(px, FY - 0.007, 0.54), material=acik, bevel=0.004))
    for dx in (-0.011, 0.011):
        brass.append(bx('oyma_cizgi', size=(0.004, 0.003, 0.66), loc=(px + dx, FY - 0.0155, 0.54), material=pirinc))
    for z in (0.195, 0.885):
        brass.append(bx('pilastir_basi', size=(0.052, 0.018, 0.02), loc=(px, FY - 0.009, z), material=pirinc, bevel=0.003))

# Yan yüzler (X=±1.3): birer geniş çerçeveli panel
for sg in (-1, 1):
    make_panel('x', sg, -0.55, 0.72)

# İki dış köşede dikey pirinç şerit
for sx in (-1, 1):
    brass.append(bx('kose_seridi', size=(0.07, 0.022, 0.72), loc=(sx * (XH - 0.025), FY - 0.011, 0.54), material=pirinc, bevel=0.004))

# --- Orta panel üstünde oval pirinç plaka (bant üzerinde) ---
import math as _m
def ellipse(rx, rz, n=40, cx=0.0, cz=0.93):
    return [(cx + rx * _m.cos(2 * _m.pi * i / n), cz + rz * _m.sin(2 * _m.pi * i / n)) for i in range(n)]
PY = FY - 0.016
brass.append(xz_extrude('plaka', ellipse(0.16, 0.036), PY, PY - 0.006, pirinc, smooth=True))
rim = [(0, 0), (0, 0.006), (-0.003, 0.009), (-0.008, 0.009), (-0.010, 0.005), (-0.010, 0)]
rings = []
for a, b in rim:
    rings.append([(x, PY - 0.006 - b, z) for x, z in ellipse(0.16 + a, 0.036 + a)])
brass.append(sweep('plaka_kenar', rings, True, pirinc))
mah.append(xz_extrude('plaka_ic', ellipse(0.145, 0.026), PY - 0.005, PY - 0.0075, maun, smooth=True))
for dx in (-0.06, 0.0, 0.06):
    brass.append(bx('plaka_yazi', size=(0.035, 0.002, 0.006), loc=(dx, PY - 0.0085, 0.93), material=pirinc))

# --- Sürücü tarafı tutamak çubuğu ---
RY, RZ = -1.065, 1.08
brass.append(tube_path('tutamak', [(-1.1, RY, RZ), (1.1, RY, RZ)], r=0.014, material=pirinc, sides=16))
for sx in (-1, 1):
    bxx = sx * 1.1
    brass.append(tube_path('tutamak_kol', [(bxx, -0.99, RZ), (bxx, RY, RZ)], r=0.01, material=pirinc, sides=10))
    brass.append(sphere('dirsek', r=0.02, loc=(bxx, RY, RZ), segs=16, rings=8, material=pirinc))
    brass.append(cyl('tutamak_taban', r=0.022, h=0.01, loc=(bxx, -1.0 - 0.003, RZ), rot=(90, 0, 0), sides=16, material=pirinc))

# --- Amber ışık mücevherleri ---
for sx in (-1, 1):
    lx = sx * 1.18
    brass.append(cyl('isik_yuva', r=0.03, r2=0.024, h=0.035, loc=(lx, -0.99, 1.1235), sides=20, material=pirinc))
    glow.append(sphere('isik_kure', r=0.026, loc=(lx, -0.99, 1.143), segs=20, rings=10, material=isik_m))

# --- Doğrulama: çerçeve içindeki alanda hiçbir köşe düzlemin üstüne çıkmamalı ---
mx_dev, n = -1e9, 0
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    for v in o.data.vertices:
        co = o.matrix_world @ v.co
        if abs(co.x) < FI - 0.001 and -0.943 < co.y < -0.257 and co.z > 0.9:
            mx_dev = max(mx_dev, co.z - zt(co.y)); n += 1
print(f'[model] kontrol: cerceve ici {n} kose, duzlemin ustune maks cikinti={mx_dev:.2e} m')
lv = [v.co.z - zt(v.co.y) for v in leather.data.vertices]
print(f'[model] kontrol: deri kosegi dz: maks={max(lv):.2e} (ust yuz 4 kose=0), min={min(lv):.3f}')
for yy in (-1.0, -0.6, -0.2):
    print(f'[model] kontrol: y={yy}: z={zt(yy):.4f}')

join('govde_ahsap', wood)
join('maun', mah)
join('ahsap_acik', lit)
join('pirinc', brass)
join('isik', glow)
join('deri', skin)
finish(budget=9000)

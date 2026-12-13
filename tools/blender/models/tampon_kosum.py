# Vagon ucu: yaylı tamponlar, kanca + zincir koşum, hava/buhar hortumları, yan basamaklar ve korkuluk.
# Orijin: vagon uç yüzünün ortası, ray üstü. Dışarı yön Blender -Y (oyunda +z); öbür uç için Y ekseni etrafında 180° çevrilir.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
celik = mat('celik', '#3a3a44', metal=0.6, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
kaucuk = mat('kaucuk', '#1e1a1c', rough=0.9)
G = {demir: [], celik: [], pirinc: [], kaucuk: []}


def add(m, o):
    G[m].append(o)
    return o


BZ = 0.73   # tampon / kanca yüksekliği
BX = 0.9    # tampon x konumu

# ---------------------------------------------------------------- Tampon kirişi (U profil) + köşe takviyeleri
chan = [(0.03, 0.60), (-0.13, 0.60), (-0.13, 0.86), (0.03, 0.86), (0.03, 0.835), (-0.105, 0.835), (-0.105, 0.625), (0.03, 0.625)]
add(demir, yz_extrude('tampon_kirisi', chan, -1.25, 1.25, demir))
for sx in (-1, 1):
    # tampon bağlantı plakası + perçinler
    add(demir, box('tampon_plaka', size=(0.3, 0.03, 0.3), loc=(sx * BX, -0.145, BZ), material=demir, bevel=0.01))
    riv = [((sx * BX + dx, -0.162, BZ + dz), (0, -1, 0)) for dx in (-0.1, 0.1) for dz in (-0.1, 0.1)]
    add(pirinc, rivets('tampon_percin', riv, pirinc, r=0.014, h=0.01, n=5))
    # silindirik gövde (yay muhafazası), bilezik, piston, kafa (dışbükey disk)
    add(demir, cyl('tampon_govde', r=0.095, h=0.2, loc=(sx * BX, -0.26, BZ), rot=(90, 0, 0), sides=16, material=demir))
    add(pirinc, torus('tampon_bilezik', R=0.097, r=0.012, loc=(sx * BX, -0.345, BZ), rot=(90, 0, 0), material=pirinc, major=16, minor=4))
    add(celik, cyl('tampon_piston', r=0.055, h=0.13, loc=(sx * BX, -0.39, BZ), rot=(90, 0, 0), sides=14, material=celik))
    head = lathe('tampon_kafa', [(0.0, 0.0), (0.17, 0.0), (0.175, 0.012), (0.16, 0.028), (0.1, 0.045), (0.0, 0.05)],
                 sides=20, material=celik, cap=False)
    head.rotation_euler = (math.radians(90), 0, 0)   # +Z -> -Y: kafa dışa doğru dışbükey
    head.rotation_euler = (math.radians(90), 0, 0)
    head.location = (sx * BX, -0.435, BZ)
    add(celik, head)

# ---------------------------------------------------------------- Kanca + zincir koşum (merkez)
hook = [(-0.045, -0.13), (0.045, -0.13), (0.045, -0.50), (0.11, -0.54), (0.15, -0.60), (0.13, -0.665), (0.06, -0.68),
        (0.07, -0.63), (0.09, -0.6), (0.05, -0.58), (-0.045, -0.55)]
add(demir, xy_extrude('kanca', hook, BZ - 0.045, BZ + 0.045, demir))
add(demir, box('kanca_yatagi', size=(0.2, 0.08, 0.14), loc=(0, -0.17, BZ), material=demir, bevel=0.008))
add(pirinc, cyl('kanca_pim', r=0.017, h=0.14, loc=(0.0, -0.17, BZ), sides=10, material=pirinc))
# vidalı bağlantı: iki civata, ortada gergi mili ve pirinç kolu
add(celik, cyl('gergi_mili', r=0.016, h=0.30, loc=(0, -0.30, BZ - 0.09), rot=(90, 0, 0), sides=10, material=celik))
add(celik, cyl('gergi_govde', r=0.034, h=0.13, loc=(0, -0.30, BZ - 0.09), rot=(90, 0, 0), sides=10, material=celik, bevel=0.004))
add(pirinc, tube_path('gergi_kol', [(-0.08, -0.30, BZ - 0.09), (0.08, -0.30, BZ - 0.09)], r=0.012, sides=6, material=pirinc))
# zincir: iç içe geçmiş halkalar tamponlar arasında sarkar
for i in range(6):
    t = i / 5
    xs = -0.30 + 0.60 * t
    zs = BZ - 0.2 - 0.12 * math.sin(math.pi * t)
    ring = torus('zincir', R=0.032, r=0.0075, loc=(xs, -0.19, zs), rot=(90 if i % 2 else 0, 0, 0), material=demir, major=8, minor=4)
    add(demir, ring)

# ---------------------------------------------------------------- Hortumlar (fren hortumu + buhar ısıtma)
for sx, mat_, rr in ((-1, kaucuk, 0.022), (1, kaucuk, 0.018)):
    x = sx * 0.34
    pts = [(x, -0.145, 0.78), (x, -0.20, 0.84)] + bez((x, -0.20, 0.84), (x + sx * 0.12, -0.3, 0.8), (x + sx * 0.06, -0.33, 0.56), 8)[1:]
    add(kaucuk, tube_path('hortum', pts, r=rr, sides=6, material=kaucuk))
    add(pirinc, cyl('hortum_basi', r=rr * 1.7, h=0.07, loc=(x + sx * 0.06, -0.33, 0.54), sides=8, material=pirinc))
    add(pirinc, cyl('hortum_vana', r=0.03, h=0.07, loc=(x, -0.18, 0.86), rot=(90, 0, 0), sides=10, material=pirinc))

# ---------------------------------------------------------------- Yan basamaklar + korkuluk (peron kapısının dışı)
for sx in (-1, 1):
    # alt basamak (z=0.36) ve üst basamak (z=0.71): baklava dilimli levha + ön kenar bandı
    for (z, x0, x1) in ((0.36, 0.64, 1.16), (0.71, 0.64, 1.06)):
        xa, xb = sorted((sx * x0, sx * x1))
        add(demir, box('basamak', size=(abs(xb - xa), 0.64, 0.035), loc=((xa + xb) / 2, -0.33, z), material=demir))
        # kaymaz çıtalar
        for k in (1, 3, 5):
            add(celik, box('basamak_cita', size=(abs(xb - xa) - 0.04, 0.018, 0.012), loc=((xa + xb) / 2, -0.04 - k * 0.1, z + 0.022), material=celik))
        add(pirinc, box('basamak_serit', size=(abs(xb - xa), 0.026, 0.014), loc=((xa + xb) / 2, -0.64, z + 0.02), material=pirinc))
    # köşebent destekler
    for (z, x1) in ((0.36, 1.16), (0.71, 1.06)):
        poly = [(sx * 0.62, z - 0.018), (sx * x1, z - 0.018), (sx * (x1 - 0.06), z - 0.2), (sx * 0.62, z - 0.34)]
        if sx > 0:
            poly = list(reversed(poly))
        add(demir, xz_extrude('destek', poly, -0.5, -0.46, demir))
        add(demir, xz_extrude('destek', poly, -0.05, -0.01, demir))
    # korkuluk: dikmeler, alt/üst yatay çubuk, uç duvara bağlantı
    xr = sx * 1.12
    add(pirinc, cyl('korkuluk_dikme', r=0.016, h=1.42, loc=(xr, -0.05, 1.07), sides=10, material=pirinc))
    add(pirinc, cyl('korkuluk_dikme', r=0.016, h=1.42, loc=(xr, -0.60, 1.07), sides=10, material=pirinc))
    add(pirinc, cyl('korkuluk_ust', r=0.016, h=0.57, loc=(xr, -0.325, 1.77), rot=(90, 0, 0), sides=10, material=pirinc))
    add(pirinc, cyl('korkuluk_orta', r=0.012, h=0.55, loc=(xr, -0.325, 1.32), rot=(90, 0, 0), sides=8, material=pirinc))
    for yy in (-0.05, -0.60):
        add(pirinc, sphere('korkuluk_top', r=0.026, loc=(xr, yy, 1.785), segs=8, rings=4, material=pirinc))
    # dikme ayakları
    add(demir, box('dikme_ayak', size=(0.06, 0.06, 0.04), loc=(xr, -0.05, 0.74), material=demir, bevel=0.005))
    # duvara tutamak (dikey)
    xh = sx * 0.72
    add(pirinc, cyl('tutamak', r=0.014, h=0.9, loc=(xh, -0.075, 1.55), sides=8, material=pirinc))
    for zz in (1.15, 1.95):
        add(pirinc, cyl('tutamak_ayak', r=0.011, h=0.05, loc=(xh, -0.045, zz), rot=(90, 0, 0), sides=8, material=pirinc))

# ---------------------------------------------------------------- Önizleme
side_render([('ust', (2.2, -2.4, 2.2), (0.0, -0.3, 0.8), 36),
             ('yan', (3.6, -0.9, 1.1), (0.4, -0.3, 0.9), 38)],
            [((2.5, -3.0, 3.5), (0.0, -0.3, 0.7), 1500, 3.0), ((-2.0, -1.5, 2.5), (0, 0, 0.7), 500, 3.0),
             ((3.0, 1.0, 1.0), (0.5, 0, 0.7), 350, 2.0)])
set_bevel_segments(1)
if os.environ.get('DBG'):
    import collections
    c = collections.Counter()
    dg = bpy.context.evaluated_depsgraph_get()
    for o_ in bpy.context.scene.objects:
        if o_.type == 'MESH':
            e = o_.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); c[o_.name.split('.')[0]] += len(e.loop_triangles)
    print('[model] dbg', c.most_common(30))
join_groups(G, 'tampon_')
finish(budget=3200)

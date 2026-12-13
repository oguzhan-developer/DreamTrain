# Cab-forward buharlı lokomotif burnu (kabin vagonunun dış ucu).
# Orijin: kabin ön duvarının dış yüzü, vagon zemin seviyesinde, yatayda ortada. Burun +Y'ye uzanır (oyunda -z, y=zemin).
# Ön camın görüşü için üst kenar zemin+1.0'ı geçmez (baca ince ve ortada, tepesi ~1.5).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel, bmesh
from dtmodel import *

dtmodel.PREVIEW_DIR_VEC = (1.0, 1.5, 0.45)

reset()
boya = mat('boya', '#1f2a24', metal=0.4, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
kirmizi = mat('kirmizi', '#b0302a', metal=0.3, rough=0.45)
isik = mat('isik', '#fff1c8', rough=0.2, emit='#fff1c8', emit_strength=4.0)

G = {boya: [], pirinc: [], demir: [], kirmizi: [], isik: []}


def add(m, o):
    G[m].append(o)
    return o


def rivets(name, items, material, r=0.009, h=0.007, n=4):
    bm = bmesh.new()
    for p, nrm in items:
        nv = Vector(nrm).normalized()
        q = Vector((0, 0, 1)).rotation_difference(nv)
        p = Vector(p)
        base, top = [], []
        for i in range(n):
            a = 2 * math.pi * i / n
            base.append(bm.verts.new(p + q @ Vector((r * math.cos(a), r * math.sin(a), 0))))
            top.append(bm.verts.new(p + q @ Vector((0.55 * r * math.cos(a), 0.55 * r * math.sin(a), h))))
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((base[i], base[j], top[j], top[i]))
        bm.faces.new(top)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, True)


def yl(name, profile, x, y, z, m, sides=40, cap=False):
    """Z-eksenli lathe'i +Y yönüne çevirir: profil z'si -> Y. loc = (x,y,z) dünya."""
    o = lathe(name, profile, loc=(x, y, z), sides=sides, material=m, cap=cap)
    o.rotation_euler = (math.radians(-90), 0, 0)
    return o


def ycyl(name, r, y0, y1, x, z, m, sides=24, bevel=0.0):
    return cyl(name, r=r, h=y1 - y0, loc=(x, (y0 + y1) / 2, z), rot=(90, 0, 0), sides=sides, material=m, bevel=bevel)


def B(m, name, x0, x1, y0, y1, z0, z1, bevel=0.0):
    return add(m, box(name, size=(x1 - x0, y1 - y0, z1 - z0), loc=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
                      material=m, bevel=bevel if bevel >= 0.006 else 0))


SZ = 0.36    # duman kutusu ekseni (zemine göre yükseklik)
SR = 0.62    # duman kutusu yarıçapı
Y0 = 3.0     # kabin ön duvarı dış yüzü
YF = 5.3     # duman kutusu ön yüzü (kapak ucu)

# ---------------------------------------------------------------- 1. Kabin duvarına oturan flanş / perde levhası
B(boya, 'flans_levha', -1.30, 1.30, Y0 - 0.02, Y0 + 0.12, -0.62, 0.98, bevel=0.02)
for sx in (-1, 1):
    B(pirinc, 'flans_serit', sx * 1.30 - 0.025 + (-0.0), sx * 1.30 + 0.025, Y0 + 0.11, Y0 + 0.145, -0.62, 0.98, bevel=0.0)
B(pirinc, 'flans_serit', -1.30, 1.30, Y0 + 0.11, Y0 + 0.145, 0.95, 0.98)
B(pirinc, 'flans_serit', -1.30, 1.30, Y0 + 0.11, Y0 + 0.145, -0.62, -0.59)
riv = []
for i in range(11):
    x = -1.2 + i * 0.24
    riv.append(((x, Y0 + 0.12, 0.91), (0, 1, 0)))
    riv.append(((x, Y0 + 0.12, -0.54), (0, 1, 0)))
for sx in (-1, 1):
    for z in (0.7, 0.45, -0.3, -0.5):
        riv.append(((sx * 1.2, Y0 + 0.12, z), (0, 1, 0)))
add(pirinc, rivets('flans_percin', riv, pirinc))

# ---------------------------------------------------------------- 2. Duman kutusu (perçinli, ön yüzde kapak)
PROF = [(SR, 0.0), (SR, 0.1), (SR + 0.035, 0.12), (SR + 0.035, 0.2), (SR, 0.22), (SR, 1.95), (SR + 0.04, 1.97),
        (SR + 0.04, 2.07), (SR, 2.09), (0.56, 2.1), (0.5, 2.13), (0.4, 2.19), (0.25, 2.24), (0.1, 2.27), (0.0, 2.28)]
add(boya, yl('duman_kutusu', PROF, 0, Y0, SZ, boya, sides=40))
for t in (0.6, 1.2, 1.7):
    add(pirinc, torus('kusak', R=SR + 0.006, r=0.016, loc=(0, Y0 + t, SZ), rot=(90, 0, 0), material=pirinc, major=32, minor=5))
riv = []
for t in (0.6, 1.2, 1.7):
    for dy in (-0.05, 0.05):
        for i in range(14):
            a = 2 * math.pi * i / 14
            nrm = (math.cos(a), 0, math.sin(a))
            riv.append(((SR * nrm[0], Y0 + t + dy, SZ + SR * nrm[2]), nrm))
for i in range(20):  # kapak halkası perçinleri
    a = 2 * math.pi * i / 20
    nrm = (math.cos(a), 0.0, math.sin(a))
    riv.append(((0.60 * nrm[0], Y0 + 2.085, SZ + 0.60 * nrm[2]), (0.1 * nrm[0], 1, 0.1 * nrm[2])))
add(pirinc, rivets('kutu_percin', riv, pirinc))

# ön kapak: pirinç halka, yıldız (4 çubuk = 8 kol), göbek ve kol uçları
YD = Y0 + 2.265
add(pirinc, torus('kapak_halka', R=0.44, r=0.02, loc=(0, Y0 + 2.14, SZ), rot=(90, 0, 0), material=pirinc, major=40, minor=6))
for k in range(4):
    add(pirinc, box('yildiz_kol', size=(0.54, 0.028, 0.034), loc=(0, YD + 0.0, SZ), rot=(0, k * 45, 0), material=pirinc, bevel=0.008))
add(pirinc, cyl('kapak_gobek', r=0.05, h=0.06, loc=(0, YD + 0.02, SZ), rot=(90, 0, 0), sides=20, material=pirinc, bevel=0.01))
add(pirinc, sphere('kapak_topuz', r=0.03, loc=(0, YD + 0.06, SZ), segs=14, rings=8, material=pirinc))
for k in range(8):
    a = k * math.pi / 4
    add(pirinc, sphere('kol_ucu', r=0.022, loc=(0.27 * math.cos(a), YD, SZ + 0.27 * math.sin(a)), segs=6, rings=4, material=pirinc))
# menteşe
for sz in (-1, 1):
    add(pirinc, box('mentese', size=(0.05, 0.03, 0.1), loc=(-0.58, Y0 + 2.1, SZ + sz * 0.22), material=pirinc, bevel=0.006))

# ---------------------------------------------------------------- 3. Baca (ince, ortada)
CY = Y0 + 1.75
CZ0 = SZ + SR - 0.06
CHM = [(0.2, 0), (0.19, 0.03), (0.15, 0.06), (0.115, 0.14), (0.09, 0.27), (0.085, 0.4), (0.1, 0.5), (0.13, 0.58), (0.15, 0.62)]
add(boya, lathe('baca', CHM, loc=(0, CY, CZ0), sides=32, material=boya, cap=False))
add(pirinc, lathe('baca_taci', [(0.152, 0.57), (0.172, 0.6), (0.185, 0.64), (0.185, 0.68), (0.172, 0.68), (0.155, 0.66),
                                (0.15, 0.64), (0.0, 0.62)], loc=(0, CY, CZ0), sides=32, material=pirinc, cap=False))
add(pirinc, torus('baca_bilezik', R=0.19, r=0.012, loc=(0, CY, CZ0 + 0.04), material=pirinc, major=28, minor=5))
add(pirinc, torus('baca_bilezik2', R=0.091, r=0.011, loc=(0, CY, CZ0 + 0.33), material=pirinc, major=24, minor=5))

# ---------------------------------------------------------------- 4. Far (ön, büyük) ve yan fenerler
LZ = SZ + 0.38
LY = Y0 + 2.2
far = lathe('far_govde', [(0.17, 0.0), (0.2, 0.04), (0.2, 0.2), (0.215, 0.22), (0.23, 0.26), (0.23, 0.29), (0.19, 0.29), (0.17, 0.27), (0.0, 0.26)],
            loc=(0, LY, LZ), sides=28, material=pirinc, cap=False)
far.rotation_euler = (math.radians(-90), 0, 0)
add(pirinc, far)
lens = cyl('far_cam', r=0.165, h=0.03, loc=(0, LY + 0.268, LZ), rot=(90, 0, 0), sides=28, material=isik)
add(isik, lens)
add(pirinc, torus('far_halka', R=0.172, r=0.012, loc=(0, LY + 0.285, LZ), rot=(90, 0, 0), material=pirinc, major=36, minor=5))
add(pirinc, box('far_tutucu', size=(0.12, 0.08, 0.1), loc=(0, LY - 0.02, LZ - 0.17), material=pirinc, bevel=0.008))
for sx in (-1, 1):
    add(pirinc, box('far_destek', size=(0.03, 0.12, 0.03), loc=(sx * 0.2, LY + 0.1, LZ - 0.06), rot=(0, 0, 0), material=pirinc))

for sx in (-1, 1):
    FX, FY, FZ = sx * 0.80, Y0 + 2.0, 0.40
    add(demir, box('fener_destek', size=(0.2, 0.05, 0.04), loc=(sx * 0.72, FY, FZ - 0.09), material=demir, bevel=0.006))
    fg = lathe('fener_govde', [(0.07, 0.0), (0.085, 0.02), (0.085, 0.14), (0.075, 0.17), (0.0, 0.18)],
               loc=(FX, FY, FZ), sides=24, material=pirinc, cap=False)
    fg.rotation_euler = (math.radians(-90), 0, 0)
    add(pirinc, fg)
    add(isik, cyl('fener_cam', r=0.062, h=0.02, loc=(FX, FY + 0.175, FZ), rot=(90, 0, 0), sides=20, material=isik))
    add(pirinc, torus('fener_halka', R=0.068, r=0.008, loc=(FX, FY + 0.185, FZ), rot=(90, 0, 0), material=pirinc, major=20, minor=4))
    add(pirinc, cyl('fener_tepe', r=0.03, h=0.03, loc=(FX, FY + 0.06, FZ + 0.1), sides=12, material=pirinc))

# ---------------------------------------------------------------- 5. Alt kısım: ana kiriş, eyer, buhar silindirleri
B(demir, 'eyer', -0.42, 0.42, Y0 + 0.1, 5.05, -0.62, 0.02, bevel=0.012)
for sx in (-1, 1):
    B(demir, 'sasi_kiris', sx * 0.46 - 0.04, sx * 0.46 + 0.04, Y0 + 0.1, 5.35, -0.62, -0.1, bevel=0.01)

# yürüme tahtası (baklava çıtalı) ve yan korkuluk
for sx in (-1, 1):
    x0, x1 = (0.62, 1.30) if sx > 0 else (-1.30, -0.62)
    B(demir, 'yuruyus', x0, x1, Y0 + 0.1, 5.1, -0.02, 0.05, bevel=0.0)
    rid = []
    for i in range(10):
        y = Y0 + 0.22 + i * 0.2
        rid.append(box('baklava', size=(0.52, 0.018, 0.012), loc=((x0 + x1) / 2, y, 0.056), material=demir))
        rid.append(box('baklava', size=(0.52, 0.018, 0.012), loc=((x0 + x1) / 2, y + 0.1, 0.056), rot=(0, 0, 0), material=demir))
    for o in rid:
        add(demir, o)
    # korkuluk direkleri ve çubuk
    RX = sx * 1.12
    for y in (Y0 + 0.3, Y0 + 1.2, Y0 + 2.1):
        add(pirinc, cyl('direk', r=0.016, h=0.58, loc=(RX, y, 0.3), sides=10, material=pirinc))
        add(pirinc, sphere('direk_basi', r=0.024, loc=(RX, y, 0.6), segs=8, rings=4, material=pirinc))
    add(pirinc, tube_path('korkuluk', [(RX, Y0 + 0.1, 0.6), (RX, Y0 + 2.1, 0.6), (RX - sx * 0.12, Y0 + 2.25, 0.52),
                                       (sx * 0.7, Y0 + 2.28, 0.48)], r=0.016, sides=8, material=pirinc))
    # basamak: ön köşede, tahtanın altında iki kademe
    for k, (zz, xx) in enumerate(((-0.22, 1.15), (-0.5, 1.15))):
        B(demir, 'basamak', sx * xx - 0.17, sx * xx + 0.17, Y0 + 0.5, Y0 + 0.82, zz - 0.02, zz + 0.02, bevel=0.0)
    for y in (Y0 + 0.52, Y0 + 0.8):
        B(demir, 'basamak_destek', sx * 1.15 - 0.015, sx * 1.15 + 0.015, y - 0.015, y + 0.015, -0.52, -0.02)
    # buhar silindiri (yanlarda)
    CXs = sx * 0.58
    CZc = -0.24
    add(demir, ycyl('silindir', 0.15, Y0 + 0.9, 4.45, CXs, CZc, demir, sides=28, bevel=0.01))
    add(pirinc, ycyl('silindir_kapak_on', 0.165, 4.45, 4.5, CXs, CZc, pirinc, sides=28, bevel=0.008))
    add(pirinc, ycyl('silindir_kapak_arka', 0.165, Y0 + 0.85, Y0 + 0.9, CXs, CZc, pirinc, sides=28, bevel=0.008))
    add(pirinc, torus('silindir_kusak', R=0.153, r=0.012, loc=(CXs, 3.75, CZc), rot=(90, 0, 0), material=pirinc, major=24, minor=5))
    add(demir, box('silindir_sandik', size=(0.18, 0.2, 0.3), loc=(sx * 0.5, 3.75, CZc + 0.1), material=demir, bevel=0.01))
    add(pirinc, ycyl('piston_kolu', 0.024, 4.5, 4.98, CXs, CZc, pirinc, sides=14))
    add(demir, box('kizak', size=(0.07, 0.3, 0.06), loc=(CXs, 4.95, CZc), material=demir, bevel=0.008))
    add(pirinc, sphere('kizak_baslik', r=0.04, loc=(CXs, 5.1, CZc), segs=8, rings=4, material=pirinc))
    add(pirinc, cyl('tahliye_musluk', r=0.02, h=0.07, loc=(CXs + sx * 0.1, 4.2, CZc - 0.15), sides=10, material=pirinc))

# ---------------------------------------------------------------- 6. Ön kiriş, tamponlar, çeki kancası
B(kirmizi, 'on_kiris', -1.25, 1.25, 5.28, 5.48, -0.64, -0.27, bevel=0.016)
riv = []
for i in range(9):
    x = -1.1 + i * 0.275
    riv.append(((x, 5.48, -0.33), (0, 1, 0)))
    riv.append(((x, 5.48, -0.58), (0, 1, 0)))
add(pirinc, rivets('kiris_percin', riv, pirinc, r=0.011, h=0.008, n=5))
for sx in (-1, 1):
    BXs = sx * 0.88
    add(demir, ycyl('tampon_govde', 0.075, 5.48, 5.62, BXs, -0.455, demir, sides=24, bevel=0.01))
    add(pirinc, torus('tampon_halka', R=0.077, r=0.01, loc=(BXs, 5.5, -0.455), rot=(90, 0, 0), material=pirinc, major=20, minor=4))
    add(demir, ycyl('tampon_bas', 0.13, 5.62, 5.67, BXs, -0.455, demir, sides=32, bevel=0.012))
B(demir, 'kanca_kutu', -0.1, 0.1, 5.48, 5.58, -0.52, -0.38, bevel=0.01)
add(pirinc, tube_path('kanca', [(0, 5.58, -0.45), (0, 5.64, -0.45), (0, 5.67, -0.40), (0, 5.64, -0.35)], r=0.018, sides=8, material=pirinc))

# ---------------------------------------------------------------- 7. Izgara mahmuz (cowcatcher)
def ypl(x):
    return 5.68 - 0.34 * min(abs(x), 1.0)


bars = [i * 0.2 for i in range(-5, 6)]
for x in bars:
    add(demir, tube_path('mahmuz_cubuk', [(x, 5.30, -0.60), (x, ypl(x), -0.93)], r=0.014, sides=6, material=demir))
for z, rr in ((-0.93, 0.024), (-0.77, 0.018), (-0.62, 0.02)):
    pts = [(-1.0, ypl(1.0) - 0.06 * (z + 0.93), z), (0, ypl(0) - 0.0 - 0.1 * (z + 0.93), z), (1.0, ypl(1.0) - 0.06 * (z + 0.93), z)]
    add(demir, tube_path('mahmuz_serit', pts, r=rr, sides=8, material=demir))
for sx in (-1, 1):
    add(demir, tube_path('mahmuz_yan', [(sx * 1.0, 5.30, -0.62), (sx * 1.0, ypl(1.0), -0.93)], r=0.02, sides=8, material=demir))
    add(demir, tube_path('mahmuz_destek', [(sx * 0.46, 5.32, -0.5), (sx * 0.3, 5.5, -0.8), (0.0, 5.66, -0.9)], r=0.02, sides=8, material=demir))

# ---------------------------------------------------------------- Önizleme
def my_render(path, res=1024, samples=64):
    scene = bpy.context.scene
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.12, 0.13, 0.17, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    scene.world = world

    def light(loc, tgt, energy, size):
        d = bpy.data.lights.new('l', 'AREA')
        d.energy = energy
        d.size = size
        o = bpy.data.objects.new('l', d)
        o.location = loc
        o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(o)

    light((3.5, 9.0, 4.5), (0, 4.5, 0.3), 2200, 4.0)
    light((-4.0, 8.0, 2.0), (0, 4.5, 0.3), 900, 3.0)
    light((0.0, 2.0, 5.0), (0, 4.5, 0.5), 500, 3.0)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.view_settings.view_transform = 'AgX'
    views = [(path, (3.4, 8.8, 2.1), (0, 4.5, 0.2), 40),
             (os.path.join(PREVIEW_DIR, 'lokomotif_burnu_2.png'), (-3.2, 7.4, 0.7), (0, 4.6, 0.0), 40),
             (os.path.join(PREVIEW_DIR, 'lokomotif_burnu_3.png'), (0.0, 1.2, 1.4), (0, 4.6, 0.4), 55)]
    for out, loc, tgt, lens in views:
        cd = bpy.data.cameras.new('cam')
        cd.lens = lens
        cam = bpy.data.objects.new('cam', cd)
        cam.location = loc
        cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(cam)
        scene.camera = cam
        scene.render.filepath = out
        bpy.ops.render.render(write_still=True)


dtmodel.render_preview = my_render

for o_ in bpy.context.scene.objects:
    for m_ in o_.modifiers:
        if m_.type == 'BEVEL':
            m_.segments = 1

for m, objs in G.items():
    if objs:
        join('burun_' + m.name, objs)

bpy.context.view_layer.update()
mn = [1e9] * 3
mx = [-1e9] * 3
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    for v in o.data.vertices:
        co = o.matrix_world @ v.co
        for i in range(3):
            mn[i] = min(mn[i], co[i])
            mx[i] = max(mx[i], co[i])
print('[model] kontrol: bbox min = (%.3f, %.3f, %.3f)  max = (%.3f, %.3f, %.3f)' % (*mn, *mx))
finish(budget=14000)

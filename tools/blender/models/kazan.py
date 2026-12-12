# Lokomotif kabini yatay buhar kazanı (sol duvara yaslı). Orijin: vagonun zemin merkezi; sürücü ucu (ateş kutusu) Blender -Y.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel, bmesh
from dtmodel import *

dtmodel.PREVIEW_DIR_VEC = (1.0, -1.4, 0.5)

reset()
bakir = mat('bakir', '#b5702e', metal=0.75, rough=0.35)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
kor = mat('ates_ic', '#1a1010', rough=0.9)
vana_k = mat('vana_kirmizi', '#c83a2a', metal=0.3, rough=0.4)

G = {bakir: [], pirinc: [], demir: [], vana_k: []}
PIPES = []  # pencere aralığı denetimi için boru/vana parçaları
CX, CZ = -0.86, 0.95   # kazan ekseni
R = 0.39


def add(m, o, pipe=False):
    G[m].append(o)
    if pipe:
        PIPES.append(o)
    return o


def bez(p0, p1, p2, n):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
            for t in [i / (n - 1) for i in range(n)]]


def _obj_from_bm(name, bm, material, smooth, recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, smooth)


def xz_extrude(name, poly, y0, y1, material, smooth=False):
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


def sweep(name, rings, material, smooth=False):
    """rings[k][s]: kapalı profil halkaları (s çevrimsel)."""
    bm = bmesh.new()
    V = [[bm.verts.new(p) for p in ring] for ring in rings]
    K, S = len(V), len(V[0])
    for k in range(K - 1):
        for s in range(S):
            s2 = (s + 1) % S
            bm.faces.new((V[k][s], V[k][s2], V[k + 1][s2], V[k + 1][s]))
    return _obj_from_bm(name, bm, material, smooth)


def rivets(name, items, material, r=0.008, h=0.006, n=5):
    """items: [(konum, normal)]. Küçük kubbeli perçin (n kenarlı kesik koni, altı açık)."""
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
    return _obj_from_bm(name, bm, material, True, recalc=False)


# ---------------------------------------------------------------- 1. Kazan gövdesi
add(bakir, cyl('kazan_govde', r=R, h=4.1, loc=(CX, 1.3, CZ), rot=(90, 0, 0), sides=64, material=bakir))

BANDS = (3.0, 2.1, 0.5, -0.4)
riv = []
for yb in BANDS:
    add(pirinc, torus('bant', R=0.385, r=0.018, loc=(CX, yb, CZ), rot=(90, 0, 0), material=pirinc, major=36, minor=5))
    for dy in (-0.05, 0.05):
        for i in range(16):
            a = 2 * math.pi * i / 16
            nrm = (math.cos(a), 0, math.sin(a))
            riv.append(((CX + R * nrm[0], yb + dy, CZ + R * nrm[2]), nrm))
add(pirinc, rivets('bant_percin', riv, pirinc, r=0.009, h=0.007, n=4))
# ateş kutusuyla birleşme halkası
add(pirinc, torus('bogaz_halka', R=0.385, r=0.02, loc=(CX, -0.72, CZ), rot=(90, 0, 0), material=pirinc, major=36, minor=5))

# arka bombeli kapak (+Y)
cap = lathe('arka_kapak', [(0.39, 0), (0.388, 0.015), (0.375, 0.045), (0.34, 0.085), (0.28, 0.112),
                           (0.2, 0.128), (0.1, 0.136), (0, 0.138)], loc=(CX, 3.35, CZ), sides=40, material=bakir, cap=False)
cap.rotation_euler = (math.radians(-90), 0, 0)
add(bakir, cap)
add(pirinc, torus('kapak_halka', R=0.385, r=0.02, loc=(CX, 3.35, CZ), rot=(90, 0, 0), material=pirinc, major=36, minor=5))
add(pirinc, torus('kapak_kapak_halkasi', R=0.12, r=0.009, loc=(CX, 3.478, CZ), rot=(90, 0, 0), material=pirinc, major=24, minor=5))
riv = []
for i in range(20):
    a = 2 * math.pi * i / 20
    rx, rz = math.cos(a), math.sin(a)
    riv.append(((CX + 0.34 * rx, 3.35 + 0.085, CZ + 0.34 * rz), (0.55 * rx, 0.8, 0.55 * rz)))
add(pirinc, rivets('kapak_percin', riv, pirinc, r=0.009, h=0.007, n=4))

# buhar domu (Y=1.2)
add(pirinc, lathe('buhar_domu', [(0.22, 0), (0.22, 0.03), (0.2, 0.05), (0.155, 0.08), (0.15, 0.2), (0.17, 0.225),
                                 (0.17, 0.265), (0.13, 0.31), (0.09, 0.335), (0.0, 0.345)],
                  loc=(CX, 1.2, 1.27), sides=36, material=pirinc, cap=False))
add(pirinc, torus('dom_halka', R=0.158, r=0.014, loc=(CX, 1.2, 1.27 + 0.13), material=pirinc, major=28, minor=5))
# emniyet valfı (Y=0.3)
add(pirinc, lathe('emniyet_valfi', [(0.055, 0), (0.055, 0.03), (0.04, 0.05), (0.03, 0.07), (0.03, 0.15), (0.045, 0.17),
                                    (0.045, 0.2), (0.03, 0.215), (0.012, 0.23), (0, 0.238)],
                  loc=(CX, 0.3, 1.30), sides=20, material=pirinc, cap=False))
add(pirinc, box('valf_kolu', size=(0.17, 0.012, 0.012), loc=(CX + 0.07, 0.3, 1.46), material=pirinc, bevel=0.002))
add(pirinc, sphere('valf_agirlik', r=0.024, loc=(CX + 0.14, 0.3, 1.44), segs=12, rings=6, material=pirinc))

# ---------------------------------------------------------------- 2. Kaide
SX0, SX1 = -1.25, -0.47
for ys in (2.9, 1.6, 0.3):
    poly = [(CX - 0.39, 0), (CX + 0.39, 0), (CX + 0.39, 0.2), (CX + 0.33, 0.75)]
    for i in range(11):
        x = 0.33 - 0.66 * i / 10
        poly.append((CX + x, CZ - math.sqrt(0.385 ** 2 - x * x)))
    poly.append((CX - 0.39, 0.2))
    add(demir, xz_extrude('besik', poly, ys - 0.08, ys + 0.08, demir))
    add(demir, box('besik_taban', size=(0.78, 0.2, 0.05), loc=(CX, ys, 0.025), material=demir, bevel=0.012))
    # kazanı saran pirinç kayış
    add(pirinc, torus('besik_kayis', R=0.392, r=0.011, loc=(CX, ys + 0.09, CZ), rot=(90, 0, 0), material=pirinc, major=30, minor=5))
for bx_ in (-1.1, -0.62):
    add(demir, box('kiris', size=(0.1, 3.9, 0.16), loc=(bx_, 1.05, 0.12), material=demir, bevel=0.012))
add(demir, box('kiris_capraz', size=(0.78, 0.1, 0.1), loc=(CX, 2.2, 0.1), material=demir, bevel=0.008))
add(demir, box('kiris_capraz', size=(0.78, 0.1, 0.1), loc=(CX, 0.95, 0.1), material=demir, bevel=0.008))
add(demir, box('ayak_blok', size=(0.7, 0.3, 0.2), loc=(CX, -0.9, 0.1), material=demir, bevel=0.012))

# ---------------------------------------------------------------- 3. Ateş kutusu
fb = box('ates_kutusu', size=(0.78, 0.30, 1.10), loc=(CX, -0.90, 0.75), material=demir, bevel=0.02)
bpy.context.view_layer.objects.active = fb
bpy.ops.object.modifier_apply(modifier='bevel')
cutter = box('kesici', size=(0.5, 0.12, 0.42), loc=(CX, -1.03, 0.75))
bm_ = fb.modifiers.new('bool', 'BOOLEAN')
bm_.object = cutter
bm_.operation = 'DIFFERENCE'
bm_.solver = 'EXACT'
dtmodel._select(fb)
bpy.ops.object.modifier_apply(modifier='bool')
bpy.data.objects.remove(cutter)
fb.data.materials.clear()
fb.data.materials.append(demir)
fb.data.materials.append(kor)
for p in fb.data.polygons:
    c = p.center
    inside = abs(c.x - CX) <= 0.251 and abs(c.z - 0.75) <= 0.211 and c.y > -1.049
    p.material_index = 1 if inside else 0
dtmodel._select(fb)
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))

# ağız çerçevesi (hole kenarından 0.075 dışa, en fazla 1.2 cm öne)
FRAME = [(0, 0), (0, 0.008), (0.01, 0.012), (0.04, 0.012), (0.05, 0.008), (0.075, 0.0)]
rings = []
for a, b in FRAME:
    hx, hz = 0.25 + a, 0.21 + a
    rings.append([(CX + sx * hx, -1.05 - b, 0.75 + sz * hz) for sx, sz in ((1, 1), (-1, 1), (-1, -1), (1, -1))])
add(pirinc, sweep('agiz_cerceve', rings, pirinc))
riv = []
for k in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5):
    for sz in (-1, 1):
        riv.append(((CX + k * 0.11, -1.062, 0.75 + sz * 0.235), (0, -1, 0)))
for sx in (-1, 1):
    riv.append(((CX + sx * 0.275, -1.062, 0.75), (0, -1, 0)))
add(pirinc, rivets('cerceve_percin', riv, pirinc, r=0.008, h=0.006, n=4))
# ön yüz perçinleri
riv = []
for z in [0.26 + i * 0.14 for i in range(8)]:
    for x in (-1.21, -0.51):
        riv.append(((x, -1.05, z), (0, -1, 0)))
for i in range(7):
    riv.append(((-1.21 + i * 0.1167, -1.05, 1.255), (0, -1, 0)))
    riv.append(((-1.21 + i * 0.1167, -1.05, 1.17), (0, -1, 0)))
for x in (-1.15, -0.57):
    riv.append(((x, -1.05, 0.245), (0, -1, 0)))
add(pirinc, rivets('on_percin', riv, pirinc, r=0.009, h=0.007, n=4))
# yan yüz perçinleri (X -0.47 yüzü kazan koridoruna bakar; sadece içe doğru -1.25 yüzü gizli) — üst yüz sırası
riv = [((CX + dx, y, 1.30), (0, 0, 1)) for dx in (-0.3, 0, 0.3) for y in (-0.82, -0.98)]
add(pirinc, rivets('ust_percin', riv, pirinc, r=0.009, h=0.007, n=4))

# küllük çekmecesi
add(demir, box('kulluk', size=(0.38, 0.05, 0.19), loc=(CX, -1.075, 0.305), material=demir, bevel=0.01))
add(pirinc, box('kulluk_pervaz', size=(0.42, 0.012, 0.23), loc=(CX, -1.056, 0.305), material=pirinc, bevel=0.004))
for sx in (-1, 1):
    add(pirinc, tube_path('kulp_dik', [(CX + sx * 0.1, -1.1, 0.305), (CX + sx * 0.1, -1.135, 0.305)], r=0.009, sides=8, material=pirinc))
add(pirinc, tube_path('kulp', [(CX - 0.1, -1.135, 0.305), (CX + 0.1, -1.135, 0.305)], r=0.013, sides=12, material=pirinc))

# ---------------------------------------------------------------- 4. Baca borusu
BX, BY = CX, 2.75
add(demir, lathe('baca', [(0.2, 1.28), (0.2, 1.30), (0.17, 1.34), (0.135, 1.40), (0.115, 1.47), (0.11, 1.52), (0.11, 3.15)],
                 loc=(BX, BY, 0), sides=36, material=demir, cap=False))
for z in (1.9, 2.45, 2.95):
    add(pirinc, torus('baca_bilezik', R=0.112, r=0.014, loc=(BX, BY, z), material=pirinc, major=28, minor=5))
add(pirinc, cyl('baca_flans', r=0.17, h=0.08, loc=(BX, BY, 3.16), sides=32, material=pirinc, bevel=0.008))
riv = [((BX + 0.145 * math.cos(a), BY + 0.145 * math.sin(a), 3.12), (0, 0, -1))
       for a in [2 * math.pi * i / 8 for i in range(8)]]
add(pirinc, rivets('baca_civata', riv, pirinc, r=0.014, h=0.012, n=6))

# ---------------------------------------------------------------- 5. Gösterge bağlantıları
for yc in (-0.35, 0.30):
    add(pirinc, cyl('gosterge_plaka', r=0.28, h=0.05, loc=(-0.495, yc, 1.45), rot=(0, 90, 0), sides=36, material=pirinc, bevel=0.006))
    add(pirinc, torus('gosterge_yuva', R=0.272, r=0.008, loc=(-0.47, yc, 1.45), rot=(0, 90, 0), material=pirinc, major=36, minor=5))
    add(demir, box('gosterge_ayak', size=(0.28, 0.12, 0.26), loc=(-0.66, yc, 1.37), material=demir, bevel=0.01))
    y2 = yc + 0.15
    pts = [(-0.70, y2, 1.29), (-0.70, y2, 1.55)]
    pts += bez((-0.70, y2, 1.55), (-0.70, y2, 1.74), (-0.62, y2, 1.74), 8)[1:]
    pts += bez((-0.62, y2, 1.74), (-0.54, y2, 1.74), (-0.54, y2, 1.62), 8)[1:]
    pts += [(-0.54, y2, 1.52), (-0.495, y2, 1.50)]
    add(pirinc, tube_path('sifon', pts, r=0.009, sides=6, material=pirinc))
    add(pirinc, cyl('sifon_kovan', r=0.022, h=0.03, loc=(-0.70, y2, 1.32), sides=16, material=pirinc))
    add(pirinc, cyl('sifon_somun', r=0.018, h=0.016, loc=(-0.54, y2, 1.55), sides=6, material=pirinc))

# ---------------------------------------------------------------- 6. Vana ve buhar borusu (sol duvar)
WX, WZ = -1.2, 2.1
pts = bez((CX, 1.2, 1.58), (CX, 1.2, WZ), (-1.12, 1.2, WZ), 10)
pts += bez((-1.12, 1.2, WZ), (WX, 1.2, WZ), (WX, 1.0, WZ), 6)[1:]
pts += [(WX, 0.4, WZ), (WX, -0.40, WZ)]
add(pirinc, tube_path('buhar_borusu', pts, r=0.035, sides=8, material=pirinc), pipe=True)
for y in (0.7, 0.0):
    add(demir, torus('kelepce', R=0.044, r=0.008, loc=(WX, y, WZ), rot=(90, 0, 0), material=demir, major=16, minor=5), pipe=True)
    add(demir, box('kelepce_plaka', size=(0.05, 0.05, 0.06), loc=(-1.275, y, WZ), material=demir, bevel=0.004), pipe=True)
# vana
add(pirinc, cyl('vana_govde', r=0.055, h=0.12, loc=(WX, -0.52, WZ), rot=(90, 0, 0), sides=24, material=pirinc, bevel=0.004), pipe=True)
add(pirinc, cyl('vana_flans', r=0.05, h=0.018, loc=(WX, -0.595, WZ), rot=(90, 0, 0), sides=24, material=pirinc), pipe=True)
add(pirinc, cyl('vana_kapak', r=0.032, h=0.1, loc=(WX, -0.52, WZ + 0.09), sides=20, material=pirinc, bevel=0.003), pipe=True)
add(pirinc, cyl('vana_mil', r=0.008, h=0.1, loc=(WX, -0.52, WZ + 0.19), sides=10, material=pirinc), pipe=True)
add(vana_k, torus('vana_jant', R=0.07, r=0.008, loc=(WX, -0.52, WZ + 0.23), material=vana_k, major=24, minor=5), pipe=True)
add(vana_k, box('vana_kol1', size=(0.136, 0.008, 0.008), loc=(WX, -0.52, WZ + 0.23), material=vana_k), pipe=True)
add(vana_k, box('vana_kol2', size=(0.008, 0.136, 0.008), loc=(WX, -0.52, WZ + 0.23), material=vana_k), pipe=True)
# kazan altı tahliye vanası
add(pirinc, cyl('tahliye_boru', r=0.03, h=0.26, loc=(CX, 2.25, 0.45), sides=16, material=pirinc), pipe=True)
add(pirinc, cyl('tahliye_govde', r=0.045, h=0.08, loc=(CX, 2.25, 0.3), sides=20, material=pirinc, bevel=0.004), pipe=True)
add(pirinc, box('tahliye_kol', size=(0.02, 0.17, 0.02), loc=(CX, 2.25, 0.3), material=pirinc, bevel=0.003), pipe=True)
add(vana_k, sphere('tahliye_topuz', r=0.018, loc=(CX, 2.25 + 0.09, 0.3), segs=10, rings=6, material=vana_k), pipe=True)
add(vana_k, sphere('tahliye_topuz', r=0.018, loc=(CX, 2.25 - 0.09, 0.3), segs=10, rings=6, material=vana_k), pipe=True)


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

    light((1.5, -3.0, 3.0), (-0.8, 0.5, 1.2), 1400, 3.0)
    light((0.8, 3.0, 2.6), (-0.8, 1.0, 1.2), 700, 2.5)
    light((0.6, -2.4, 0.9), (-0.86, -1.0, 0.75), 300, 1.5)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.view_settings.view_transform = 'AgX'
    views = [(path, (2.2, -3.8, 2.3), (-0.86, 0.9, 1.4), 40),
             (os.path.join(PREVIEW_DIR, 'kazan_2.png'), (0.3, -3.2, 1.3), (-0.86, -0.95, 0.75), 40),
             (os.path.join(PREVIEW_DIR, 'kazan_3.png'), (1.4, 2.2, 2.2), (-0.86, 1.8, 1.3), 38)]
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

# ---------------------------------------------------------------- Doğrulama (boru parçaları birleştirilmeden önce)
bpy.context.view_layer.update()
bad = 0
for o in PIPES:
    for v in o.data.vertices:
        co = o.matrix_world @ v.co
        if -2.4 < co.y < -0.8 and 0.85 < co.z < 2.35:
            bad += 1
print(f'[model] kontrol: pencere araligi (Y -0.8..-2.4, Z 0.85..2.35) boru/vana kose ihlali = {bad}')

for o_ in bpy.context.scene.objects:
    for m_ in o_.modifiers:
        if m_.type == 'BEVEL':
            m_.segments = 1
if os.environ.get('KZ_DEBUG'):
    import collections
    c = collections.Counter()
    for m_, objs_ in G.items():
        for o_ in objs_:
            dg = bpy.context.evaluated_depsgraph_get(); e = o_.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); c[o_.name] += len(e.loop_triangles)
    print('[model] dbg', c.most_common(45), sum(c.values()))

for m, objs in G.items():
    if objs:
        join('kazan_' + m.name, objs)

bpy.context.view_layer.update()
mn = [1e9] * 3
mx = [-1e9] * 3
fr = []
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    for v in o.data.vertices:
        co = o.matrix_world @ v.co
        for i in range(3):
            mn[i] = min(mn[i], co[i])
            mx[i] = max(mx[i], co[i])
        if abs(co.x - CX) < 0.249 and abs(co.z - 0.75) < 0.209 and co.y < -1.0505:
            fr.append((co.y, o.name))
print('[model] kontrol: bbox min = (%.3f, %.3f, %.3f)  max = (%.3f, %.3f, %.3f)' % (*mn, *mx))
print(f'[model] kontrol: maks X = {mx[0]:.4f} (kural: <= -0.44) -> {"TAMAM" if mx[0] <= -0.44 else "IHLAL"}')
print(f'[model] kontrol: ates agzi ici/onu (Y<-1.0505, |x+0.86|<0.249, |z-0.75|<0.209) kose sayisi = {len(fr)}')
print(f'[model] kontrol: en on Y = {mn[1]:.4f} (cerceve/kulluk haric agiz onu cikintisi <=0.02)')
finish(budget=14000)

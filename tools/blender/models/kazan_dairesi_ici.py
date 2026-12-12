# Kazan dairesi vagonu iç süsleri. Orijin: vagonun zemin merkezi (x ±1.3, y +3.5..-3.5, tavan z=3.2).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bmesh
import dtmodel
from dtmodel import *

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
celik = mat('celik_levha', '#5b5766', metal=0.7, rough=0.35)
ahsap = mat('ahsap', '#4a2e1a', rough=0.6)
vana = mat('vana', '#c83a2a', metal=0.3, rough=0.4)
G = {pirinc: [], demir: [], celik: [], ahsap: [], vana: []}


def add(m, o):
    G[m].append(o)
    return o


def B(m, name, x0, x1, y0, y1, z0, z1, bevel=0.0):
    return add(m, box(name, size=(x1 - x0, y1 - y0, z1 - z0), loc=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
                      material=m, bevel=bevel))


def bez(p0, p1, p2, n):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
            for t in [i / (n - 1) for i in range(n)]]


def tri_bracket(m, name, pts_xz, y0, y1):
    """XZ düzleminde üçgen konsol, Y'de y0..y1 kalınlığında."""
    o = extrude_poly(name, pts_xz, -y1, -y0, material=m, smooth=False)
    bpy.ops.object.transform_apply(rotation=False, location=False, scale=False)
    o.rotation_euler = (math.radians(90), 0, 0)
    dtmodel._select(o)
    bpy.ops.object.transform_apply(rotation=True)
    return add(m, o)


# ------------------------------------------------------------ 1. Tavan I-kirişleri
for y in (-2.6, -1.0, 0.6, 2.2):
    B(demir, 'ib_ust', -1.3, 1.3, y - 0.06, y + 0.06, 3.17, 3.2)
    B(demir, 'ib_govde', -1.3, 1.3, y - 0.008, y + 0.008, 3.11, 3.17)
    B(demir, 'ib_alt', -1.3, 1.3, y - 0.06, y + 0.06, 3.08, 3.11)
    for k in range(9):
        x = -1.2 + k * 0.3
        add(pirinc, cyl('perc', r=0.009, h=0.008, loc=(x, y + (0.035 if k % 2 else -0.035), 3.076), sides=6,
                        material=pirinc))
    for sx in (-1, 1):
        # duvara yaslı üçgen konsol
        tri_bracket(demir, 'konsol', [(sx * 1.3, 2.8), (sx * 1.3, 3.08), (sx * 1.02, 3.08)], y - 0.012, y + 0.012)
        # alt kenarı boyunca pirinç şerit yerine iki perçin
        add(pirinc, cyl('konsol_perc', r=0.008, h=0.006, loc=(sx * 1.27, y + 0.0, 2.94 + 0.0), rot=(90, 0, 0), sides=6,
                        material=pirinc))

# ------------------------------------------------------------ 2. Sağ duvar buhar borusu
PX, PZ, PR = 1.22, 2.75, 0.03
add(pirinc, cyl('buhar_borusu', r=PR, h=6.6, loc=(PX, 0, PZ), rot=(90, 0, 0), sides=20, material=pirinc))
for y in (-3.0, -2.0, -1.0, 1.0, 2.0, 3.0):
    add(demir, torus('kelepce', R=0.035, r=0.006, loc=(PX, y, PZ), rot=(90, 0, 0), material=demir, major=16, minor=5))
    B(demir, 'kelepce_kol', 1.25, 1.30, y - 0.015, y + 0.015, PZ - 0.025, PZ + 0.025, bevel=0.002)
# bağlantı manşonları
for y in (-1.6, 1.6):
    add(pirinc, cyl('mansonlu', r=0.042, h=0.05, loc=(PX, y, PZ), rot=(90, 0, 0), sides=20, material=pirinc, bevel=0.003))
    for dy in (-0.03, 0.03):
        add(demir, cyl('flans', r=0.046, h=0.01, loc=(PX, y + dy, PZ), rot=(90, 0, 0), sides=20, material=demir))
# kırmızı vana: gövde, sap, çark (düzlem X'e dik, -X'e doğru)
add(pirinc, cyl('vana_govde', r=0.045, h=0.12, loc=(PX, 0, PZ), rot=(90, 0, 0), sides=20, material=pirinc, bevel=0.004))
add(pirinc, cyl('vana_boyun', r=0.024, h=0.07, loc=(PX - 0.07, 0, PZ), rot=(0, 90, 0), sides=16, material=pirinc, bevel=0.003))
add(pirinc, cyl('vana_mil', r=0.007, h=0.07, loc=(PX - 0.1, 0, PZ), rot=(0, 90, 0), sides=8, material=pirinc))
WX = PX - 0.12
add(vana, torus('vana_jant', R=0.07, r=0.008, loc=(WX, 0, PZ), rot=(0, 90, 0), material=vana, major=28, minor=6))
add(vana, cyl('vana_poyra', r=0.016, h=0.024, loc=(WX, 0, PZ), rot=(0, 90, 0), sides=12, material=vana))
for i in range(5):
    b = math.radians(72 * i + 18)
    add(vana, box('vana_kol', size=(0.008, 0.008, 0.07), loc=(WX, 0.035 * -math.sin(b), PZ + 0.035 * math.cos(b)),
                  rot=(72 * i + 18, 0, 0), material=vana))
# küçük basınç tahliye valfı (borunun üstünde)
RY = 0.95
add(pirinc, lathe('tahliye', [(0, 0), (0.034, 0), (0.034, 0.012), (0.022, 0.016), (0.022, 0.05), (0.03, 0.056),
                              (0.03, 0.09), (0.02, 0.1), (0.012, 0.106), (0.012, 0.125), (0.018, 0.13),
                              (0.018, 0.14), (0, 0.14)], loc=(PX, RY, PZ + 0.024), sides=16, material=pirinc))
add(demir, torus('tahliye_yay', R=0.026, r=0.004, loc=(PX, RY, PZ + 0.1), material=demir, major=14, minor=5))
add(pirinc, cyl('tahliye_kol', r=0.005, h=0.14, loc=(PX - 0.06, RY, PZ + 0.155), rot=(0, 78, 0), sides=8, material=pirinc))
add(vana, sphere('tahliye_top', r=0.014, loc=(PX - 0.12, RY, PZ + 0.162), segs=12, rings=6, material=vana))
add(pirinc, tube_path('tahliye_cikis', bez((PX - 0.02, RY, PZ + 0.07), (PX - 0.09, RY, PZ + 0.07), (PX - 0.09, RY, PZ + 0.0), 6),
                     r=0.007, sides=6, material=pirinc))

# ------------------------------------------------------------ 3. Zemin baklava plakası
X0, X1, Y0, Y1 = -1.25, -0.2, -2.3, -1.05
B(demir, 'plaka_taban', X0, X1, Y0, Y1, 0.0, 0.008)
sw = 0.014
B(pirinc, 'serit_a', X0, X1, Y0, Y0 + sw, 0.0, 0.012, bevel=0.0015)
B(pirinc, 'serit_b', X0, X1, Y1 - sw, Y1, 0.0, 0.012, bevel=0.0015)
B(pirinc, 'serit_c', X0, X0 + sw, Y0 + sw, Y1 - sw, 0.0, 0.012, bevel=0.0015)
B(pirinc, 'serit_d', X1 - sw, X1, Y0 + sw, Y1 - sw, 0.0, 0.012, bevel=0.0015)
bm = bmesh.new()
L, W, H, PITCH = 0.052, 0.011, 0.004, 0.07
nx = int((X1 - X0 - 0.06) / PITCH)
ny = int((Y1 - Y0 - 0.06) / PITCH)
gx = X0 + ((X1 - X0) - (nx - 1) * PITCH) / 2
gy = Y0 + ((Y1 - Y0) - (ny - 1) * PITCH) / 2
for i in range(nx):
    for j in range(ny):
        cx, cy = gx + i * PITCH, gy + j * PITCH
        a = math.radians(45 if (i + j) % 2 else -45)
        ca, sa = math.cos(a), math.sin(a)

        def P(u, v, z):
            return bm.verts.new((cx + u * ca - v * sa, cy + u * sa + v * ca, 0.008 + z))
        p0, p1, p2, p3 = P(-L / 2, -W / 2, 0), P(L / 2, -W / 2, 0), P(L / 2, W / 2, 0), P(-L / 2, W / 2, 0)
        r0, r1 = P(-L / 2, 0, H), P(L / 2, 0, H)
        bm.faces.new((p0, p1, r1, r0))
        bm.faces.new((p2, p3, r0, r1))
        bm.faces.new((p3, p0, r0))
        bm.faces.new((p1, p2, r1))
me = bpy.data.meshes.new('baklava')
bm.to_mesh(me)
bm.free()
lo = bpy.data.objects.new('baklava', me)
bpy.context.collection.objects.link(lo)
add(celik, dtmodel._finish_obj(lo, 'baklava', celik, 0, False))

# ------------------------------------------------------------ 4. Sol duvar rafı (alet kutusu + yağdanlıklar)
SX0, SX1, SY0, SY1, SZ = -1.30, -1.17, 0.6, 3.3, 2.40
B(ahsap, 'raf_tahta', SX0, SX1, SY0, SY1, SZ, SZ + 0.03, bevel=0.003)
B(ahsap, 'raf_dudak', SX1 - 0.012, SX1, SY0, SY1, SZ + 0.03, SZ + 0.05, bevel=0.002)
for y in (0.75, 1.95, 3.15):
    tri_bracket(demir, 'raf_konsol', [(SX0, SZ - 0.1), (SX0, SZ), (SX1 - 0.01, SZ)], y - 0.012, y + 0.012)
    add(pirinc, cyl('raf_perc', r=0.007, h=0.006, loc=(SX0 + 0.01, y, SZ - 0.06), rot=(0, 90, 0), sides=6, material=pirinc))
# alet kutusu
tz = SZ + 0.03
B(ahsap, 'kutu_govde', -1.29, -1.19, 1.1, 1.42, tz, tz + 0.075, bevel=0.003)
B(ahsap, 'kutu_kapak', -1.295, -1.185, 1.095, 1.425, tz + 0.075, tz + 0.09, bevel=0.003)
B(pirinc, 'kutu_kusak_a', -1.298, -1.182, 1.13, 1.142, tz, tz + 0.092, bevel=0.0015)
B(pirinc, 'kutu_kusak_b', -1.298, -1.182, 1.38, 1.392, tz, tz + 0.092, bevel=0.0015)
B(pirinc, 'kutu_tutamak', -1.25, -1.23, 1.19, 1.33, tz + 0.09, tz + 0.1, bevel=0.003)
# yağdanlıklar
for y in (1.85, 2.3, 2.8):
    cx = -1.235
    add(pirinc, lathe('yagdanlik', [(0, 0), (0.03, 0), (0.034, 0.008), (0.034, 0.06), (0.03, 0.08), (0.016, 0.092),
                                    (0.011, 0.096), (0.011, 0.104), (0.016, 0.106), (0, 0.106)],
                      loc=(cx, y, tz), sides=18, material=pirinc))
    add(pirinc, tube_path('agiz', bez((cx, y, tz + 0.092), (cx + 0.02, y, tz + 0.14), (cx + 0.05, y, tz + 0.2), 7),
                         r=0.0055, sides=6, material=pirinc))
    add(pirinc, cyl('agiz_uc', r=0.008, h=0.012, loc=(cx + 0.053, y, tz + 0.206), rot=(0, 25, 0), sides=8, r2=0.0045,
                    material=pirinc))
    add(pirinc, tube_path('sap', bez((cx - 0.034, y, tz + 0.07), (cx - 0.075, y, tz + 0.08), (cx - 0.034, y, tz + 0.014), 7),
                         r=0.004, sides=6, material=pirinc))

# ------------------------------------------------------------ 5. Buhar düdüğü / manifold (ön duvar, sol üst)
MX, MY, MZ = -1.2, -3.4, 2.5
add(pirinc, cyl('besleme', r=0.015, h=0.1, loc=(MX, -3.45, MZ), rot=(90, 0, 0), sides=14, material=pirinc))
add(demir, cyl('duvar_flans', r=0.04, h=0.012, loc=(MX, -3.494, MZ), rot=(90, 0, 0), sides=20, material=demir, bevel=0.002))
add(pirinc, cyl('manifold', r=0.028, h=0.22, loc=(MX, MY, MZ), rot=(0, 90, 0), sides=20, material=pirinc, bevel=0.004))
for sx in (-1, 1):
    add(demir, cyl('manifold_uc', r=0.034, h=0.012, loc=(MX + sx * 0.108, MY, MZ), rot=(0, 90, 0), sides=20, material=demir))
for sx in (-1, 1):
    x = MX + sx * 0.06
    add(pirinc, lathe('duduk', [(0, 0), (0.018, 0), (0.018, 0.01), (0.011, 0.014), (0.011, 0.07), (0.036, 0.085),
                               (0.036, 0.13), (0.03, 0.132), (0.03, 0.165), (0.012, 0.17), (0, 0.17)],
                      loc=(x, MY, MZ + 0.02), sides=18, material=pirinc))
    add(pirinc, torus('dudok_halka', R=0.036, r=0.004, loc=(x, MY, MZ + 0.15), material=pirinc, major=16, minor=5))
# yan vana (kırmızı çark) ve kolu
add(pirinc, cyl('yan_vana_mil', r=0.008, h=0.06, loc=(MX, MY + 0.05, MZ), rot=(90, 0, 0), sides=8, material=pirinc))
add(vana, torus('yan_vana_cark', R=0.032, r=0.005, loc=(MX, MY + 0.085, MZ), rot=(90, 0, 0), material=vana, major=20, minor=5))
add(vana, cyl('yan_vana_poyra', r=0.01, h=0.012, loc=(MX, MY + 0.085, MZ), rot=(90, 0, 0), sides=10, material=vana))
for i in range(4):
    b = math.radians(90 * i + 45)
    add(vana, box('yan_vana_kol', size=(0.005, 0.005, 0.064),
                  loc=(MX + 0.016 * math.sin(b), MY + 0.085, MZ + 0.016 * math.cos(b)),
                  rot=(0, math.degrees(b), 0), material=vana))


def my_render(path, res=1024, samples=48):
    scene = bpy.context.scene
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.13, 0.14, 0.18, 1)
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

    light((0.0, 0.0, 2.9), (0, 0, 0.5), 700, 3.0)
    light((0.3, 3.2, 2.0), (0, -1.5, 1.5), 500, 2.5)
    light((0.0, -1.5, 2.9), (-0.5, -2.0, 1.0), 400, 2.0)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.view_settings.view_transform = 'AgX'
    base = os.path.splitext(path)[0]
    views = [(path, (0.4, 3.4, 1.9), (0.0, -1.5, 2.5), 24),
             (base + '_2.png', (0.9, -0.2, 1.8), (-1.0, -2.6, 1.2), 32),
             (base + '_3.png', (0.6, 0.5, 1.8), (-1.2, 2.0, 2.6), 32),
             (base + '_4.png', (0.3, 0.8, 2.2), (1.25, -0.3, 2.7), 30)]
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
for objs in G.values():
    for o in objs:
        for md in o.modifiers:
            md.segments = 1
for m, objs in G.items():
    if objs:
        join('kazan_' + m.name, objs)
finish(budget=10000)

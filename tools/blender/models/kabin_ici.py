# Lokomotif kabini sabit iç donanımı. Orijin: ön duvarın zemindeki ortası; kabin -Y'ye uzanır (x ±1.3, tavan z=3.2).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from dtmodel import *

dtmodel.PREVIEW_DIR_VEC = (0.3, -1.0, 0.25)  # kabinin içinden ön duvara bak

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ahsap = mat('ahsap', '#4a2e1a', rough=0.6)
maun = mat('maun', '#7a3f22', rough=0.5)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.45)
vana = mat('vana', '#c83a2a', metal=0.3, rough=0.4)
krem = mat('krem', '#f4e6c4', rough=0.7)
isik = mat('isik', '#ffd9a0', rough=0.2, emit='#ffd9a0', emit_strength=3.0)

G = {pirinc: [], ahsap: [], maun: [], demir: [], vana: [], krem: [], isik: []}


def add(m, o):
    G[m].append(o)
    return o


def B(m, name, x0, x1, y0, y1, z0, z1, bevel=0.0):
    return add(m, box(name, size=(x1 - x0, y1 - y0, z1 - z0),
                      loc=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), material=m,
                      bevel=bevel if bevel >= 0.006 else 0))


def bez(p0, p1, p2, n):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
            for t in [i / (n - 1) for i in range(n)]]


# ---------------------------------------------------------------- 1. Ön cam çerçevesi
for sx in (-1, 1):
    x0, x1 = (1.22, 1.30) if sx > 0 else (-1.30, -1.22)
    B(ahsap, 'sutun', x0, x1, -0.09, -0.01, 1.0, 2.5, bevel=0.006)
    # iç kenarda ince pirinç pervaz
    px = (1.208, 1.222) if sx > 0 else (-1.222, -1.208)
    B(pirinc, 'pervaz', px[0], px[1], -0.095, -0.01, 1.0, 2.486, bevel=0.002)
B(ahsap, 'kiris', -1.30, 1.30, -0.09, -0.01, 2.5, 2.6, bevel=0.006)
B(pirinc, 'pervaz_ust', -1.222, 1.222, -0.095, -0.01, 2.486, 2.5, bevel=0.002)
# ortada ince kayıt çubuğu
B(pirinc, 'kayit', -0.011, 0.011, -0.07, -0.02, 1.0, 2.5, bevel=0.003)
add(pirinc, box('kayit_bant', size=(0.04, 0.012, 0.03), loc=(0, -0.071, 1.75), material=pirinc, bevel=0.003))

# ---------------------------------------------------------------- 2. Maun kaplama şeridi + saat
B(maun, 'serit_taban', -1.30, 1.30, -0.05, -0.02, 2.7, 3.2)
for name, (x0, x1) in {'sol': (-1.30, -1.20), 'orta': (0.0, 0.08), 'sag': (1.22, 1.30)}.items():
    B(maun, 'rayi_' + name, x0, x1, -0.07, -0.05, 2.76, 3.14)
B(maun, 'rayi_alt', -1.30, 1.30, -0.07, -0.05, 2.7, 2.76, bevel=0.004)
B(maun, 'rayi_ust', -1.30, 1.30, -0.07, -0.05, 3.14, 3.2, bevel=0.004)

CX, CY, CZ = 0.75, -0.05, 2.95


def cw(u, v, w):  # saat yerel -> dünya (w: kadrandan öne = -Y)
    return (CX + u, CY - w, CZ + v)


bezel = lathe('saat_cerceve', [(0, 0), (0.17, 0), (0.17, 0.024), (0.163, 0.032), (0.152, 0.038),
                               (0.146, 0.038), (0.144, 0.03), (0, 0.03)], sides=48, material=pirinc)
bezel.location = (CX, CY, CZ)
bezel.rotation_euler = (math.radians(90), 0, 0)
add(pirinc, bezel)
ring = torus('saat_halka', R=0.168, r=0.006, loc=cw(0, 0, 0.026), rot=(90, 0, 0), material=pirinc, major=48, minor=6)
add(pirinc, ring)
add(krem, cyl('kadran', r=0.145, h=0.006, loc=cw(0, 0, 0.032), rot=(90, 0, 0), sides=48, material=krem))
for i in range(12):
    ph = math.radians(30 * i)
    big = i % 3 == 0
    ln = 0.026 if big else 0.016
    rr = 0.128 - (ln - 0.016) / 2
    add(demir, box('cent', size=(0.007 if big else 0.004, 0.003, ln),
                   loc=cw(rr * math.sin(ph), rr * math.cos(ph), 0.036),
                   rot=(0, math.degrees(ph), 0), material=demir))
for nm, phd, ln, wd, w in (('akrep', 305, 0.07, 0.009, 0.0385), ('yelkovan', 60, 0.105, 0.006, 0.0415)):
    ph = math.radians(phd)
    c = (ln / 2 - 0.012)
    add(demir, box(nm, size=(wd, 0.003, ln), loc=cw(c * math.sin(ph), c * math.cos(ph), w),
                   rot=(0, phd, 0), material=demir, bevel=0.0008))
add(pirinc, sphere('saat_topuz', r=0.011, loc=cw(0, 0, 0.043), segs=16, rings=8, material=pirinc))

# ---------------------------------------------------------------- 3. Tavan kirişleri
for y in (-0.5, -1.6, -2.7, -3.8):
    B(maun, 'tavan_kirisi', -1.30, 1.30, y - 0.07, y + 0.07, 3.1, 3.2)
    B(pirinc, 'kiris_serit', -1.26, 1.26, y - 0.075, y + 0.075, 3.088, 3.1, bevel=0.002)
    for sx in (-1, 1):
        # duvar konsolu (iki kademe)
        B(pirinc, 'konsol_a', *sorted((sx * 1.20, sx * 1.30)), y - 0.055, y + 0.055, 3.07, 3.088, bevel=0.003)
        B(pirinc, 'konsol_b', *sorted((sx * 1.23, sx * 1.30)), y - 0.045, y + 0.045, 3.05, 3.07, bevel=0.003)

# ---------------------------------------------------------------- 4. Yan duvar boruları
PR = 0.035
for sx in (1, -1):
    x = sx * 1.21
    add(pirinc, cyl('buhar_borusu', r=PR, h=2.8, loc=(x, -1.8, 3.0), rot=(90, 0, 0), sides=16, material=pirinc))
    for (y0, yc, yend) in ((-0.4, -0.2, -0.2), (-3.2, -3.4, -3.4)):
        pts = bez((x, y0, 3.0), (x, yc, 3.0), (x, yend, 3.19), 9)
        add(pirinc, tube_path('dirsek', pts, r=PR, sides=12, material=pirinc))
        add(demir, cyl('tavan_flans', r=0.065, h=0.02, loc=(x, yend, 3.19), sides=24, material=demir, bevel=0.003))
        add(pirinc, torus('flans_halka', R=0.05, r=0.006, loc=(x, yend, 3.178), material=pirinc, major=24, minor=6))
    for y in (-0.4, -1.4, -2.4, -3.2):
        add(demir, torus('kelepce', R=0.04, r=0.007, loc=(x, y, 3.0), rot=(90, 0, 0), material=demir, major=16, minor=5))
        B(demir, 'kelepce_kol', *sorted((sx * 1.245, sx * 1.30)), y - 0.014, y + 0.014, 2.975, 3.025, bevel=0.003)
        B(demir, 'kelepce_plaka', *sorted((sx * 1.29, sx * 1.30)), y - 0.03, y + 0.03, 2.955, 3.045, bevel=0.002)

# ---------------------------------------------------------------- 5. Sağ ön köşe dikey boru
VX, VY = 1.2, -0.2
add(pirinc, cyl('dikey_boru', r=0.04, h=2.0, loc=(VX, VY, 2.0), sides=16, material=pirinc))
for z in (1.015, 2.985):
    add(demir, cyl('dikey_flans', r=0.075, h=0.03, loc=(VX, VY, z), sides=24, material=demir, bevel=0.004))
add(pirinc, torus('dikey_halka', R=0.045, r=0.008, loc=(VX, VY, 1.8), material=pirinc, major=24, minor=6))
for zc in (1.5, 2.15):
    add(pirinc, cyl('dal', r=0.018, h=0.22, loc=(1.05, VY, zc), rot=(0, 90, 0), sides=16, material=pirinc))
    add(demir, cyl('dal_flans', r=0.03, h=0.02, loc=(1.15, VY, zc), rot=(0, 90, 0), sides=20, material=demir, bevel=0.002))
    add(pirinc, cyl('vana_govde', r=0.03, h=0.05, loc=(0.945, VY, zc), rot=(0, 90, 0), sides=20, material=pirinc, bevel=0.003))
    add(pirinc, cyl('vana_mil', r=0.007, h=0.07, loc=(0.895, VY, zc), rot=(0, 90, 0), sides=10, material=pirinc))
    wx = 0.88
    add(vana, torus('vana_jant', R=0.072, r=0.008, loc=(wx, VY, zc), rot=(0, 90, 0), material=vana, major=32, minor=8))
    add(vana, cyl('vana_poyra', r=0.016, h=0.024, loc=(wx, VY, zc), rot=(0, 90, 0), sides=14, material=vana))
    for i in range(5):
        b = math.radians(72 * i)
        d = (0, -math.sin(b), math.cos(b))
        add(vana, box('vana_kol', size=(0.008, 0.008, 0.074),
                      loc=(wx, VY + 0.037 * d[1], zc + 0.037 * d[2]), rot=(72 * i, 0, 0), material=vana))

# ---------------------------------------------------------------- 6. Tavandan sarkan fener
LX, LY = 0.15, -0.9
add(demir, cyl('fener_flans', r=0.05, h=0.015, loc=(LX, LY, 3.1925), sides=24, material=demir, bevel=0.002))
add(pirinc, torus('fener_flans_halka', R=0.04, r=0.005, loc=(LX, LY, 3.183), material=pirinc, major=24, minor=6))
for i in range(6):
    z = 3.17 - i * 0.028
    add(pirinc, torus('zincir', R=0.013, r=0.0032, loc=(LX, LY, z), rot=((90, 0, 0) if i % 2 == 0 else (0, 90, 0)),
                      material=pirinc, major=12, minor=5))
add(pirinc, lathe('fener_tepe', [(0, 2.985), (0.018, 2.985), (0.03, 2.968), (0.085, 2.938), (0.092, 2.93),
                                 (0.092, 2.924), (0, 2.924)], loc=(LX, LY, 0), sides=24, material=pirinc))
add(isik, lathe('fener_cam', [(0, 2.77), (0.05, 2.775), (0.066, 2.80), (0.07, 2.85), (0.066, 2.90),
                              (0.05, 2.926), (0, 2.93)], loc=(LX, LY, 0), sides=24, material=isik))
add(pirinc, lathe('fener_alt', [(0, 2.70), (0.012, 2.70), (0.03, 2.72), (0.08, 2.745), (0.09, 2.752),
                                (0.09, 2.766), (0, 2.766)], loc=(LX, LY, 0), sides=24, material=pirinc))
add(pirinc, sphere('fener_uc', r=0.013, loc=(LX, LY, 2.69), segs=12, rings=8, material=pirinc))
for z in (2.766, 2.925):
    add(pirinc, torus('fener_kemer', R=0.082, r=0.005, loc=(LX, LY, z), material=pirinc, major=24, minor=5))
for i in range(6):
    a = 2 * math.pi * i / 6
    add(pirinc, cyl('fener_cubuk', r=0.0038, h=0.162, loc=(LX + 0.082 * math.cos(a), LY + 0.082 * math.sin(a), 2.845),
                    sides=6, material=pirinc))

def my_render(path, res=1024, samples=64):
    """Kabinin içinden ön duvara bakan önizleme (+ ek açı: tools/blender/previews/kabin_ici_2.png)."""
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

    light((0.0, -3.5, 2.4), (0, 0, 2.0), 900, 3.0)
    light((-1.0, -1.6, 1.3), (0.5, -0.1, 2.3), 250, 1.5)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.view_settings.view_transform = 'AgX'
    views = [(path, (0.55, -3.6, 1.9), (-0.05, 0.0, 2.15), 30),
             (os.path.join(PREVIEW_DIR, 'kabin_ici_2.png'), (-0.9, -2.2, 2.0), (0.75, -0.2, 2.3), 38)]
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
for m, objs in G.items():
    if objs:
        join('kabin_' + m.name, objs)
finish(budget=16000)

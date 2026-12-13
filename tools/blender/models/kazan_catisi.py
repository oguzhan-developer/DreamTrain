# Kazan dairesi vagonu çatı üstü: baca bacası (pirinç taçlı), buhar domu, emniyet valfı.
# Orijin: baca borusunun tavandan çıktığı nokta (x=0,y=0), Blender z=0 vagon zemini (oyunda y=F). Baca merkezi vagonda x=-0.86.
# Çatı yayı (yarıçap 1.7, merkez zemin+1.95): bu x'te zemin+3.2 ile 3.6 arası eğimli; flanşlar yayın altına gömülür.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from dtmodel import *

dtmodel.PREVIEW_DIR_VEC = (1.2, -1.4, 0.55)

reset()
boya = mat('boya', '#1f2a24', metal=0.4, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)

G = {boya: [], pirinc: [], demir: []}


def add(m, o):
    G[m].append(o)
    return o


# ---------------------------------------------------------------- baca bacası
# eğimli çatıya oturan gövdeli ayak (aşağıda gizlenir) + pirinç flanş
add(demir, lathe('baca_ayak', [(0.30, 3.12), (0.30, 3.50), (0.28, 3.60), (0.22, 3.70), (0.16, 3.78), (0.14, 3.84)],
                 loc=(0, 0, 0), sides=28, material=demir, cap=False))
add(pirinc, cyl('baca_flans', r=0.32, h=0.06, loc=(0, 0, 3.48), sides=28, material=pirinc, bevel=0.008))
add(pirinc, torus('baca_halka', R=0.275, r=0.016, loc=(0, 0, 3.62), material=pirinc, major=28, minor=4))
# baca gövdesi (yukarı doğru hafif genişleyen), taç
add(demir, lathe('baca_govde', [(0.14, 3.80), (0.125, 3.9), (0.12, 4.0), (0.12, 4.45), (0.14, 4.6), (0.17, 4.72), (0.19, 4.80)],
                 loc=(0, 0, 0), sides=28, material=demir, cap=False))
add(pirinc, lathe('baca_taci', [(0.165, 4.66), (0.2, 4.74), (0.225, 4.82), (0.225, 4.9), (0.205, 4.9), (0.19, 4.86),
                                (0.175, 4.8), (0.12, 4.76), (0.0, 4.74)], loc=(0, 0, 0), sides=28, material=pirinc, cap=False))
add(pirinc, torus('baca_kusak', R=0.123, r=0.014, loc=(0, 0, 3.98), material=pirinc, major=24, minor=4))
add(pirinc, torus('baca_kusak', R=0.123, r=0.014, loc=(0, 0, 4.4), material=pirinc, major=24, minor=4))
# yağmur kapağı (ince ızgara çubukları)
for k in range(2):
    add(pirinc, box('baca_capraz', size=(0.36, 0.014, 0.014), loc=(0, 0, 4.78), rot=(0, 0, k * 90), material=pirinc))
# perçinler (ayak flanşında)
for i in range(6):
    a = 2 * math.pi * i / 6
    add(pirinc, cyl('flans_civata', r=0.014, h=0.018, loc=(0.295 * math.cos(a), 0.295 * math.sin(a), 3.52), sides=5, material=pirinc))

# ---------------------------------------------------------------- buhar domu
DX, DY = 0.50, 0.85
add(pirinc, lathe('buhar_domu', [(0.27, 3.42), (0.27, 3.50), (0.25, 3.55), (0.2, 3.60), (0.19, 3.8), (0.2, 3.85), (0.2, 3.92),
                                 (0.17, 4.0), (0.12, 4.07), (0.05, 4.1), (0.0, 4.11)],
                  loc=(DX, DY, 0), sides=28, material=pirinc, cap=False))
add(pirinc, torus('dom_halka', R=0.197, r=0.013, loc=(DX, DY, 3.72), material=pirinc, major=24, minor=4))
add(pirinc, torus('dom_halka', R=0.2, r=0.011, loc=(DX, DY, 3.9), material=pirinc, major=24, minor=4))
add(pirinc, sphere('dom_topuz', r=0.028, loc=(DX, DY, 4.12), segs=8, rings=5, material=pirinc))
for i in range(6):
    a = 2 * math.pi * i / 6
    add(pirinc, cyl('dom_civata', r=0.011, h=0.014, loc=(DX + 0.255 * math.cos(a), DY + 0.255 * math.sin(a), 3.52), sides=5, material=pirinc))

# ---------------------------------------------------------------- emniyet valfı
VX, VY = 0.42, -0.62
add(pirinc, lathe('valf', [(0.12, 3.44), (0.12, 3.50), (0.08, 3.56), (0.05, 3.62), (0.05, 3.80), (0.07, 3.84), (0.07, 3.92),
                           (0.05, 3.96), (0.045, 4.2), (0.06, 4.23), (0.06, 4.27), (0.03, 4.31), (0.0, 4.33)],
                  loc=(VX, VY, 0), sides=20, material=pirinc, cap=False))
add(pirinc, torus('valf_halka', R=0.072, r=0.009, loc=(VX, VY, 3.88), material=pirinc, major=20, minor=4))
add(pirinc, box('valf_kolu', size=(0.26, 0.014, 0.014), loc=(VX - 0.1, VY, 4.04), material=pirinc, bevel=0.003))
add(pirinc, sphere('valf_agirlik', r=0.03, loc=(VX - 0.24, VY, 4.04), segs=8, rings=5, material=pirinc))
add(demir, cyl('valf_mil', r=0.008, h=0.08, loc=(VX + 0.0, VY, 4.07), sides=8, material=demir))
# valf çıkış borusu, bacaya doğru kıvrım değil; kısa ıslık
add(pirinc, lathe('islik', [(0.04, 3.44), (0.04, 3.5), (0.025, 3.55), (0.025, 3.7), (0.04, 3.72), (0.04, 3.8), (0.0, 3.82)],
                  loc=(-0.45, -0.55, 0), sides=16, material=pirinc, cap=False))

# ---------------------------------------------------------------- Önizleme (çatı yayı kesiti ile)
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.7, depth=2.4, location=(0.86, 0, 1.95), rotation=(math.radians(90), 0, 0))
roof = bpy.context.active_object
roof.name = 'onizleme_cati'
for m_ in list(roof.modifiers):
    pass
add_roof_mat = mat('onizleme_cati_m', '#6a2a28', rough=0.8)
roof.data.materials.append(add_roof_mat)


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

    light((3, -4, 7), (0, 0, 3.8), 1800, 3.0)
    light((-3, 3, 5), (0, 0, 3.8), 700, 3.0)
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.view_settings.view_transform = 'AgX'
    for out, loc, tgt, lens in [(path, (2.6, -3.2, 5.0), (0.1, 0.0, 3.9), 40),
                                (os.path.join(PREVIEW_DIR, 'kazan_catisi_2.png'), (-3.0, -0.5, 4.2), (0, 0, 3.9), 40)]:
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
        join('catisi_' + m.name, objs)

# önizleme çatısı dışa aktarılmasın: finish() dışa aktarmadan önce silinir, çizimden önce geri gelmez; bu yüzden çatıyı gizle
bpy.data.objects.remove(roof)
finish(budget=4000)

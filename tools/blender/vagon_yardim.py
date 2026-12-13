"""Vagon dış modelleri için ortak yardımcılar (boji, tampon, pencere çerçevesi, körük, çatı donanımı).
Betikler: sys.path'e tools/blender eklenir, sonra `from vagon_yardim import *`."""
import math

import bmesh
import bpy
from mathutils import Vector

import dtmodel
from dtmodel import *


def obj_from_bm(name, bm, material, smooth=False, recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, material, 0, smooth)


def _extrude(name, poly, mk, a0, a1, material, smooth):
    bm = bmesh.new()
    lo = [bm.verts.new(mk(p, a0)) for p in poly]
    hi = [bm.verts.new(mk(p, a1)) for p in poly]
    n = len(poly)
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    return obj_from_bm(name, bm, material, smooth)


def yz_extrude(name, poly, x0, x1, material, smooth=False):
    """(y, z) çokgenini X yönünde x0..x1 arasında kalınlaştırır."""
    return _extrude(name, poly, lambda p, a: (a, p[0], p[1]), x0, x1, material, smooth)


def xz_extrude(name, poly, y0, y1, material, smooth=False):
    """(x, z) çokgenini Y yönünde y0..y1 arasında kalınlaştırır."""
    return _extrude(name, poly, lambda p, a: (p[0], a, p[1]), y0, y1, material, smooth)


def xy_extrude(name, poly, z0, z1, material, smooth=False):
    """(x, y) çokgenini Z yönünde kalınlaştırır."""
    return _extrude(name, poly, lambda p, a: (p[0], p[1], a), z0, z1, material, smooth)


def sweep(name, rings, material, smooth=False, closed=True):
    """rings[k][s]: kapalı profil halkaları (s çevrimsel). Uçlar kapatılır."""
    bm = bmesh.new()
    V = [[bm.verts.new(p) for p in ring] for ring in rings]
    K, S = len(V), len(V[0])
    for k in range(K - 1):
        for s in range(S):
            s2 = (s + 1) % S
            bm.faces.new((V[k][s], V[k][s2], V[k + 1][s2], V[k + 1][s]))
    if closed:
        bm.faces.new(list(reversed(V[0])))
        bm.faces.new(V[-1])
    return obj_from_bm(name, bm, material, smooth)


def rivets(name, items, material, r=0.008, h=0.006, n=4):
    """items: [(konum, normal)]. Küçük kubbeli perçin (n kenarlı kesik koni)."""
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
    return obj_from_bm(name, bm, material, True, recalc=False)


def helix(name, c, z0, z1, R, turns, per_turn, wire, material, axis='z'):
    """Sarmal yay: c=(x,y) merkez, z0..z1 yükseklik; axis='z' dikey. Dörtgen kesitli tel."""
    pts = []
    n = int(turns * per_turn)
    for i in range(n + 1):
        t = i / n
        a = 2 * math.pi * turns * t
        pts.append((c[0] + R * math.cos(a), c[1] + R * math.sin(a), z0 + (z1 - z0) * t))
    return tube_path(name, pts, r=wire, sides=4, material=material)


def bez(p0, p1, p2, n):
    return [tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))
            for t in [i / (n - 1) for i in range(n)]]


def set_bevel_segments(seg=1):
    for o in bpy.context.scene.objects:
        for m in o.modifiers:
            if m.type == 'BEVEL':
                m.segments = seg


def join_groups(G, prefix):
    for m, objs in G.items():
        if objs:
            join(prefix + m.name, objs)


def side_render(views, lights):
    """views: [(dosya_son_eki, kamera_konumu, hedef, lens)]; lights: [(konum, hedef, enerji, boyut)] — dtmodel.render_preview yerine geçer."""
    def my_render(path, res=1024, samples=56):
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

        for loc, tgt, en, sz in lights:
            light(loc, tgt, en, sz)
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = samples
        scene.render.resolution_x = res
        scene.render.resolution_y = res
        scene.view_settings.view_transform = 'AgX'
        base = os.path.splitext(path)[0]
        for k, (suffix, loc, tgt, lens) in enumerate(views):
            cd = bpy.data.cameras.new('cam')
            cd.lens = lens
            cam = bpy.data.objects.new('cam', cd)
            cam.location = loc
            cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
            scene.collection.objects.link(cam)
            scene.camera = cam
            scene.render.filepath = path if k == 0 else f'{base}_{suffix}.png'
            bpy.ops.render.render(write_still=True)
    dtmodel.render_preview = my_render


def sweep_loop(name, rings, material, smooth=False):
    """Kapalı yol boyunca süpürme: rings[k][s], hem k hem s çevrimsel (kapaksız halka)."""
    bm = bmesh.new()
    V = [[bm.verts.new(p) for p in ring] for ring in rings]
    K, S = len(V), len(V[0])
    for k in range(K):
        k2 = (k + 1) % K
        for s in range(S):
            s2 = (s + 1) % S
            bm.faces.new((V[k][s], V[k][s2], V[k2][s2], V[k2][s]))
    return obj_from_bm(name, bm, material, smooth)


def rrect_path(a, b, r, per_corner=3):
    """Yuvarlatılmış dikdörtgen yol (Y yarı genişlik a, Z yarı yükseklik b). [(y, z, ny, nz)] — dış normalli."""
    pts = []
    for cy, cz, a0 in ((a - r, b - r, 0), (-(a - r), b - r, 90), (-(a - r), -(b - r), 180), (a - r, -(b - r), 270)):
        for i in range(per_corner):
            t = math.radians(a0 + 90 * i / (per_corner - 1))
            ny, nz = math.cos(t), math.sin(t)
            pts.append((cy + r * ny, cz + r * nz, ny, nz))
    return pts

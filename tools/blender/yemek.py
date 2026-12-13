"""Yemekli vagon modelleri için ortak yardımcılar (palet, materyal gruplama, kutu/torna kısayolları, önizleme).
Model betikleri: `from yemek import *; init()` ... `done(budget=...)`."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dtmodel
import bmesh
from dtmodel import *

M = {}
G = {}


def init():
    reset()
    G.clear()
    M.clear()
    M['pirinc'] = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
    M['ahsap'] = mat('ahsap', '#4a2e1a', rough=0.55)
    M['maun'] = mat('maun', '#7a3f22', rough=0.5)
    M['krem'] = mat('krem', '#f4e6c4', rough=0.8)
    M['kadife'] = mat('kadife', '#8a2a3a', rough=0.85)
    M['kadife_koyu'] = mat('kadife_koyu', '#5a1624', rough=0.95)
    M['celik'] = mat('celik', '#b8bcc4', metal=0.7, rough=0.35)
    M['demir'] = mat('demir', '#2a2630', metal=0.6, rough=0.5)
    M['bakir'] = mat('bakir', '#b5702e', metal=0.75, rough=0.35)
    M['isik'] = mat('isik', '#ffd9a0', rough=0.2, emit='#ffd9a0', emit_strength=3.0)
    M['cini'] = mat('cini', '#efe8d6', rough=0.25)
    M['cini_mavi'] = mat('cini_mavi', '#3d7a86', rough=0.25)
    M['derz'] = mat('derz', '#8a8576', rough=0.9)
    M['porselen'] = mat('porselen', '#e6ecef', rough=0.25)
    M['cam'] = mat('cam', '#cfe8f0', rough=0.05, alpha=0.22)
    M['ekmek'] = mat('ekmek', '#e0b070', rough=0.8)
    M['marul'] = mat('marul', '#58b848', rough=0.6)
    M['peynir'] = mat('peynir', '#f0d070', rough=0.6)
    M['cicek'] = mat('cicek', '#c8506a', rough=0.7)
    M['yaprak'] = mat('yaprak', '#3f7a3a', rough=0.7)


def add(o):
    m = o.data.materials[0]
    G.setdefault(m, []).append(o)
    return o


def _bev(ob, segs):
    if 'bevel' in ob.modifiers:
        ob.modifiers['bevel'].segments = segs


def B(mn, name, x0, x1, y0, y1, z0, z1, bevel=0.0, segs=2):
    ob = box(name, size=(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)),
             loc=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), material=M[mn], bevel=bevel if bevel >= 0.004 else 0)
    _bev(ob, segs)
    return add(ob)


def C(mn, name, r, h, loc, rot=(0, 0, 0), sides=24, r2=None, bevel=0.0):
    return add(cyl(name, r=r, h=h, loc=loc, rot=rot, sides=sides, material=M[mn], bevel=bevel, r2=r2))


def S(mn, name, r, loc, scale=(1, 1, 1), segs=12, rings=6):
    return add(sphere(name, r=r, loc=loc, material=M[mn], segs=segs, rings=rings, scale=scale))


def T(mn, name, R, r, loc, rot=(0, 0, 0), major=32, minor=6):
    return add(torus(name, R=R, r=r, loc=loc, rot=rot, material=M[mn], major=major, minor=minor))


def LA(mn, name, profile, loc=(0, 0, 0), sides=24, cap=True, rot=None):
    o = lathe(name, profile, loc=loc, sides=sides, material=M[mn], cap=cap)
    if rot:
        o.rotation_euler = [math.radians(a) for a in rot]
    return add(o)


def TUBE(mn, name, pts, r=0.006, sides=6, closed=False):
    return add(tube_path(name, pts, r=r, material=M[mn], closed=closed, sides=sides))


def mk(name, bm, mn, smooth=True, recalc=True):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return add(dtmodel._finish_obj(o, name, M[mn], 0, smooth))


def prism_y(mn, name, poly_xz, y0, y1, smooth=False):
    """XZ düzlemindeki çokgeni Y boyunca uzatır."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for (x, z) in poly_xz]
    b = [bm.verts.new((x, y1, z)) for (x, z) in poly_xz]
    n = len(poly_xz)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return mk(name, bm, mn, smooth)


def prism_x(mn, name, poly_yz, x0, x1, smooth=False):
    """YZ düzlemindeki çokgeni X boyunca uzatır."""
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for (y, z) in poly_yz]
    b = [bm.verts.new((x1, y, z)) for (y, z) in poly_yz]
    n = len(poly_yz)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return mk(name, bm, mn, smooth)


def prism_z(mn, name, poly_xy, z0, z1, smooth=False):
    bm = bmesh.new()
    a = [bm.verts.new((x, y, z0)) for (x, y) in poly_xy]
    b = [bm.verts.new((x, y, z1)) for (x, y) in poly_xy]
    n = len(poly_xy)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return mk(name, bm, mn, smooth)


def loft(mn, name, rings, smooth=True):
    """Kapalı halkalar arası yüzey; uçlar kapatılır. rings[k]: [(x,y,z)...]"""
    bm = bmesh.new()
    V = [[bm.verts.new(p) for p in ring] for ring in rings]
    K, N = len(V), len(V[0])
    for k in range(K - 1):
        for i in range(N):
            j = (i + 1) % N
            bm.faces.new((V[k][i], V[k][j], V[k + 1][j], V[k + 1][i]))
    bm.faces.new(list(reversed(V[0])))
    bm.faces.new(V[-1])
    return mk(name, bm, mn, smooth)


def rrect(w, h, r, n=3):
    """Merkezi 0 olan yuvarlak köşeli dikdörtgen (ccw)."""
    pts = []
    hw, hh = w / 2 - r, h / 2 - r
    for (cx, cy, a0) in ((hw, hh, 0), (-hw, hh, 90), (-hw, -hh, 180), (hw, -hh, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def holed(obj, cutter):
    """obj'den cutter'ı çıkarır (boolean), cutter silinir."""
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)
    mod = obj.modifiers.new('bool', 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.object = cutter
    mod.solver = 'EXACT'
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter)
    return obj


def set_preview(views, lights, res=900, samples=40, bg=(0.12, 0.13, 0.17), bg_strength=1.0):
    """views: [(konum, hedef, lens)] — ilki <ad>.png, diğerleri <ad>_2.png ...; lights: [(konum, hedef, enerji, boyut)]"""
    def render(path, res=res, samples=samples):
        scene = bpy.context.scene
        world = bpy.data.worlds.new('w')
        world.use_nodes = True
        world.node_tree.nodes['Background'].inputs['Color'].default_value = (*bg, 1)
        world.node_tree.nodes['Background'].inputs['Strength'].default_value = bg_strength
        scene.world = world
        for loc, tgt, energy, size in lights:
            d = bpy.data.lights.new('l', 'AREA')
            d.energy = energy
            d.size = size
            o = bpy.data.objects.new('l', d)
            o.location = loc
            o.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
            scene.collection.objects.link(o)
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = samples
        scene.render.resolution_x = res
        scene.render.resolution_y = res
        scene.view_settings.view_transform = 'AgX'
        base, ext = os.path.splitext(path)
        for i, (loc, tgt, lens) in enumerate(views):
            cd = bpy.data.cameras.new('cam')
            cd.lens = lens
            cam = bpy.data.objects.new('cam', cd)
            cam.location = loc
            cam.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
            scene.collection.objects.link(cam)
            scene.camera = cam
            scene.render.filepath = path if i == 0 else f'{base}_{i + 1}{ext}'
            bpy.ops.render.render(write_still=True)
    dtmodel.render_preview = render


def done(prefix, budget, lods=True):
    for m, objs in G.items():
        if objs:
            join(prefix + '_' + m.name, objs)
    finish(budget=budget, lods=lods)

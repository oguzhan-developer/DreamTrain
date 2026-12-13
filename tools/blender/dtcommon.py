"""Dış tren betikleri için ortak yardımcılar (three.js koordinatlarıyla çalışmak için).
three (x, y, z)  ->  Blender (x, -z, y).  Lokomotif/vagon betikleri değerleri three.js koordinatlarında verir."""
import math

import bmesh
import bpy
from mathutils import Vector

import dtmodel
from dtmodel import box, cyl, lathe, torus, tube_path, join, mat, reset, finish, sphere  # noqa: F401


def T(x, y, z):
    return (x, -z, y)


G = {}


def add(m, o):
    G.setdefault(m, []).append(o)
    return o


def box3(name, size, p, m, bevel=0.0, rot=(0, 0, 0)):
    rx, ry, rz = rot
    return add(m, box(name, size=(size[0], size[2], size[1]), loc=T(*p), rot=(rx, -rz, ry), material=m, bevel=bevel))


def cylz(name, r, length, p, m, sides=32, bevel=0.0, r2=None):
    """three Z ekseninde silindir. r2 (konide) three +z ucunun yarıçapı."""
    return add(m, cyl(name, r=r, h=length, loc=T(*p), rot=(90, 0, 0), sides=sides, material=m, bevel=bevel, r2=r2))


def cylx(name, r, length, p, m, sides=32, bevel=0.0):
    return add(m, cyl(name, r=r, h=length, loc=T(*p), rot=(0, 90, 0), sides=sides, material=m, bevel=bevel))


def cylv(name, r, h, p, m, sides=32, bevel=0.0, r2=None):
    return add(m, cyl(name, r=r, h=h, loc=T(*p), sides=sides, material=m, bevel=bevel, r2=r2))


def torusz(name, R, r, p, m, major=40, minor=8):
    return add(m, torus(name, R=R, r=r, loc=T(*p), rot=(90, 0, 0), material=m, major=major, minor=minor))


def torusv(name, R, r, p, m, major=40, minor=8):
    return add(m, torus(name, R=R, r=r, loc=T(*p), material=m, major=major, minor=minor))


def lathe_v(name, profile, p, m, sides=40, cap=True):
    """Dikey (three Y) torna; profile (yarıçap, y_mutlak) -- p yalnızca x,z kullanır."""
    return add(m, lathe(name, profile, loc=T(p[0], 0, p[2]), sides=sides, material=m, cap=cap))


def lathe_z(name, profile, p, m, sides=40, cap=True):
    """Yatay torna; profile (yarıçap, yükseklik); yükseklik three -z (öne) doğru artar."""
    o = lathe(name, profile, loc=T(*p), sides=sides, material=m, cap=cap)
    o.rotation_euler = (math.radians(-90), 0, 0)
    return add(m, o)


def sphere3(name, r, p, m, scale=(1, 1, 1), segs=12, rings=6):
    return add(m, sphere(name, r=r, loc=T(*p), material=m, segs=segs, rings=rings, scale=(scale[0], scale[2], scale[1])))


def tube3(name, pts, r, m, sides=6):
    return add(m, tube_path(name, [T(*q) for q in pts], r=r, material=m, sides=sides))


def _obj_from_bm(name, bm, m, smooth, recalc=True):
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return dtmodel._finish_obj(o, name, m, 0, smooth)


def xy_extrude3(name, poly, z0, z1, m, smooth=False):
    """three XY düzlemindeki çokgeni z0..z1 (three z) arasında kalınlaştırır."""
    bm = bmesh.new()
    a = [bm.verts.new((x, -z0, y)) for (x, y) in poly]
    b = [bm.verts.new((x, -z1, y)) for (x, y) in poly]
    n = len(poly)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return add(m, _obj_from_bm(name, bm, m, smooth))


def rivets3(name, items, m, r=0.02, h=0.015, n=5):
    """items: [(konum, normal)] three koordinatlarında; kubbeli perçin."""
    bm = bmesh.new()
    for p, nrm in items:
        nv = Vector(T(*nrm)).normalized()
        q = Vector((0, 0, 1)).rotation_difference(nv)
        pp = Vector(T(*p))
        base, top = [], []
        for i in range(n):
            a = 2 * math.pi * i / n
            base.append(bm.verts.new(pp + q @ Vector((r * math.cos(a), r * math.sin(a), 0))))
            top.append(bm.verts.new(pp + q @ Vector((0.55 * r * math.cos(a), 0.55 * r * math.sin(a), h))))
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((base[i], base[j], top[j], top[i]))
        bm.faces.new(top)
    return add(m, _obj_from_bm(name, bm, m, True, recalc=False))


def low_bevels(segments=1):
    for o in bpy.context.scene.objects:
        for md in o.modifiers:
            if md.type == 'BEVEL':
                md.segments = segments


def join_all(prefix):
    for m, objs in G.items():
        if objs:
            join(prefix + m.name, objs)

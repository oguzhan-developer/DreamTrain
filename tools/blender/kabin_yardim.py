"""Kabin / kazan dairesi / ortak donanım modelleri için yardımcılar (three.js koordinatlarıyla çalışır).
three (x, y, z)  ->  Blender (x, -z, y).  Betikler değerleri three.js koordinatlarında verir.
Modül betiklerden sys.path'e tools/blender eklenerek içe aktarılır: `from kabin_yardim import *`."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import dtmodel  # noqa: E402
from dtcommon import *  # noqa: E402,F401,F403
from dtcommon import _obj_from_bm  # noqa: E402


class Mats:
    pass


def begin():
    """Sahneyi sıfırlar, ortak materyalleri kurar (adlar/renkler diğer modellerle aynı)."""
    reset()
    G.clear()
    M = Mats()
    M.pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
    M.demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
    M.ahsap = mat('ahsap', '#4a2e1a', rough=0.6)
    M.maun = mat('maun', '#7a3f22', rough=0.5)
    M.gri = mat('gri_celik', '#8a8f99', metal=0.7, rough=0.4)
    return M


def box_(m, name, size, p, bevel=0.0, rot=(0, 0, 0), seg=None):
    o = box3(name, size, p, m, bevel=bevel, rot=rot)
    if seg is not None:
        for md in o.modifiers:
            md.segments = seg
    return o


def surface(name, rows, m, thick=0.004, smooth=True):
    """rows[r][c]: three koordinatlı ızgara noktaları; yüzey solidify ile kalınlaştırılır."""
    bm = bmesh.new()
    V = [[bm.verts.new(T(*p)) for p in row] for row in rows]
    for r in range(len(V) - 1):
        for c in range(len(V[0]) - 1):
            bm.faces.new((V[r][c], V[r][c + 1], V[r + 1][c + 1], V[r + 1][c]))
    o = _obj_from_bm(name, bm, m, smooth)
    s = o.modifiers.new('solid', 'SOLIDIFY')
    s.thickness = thick
    s.offset = 0
    return add(m, o)


def blob(name, p, r, m, seed=0, squash=(1, 1, 1), jitter=0.22, yaw=None):
    """Düzensiz kaya/kömür parçası (jitter'lı ikosfer, düz gölgeli). squash three eksenlerinde (x, y, z)."""
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    for v in bm.verts:
        k = 1 + rng.uniform(-jitter, jitter)
        v.co = Vector((v.co.x * squash[0] * k * r, v.co.y * squash[2] * k * r, v.co.z * squash[1] * k * r))
    o = _obj_from_bm(name, bm, m, False)
    o.location = T(*p)
    o.rotation_euler = (0, 0, rng.uniform(0, 6.28) if yaw is None else yaw)
    bpy.context.view_layer.update()
    return add(m, o)


def arc_pts(cx, cy, r, a0, a1, n):
    """XY düzleminde (three) yay noktaları; açılar derece, +x'ten saat yönü tersi."""
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))),
             cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]


def torusx(name, R, r, p, m, major=40, minor=8):
    """Ekseni three x olan halka."""
    return add(m, torus(name, R=R, r=r, loc=T(*p), rot=(0, 90, 0), material=m, major=major, minor=minor))


def screw_z(m, p, r=0.01, h=0.006, groove_m=None):
    """three +z'ye bakan vida başı (+ yarık)."""
    cylz('vida', r, h, p, m, sides=12)
    if groove_m is not None:
        box3('vida_yarik', (r * 1.6, r * 0.28, h * 0.4), (p[0], p[1], p[2] + h * 0.5), groove_m)


def done(budget, prefix='p_'):
    bpy.context.view_layer.update()
    join_all(prefix)
    finish(budget=budget)


def xz_extrude3(name, poly, y0, y1, m, smooth=False):
    """three XZ (yer) düzlemindeki çokgeni y0..y1 (three y) arasında kalınlaştırır. poly: [(x, z), ...]."""
    bm = bmesh.new()
    a = [bm.verts.new((x, -z, y0)) for (x, z) in poly]
    b = [bm.verts.new((x, -z, y1)) for (x, z) in poly]
    n = len(poly)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return add(m, _obj_from_bm(name, bm, m, smooth))


def flame_pts(cx, cy, w, h):
    """Alev simgesi çokgeni (three XY)."""
    pts = [(-0.5, -0.5), (-0.38, -0.05), (-0.2, 0.1), (-0.22, 0.3), (-0.05, 0.12), (0.0, 0.5), (0.2, 0.18),
           (0.3, 0.0), (0.5, -0.5), (0.0, -0.38)]
    return [(cx + px * w, cy + py * h) for px, py in pts]


def catmull(pts, per=6):
    """Noktalardan geçen yumuşak yol (Catmull-Rom)."""
    out = []
    P = [pts[0]] + list(pts) + [pts[-1]]
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = (Vector(P[i - 1]), Vector(P[i]), Vector(P[i + 1]), Vector(P[i + 2]))
        for k in range(per):
            t = k / per
            q = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
            out.append(tuple(q))
    out.append(tuple(pts[-1]))
    return out


def rot_xz(x, z, ang_deg):
    """Noktayı three y ekseni etrafında ang_deg döndürür (box3 rot=(0, ang, 0) ile uyumlu)."""
    a = math.radians(ang_deg)
    return (x * math.cos(a) + z * math.sin(a), -x * math.sin(a) + z * math.cos(a))

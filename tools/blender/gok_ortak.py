"""Gökkuşağı Tüneli ortak paleti ve kesme cam yardımcıları (gok_yapi.py, gok_doga.py bunu kullanır).

Sanat yönü: yağmur yeni dinmiş; ıslak taş ovada, açık kireçtaşı ayaklar üstünde faset kesimli cam kemerler.
Bulutların arasından inen beyaz ışık kilit taşındaki camda tayfa ayrılıp ıslak zemine düşer.

Birim metre, Blender Z yukarı, ön yüz -Y (oyunda +Z). Ray Blender Y ekseni boyuncadır; kemer XZ düzlemindedir.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector, noise  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import finish, mat, reset, tint  # noqa: E402
from orman_parcalar import _obj  # noqa: E402

V = Vector
PAL = {
    'tas': '#cdc5ba',        # kireçtaşı
    'pirinc': '#b99252',     # bilezikler
    'cam': '#e6f2f8',        # kesme cam (oyunda kırılma gölgelendiricisi)
    'kaya': '#4c525e',       # ıslak arduvaz
    'yosun': '#5c7a4a',
    'yaprak': '#4f7d58',     # süsen yaprağı
    'yaprak_acik': '#86a96a',
    'tac': '#ffffff',        # süsen taç yaprağı (örnek rengiyle boyanır)
    'tac_goz': '#ffd76a',
    'uzak': '#7f8aa3',
}
GLASS = {'cam'}


def M(name, rough=0.7, metal=0.0):
    return mat(name, PAL[name], metal=metal, rough=0.08 if name in GLASS else rough)


def start(direction=(0.5, -1.0, 0.25), dist=2.4):
    reset()
    dtmodel.PREVIEW_DIR_VEC = direction
    dtmodel.PREVIEW_DIST = dist


def spectrum(t):
    """0..1 → yumuşak, soluk tayf rengi (kırmızı → mor); cam boyası için beyaza yakın."""
    def g(c, w):
        return math.exp(-((t - c) / w) ** 2)
    r, gr, b = g(0.08, 0.3) + 0.35 * g(1.0, 0.16), g(0.42, 0.26), g(0.82, 0.28)
    m = max(r, gr, b)
    return tuple(0.62 + 0.38 * c / m for c in (r, gr, b))


def loft(bm, rings, mi=0, caps=True):
    """Halkaları (nokta listeleri) dörtgenlerle örer."""
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(rings[0])
    for A, B in zip(vs, vs[1:]):
        for k in range(n):
            j = (k + 1) % n
            bm.faces.new((A[k], A[j], B[j], B[k])).material_index = mi
    if caps:
        bm.faces.new(list(reversed(vs[0]))).material_index = mi
        bm.faces.new(vs[-1]).material_index = mi
    return vs


# (radyal, derinlik) kesit: önde ve arkada sırtı olan, asimetrik kesme cam
CUT = [(-0.5, 0.0), (-0.36, -0.34), (0.05, -0.5), (0.4, -0.36), (0.5, 0.0), (0.4, 0.36), (0.05, 0.5), (-0.36, 0.34)]


def gem(bm, path, w, d, cut=CUT, mi=0, crown=((0, 0.66), (0.13, 0.98), (0.5, 1.07), (0.87, 0.98), (1, 0.66))):
    """Bir yol parçası boyunca iki ucu taçlı kesme cam. path(u) -> (merkez, radyal yön); w, d: boyut."""
    rings = []
    for u, s in crown:
        c, n = path(u)
        rings.append([c + n * a * w * s + V((0, 1, 0)) * b * d * s for a, b in cut])
    loft(bm, rings, mi)


def slab(bm, pts, y0, y1, mi=0):
    """XZ çokgenini y0..y1 arasında kalınlaştırır."""
    loft(bm, [[V((x, y0, z)) for x, z in pts], [V((x, y1, z)) for x, z in pts]], mi)


def block(bm, c, s, mi=0, taper=0.0):
    x, y, z = c
    a, b, h = s[0] / 2, s[1] / 2, s[2]
    k = 1 - taper
    q = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    loft(bm, [[V((x + i * a, y + j * b, z)) for i, j in q], [V((x + i * a * k, y + j * b * k, z + h)) for i, j in q]], mi)


def make(name, bm, mats, bevel=0.0, smooth=False, angle=35, seg=2):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = _obj(name, bm, mats, smooth=smooth, angle=angle)
    if bevel:
        m = o.modifiers.new('bevel', 'BEVEL')
        m.width, m.segments, m.limit_method, m.harden_normals = bevel, seg, 'ANGLE', True
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def weather(o, h=5.0):
    """Taşta ıslaklık: dibe doğru koyulaşma ve yağmur izleri."""
    def f(p, n, slot):
        wet = max(0.0, 1 - max(p.z, 0) / h)
        s = 0.5 + 0.5 * noise.noise(V((p.x * 1.7, p.y * 1.7, p.z * 0.22)))
        k = 1 - 0.38 * wet ** 1.4 - 0.2 * s
        return (k * 0.97, k * 0.985, k)
    tint(o, f)


def done(budget, ao=None, lods=False):
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH':
            mn = [min((o.matrix_world @ v.co)[i] for v in o.data.vertices) for i in range(3)]
            mx = [max((o.matrix_world @ v.co)[i] for v in o.data.vertices) for i in range(3)]
            print('[model] parça', o.name, [round(v, 1) for v in mn], [round(v, 1) for v in mx])
    finish(budget=budget, lods=lods, ao={'skip': GLASS, 'strength': 0.7, 'rays': 24, **(ao or {})})

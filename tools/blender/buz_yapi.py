"""Kristal Buzul yapı modelleri: buzdağı, serak kümesi, buz kemeri, donmuş şelale (models/buz_*.py sarmalayıcıları).

Buz kütleleri yarı uzay kesişimiyle kurulur (geniş, düz kırılma yüzleri, keskin ayrıtlar); kar ayrı, yumuşak
gölgeli geometridir. Malzeme bölgeleri yüz normaline ve yüksekliğe göre büyük, bitişik parçalar halinde atanır.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

import dtmodel
from buz_ortak import M, _obj
from dtmodel import finish, reset

SLOTS = ['kar', 'kar_golge', 'buz_acik', 'buz', 'buz_derin', 'kaya', 'kaya_acik']
KAR, GOLGE, ACIK, BUZ, DERIN, KAYA, KAYA_A = range(7)
V = Vector
LIGHT = V((-0.75, -0.55, 0.36)).normalized()


def _start():
    reset()
    dtmodel.PREVIEW_DIR_VEC = (0.55, -1.0, 0.18)
    dtmodel.PREVIEW_DIST = 2.3


def _mats():
    return [M(n, 0.9 if n.startswith(('kar', 'kaya')) else 0.38) for n in SLOTS]


# ----------------------------------------------------------------------------- yarı uzay katıları
def _box_faces(c, s):
    x0, y0, z0 = (c[i] - s[i] / 2 for i in range(3))
    x1, y1, z1 = (c[i] + s[i] / 2 for i in range(3))
    p = [V((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    return [[p[i] for i in f] for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5))]


def _split(poly, n, d):
    """Çokgeni n·p = d düzlemiyle ikiye böler: (iç, dış, kesişim noktaları)."""
    ins, out, cut = [], [], []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        da, db = n.dot(a) - d, n.dot(b) - d
        if da <= 1e-6:
            ins.append(a)
        if da >= -1e-6:
            out.append(a)
        if abs(da) <= 1e-6:
            cut.append(a)
        if (da > 1e-6 and db < -1e-6) or (da < -1e-6 and db > 1e-6):
            q = a.lerp(b, da / (da - db))
            ins.append(q)
            out.append(q)
            cut.append(q)
    return ins, out, cut


def clip(faces, n, point):
    """Dışbükey katıdan düzlemin n tarafını keser ve kapağı örer."""
    n = V(n).normalized()
    d = n.dot(V(point))
    res, pts = [], []
    for f in faces:
        ins, out, cut = _split(f, n, d)
        if len(ins) >= 3 and len(out) != len(f) or (len(ins) >= 3 and any(n.dot(p) < d - 1e-6 for p in ins)):
            res.append(ins)
        pts += cut
    uniq = []
    for p in pts:
        if all((p - q).length > 1e-4 for q in uniq):
            uniq.append(p)
    changed = any(n.dot(p) > d + 1e-6 for f in faces for p in f)
    if changed and len(uniq) >= 3:
        c = sum(uniq, V()) / len(uniq)
        u = (uniq[0] - c).normalized()
        w = n.cross(u)
        uniq.sort(key=lambda p: math.atan2((p - c).dot(w), (p - c).dot(u)))
        res.append(uniq)
    return res


def fnormal(f):
    n = V()
    for i, a in enumerate(f):
        b = f[(i + 1) % len(f)]
        n += V(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
    return n.normalized()


def ice_rule(band):
    def rule(n, c):
        if c.z < band or n.z < -0.2:
            return DERIN
        if n.z > 0.45 or n.dot(LIGHT) > 0.66:
            return ACIK
        return BUZ
    return rule


def rock_rule(n, c):
    return KAYA_A if n.z > 0.45 else KAYA


def emit(bm, faces, rule, band=None, xf=None):
    """Katıyı bm'ye ekler (köşeler kaynaklı). band: bu yükseklikte yüzler bölünür (dip şeridi)."""
    cache = {}

    def vert(p):
        k = (round(p.x, 3), round(p.y, 3), round(p.z, 3))
        if k not in cache:
            cache[k] = bm.verts.new(p)
        return cache[k]

    if xf:
        faces = [[xf @ p for p in f] for f in faces]
    polys = []
    for f in faces:
        if band is None:
            polys.append(f)
            continue
        ins, out, _ = _split(f, V((0, 0, 1)), band)
        for q in (ins, out):
            if len(q) >= 3 and max(abs(p.z - band) for p in q) > 1e-4:
                polys.append(q)
    for f in polys:
        vs = []
        for p in f:
            v = vert(p)
            if v not in vs:
                vs.append(v)
        if len(vs) < 3:
            continue
        try:
            nf = bm.faces.new(vs)
        except ValueError:
            continue
        nf.material_index = rule(fnormal(f), sum(f, V()) / len(f))


def slab(cx, cy, w, d, h, seed, z0=-0.9, lean=(0.0, 0.0), tilt=0.12, corners=0.34, chips=3, under=True):
    """Kırılmış buz/kaya bloğu: kutu + kesik köşeler + eğik tepe + tepe pahları + dipte oyuk."""
    r = random.Random(seed)
    f = _box_faces((cx, cy, (z0 + h * 1.15) / 2), (w * 1.12, d * 1.12, h * 1.15 - z0))
    hw, hd = w / 2, d / 2
    # dört yan: hafif eğik, simetrisiz düzlemler
    for a, e in ((0, hw), (math.pi / 2, hd), (math.pi, hw), (-math.pi / 2, hd)):
        aa = a + r.uniform(-0.22, 0.22)
        nz = r.uniform(-0.04, 0.2)
        f = clip(f, (math.cos(aa), math.sin(aa), nz), (cx + math.cos(a) * e, cy + math.sin(a) * e, h * 0.45))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2 + r.uniform(-0.3, 0.3)
        e = math.hypot(hw * math.cos(a), hd * math.sin(a)) * (1 + corners * 0.5 - corners * r.uniform(0.4, 1.0))
        f = clip(f, (math.cos(a), math.sin(a), r.uniform(-0.1, 0.25)), (cx + math.cos(a) * e, cy + math.sin(a) * e, h * 0.5))
    ta = r.uniform(0, 6.28)
    f = clip(f, (math.cos(ta) * tilt, math.sin(ta) * tilt, 1), (cx, cy, h))
    for k in range(chips):
        a = r.uniform(0, 6.28) if k else r.uniform(-2.3, -0.8)
        e = math.hypot(hw * math.cos(a), hd * math.sin(a))
        f = clip(f, (math.cos(a), math.sin(a), r.uniform(0.6, 1.3)),
                 (cx + math.cos(a) * e * 0.8, cy + math.sin(a) * e * 0.8, h * r.uniform(0.82, 0.93)))
    if under:
        for a, e in ((-math.pi / 2, hd), (0, hw), (math.pi, hw)):
            aa = a + r.uniform(-0.25, 0.25)
            f = clip(f, (math.cos(aa), math.sin(aa), -0.75),
                     (cx + math.cos(a) * e * 0.98, cy + math.sin(a) * e * 0.98, min(h * 0.2, 2.2)))
    if lean != (0.0, 0.0):
        f = [[V((p.x + lean[0] * max(p.z, 0), p.y + lean[1] * max(p.z, 0), p.z)) for p in q] for q in f]
    return f


def top_outline(faces, minz=0.82):
    """En geniş yukarı bakan yüzün (normal, çokgen) bilgisi."""
    def area(f):
        return sum(((f[i] - f[0]).cross(f[i + 1] - f[0])).length for i in range(1, len(f) - 1))
    tops = [f for f in faces if fnormal(f).z > minz]
    return max(tops, key=area) if tops else None


# ----------------------------------------------------------------------------- kar, sarkıt, etek
def snow_cap(bm, poly, th=0.5, n=16, seed=0, over=0.22, mi=KAR):
    """Tepe çokgeninin üstüne yuvarlak kenarlı, taşkın kar örtüsü (kapalı kabuk)."""
    r = random.Random(seed)
    nrm = fnormal(poly)
    c = sum(poly, V()) / len(poly)
    per = [(poly[(i + 1) % len(poly)] - p).length for i, p in enumerate(poly)]
    total = sum(per)
    pts = []
    for k in range(n):
        s = total * k / n
        i = 0
        while s > per[i]:
            s -= per[i]
            i += 1
        pts.append(poly[i].lerp(poly[(i + 1) % len(poly)], s / per[i]))
    pts = [(pts[i - 1] + pts[i] * 2 + pts[(i + 1) % n]) / 4 for i in range(n)]

    def plane_z(p):
        return c.z - (nrm.x * (p.x - c.x) + nrm.y * (p.y - c.y)) / nrm.z

    size = sum((p - c).length for p in pts) / n
    th = min(th, size * 0.55)
    # (yatay ölçek, taşma, yükseklik)
    rings = [(0.9, 0, -0.18), (1.0, over * 0.8, -0.2), (1.0, over, 0.3), (0.93, over * 0.5, 0.78), (0.66, 0, 1.0), (0.32, 0, 1.12)]
    lobes = [r.uniform(0.6, 1.25) for _ in range(n)]
    lobes = [(lobes[i - 1] + lobes[i] + lobes[(i + 1) % n]) / 3 for i in range(n)]
    verts = []
    for ri, (s, o, hz) in enumerate(rings):
        ring = []
        for k, p in enumerate(pts):
            d = V((p.x - c.x, p.y - c.y, 0))
            q = V((c.x, c.y, 0)) + d * s + d.normalized() * o * lobes[k]
            z = plane_z(q) + th * hz * (lobes[k] if ri in (1, 4) else 1)
            if ri == 1:
                z -= th * 0.35 * max(0.0, lobes[k] - 0.95) * 2   # sarkan kar dilleri
            ring.append(bm.verts.new((q.x, q.y, z)))
        verts.append(ring)
    for i in range(len(verts) - 1):
        A, B = verts[i], verts[i + 1]
        for k in range(n):
            j = (k + 1) % n
            bm.faces.new((A[k], A[j], B[j], B[k])).material_index = mi
    top = bm.verts.new((c.x, c.y, c.z + th * 1.18))
    bot = bm.verts.new((c.x, c.y, c.z - th * 0.3))
    for k in range(n):
        j = (k + 1) % n
        bm.faces.new((verts[-1][k], verts[-1][j], top)).material_index = mi
        bm.faces.new((verts[0][j], verts[0][k], bot)).material_index = mi


def apron(bm, cx, cy, rx, ry, h, seed=0, n=32):
    """Dipte kar eteği: kenarı zeminin altına inen yumuşak tümsek."""
    off = V((seed * 3.1, seed * 1.7, 0.4))
    rings = []
    for fr, hz in ((0.4, h * 0.95), (0.68, h * 0.8), (0.86, h * 0.34), (1.0, -0.35)):
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n
            d = V((math.cos(a), math.sin(a), 0))
            s = 1 + 0.14 * noise.noise(d * 1.8 + off)
            z = hz * (1 + 0.45 * noise.noise(d * 2.6 + off * 2)) if hz > 0 else hz
            ring.append(bm.verts.new((cx + d.x * rx * fr * s, cy + d.y * ry * fr * s, z)))
        rings.append(ring)
    c = bm.verts.new((cx, cy, h))
    for k in range(n):
        j = (k + 1) % n
        bm.faces.new((rings[0][k], rings[0][j], c)).material_index = KAR
        for i in range(len(rings) - 1):
            bm.faces.new((rings[i][k], rings[i + 1][k], rings[i + 1][j], rings[i][j])).material_index = KAR


def icicle(bm, top, length, r, seed=0, mi=ACIK, sides=5, profile=((0.0, 1.0), (0.3, 0.62), (0.65, 0.34))):
    rnd = random.Random(seed)
    x, y, z = top
    a0 = rnd.uniform(0, 6.28)
    jx, jy = rnd.uniform(-0.06, 0.06), rnd.uniform(-0.06, 0.06)
    rings = []
    for t, s in profile:
        rings.append([bm.verts.new((x + jx * t * length + r * s * math.cos(a0 + 6.2832 * k / sides),
                                    y + jy * t * length + r * s * math.sin(a0 + 6.2832 * k / sides),
                                    z - length * t)) for k in range(sides)])
    tip = bm.verts.new((x + jx * length, y + jy * length, z - length))
    bm.faces.new(rings[0]).material_index = mi
    for i in range(len(profile) - 1):
        for k in range(sides):
            j = (k + 1) % sides
            bm.faces.new((rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j])).material_index = mi
    for k in range(sides):
        j = (k + 1) % sides
        bm.faces.new((rings[-1][j], rings[-1][k], tip)).material_index = mi


def make(name, bm, angle=35):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _obj(name, bm, _mats(), angle=angle)


def done(budget, lods=False):
    """Sınır, yuva, üçgen ve normal denetimi; sonra dışa aktarım."""
    mn, mx = V((1e9,) * 3), V((-1e9,) * 3)
    used, tris = set(), 0
    for o in bpy.context.scene.objects:
        me = o.data
        for v in me.vertices:
            mn = V(map(min, mn, v.co))
            mx = V(map(max, mx, v.co))
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        vol = sum(me.vertices[t.vertices[0]].co.dot(me.vertices[t.vertices[1]].co.cross(me.vertices[t.vertices[2]].co))
                  for t in me.loop_triangles) / 6
        if o.name.startswith('etek'):
            assert sum(p.normal.z * p.area for p in me.polygons) > 0, o.name + ': etek normalleri aşağı'
        elif o.name.startswith('perde'):
            assert sum(p.normal.y * p.area for p in me.polygons) < 0, o.name + ': perde normalleri arkaya'
        else:
            assert vol > 0, f'{o.name}: ters normal (hacim {vol:.1f})'
        used |= {me.materials[p.material_index].name for p in me.polygons}
    print(f'[model] bilgi tris={tris} slots={sorted(used)} x=({mn.x:.2f},{mx.x:.2f}) y=({mn.y:.2f},{mx.y:.2f}) z=({mn.z:.2f},{mx.z:.2f})')
    finish(budget=budget, lods=lods)


# ----------------------------------------------------------------------------- buzdağı
def dagi():
    _start()
    ice, snow, et = bmesh.new(), bmesh.new(), bmesh.new()
    rule = ice_rule(0.9)
    # (x, y, w, d, h, tohum, eğim_x, tepe eğimi, kar kalınlığı)
    blocks = [
        (-3.5, 0.8, 5.6, 6.8, 10.0, 3, -0.13, 0.3, 0.65),   # yatık yüksek payanda
        (-2.7, -1.8, 3.8, 3.6, 6.0, 8, -0.08, 0.22, 0.65),
        (-5.8, -0.4, 3.6, 6.0, 4.6, 5, -0.03, 0.14, 0.65),
        (2.9, 0.8, 5.0, 7.4, 5.6, 11, 0.0, 0.04, 0.65),     # alçak masa omuz
        (5.7, -0.2, 3.6, 6.6, 4.9, 17, 0.01, 0.05, 0.55),
        (3.1, -2.4, 4.8, 3.4, 3.1, 14, 0.0, 0.06, 0.55),
    ]
    for x, y, w, d, h, s, lx, tilt, th in blocks:
        f = slab(x, y, w, d, h, s, lean=(lx, 0.0), tilt=tilt, chips=2, corners=0.3)
        emit(ice, f, rule, band=0.9)
        top = top_outline(f, 0.78)
        if top:
            snow_cap(snow, top, th=th, n=15, seed=s, over=0.26)
    # yarığın dibi: koyu çekirdek; altta iki kütleyi birleştiren raf
    emit(ice, slab(0.1, 0.4, 2.6, 5.0, 4.6, 23, tilt=0.3, chips=1, under=False), lambda n, c: DERIN)
    shelf = slab(-0.4, -0.7, 12.6, 6.0, 1.9, 29, tilt=0.06, chips=3, corners=0.5, under=False)
    emit(ice, shelf, ice_rule(0.9), band=0.9)
    # dibe düşmüş bloklar
    for i, (x, y, s) in enumerate(((-4.8, -4.8, 1.7), (0.3, -4.5, 1.25), (1.9, -5.2, 0.8), (6.3, -4.0, 1.5))):
        f = slab(0, 0, s * 1.3, s, s * 0.8, 40 + i, z0=-s * 0.6, tilt=0.25, chips=2, under=False)
        xf = Matrix.Translation((x, y, 0.0 if s > 1.4 else s * 0.35)) @ Matrix.Rotation(0.7 * i + 0.4, 4, 'Z') @ Matrix.Rotation((-1) ** i * 0.28, 4, 'Y')
        emit(ice, f, ice_rule(0.2), xf=xf)
    apron(et, 0.0, -0.3, 8.8, 6.6, 0.85, seed=2, n=30)
    make('buz', ice)
    make('kar', snow, angle=75)
    make('etek', et, angle=80)
    done(2400, lods=True)


# ----------------------------------------------------------------------------- serak kümesi
def _blade(ice, snow, cx, cy, h, w, th, yaw, lean, seed, shoulder=None):
    """Yassı, rüzgâr oymalı buz bıçağı: içbükey daralan geniş yüzler, küt ve kırık sırt."""
    r = random.Random(seed)
    ca, sa = math.cos(yaw), math.sin(yaw)
    base = [(1.0, 0.0), (0.45, 0.9), (-0.55, 0.95), (-1.0, 0.1), (-0.6, -0.8), (0.1, -0.7), (0.65, -0.95)]
    n = len(base)
    jit = [r.uniform(0.86, 1.12) for _ in range(n)]
    # (yükseklik oranı, genişlik, kalınlık)
    st = r.uniform(0.44, 0.56)
    levels = [(-0.06, 1.22, 1.15), (0.13, 0.92, 0.92), (st, 0.7, 0.7), (st + 0.035, 0.56, 0.62), (0.77, 0.55, 0.5), (1.0, 0.44, 0.3)]
    rings = []
    for li, (t, su, sv) in enumerate(levels):
        ring = []
        off = lean * h * max(t, 0) ** 1.6
        for k, (u, v) in enumerate(base):
            tw = 1 + 0.09 * math.sin(li * 2.2 + k * 1.9 + seed)
            uu = u * w / 2 * su * jit[k] * tw
            vv = v * th / 2 * sv * jit[(k + 3) % n] * tw
            if li in (1, 2, 4):
                uu *= r.uniform(0.86, 1.14)
                vv *= r.uniform(0.86, 1.14)
            if li == 3 and k in (2, 3, 4):   # basamak yalnız bir yanda: öbür yan düz devam eder
                uu *= 1.0
            elif li == 3:
                uu *= 1.14
            z = h * t
            if li in (2, 3):
                z += h * 0.07 * u          # eğik basamak
            if li == len(levels) - 1:      # eğik, kırık sırt
                z += h * (-0.085 * u - 0.035) + h * (0.035 if k in (2, 6) else -0.02) * r.uniform(0.3, 1.2)
            ring.append(V((cx + (uu + off) * ca - vv * sa, cy + (uu + off) * sa + vv * ca, z)))
        rings.append(ring)
    rule = ice_rule(h * 0.07)
    # malzeme sütun boyunca tek: büyük, bitişik bölgeler
    col = []
    for k in range(n):
        j = (k + 1) % n
        nrm = sum((fnormal([A[k], A[j], B[j], B[k]]) for A, B in zip(rings[1:], rings[2:])), V()).normalized()
        col.append(rule(nrm, V((0, 0, h))))
    cache = {}

    def add(pts, m):
        vs = []
        for p in pts:
            key = (round(p.x, 3), round(p.y, 3), round(p.z, 3))
            if key not in cache:
                cache[key] = ice.verts.new(p)
            vs.append(cache[key])
        ice.faces.new(vs).material_index = m

    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        for k in range(n):
            j = (k + 1) % n
            m = DERIN if i == 0 or (k == 4 and i <= 1) else col[k]
            add((A[k], A[j], B[j]), m)
            add((A[k], B[j], B[k]), DERIN if k == 4 and i == 2 else m)
    add(list(reversed(rings[0])), DERIN)
    top = sum(rings[-1], V()) / n + V((0, 0, h * 0.008))
    for k in range(n):
        add((rings[-1][k], rings[-1][(k + 1) % n], top), ACIK)
    # sırtın üstünde kar
    crest = [V((p.x, p.y, p.z - 0.05)) for p in rings[-1]]
    snow_cap(snow, crest, th=0.6, n=9, seed=seed, over=0.18)
    if shoulder:
        # bıçağa yapışık alçak omuz: üstünde kar tutan basamak
        du, hh = shoulder
        f = slab(cx + du * ca - 0.55 * sa * 0, cy - th * 0.3, w * 0.5, th * 0.85, hh, seed + 50,
                 lean=(lean * 0.5 * ca, lean * 0.5 * sa), tilt=0.14, chips=0, corners=0.15, under=False)
        emit(ice, f, ice_rule(h * 0.07))
        snow_cap(snow, top_outline(f, 0.75), th=0.9, n=9, seed=seed + 2, over=0.2)


def serak():
    _start()
    ice, snow, et = bmesh.new(), bmesh.new(), bmesh.new()
    #          x     y    yükseklik genişlik kalınlık yaw  yatıklık
    _blade(ice, snow, -1.4, 0.9, 19.0, 5.0, 3.1, 0.12, 0.12, 4, shoulder=(1.8, 9.0))
    _blade(ice, snow, 2.9, -0.3, 14.0, 4.6, 2.8, -0.22, 0.14, 9, shoulder=(1.7, 6.0))
    _blade(ice, snow, -5.0, -0.5, 10.0, 4.0, 2.5, 0.38, 0.13, 12)
    _blade(ice, snow, 0.0, -2.2, 7.0, 3.5, 2.1, -0.05, 0.11, 21)
    # ortak kaide: kırık bloklar + kar tümseği
    for i, (x, y, w, d, h) in enumerate(((-2.8, -1.5, 3.8, 2.8, 2.0), (0.8, 0.9, 6.6, 3.6, 2.6), (4.2, -1.7, 2.6, 2.2, 1.6))):
        f = slab(x, y, w, d, h, 60 + i, tilt=0.2, chips=1, under=False)
        emit(ice, f, ice_rule(0.7), band=0.7)
        if i != 1:
            snow_cap(snow, top_outline(f, 0.7), th=0.45, n=9, seed=i)
    apron(et, -0.3, -0.3, 8.0, 4.8, 1.0, seed=5, n=22)
    make('buz', ice)
    make('kar', snow, angle=75)
    make('etek', et, angle=80)
    done(1800)


# ----------------------------------------------------------------------------- buz kemeri
def _polyline(pts):
    L = [0.0]
    for a, b in zip(pts, pts[1:]):
        L.append(L[-1] + math.dist(a, b))
    return [v / L[-1] for v in L]


def _interp(s, ss, vals):
    for i in range(len(ss) - 1):
        if s <= ss[i + 1] + 1e-9:
            t = (s - ss[i]) / (ss[i + 1] - ss[i])
            return vals[i] + (vals[i + 1] - vals[i]) * t
    return vals[-1]


def _inner(t):
    """İç tonoz: süperelips (x, z), t: 0 sol ayak → 1 sağ ayak. Dişler yalnız dışa doğru eklenir."""
    a = math.pi * (1 - t)
    c, s = math.cos(a), math.sin(a)
    half = 11.9 if c < 0 else 11.3
    x = math.copysign(abs(c) ** (2 / 3) * half, c)
    z = 14.0 * max(s, 0) ** (2 / 3)
    d = V((x, z - 5.0)).normalized()
    sc = 0.55 * abs(math.sin(t * math.pi * 7.5 + 0.4)) + 0.25 * abs(math.sin(t * math.pi * 17 + 1.0))
    return x + d.x * sc, z + d.y * sc


def kemer():
    _start()
    ice, snow, et = bmesh.new(), bmesh.new(), bmesh.new()
    rnd = random.Random(7)
    # dış profil kırık noktaları (x, z), ön ve arka derinlik
    outer = [(-20.6, -1.0), (-19.6, 6.5), (-20.2, 9.0), (-16.6, 15.6), (-11.4, 18.3), (-5.0, 16.8),
             (1.5, 17.6), (7.0, 16.2), (12.6, 17.0), (17.4, 12.6), (17.8, 8.0), (20.0, 5.0), (19.6, -1.0)]
    yf = [-3.6, -2.7, -3.5, -2.6, -3.4, -2.2, -3.0, -2.3, -3.3, -2.5, -3.6, -2.8, -3.4]
    yb = [3.2, 2.8, 3.4, 2.6, 3.0, 2.4, 2.9, 2.2, 3.2, 2.6, 3.3, 2.9, 3.0]
    ss = _polyline(outer)
    crev = [0.215, 0.60, 0.80]
    st = sorted(set([round(i / 26, 4) for i in range(27)] + [round(s, 4) for s in ss]
                    + [round(c + o, 4) for c in crev for o in (-0.018, 0, 0.018)]))
    st = [s for i, s in enumerate(st) if i == 0 or s - st[i - 1] > 0.008]
    secs, meta = [], []
    for s in st:
        ix, iz = _inner(s)
        if s <= 0:
            iz = -1.0
        if s >= 1:
            iz = -1.0
        ox, oz = _interp(s, ss, [p[0] for p in outer]), _interp(s, ss, [p[1] for p in outer])
        front, back = _interp(s, ss, yf), _interp(s, ss, yb)
        notch = any(abs(s - c) < 0.008 for c in crev)
        lipf = -2.2 - 0.5 * abs(math.sin(s * 23))
        lipb = 2.1 + 0.4 * abs(math.sin(s * 19 + 1))
        I, O = V((ix, 0, iz)), V((ox, 0, oz))
        out = (O - I).normalized()
        depth = 0.55 if notch else 1.0
        fm = _interp(s, ss, [0.5, 0.66, 0.4, 0.68, 0.45, 0.7, 0.38, 0.62, 0.42, 0.68, 0.36, 0.62, 0.5])
        sec = [
            I + V((0, lipf, 0)),
            I + out * 0.75 + V((0, -0.2, 0)),
            I + V((0, lipb, 0)),
            I.lerp(O, 0.5) + V((0, back, 0)),
            O + V((0, back * 0.68, 0)),
            O + V((0, front * 0.68 * (0.8 if notch else 1), 0)),
            I.lerp(O, fm) + V((0, front * depth, 0)),
        ]
        secs.append(sec)
        meta.append((s, notch, I, O, front, back))
    n = 7
    rings = [[ice.verts.new(p) for p in sec] for sec in secs]
    rule = ice_rule(1.2)
    groups = {}
    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        near = meta[i][1] or meta[i + 1][1]
        mid = (meta[i][0] + meta[i + 1][0]) / 2
        seg = sum(1 for q in ss if q < mid)
        for k in range(n):
            j = (k + 1) % n
            quad = [A[k], B[k], B[j], A[j]]
            for tri in ((quad[0], quad[1], quad[2]), (quad[0], quad[2], quad[3])):
                f = ice.faces.new(tri)
                if k in (0, 1):
                    f.material_index = BUZ if k == 0 else DERIN
                elif near and k in (5, 6):
                    f.material_index = DERIN
                else:
                    groups.setdefault((k, seg), []).append(f)
    for ring, flip in ((rings[0], False), (rings[-1], True)):
        ice.faces.new(list(reversed(ring)) if flip else ring).material_index = DERIN
    bmesh.ops.recalc_face_normals(ice, faces=ice.faces)
    ice.normal_update()
    # kırık noktaları arasındaki her panel tek malzeme (yama yama boyanmasın)
    for faces in groups.values():
        nrm = sum((f.normal * f.calc_area() for f in faces), V()).normalized()
        m = rule(nrm, V((0, 0, 10)))
        for f in faces:
            f.material_index = m
    # ayakların dışındaki kırık payandalar
    for i, (x, y, w, d, h) in enumerate(((-17.8, -2.0, 5.0, 4.4, 11.0), (-18.6, 1.4, 4.6, 4.4, 14.2), (-14.8, -2.8, 3.8, 3.0, 6.2),
                                         (17.4, -1.8, 4.8, 4.4, 8.6), (18.0, 1.4, 4.4, 4.6, 12.0), (14.6, -2.9, 3.4, 2.8, 4.6))):
        f = slab(x, y, w, d, h, 80 + i, tilt=0.22, chips=2)
        emit(ice, f, rule, band=1.2)
        snow_cap(snow, top_outline(f, 0.75), th=0.7, n=14, seed=i)
    # açıklık üstündeki kalın kar
    sec_snow = []
    top = [m for m in meta if 0.25 <= m[0] <= 0.795]
    for i, (s, notch, I, O, front, back) in enumerate(top):
        e = min(i, len(top) - 1 - i)
        t = (0.25, 0.65, 0.9, 1.0)[min(e, 3)] * (1.0 + 0.75 * noise.noise(V((s * 11, 0.3, 0))))
        f0, b0 = front * 0.68 - 0.45, back * 0.68 + 0.45
        lob = 0.35 * noise.noise(V((s * 16, 2.0, 0)))
        prof = [(f0 + 0.2, -0.2), (f0 - lob * 0.5, 0.15 - lob), (f0 + 0.35, 0.75 * t), (front * 0.2, 1.4 * t),
                (back * 0.35, 1.25 * t), (b0 - 0.3, 0.8 * t), (b0, 0.1), (b0 - 0.3, -0.3), (0.0, -0.5)]
        sec_snow.append([snow.verts.new((O.x, y, O.z + z)) for y, z in prof])
    for A, B in zip(sec_snow, sec_snow[1:]):
        for k in range(len(A)):
            j = (k + 1) % len(A)
            snow.faces.new((A[k], B[k], B[j], A[j])).material_index = KAR
    snow.faces.new(sec_snow[0]).material_index = KAR
    snow.faces.new(list(reversed(sec_snow[-1]))).material_index = KAR
    # sarkıtlar: ön ve arka dudak boyunca kümeler
    seed = 0
    for side in (0, 2):
        for centre in (0.21, 0.29, 0.37, 0.46, 0.55, 0.64, 0.71, 0.78):
            c = centre + rnd.uniform(-0.03, 0.03)
            big = rnd.uniform(1.8, 4.2)
            for q in range(rnd.randint(5, 8)):
                s = c + (q - 3) * 0.009 + rnd.uniform(-0.003, 0.003)
                ix, iz = _inner(s)
                lip = -2.2 - 0.5 * abs(math.sin(s * 23)) if side == 0 else 2.1 + 0.4 * abs(math.sin(s * 19 + 1))
                y = lip + (0.25 if side == 0 else -0.25)
                r = rnd.uniform(0.2, 0.46)
                length = big * math.exp(-((q - 3) / 2.6) ** 2) * rnd.uniform(0.45, 1.1)
                z = iz + 0.3
                if abs(ix) - r - 0.25 < 9.0:
                    length = min(length, z - 10.65)
                if length < 0.3:
                    continue
                seed += 1
                icicle(ice, (ix, y, z), length, r, seed=seed, mi=ACIK if seed % 5 else BUZ)
    for sx, rx in ((-1, 6.0), (1, 5.6)):
        apron(et, sx * 16.6, -0.2, rx, 5.2, 1.3, seed=3 + sx, n=28)
    objs = [_obj('buz', ice, _mats(), angle=25), make('kar', snow, angle=70), make('etek', et, angle=80)]
    # koridor kuralı: köşeler ve üçgen kenarları/iç noktaları
    for o in objs:
        me = o.data
        me.calc_loop_triangles()
        for t in me.loop_triangles:
            a, b, c = (me.vertices[i].co for i in t.vertices)
            for i in range(9):
                for j in range(9 - i):
                    p = a + (b - a) * (i / 8) + (c - a) * (j / 8)
                    if abs(p.x) < 9.0 and p.z < 10.5:
                        raise RuntimeError(f'koridor ihlali: {o.name} {tuple(round(v, 2) for v in p)}')
    print('[model] koridor denetimi temiz')
    done(6500)


# ----------------------------------------------------------------------------- donmuş şelale
def _smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# taban profili (y, z): plato → dudak → düşüş → iki çıkıntı (gizli basamak) → yuvarlak buz konisi
_FALL = [(3.5, 14.2), (1.9, 16.0), (0.3, 15.95), (-0.45, 15.45), (-0.72, 14.6), (-0.76, 14.1), (-0.78, 13.6), (-0.82, 12.5),
         (-0.87, 11.4), (-0.92, 10.5), (-0.98, 9.7), (-1.04, 8.9), (-1.1, 8.1), (-1.18, 7.2), (-1.28, 6.3),
         (-1.4, 5.4), (-1.5, 4.6), (-1.6, 3.8), (-1.75, 3.0), (-2.0, 2.3), (-2.55, 1.55), (-3.3, 0.8), (-4.0, 0.15), (-4.4, -0.5)]


def _bulges(u, z):
    """Gizli basamaklar: yüksekliği ve derinliği sütundan sütuna değişen, altı keskin, üstü yumuşak şişkinlikler."""
    out, apex = 0.0, []
    for z0, amp, seed in ((9.6, 1.2, 2.3), (4.6, 1.1, 8.1)):
        c = z0 + 2.6 * noise.noise(V((u * 4.3, seed, 0.5)))
        a = amp * (0.75 + 0.9 * noise.noise(V((u * 6.1, seed, 3.5))))
        out += max(0.15, a) * math.exp(-((z - c) / (1.7 if z > c else 0.45)) ** 2)
        out -= 0.5 * math.exp(-((z - c + 1.35) / 0.75) ** 2)      # altı oyuk: sarkıtlar boşta sarkar
        apex.append(c)
    out += 0.7 * math.exp(-((z - 14.55) / (0.7 if z > 14.55 else 0.35)) ** 2)   # tepe dudağı
    out -= 0.25 * math.exp(-((z - 13.4) / 0.7) ** 2)
    return out, apex


def _sheet(bm, ncol=56, seed=5):
    """Tek parça donmuş şelale: ızgara, taban profili + tam boy yuvarlak sırtlar. Dönen: köşe ızgarası."""
    r = random.Random(seed)
    nrow = len(_FALL)
    # sırtlar: (konum u, yarı genişlik m, yükseklik m, kayma, faz, başlangıç, bitiş)
    pipes = []
    widths = [0.4, 0.78, 0.36, 0.45, 0.95, 0.36, 0.5, 0.68, 0.36, 0.8, 0.36, 0.5]
    pos = 0.0
    total = sum(widths)
    for i, w in enumerate(widths):
        u = 0.05 + 0.9 * (pos + w / 2) / total + r.uniform(-0.012, 0.012)
        pos += w
        amp = 0.3 + 0.7 * (w - 0.36) / 0.69 * r.uniform(0.8, 1.15)
        pipes.append((u, w, min(0.95, amp), r.uniform(0.004, 0.012), r.uniform(0, 6.28), -1.0, 2.0))
    # ayrılan / katılan kollar
    pipes.append((pipes[1][0] + 0.055, 0.36, 0.55, 0.012, 1.0, 0.42, 2.0))
    pipes.append((pipes[7][0] - 0.06, 0.34, 0.5, 0.012, 4.0, -1.0, 0.5))
    pipes.append((pipes[9][0] + 0.06, 0.4, 0.55, 0.012, 2.0, 0.62, 2.0))

    def ridge(u, t, width):
        k, acc = 9.0, 0.0
        for u0, w, amp, drift, ph, a, b in pipes:
            c = u0 + drift * math.sin(t * 5.0 + ph)
            d = abs(u - c) * width / (w * (1 + 0.3 * t))
            h = 0.0
            if d < 1:
                h = amp * math.sqrt(1 - d * d) * (1 + 0.18 * math.sin(t * 8 + ph * 2))
            h *= _smooth(a - 0.12, a + 0.12, t) * (1 - _smooth(b - 0.12, b + 0.12, t))
            acc += math.exp(k * h)
        return math.log(1 + acc - len(pipes)) / k

    grid, field = [], []
    for j, (y, z) in enumerate(_FALL):
        t = j / (nrow - 1)
        a, b = _FALL[max(0, j - 1)], _FALL[min(nrow - 1, j + 1)]
        ty, tz = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(ty, tz)
        ny, nz = tz / ln, -ty / ln
        drop = max(0.0, min(1.0, (16.0 - z) / 16.0))
        width = 9.8 + 2.4 * drop ** 1.5
        cx = 0.15 + 0.25 * math.sin(drop * 3.5)
        gain = 0.4 + 0.6 * _smooth(0.0, 0.2, t)
        row, frow = [], []
        for i in range(ncol + 1):
            u = i / ncol
            h = ridge(u, t, width)
            foot = _smooth(0.78, 0.9, t)
            lump = foot * 0.6 * max(0.0, noise.noise(V((u * 11.0, z * 0.9, 7.7))) + 0.25) + _bulges(u, z)[0]
            e = 1 - _smooth(0.0, 0.11, min(u, 1 - u))          # yan kenarlar kayanın ardına girer
            flare = _smooth(0.6, 1.0, t)
            top = 1 - _smooth(0.05, 0.22, t)
            back = 2.4 * e * (1 - top) + flare * 1.7 * (2 * u - 1) ** 2
            wob = 0.16 * noise.noise(V((u * 7.0, z * 0.35, 1.3)))
            x = cx + (u - 0.5) * width
            zz = z + nz * (h + lump) * gain - 1.3 * e * top + wob * _smooth(0.1, 0.3, t) * (1 - flare)
            row.append(bm.verts.new((x, y + ny * (h + lump) * gain + back, zz)))
            frow.append(h)
        grid.append(row)
        field.append(frow)
    cols = [sum(field[j][i] + field[j][i + 1] for j in range(4, nrow - 3)) / (2 * (nrow - 7)) for i in range(ncol)]
    order = sorted(cols)
    deep, crest = order[int(ncol * 0.17)], order[int(ncol * 0.6)]
    for j in range(nrow - 1):
        for i in range(ncol):
            f = bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
            f.material_index = DERIN if cols[i] < deep else (ACIK if cols[i] > crest else BUZ)
    return grid


def _slope(bm, nx=18):
    """Arkadaki yuvarlak kar yamacı (kayalığın sırtından zemine)."""
    prof = [(3.6, 1.0), (5.4, 0.96), (7.0, 0.82), (8.4, 0.6), (9.7, 0.36), (10.8, 0.14), (11.6, -0.05)]
    rows = []
    for j, (y, k) in enumerate(prof):
        row = []
        for i in range(nx + 1):
            u = i / nx * 2 - 1
            side = max(0.0, 1 - abs(u) ** 3.2)
            h = 13.6 * k * (0.25 + 0.75 * side) * (1 + 0.07 * noise.noise(V((u * 3, j * 0.7, 4.2))))
            if abs(u) == 1:
                h = min(h, 2.0 * k)
            z = -0.6 if j == len(prof) - 1 else max(h - 0.6 * (j == 0), -0.6)
            row.append(bm.verts.new((u * 12.6, y * (0.75 + 0.25 * side) if j else y, z)))
        rows.append(row)
    for j in range(len(rows) - 1):
        for i in range(nx):
            f = bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
            f.material_index = KAR
    bm.normal_update()
    if sum(f.normal.z for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)


def selale():
    _start()
    rock, ice, snow, et, fall, back = (bmesh.new() for _ in range(6))
    rnd = random.Random(31)
    # kayalık: (x, y, w, d, tepe, dip, kar kalınlığı) - bloklar birbirine biner
    cliff = [(-10.4, 1.8, 6.0, 5.6, 13.0, -0.9, 0.7), (-6.7, 1.1, 5.0, 5.4, 16.2, -0.9, 0.8),
             (-1.8, 4.3, 5.8, 3.8, 14.6, -0.9, 0), (2.8, 4.3, 5.6, 3.8, 14.6, -0.9, 0),
             (6.9, 1.1, 5.0, 5.4, 16.5, -0.9, 0.8), (10.6, 1.8, 6.0, 5.6, 12.4, -0.9, 0.7),
             (-7.9, -0.9, 4.8, 3.4, 8.2, -0.9, 0.6), (-10.9, -1.5, 4.4, 3.2, 4.4, -0.9, 0.5),
             (8.1, -0.9, 4.8, 3.6, 9.8, -0.9, 0.6), (11.0, -1.6, 4.2, 3.2, 5.4, -0.9, 0.5),
             # yatay basamaklar
             (-8.9, -0.6, 5.4, 3.6, 11.7, 10.8, 0.5), (9.3, -0.7, 5.2, 3.6, 7.0, 6.1, 0.45),
             (-9.6, -1.9, 4.6, 2.8, 6.3, 5.6, 0)]
    for i, (x, y, w, d, h, z0, th) in enumerate(cliff):
        f = slab(x, y, w, d, h, 100 + i, z0=z0, tilt=0.06, corners=0.18, chips=1, under=False)
        emit(rock, f, rock_rule)
        if th:
            snow_cap(snow, top_outline(f, 0.7), th=th, n=8, seed=i, over=0.28)
    grid = _sheet(fall)
    # ince sarkıtlar: dudak ve iki çıkıntının altı (perdeye bitişik)
    seed = 0
    ncol = len(grid[0]) - 1
    for level, cols in ((None, ((9, 2.2), (11, 1.2), (30, 1.5), (45, 2.0), (47, 1.0))),
                        (0, ((12, 1.8), (14, 2.6), (16, 1.1), (33, 1.4), (39, 2.3), (41, 1.3))),
                        (1, ((19, 1.3), (21, 2.0), (35, 1.8), (37, 1.0), (48, 1.3)))):
        for c, ln in cols:
            if level is None:
                p = min((g[c].co for g in grid if 14.0 < g[c].co.z < 15.3), key=lambda q: q.y)
            else:
                z0 = _bulges(c / ncol, 0)[1][level]
                p = min((g[c].co for g in grid if abs(g[c].co.z - z0) < 1.1), key=lambda q: q.y)
            seed += 1
            icicle(ice, (p.x, p.y + 0.07, p.z + 0.14), ln * rnd.uniform(0.9, 1.15) + 0.25, 0.14 + 0.06 * ln, seed=seed,
                   mi=ACIK if seed % 3 else BUZ, sides=5)
    # platoda, dudağın gerisinde kar
    poly = [V((0.2 + 5.4 * math.cos(k * 0.6283), 2.7 + 1.7 * math.sin(k * 0.6283), 16.0)) for k in range(10)]
    snow_cap(snow, poly, th=1.1, n=12, seed=20, over=0.3)
    _slope(back)
    apron(et, 0.0, -1.2, 13.8, 4.6, 0.55, seed=7, n=18)
    make('kaya', rock)
    make('buz', ice, angle=60)
    _obj('perde', fall, _mats(), angle=80)
    make('kar', snow, angle=70)
    _obj('etek_yamac', back, _mats(), angle=70)
    make('etek', et, angle=80)
    done(5500)

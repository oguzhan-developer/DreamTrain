"""Gece Okyanusu: deniz feneri, deniz kayalıkları, uzak kasaba ve takımadalar (models/deniz_{fener,kaya,kasaba,adalar}.py).

Birim metre, Z yukarı, su yüzeyi z = 0, ön yüz -Y. Yüz sarımı dışa bakar (oyunda FrontSide).
Yalnız önizleme için ortam değişkenleri (GLB de etkilenir; sonra değişkensiz yeniden üretin):
  ADA_SCALE=0.05     modeli küçültür (uzak modeller kamera kırpma mesafesine sığsın)
  ADA_CLIP=1         su altını keser (oyundaki görünüm)
  ADA_VIEW="x,y,z"   önizleme bakış yönü;  ADA_DIST=1.6  önizleme uzaklık çarpanı
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

import dtmodel
from deniz_ortak import M, _obj, done, fbm, mixc, reset, sea_tint, smooth, tint
from orman_parcalar import _frames
from buz_yapi import _box_faces, clip
from mathutils.bvhtree import BVHTree

V = Vector
TAU = 2 * math.pi
UP = V((0, 0, 1))

SLOTS = ['kaya', 'kaya_acik', 'yosun', 'siva', 'kirmizi', 'cati', 'metal', 'altin', 'mermer', 'mermer_koyu',
         'ahsap', 'ahsap_koyu', 'halat', 'yelken', 'mercan_pembe', 'mercan_krem', 'yaprak', 'kemik', 'kum',
         'isik', 'biyo']


def _start(view=(0.6, -1.0, 0.16), dist=2.2):
    reset()
    ev = os.environ.get('ADA_VIEW')
    dtmodel.PREVIEW_DIR_VEC = tuple(float(x) for x in ev.split(',')) if ev else view
    dtmodel.PREVIEW_DIST = float(os.environ.get('ADA_DIST') or dist)


class Mesh:
    """Yuva adlarıyla çalışan bmesh sarmalayıcısı (düz gölgeli; smooth=True yüzler yumuşak)."""

    def __init__(self):
        self.bm = bmesh.new()
        self.smooth = []

    def v(self, p):
        return self.bm.verts.new(p)

    def f(self, verts, slot, sm=False):
        try:
            face = self.bm.faces.new(verts)
        except ValueError:
            return None
        face.material_index = SLOTS.index(slot)
        self.smooth.append(sm)
        return face

    def poly(self, pts, slot, sm=False):
        return self.f([self.v(p) for p in pts], slot, sm)

    def two(self, pts, slot):
        """İki yüzlü ince yüzey (çamaşır, yaprak, ot)."""
        self.poly(pts, slot)
        self.poly(list(reversed(pts)), slot)

    def bridge(self, A, B, slot, sm=False, closed=True):
        n = len(A)
        for k in range(n if closed else n - 1):
            j = (k + 1) % n
            self.f((A[k], A[j], B[j], B[k]), slot, sm)

    def fan(self, ring, apex, slot, sm=False):
        for k in range(len(ring)):
            self.f((ring[k], ring[(k + 1) % len(ring)], apex), slot, sm)

    # ---- katılar -------------------------------------------------------------
    def hexa(self, p, slot, skip=()):
        """p: alt dörtgen (yukarıdan CCW) + üst dörtgen. skip: 'bot', 'top'."""
        v = [self.v(x) for x in p]
        if 'bot' not in skip:
            self.f((v[3], v[2], v[1], v[0]), slot)
        if 'top' not in skip:
            self.f((v[4], v[5], v[6], v[7]), slot)
        for k in range(4):
            j = (k + 1) % 4
            self.f((v[k], v[j], v[4 + j], v[4 + k]), slot)

    def box(self, c, s, slot, yaw=0.0, skip=()):
        """c: merkez, s: ölçü, yaw: Z çevresinde radyan."""
        R = Matrix.Rotation(yaw, 3, 'Z')
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        base = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
        pts = [V(c) + R @ V((x, y, -hz)) for x, y in base] + [V(c) + R @ V((x, y, hz)) for x, y in base]
        self.hexa(pts, slot, skip)

    def lathe(self, c, prof, sides, sm=False, a0=0.0, cap_top=True, cap_bot=False):
        """prof: [(r, z, slot)] alttan üste; slot o halkadan bir üsttekine giden kuşağın yuvası."""
        c = V(c)
        rings = []
        for r, z, _ in prof:
            rings.append([self.v(c + V((r * math.cos(a0 + TAU * k / sides), r * math.sin(a0 + TAU * k / sides), z)))
                          for k in range(sides)])
        for i in range(len(prof) - 1):
            self.bridge(rings[i], rings[i + 1], prof[i][2], sm)
        if cap_top:
            self.f(rings[-1], prof[-1][2])
        if cap_bot:
            self.f(list(reversed(rings[0])), prof[0][2])
        return rings

    def tube(self, pts, radii, slot, sides=4, sm=False, caps=True):
        if not isinstance(radii, (list, tuple)):
            radii = [radii] * len(pts)
        pts, fr = _frames(pts)
        rings = []
        for p, r, (t, n1, n2) in zip(pts, radii, fr):
            rings.append([self.v(p + (n1 * math.cos(TAU * k / sides) + n2 * math.sin(TAU * k / sides)) * r)
                          for k in range(sides)])
        for i in range(len(rings) - 1):
            self.bridge(rings[i], rings[i + 1], slot, sm)
        if caps:
            self.f(list(reversed(rings[0])), slot)
            self.f(rings[-1], slot)

    def ball(self, c, r, slot, sub=1, sc=(1, 1, 1), amp=0.0, seed=0, sm=True, zmin=None):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
        off = V((seed * 7.31, seed * 3.17, seed * 5.93))
        vm = {}
        for v in tmp.verts:
            d = v.co.normalized()
            rr = r * (1 + amp * noise.noise(d * 1.7 + off) * 1.6)
            p = V((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * rr + V(c)
            if zmin is not None:
                p.z = max(p.z, zmin)
            vm[v] = self.v(p)
        for f in tmp.faces:
            self.f([vm[v] for v in f.verts], slot, sm)
        tmp.free()

    def mark(self, label):
        """ADA_STATS=1: bölüm başına üçgen sayısı."""
        n = sum(len(f.verts) - 2 for f in self.bm.faces)
        if os.environ.get('ADA_STATS'):
            print('[model] üçgen %s %d' % (label, n - getattr(self, '_n', 0)))
        self._n = n

    def obj(self, name):
        mats = [M(s, 0.55 if s in ('metal', 'altin') else 0.85) for s in SLOTS]
        o = _obj(name, self.bm, mats, smooth=False)
        for p, s in zip(o.data.polygons, self.smooth):
            p.use_smooth = s
        return o


def _join(objs):
    if len(objs) == 1:
        return objs[0]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    return bpy.context.active_object


def _end(o, budget, ao_dist, strength=0.8, ground=0.0):
    co = [v.co for v in o.data.vertices]
    mn = [min(c[i] for c in co) for i in range(3)]
    mx = [max(c[i] for c in co) for i in range(3)]
    used = sorted({o.data.materials[p.material_index].name for p in o.data.polygons})
    name = dtmodel.model_name()
    print('[model] bounds %s x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f' % (name, mn[0], mx[0], mn[1], mx[1], mn[2], mx[2]))
    print('[model] slots %s %s' % (name, ', '.join(used)))
    # kullanılmayan materyal yuvalarını at
    idx = {n: i for i, n in enumerate(used)}
    names = [o.data.materials[p.material_index].name for p in o.data.polygons]
    mats = [bpy.data.materials[n] for n in used]
    o.data.materials.clear()
    for m in mats:
        o.data.materials.append(m)
    for p, n in zip(o.data.polygons, names):
        p.material_index = idx[n]
    if os.environ.get('ADA_CLIP'):
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, 0, 0),
                               plane_no=(0, 0, 1), clear_inner=True)
        bm.to_mesh(o.data)
        bm.free()
    if os.environ.get('ADA_TOP'):        # yakın bakış için üstünü kes
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces),
                               plane_co=(0, 0, float(os.environ['ADA_TOP'])), plane_no=(0, 0, 1), clear_outer=True)
        bm.to_mesh(o.data)
        bm.free()
    k = float(os.environ.get('ADA_SCALE', '1') or 1)
    if k != 1:
        o.data.transform(Matrix.Scale(k, 4))
    done(budget, ao_dist=ao_dist * k, strength=strength, ground=ground)


# ----------------------------------------------------------------------------- kaya
def crag(m, cx, cy, rx, ry, top, seed, sides=24, step=(0.8, 1.5), taper=0.22, nplanes=6, ledge=0.13,
         undercut=0.14, lean=(0.0, 0.0), dip=(0.0, 0.0), dome=0.4, base=-2.5, moss_z=1.6, bands=True,
         jag=0.0, moss_drape=True, keep=0.6, nfis=3, levels_at=None, foot=0.0):
    """Katmanlı deniz kayası: düzlem kesitli (geniş kırılma yüzleri) halkalar, katman sınırında saçak/basamak.
    Dönen: r(θ, z) işlevi (üstüne nesne oturtmak için)."""
    r = random.Random(seed)
    phi = [TAU * i / nplanes + r.uniform(-0.38, 0.38) for i in range(nplanes)]
    d0 = [r.uniform(0.72, 1.12) for _ in range(nplanes)]
    tilt = [r.uniform(-0.12, 0.2) for _ in range(nplanes)]      # düzlemlerin yatıklığı
    # katman sınırları
    cuts = []
    z = 1.35 if bands else base + r.uniform(*step)
    while z < top - step[0] * 0.6:
        cuts.append(z)
        z += r.uniform(*step)
    levels = [base] + (levels_at or cuts) + [top]
    # basamaklar her düzlemde ayrı katmanda: saçaklar kayayı halka gibi dolanmaz
    strata, shift = [], []
    cur = list(d0)
    for k in range(len(levels) - 1):
        for i in range(nplanes):
            if k and r.random() < 0.3:
                cur[i] = max(cur[i] * (1 - r.uniform(0.6, 1.9) * ledge), d0[i] * keep)
            elif k and r.random() < 0.2:
                cur[i] *= 1 + r.uniform(0.3, 0.7) * ledge
        strata.append([d * (1 + r.uniform(-0.025, 0.025)) for d in cur])
        shift.append((0.0, 0.0))
    fis = [(r.uniform(0, TAU), r.uniform(0.1, 0.24), r.uniform(0.08, 0.15), r.uniform(0.25, 1.0)) for _ in range(nfis)]

    def plane_r(a, d, z):
        best = 1.3
        for p, di, t in zip(phi, d, tilt):
            c = math.cos(a - p)
            if c > 0.25:
                best = min(best, di * (1 - t * (z / top - 0.4)) / c)
        return best

    def shrink(z):
        s = 1 - taper * max(0.0, z) / top
        if bands:
            s *= 1 - undercut * math.exp(-((z - 0.65) / 0.6) ** 2)
        if foot:
            s *= 1 - foot * math.exp(-((z - 4.0) / 6.0) ** 2)
        if z < 0:
            s *= 1 + 0.06 * min(1.0, -z / 2)
        return s

    def point(a, z, k, zz=None):
        q = plane_r(a, strata[k], z) * shrink(z)
        for fa, depth, wd, zf in fis:        # dikey yarıklar
            da = (a - fa + math.pi) % TAU - math.pi
            if abs(da) < wd * 2 and z > 0.2:
                q *= 1 - depth * max(0.0, 1 - abs(da) / (wd * 2)) * smooth(0.0, top * zf, z)
        if jag:
            q *= 1 + jag * 1.5 * noise.noise(V((math.cos(a) * 3.1 + seed, math.sin(a) * 3.1, z * 0.45)))
        x = cx + rx * q * math.cos(a) + lean[0] * max(z, 0) + shift[k][0]
        y = cy + ry * q * math.sin(a) + lean[1] * max(z, 0) + shift[k][1]
        h = z if zz is None else zz
        if h > base + 0.1:
            h += (dip[0] * (x - cx) + dip[1] * (y - cy)) * min(1.0, max(0.0, h - 0.8) / 1.2)
        return V((x, y, h))

    # köşe açıları: kırılma ayrıtları keskin kalsın
    fine = [TAU * i / 180 for i in range(180)]
    act = [min((i for i in range(nplanes) if math.cos(a - phi[i]) > 0.25), key=lambda i: d0[i] / math.cos(a - phi[i]),
               default=-1) for a in fine]
    angs = [fine[i] for i in range(180) if act[i] != act[i - 1]]
    for fa, depth, wd, zf in fis:
        angs += [fa % TAU, (fa - wd * 1.8) % TAU, (fa + wd * 1.8) % TAU]
    angs.sort()
    while len(angs) < sides:
        gaps = [((angs[(i + 1) % len(angs)] - angs[i]) % TAU, i) for i in range(len(angs))]
        g, i = max(gaps)
        angs.append((angs[i] + g * r.uniform(0.42, 0.58)) % TAU)
        angs.sort()
    n_s = len(angs)

    rows = []   # (z, katman)
    for k in range(len(levels) - 1):
        a, b = levels[k], levels[k + 1]
        zs = [a + (0.05 if k else 0.0)]
        if bands and k == 0:
            zs += [0.34, 0.8]
        zs.append(b - (0.05 if k < len(levels) - 2 else 0.0))
        rows += [(z, k) for z in zs]
    rings = []
    for z, k in rows:
        ring = []
        for j, a in enumerate(angs):
            zz = None
            if bands and k == 0 and z in (0.34, 0.8):     # gelgit çizgisi düzensiz
                zz = z + 0.3 * noise.noise(V((j * 0.77, seed, z * 3)))
            ring.append(m.v(point(a, z, k, zz)))
        rings.append(ring)
    for i in range(len(rows) - 1):
        A, B = rings[i], rings[i + 1]
        k = rows[i][1]
        for j in range(n_s):
            jj = (j + 1) % n_s
            pts = (A[j], A[jj], B[jj], B[j])
            zc = sum(p.co.z for p in pts) / 4
            zr = (rows[i][0] + rows[i + 1][0]) / 2
            n = (pts[1].co - pts[0].co).cross(pts[3].co - pts[0].co)
            nz = n.normalized().z if n.length > 1e-6 else 0.0
            if bands and zr < 0.3:
                slot = 'yosun'
            elif bands and zr < 0.75:
                slot = 'kaya_acik'
            elif moss_drape and nz > 0.7 and zc > moss_z:
                slot = 'yosun'
            else:
                slot = 'kaya'
            m.f(pts, slot)
    sides = n_s
    # tepe
    last = rings[-1]
    c = sum((v.co for v in last), V()) / sides
    inner = []
    for j, v in enumerate(last):
        p = v.co.lerp(c, 0.4)
        p.z += dome * (0.55 + 0.45 * noise.noise(V((j * 0.9, seed, 0.3))))
        inner.append(m.v(p))
    m.bridge(last, inner, 'yosun' if moss_drape else 'kaya')
    m.fan(inner, m.v(c + V((0, 0, dome * 1.05))), 'yosun' if moss_drape else 'kaya_acik')
    m.f(list(reversed(rings[0])), 'kaya')

    def surface(a, z):
        k = 0
        while k < len(levels) - 2 and z > levels[k + 1]:
            k += 1
        return point(a, z, k)
    surface.levels = levels
    return surface


def block(cx, cy, w, d, z1, seed, z0=-2.2, tilt=0.2, az=0.0, sides=6, lean=(0.0, 0.0), chips=4, under=True):
    """Kırılma düzlemleriyle kesilmiş dışbükey kaya bloğu (yüz listesi): geniş düz yüzler, eğik tepe, kırık köşeler."""
    r = random.Random(seed)
    f = _box_faces((cx, cy, (z0 + z1) / 2 + 0.5), (w * 1.7, d * 1.7, z1 - z0 + 1.0))
    hw, hd = w / 2, d / 2
    mid = (max(z0, 0.0) + z1) / 2
    a0 = r.uniform(0, TAU)

    def edge(a, k):
        return V((cx + math.cos(a) * hw * k, cy + math.sin(a) * hd * k, mid))

    for k in range(sides):
        a = a0 + TAU * k / sides + r.uniform(-0.3, 0.3)
        f = clip(f, (math.cos(a), math.sin(a), r.uniform(-0.1, 0.2)), edge(a, r.uniform(0.84, 1.1)))
    f = clip(f, (0, 0, -1), (cx, cy, z0))
    f = clip(f, (math.cos(az) * tilt + r.uniform(-0.07, 0.07), math.sin(az) * tilt + r.uniform(-0.07, 0.07), 1),
             (cx, cy, z1))
    for k in range(chips):
        a = r.uniform(0, TAU)
        n = V((math.cos(a), math.sin(a), r.choice((r.uniform(0.5, 1.3), r.uniform(0.6, 1.0), r.uniform(-0.7, -0.35) if under else 0.25))))
        p = V((cx + math.cos(a) * hw * 0.82, cy + math.sin(a) * hd * 0.82, mid))
        p.z = z1 - r.uniform(0.25, 0.9) if n.z > 0 else r.uniform(0.6, max(0.7, mid))
        f = clip(f, n, p)
    if lean != (0.0, 0.0):
        f = [[V((q.x + lean[0] * max(q.z, 0), q.y + lean[1] * max(q.z, 0), q.z)) for q in face] for face in f]
    return f


def rockmass(name, blocks, edge=0.9, amp=0.14, notch=0.32, seed=0, flat_top=None, k=1.0):
    """Blokları birleştirir (boolean), yüzeyi sıklaştırır, orta ölçekli kabartı ve dalga oyuğu işler. k: uzak modellerin
    ölçek katsayısı (bloklar 1/k ölçüde verilir).
    Dönen: (nesne, yüzey(c, a, z) -> c çevresinde a yönünden gelen ışının çarptığı nokta)."""
    objs = []
    for i, faces in enumerate(blocks):
        bm = bmesh.new()
        for q in [q for face in faces for q in face]:
            bm.verts.new(q * k)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.02 * k)
        res = bmesh.ops.convex_hull(bm, input=bm.verts)      # bloklar dışbükey: temiz, kapalı kabuk
        drop = [v for v in set(res['geom_interior'] + res['geom_unused']) if isinstance(v, bmesh.types.BMVert)
                and v.is_valid and not v.link_faces]
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        bmesh.ops.dissolve_limit(bm, angle_limit=0.02, verts=bm.verts, edges=bm.edges)
        me = bpy.data.meshes.new('%s%d' % (name, i))
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(me.name, me)
        bpy.context.collection.objects.link(o)
        for sl in SLOTS:
            me.materials.append(M(sl, 0.55 if sl in ('metal', 'altin') else 0.85))
        objs.append(o)
    base = objs[0]
    for o in objs[1:]:
        mod = base.modifiers.new('u', 'BOOLEAN')
        mod.operation = 'UNION'
        mod.solver = 'EXACT'
        mod.object = o
        bpy.context.view_layer.objects.active = base
        bpy.ops.object.modifier_apply(modifier=mod.name)
        bpy.data.objects.remove(o)
    base.name = name
    bm = bmesh.new()
    bm.from_mesh(base.data)
    print('[model] %s açık kenar %d' % (name, sum(1 for e in bm.edges if not e.is_manifold)))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.04 * k)
    bmesh.ops.dissolve_degenerate(bm, dist=0.02 * k, edges=bm.edges)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for h in (0.05, 0.5, 1.0):              # ıslak bant boyaya köşe bulsun
        bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), dist=0.02 * k,
                               plane_co=(0, 0, h * k), plane_no=(0, 0, 1))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.06 * k)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(5):
        long_e = [e for e in bm.edges if e.calc_length() > edge and max(v.co.z for v in e.verts) > -0.2]
        if not long_e:
            break
        bmesh.ops.subdivide_edges(bm, edges=long_e, cuts=1)
        bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.normal_update()
    off = V((seed * 3.7, seed * 1.3, seed * 5.1))
    moves = []
    for v in bm.verts:
        q = v.co
        n = v.normal
        if flat_top is not None and q.z > flat_top - 0.05:
            moves.append(q.copy())
            continue
        d = amp * 1.7 * noise.noise(q * (0.95 / k) + off) + amp * 0.7 * noise.noise(q * (2.3 / k) + off)
        p = q + n * d
        g = math.exp(-((q.z / k - 0.4) / 0.45) ** 2) * notch * (0.75 + 0.6 * noise.noise(q * (0.8 / k) + off))
        h = V((n.x, n.y, 0))
        if h.length > 0.3:
            p -= h.normalized() * g * h.length
        moves.append(p)
    for v, p in zip(bm.verts, moves):
        v.co = p
    bm.normal_update()
    for f in bm.faces:
        c = f.calc_center_median()
        worn = c.z > 1.1 * k and 0.2 < f.normal.z < 0.85 and noise.noise(c * (0.75 / k) + off) > 0.36
        f.material_index = SLOTS.index('kaya_acik' if worn else 'kaya')
        f.smooth = False
    tree = BVHTree.FromBMesh(bm)
    bm.to_mesh(base.data)
    bm.free()

    def surface(c, a, z):
        d = V((math.cos(a), math.sin(a), 0))
        o = V((c[0], c[1], z)) + d * 30
        hit = tree.ray_cast(o, -d)[0]
        return hit if hit is not None else V((c[0], c[1], z)) + d * 1.5

    return base, surface


def frag(m, c, r, seed, flat=0.8):
    """Kopmuş, köşeli kaya parçası (dipteki moloz)."""
    rnd = random.Random(seed)
    R = Matrix.Rotation(rnd.uniform(0, TAU), 3, 'Z') @ Matrix.Rotation(rnd.uniform(-0.45, 0.45), 3, 'X')
    f = block(0, 0, r * rnd.uniform(1.6, 2.4), r * rnd.uniform(1.2, 1.8), r * flat * rnd.uniform(0.6, 1.0), seed,
              z0=-r * 0.7, tilt=0.4, az=rnd.uniform(0, TAU), sides=5, chips=3)
    for face in f:
        m.poly([V(c) + R @ q for q in face], 'kaya')


def rubble(m, surf, seed, n, r=(0.3, 0.7), arc=(0.0, TAU), z=0.05):
    rnd = random.Random(seed)
    for i in range(n):
        a = arc[0] + (arc[1] - arc[0]) * (i + rnd.uniform(0.1, 0.9)) / n
        rr = rnd.uniform(*r)
        d = V((math.cos(a), math.sin(a), 0))
        p = surf(a, 0.5) + d * rr * rnd.uniform(0.3, 1.1)
        p.z = z + rnd.uniform(-0.1, 0.2) * rr
        frag(m, p, rr, seed * 31 + i)


ROCK = ('kaya', 'kaya_acik')
NOT_ROCK = ('siva', 'kirmizi', 'cati', 'metal', 'altin', 'mermer', 'mermer_koyu', 'ahsap', 'ahsap_koyu', 'halat',
            'yelken', 'yosun', 'yaprak', 'kemik', 'mercan_krem', 'mercan_pembe')


def near_tint(o, seed=0):
    """Yakın kaya boyası: ince eğik katman çizgileri (düşük karşıtlık, kesik kesik), yukarı yüzlerde pürüzlü sınırlı
    yosun, su çizgisinde yavaşça açılan ıslak yeşilimsi koyuluk."""
    def fn(p, n, slot):
        if slot not in ROCK:
            return 1.0
        z = p.z + 0.2 * p.x + 0.07 * p.y + 0.35 * noise.noise(p * 0.6)
        line = 0.9 + 0.3 * noise.noise(V((z * 1.6, seed * 3.1, 0.5)))
        v = 0.92 + (line - 0.92) * smooth(-0.35, 0.15, noise.noise(p * 0.55 + V((seed, 0, 0))))
        v += 0.09 * noise.noise(p * 1.25 + V((0, seed, 0)))
        v = max(0.78, min(1.0, v))
        if n.z < -0.2:
            v *= 0.72
        if slot == 'kaya_acik':
            v *= 0.88
        c = (v, v * 0.985, v * 0.965)
        green = smooth(0.3, 0.66, n.z + 0.38 * noise.noise(p * 1.35) + 0.2 * noise.noise(p * 3.1))
        green *= smooth(1.0, 2.0, p.z) * smooth(-0.4, 0.15, noise.noise(p * 0.8 + V((7, 0, 0))))
        c = mixc(c, (0.5 * v, 0.98 * v, 0.4 * v), green)
        wet = smooth(0.15, 1.15, p.z - 0.05 + 0.4 * noise.noise(p * 1.4))
        return mixc((c[0] * 0.2, c[1] * 0.36, c[2] * 0.3), c, wet)
    tint(o, fn)


def tuft(m, p, r, h, n=7, seed=0, slot='yaprak'):
    rnd = random.Random(seed)
    p = V(p)
    for i in range(n):
        a = rnd.uniform(0, TAU)
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0)) * r * 0.16
        b = p + d * r * rnd.uniform(0.0, 0.45)
        tip = b + d * r * rnd.uniform(0.35, 0.8) + UP * h * rnd.uniform(0.6, 1.2)
        m.two([b - s, b + s, tip], slot)


def weeds(m, surf, seed, n=14, z=0.45, length=0.7, w=0.16):
    """Su çizgisinden sarkan ve suya yayılan yosun şeritleri."""
    rnd = random.Random(seed)
    for i in range(n):
        a = TAU * i / n + rnd.uniform(-0.25, 0.25)
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0))
        p = surf(a, z + rnd.uniform(-0.1, 0.2)) + d * 0.04
        q = V((p.x, p.y, 0.06)) + d * length * rnd.uniform(0.35, 0.6) + s * rnd.uniform(-0.2, 0.2)
        e = q + d * length * rnd.uniform(0.4, 0.9) + s * rnd.uniform(-0.35, 0.35) - UP * 0.14
        ww = s * w * rnd.uniform(0.6, 1.3)
        m.two([p - ww * 0.6, p + ww * 0.6, q + ww, q - ww], 'yosun')
        m.two([q - ww, q + ww, e], 'yosun')


def polyps(m, at, n, spread, seed, r=0.09):
    rnd = random.Random(seed)
    for i in range(n):
        p = V(at) + V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.6))) * spread
        rr = r * rnd.uniform(0.45, 1.2)
        m.tube([p - UP * rr * 2.2, p], [rr * 0.35, rr * 0.5], 'yosun', sides=4, caps=False)
        m.ball(p, rr, 'biyo', sub=1)


def rock_tint(o, k=1.0, seed=0, slots=('kaya', 'kaya_acik')):
    """Eğimli katman şeritleri + dikey su izleri + büyük ölçekli ton."""
    def fn(p, n, slot):
        if slot not in slots:
            return 1.0
        z = p.z + 0.12 * p.x * k + 0.5 * noise.noise(V((p.x, p.y, 0)) * 0.15 * k)
        band = noise.noise(V((z * 1.5 * k, seed * 3.7, 0.5)))
        crack = noise.noise(V((p.x * 1.4 * k + seed, p.y * 1.4 * k, p.z * 0.18 * k)))
        v = 0.86 + 0.34 * band - 0.35 * max(0.0, crack - 0.12)
        if n.z < -0.15:
            v *= 0.66
        v = max(0.45, min(1.0, v))
        if p.z < 0.95:
            v *= 0.72 + 0.12 * noise.noise(V((p.x * 2.1, p.y * 2.1, p.z * 3)))
        warm = smooth(0.0, 0.5, band)
        return (v, v * (0.99 - 0.02 * warm), v * (1.0 - 0.07 * warm))
    tint(o, fn)


def moss_tint(o, k=1.0):
    def fn(p, n, slot):
        if slot != 'yosun':
            return 1.0
        a = smooth(-0.35, 0.45, fbm(p, 0.55 * k))
        c = mixc((0.55, 0.68, 0.55), (1.0, 1.0, 0.82), a)
        if p.z < 0.5:
            c = (c[0] * 0.55, c[1] * 0.62, c[2] * 0.62)
        return c
    tint(o, fn)


# ----------------------------------------------------------------------------- deniz_kaya
def _prism_cutter(pts, y0, y1, jag=0.0):
    bm = bmesh.new()
    ns = 9 if jag else 2
    n = len(pts)
    mx = sum(x for x, _ in pts) / n
    rings = []
    for k in range(ns):
        y = y0 + (y1 - y0) * k / (ns - 1)
        ring = []
        for i, (x, z) in enumerate(pts):
            f = 1 + jag * 2 * noise.noise(V((i * 1.7, y * 0.9, 2.3)))
            ring.append(bm.verts.new((mx + (x - mx) * f, y, z * f if z > 0 else z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j]))
            bm.faces.new((a[i], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('cut')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('cut', me)
    bpy.context.collection.objects.link(o)
    return o


def _boolean_cut(o, pts, y0, y1, slot='kaya', jag=0.0):
    cut = _prism_cutter(pts, y0, y1, jag)
    for mt in o.data.materials:
        cut.data.materials.append(mt)
    for p in cut.data.polygons:
        p.material_index = SLOTS.index(slot)
    mod = o.modifiers.new('hole', 'BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.solver = 'EXACT'
    mod.object = cut
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cut)


def kaya():
    _start(view=(0.45, -1.0, 0.2), dist=2.4)
    az = 0.15      # ortak katman eğimi yönü
    main_o, sf = rockmass('kule', [
        block(-1.55, 0.35, 3.2, 2.8, 5.6, 401, az=az),
        block(-1.9, 0.55, 2.3, 2.0, 7.3, 402, z0=3.6, az=az, chips=5),       # tepe: hafif taşkın
        block(-2.75, -0.15, 2.3, 2.2, 3.3, 403, az=az),
        block(-0.75, -0.55, 1.9, 1.9, 4.3, 404, az=az, tilt=0.34),
        block(-0.3, 1.2, 2.5, 2.2, 4.9, 405, az=az, lean=(0.03, 0.02)),
        block(-2.4, 1.3, 2.0, 1.8, 2.1, 406, az=az),
        block(-0.55, -0.2, 1.4, 1.6, 6.0, 407, z0=2.8, az=az, chips=3),
        block(-2.85, 0.75, 1.3, 1.5, 4.9, 408, az=az, tilt=0.36, chips=2),
        block(-1.5, -0.95, 1.7, 1.2, 2.3, 409, az=az, tilt=0.3, chips=2),
    ], edge=0.74, amp=0.17, notch=0.45, seed=2)
    arch_o, sa = rockmass('kemer', [
        block(4.0, -0.1, 1.5, 2.0, 3.6, 411, az=az, chips=3),
        block(1.0, -0.1, 1.8, 2.2, 3.5, 412, az=az, chips=3),
        block(2.55, -0.15, 4.4, 1.9, 4.45, 413, z0=2.3, az=az, tilt=0.24, sides=7, chips=3),
    ], edge=0.7, amp=0.15, notch=0.3, seed=5)
    low_o, s3 = rockmass('set', [
        block(-0.3, -2.15, 2.4, 1.8, 1.7, 421, az=az, tilt=0.3),
        block(0.5, -2.45, 1.4, 1.4, 1.1, 422, az=az),
        block(-1.1, -1.8, 1.5, 1.3, 1.15, 423, az=az),
    ], edge=0.65, amp=0.11, notch=0.25, seed=9)
    s1 = lambda ang, z: sf((-1.5, 0.4), ang, z)
    s2 = lambda ang, z: sf((-0.3, 1.2), ang, z)
    sal = lambda ang, z: sa((2.5, -0.15), ang, z)
    s3f = lambda ang, z: s3((-0.3, -2.15), ang, z)
    m = Mesh()
    rubble(m, s1, 41, 8, r=(0.25, 0.6))
    rubble(m, sal, 43, 4, r=(0.2, 0.45), arc=(-0.5, 0.9))
    rubble(m, s3f, 47, 5, r=(0.18, 0.4))
    for k, (x, y, rr) in enumerate(((-4.5, -1.2, 0.75), (-5.0, -0.4, 0.4), (2.4, 2.2, 0.65), (-3.9, -2.1, 0.35))):
        frag(m, (x, y, 0.15), rr, 90 + k, flat=1.3)
    weeds(m, s1, 3, n=10)
    weeds(m, s3f, 5, n=5, length=0.55, z=0.4)
    for i, (x, y, z) in enumerate(((-2.3, 0.3, 7.5), (-1.4, 0.9, 7.5), (-0.2, 1.2, 5.2), (-2.9, -0.3, 3.6),
                                   (1.6, -0.3, 4.8), (3.6, 0.0, 4.6), (-0.3, -2.2, 2.2))):
        hit = None
        for t in (main_o, arch_o, low_o):
            ok, loc, _, _ = t.ray_cast(V((x, y, 12)), V((0, 0, -1)))
            if ok and (hit is None or loc.z > hit.z):
                hit = loc
        if hit is not None:
            tuft(m, hit, 0.45, 0.5, n=7, seed=i)
    polyps(m, s1(-1.7, 0.55), 4, 0.2, 1)
    polyps(m, s1(-2.6, 0.7), 3, 0.2, 2)
    polyps(m, s3f(-1.2, 0.6), 3, 0.14, 3, r=0.07)
    o = _join([m.obj('kaya'), main_o, arch_o, low_o])
    near_tint(o, seed=2)
    moss_tint(o)
    sea_tint(o, wet=0.7, grime=0.2, scale=0.5, slots=NOT_ROCK)
    _end(o, 5200, ao_dist=1.1, strength=0.75)


# ----------------------------------------------------------------------------- deniz_fener (ortak)
# ----------------------------------------------------------------------------- deniz_fener
TOWER = V((-3.3, 1.1, 8.0))      # kulenin taban merkezi
LENS_Z = 27.25


def _tower_r(h):
    return 1.85 + 0.85 * (1 - min(h, 17.0) / 17.0) ** 1.6 + 0.5 * math.exp(-h / 0.75)


def _tower(m):
    cx, cy, z0 = TOWER
    n = 20
    # kaide: sekizgen taş teras
    m.lathe((cx, cy, 0), [(4.0, 5.6, 'mermer_koyu'), (3.85, 7.55, 'mermer'), (4.05, 7.62, 'mermer'),
                          (4.05, 7.86, 'mermer_koyu'), (3.4, 8.0, 'mermer_koyu')], 8, a0=math.pi / 8)
    hs = {0.0, 0.25, 0.55, 1.0, 17.0}
    courses = [2.0 + 2.6 * i for i in range(6)]
    for c in courses:
        hs |= {c - 0.07, c, c + 0.07}
    bands = ((5.0, 7.5), (11.1, 13.4))
    for a, b in bands:
        hs |= {a, b}
    hs = sorted(h for h in hs)
    prof = []
    for i, h in enumerate(hs):
        nx = hs[i + 1] if i + 1 < len(hs) else h
        mid = (h + nx) / 2
        slot = 'kirmizi' if any(a < mid < b for a, b in bands) else 'siva'
        groove = 0.025 if any(abs(h - c) < 1e-6 for c in courses) else 0.0
        prof.append((_tower_r(h) - groove, z0 + h, slot))
    m.lathe((cx, cy, 0), prof, n, sm=True, cap_top=False)

    def wbox(a, rr, z, depth, width, height, slot, side=0.0):
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0))
        m.box(V((cx, cy, z)) + d * rr + s * side, (depth, width, height), slot, yaw=a)

    # sarmal dizili pencereler
    for a, h in ((-118, 3.6), (-62, 8.6), (-108, 10.0), (-55, 14.9)):
        a, z = math.radians(a), z0 + h
        rr = _tower_r(h) - 0.08
        wbox(a, rr, z, 0.36, 0.86, 1.3, 'mermer')
        wbox(a, rr + 0.02, z + 0.74, 0.46, 1.0, 0.2, 'mermer_koyu')
        wbox(a, rr + 0.06, z - 0.73, 0.5, 1.06, 0.16, 'mermer_koyu')
        wbox(a, rr + 0.17, z, 0.06, 0.6, 1.04, 'isik')
        wbox(a, rr + 0.21, z, 0.05, 0.07, 1.04, 'metal')
        wbox(a, rr + 0.21, z + 0.12, 0.05, 0.6, 0.07, 'metal')
    # kapı: taş söve + kemer
    a = math.radians(-92)
    d = V((math.cos(a), math.sin(a), 0))
    s = V((-d.y, d.x, 0))
    face = _tower_r(0.7)
    for k in (-1, 1):
        for i in range(4):
            wbox(a, face - 0.1, z0 + 0.24 + 0.46 * i, 0.55, 0.36 + 0.06 * (i % 2), 0.43, 'mermer', side=k * 0.75)
    base = V((cx, cy, z0 + 1.86)) + d * (face - 0.1)
    for i in range(5):
        t = math.pi * (i + 0.5) / 5
        e = base + s * math.cos(t) * 0.75 + UP * math.sin(t) * 0.62
        m.box(e, (0.56, 0.44, 0.36), 'mermer' if i % 2 else 'mermer_koyu', yaw=a)
    door = [(-0.6, 0.02), (0.6, 0.02), (0.6, 1.85), (0.4, 2.2), (0.0, 2.36), (-0.4, 2.2), (-0.6, 1.85)]
    front = [V((cx, cy, z0)) + d * (face + 0.06) + s * x + UP * z for x, z in door]
    m.poly(front, 'ahsap')
    for x in (-0.3, 0.0, 0.3):
        wbox(a, face + 0.075, z0 + 1.05, 0.03, 0.035, 2.0, 'ahsap_koyu', side=x)
    for z in (0.55, 1.55):
        wbox(a, face + 0.09, z0 + z, 0.04, 0.95, 0.09, 'metal', side=-0.1)
    wbox(a, face + 0.12, z0 + 1.1, 0.09, 0.09, 0.09, 'altin', side=0.38)
    wbox(a, face + 0.15, z0 + 2.55, 0.14, 0.24, 0.3, 'isik')
    wbox(a, face + 0.15, z0 + 2.75, 0.3, 0.4, 0.08, 'metal')

    # galeri: konsollar, döşeme, korkuluk
    for i in range(16):
        a = TAU * (i + 0.5) / 16
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0)) * 0.14
        c = V((cx, cy, 0))
        tri = [c + d * 1.7 + UP * 23.9, c + d * 1.7 + UP * 25.0, c + d * 2.85 + UP * 25.0, c + d * 2.7 + UP * 24.75]
        lo = [p - s for p in tri]
        hi = [p + s for p in tri]
        m.poly(list(reversed(lo)), 'mermer_koyu')
        m.poly(hi, 'mermer_koyu')
        for k in range(4):
            j = (k + 1) % 4
            m.poly([lo[k], lo[j], hi[j], hi[k]], 'mermer_koyu')
    m.lathe((cx, cy, 0), [(1.9, 24.7, 'mermer'), (2.15, 24.95, 'mermer'), (3.05, 25.0, 'mermer_koyu'),
                          (3.15, 25.12, 'mermer'), (3.15, 25.36, 'mermer'), (1.6, 25.38, 'mermer_koyu')], 24, cap_bot=True)
    for i in range(18):
        a = TAU * i / 18
        p = V((cx + 2.95 * math.cos(a), cy + 2.95 * math.sin(a), 25.36))
        m.tube([p, p + UP * 1.12], 0.05 if i % 3 else 0.09, 'metal', sides=3, caps=False)
        if i % 6 == 0:
            m.box(p + UP * 1.2, (0.18, 0.18, 0.18), 'metal', yaw=a)
    for z, rr in ((26.46, 0.06), (25.85, 0.035)):
        m.tube([V((cx + 2.95 * math.cos(TAU * i / 18), cy + 2.95 * math.sin(TAU * i / 18), z)) for i in range(19)],
               rr, 'metal', sides=3, caps=False)
    # fener odası
    m.lathe((cx, cy, 0), [(1.85, 25.36, 'siva'), (1.8, 26.0, 'metal'), (1.92, 26.06, 'metal'), (1.92, 26.18, 'metal'),
                          (1.6, 26.2, 'metal')], 20, cap_top=True)
    for i in range(10):
        a = TAU * (i + 0.5) / 10
        d = V((math.cos(a), math.sin(a), 0))
        m.box(V((cx, cy, 27.32)) + d * 1.66, (0.09, 0.09, 2.3), 'metal', yaw=a)
    m.tube([V((cx + 1.66 * math.cos(TAU * (i + 0.5) / 10), cy + 1.66 * math.sin(TAU * (i + 0.5) / 10), 27.9))
            for i in range(11)], 0.04, 'metal', sides=4, caps=False)
    # Fresnel merceği
    m.lathe((cx, cy, 0), [(0.5, 26.2, 'metal'), (0.3, 26.35, 'metal'), (0.34, 26.55, 'altin'), (0.6, 26.58, 'altin'),
                          (0.56, 26.68, 'isik'), (0.78, 26.82, 'isik'), (0.68, 26.9, 'isik'), (0.88, 27.04, 'isik'),
                          (0.76, 27.12, 'isik'), (0.95, 27.25, 'isik'), (0.76, 27.38, 'isik'), (0.88, 27.46, 'isik'),
                          (0.68, 27.6, 'isik'), (0.78, 27.68, 'isik'), (0.56, 27.82, 'altin'), (0.6, 27.92, 'altin'),
                          (0.25, 28.05, 'metal'), (0.1, 28.45, 'metal')], 12)
    # saçak halkası ve kubbe
    m.lathe((cx, cy, 0), [(1.6, 28.42, 'metal'), (1.85, 28.45, 'metal'), (1.85, 28.72, 'metal'),
                          (2.15, 28.78, 'cati'), (1.98, 29.0, 'cati'), (1.78, 29.5, 'cati'), (1.38, 30.05, 'cati'),
                          (0.85, 30.45, 'cati'), (0.36, 30.68, 'metal'), (0.34, 31.1, 'metal'), (0.52, 31.16, 'metal'),
                          (0.12, 31.38, 'altin')], 16, cap_bot=True)
    for i in range(8):
        a = TAU * (i + 0.5) / 8
        m.tube([V((cx + rr * math.cos(a), cy + rr * math.sin(a), z)) for rr, z in
                ((2.14, 28.82), (1.6, 29.82), (0.86, 30.49), (0.36, 30.72))], 0.05, 'metal', sides=3, caps=False)
    m.ball((cx, cy, 31.62), 0.3, 'altin', sub=1)
    m.tube([V((cx, cy, 31.8)), V((cx, cy, 33.1))], [0.07, 0.015], 'metal', sides=4)
    m.box((cx, cy, 32.35), (0.16, 0.16, 0.16), 'altin')


def _cottage(m, cx, cy, z0):
    W, D, H, rise = 6.0, 4.4, 2.85, 2.05
    hw, hd = W / 2, D / 2
    zw = z0 + H
    m.box((cx, cy, z0 + 0.1), (W + 0.3, D + 0.3, 0.6), 'mermer_koyu')
    # duvarlar (sıra sıra: sıva tonu için ara halkalar)
    ring = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    rows = [m_ for m_ in (z0 + 0.3, z0 + 0.75, z0 + 1.8, zw)]
    rings = [[m.v((cx + x, cy + y, z)) for x, y in ring] for z in rows]
    for a, b in zip(rings, rings[1:]):
        m.bridge(a, b, 'siva')
    for k in (-1, 1):
        x = cx + k * hw
        tri = [(x, cy - hd, zw), (x, cy + hd, zw), (x, cy, zw + rise - 0.06)]
        m.poly(tri if k > 0 else [tri[1], tri[0], tri[2]], 'siva')
    # köşe taşları
    for x, y in ring:
        for i in range(5):
            m.box((cx + x, cy + y, z0 + 0.62 + i * 0.5), (0.3 + 0.12 * (i % 2), 0.3 + 0.12 * ((i + 1) % 2), 0.3), 'mermer')
    # kiremit sıralı çatı
    NR, NX = 7, 6
    xa, xb = cx - hw - 0.4, cx + hw + 0.4
    for s in (-1, 1):
        ey, ez = cy + s * (hd + 0.42), zw - 0.22

        def P(t, x, lift=0.0):
            return V((x, ey + (cy - ey) * t, ez + (zw + rise - ez) * t + lift))

        def q(pts, slot):
            m.poly(pts if s < 0 else list(reversed(pts)), slot)

        for i in range(NR):
            t0, t1 = i / NR, (i + 1) / NR
            off = 0.5 * (i % 2)
            xs = [xa] + [xa + (xb - xa) * (j + off) / NX for j in range(NX + 1)
                         if 0.01 < (j + off) / NX < 0.99] + [xb]
            for a, b in zip(xs, xs[1:]):
                sag = 0.012 * ((int(a * 7) + i) % 3)
                q([P(t0, a, 0.13 - sag), P(t0, b, 0.13 - sag), P(t1, b, 0.02), P(t1, a, 0.02)], 'cati')
                q([P(t0, a, 0.0), P(t0, b, 0.0), P(t0, b, 0.13 - sag), P(t0, a, 0.13 - sag)], 'cati')
        q([P(0, xb, 0.0), P(0, xa, 0.0), P(1, xa, -0.04), P(1, xb, -0.04)], 'ahsap_koyu')
        for x in (xa, xb):
            m.tube([P(0, x, 0.06), P(1, x, 0.06)], 0.11, 'ahsap_koyu', sides=4)
    m.tube([V((xa - 0.05, cy, zw + rise + 0.07)), V((xb + 0.05, cy, zw + rise + 0.07))], 0.14, 'mermer_koyu', sides=6)
    # baca
    bx, by = cx + 1.75, cy + 0.75
    m.box((bx, by, zw + 1.45), (0.75, 0.62, 2.1), 'mermer_koyu')
    m.box((bx, by, zw + 2.56), (0.95, 0.8, 0.16), 'mermer')
    for k in (-0.18, 0.18):
        m.tube([V((bx + k, by, zw + 2.6)), V((bx + k, by, zw + 3.0))], [0.14, 0.11], 'kirmizi', sides=6)

    def window(c, yaw, w=0.95, h=1.05, shutters=True):
        R = Matrix.Rotation(yaw, 3, 'Z')        # yerel -Y = dışarı
        c = V(c)

        def b(x, y, z, sx, sy, sz, slot):
            m.box(c + R @ V((x, y, z)), (sx, sy, sz), slot, yaw=yaw)

        b(0, -0.02, 0, w + 0.22, 0.12, h + 0.22, 'mermer')
        b(0, -0.09, 0, w, 0.04, h, 'isik')
        b(0, -0.12, 0, 0.07, 0.03, h, 'ahsap_koyu')
        b(0, -0.12, 0.08, w, 0.03, 0.07, 'ahsap_koyu')
        b(0, -0.1, -h / 2 - 0.14, w + 0.36, 0.26, 0.1, 'mermer_koyu')
        if shutters:
            for k in (-1, 1):
                b(k * (w / 2 + 0.34), -0.06, 0, 0.42, 0.08, h + 0.1, 'kirmizi')
                for z in (-0.28, 0.0, 0.28):
                    b(k * (w / 2 + 0.34), -0.11, z, 0.36, 0.03, 0.06, 'ahsap_koyu')

    fy = cy - hd
    window((cx - 1.75, fy, z0 + 1.7), 0.0)
    window((cx + 1.75, fy, z0 + 1.7), 0.0)
    window((cx + hw, cy, z0 + 1.7), math.pi / 2)
    window((cx + hw, cy, zw + 0.75), math.pi / 2, 0.55, 0.55, False)
    # kapı ve sundurma
    m.box((cx, fy - 0.03, z0 + 1.35), (1.2, 0.12, 2.2), 'mermer')
    m.box((cx, fy - 0.1, z0 + 1.3), (0.92, 0.06, 2.05), 'ahsap')
    m.box((cx + 0.28, fy - 0.15, z0 + 1.3), (0.09, 0.05, 0.09), 'altin')
    m.box((cx, fy - 0.14, z0 + 1.95), (0.36, 0.03, 0.36), 'isik', yaw=0.0)
    m.box((cx, fy - 0.45, z0 + 0.38), (1.5, 0.8, 0.18), 'mermer_koyu')
    m.hexa([(cx - 0.8, fy - 0.7, z0 + 2.55), (cx + 0.8, fy - 0.7, z0 + 2.55), (cx + 0.8, fy, z0 + 2.85),
            (cx - 0.8, fy, z0 + 2.85), (cx - 0.8, fy - 0.7, z0 + 2.65), (cx + 0.8, fy - 0.7, z0 + 2.65),
            (cx + 0.8, fy, z0 + 2.98), (cx - 0.8, fy, z0 + 2.98)], 'cati')
    for k in (-0.7, 0.7):
        m.tube([V((cx + k, fy, z0 + 2.2)), V((cx + k, fy - 0.55, z0 + 2.62))], 0.05, 'ahsap_koyu', sides=4)
    # çiçek kutusu
    rnd = random.Random(12)
    for wx in (cx - 1.75, cx + 1.75):
        m.box((wx, fy - 0.27, z0 + 0.92), (1.25, 0.3, 0.24), 'ahsap')
        for i in range(7):
            p = V((wx - 0.5 + i * 0.165, fy - 0.3 + rnd.uniform(-0.05, 0.05), z0 + 1.1 + rnd.uniform(-0.03, 0.07)))
            m.ball(p, 0.1, ('mercan_pembe', 'yaprak', 'mercan_krem', 'yaprak')[i % 4], sub=1, sm=False)
    # fıçı
    bp = (cx - hw - 0.55, fy + 0.5, z0)
    m.lathe(bp, [(0.34, 0.0, 'ahsap'), (0.43, 0.3, 'metal'), (0.45, 0.38, 'ahsap'), (0.43, 0.72, 'metal'),
                 (0.41, 0.8, 'ahsap'), (0.33, 1.0, 'ahsap_koyu')], 10)


def _lantern(m, p, r=0.17):
    """Asılı fener: p = camın merkezi."""
    p = V(p)
    m.box(p, (r * 1.5, r * 1.5, r * 2.0), 'isik')
    for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        m.box(p + V((x * r * 0.8, y * r * 0.8, 0)), (0.035, 0.035, r * 2.1), 'metal')
    m.box(p - UP * r * 1.1, (r * 2.0, r * 2.0, 0.06), 'metal')
    m.lathe(p + UP * r * 1.02, [(r * 1.35, 0.0, 'metal'), (0.02, r * 0.9, 'metal')], 4, a0=math.pi / 4, cap_bot=True)
    m.tube([p + UP * r * 1.8, p + UP * (r * 1.9 + 0.22)], 0.018, 'metal', sides=4)


def _boat(m, c, yaw):
    c = V(c)
    R = Matrix.Rotation(yaw, 3, 'Z')
    L, B = 3.9, 0.82
    outer, inner = [], []
    ts = [0.0, 0.08, 0.2, 0.36, 0.55, 0.72, 0.86, 0.96, 1.0]
    for t in ts:          # t=0 pruva (-Y)
        y = -L / 2 + L * t
        w = B * math.sin(math.pi * min(1.0, 0.02 + 0.74 * t)) ** 0.75
        sheer = 0.55 + 0.3 * (1 - t) ** 3 + 0.08 * t ** 3
        keel = -0.28 + 0.45 * max(0.0, 0.25 - t) * 2.4
        sec = [(-w, sheer), (-w * 0.95, 0.24), (-w * 0.66, -0.08), (0.0, keel), (w * 0.66, -0.08), (w * 0.95, 0.24),
               (w, sheer)]
        outer.append([c + R @ V((x, y, z)) for x, z in sec])
        inner.append([c + R @ V((x * 0.87, y * 0.97, z if i in (0, 6) else z * 0.6 + 0.09))
                      for i, (x, z) in enumerate(sec)])
    O = [[m.v(p) for p in s] for s in outer]
    I = [[m.v(p) for p in s] for s in inner]
    for i in range(len(ts) - 1):
        for k in range(6):
            m.f((O[i][k + 1], O[i][k], O[i + 1][k], O[i + 1][k + 1]), 'kirmizi' if k not in (2, 3) else 'ahsap_koyu')
            m.f((I[i][k], I[i][k + 1], I[i + 1][k + 1], I[i + 1][k]), 'ahsap')
        m.f((O[i][0], I[i][0], I[i + 1][0], O[i + 1][0]), 'siva')
        m.f((I[i][6], O[i][6], O[i + 1][6], I[i + 1][6]), 'siva')
    # kıç aynası ve pruva
    m.f([O[-1][k] for k in range(7)], 'kirmizi')
    m.f([I[-1][k] for k in range(6, -1, -1)], 'ahsap')
    m.f((I[-1][0], O[-1][0], O[-1][6], I[-1][6]), 'siva')
    m.f([O[0][k] for k in range(6, -1, -1)], 'kirmizi')
    for s in (0, 6):
        m.tube([sec[s] + UP * 0.03 for sec in outer], 0.055, 'ahsap_koyu', sides=4)
    for t in (-0.75, 0.15, 1.05):
        m.box(c + R @ V((0, t, 0.36)), (1.28 if t < 1 else 1.2, 0.26, 0.07), 'ahsap', yaw=yaw)
    for k in (-1, 1):
        a = c + R @ V((k * 0.3, -1.15, 0.47))
        b = c + R @ V((k * 0.55, 1.2, 0.55))
        m.tube([a, b], 0.04, 'ahsap', sides=5)
        d = (a - b).normalized()
        m.box(a + d * 0.22, (0.2, 0.55, 0.035), 'mermer', yaw=yaw - k * 0.1)
    return c + R @ V((0, -L / 2, 0.82))


def _pot(m, c, yaw):
    R = Matrix.Rotation(yaw, 3, 'Z')
    c = V(c)
    for x in (-0.42, 0.42):
        m.tube([c + R @ V((x, 0.3 * math.cos(math.pi * i / 4), 0.06 + 0.4 * math.sin(math.pi * i / 4)))
                for i in range(5)], 0.025, 'ahsap', sides=4, caps=False)
    for i in (1, 2, 3):
        y, z = 0.3 * math.cos(math.pi * i / 4), 0.06 + 0.4 * math.sin(math.pi * i / 4)
        m.tube([c + R @ V((-0.44, y, z)), c + R @ V((0.44, y, z))], 0.018, 'halat', sides=4, caps=False)
    m.box(c + UP * 0.04, (0.95, 0.66, 0.07), 'ahsap_koyu', yaw=yaw)


def fener():
    _start(view=(0.5, -1.0, 0.16), dist=2.7)
    m = Mesh()
    az = 0.1
    C = (0.4, 0.8)
    blocks = [block(0.4, 0.9, 17.0, 11.8, 7.0, 501, tilt=0.0, sides=11, chips=0)]
    # ön yüz ve çevre payandaları: farklı yükseklikte, yarım kalan basamaklar
    for k, (x, y, w, d, h) in enumerate((
            (6.6, -3.3, 4.4, 3.6, 4.3), (8.2, -1.2, 4.0, 4.0, 6.0), (4.0, -4.3, 3.6, 2.8, 2.4), (8.9, 2.4, 4.0, 5.0, 4.6),
            (6.9, 5.0, 5.0, 4.0, 6.1), (1.8, 6.6, 6.0, 3.4, 5.0), (-3.2, 6.0, 5.0, 4.0, 3.6), (-7.0, 2.2, 4.4, 5.0, 5.4),
            (-8.2, -1.2, 4.2, 4.4, 3.4), (-5.8, -3.6, 4.0, 3.4, 2.2), (9.8, 0.4, 2.6, 3.0, 2.2), (2.0, -4.6, 3.0, 2.2, 1.4),
            (-6.6, 4.6, 3.4, 3.0, 2.0))):
        blocks.append(block(x, y, w, d, h, 510 + k, az=az, tilt=0.22, chips=3))
    rock_o, sr = rockmass('adacik', blocks, edge=1.35, amp=0.24, notch=0.5, seed=4, flat_top=7.0)
    main = lambda ang, z: sr(C, ang, z)
    m.mark('-')
    rubble(m, main, 51, 12, r=(0.4, 1.0), arc=(-0.95, 0.75))
    rubble(m, main, 53, 6, r=(0.3, 0.8), arc=(1.8, 4.1))
    # açıktaki kopuk parçalar
    for k, (x, y, rr, fl) in enumerate(((-12.3, -4.2, 1.3, 1.3), (-11.2, -5.6, 0.65, 0.9), (11.8, -4.6, 1.0, 1.1),
                                        (12.9, -3.0, 0.7, 2.2), (-11.6, -3.0, 0.6, 0.8))):
        frag(m, (x, y, 0.1), rr, 120 + k, flat=fl)
    weeds(m, main, 3, n=30, length=1.0, w=0.24)
    m.mark('kaya')
    _tower(m)
    m.mark('kule')
    cot = (4.45, 0.55, 7.0)
    _cottage(m, *cot)
    m.mark('ev')

    # ---- merdiven, iskele -------------------------------------------------
    front = min(main(math.radians(a), z).y for a in range(-118, -55, 4) for z in (1.4, 2.5, 3.5, 4.5, 5.5, 6.9))
    top_front = main(math.radians(-90), 7.0).y
    y1 = front - 0.15                    # üst kolun iç şeridi
    rnd = random.Random(3)

    def mass(segs, ya, yb):
        """segs: [(x0, x1, basamak yüksekliği)] artan x. Altı kırıklı kaya, üstü oyma basamak taşları."""
        x0, x1 = segs[0][0], segs[-1][1]
        mids = [((a + b) / 2, h) for a, b, h in segs]

        def line(x):
            if x <= mids[0][0]:
                return mids[0][1]
            for (a, ha), (b, hb) in zip(mids, mids[1:]):
                if x <= b:
                    return ha + (hb - ha) * (x - a) / (b - a)
            return mids[-1][1]

        nc = max(3, int((x1 - x0) / 0.62))
        nr = 9
        cols = []
        for i in range(nc + 1):
            col = []
            for j in range(nr + 1):
                x = x0 + (x1 - x0) * i / nc
                if 0 < i < nc:
                    x += rnd.uniform(-0.28, 0.28)
                t = j / nr
                if 0 < j < nr:
                    t += rnd.uniform(-0.38, 0.38) / nr
                z = -1.0 + (line(x) - 0.06 + 1.0) * t
                d = min(1.0, (1 - t) * 3.5)
                nz = noise.noise(V((x * 0.8 + z * 0.35, z * 0.75, ya))) + 0.6 * noise.noise(V((x * 2.1, z * 1.8, 3.1)))
                y = ya + 0.08 - d * (0.05 * (line(x) - z) + 0.34 * nz)
                col.append(m.v((x, y, z)))
            cols.append(col)
        for A, B in zip(cols, cols[1:]):
            for j in range(nr):
                if rnd.random() < 0.5:
                    m.f((A[j], B[j], B[j + 1]), 'kaya')
                    m.f((A[j], B[j + 1], A[j + 1]), 'kaya')
                else:
                    m.f((A[j], B[j], A[j + 1]), 'kaya')
                    m.f((B[j], B[j + 1], A[j + 1]), 'kaya')
        # yanlar (dışa dönük)
        for col, side in ((cols[0], -1), (cols[-1], 1)):
            for j in range(nr):
                a_, b_ = col[j].co, col[j + 1].co
                q = [a_, V((a_.x, yb, a_.z)), V((b_.x, yb, b_.z)), b_]
                m.poly(q if side < 0 else list(reversed(q)), 'kaya')
        for i, (a, b, h) in enumerate(segs):
            bot = min(line(a), line(b), h) - 0.3
            m.box(((a + b) / 2, (ya + 0.06 + yb) / 2, (h + bot) / 2), (b - a + 0.02, yb - ya - 0.06, h - bot),
                  'kaya', skip=('bot',))
            m.box(((a + b) / 2, ya + 0.16, h + 0.01), (b - a + 0.04, 0.34, 0.07), 'mermer_koyu', skip=('bot',))

    def flight(xa, xb, za, zb, ya, yb, n, pre=None, post=None):
        """pre / post: baştaki / sondaki sahanlık (x sınırı)."""
        dx = (xb - xa) / n
        segs = [(xa + dx * i, xa + dx * (i + 1), za + (zb - za) * (i + 1) / n) for i in range(n)]
        if pre is not None:
            segs.insert(0, (pre, xa, za))
        if post is not None:
            segs.append((xb, post, zb))
        segs = sorted((min(a, b), max(a, b), z) for a, b, z in segs)
        mass(segs, ya, yb)
        posts = []
        for i in range(0, n + 1, 3):
            t = i / n
            p = V((xa + (xb - xa) * t, ya + 0.12, za + (zb - za) * t))
            m.tube([p - UP * 0.1, p + UP * 0.95], 0.045, 'metal', sides=4)
            posts.append(p + UP * 0.92)
        for a, b in zip(posts, posts[1:]):
            m.tube([a, a.lerp(b, 0.5) - UP * 0.14, b], 0.028, 'halat', sides=4, caps=False)

    yA, yB = y1 - 1.0, y1 - 2.15
    flight(2.4, -3.4, 7.0, 3.9, yA, top_front + 1.2, 13, pre=3.9)
    flight(-3.4, 2.2, 3.9, 0.75, yB, yA + 0.3, 13, pre=-4.9, post=3.9)

    m.mark('merdiven')
    jx, j0, j1 = 3.05, yB + 0.05, yB - 5.4
    y = j0
    i = 0
    while y > j1:
        m.box((jx + rnd.uniform(-0.04, 0.04), y - 0.18, 0.68 + rnd.uniform(-0.012, 0.012)),
              (1.75 + rnd.uniform(-0.06, 0.1), 0.34, 0.1), 'ahsap', yaw=rnd.uniform(-0.025, 0.025), skip=('bot',))
        y -= 0.42
        i += 1
    for k in (-0.72, 0.72):
        m.box((jx + k, (j0 + j1) / 2, 0.55), (0.14, j0 - j1, 0.16), 'ahsap_koyu')
        tops = []
        for yy in (j0 - 0.6, j0 - 2.2, j0 - 3.8, j1 + 0.15):
            top = V((jx + k * 1.3, yy, 1.15 + rnd.uniform(-0.05, 0.1)))
            m.tube([V((top.x, yy, -2.0)), top], 0.13, 'ahsap_koyu', sides=5)
            m.tube([top - UP * 0.24, top - UP * 0.12], 0.155, 'halat', sides=5, caps=False)
            tops.append(top - UP * 0.18)
        if k < 0:
            for a, b in zip(tops, tops[1:]):
                m.tube([a, a.lerp(b, 0.25) - UP * 0.2, a.lerp(b, 0.5) - UP * 0.27, a.lerp(b, 0.75) - UP * 0.2, b],
                       0.035, 'halat', sides=4, caps=False)
    # iskele ucunda asılı fener
    px, py = jx - 0.95, j1 + 0.15
    m.tube([V((px, py, 0.9)), V((px, py, 2.75))], 0.08, 'ahsap_koyu', sides=6)
    m.tube([V((px, py, 2.66)), V((px + 0.62, py, 2.72))], 0.05, 'ahsap_koyu', sides=4)
    _lantern(m, (px + 0.56, py, 2.22))
    # tekne
    bow = _boat(m, (jx + 2.15, j1 + 2.3, 0.0), 0.12)
    m.tube([bow, bow.lerp(V((jx + 0.93, j1 + 0.15, 1.0)), 0.5) - UP * 0.35, V((jx + 0.93, j1 + 0.15, 1.0))],
           0.03, 'halat', sides=4)
    # ıstakoz sepetleri, halat kangalı
    _pot(m, (jx - 0.3, j0 - 1.3, 0.74), 1.45)
    _pot(m, (jx - 0.38, j0 - 2.05, 0.74), 1.75)
    _pot(m, (jx - 0.34, j0 - 1.66, 1.2), 1.55)
    coil = []
    for i in range(27):
        t = i / 26
        a = t * TAU * 3.0
        rr = 0.42 - 0.2 * t
        coil.append(V((jx + 0.3 + rr * math.cos(a), j1 + 1.5 + rr * math.sin(a), 0.77 + 0.09 * t)))
    m.tube(coil, 0.045, 'halat', sides=4)

    m.mark('iskele')
    # ---- teras ayrıntıları -------------------------------------------------
    # taş duvar: terasın ön-sağ kenarını izler
    pts = [main(math.radians(a), 6.99) for a in range(-66, 40, 2)]
    c = V((0.4, 0.8, 7.0))
    pts = [c.lerp(p, 0.93) for p in pts]
    acc = 0.0
    for a, b in zip(pts, pts[1:]):
        d = b - a
        acc += d.length
        while acc > 0.75:
            acc -= 0.75
            p = b - d.normalized() * acc
            h = rnd.uniform(0.55, 0.75)
            yaw = math.atan2(d.y, d.x)
            m.box((p.x, p.y, 6.9 + h / 2), (0.72, 0.42, h), 'mermer_koyu', yaw=yaw + rnd.uniform(-0.06, 0.06), skip=('bot', 'top'))
            m.box((p.x, p.y, 6.95 + h), (0.8, 0.52, 0.12), 'mermer', yaw=yaw, skip=('bot',))
    # sokak lambası
    lx, ly = 1.15, -2.7
    m.tube([V((lx, ly, 6.9)), V((lx, ly, 9.7))], [0.11, 0.07], 'metal', sides=6)
    m.tube([V((lx, ly, 9.6)), V((lx - 0.25, ly, 9.85)), V((lx - 0.55, ly, 9.75))], 0.045, 'metal', sides=4)
    _lantern(m, (lx - 0.55, ly, 9.3), 0.2)
    # çamaşır ipi (ev ile doğu kenarı arasında)
    a, b = V((8.55, -1.5, 8.85)), V((8.55, 2.7, 8.85))
    for p in (a, b):
        m.tube([V((p.x, p.y, 6.6)), p + UP * 0.1], 0.07, 'ahsap', sides=5)
    line = [a.lerp(b, i / 8) - UP * 0.28 * math.sin(math.pi * i / 8) for i in range(9)]
    m.tube(line, 0.02, 'halat', sides=4, caps=False)
    for i0, slot, h in ((1, 'yelken', 0.85), (3, 'kirmizi', 0.65), (5, 'yelken', 1.0)):
        p, q = line[i0], line[i0 + 1]
        mid = p.lerp(q, 0.5) + V((0.12, 0, -h * 0.5))
        m.two([p, mid, q], slot)
        m.two([p, p - UP * h + V((0.18, 0.02, 0)), mid], slot)
        m.two([q, mid, q - UP * h + V((0.14, -0.02, 0))], slot)
        m.two([mid, p - UP * h + V((0.18, 0.02, 0)), q - UP * h + V((0.14, -0.02, 0))], slot)
    # ot tutamları, çalılar
    c = V((0.4, 0.8, 7.0))
    for i in range(18):
        ang = TAU * i / 18 + rnd.uniform(-0.1, 0.1)
        p = c.lerp(main(ang, 6.99), rnd.uniform(0.86, 0.97))
        if p.y < -2.0 and -1.0 < p.x < 4.5:
            continue
        tuft(m, p, rnd.uniform(0.35, 0.6), rnd.uniform(0.35, 0.65), n=5, seed=i)
    for i, (x, y) in enumerate(((6.6, -3.6), (8.4, -1.6), (8.9, 3.0), (-7.4, 1.6), (-8.4, -1.6), (-5.6, -3.8),
                                (2.0, 6.8), (6.8, 5.4))):
        ok, loc, _, _ = rock_o.ray_cast(V((x, y, 14)), V((0, 0, -1)))
        if ok:
            tuft(m, loc, 0.55, 0.55, n=7, seed=i + 40)
    for p, rr in (((0.9, 3.4, 7.2), 0.8), ((1.8, 3.9, 7.1), 0.6), ((7.2, 3.4, 7.1), 0.55)):
        m.ball(p, rr, 'yaprak', sub=1, sc=(1.2, 1.0, 0.75), amp=0.4, seed=int(p[0]), sm=False) if rr > 0.7 else m.ball(p, rr, 'yaprak', sub=1, sc=(1.2, 1.0, 0.8), amp=0.4, seed=3, sm=False)
    polyps(m, main(math.radians(-132), 0.9), 3, 0.35, 1, r=0.13)
    polyps(m, main(math.radians(-40), 1.0), 3, 0.35, 2, r=0.13)

    m.mark('teras')
    o = _join([m.obj('fener'), rock_o])
    near_tint(o, seed=5)
    moss_tint(o)
    cx, cy = TOWER.x, TOWER.y

    def paint(p, n, slot):
        if slot == 'siva':
            v = 0.95 + 0.07 * fbm(p, 0.9)
            if p.z > 8.2:
                st = noise.noise(V((p.x * 2.6, p.y * 2.6, p.z * 0.22)))
                v -= 0.22 * max(0.0, st - 0.05)
                # pencere altlarından akan rutubet
                a = math.atan2(p.y - cy, p.x - cx)
                for wa, h in ((-118, 3.6), (-62, 8.6), (-108, 10.0), (-55, 14.9)):
                    dz = 8.0 + h - 0.8 - p.z
                    if 0 <= dz < 2.6 and abs(a - math.radians(wa)) < 0.2:
                        v -= 0.2 * (1 - dz / 2.6)
                if any(abs((p.z - 8.0 - 2.0) - 2.6 * i) < 0.03 for i in range(6)):
                    v *= 0.8
            v = min(1.0, v)
            low = smooth(0.0, 1.5, p.z - (8.0 if p.x < 0.9 else 7.3))
            return (v * (0.82 + 0.18 * low), v * (0.86 + 0.14 * low), v * (0.82 + 0.18 * low) * 0.97)
        if slot == 'kirmizi':
            v = 0.82 + 0.3 * fbm(p, 1.2) - 0.2 * max(0.0, noise.noise(V((p.x * 3, p.y * 3, p.z * 0.3))) - 0.1)
            return max(0.55, min(1.0, v))
        if slot == 'cati':
            row = int((p.z - 9.7) / 0.29)
            return max(0.6, min(1.0, 0.86 + 0.12 * (row % 2) + 0.35 * noise.noise(V((p.x * 1.7, row * 2.3, p.y)))))
        if slot in ('mermer', 'mermer_koyu'):
            return max(0.6, min(1.0, 0.86 + 0.3 * noise.noise(p * 1.9)))
        if slot in ('ahsap', 'ahsap_koyu'):
            return max(0.6, min(1.0, 0.85 + 0.35 * noise.noise(V((p.x * 2.3, p.y * 2.3, p.z * 4)))))
        return 1.0
    tint(o, paint)
    sea_tint(o, wet=0.8, grime=0.14, scale=0.45, slots=NOT_ROCK)
    lens = (TOWER.x, TOWER.y, LENS_Z)
    print('[model] mercek merkezi (Blender) %.2f %.2f %.2f' % lens)
    _end(o, 16500, ao_dist=1.8)


# ----------------------------------------------------------------------------- deniz_kasaba
HILLS = [  # (cx, cy, rx, ry, H, üs)
    (-28, 12, 68, 40, 49, 0.62), (-78, 8, 40, 30, 27, 0.5), (-48, 30, 46, 20, 56, 0.5), (-100, -2, 17, 16, 13, 0.35),
    (76, 14, 34, 30, 37, 0.45), (92, 20, 24, 24, 27, 0.4)]


def _town_h(x, y):
    """Ada yüksekliği (teraslı). Deniz: -4."""
    wx = x + 5.0 * noise.noise(V((x * 0.045, y * 0.045, 1.3)))
    wy = y + 5.0 * noise.noise(V((x * 0.045, y * 0.045, 7.1)))
    h = -4.0
    for cx, cy, rx, ry, H, e in HILLS:
        q = 1 - ((wx - cx) / rx) ** 2 - ((wy - cy) / ry) ** 2
        if q > 0:
            h = max(h, max(2.8, H * q ** e))
    cleft = abs(x - 43.5 - 2.5 * noise.noise(V((y * 0.11, 0.3, 5.5))))
    if cleft < 9.5 and y < 22:
        h = -4.0
    if h > 3.0:
        step = 7.5
        u = h / step
        f = u - math.floor(u)
        h = max(2.8, step * (math.floor(u) + smooth(0.55, 0.95, f)) + 0.35 * f * step * 0.3)
        h += 1.6 * noise.noise(V((x * 0.09, y * 0.09, 3.0)))
    return h


def _terrain(m):
    xs = [-124 + 4.75 * i for i in range(50)]
    ys = [-36 + 4.5 * j for j in range(21)]
    grid = []
    for j, y in enumerate(ys):
        row = []
        for i, x in enumerate(xs):
            px = x + 1.3 * noise.noise(V((x * 0.31, y * 0.31, 0.5)))
            py = y + 1.3 * noise.noise(V((x * 0.31, y * 0.31, 9.5)))
            row.append((px, py, _town_h(px, py)))
        grid.append(row)
    cache = {}

    def vert(i, j):
        if (i, j) not in cache:
            cache[i, j] = m.v(grid[j][i])
        return cache[i, j]

    for j in range(len(ys) - 1):
        for i in range(len(xs) - 1):
            c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            if all(grid[b][a][2] <= -3.9 for a, b in c):
                continue
            v = [V(grid[b][a]) for a, b in c]
            d1, d2 = abs(v[0].z - v[2].z), abs(v[1].z - v[3].z)
            tris = ((0, 1, 2), (0, 2, 3)) if d1 < d2 else ((0, 1, 3), (1, 2, 3))
            for t in tris:
                p0, p1, p2 = (v[k] for k in t)
                n = (p1 - p0).cross(p2 - p0).normalized()
                z = (p0.z + p1.z + p2.z) / 3
                g = noise.noise(V((p0.x * 0.055, p0.y * 0.055, 4.4)))
                if z < 1.5:
                    slot = 'kaya'
                elif n.z > 0.8:
                    slot = 'yosun' if g > 0.0 else 'mermer_koyu'
                elif n.z > 0.5:
                    slot = 'yosun' if g > 0.22 else 'kaya_acik'
                else:
                    slot = 'kaya_acik' if g > 0.2 else 'kaya'
                m.f([vert(*c[k]) for k in t], slot)


LIT = [0]


def _pane(m, c, R, w, h, slot, depth=0.45):
    """Cepheden dışarı taşan pencere (yerel -Y dışarı); arka yüzü yok."""
    hw, hh = w / 2, h / 2
    if slot == 'isik':
        LIT[0] += 1
    f = [c + R @ V((x, -depth, z)) for x, z in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh))]
    b = [c + R @ V((x, 0.05, z)) for x, z in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh))]
    m.poly(f, slot)
    for k in (1, 3):
        j = (k + 1) % 4
        m.poly([f[j], f[k], b[k], b[j]], 'ahsap_koyu' if slot == 'metal' else 'mermer_koyu')


def _house(m, c, yaw, w, d, h, rise, wall, roof, rnd, z_low, lit, chimney=True, gable_front=False):
    """c: zemin kat döşemesi merkezi; z_low: temel altı."""
    c = V(c)
    R = Matrix.Rotation(yaw, 3, 'Z')
    hw, hd = w / 2, d / 2
    P = lambda x, y, z: c + R @ V((x, y, z))
    base = [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]
    lo = [P(x, y, z_low - c.z) for x, y in base]
    mid = [P(x, y, 0.0) for x, y in base]
    top = [P(x, y, h) for x, y in base]
    for k in range(4):
        j = (k + 1) % 4
        m.poly([lo[k], lo[j], mid[j], mid[k]], 'mermer_koyu')
        m.poly([mid[k], mid[j], top[j], top[k]], wall)
    o = 0.45
    if gable_front:      # mahya Y boyunca
        ex, ey = hw + o, hd + o
        r0, r1 = P(0, -ey, h + rise), P(0, ey, h + rise)
        e = [P(-ex, -ey, h - 0.25), P(ex, -ey, h - 0.25), P(ex, ey, h - 0.25), P(-ex, ey, h - 0.25)]
        m.poly([e[1], e[2], r1, r0], roof)
        m.poly([e[3], e[0], r0, r1], roof)
        m.poly([P(-hw, -hd, h), P(hw, -hd, h), P(0, -hd, h + rise - 0.3)], wall)
        m.poly([P(hw, hd, h), P(-hw, hd, h), P(0, hd, h + rise - 0.3)], wall)
    else:                # mahya X boyunca
        ex, ey = hw + o, hd + o
        r0, r1 = P(-ex, 0, h + rise), P(ex, 0, h + rise)
        e = [P(-ex, -ey, h - 0.25), P(ex, -ey, h - 0.25), P(ex, ey, h - 0.25), P(-ex, ey, h - 0.25)]
        m.poly([e[0], e[1], r1, r0], roof)
        m.poly([e[2], e[3], r0, r1], roof)
        m.poly([P(hw, -hd, h), P(hw, hd, h), P(hw, 0, h + rise - 0.3)], wall)
        m.poly([P(-hw, hd, h), P(-hw, -hd, h), P(-hw, 0, h + rise - 0.3)], wall)
    if chimney:
        x = rnd.uniform(-0.3, 0.3) * w
        m.box(P(x, 0.18 * d, h + rise * 0.85), (0.9, 0.9, 1.9), 'mermer_koyu', yaw=yaw, skip=('bot',))
    # pencereler: ön cephede ızgara, yanlarda tek tük
    cols = 2 if w < 7 else 3
    floors = 1 if h < 4.6 else 2 if h < 7.5 else 3
    spots = [((-hw + w * (i + 0.5) / cols, -hd, 1.6 + 2.7 * fl), 0.0) for fl in range(floors) for i in range(cols)]
    rnd.shuffle(spots)
    for k, (p, a) in enumerate(spots[:lit + (1 if rnd.random() < 0.5 else 0)]):
        ww = rnd.uniform(1.45, 2.0)
        _pane(m, P(*p), R @ Matrix.Rotation(a, 3, 'Z'), ww, rnd.uniform(1.7, 2.3), 'isik' if k < lit else 'metal')
    if rnd.random() < 0.35:
        side = rnd.choice((-1, 1))
        _pane(m, P(side * hw, 0, 1.8), R @ Matrix.Rotation(side * math.pi / 2, 3, 'Z'), 1.3, 1.8, 'isik')


def kasaba():
    _start(view=(0.28, -1.0, 0.2), dist=2.0)
    m = Mesh()
    rnd = random.Random(8)
    _terrain(m)

    church = V((-36.0, 17.0, 0.0))
    church.z = max(_town_h(church.x + dx, church.y + dy) for dx in (-8, 0, 8) for dy in (-5, 0, 5))
    placed = [(church.x, church.y, 12.0, church.z), (church.x + 10, church.y, 8.0, church.z)]

    def free(x, y, z, r):
        return all(math.hypot(x - a, y - b) > (r + c) * 0.88 or abs(z - zz) > 9.5 for a, b, c, zz in placed)

    def contour(x, level):
        y = -38.0
        while y < 36:
            if _town_h(x, y) >= level:
                return y
            y += 0.8
        return None

    count = 0
    walls = ('siva', 'siva', 'kemik', 'siva', 'mercan_krem', 'kum', 'kemik', 'siva')
    for level in (3.0, 9.0, 12.5, 16.0, 23.5, 27.0, 31.0, 38.5, 45.0):
        x = -114.0 + rnd.uniform(0, 4)
        while x < 104:
            w, d = rnd.uniform(5.4, 8.6), rnd.uniform(5.0, 7.0)
            y = contour(x, level)
            if y is not None:
                y += d * 0.55 + rnd.uniform(0.2, 1.8)
                z = _town_h(x, y)
                if z >= level - 1.0 and z < level + 9 and free(x, y, z, w / 2):
                    y2 = contour(x + 4, level)
                    y1 = contour(x - 4, level)
                    yaw = math.atan2(y2 - y1, 8) * 0.7 if y1 is not None and y2 is not None else 0.0
                    yaw = max(-0.6, min(0.6, yaw)) + rnd.uniform(-0.22, 0.22)
                    floor = max(level, z - 0.3)
                    R = Matrix.Rotation(yaw, 3, 'Z')
                    low = min(_town_h(*(V((x, y, 0)) + R @ V((a * w / 2, b * d / 2, 0))).xy) for a in (-1, 1) for b in (-1, 1))
                    low = max(-2.0, min(low, floor - 0.5) - 0.8)
                    h = rnd.choice((3.9, 5.2, 5.6, 6.4, 8.0 if level < 25 else 5.4))
                    lit = rnd.choice((1, 1, 2, 2, 0, 1))
                    _house(m, (x, y, floor), yaw, w, d, h, rnd.uniform(2.2, 3.6), rnd.choice(walls),
                           'kirmizi' if rnd.random() < 0.38 else 'cati', rnd, low, lit,
                           chimney=rnd.random() < 0.6, gable_front=rnd.random() < 0.35)
                    placed.append((x, y, w / 2, floor))
                    count += 1
            x += w * rnd.uniform(0.85, 1.5)
    print('[model] ev sayısı', count)

    # sokak lambaları: yamaç yolları boyunca sıcak ışık noktaları
    for level in (9.0, 19.0, 31.0):
        x = -100.0 + level
        while x < 96:
            y = contour(x, level)
            if y is not None and abs(x - 43.5) > 12 and _town_h(x, y) < level + 7:
                y += 0.7                                    # teras kenarının içinde: direk zemine basar
                z = _town_h(x, y)
                m.box((x, y, z + 1.0), (0.4, 0.4, 5.0), 'metal', skip=('bot', 'top'))
                m.box((x, y, z + 4.0), (0.95, 0.95, 0.95), 'isik', skip=('bot',))
            x += rnd.uniform(11.0, 19.0)

    # ---- kilise ------------------------------------------------------------
    cz = church.z
    _house(m, (church.x + 5, church.y, cz), 0.0, 17.0, 9.0, 8.0, 5.5, 'siva', 'cati', rnd, cz - 8, 0, chimney=False)
    for i in range(4):
        _pane(m, V((church.x - 0.2 + i * 3.6, church.y - 4.5, cz + 4.2)), Matrix.Identity(3), 1.5, 3.4, 'isik')
    tx, ty = church.x - 6.5, church.y - 0.8
    m.box((tx, ty, cz + 6.0), (7.0, 7.0, 28.0), 'siva', skip=('bot',))
    for z in (cz + 12.5, cz + 20.0):
        m.box((tx, ty, z), (7.9, 7.9, 0.8), 'mermer_koyu')
    for dx, dy, yaw in ((0, -3.5, 0.0), (3.5, 0, math.pi / 2), (-3.5, 0, -math.pi / 2)):
        R = Matrix.Rotation(yaw, 3, 'Z')
        _pane(m, V((tx + dx, ty + dy, cz + 16.5)), R, 1.8, 3.4, 'isik')
        _pane(m, V((tx + dx, ty + dy, cz + 7.0)), R, 1.3, 2.4, 'isik')
    for dx, dy in ((-3.4, -3.4), (3.4, -3.4), (3.4, 3.4), (-3.4, 3.4)):
        m.lathe((tx + dx, ty + dy, cz + 20.3), [(0.9, 0, 'mermer'), (0.02, 3.2, 'mermer')], 4, a0=math.pi / 4)
    m.lathe((tx, ty, cz + 20.3), [(3.9, 0, 'cati'), (3.0, 1.6, 'cati'), (1.5, 9.0, 'cati'), (0.2, 17.0, 'metal')], 8,
            a0=math.pi / 8)
    m.tube([V((tx, ty, cz + 37)), V((tx, ty, cz + 41))], 0.25, 'altin', sides=4)
    m.box((tx, ty, cz + 39.6), (1.9, 0.4, 0.4), 'altin')

    # ---- kıyı: rıhtım, iskeleler, fenerler ---------------------------------
    def shore(x):
        y = contour(x, 2.0)
        return None if y is None else V((x, y - 2.2, 0.0))

    quay = [shore(-108 + 8.0 * i) for i in range(19)]
    for a, b in zip(quay, quay[1:]):
        if a is None or b is None or abs(a.y - b.y) > 16:
            continue
        d = b - a
        mid = (a + b) / 2
        m.box(mid + V((0, 1.0, 0.6)), (d.length + 1.0, 4.4, 4.4), 'mermer_koyu', yaw=math.atan2(d.y, d.x), skip=('bot',))
    lamps = 0
    for i, p in enumerate(quay):
        if p is None or not -95 < p.x < 40:
            continue
        for q in [p] + ([p.lerp(quay[i + 1], 0.55)] if i + 1 < len(quay) and quay[i + 1] else []):
            y = q.y - 0.3
            m.box((q.x, y, 4.6), (0.45, 0.45, 3.8), 'metal', skip=('bot',))
            m.box((q.x, y, 6.9), (1.15, 1.15, 1.15), 'isik')
            m.lathe((q.x, y, 7.45), [(1.05, 0, 'metal'), (0.02, 0.8, 'metal')], 4, a0=math.pi / 4, cap_bot=True)
            lamps += 1
    piers = []
    for px in (-70.0, -38.0, -4.0):
        p = shore(px)
        piers.append(p)
        m.box((px, p.y - 9, 2.1), (3.4, 18, 0.7), 'ahsap')
        for k in range(5):
            for s in (-1.4, 1.4):
                m.box((px + s, p.y - 1.5 - 4 * k, 0.0), (0.7, 0.7, 5.6 if k % 2 else 4.6), 'ahsap_koyu', skip=('bot',))
        m.box((px, p.y - 17.5, 3.9), (0.45, 0.45, 3.2), 'metal', skip=('bot',))
        m.box((px, p.y - 17.5, 5.9), (1.1, 1.1, 1.1), 'isik')

    def boat(c, yaw, L, hull, sail):
        c = V(c)
        R = Matrix.Rotation(yaw, 3, 'Z')
        B = L * 0.17
        outline = [(-L / 2, 0), (-L * 0.2, -B), (L * 0.32, -B * 0.92), (L / 2, -B * 0.55), (L / 2, B * 0.55),
                   (L * 0.32, B * 0.92), (-L * 0.2, B)]
        top = [c + R @ V((x, y, 1.6 + (0.6 if x < -L * 0.4 else 0))) for x, y in outline]
        bot = [c + R @ V((x * 0.85, y * 0.45, -0.8)) for x, y in outline]
        for k in range(len(outline)):
            j = (k + 1) % len(outline)
            m.poly([bot[k], bot[j], top[j], top[k]], hull)
        m.poly(top, 'ahsap')
        H = L * rnd.uniform(0.95, 1.35)
        m.tube([c + UP * 1.4, c + UP * H], [0.32, 0.22], 'ahsap_koyu', sides=4, caps=False)
        m.tube([c + UP * 3.0, c + R @ V((L * 0.42, 0, 3.0))], 0.24, 'ahsap_koyu', sides=4)
        if sail:
            m.two([c + R @ V((0.3, 0, 3.4)), c + R @ V((L * 0.4, 0, 3.4)), c + UP * H * 0.92], 'yelken')
        else:
            m.tube([c + UP * 3.5, c + R @ V((L * 0.4, 0, 3.5))], [0.5, 0.28], 'yelken', sides=4)
        if rnd.random() < 0.6:
            m.box(c + R @ V((L * 0.28, 0, 2.3)), (1.8, 1.5, 1.4), 'siva', yaw=yaw)
            _pane(m, c + R @ V((L * 0.28, -0.75, 2.4)), R, 0.7, 0.7, 'isik', depth=0.2)

    for i, px in enumerate((-70.0, -38.0, -4.0)):
        p = piers[i]
        for k, side in enumerate((-1, 1, -1)):
            if i == 2 and k == 2:
                continue
            boat((px + side * (5.5 + k), p.y - 5 - 5 * k, 0.0), rnd.uniform(-0.25, 0.25) + (math.pi if k else 0),
                 rnd.uniform(8.5, 12.0), rnd.choice(('kirmizi', 'ahsap_koyu', 'siva', 'cati')), k == 2)
    for x, y in ((22, -30), (40, -40), (60, -34)):
        boat((x, y, 0.0), rnd.uniform(-0.6, 0.6), rnd.uniform(9, 13), rnd.choice(('kirmizi', 'siva')), x == 40)

    # dalgakıran ve küçük liman feneri
    root = shore(92.0) or V((92, -4, 0))
    mole = [root + V((0, 3, 0)), V((101, -26, 0)), V((96, -42, 0)), V((80, -52, 0)), V((60, -55, 0))]
    for a, b in zip(mole, mole[1:]):
        d = b - a
        yaw = math.atan2(d.y, d.x)
        mid = (a + b) / 2
        m.box(mid + UP * 0.2, (d.length + 3.0, 6.0, 4.4), 'mermer_koyu', yaw=yaw, skip=('bot',))
        m.box(mid + UP * 2.7, (d.length + 3.0, 6.6, 0.7), 'mermer', yaw=yaw)
    for p in mole[1:-1]:
        m.box(p + UP * 4.0, (0.45, 0.45, 2.4), 'metal', skip=('bot',))
        m.box(p + UP * 5.6, (1.1, 1.1, 1.1), 'isik')
    lx, ly = 60.0, -55.0
    m.lathe((lx, ly, 0), [(5.2, -3, 'mermer_koyu'), (4.6, 3.4, 'mermer'), (3.3, 3.5, 'siva'), (2.75, 8.0, 'siva'),
                          (2.55, 8.05, 'kirmizi'), (2.3, 11.2, 'kirmizi'), (2.25, 11.25, 'siva'), (1.95, 15.5, 'siva'),
                          (3.0, 15.8, 'metal'), (3.0, 16.6, 'metal'), (1.9, 16.7, 'metal')], 10)
    m.lathe((lx, ly, 0), [(1.7, 16.7, 'isik'), (1.7, 19.0, 'metal'), (2.3, 19.2, 'cati'), (1.6, 20.6, 'cati'),
                          (0.1, 21.8, 'metal')], 10, cap_bot=True)
    for a in (-1.9, -1.0):
        _pane(m, V((lx + 2.6 * math.cos(a), ly + 2.6 * math.sin(a), 6.0)), Matrix.Rotation(a + math.pi / 2, 3, 'Z'),
              1.0, 1.7, 'isik')

    # ---- kemerli köprü -----------------------------------------------------
    x0, x1, zd, by, bw = 26.0, 61.0, 20.0, 4.0, 5.0
    cxm, span, rise, spring = 43.5, 11.5, 11.0, 5.5
    n = 16
    xs = [x0, cxm - span - 3] + [cxm - span * math.cos(math.pi * i / n) for i in range(n + 1)] + [cxm + span + 3, x1]

    def under(x):
        t = (x - cxm) / span
        return spring + rise * math.sqrt(max(0.0, 1 - t * t)) if abs(t) <= 1 else -2.5

    for a, b in zip(xs, xs[1:]):
        inside = abs((a + b) / 2 - cxm) < span
        za, zb = (under(a), under(b)) if inside else (-2.5, -2.5)
        ya, yb = by - bw / 2, by + bw / 2
        m.hexa([(a, ya, za), (b, ya, zb), (b, yb, zb), (a, yb, za), (a, ya, zd), (b, ya, zd), (b, yb, zd), (a, yb, zd)],
               'mermer_koyu', skip=('bot',) if not inside else ())
        if inside:
            for y in (ya - 0.3, yb + 0.3):
                m.tube([V((a, y, za)), V((b, y, zb))], 0.55, 'mermer', sides=4)
    for y in (by - bw / 2 + 0.3, by + bw / 2 - 0.3):
        m.box(((x0 + x1) / 2, y, zd + 0.6), (x1 - x0, 0.6, 1.2), 'mermer', skip=('bot',))
    for x in (x0 + 5, cxm - 6, cxm + 6, x1 - 5):
        m.box((x, by - bw / 2 + 0.3, zd + 2.4), (0.4, 0.4, 2.6), 'metal', skip=('bot',))
        m.box((x, by - bw / 2 + 0.3, zd + 4.0), (1.0, 1.0, 1.0), 'isik')

    # ---- ağaçlar, kayalıklar -----------------------------------------------
    trees = 0
    tries = 0
    while trees < 50 and tries < 3000:
        tries += 1
        x, y = rnd.uniform(-116, 108), rnd.uniform(-26, 44)
        z = _town_h(x, y)
        if z < 6 or not free(x, y, z, 1.4) or (24 < x < 63 and -4 < y < 9):
            continue
        r = rnd.uniform(1.6, 3.1)
        if rnd.random() < 0.28:
            m.lathe((x, y, z - 0.8), [(r * 0.42, 0, 'yaprak'), (r * 0.55, r * 1.1, 'yaprak'), (0.05, r * 3.6, 'yaprak')],
                    6, cap_top=False)
        else:
            m.ball((x, y, z + r * 0.55), r, 'yaprak', sub=1, sc=(1.25, 1.1, 0.95), amp=0.3, seed=trees, sm=True)
        trees += 1
    for k, (x, y, rx, ry, h) in enumerate(((-122, -16, 6, 5, 9), (-112, -28, 3.5, 3, 4), (116, 6, 7, 6, 16),
                                            (112, -10, 3, 3, 5), (44, -10, 4, 4, 6), (-92, -26, 3, 3, 3))):
        crag(m, x, y, rx, ry, h, seed=60 + k, sides=9, step=(3, 5), taper=0.45, base=-3, moss_z=4, dome=1.0, bands=False)

    o = m.obj('kasaba')
    rock_tint(o, 0.09, seed=8)

    def strata(p, n, slot):
        if slot not in ('kaya', 'kaya_acik') or p.z < 2:
            return 1.0
        z = p.z + 0.09 * p.x + 3.0 * noise.noise(V((p.x * 0.05, p.y * 0.05, 2.2)))
        v = 0.8 + 0.45 * noise.noise(V((z * 0.33, 4.0, 0.5))) - 0.2 * max(0.0, noise.noise(V((p.x * 0.3, p.y * 0.3, z * 0.04))))
        v = max(0.52, min(1.0, v))
        return (v, v * 0.98, v * 0.95)
    tint(o, strata)
    moss_tint(o, 0.08)

    def paint(p, n, slot):
        if slot in ('siva', 'kemik', 'kum', 'mercan_krem'):
            v = 0.86 + 0.3 * noise.noise(V((p.x * 0.16, p.y * 0.16, p.z * 0.05)))
            return max(0.6, min(1.0, v))
        if slot in ('cati', 'kirmizi', 'mermer', 'mermer_koyu', 'yaprak'):
            v = 0.84 + 0.45 * noise.noise(p * 0.23)
            return max(0.55, min(1.0, v))
        return 1.0
    tint(o, paint)
    sea_tint(o, wet=3.0, grime=0.12, scale=0.04)
    print('[model] liman lambası %d, ışıklı pencere %d' % (lamps, LIT[0]))
    _end(o, 11000, ao_dist=6.0, strength=0.65, ground=None)


# ----------------------------------------------------------------------------- deniz_adalar
K = 12.0        # bloklar 1/K ölçekte kurulur


def _b(x, y, w, d, top, seed, z0=-8.0, tilt=0.16, az=0.2, chips=3, sides=6, lean=(0.0, 0.0)):
    return block(x / K, y / K, w / K, d / K, top / K, seed, z0=z0 / K, tilt=tilt, az=az, chips=chips, sides=sides,
                 lean=lean, under=False)


def adalar():
    _start(view=(0.12, -1.0, 0.13), dist=2.15)
    isles = {
        # doğal kemer: iki ayak, köşe dolguları, kiriş
        'kemer': [_b(20, -6, 40, 34, 60, 701, sides=8), _b(104, -6, 36, 30, 54, 702, sides=8),
                  _b(36, -6, 26, 28, 62, 703, z0=26, chips=2), _b(88, -5, 26, 26, 60, 704, z0=28, chips=2),
                  _b(52, -6, 44, 30, 71, 705, z0=40, tilt=0.22, az=0.0, sides=8, chips=2),
                  _b(76, -5, 46, 26, 68, 707, z0=42, tilt=0.18, az=0.3, sides=8, chips=2),
                  _b(63, -6, 68, 22, 66, 709, z0=47, tilt=0.12, chips=1, sides=7),
                  _b(6, -12, 22, 22, 28, 706), _b(118, -2, 18, 18, 17, 708)],
        # yüksek karst kuleleri (batı)
        'kule': [_b(-178, 4, 46, 40, 118, 711, lean=(0.04, 0.0)), _b(-163, -6, 28, 28, 84, 712),
                 _b(-193, -4, 26, 30, 56, 713), _b(-172, -14, 30, 20, 30, 714)],
        'kule2': [_b(-138, -18, 30, 28, 77, 721, lean=(-0.05, 0.0), tilt=0.3), _b(-126, -20, 22, 20, 38, 722)],
        'kule3': [_b(-214, -14, 28, 26, 50, 731, tilt=0.3), _b(-226, -8, 18, 18, 28, 732)],
        'igne': [_b(-63, 26, 22, 20, 92, 741, lean=(0.07, 0.0), tilt=0.34), _b(-54, 28, 20, 20, 48, 742),
                 _b(-38, 28, 36, 28, 34, 743), _b(-72, 22, 18, 16, 22, 744)],
        'masa': [_b(172, 18, 66, 46, 40, 751, tilt=0.1, az=3.3, sides=8), _b(196, 14, 40, 34, 50, 752, tilt=0.2),
                 _b(146, 14, 30, 26, 24, 753)],
        'egik': [_b(242, -2, 32, 30, 84, 761, lean=(-0.1, 0.0), tilt=0.45, az=0.1), _b(229, -6, 24, 24, 46, 762),
                 _b(215, -20, 20, 18, 25, 763)],
    }
    for k, (x, y, w, h) in enumerate(((-266, 8, 28, 10), (-247, -6, 13, 17), (-108, -34, 34, 8), (-88, -28, 12, 16),
                                      (-6, -20, 24, 7), (7, -30, 10, 12), (136, -36, 18, 14), (268, 14, 22, 8),
                                      (110, 34, 26, 21))):
        isles['resif%d' % k] = [_b(x, y, w, w * 0.75, h, 780 + k, tilt=0.35, az=k * 1.7)]
    objs, tops = [], {}
    for i, (name, blocks) in enumerate(isles.items()):
        o, _ = rockmass(name, blocks, edge=26.0, amp=1.9, notch=0.16 * K, seed=i + 1, k=K) if name[0] != 'r' \
            else rockmass(name, blocks, edge=40.0, amp=0.9, notch=1.5, seed=i + 1, k=K)
        objs.append(o)
        tops[name] = o
    # bitki örtüsü: tepelere oturan yuvarlak kümeler
    m = Mesh()
    r = random.Random(5)
    for name, spots in (('kemer', ((20, -6, 12), (36, -8, 10), (52, -4, 13), (68, -4, 12), (86, -8, 11),
                                   (101, -6, 10), (12, -10, 7))),
                        ('kule', ((-180, 2, 14), (-168, 6, 11), (-162, -8, 9), (-194, -4, 9), (-172, -16, 7))),
                        ('kule2', ((-142, -18, 9), (-135, -18, 8), (-124, -20, 7))),
                        ('kule3', ((-214, -14, 10), (-227, -8, 6))),
                        ('igne', ((-58, 26, 8), (-40, 28, 12), (-28, 28, 8), (-53, 30, 7))),
                        ('masa', ((154, 18, 14), (172, 16, 15), (190, 16, 13), (204, 14, 10), (144, 14, 8))),
                        ('egik', ((232, -2, 8), (228, -6, 8), (215, -20, 6))),
                        ('resif8', ((110, 34, 8),))):
        for x, y, rr in spots:
            ok, loc, _, _ = tops[name].ray_cast(V((x, y, 300)), V((0, 0, -1)))
            if not ok:
                continue
            m.ball(loc + UP * rr * 0.12, rr, 'yosun', sub=1, sc=(1.15, 1.1, 0.7), amp=0.2, seed=r.randrange(99), sm=True)
    o = _join([m.obj('adalar')] + objs)
    rock_tint(o, 0.085, seed=4)
    moss_tint(o, 0.06)
    sea_tint(o, wet=4.0, grime=0.16, scale=0.03)
    _end(o, 4500, ao_dist=18.0, strength=0.55, ground=None)

"""Bulut Ovası biyomu ortak paleti ve ağ kurucusu (bulut_gok.py, bulut_ada.py, bulut_yapi.py bunu kullanır).

Sanat yönü: şafakta bulut denizi. Alçak ve yandan gelen şeftali güneş, lavanta gölge; buluttan yükselen altı kayalı üstü
çayırlı adalar, beyaz badanalı kiremit çatılı küçük köy, yel değirmeni, çiçek açmış ağaçlar, mor salkımlı taş kemer.

Birim metre, Blender Z yukarı; oyunda Blender -Y yönü +Z olur (ön yüz -Y). Ray Blender Y ekseni boyuncadır.
Renk zenginliği dokuyla değil: palet yuvası × köşe rengi (B.v'nin c'si, tint) × bake_ao gölgesi.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import finish, mat, reset, tint  # noqa: E402,F401
from orman_parcalar import _frames, _obj, fbm  # noqa: E402,F401

V = Vector
TAU = 2 * math.pi
UP = V((0, 0, 1))

PAL = {
    'bulut': '#ffffff',
    'kaya': '#a08c86',         # ada altı: ılık gri-pembe kireçtaşı
    'kaya_acik': '#cdb8a6',
    'toprak': '#8a6248',
    'cimen': '#86ad4f',
    'cimen_acik': '#b4c965',
    'yosun': '#6f8f4a',
    'siva': '#fbf3e6',         # beyaz badana
    'tas': '#cdbfae',          # kemer, istinat duvarı, basamak
    'tas_koyu': '#9d8d82',
    'cati': '#d9764f',         # kiremit
    'mavi': '#5b8fc4',         # kapı, pancur, kubbe
    'ahsap': '#9a6b45',
    'ahsap_koyu': '#66452f',
    'hasir': '#c79a5c',        # balon sepeti
    'halat': '#8d7350',
    'govde': '#6e4f43',        # ağaç gövdesi
    'cicek': '#f7b3c6',        # çiçekli ağaç tacı
    'cicek_koyu': '#e88aa8',
    'yaprak': '#7da652',
    'salkim': '#a98be0',       # mor salkım
    'papatya': '#fff6dc',
    'sari': '#ffd25e',
    'kumas_a': '#e8605a',      # balon dilimleri
    'kumas_b': '#fff1d8',
    'kumas_c': '#f5b04c',
    'kus': '#f7f4f2',
    'kus_koyu': '#5b6078',
    'gaga': '#f0925a',
    'su': '#dff3fa',
    'isik': '#ffd890',         # pencere, fener, balon alevi (oyunda 1'in üstüne çarpılır)
}
EMISSIVE = ('isik',)
TONE = (0.80, 0.80, 1.0)       # gölge lavantaya çalar


def M(name, rough=0.85, metal=0.0):
    return mat(name, PAL[name], metal=metal, rough=rough, emit=PAL[name] if name in EMISSIVE else None)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def mixc(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def nz(p, s=1.0, o=0.0):
    p = V(p) * s
    return noise.noise(V((p.x + o, p.y + o * 0.7, p.z + o * 0.3)))


def mul(c, k):
    c = (c, c, c) if isinstance(c, (int, float)) else c
    k = (k, k, k) if isinstance(k, (int, float)) else k
    return tuple(c[i] * k[i] for i in range(3))


def begin(view=(0.6, -1.0, 0.35), dist=2.4):
    """Önizleme yönü/uzaklığı; BULUT_VIEW="x,y,z" ve BULUT_DIST ile değişir (yalnız önizleme)."""
    reset()
    ev = os.environ.get('BULUT_VIEW')
    dtmodel.PREVIEW_DIR_VEC = tuple(float(x) for x in ev.split(',')) if ev else view
    dtmodel.PREVIEW_DIST = float(os.environ.get('BULUT_DIST') or dist)


_keep = {}


class B:
    """bmesh + köşe başına renk çarpanı + yuva adıyla yüz. sm: yüz yumuşak gölgelensin mi."""

    def __init__(self):
        self.bm = bmesh.new()
        self.cols = []
        self.slots = []
        self.sm = []
        self.nrm = {}           # köşe sırası → elle verilen normal (yaprak kabuğu tacın normalini alır)
        self.noao = set()       # gölge pişirilmeyen yüzler (yapraklar)
        self.xf = None          # yerel → dünya dönüşümü (Matrix 4x4)

    def v(self, p, c=1.0, n=None):
        if n is not None:
            self.nrm[len(self.cols)] = V(n).normalized()
        self.cols.append((c, c, c) if isinstance(c, (int, float)) else tuple(c))
        p = V(p)
        return self.bm.verts.new(self.xf @ p if self.xf else p)

    def f(self, verts, slot, sm=False):
        uniq = []
        for v in verts:
            if v not in uniq:
                uniq.append(v)
        if len(uniq) < 3:
            return
        try:
            face = self.bm.faces.new(uniq)
        except ValueError:
            return
        if slot not in self.slots:
            self.slots.append(slot)
        face.material_index = self.slots.index(slot)
        self.sm.append(sm)

    def poly(self, pts, slot, c=1.0, sm=False):
        self.f([self.v(p, c) for p in pts], slot, sm)

    def two(self, pts, slot, c=1.0):
        """İki yanı görünen ince yüzey (oyun malzemesi DoubleSide): gölge pişirilmez."""
        self.noao.add(len(self.sm))
        self.poly(pts, slot, c)

    def grid(self, rows, slot, closed=False, flip=False, sm=True):
        for i in range(len(rows) - 1):
            a, b = rows[i], rows[i + 1]
            n = len(a)
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                q = (a[j], a[k], b[k], b[j])
                self.f(q[::-1] if flip else q, slot(i, j) if callable(slot) else slot, sm)

    def fan(self, ring, apex, slot, sm=False, flip=False):
        for k in range(len(ring)):
            t = (ring[k], ring[(k + 1) % len(ring)], apex)
            self.f(t[::-1] if flip else t, slot, sm)

    def box(self, c, s, slot, yaw=0.0, col=1.0, taper=0.0, ch=0.0, tilt=None, skip_bot=False):
        """c: merkez, s: ölçü; taper: üst yüz daralması; ch: pah."""
        R = Matrix.Rotation(yaw, 3, 'Z')
        if tilt is not None:
            R = R @ tilt
        c = V(c)
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2

        def ring(z, k, cut):
            x, y = hx * k, hy * k
            if ch <= 0:
                q = [(-x, -y), (x, -y), (x, y), (-x, y)]
            else:
                q = [(-x + ch, -y), (x - ch, -y), (x, -y + ch), (x, y - ch), (x - ch, y), (-x + ch, y), (-x, y - ch), (-x, -y + ch)]
                if cut:
                    q = [(a * (1 - ch / max(x, 1e-4)), b * (1 - ch / max(y, 1e-4))) for a, b in q]
            return [self.v(c + R @ V((a, b, z)), col) for a, b in q]
        rs = [ring(-hz, 1.0, False)]
        if ch > 0:
            rs += [ring(hz - ch, 1 - taper, False), ring(hz, 1 - taper, True)]
        else:
            rs += [ring(hz, 1 - taper, False)]
        self.grid(rs, slot, closed=True, sm=False)
        self.f(rs[-1], slot)
        if not skip_bot:
            self.f(rs[0][::-1], slot)

    def tube(self, pts, radii, sides, slot, col=1.0, caps=True, sm=True, rfn=None):
        pts, fr = _frames(pts)
        if not isinstance(radii, (list, tuple)):
            radii = [radii] * len(pts)
        rings = []
        for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr)):
            c = col(i / max(1, len(pts) - 1)) if callable(col) else col
            rings.append([self.v(p + (n1 * math.cos(TAU * k / sides) + n2 * math.sin(TAU * k / sides)) * radii[i]
                                 * (rfn(i, k) if rfn else 1), c) for k in range(sides)])
        self.grid(rings, slot, closed=True, sm=sm)
        if caps:
            self.f(rings[0][::-1], slot)
            self.f(rings[-1], slot)
        return rings

    def lathe(self, c, prof, sides, slot, col=1.0, sm=True, a0=0.0, cap_top=True, cap_bot=False, rfn=None):
        """prof: [(r, z[, yuva])] alttan üste."""
        c = V(c)
        rings = []
        for i, q in enumerate(prof):
            cc = col(i, q[1]) if callable(col) else col
            rings.append([self.v(c + V((q[0] * math.cos(a0 + TAU * k / sides) * (rfn(i, k) if rfn else 1),
                                        q[0] * math.sin(a0 + TAU * k / sides) * (rfn(i, k) if rfn else 1), q[1])), cc) for k in range(sides)])
        self.grid(rings, (lambda i, j: prof[i][2] if len(prof[i]) > 2 else slot), closed=True, sm=sm)
        if cap_top and prof[-1][0] > 1e-3:
            self.f(rings[-1], prof[-1][2] if len(prof[-1]) > 2 else slot)
        if cap_bot:
            self.f(rings[0][::-1], prof[0][2] if len(prof[0]) > 2 else slot)
        return rings

    def ico(self, c, r, slot, col=1.0, sub=1, sc=(1, 1, 1), amp=0.0, freq=1.6, seed=0, sm=True):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
        off = V((seed * 7.31, seed * 3.17, seed * 5.93))
        vm = {}
        for v in tmp.verts:
            d = v.co.normalized()
            k = 1 + amp * noise.fractal(d * freq + off, 0.55, 2.0, 3)
            p = V(c) + V((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * k
            vm[v] = self.v(p, col(p, d) if callable(col) else col)
        for f in tmp.faces:
            self.f([vm[v] for v in f.verts], slot, sm)
        tmp.free()

    def obj(self, name):
        o = _obj(name, self.bm, [M(s) for s in self.slots], smooth=False)
        a = dtmodel._shade_layer(o.data)
        for p, s in zip(o.data.polygons, self.sm):
            p.use_smooth = s
        for p in o.data.polygons:
            for li in p.loop_indices:
                a.data[li].color = [max(0.0, min(1.0, x)) for x in self.cols[o.data.loops[li].vertex_index]] + [1.0]
        if self.nrm:
            o.data.normals_split_custom_set([self.nrm.get(l.vertex_index, V((0, 0, 0))) for l in o.data.loops])
        _keep[o.name] = (self.noao, self.cols)
        o.data.calc_loop_triangles()
        print('[model]   parça %s: %d' % (name, len(o.data.loop_triangles)))
        return o


def report():
    co = [o.matrix_world @ v.co for o in dtmodel._mesh_objs() for v in o.data.vertices]
    print('[model] bounds', ' '.join('%s %.2f..%.2f' % (a, min(c[i] for c in co), max(c[i] for c in co)) for i, a in enumerate('xyz')))


def _bake(o, dist, strength, ground, rays=12):
    """bake_ao'nun hızlısı: yaprak kabuğu (noao) ne gölgelenir ne ışın engeller; köşe × normal başına bir kez."""
    from mathutils.bvhtree import BVHTree
    skip, _ = _keep.get(o.name, ((), ()))
    me = o.data
    co = [v.co.copy() for v in me.vertices]
    names = [m.name for m in me.materials]
    polys = [p for p in me.polygons if p.index not in skip]
    tree = BVHTree.FromPolygons(co, [tuple(p.vertices) for p in polys])
    dirs = []
    for i in range(rays):
        u, ph = (i + 0.5) / rays, i * 2.399963
        dirs.append((math.sqrt(u) * math.cos(ph), math.sqrt(u) * math.sin(ph), math.sqrt(1 - u)))
    lay = dtmodel._shade_layer(me)
    buf = [0.0] * (len(me.loops) * 4)
    lay.data.foreach_get('color', buf)
    cn, cache, ray, eps = me.corner_normals, {}, tree.ray_cast, dist * 0.006
    for p in polys:
        if names[p.material_index] in EMISSIVE:
            continue
        pc = p.center
        for li, vi in zip(p.loop_indices, p.vertices):
            n = cn[li].vector if p.use_smooth else p.normal
            key = (vi, int(n.x * 8), int(n.y * 8), int(n.z * 8))
            k = cache.get(key)
            if k is None:
                q = co[vi].lerp(pc, 0.05) + n * eps
                t1 = n.orthogonal().normalized()
                t2 = n.cross(t1)
                occ = 0.0
                for dx, dy, dz in dirs:
                    d = t1 * dx + t2 * dy + n * dz
                    h = ray(q, d, dist)[3]
                    if ground is not None and d.z < -1e-4 and q.z > ground:
                        g = (ground - q.z) / d.z
                        h = g if h is None else min(h, g)
                    if h is not None and h < dist:
                        occ += 1.0 - h / dist
                k = cache[key] = min(0.74, strength * 1.5 * occ / rays)
            for j in range(3):
                buf[li * 4 + j] *= (1 - k) * (1 - k * (1 - TONE[j]))
    lay.data.foreach_set('color', buf)


def done(budget, ao_dist, strength=0.8, ground=None, lods=False):
    report()
    dtmodel._apply_modifiers()
    if strength > 0:
        for o in dtmodel._mesh_objs():
            _bake(o, ao_dist, strength, ground)
    finish(budget=budget, lods=lods)


_render = dtmodel.render_preview
dtmodel.render_preview = lambda path, *a, **k: _render(path, res=640, samples=10)
_lod = dtmodel.make_lod


def _make_lod(sources, ratio, drop_small, model_diag):
    """Adı 'ince' ile başlayan parçalar (direk, ip, flama) uzakta da sadeleştirilmez: seyreltme onları bozar."""
    thin = {k: v.copy() for k, v in sources.items() if k.startswith('ince')}
    _lod(sources, ratio, drop_small, model_diag)
    for o in dtmodel._mesh_objs():
        if o.name in thin:
            o.data = thin[o.name]


dtmodel.make_lod = _make_lod
dtmodel.LOD_RATIOS = (0.3, 0.1)   # bulut ve adacık uzakta çok çizilir


# ----------------------------------------------------------------------------- ada
def _hash(*k):
    return random.Random(hash(tuple(int(x) for x in k)) & 0xffffff).random()


def rim_r(a, R, seed, amp=0.16):
    """Kıyı çizgisi: a yönündeki yarıçap (düzensiz ama yumuşak)."""
    d = V((math.cos(a), math.sin(a), 0))
    return R * (1 + amp * (1.2 * nz(d, 1.3, seed * 3.1) + 0.6 * nz(d, 3.4, seed * 5.7)))


def rock_under(b, c, rfn, z0, depth, seed, n=44, levels=12, tip=(0.0, 0.0), power=0.72, step=0.13, close=True, first=1.0):
    """Ada altı: aşağı doğru daralan, katman katman kırılmış kaya. rfn(a) → üst yarıçap. Düz gölgeli bloklar."""
    c = V(c)
    rnd = random.Random(seed)
    zs = [0.0]
    for k in range(levels):
        zs.append(zs[-1] + rnd.uniform(0.6, 1.4) * (1 + k * 0.06))
    zs = [z / zs[-1] for z in zs]
    rows, info = [], []
    for k, u in enumerate(zs[:-1]):
        prof = (1 - u) ** power
        for e in ((0.0, 1.0) if k else (1.0,)):            # her katman sınırında iki halka: basamak
            row = []
            uu = u + (0.012 if e else -0.012) * (k > 0)
            for j in range(n):
                a = TAU * j / n
                kk = k if e else k - 1
                block = _hash(seed, kk, (j + kk * 2) // 3)          # komşu 3 sütun aynı blok
                col = _hash(seed + 7, j // 4, kk // 3)              # dikey sütunlar birkaç katman sürer
                r = rfn(a) * prof * (1 - (step * 0.9 * block + step * 1.1 * col) * lerp(first, 1.0, smooth(0.0, 0.2, u)))
                d = V((math.cos(a), math.sin(a), 0))
                r *= 1 + 0.30 * nz(d * 1.5 + V((0, 0, u * 1.6)), 1.0, seed) * smooth(0.0, 0.18, u)
                z = -depth * (uu + 0.10 * nz(d, 1.5, seed + (kk // 2) * 3.3) * (k > 0))
                p = c + V((d.x * r + tip[0] * u, d.y * r + tip[1] * u, z0 + z))
                g = 1 - 0.13 * _hash(seed + 3, kk, j // 3)
                row.append(b.v(p, mul((1.0, 1 - 0.05 * u, 1 - 0.02 * u), g)))
            rows.append(row)
            info.append(k if e else k - 1)
    slot = lambda i, j: 'kaya_acik' if _hash(seed + 11, info[i + 1]) < 0.34 else 'kaya'
    b.grid(rows, slot, closed=True, flip=True, sm=False)
    if close:
        b.fan(rows[-1], b.v(c + V((tip[0], tip[1], z0 - depth))), 'kaya', flip=True)
    return rows[0]


def island(b, R, seed, top, depth, n=44, rings=7, sq=1.0, lobes=(), amp=0.16, grass=None, levels=12, tip=(0.0, 0.0), first=1.0):
    """Çayırlı ada. top(x, y) → yükseklik (kıyıda da geçerli); sq: y ezikliği; lobes: [(x, y, yarıçap, derinlik)] ek sarkıtlar.
    grass(x, y) → yuva ya da None. first: en üst kaya sırasının girinti payı (0..1). Dönen: rim(a) → (x, y, z) kıyı noktası."""
    rf = lambda a: rim_r(a, R, seed, amp) * math.sqrt(math.cos(a) ** 2 + (math.sin(a) * sq) ** 2)

    def at(a, t):
        r = rf(a) * t
        return r * math.cos(a), r * math.sin(a)

    def shade(x, y, t):
        g = 0.90 + 0.16 * nz((x, y, 0), 0.35, seed) + 0.10 * nz((x, y, 0), 1.3, seed)
        return mul((1.0, 1.0, 0.94), min(1.0, g * (1.0 - 0.10 * smooth(0.85, 1.0, t))))
    ts = [((i + 1) / rings) ** 0.8 for i in range(rings)]
    x0, y0 = 0.0, 0.0
    cen = b.v((x0, y0, top(x0, y0)), shade(0, 0, 0))
    rows = []
    for t in ts:
        row = []
        for j in range(n):
            x, y = at(TAU * j / n, t)
            row.append(b.v((x, y, top(x, y) + 0.10 * nz((x, y, 0), 0.8, seed)), shade(x, y, t)))
        rows.append(row)

    def slot(i, j):
        x, y = at(TAU * (j + 0.5) / n, (ts[i] + ts[i + 1]) / 2)
        s = grass(x, y) if grass else None
        return s or ('cimen_acik' if nz((x, y, 0), 0.42, seed + 9) > 0.12 else 'cimen')
    for j in range(n):
        b.f((cen, rows[0][j], rows[0][(j + 1) % n]), 'cimen', True)
    b.grid(rows, slot, closed=True, flip=True, sm=True)
    # çimin sarkan dudağı: dışa taşar, dalgalı iner; altı toprak
    lip, soil = [], []
    for j in range(n):
        a = TAU * j / n
        x, y = at(a, 1.0)
        z = top(x, y)
        dr = V((math.cos(a), math.sin(a), 0))
        hang = 0.45 + 0.55 * _hash(seed, j) * (1 if j % 2 else 0.5)
        lip.append(b.v(V((x, y, z)) + dr * 0.22 + V((0, 0, -hang * 0.7)), (0.80, 0.86, 0.74)))
        soil.append(b.v(V((x, y, z)) - dr * 0.35 + V((0, 0, -hang * 0.75 - 0.05)), 0.7))
    b.grid([rows[-1], lip], 'cimen', closed=True, flip=True, sm=True)
    b.grid([lip, soil], 'toprak', closed=True, flip=True, sm=False)
    zmin = [top(*at(TAU * j / n, 1.0)) for j in range(n)]
    # toprak kuşağı → kaya (kayanın üst halkası kıyı yüksekliğini izler)
    zbase = min(zmin) - 1.0
    band = []
    for j in range(n):
        a = TAU * j / n
        x, y = at(a, 0.96)
        band.append(b.v((x, y, zmin[j] - 1.25), 0.85))
    b.grid([soil, band], 'toprak', closed=True, flip=True, sm=False)
    first = rock_under(b, (0, 0, 0), lambda a: rf(a) * 1.02, zbase - 0.6, depth, seed, n=n, levels=levels, tip=tip, first=first)
    b.grid([band, first], 'kaya', closed=True, flip=True, sm=False)
    for i, (x, y, r, dep) in enumerate(lobes):
        rock_under(b, (x, y, 0), lambda a, r=r, i=i: rim_r(a, r, seed + 20 + i, 0.2), zbase - 1.2, dep, seed + 30 + i,
                   n=max(14, n // 3), levels=max(6, levels - 4), power=0.62)

    def rim(a, t=1.0):
        x, y = at(a, t)
        return V((x, y, top(x, y)))
    return rim


def vines(b, rim, seed, count, lmax=2.6, slot='yosun', arc=(0, TAU)):
    """Kıyıdan sarkan sarmaşık telleri."""
    r = random.Random(seed)
    for _ in range(count):
        a = r.uniform(*arc)
        p = rim(a)
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0))
        L = r.uniform(0.35, 1.0) * lmax
        w = r.uniform(0.05, 0.09)
        pts = [(p + d * (0.27 + 0.1 * math.sin(t * 5)) + V((0, 0, -0.1 - L * t)), w * (1 - t) ** 0.6 + 0.02) for t in (0, 0.3, 0.6, 1.0)]
        rows = [[b.v(q - s * k, 0.75 + 0.2 * i / 3), b.v(q + s * k, 0.75 + 0.2 * i / 3)] for i, (q, k) in enumerate(pts)]
        b.grid(rows, slot, flip=True, sm=False)
        for q, k in pts[1:]:
            for i in (-1, 1):
                leaf(b, q + s * i * 0.09 + d * 0.04, d, 0.13, 'yaprak' if i > 0 else slot, r.uniform(0.8, 1.0), r, 0.5)


# ----------------------------------------------------------------------------- bitki
def leaf(b, p, n, size, slot, col, rnd, tilt=0.7, nrm=None):
    """Yüzeye yakın duran tek yaprak/taç yaprağı (2 üçgen). nrm: gölgeleme normali (taç yönü)."""
    n = (V(n) + V((rnd.gauss(0, tilt), rnd.gauss(0, tilt), rnd.gauss(0, tilt))) * 0.6).normalized()
    t = n.orthogonal().normalized()
    t = Matrix.Rotation(rnd.uniform(0, TAU), 3, n) @ t
    u = n.cross(t)
    p = V(p)
    b.noao.add(len(b.sm))
    b.f([b.v(p - t * size, col, nrm), b.v(p - u * size * 0.62, col, nrm), b.v(p + t * size, col, nrm), b.v(p + u * size * 0.62, col, nrm)], slot)


def crown(b, c, r, slot, slot2, seed, sc=(1, 1, 0.8), leaves=60, size=0.2, sub=1, mid=None):
    """Yaprak kümesi: kabartılı çekirdek + yüzeyini örten yaprak kabuğu; altı koyu, üstü açık.
    mid: ağacın taç merkezi (gölge geçişi kümeler arasında kesilmesin)."""
    rnd = random.Random(seed)
    leaves = int(leaves * 1.7)
    size *= 1.75
    mid = V(mid) if mid is not None else V(c)

    def shade(d, k=1.0):
        t = smooth(-0.8, 0.9, d.z)
        return mul(mixc((0.66, 0.56, 0.74), (1.0, 1.0, 1.0), t), k)
    b.ico(c, r * 0.96, slot, lambda p, d: shade(d, 0.80), sub=sub, sc=sc, amp=0.22, freq=1.7, seed=seed)
    for i in range(leaves):
        h = rnd.uniform(-0.8, 1.0)
        a = i * 2.39996
        q = math.sqrt(1 - h * h)
        d = V((q * math.cos(a), q * math.sin(a), h))
        k = 1 + 0.22 * noise.fractal(d * 1.7 + V((seed * 7.31, seed * 3.17, seed * 5.93)), 0.55, 2.0, 3)
        p = V(c) + V((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * k * rnd.uniform(0.96, 1.12)
        nn = (d + (p - mid).normalized() * 0.8).normalized()
        leaf(b, p, d, size * rnd.uniform(0.7, 1.2), slot2 if rnd.random() < 0.3 else slot, shade(d, rnd.uniform(0.84, 1.0)), rnd, 0.55, nn)


def tree(b, base, H, seed, slot='cicek', slot2='cicek_koyu', R=None, leaves=70, lean=0.12, sub=1):
    """Kıvrık gövdeli, çatallanan dallı, bulut gibi taçlı ağaç."""
    rnd = random.Random(seed)
    base = V(base)
    R = R or H * 0.34
    a0 = rnd.uniform(0, TAU)
    ln = V((math.cos(a0), math.sin(a0), 0)) * H * lean
    fork = base + ln * 0.8 + V((0, 0, H * 0.42))
    pts = [base + V((0, 0, -0.3)), base + ln * 0.15 + V((0, 0, H * 0.12)), base + ln * 0.75 + V((0, 0, H * 0.28)), fork]
    w = H * 0.045
    b.tube(pts, [w * 1.7, w * 1.05, w * 0.85, w * 0.75], 7, 'govde', lambda t: 0.75 + 0.25 * t)
    nb = 4
    mid = fork + ln * 0.3 + V((0, 0, H * 0.18))
    for i in range(nb):
        a = a0 + TAU * i / nb + rnd.uniform(-0.3, 0.3)
        d = V((math.cos(a), math.sin(a), 0))
        tip = fork + d * R * rnd.uniform(0.62, 0.8) + V((0, 0, H * rnd.uniform(0.14, 0.26)))
        b.tube([fork - V((0, 0, 0.1)), fork.lerp(tip, 0.5) + V((0, 0, -0.04 * H)), tip], [w * 0.62, w * 0.42, w * 0.2], 5, 'govde', 0.9)
        crown(b, tip + V((0, 0, 0.1 * R)), R * rnd.uniform(0.58, 0.72), slot, slot2, seed * 10 + i, leaves=leaves, size=R * 0.10, sub=sub, mid=mid)
    crown(b, fork + ln * 0.4 + V((0, 0, H * 0.38)), R * 0.78, slot, slot2, seed * 10 + 9, leaves=int(leaves * 1.3), size=R * 0.10, sub=sub, mid=mid)


def cypress(b, base, H, seed, slot='yosun', n=9):
    """İnce uzun selvi: hafif burgulu, dilimli sütun."""
    base = V(base)
    prof = [(0.10, 0.25), (0.20, 0.5), (0.98, 1.6), (1.0, 3.2), (0.86, 5.2), (0.58, 7.2), (0.26, 8.8), (0.02, 10.0)]
    k = H / 10
    b.tube([base + V((0, 0, -0.2)), base + V((0, 0, 0.8 * k))], 0.13 * k, 6, 'govde', 0.8)
    b.lathe(base, [(r * k * 1.05, z * k) for r, z in prof], n, slot, lambda i, z: mul((0.85, 0.95, 0.85), 0.62 + 0.38 * i / 7),
            sm=False, a0=seed, cap_top=False, rfn=lambda i, j: 1 + 0.16 * (1 if (j + i) % 2 else -1) * (0.4 + 0.6 * _hash(seed, i, j)))


def bush(b, c, r, seed, slot='yosun', flower=None):
    crown(b, V(c) + V((0, 0, r * 0.45)), r, slot, 'yaprak' if slot != 'yaprak' else 'yosun', seed, sc=(1.1, 1.0, 0.75), leaves=22, size=r * 0.2, sub=1)
    if flower:
        rnd = random.Random(seed)
        for i in range(9):
            a, h = rnd.uniform(0, TAU), rnd.uniform(0.2, 1)
            d = V((math.cos(a) * math.sqrt(1 - h * h), math.sin(a) * math.sqrt(1 - h * h), h))
            leaf(b, V(c) + V((0, 0, r * 0.45)) + V((d.x * 1.1, d.y, d.z * 0.75)) * r * 1.08, d, r * 0.2, flower, 1.0, rnd, 0.3)


def meadow(b, top, spots, seed, n, spread=1.2):
    """Çimen püskülleri ve çiçekler: spots = [(x, y)] merkezler."""
    r = random.Random(seed)
    for _ in range(n):
        x0, y0 = r.choice(spots)
        x, y = x0 + r.gauss(0, spread), y0 + r.gauss(0, spread)
        z = top(x, y)
        kind = r.random()
        h = r.uniform(0.3, 0.55)
        yaw = r.uniform(0, TAU)
        for k in range(3):
            a = yaw + TAU * k / 3 + r.uniform(-0.3, 0.3)
            d = V((math.cos(a), math.sin(a), 0))
            s = V((-d.y, d.x, 0)) * 0.055
            p = V((x, y, z - 0.05))
            b.f([b.v(p - s, 0.7), b.v(p + s, 0.7), b.v(p + d * h * 0.35 + V((0, 0, h)), 1.0)], 'cimen_acik' if k else 'cimen')
        if kind < 0.55:
            slot = r.choice(('papatya', 'sari', 'cicek_koyu', 'salkim'))
            leaf(b, (x, y, z + h * 0.95), (0, -0.4, 1), 0.13, slot, 1.0, r, 0.3)
            leaf(b, (x, y, z + h * 0.95), (0, -0.4, 1), 0.13, slot, 0.9, r, 0.3)


def boulder(b, c, r, seed, slot='kaya_acik', sub=1):
    b.ico(c, r, slot, lambda p, d: 0.72 + 0.28 * smooth(-0.6, 0.7, d.z), sub=sub, sc=(1.15, 0.95, 0.75), amp=0.35, freq=1.3, seed=seed, sm=False)


def lantern_post(b, p, h=2.3, s=1.0):
    p = V(p)
    b.tube([p - V((0, 0, 0.2)), p + V((0, 0, h))], [0.07 * s, 0.05 * s], 6, 'ahsap_koyu')
    b.tube([p + V((0, 0, h - 0.08)), p + V((0.28, -0.1, h + 0.12)) * 1.0, p + V((0.5, -0.18, h))], 0.035 * s, 5, 'ahsap_koyu')
    lantern(b, p + V((0.5, -0.18, h - 0.02)), 0.85 * s)


def lantern(b, top, s=1.0):
    """Asılı fener: halka, külah, cam, taban. top: asılma noktası."""
    t = V(top)
    b.tube([t, t - V((0, 0, 0.16 * s))], 0.02 * s, 4, 'ahsap_koyu')
    b.lathe(t - V((0, 0, 0.64 * s)), [(0.13 * s, 0.0), (0.17 * s, 0.05 * s)], 6, 'ahsap_koyu', sm=False, cap_bot=True)
    b.lathe(t - V((0, 0, 0.59 * s)), [(0.13 * s, 0.0), (0.15 * s, 0.26 * s)], 6, 'isik', sm=False)
    b.lathe(t - V((0, 0, 0.34 * s)), [(0.22 * s, 0.0), (0.10 * s, 0.13 * s), (0.03 * s, 0.19 * s)], 6, 'ahsap_koyu', sm=False, cap_bot=True)


# ----------------------------------------------------------------------------- yapı
def window(b, c, yaw, w=0.8, h=1.05, shut='mavi', lit=True, box=True):
    """Pervazlı, kanatlı pencere. c: duvar yüzeyindeki orta nokta; yaw=0 → -Y'ye bakar."""
    R = Matrix.Rotation(yaw, 3, 'Z')
    P = lambda x, y, z: V(c) + R @ V((x, y, z))
    b.poly([P(-w / 2, -0.03, -h / 2), P(w / 2, -0.03, -h / 2), P(w / 2, -0.03, h / 2), P(-w / 2, -0.03, h / 2)], 'isik' if lit else 'mavi', 1.0 if lit else 0.45)
    f = 0.09
    for x, z, sx, sz in ((0, h / 2 + f / 2, w + 2 * f, f), (0, -h / 2 - f / 2, w + 0.3, f), (-w / 2 - f / 2, 0, f, h), (w / 2 + f / 2, 0, f, h), (0, 0, 0.05, h), (0, 0.08 * h, w, 0.05)):
        b.box(P(x, -0.05, z), (sx, 0.12, sz), 'ahsap' if sz < 0.08 or sx < 0.08 else 'siva', yaw=yaw, col=0.92)
    if shut:
        for sgn in (-1, 1):
            b.box(P(sgn * (w / 2 + f + w * 0.24), -0.06, 0), (w * 0.46, 0.07, h + 0.1), shut, yaw=yaw)
    if box:
        b.box(P(0, -0.2, -h / 2 - 0.2), (w + 0.1, 0.28, 0.2), 'ahsap', yaw=yaw)
        rnd = random.Random(int(abs(c[0] * 100 + c[2] * 37)))
        for i in range(8):
            leaf(b, P(rnd.uniform(-w / 2, w / 2), rnd.uniform(-0.34, -0.1), -h / 2 - 0.05 + rnd.uniform(-0.05, 0.12)), (0, -0.6, 1), 0.13,
                 rnd.choice(('cicek_koyu', 'kumas_a', 'yaprak', 'yaprak')), 1.0, rnd, 0.6)


def door(b, c, yaw, w=1.0, h=2.0, slot='mavi'):
    """Kemerli kapı; c: eşik ortası (duvar yüzeyi)."""
    R = Matrix.Rotation(yaw, 3, 'Z')
    P = lambda x, y, z: V(c) + R @ V((x, y, z))
    n = 6
    arc = [(-w / 2, 0)] + [(-w / 2 * math.cos(math.pi * i / n), h - w / 2 + w / 2 * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(w / 2, 0)]
    b.poly([P(x, -0.04, z) for x, z in reversed(arc)], slot, 0.95)
    k = 1.24
    out = [(x * k, z if i in (0, len(arc) - 1) else (z - h + w / 2) * k + h - w / 2) for i, (x, z) in enumerate(arc)]
    A = [b.v(P(x, -0.12, z), 0.95) for x, z in arc]
    C = [b.v(P(x, -0.12, z), 1.0) for x, z in out]
    D = [b.v(P(x, 0.02, z), 0.9) for x, z in out]
    E = [b.v(P(x, -0.02, z), 0.7) for x, z in arc]
    b.grid([E, A, C, D], 'tas', flip=True, sm=False)
    b.box(P(0, -0.35, -0.08), (w * 1.5, 0.75, 0.2), 'tas', yaw=yaw, ch=0.03)
    b.box(P(w * 0.28, -0.08, h * 0.45), (0.07, 0.08, 0.07), 'sari', yaw=yaw)


def roof_pan(b, P, w, run, rise, z, slot, ncol, over=0.35):
    """Bir çatı yüzü: oluklu kiremit sütunları (dalgalı kesit), kalın saçak. P(x, y, z) yerel; eğim -y'ye iner."""
    cols = []
    for i in range(ncol * 2 + 1):
        x = -w / 2 + w * i / (ncol * 2)
        cols.append((x, 0.055 if i % 2 else -0.03))
    L = math.hypot(run, rise)
    rows = []
    for k in range(5):
        t = k / 4
        jag = 0.0
        rows.append([b.v(P(x, -run * t - (over * run / L) * (t == 1), z + rise * (1 - t) - (over * rise / L) * (t == 1) + dz + jag),
                         (0.86 + 0.14 * _hash(i // 2, k, w * 10)) * (0.9 + 0.1 * (dz > 0))) for i, (x, dz) in enumerate(cols)])
    b.grid(rows, slot, flip=True, sm=False)
    under = [b.v(P(x, -run - over * run / L, z - over * rise / L - 0.13), 0.6) for x, _ in cols]
    b.grid([rows[-1], under], slot, flip=True, sm=False)
    b.poly([P(-w / 2, 0, z + rise - 0.13), P(-w / 2, -run - over * run / L, z - over * rise / L - 0.13),
            P(w / 2, -run - over * run / L, z - over * rise / L - 0.13), P(w / 2, 0, z + rise - 0.13)], 'ahsap', 0.6)
    for sgn in (-1, 1):                                  # yan alınlık tahtası
        x = sgn * w / 2
        q = [P(x, 0, z + rise + 0.06), P(x, -run - over * run / L, z - over * rise / L + 0.06), P(x, -run - over * run / L, z - over * rise / L - 0.16), P(x, 0, z + rise - 0.16)]
        b.two(q, 'ahsap', 0.85)


def house(b, c, yaw, w, d, h, rise, seed, low=1.5, roof='cati', chimney=True, two=False, shut='mavi', dw=True):
    """Badanalı ev: taş temel, kiremit çatı, kapı, pencereler. c: zemin; ön yüz yerel -Y; mahya X boyunca."""
    c = V(c)
    rnd = random.Random(seed)
    R = Matrix.Rotation(yaw, 3, 'Z')
    P = lambda x, y, z: c + R @ V((x, y, z))
    b.box(P(0, 0, -low / 2 + 0.2), (w + 0.18, d + 0.18, low + 0.4), 'tas', yaw=yaw, col=0.9, ch=0.05)
    hw, hd = w / 2, d / 2
    lo = [b.v(P(x, y, 0.35), (0.93, 0.90, 0.88)) for x, y in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))]
    hi = [b.v(P(x, y, h), 1.0) for x, y in ((-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd))]
    b.grid([lo, hi], 'siva', closed=True, sm=False)
    for sgn in (-1, 1):
        t = [P(sgn * hw, -hd * sgn, h), P(sgn * hw, hd * sgn, h), P(sgn * hw, 0, h + rise * 0.97)]
        b.poly(t, 'siva', 0.98)
        window(b, P(sgn * hw, 0, h + rise * 0.3), yaw + sgn * math.pi / 2, 0.5, 0.6, None, rnd.random() < 0.5, False)
    ov = 0.32
    nc = max(5, int(w * 1.8))
    roof_pan(b, lambda x, y, z: P(x, y, z), w + ov * 2, hd, rise, h, roof, nc)
    roof_pan(b, lambda x, y, z: P(-x, -y, z), w + ov * 2, hd, rise, h, roof, nc)
    b.tube([P(-hw - ov - 0.04, 0, h + rise + 0.03), P(hw + ov + 0.04, 0, h + rise + 0.03)], 0.13, 6, roof, 0.9)
    if chimney:
        x = rnd.choice((-1, 1)) * w * 0.27
        b.box(P(x, hd * 0.35, h + rise * 0.9), (0.55, 0.55, 1.5), 'siva', yaw=yaw, col=0.95)
        b.box(P(x, hd * 0.35, h + rise * 0.9 + 0.8), (0.72, 0.72, 0.14), 'tas', yaw=yaw, ch=0.03)
        b.box(P(x, hd * 0.35, h + rise * 0.9 + 0.98), (0.34, 0.34, 0.26), 'cati', yaw=yaw, col=0.8)
    fl = 2.6
    dx = rnd.choice((-1, 1)) * w * 0.22 if w > 3 else 0
    if dw:
        door(b, P(dx, -hd, 0.32), yaw)
    window(b, P(-dx if dx else w * 0.3, -hd, 1.7), yaw, shut=shut, lit=rnd.random() < 0.8)
    if two:
        for x in (-w * 0.26, w * 0.26):
            window(b, P(x, -hd, 1.7 + fl), yaw, shut=shut, lit=rnd.random() < 0.6)
    for sgn in (-1, 1):
        window(b, P(sgn * hw, 0, 1.75 + (fl if two else 0)), yaw + sgn * math.pi / 2, shut=shut, lit=rnd.random() < 0.6, box=False)
    return P

"""Uçan Kütüphane biyomu ortak paleti, ağ toplayıcısı (Kit) ve mimari yardımcıları
(kutup_duvar.py, kutup_yapi.py, kutup_esya.py bunu kullanır).

Sanat yönü: tavanı gökyüzüne açılan sonsuz bir barok kütüphane salonu. Koyu ceviz raflar, krem taş, yeşil mermer sütunlar,
eskimiş yaldız; yüksek pencerelerden eğik altın ışık süzülür, gölgeler lacivert kalır, yeşil abajurlar ve mumlar yanar.

Birim metre, Blender Z yukarı, ZEMİN z = 0 (kaideler zemin eğimi için -0.9'a iner). Oyunda Blender -Y yönü +Z olur:
ön yüz -Y'dir. Duvar modülleri 15 m genişliktedir (x -7.5…7.5), ön yüzleri y = 0.
Kitap renkleri ayrı yuva değil: beyaz `kitap` yuvası × köşe rengi. Kitaplarda ve kadranlarda yazı yoktur.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import _shade_layer, finish, hex_rgb, mat, reset  # noqa: E402
from orman_parcalar import _frames, fbm  # noqa: E402

V = Vector
UP = V((0, 0, 1))
TAU = math.pi * 2
PI = math.pi

PAL = {
    'ceviz': '#7a4a2a',        # raf gövdesi
    'ceviz_koyu': '#3b2417',   # raf arkası, gölgeli pano
    'mese': '#a8764a',         # masa üstü, merdiven, açık ahşap
    'yaldiz': '#d6a64c',       # yaldız, pirinç
    'tas': '#d8c8a8',          # krem taş, alçı
    'mermer': '#2f5a4c',       # yeşil mermer sütun
    'mermer_koyu': '#2b2a30',  # kaide
    'demir': '#2c2f36',        # korkuluk, sarmal merdiven
    'lacivert': '#22305e',     # tavan resmi, gök küresi
    'kadife': '#7a2230',       # koltuk, halı
    'yesil': '#24503f',        # deri masa altlığı, kitaplık yastığı
    'kagit': '#efe3c4',
    'kitap': '#ffffff',        # × köşe rengi
    # ışıyanlar
    'cam': '#ffd79a',          # pencere camı
    'alev': '#ffb95e',
    'abajur': '#4fd08a',       # yeşil opal cam
    'yildiz': '#ffdf9a',       # tavandaki yaldız yıldızlar
}
EMISSIVE = ('cam', 'alev', 'abajur', 'yildiz')
METAL = ('yaldiz', 'demir')

# Deri ve bez cilt renkleri (sRGB)
LEATHER = ['#7e2a26', '#5c1f22', '#94452c', '#1f3f5e', '#2a3357', '#24513f', '#3b6248', '#7a5a2c', '#a9803e', '#5d4230',
           '#3d2b24', '#d3bf93', '#b99a68', '#4a2a4e', '#34686a', '#8f3b46', '#6b6a3a', '#c4874a']
LEATHER = [hex_rgb(h) for h in LEATHER]
GILT = hex_rgb('#d9ab55')
PAGE = hex_rgb('#e8d9b4')


def M(name):
    return mat(name, PAL[name], metal=0.6 if name in METAL else 0.0, rough=0.4 if name in METAL else 0.7,
               emit=PAL[name] if name in EMISSIVE else None)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def spline(pts, m=3):
    """Catmull-Rom ile yumuşatılmış nokta dizisi (tüm bileşenler: konum + yarıçap olabilir); aralık başına m parça."""
    out = []
    n = len(pts)
    for i in range(n - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(n - 1, i + 2)]
        for q in range(m):
            t = q / m
            out.append(tuple(0.5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t ** 3) for A, B, C, D in zip(a, b, c, d)))
    return out + [tuple(pts[-1])]


def cmul(c, k):
    return tuple(min(1.0, x * k) for x in c)


# ----------------------------------------------------------------------------- ağ toplayıcı
class Kit:
    """Her yüz kendi yuvasını ve köşe rengini taşır. Kapalı katılar hacimle, açık yüzler `out` ipucuyla dışa çevrilir."""

    def __init__(self):
        self.co, self.faces, self.mats, self.cols, self.slots = [], [], [], [], []
        self.weld, self.group = {}, 0
        self.mx = Matrix.Identity(4)
        self._marked = 0

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)

    def mark(self, name):
        n = self.tris()
        print(f'[model] bolum {name}: {n - self._marked}')
        self._marked = n

    def _v(self, p):
        k = (self.group, round(p.x, 3), round(p.y, 3), round(p.z, 3))
        i = self.weld.get(k)
        if i is None:
            i = self.weld[k] = len(self.co)
            self.co.append(p)
        return i

    def face(self, pts, mat, col=1.0, out=None):
        pts = [V(p) for p in pts]
        cs = [col(p) for p in pts] if callable(col) else col if isinstance(col, list) else [col] * len(pts)
        cs = [(c, c, c) if isinstance(c, (int, float)) else tuple(c) for c in cs]
        if out is not None:
            n = V()
            for i, a in enumerate(pts):
                b = pts[(i + 1) % len(pts)]
                n += V(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
            if n.dot(V(out)) < 0:
                pts, cs = pts[::-1], cs[::-1]
        ids, cc = [], []
        for p, c in zip(pts, cs):
            i = self._v(self.mx @ p)
            if i not in ids:
                ids.append(i)
                cc.append(c)
        if len(ids) < 3:
            return
        if mat not in self.slots:
            self.slots.append(mat)
        self.faces.append(ids)
        self.mats.append(self.slots.index(mat))
        self.cols.append(cc)

    def solid(self, start):
        if len(self.faces) == start:
            return
        vol, o = 0.0, self.co[self.faces[start][0]]
        for f in self.faces[start:]:
            a = self.co[f[0]] - o
            for i in range(1, len(f) - 1):
                vol += a.dot((self.co[f[i]] - o).cross(self.co[f[i + 1]] - o))
        if vol < 0:
            for k in range(start, len(self.faces)):
                self.faces[k] = self.faces[k][::-1]
                self.cols[k] = self.cols[k][::-1]

    def loft(self, rings, mat, col=1.0, cap0=True, cap1=True, skip=()):
        """Kapalı halkalar arasında yüzey; mat fonksiyon olabilir mat(i, k). skip: örülmeyen kenar numaraları."""
        self.group += 1
        start = len(self.faces)
        n = len(rings[0])
        mf = mat if callable(mat) else (lambda i, k: mat)
        # yön: kapaklı tam hacimden bulunur, sonra istenmeyen kapaklar atılır
        for i in range(len(rings) - 1):
            A, B = rings[i], rings[i + 1]
            for k in range(n):
                if k in skip:
                    continue
                j = (k + 1) % n
                self.face([A[k], A[j], B[j], B[k]], mf(i, k), col)
        end = len(self.faces)
        self.face(list(rings[0])[::-1], mf(0, 0), col)
        self.face(list(rings[-1]), mf(len(rings) - 2, 0), col)
        self.solid(start)
        drop = [q for q, keep in ((end, cap0), (end + 1, cap1)) if not keep and q < len(self.faces)]
        for q in reversed(drop):
            del self.faces[q], self.mats[q], self.cols[q]

    def box(self, x0, x1, y0, y1, z0, z1, mat, col=1.0, faces='flrtd', ch=0.0):
        """Eksenlere paralel kutu; faces: f(-y) b(+y) l r t d. ch: ön düşey kenar pahı."""
        self.group += 1
        a = ch
        F = {
            'f': ([(x0 + a, y0, z0), (x1 - a, y0, z0), (x1 - a, y0, z1), (x0 + a, y0, z1)], (0, -1, 0)),
            'b': ([(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)], (0, 1, 0)),
            'l': ([(x0, y0 + a, z0), (x0, y1, z0), (x0, y1, z1), (x0, y0 + a, z1)], (-1, 0, 0)),
            'r': ([(x1, y0 + a, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0 + a, z1)], (1, 0, 0)),
            't': ([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1)),
            'd': ([(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)], (0, 0, -1)),
        }
        for f in faces:
            self.face(F[f][0], mat, col, out=F[f][1])
        if a:
            self.face([(x0, y0 + a, z0), (x0 + a, y0, z0), (x0 + a, y0, z1), (x0, y0 + a, z1)], mat, col, out=(-1, -1, 0))
            self.face([(x1, y0 + a, z0), (x1 - a, y0, z0), (x1 - a, y0, z1), (x1, y0 + a, z1)], mat, col, out=(1, -1, 0))

    def obox(self, c, size, mat, col=1.0, rot=None):
        """Döndürülebilir tam kutu (c merkez)."""
        c, R = V(c), rot or Matrix.Identity(3)
        sx, sy, sz = (s / 2 for s in size)
        q = [(-sx, -sy), (sx, -sy), (sx, sy), (-sx, sy)]
        self.loft([[c + R @ V((x, y, z)) for x, y in q] for z in (-sz, sz)], mat, col)

    def molding(self, x0, x1, prof, mat, col=1.0, ends='lr'):
        """X boyunca silme. prof: ön kesit [(y, z)…] alttan üste; arkası açık bırakılır."""
        self.group += 1
        mf = mat if callable(mat) else (lambda i: mat)
        for i in range(len(prof) - 1):
            (ya, za), (yb, zb) = prof[i], prof[i + 1]
            if abs(ya - yb) + abs(za - zb) < 1e-6:
                continue
            self.face([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], mf(i), col, out=(0, -(zb - za), yb - ya) if abs(zb - za) + abs(yb - ya) else None)
        yb = max(y for y, _ in prof)
        poly = [(yb, prof[0][1])] + list(prof) + [(yb, prof[-1][1])]
        for e, x, d in (('l', x0, -1), ('r', x1, 1)):
            if e in ends:
                self.group += 1
                # dışbükey olmayan uç: arka çizgiye doğru şeritler
                for (ya, za), (y2, z2) in zip(prof, prof[1:]):
                    self.face([(x, ya, za), (x, y2, z2), (x, yb, z2), (x, yb, za)], mf(0), col, out=(d, 0, 0))

    def tube(self, pts, radii, mat, col=1.0, sides=6, cap0=False, cap1=False, sq=1.0, phase=0.0):
        pts, fr = _frames(pts)
        if isinstance(radii, (int, float)):
            radii = [radii] * len(pts)
        rings = [[p + (n1 * math.cos(TAU * k / sides + phase) + n2 * math.sin(TAU * k / sides + phase) * sq) * radii[i]
                  for k in range(sides)] for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr))]
        self.loft(rings, mat, col, cap0, cap1)

    def lathe(self, c, profile, mat, col=1.0, sides=12, cap0=False, cap1=False, sc=(1, 1), rot=None, phase=0.0, skip=()):
        c, R = V(c), rot or Matrix.Identity(3)
        rings = [[c + R @ V((r * math.cos(TAU * k / sides + phase) * sc[0], r * math.sin(TAU * k / sides + phase) * sc[1], z))
                  for k in range(sides)] for r, z in profile]
        self.loft(rings, mat, col, cap0, cap1, skip)

    def sheet(self, grid, mat, col=1.0, out=None, two=False):
        """grid[i][j] noktaları; two: iki yüzlü. col: fn(i, j) olabilir."""
        cf = col if callable(col) else (lambda i, j: col)
        mf = mat if callable(mat) else (lambda i, j: mat)
        for s in ((1, -1) if two else (1,)):
            self.group += 1
            for i in range(len(grid) - 1):
                for j in range(len(grid[0]) - 1):
                    ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                    q = [V(grid[a][b]) for a, b in ids]
                    d = out(q) if callable(out) else out
                    if d is None:
                        d = (q[1] - q[0]).cross(q[3] - q[0])
                    self.face(q, mf(i, j), [cf(a, b) for a, b in ids], out=V(d) * s)

    def ring(self, c, R, r, mat, col=1.0, seg=24, sides=6, axis='y', a0=0.0, a1=TAU, sc=(1, 1)):
        """Halka/yay: axis 'y' → XZ düzleminde (ön yüze bakan çerçeve), 'z' → yatay."""
        c = V(c)
        n = seg + 1
        pts = []
        for i in range(n):
            a = a0 + (a1 - a0) * i / seg
            u, w = math.cos(a) * R * sc[0], math.sin(a) * R * sc[1]
            pts.append(c + (V((u, 0, w)) if axis == 'y' else V((u, w, 0)) if axis == 'z' else V((0, u, w))))
        self.group += 1
        rings = []
        for i, p in enumerate(pts):
            a = a0 + (a1 - a0) * i / seg
            e = V((math.cos(a), 0, math.sin(a))) if axis == 'y' else V((math.cos(a), math.sin(a), 0)) if axis == 'z' else V((0, math.cos(a), math.sin(a)))
            b = V((0, 1, 0)) if axis == 'y' else V((0, 0, 1)) if axis == 'z' else V((1, 0, 0))
            rings.append([p + (e * math.cos(TAU * k / sides) + b * math.sin(TAU * k / sides)) * r for k in range(sides)])
        for i in range(seg):
            for k in range(sides):
                j = (k + 1) % sides
                q = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]]
                self.face(q, mat, col, out=sum(q, V()) / 4 - (pts[i] + pts[i + 1]) / 2)

    def build(self, name, angle=42):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.co], [], self.faces)
        for s in self.slots:
            me.materials.append(M(s))
        assert len(me.polygons) == len(self.faces)
        for p, mi in zip(me.polygons, self.mats):
            p.material_index = mi
            p.use_smooth = True
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        a = _shade_layer(me)
        for p, cc in zip(me.polygons, self.cols):
            for li, c in zip(p.loop_indices, cc):
                a.data[li].color = (*c, 1.0)
        return o


# ----------------------------------------------------------------------------- bitirme
def patina(o, grime=0.16):
    """Ahşap damarı ve tozlu renk oynaması; dibe doğru koyulaşır, silme sırtlarında yaldız parlaklığı kalır."""
    def fn(p, n, slot):
        if slot in EMISSIVE or slot == 'kitap':
            return 1.0
        g = 1.0 - grime * (0.5 + 0.5 * fbm(p, 0.45))
        if slot in ('ceviz', 'ceviz_koyu', 'mese'):
            g *= 0.86 + 0.14 * noise.noise(V((p.x * 1.3, p.y * 1.3, p.z * 0.35)))
        elif slot in ('mermer', 'mermer_koyu'):
            v = abs(fbm(p + V((3, 1, 0)), 0.9))
            g *= 0.8 + 0.9 * max(0.0, 0.14 - v) / 0.14 * 0.6
        g *= 0.8 + 0.2 * smooth(-0.2, 1.4, p.z)
        return g
    # tint() yerine toplu yazım: büyük ağlarda köşe köşe erişim çok yavaş
    me = o.data
    a = _shade_layer(me)
    c = [0.0] * (len(me.loops) * 4)
    a.data.foreach_get('color', c)
    names = [m.name for m in me.materials]
    cache = {}
    for p in me.polygons:
        slot = names[p.material_index]
        for li in p.loop_indices:
            v = me.loops[li].vertex_index
            f = cache.get((v, slot))
            if f is None:
                f = cache[v, slot] = fn(me.vertices[v].co, None, slot)
            for q in range(3):
                c[li * 4 + q] = min(1.0, c[li * 4 + q] * f)
    a.data.foreach_set('color', c)


def bake(o, dist, strength, ground, rays=26, tone=(0.72, 0.78, 1.0)):
    """dtmodel.bake_ao'nun tek nesneli, toplu okuyup yazan hali (20 bin üçgende dakikalar yerine saniyeler)."""
    from mathutils.bvhtree import BVHTree
    me = o.data
    co = [v.co.copy() for v in me.vertices]
    polys = [tuple(p.vertices) for p in me.polygons]
    tree = BVHTree.FromPolygons(co, polys)
    eps = 0.0006 * (V(map(max, *co)) - V(map(min, *co))).length
    dirs = [(math.sqrt((i + 0.5) / rays) * math.cos(i * 2.399963), math.sqrt((i + 0.5) / rays) * math.sin(i * 2.399963), math.sqrt(1 - (i + 0.5) / rays)) for i in range(rays)]
    nl = len(me.loops)
    nrm = [0.0] * (nl * 3)
    me.corner_normals.foreach_get('vector', nrm)
    a = _shade_layer(me)
    c = [0.0] * (nl * 4)
    a.data.foreach_get('color', c)
    names = [m.name for m in me.materials]
    slots = [p.material_index for p in me.polygons]
    starts = [p.loop_start for p in me.polygons]
    cache = {}
    for pi, vs in enumerate(polys):
        if names[slots[pi]] in EMISSIVE:
            continue
        mid = sum((co[v] for v in vs), V()) / len(vs)
        for q, v in enumerate(vs):
            li = starts[pi] + q
            n = V(nrm[li * 3:li * 3 + 3])
            key = (v, round(n.x, 2), round(n.y, 2), round(n.z, 2))
            k = cache.get(key)
            if k is None:
                p = co[v].lerp(mid, 0.04) + n * eps
                t1 = n.orthogonal().normalized()
                t2 = n.cross(t1)
                occ = 0.0
                for dx, dy, dz in dirs:
                    d = t1 * dx + t2 * dy + n * dz
                    h = tree.ray_cast(p, d, dist)[3]
                    if ground is not None and d.z < -1e-4 and p.z > ground:
                        g = (ground - p.z) / d.z
                        h = g if h is None else min(h, g)
                    if h is not None and h < dist:
                        occ += 1.0 - h / dist
                k = cache[key] = min(1.0, strength * 1.5 * occ / rays)
            for j in range(3):
                c[li * 4 + j] *= (1 - k) * (1 - k * (1 - tone[j]))
    a.data.foreach_set('color', c)


def start(view=(0.35, -1.0, 0.12), dist=2.4):
    reset()
    dtmodel.PREVIEW_DIR_VEC = view
    dtmodel.PREVIEW_DIST = dist


def done(k, name, budget, ao_dist=1.6, strength=0.85, ground=0.0, angle=42, grime=0.16):
    k.mark('toplam')
    print(f'[model] {name} ağ: {k.tris()} üçgen', flush=True)
    o = k.build(name, angle)
    patina(o, grime)
    me = o.data
    mn, mx = V(map(min, *[v.co for v in me.vertices])), V(map(max, *[v.co for v in me.vertices]))
    print(f'[model] bilgi x=({mn.x:.2f},{mx.x:.2f}) y=({mn.y:.2f},{mx.y:.2f}) z=({mn.z:.2f},{mx.z:.2f})')
    bake(o, ao_dist, strength, ground)
    finish(budget=budget, lods=False)


# ----------------------------------------------------------------------------- kitap sırası
class Shelf:
    """Bir raf gözünü kitap sırt sırasıyla doldurur; yalnız görünen yüzler örülür.
    detail 2: yuvarlak sırt, yaldız şerit, etiket; 1: yuvarlak sırt; 0: düz sırt (uzak model)."""

    def __init__(self, k, seed):
        self.k, self.r = k, random.Random(seed)

    def _spine(self, x, z, w, h, y, yb, col, detail, lsee, rsee, top, lean=0.0):
        k = self.k
        k.group += 1
        c, s = math.cos(lean), math.sin(lean)
        P = lambda u, yy, v: (x + u * c + v * s, yy, z - u * s * 0 + v * c + max(0.0, -s) * 0 + (u * -s if lean < 0 else (w - u) * s if lean > 0 else 0))
        dark, lit = cmul(col, 0.72), cmul(col, 1.08)
        bow = 0.0 if detail == 0 else min(0.05, w * 0.2)
        us = [(0.0, y + bow, dark), (w * 0.5, y - bow * 0.4, lit), (w, y + bow, dark)] if detail else [(0.0, y, col), (w, y, col)]
        for (u0, y0, c0), (u1, y1, c1) in zip(us, us[1:]):
            k.face([P(u0, y0, 0), P(u1, y1, 0), P(u1, y1, h), P(u0, y0, h)], 'kitap', [c0, c1, c1, c0], out=(0, -1, 0))
        if lsee is not None and lsee < h - 0.02:
            k.face([P(0, y + bow, lsee), P(0, yb, lsee), P(0, yb, h), P(0, y + bow, h)], 'kitap', dark, out=(-1, 0, 0))
        if rsee is not None and rsee < h - 0.02:
            k.face([P(w, y + bow, rsee), P(w, yb, rsee), P(w, yb, h), P(w, y + bow, h)], 'kitap', dark, out=(1, 0, 0))
        if top:
            pg = PAGE if self.r.random() < 0.75 else col
            k.face([P(us[0][0], us[0][1], h)] + [P(u, yy, h) for u, yy, _ in us[1:]] + [P(w, yb, h), P(0, yb, h)], 'kitap', cmul(pg, 0.85), out=(0, 0, 1))
        if detail >= 2:
            k.group += 1
            e = 0.012
            style = self.style
            bands = {0: (), 1: ((0.1, 0.03), (0.86, 0.03)), 2: ((0.16, 0.022), (0.34, 0.022), (0.7, 0.022), (0.88, 0.022)), 3: ((0.62, 0.2),), 4: ((0.08, 0.025), (0.58, 0.025), (0.8, 0.025))}[style]
            for f, t in bands:
                cc = self.label if t > 0.1 else GILT
                for (u0, y0, _), (u1, y1, _) in zip(us, us[1:]):
                    a, b = h * f, h * f + (t * h if t > 0.1 else t)
                    k.face([P(u0, y0 - e, a), P(u1, y1 - e, a), P(u1, y1 - e, b), P(u0, y0 - e, b)], 'kitap', cc, out=(0, -1, 0))

    def _pick(self):
        r = self.r
        c = r.choice(LEATHER)
        j = r.uniform(0.75, 1.15)
        self.base = tuple(min(1.0, x * j) for x in c)
        self.style = r.choice((0, 1, 1, 2, 3, 4))
        self.label = cmul(r.choice((LEATHER[1], LEATHER[10], LEATHER[5], LEATHER[11])), 0.9)
        self.bh = r.uniform(0.66, 0.93)
        self.bw = r.uniform(0.12, 0.3)
        self.set = r.choice((1, 1, 1, 2, 3, 4, 5, 7))

    def row(self, x0, x1, z, H, y=0.22, yb=0.95, detail=2, top=True, wide=1.0, fill=1.0):
        r = self.r
        books = []
        x = x0 + 0.02
        n = 0
        self._pick()
        while True:
            if n <= 0:
                self._pick()
                n = self.set
                ev = r.random()
                if ev < 0.05 * (2 - fill) and x < x1 - 1.2:      # yatay yığın
                    ln = r.uniform(0.7, 0.95)
                    if detail:
                        self._pile(x + 0.03, z, ln, H, y, yb, r.randint(2, 4))
                    books.append(None)
                    x += ln + 0.08
                    continue
                if ev > 1 - 0.09 * (2 - fill) and x < x1 - 0.9:  # boşluk; bazen yanına yaslanan kitap
                    books.append(None)
                    x += r.uniform(0.12, 0.35)
                    if detail and r.random() < 0.65:
                        w, h = r.uniform(0.12, 0.2), H * r.uniform(0.62, 0.76)
                        an = -r.uniform(0.14, 0.26)
                        self._spine(x + h * math.sin(-an), z, w, h, y, yb, self.base, detail, 0, 0, top, an)
                        x += h * math.sin(-an) + w * math.cos(an) + 0.02
                    continue
            w = self.bw * wide * r.uniform(0.92, 1.08)
            if x + w > x1 - 0.01:
                break
            col = cmul(self.base, r.uniform(0.9, 1.08))
            books.append((x, w, H * self.bh * r.uniform(0.985, 1.0), y + r.uniform(-0.02, 0.07), col, self.style, self.label))
            x += w + 0.006
            n -= 1
        for i, b in enumerate(books):
            if b is None:
                continue
            bx, w, h, by, col, self.style, self.label = b
            L = books[i - 1] if i else 0
            R = books[i + 1] if i + 1 < len(books) else 0
            see = lambda q: None if q == 0 else 0.0 if q is None else q[2]
            if detail == 0:
                self._spine(bx, z, w, h, by, yb, col, 0, None, None, False)
            else:
                self._spine(bx, z, w, h, by, yb, col, detail, see(L), see(R), top)

    def _pile(self, x, z, ln, H, y, yb, n):
        r, k = self.r, self.k
        zz = z
        for _ in range(n):
            self._pick()
            t = r.uniform(0.11, 0.2)
            if zz + t > z + H * 0.92:
                break
            l2 = ln * r.uniform(0.82, 1.0)
            o = r.uniform(0, ln - l2)
            k.box(x + o, x + o + l2, y + r.uniform(0, 0.1), yb, zz, zz + t, 'kitap', self.base, faces='flrt')
            zz += t


def fluted_pilaster(k, x0, x1, y0, y1, z0, z1, mat='ceviz', flutes=3, col=1.0, sides='lr', lod=0):
    """Yivli gömme ayak: ön yüz yivlerle dalgalı."""
    w = x1 - x0
    pts = [(x0, y1), (x0, y0)]
    if not lod:
        m = w * 0.14
        fw = (w - 2 * m) / flutes
        for i in range(flutes):
            a = x0 + m + fw * i
            pts += [(a + fw * 0.12, y0), (a + fw * 0.3, y0 + 0.05), (a + fw * 0.7, y0 + 0.05), (a + fw * 0.88, y0)]
    pts += [(x1, y0), (x1, y1)]
    k.group += 1
    for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
        if xa == xb and ((xa == x0 and 'l' not in sides) or (xa == x1 and 'r' not in sides)):
            continue
        d = (yb - ya, -(xb - xa), 0) if xa != xb else ((-1 if xa == x0 else 1), 0, 0)
        g = 0.62 if (ya > y0 and yb > y0 and xa != xb) else 1.0
        k.face([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], mat, cmul((col,) * 3, g), out=d)


def capital(k, x0, x1, y0, z0, h, y1=0.6, lod=0):
    """Kompozit başlık: genişleyen sepet, iki kıvrım, abaküs."""
    w = x1 - x0
    k.molding(x0 - 0.02, x1 + 0.02, [(y0, z0), (y0 - 0.05, z0 + 0.03), (y0 - 0.05, z0 + 0.09), (y0, z0 + 0.12)], 'yaldiz')
    k.molding(x0, x1, [(y0, z0 + 0.12), (y0 - 0.04, z0 + h * 0.5), (y0 - 0.16, z0 + h * 0.82)], 'yaldiz', 0.85)
    k.molding(x0 - 0.12, x1 + 0.12, [(y0 - 0.14, z0 + h * 0.84), (y0 - 0.22, z0 + h * 0.84), (y0 - 0.22, z0 + h), (y1, z0 + h)], 'yaldiz')
    if lod:
        return
    for sx, d in ((x0, 1), (x1, -1)):
        pts = []
        for i in range(11):                       # kıvrım
            a = PI * 0.5 + d * -1 * (i / 10) * TAU * 1.15
            rr = 0.17 * (1 - 0.62 * i / 10)
            pts.append((sx + d * 0.05 + math.cos(a) * rr * -1, y0 - 0.2, z0 + h * 0.64 + math.sin(a) * rr))
        k.tube(pts, [0.05] * 6 + [0.045, 0.04, 0.035, 0.03, 0.025], 'yaldiz', sides=4, cap0=True)
    n = 3
    for i in range(n):                            # akantus yaprakları
        cx = x0 + w * (i + 0.5) / n
        hw = w / n * 0.42
        k.sheet([[(cx - hw, y0 - 0.04, z0 + 0.13), (cx, y0 - 0.09, z0 + 0.13), (cx + hw, y0 - 0.04, z0 + 0.13)],
                 [(cx - hw * 0.9, y0 - 0.09, z0 + h * 0.4), (cx, y0 - 0.15, z0 + h * 0.4), (cx + hw * 0.9, y0 - 0.09, z0 + h * 0.4)],
                 [(cx - hw * 0.3, y0 - 0.2, z0 + h * 0.55), (cx, y0 - 0.27, z0 + h * 0.52), (cx + hw * 0.3, y0 - 0.2, z0 + h * 0.55)]],
                'yaldiz', lambda a, b: (0.7, 0.9, 1.0)[a] * (1.0 if b == 1 else 0.8), out=(0, -1, 0.2))

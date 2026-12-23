"""Kozmik Boşluk biyomu ortak paleti, ağ toplayıcısı ve yapı taşları (kozmik_doga.py, kozmik_yapi.py bunu kullanır).

Sanat yönü: tren bir gaz devinin toz halkaları üzerinde gider. Yanından terk edilmiş, zarif bir gözlemevi
uygarlığının mermer ve pirinç kalıntıları süzülür. Sıcak yan güneş, soğuk lacivert gölge; ışıyan tek şeyler
pencereler, fenerler (sıcak) ve kaya damarlarındaki kristal (camgöbeği, az mor).

Birim metre, Blender Z yukarı. Oyunda Blender -Y yönü +Z olur: ön yüz Blender'da -Y'dir. Ray Blender Y ekseni
boyuncadır. Her şey havada durur: zemin gölgesi pişirilmez, alt yüzler de bitmiştir.
Renk zenginliği dokuyla değil: palet yuvası × köşe rengi (blok tonu, damar) × bake_ao() gölgesi.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import _shade_layer, finish, mat, reset, tint  # noqa: E402,F401
from orman_parcalar import _frames, fbm  # noqa: E402

V = Vector
UP = V((0, 0, 1))
TAU = math.pi * 2

PAL = {
    'tas': '#d9d0c1',          # sıcak mermer
    'tas_koyu': '#8d8894',     # gölge mermeri, silme altları
    'pirinc': '#d2a04e',
    'pirinc_koyu': '#7a5630',  # eskimiş pirinç, dişliler
    'patina': '#4d8580',       # yeşillenmiş bakır (kubbe)
    'kaya': '#a59c98',         # asteroit ve ada kayası
    'cam': '#22384f',
    'yelken': '#e9cf9c',
    # ışıyanlar (oyunda 1'in üstüne çarpılır)
    'isik': '#ffcf8a',
    'kristal': '#7fe3ff',
    'kristal_mor': '#b49bff',
}
EMISSIVE = ('isik', 'kristal', 'kristal_mor')


def M(name):
    """Paletten materyal. Materyal adı = palet anahtarı (oyunda yuva adı olarak okunur)."""
    metal = name.startswith('pirinc')
    return mat(name, PAL[name], metal=0.5 if metal else 0.0, rough=0.42 if metal or name == 'cam' else 0.8,
               emit=PAL[name] if name in EMISSIVE else None, emit_strength=1.6)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mixc(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def cmul(c, k):
    return (c[0] * k, c[1] * k, c[2] * k)


def start(view=(0.6, -1.0, 0.25), dist=2.3, extra=()):
    """Sahneyi boşaltır; KOZMIK_OUT verilirse ek açılardan da önizleme yazılır."""
    reset()
    dtmodel.PREVIEW_DIR_VEC, dtmodel.PREVIEW_DIST = view, dist
    EXTRA_VIEWS[:] = list(extra)


EXTRA_VIEWS = []
_render = dtmodel.render_preview


def _preview(path):
    _render(path, 640, 20)
    out = os.environ.get('KOZMIK_OUT')
    for i, (d, dist) in enumerate(EXTRA_VIEWS if out else ()):
        dtmodel.PREVIEW_DIR_VEC, dtmodel.PREVIEW_DIST = d, dist
        _render(os.path.join(out, f'{os.path.splitext(os.path.basename(path))[0]}_{i}.png'), 512, 14)


dtmodel.render_preview = _preview


# ----------------------------------------------------------------------------- ağ toplayıcı
class Kit:
    def __init__(self):
        self.co, self.faces, self.mats, self.cols = [], [], [], []
        self.slots = []
        self.weld = {}
        self.group = 0
        self.mx = Matrix.Identity(4)

    def mark(self, name):
        n = sum(len(f) - 2 for f in self.faces)
        print(f'[model] bolum {name}: {n - getattr(self, "_marked", 0)}')
        self._marked = n

    def new_group(self):
        self.group += 1

    def _v(self, p):
        k = (self.group, round(p.x, 3), round(p.y, 3), round(p.z, 3))
        i = self.weld.get(k)
        if i is None:
            i = self.weld[k] = len(self.co)
            self.co.append(p)
        return i

    def face(self, pts, mat, col=1.0, out=None):
        """pts: yerel noktalar; col: sayı, (r,g,b), fn(p) ya da köşe başına liste. out: dış yön ipucu (yerel)."""
        if callable(col):
            cs = [col(p) for p in pts]
        elif isinstance(col, list):
            cs = col
        else:
            cs = [col] * len(pts)
        cs = [(c, c, c) if isinstance(c, (int, float)) else tuple(c) for c in cs]
        if out is not None:
            n = V()
            for i, a in enumerate(pts):
                b = pts[(i + 1) % len(pts)]
                n += V(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
            if n.dot(out) < 0:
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
        """start indeksinden beri eklenen kapalı kabuk ters sarımlıysa çevirir."""
        vol = 0.0
        if len(self.faces) == start:
            return
        o = self.co[self.faces[start][0]]
        for f in self.faces[start:]:
            a = self.co[f[0]] - o
            for i in range(1, len(f) - 1):
                vol += a.dot((self.co[f[i]] - o).cross(self.co[f[i + 1]] - o))
        if vol < 0:
            for k in range(start, len(self.faces)):
                self.faces[k] = self.faces[k][::-1]
                self.cols[k] = self.cols[k][::-1]

    def loft(self, rings, mat, col=1.0, cap0=True, cap1=True, closed=True):
        """Halkalar arasında yüzey; mat fonksiyon olabilir mat(i, k)."""
        self.new_group()
        start = len(self.faces)
        n = len(rings[0])
        mf = mat if callable(mat) else (lambda i, k: mat)
        for i in range(len(rings) - 1):
            A, B = rings[i], rings[i + 1]
            for k in range(n if closed else n - 1):
                j = (k + 1) % n
                self.face([A[k], A[j], B[j], B[k]], mf(i, k), col)
        if cap0:
            self.face(list(rings[0])[::-1], mf(0, 0), col)
        if cap1:
            self.face(list(rings[-1]), mf(len(rings) - 2, 0), col)
        self.solid(start)

    def prism(self, lo, hi, mat, col=1.0):
        self.loft([lo, hi], mat, col)

    def box(self, c, size, mat, col=1.0, rot=None, ch=0.0):
        """Kutu; ch > 0 ise düşey kenarları pahlı."""
        c = V(c)
        sx, sy, sz = (s / 2 for s in size)
        if ch:
            poly = [(-sx + ch, -sy), (sx - ch, -sy), (sx, -sy + ch), (sx, sy - ch), (sx - ch, sy), (-sx + ch, sy),
                    (-sx, sy - ch), (-sx, -sy + ch)]
        else:
            poly = [(-sx, -sy), (sx, -sy), (sx, sy), (-sx, sy)]
        R = rot or Matrix.Identity(3)
        self.prism([c + R @ V((x, y, -sz)) for x, y in poly], [c + R @ V((x, y, sz)) for x, y in poly], mat, col)

    def tube(self, pts, radii, mat, col=1.0, sides=6, cap0=True, cap1=True, rfn=None, sq=1.0, phase=0.0):
        pts, fr = _frames(pts)
        if isinstance(radii, (int, float)):
            radii = [radii] * len(pts)
        rings = []
        for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr)):
            ring = []
            for k in range(sides):
                a = TAU * k / sides + phase
                r = radii[i] * (rfn(i, k, p) if rfn else 1.0)
                ring.append(p + (n1 * math.cos(a) + n2 * math.sin(a) * sq) * r)
            rings.append(ring)
        self.loft(rings, mat, col, cap0, cap1)
        return rings

    def lathe(self, c, profile, mat, col=1.0, sides=12, cap0=True, cap1=True, sc=(1, 1), rot=None):
        c = V(c)
        R = rot or Matrix.Identity(3)
        rings = [[c + R @ V((r * math.cos(TAU * k / sides) * sc[0], r * math.sin(TAU * k / sides) * sc[1], z))
                  for k in range(sides)] for r, z in profile]
        self.loft(rings, mat, col, cap0, cap1)

    def sheet(self, grid, mat, col=1.0, thick=0.0, out=None, holes=()):
        """grid[i][j] noktaları; thick > 0 ise arka yüz de örülür. col: fn(i, j)."""
        cf = col if callable(col) else (lambda i, j: col)
        ni, nj = len(grid), len(grid[0])
        nrm = []
        for i in range(ni):
            row = []
            for j in range(nj):
                a = grid[min(i + 1, ni - 1)][j] - grid[max(i - 1, 0)][j]
                b = grid[i][min(j + 1, nj - 1)] - grid[i][max(j - 1, 0)]
                n = a.cross(b)
                n = n.normalized() if n.length > 1e-9 else V((0, -1, 0))
                if out is not None and n.dot(out) < 0:
                    n = -n
                row.append(n)
            nrm.append(row)
        for side in (1, -1):
            if side == -1 and not thick:
                break
            self.new_group()
            g = [[grid[i][j] + nrm[i][j] * (thick * 0.5 * side if thick else 0) for j in range(nj)] for i in range(ni)]
            for i in range(ni - 1):
                for j in range(nj - 1):
                    if (i, j) in holes:
                        continue
                    ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                    hint = sum((nrm[a][b] for a, b in ids), V()) * side
                    self.face([g[a][b] for a, b in ids], mat, [cf(a, b) for a, b in ids], out=self._local_dir(hint))

    def _local_dir(self, d):
        return d

    def build(self, name, angle=36):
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
                a.data[li].color = (c[0], c[1], c[2], 1.0)
        return o

    def ring(self, c, prof, a0, a1, mat, col=1.0, n=8, R=None, sq=1.0):
        """Halka dilimi. prof: [(yarıçap, eksen boyu h), ...] kapalı kesit; R: yerel XY düzlemini ve Z eksenini döndürür.
        Tam tur verilirse uçlar kapaksız birleşir."""
        c = V(c)
        R = R or Matrix.Identity(3)
        full = abs(a1 - a0) > TAU - 1e-4
        rings = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            rings.append([c + R @ V((r * math.cos(a), r * math.sin(a) * sq, h)) for r, h in prof])
        self.loft(rings, mat, col, cap0=not full, cap1=not full)


def report(o):
    me = o.data
    me.calc_loop_triangles()
    mn = V(map(min, *[v.co for v in me.vertices]))
    mx = V(map(max, *[v.co for v in me.vertices]))
    print(f'[model] bilgi tris={len(me.loop_triangles)} slots={sorted(m.name for m in me.materials)} '
          f'x=({mn.x:.2f},{mx.x:.2f}) y=({mn.y:.2f},{mx.y:.2f}) z=({mn.z:.2f},{mx.z:.2f})')


def done(budget, lods=False, ao_dist=None, strength=0.8):
    for o in dtmodel._mesh_objs():
        report(o)
    finish(budget=budget, lods=lods, ao=dict(dist=ao_dist, strength=strength, ground=None, skip=EMISSIVE, tone=(0.8, 0.86, 1.0)))


# ----------------------------------------------------------------------------- yüzey renkleri
def jit(seed, lo=0.8, hi=1.0):
    r = random.Random(seed)
    v = r.uniform(lo, hi)
    w = r.uniform(-0.03, 0.03)
    return (min(1, v * (1 + w)), v, min(1, v * (1 - w)))


def tas(seed=0, v=1.0):
    """Mermer: blok blok ton farkı, ince damar, tozlu lekeler."""
    b = jit(seed * 7 + 3, 0.84, 1.0)
    off = V((seed * 3.1, seed * 1.3, 0))

    def fn(p):
        q = p + V((fbm(p, 0.5), fbm(p + V((5, 1, 3)), 0.5), fbm(p + V((2, 7, 4)), 0.5))) * 1.8
        vein = abs(noise.noise(q * 0.7 + off))
        k = v * (0.95 + 0.07 * fbm(p, 1.3))
        if vein < 0.07:
            k *= 0.74 + vein * 3.7
        c = mixc((1, 1, 1), (0.80, 0.80, 0.90), smooth(-0.1, 0.45, fbm(p + V((3, 8, 1)), 0.35)))
        return tuple(min(1, k * b[i] * c[i]) for i in range(3))
    return fn


def pirinc(seed=0, v=1.0):
    """Pirinç: el değen yerler parlak, kuytular kararmış; yer yer hafif yeşil."""
    b = jit(seed * 5 + 1, 0.88, 1.0)

    def fn(p):
        g = smooth(0.05, 0.5, fbm(p + V((seed, 2, 5)), 0.6))
        c = mixc((1, 1, 1), (0.60, 0.74, 0.80), g * 0.8)
        return tuple(min(1, v * b[i] * c[i]) for i in range(3))
    return fn


# ----------------------------------------------------------------------------- ortak parçalar
def crystal(k, base, d, ln, r, mat='kristal', seed=0, sides=6):
    """Altıgen prizma kristal: dibi koyu, ucu parlak; eğik kesilmiş sivri uç."""
    rn = random.Random(seed)
    base, d = V(base), V(d).normalized()
    a = d.orthogonal().normalized()
    b = d.cross(a)
    ph = rn.uniform(0, 1)
    tw = [rn.uniform(0.82, 1.12) for _ in range(sides)]

    def rg(h, s):
        return [base + d * h + (a * math.cos(TAU * i / sides + ph) + b * math.sin(TAU * i / sides + ph)) * r * s * tw[i] for i in range(sides)]
    tip = base + d * ln + (a * rn.uniform(-0.3, 0.3) + b * rn.uniform(-0.3, 0.3)) * r
    body = rg(ln * 0.72, 1.0)
    st = len(k.faces)
    k.new_group()

    def col(p):
        t = max(0.0, min(1.0, (p - base).dot(d) / ln))
        return 0.28 + 0.72 * t ** 1.4
    for lo, hi in ((rg(0, 0.72), body),):
        for i in range(sides):
            j = (i + 1) % sides
            s = 0.78 if i % 2 else 1.0
            k.face([lo[i], lo[j], hi[j], hi[i]], mat, [col(q) * s for q in (lo[i], lo[j], hi[j], hi[i])])
    for i in range(sides):
        j = (i + 1) % sides
        s = 0.85 if i % 2 else 1.0
        k.face([body[i], body[j], tip], mat, [0.75 * s, 0.75 * s, s])
    k.face(rg(0, 0.72)[::-1], mat, 0.3)
    k.solid(st)


def cluster(k, base, d, size, n, seed, mats=('kristal', 'kristal_mor'), spread=0.7):
    rn = random.Random(seed)
    base, d = V(base), V(d).normalized()
    a = d.orthogonal().normalized()
    b = d.cross(a)
    for i in range(n):
        an, t = rn.uniform(0, TAU), (0.0 if i == 0 else rn.uniform(0.35, 1.0))
        o = a * math.cos(an) + b * math.sin(an)
        ln = size * (1.0 if i == 0 else rn.uniform(0.35, 0.8) * (1.1 - 0.4 * t))
        crystal(k, base + o * size * 0.24 * t, d + o * spread * t, ln, ln * rn.uniform(0.11, 0.17), mats[0] if rn.random() < 0.72 else mats[1], seed * 50 + i)


def rock_col(p):
    """Kaya tonu: geniş bölgeler hâlinde sıcak/soğuk, ince leke."""
    t = smooth(-0.35, 0.4, fbm(p, 0.13))
    c = mixc((0.60, 0.59, 0.68), (0.92, 0.84, 0.76), t)
    return cmul(c, 0.86 + 0.16 * fbm(p, 0.9))


def island(k, outline, depth, seed, z=0.0, rings=9, sides=36, rim=0.9, lobes=3, roots=5, root_size=2.4, at=(0.0, 0.0)):
    """Yüzen kaya omurgası: üstte düz ağız (outline(a) → yarıçap), altta uzayan sivri kaya dişleri.
    Kristal kökler alttan sarkar."""
    rn = random.Random(seed)
    off = V((seed * 5.7, seed * 2.3, seed * 1.1))
    lob = [(rn.uniform(0, TAU), rn.uniform(0.15, 0.55), rn.uniform(0.35, 1.0)) for _ in range(lobes)]
    rings += 4
    crack = [rn.random() for _ in range(sides)]            # düşey çatlaklar: bazı dilimler içeri çekilir
    out = []
    for i in range(rings):
        t = i / (rings - 1)
        ring = []
        for j in range(sides):
            a = TAU * j / sides
            R = outline(a)
            d = V((math.cos(a), math.sin(a), 0))
            s = (1 - t) ** 0.62 if t < 1 else 0.02
            if t == 0:
                p = d * R * (0.93 + 0.12 * crack[j]) + UP * (z - rim * 0.4 * abs(noise.noise(d * 3.1 + off)))   # kırık ağız
            else:
                q = d * R * s
                dz = depth * (0.12 + 0.55 * t)
                for la, lr, lh in lob:                    # kaya dişleri
                    c = V((math.cos(la), math.sin(la), 0)) * R * lr
                    dz += depth * 0.45 * lh * math.exp(-((q - c).length / (R * 0.28)) ** 2)
                n = noise.noise(d * 2.3 + off + UP * t * 2.6)
                rg = abs(noise.noise(d * 4.6 - off + UP * t * 5.0))
                ledge = (0.09 if i % 3 == 1 else -0.05 if i % 3 == 2 else 0.0) * (0.5 + 1.2 * abs(noise.noise(d * 1.6 + off * 2 + UP * i)))
                cr = -0.17 if crack[j] < 0.2 else 0.06 * (crack[j] - 0.5)
                q *= 1.0 + (0.22 * n - 0.30 * rg + 0.1 + ledge + cr) * (1 - t * 0.6)
                if i % 3 == 2:
                    dz -= depth * 0.035                     # raf altı girinti
                if i == 1:
                    q = d * R * (1.04 + 0.05 * n)
                    dz = rim * (0.8 + 0.5 * rg)
                p = q + UP * (z - dz)
            ring.append(p + V((at[0], at[1], 0)))
        out.append(ring)
    def col(p):
        t = max(0.0, min(1.0, (z - p.z) / depth))
        band = 0.5 + 0.5 * math.sin((p.z + 1.2 * noise.noise(p * 0.18 + off)) * 2.1)      # tabaka çizgileri
        dust = mixc((1.0, 0.95, 0.86), (0.72, 0.72, 0.84), smooth(0.02, 0.5, t))
        c = rock_col(p)
        return tuple(min(1, c[q] * dust[q] * (0.82 + 0.18 * band) * (1.12 - 0.3 * t)) for q in range(3))
    k.loft(out, 'kaya', col, cap0=True, cap1=True)
    for i in range(roots):
        la, lr, lh = lob[i % lobes]
        ring = out[rn.randint(4, rings - 4)]
        p = ring[rn.randrange(sides)]
        dd = (p - V((at[0], at[1], z - depth * 0.15))).normalized() + V((0, 0, -0.5))
        cluster(k, p - dd.normalized() * root_size * 0.2, dd, root_size * rn.uniform(0.6, 1.0), rn.randint(3, 5), seed * 11 + i)
    return out


def capital(k, c, zt, seed, r=0.55, R=None):
    """Pirinç bilezikli, çiçek çanağı biçimli sütun başlığı (zt: gövdenin bittiği yükseklik)."""
    c, R, col = V(c), R or Matrix.Identity(3), tas(seed)
    k.lathe(c, [(r * 0.84, zt - r * 0.08), (r * 1.0, zt), (r * 1.0, zt + r * 0.14), (r * 0.84, zt + r * 0.22)], 'pirinc', pirinc(seed), sides=14, cap0=False, cap1=False, rot=R)
    k.loft([[c + R @ V((q * (1 + (0.1 if i % 2 else -0.04) * w) * math.cos(TAU * i / 16), q * (1 + (0.1 if i % 2 else -0.04) * w) * math.sin(TAU * i / 16), zt + h))
             for i in range(16)] for q, h, w in ((r * 0.84, r * 0.2, 0), (r * 0.9, r * 0.6, 1), (r * 1.12, r * 1.05, 1), (r * 1.42, r * 1.3, 1), (r * 1.34, r * 1.4, 0))],
           'tas', col, cap0=False)
    k.box(c + R @ V((0, 0, zt + r * 1.57)), (r * 2.7, r * 2.7, r * 0.36), 'tas_koyu', col, rot=R, ch=r * 0.2)


def column(k, c, height, seed, r=0.55, broken=None, R=None):
    """Yivli sütun: basamaklı kaide, hafif entasis, pirinç bilezik, çiçek çanağı biçimli başlık."""
    c = V(c)
    R = R or Matrix.Identity(3)
    col = tas(seed)
    k.box(c + R @ V((0, 0, 0.12 * r / 0.55)), (r * 2.7, r * 2.7, 0.24 * r / 0.55), 'tas_koyu', col, rot=R, ch=r * 0.25)
    b0 = 0.24 * r / 0.55
    k.lathe(c, [(r * 1.32, b0), (r * 1.36, b0 + r * 0.22), (r * 1.08, b0 + r * 0.42), (r * 1.16, b0 + r * 0.6), (r * 0.98, b0 + r * 0.72)], 'tas', col, sides=14,
            cap0=False, cap1=False, rot=R)
    zb, zt = b0 + r * 0.7, height - r * 1.75
    end = min(broken, zt) if broken else zt
    sides = 20
    rings = []
    for f in (0.0, 0.03, 0.4, 0.75, 0.97, 1.0):
        h = zb + (zt - zb) * f
        if broken and h > end - 0.2:
            break
        rings.append((h, f))
    if broken:
        rings.append((end, (end - zb) / (zt - zb)))
    rs = []
    for li, (h, f) in enumerate(rings):
        rad = r * (1.0 - 0.16 * f + 0.05 * math.sin(math.pi * f))
        cut = broken and li == len(rings) - 1
        ring = []
        for i in range(sides):
            a = TAU * i / sides
            fl = i % 2 and 0 < li and (cut or li < len(rings) - 1)
            rr = rad * (0.88 if fl else 1.0)
            dz = (0.8 * r * noise.noise(V((math.cos(a) * 1.4, math.sin(a) * 1.4, seed))) + 0.5 * r * math.cos(a - seed)) if cut else 0
            ring.append(c + R @ V((rr * math.cos(a), rr * math.sin(a), h + dz)))
        rs.append(ring)
    k.loft(rs, 'tas', col, cap0=False, cap1=not broken)
    if broken:
        k.new_group()
        mid = c + R @ V((0.05, 0, end - 0.12 * r))
        for i in range(sides):
            k.face([rs[-1][i], rs[-1][(i + 1) % sides], mid], 'tas_koyu', 0.9, out=R @ UP)
        return
    capital(k, c, zt, seed, r, R)


def star(k, c, n, u, r, seed=0, gem='isik', pts=8):
    """Kabartma yıldız: pirinç, ortası ışıyan taş. n: yüz yönü, u: bir ışın yönü."""
    c, n = V(c), V(n).normalized()
    u = V(u)
    u = (u - n * u.dot(n)).normalized()
    w = n.cross(u)
    k.new_group()
    tip = c + n * r * 0.22
    ring = []
    for i in range(pts * 2):
        a = TAU * i / (pts * 2)
        rr = r * ((1.0 if i % 4 == 0 else 0.68) if i % 2 == 0 else 0.34)
        ring.append(c + (u * math.cos(a) + w * math.sin(a)) * rr)
    for i in range(pts * 2):
        k.face([ring[i], ring[(i + 1) % (pts * 2)], tip], 'pirinc', 1.0 if i % 2 else 0.72, out=n)
    if gem:
        g = [c + n * r * 0.14 + (u * math.cos(TAU * i / 8) + w * math.sin(TAU * i / 8)) * r * 0.24 for i in range(8)]
        k.new_group()
        for i in range(8):
            k.face([g[i], g[(i + 1) % 8], c + n * r * 0.36], gem, 1.0, out=n)


def lantern(k, top, s=1.0, chain=0.0):
    """Asılı pirinç fener: altı camlı gövde, sivri başlık, alt damla. top: askı noktası."""
    t = V(top)
    if chain:
        k.tube([t, t - UP * chain], 0.03 * s, 'pirinc_koyu', 0.9, sides=4)
        t = t - UP * chain
    k.lathe(t, [(0.03 * s, 0.0), (0.07 * s, -0.1 * s), (0.13 * s, -0.2 * s), (0.36 * s, -0.38 * s), (0.4 * s, -0.45 * s), (0.3 * s, -0.47 * s)], 'pirinc', pirinc(1), sides=6)
    k.lathe(t, [(0.22 * s, -1.05 * s), (0.29 * s, -0.75 * s), (0.27 * s, -0.46 * s)], 'isik',
            lambda p: 1.0 if p.z < t.z - 0.55 * s else 0.7, sides=6, cap0=False, cap1=False)
    k.lathe(t, [(0.02 * s, -1.36 * s), (0.07 * s, -1.24 * s), (0.12 * s, -1.14 * s), (0.27 * s, -1.08 * s), (0.27 * s, -1.03 * s)], 'pirinc', pirinc(2), sides=6)
    for i in range(6):
        a = TAU * i / 6
        d = V((math.cos(a), math.sin(a), 0))
        k.tube([t + d * 0.235 * s - UP * 1.06 * s, t + d * 0.305 * s - UP * 0.75 * s, t + d * 0.285 * s - UP * 0.44 * s], 0.022 * s, 'pirinc_koyu', 0.9, sides=3, cap0=False, cap1=False)


def arch_window(k, c, n, w, h, seed=0, lit=1.0, mull=True):
    """Kemerli pencere: taş çerçeve, çökük ışıklı cam, pirinç kayıt. c: eşik ortası, n: dışa bakan yatay yön."""
    c, n = V(c), V(n).normalized()
    u = UP.cross(n).normalized()
    hw, sp = w / 2, h - w / 2

    def outl(o):
        pts = [(-hw - o, -o * 0.0), (-hw - o, sp)]
        pts += [(-(hw + o) * math.cos(math.pi * i / 8), sp + (hw + o) * math.sin(math.pi * i / 8)) for i in range(1, 8)]
        return pts + [(hw + o, sp), (hw + o, 0.0)]
    inn, ou = outl(0), outl(w * 0.2)
    P = lambda q, d: c + u * q[0] + UP * q[1] + n * d  # noqa: E731
    dp, bk = w * 0.13, -w * 0.12
    col = tas(seed)
    rings = [[P(a, bk), P(a, dp), P(b, dp), P(b, bk)] for a, b in zip(inn, ou)]
    k.loft(rings, 'tas', col)
    k.box(c + n * dp * 0.6 - UP * w * 0.09, (w * 1.7, w * 0.42, w * 0.2), 'tas_koyu', col, rot=Matrix((u, -n, UP)).transposed())
    k.new_group()
    k.face([P(q, 0.0) for q in inn], 'isik' if lit else 'cam', (lambda p: lit * (0.62 + 0.38 * smooth(0, h, h - (p - c).z))) if lit else 0.8, out=n)
    if mull:
        k.tube([P((0, 0), w * 0.03), P((0, h), w * 0.03)], w * 0.035, 'pirinc_koyu', 0.8, sides=4)
        for f in (0.36, 0.72):
            k.tube([P((-hw, sp * f / 0.72), w * 0.03), P((hw, sp * f / 0.72), w * 0.03)], w * 0.03, 'pirinc_koyu', 0.8, sides=4)

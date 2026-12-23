"""Volkanik Cam Dünyası ortak paleti, ağ toplayıcısı ve bazalt sütun üreticisi (volkan_yapi.py, volkan_doga.py kullanır).

Sanat yönü: soğumakta olan bir lav ovasının alacakaranlığı. Kara cam ve altıgen bazalt, mor-gri göğün soğuk kenar ışığıyla
okunur; ateş yalnız çatlaklarda, nehirlerde, şelalede ve ocakta yaşar.

Birim metre, Blender Z yukarı, zemin z = 0 (etekler -2...-3'e iner). Oyunda Blender -Y yönü +Z olur: ön yüz -Y.
Renk = palet yuvası × köşe rengi (parça ton farkı) × tint() × bake_ao().
'lav' ve 'kor' oyunda ışır: 'lav' akan lav gölgelendiricisidir (köşe rengi = sıcaklık), 'kor' sabit kızıl ışık.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import _shade_layer, finish, mat, reset  # noqa: E402,F401
from orman_parcalar import _frames, fbm  # noqa: E402,F401

_render = dtmodel.render_preview
dtmodel.render_preview = lambda path: _render(path, res=640, samples=20)  # hızlı önizleme (gürültü giderici açık)

V = Vector
UP = V((0, 0, 1))
TAU = math.pi * 2

PAL = {
    'bazalt': '#5c5661',       # sütun gövdesi
    'bazalt_ust': '#8a828a',   # kırık sütun başı, aşınmış yüz
    'obsidyen': '#2e2a38',     # volkan camı
    'kesme': '#4c4652',        # yontulmuş taş (dövmehane)
    'kul': '#968c8e',
    'kukurt': '#d8c08c',
    'komur': '#38302f',        # yanmış odun
    'tunc': '#a8703c',
    'gumus': '#a9bdb6',        # gümüş kılıç otu
    'gumus_koyu': '#5b7a74',
    'cicek': '#9a3a56',
    'tuy': '#3b2f36',          # kor kuşu
    'lav': '#ff8a2a',
    'kor': '#ff5a18',
}
EMISSIVE = ('lav', 'kor')
ROUGH = {'obsidyen': 0.15, 'kesme': 0.5, 'tunc': 0.4}


def M(name):
    return mat(name, PAL[name], rough=ROUGH.get(name, 0.8), emit=PAL[name] if name in EMISSIVE else None, emit_strength=2.0)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mixc(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def start(view=(0.6, -1.0, 0.22), dist=2.2):
    reset()
    ev = os.environ.get('VOLKAN_VIEW')
    dtmodel.PREVIEW_DIR_VEC = tuple(float(x) for x in ev.split(',')) if ev else view
    dtmodel.PREVIEW_DIST = float(os.environ.get('VOLKAN_DIST') or dist)


def _corners(me):
    """Köşe başına (köşe sırası, normal, yüz) dizileri; toplu okuma (büyük ağlarda tek tek erişimden çok hızlı)."""
    n = len(me.loops)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    cn = np.empty(n * 3, np.float32)
    me.corner_normals.foreach_get('vector', cn)
    st = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get('loop_start', st)
    tot = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get('loop_total', tot)
    mi = np.empty(len(me.polygons), np.int32)
    me.polygons.foreach_get('material_index', mi)
    return vi, cn.reshape(-1, 3), np.repeat(np.arange(len(st)), tot), mi


def _shade(me, fn):
    """fn(renkler) → renkler; 'Shade' katmanını toplu okur ve yazar."""
    a = _shade_layer(me)
    c = np.empty(len(me.loops) * 4, np.float32)
    a.data.foreach_get('color', c)
    c = c.reshape(-1, 4)
    fn(c)
    c[:, 3] = 1.0
    a.data.foreach_set('color', np.clip(c, 0, 1).ravel())
    me.update()


def tint(o, fn):
    """dtmodel.tint ile aynı iş (nesne dönüşümü birim olmalı), toplu erişimle hızlı."""
    me = o.data
    vi, cn, pi, mi = _corners(me)
    names = [m.name for m in me.materials]
    co = [v.co.copy() for v in me.vertices]

    def run(c):
        for li in range(len(vi)):
            r = fn(co[vi[li]], V(cn[li]), names[mi[pi[li]]])
            c[li, :3] *= r
    _shade(me, run)


def bake(o, dist, strength, ground, rays=22, tone=(0.95, 0.85, 0.88)):
    """Ortam gölgesi (dtmodel.bake_ao ile aynı yöntem), ışıyan yuvalar atlanır."""
    from mathutils.bvhtree import BVHTree
    me = o.data
    vi, cn, pi, mi = _corners(me)
    co = [v.co.copy() for v in me.vertices]
    tree = BVHTree.FromPolygons(co, [list(p.vertices) for p in me.polygons])
    skip = {i for i, m in enumerate(me.materials) if m.name in EMISSIVE}
    ctr = [p.center.copy() for p in me.polygons]
    diag = max((V(map(max, *co)) - V(map(min, *co))).length, 1e-3)
    dist = dist or diag * 0.1
    dirs = []
    for i in range(rays):
        u = (i + 0.5) / rays
        dirs.append((math.sqrt(u) * math.cos(i * 2.399963), math.sqrt(u) * math.sin(i * 2.399963), math.sqrt(1 - u)))
    cache = {}

    def run(c):
        for li in range(len(vi)):
            f = int(pi[li])
            if int(mi[f]) in skip:
                continue
            nx, ny, nz_ = cn[li]
            key = (int(vi[li]), round(float(nx), 1), round(float(ny), 1), round(float(nz_), 1))
            k = cache.get(key)
            if k is None:
                n = V((nx, ny, nz_)).normalized()
                q = co[vi[li]].lerp(ctr[f], 0.04) + n * diag * 0.0006
                t1 = n.orthogonal().normalized()
                t2 = n.cross(t1)
                occ = 0.0
                for dx, dy, dz in dirs:
                    d = t1 * dx + t2 * dy + n * dz
                    h = tree.ray_cast(q, d, dist)[3]
                    if ground is not None and d.z < -1e-4 and q.z > ground:
                        g = (ground - q.z) / d.z
                        h = g if h is None else min(h, g)
                    if h is not None and h < dist:
                        occ += 1.0 - h / dist
                k = cache[key] = min(1.0, strength * 1.5 * occ / rays)
            for j in range(3):
                c[li, j] *= (1 - k) * (1 - k * (1 - tone[j]))
    _shade(me, run)


def done(o, budget, lods=False, ao_dist=None, strength=0.8, ground=0.0, name=None):
    me = o.data
    co = [v.co for v in me.vertices]
    print('[model] sinir x %.1f..%.1f y %.1f..%.1f z %.1f..%.1f' % tuple(f(c[i] for c in co) for i in range(3) for f in (min, max)))
    k = float(os.environ.get('VOLKAN_SCALE') or 1)   # dev uzak modellerin önizlemesi için
    if k != 1:
        me.transform(Matrix.Scale(k, 4))
        ao_dist = ao_dist * k if ao_dist else None
    bake(o, ao_dist, strength, ground)
    finish(name=name, budget=budget, lods=lods)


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
        flat = [x for cc in self.cols for c in cc for x in (c[0], c[1], c[2], 1.0)]
        _shade_layer(me).data.foreach_set('color', flat)
        return o


def jit(seed, lo=0.72, hi=1.0):
    r = random.Random(seed)
    v = r.uniform(lo, hi)
    w = r.uniform(-0.035, 0.035)
    return (min(1, v * (1 + w)), v, min(1, v * (1 - w)))


def cmul(c, k):
    return (c[0] * k, c[1] * k, c[2] * k)


def rot2(p, a):
    return V((p.x * math.cos(a) - p.y * math.sin(a), p.x * math.sin(a) + p.y * math.cos(a), p.z))


def ash_tint(o, scale=0.3, amount=0.5, slots=('bazalt', 'bazalt_ust', 'kesme'), dark=0.25, base=1.4):
    """Yukarı bakan yüzlerde kül açıklığı, düşük frekanslı leke ve dibe doğru is koyuluğu."""
    def fn(p, n, slot):
        if slot not in slots:
            return 1.0
        g = 1.0 - dark * max(0.0, fbm(p, scale) + 0.25)
        g *= 0.72 + 0.28 * smooth(-0.6, base, p.z)
        k = smooth(0.5, 0.9, n.z) * smooth(-0.1, 0.4, fbm(p, scale * 1.7) + amount - 0.4)
        return mixc((g * 0.88, g * 0.86, g * 0.88), (1, 0.97, 0.95), k)
    tint(o, fn)


# ----------------------------------------------------------------------------- bazalt sütun alanı
def _clip(poly, p, n, tag):
    """poly: [(nokta, kenar etiketi)]; n yönündeki yarım düzlemi atar."""
    out = []
    m = len(poly)
    for i in range(m):
        (a, ta), (b, _) = poly[i], poly[(i + 1) % m]
        da, db = (a - p).dot(n), (b - p).dot(n)
        if da <= 0:
            out.append((a, ta))
            if db > 0:
                out.append((a.lerp(b, da / (da - db)), tag))
        elif db <= 0:
            out.append((a.lerp(b, da / (da - db)), ta))
    return out


def columns(k, bounds, r, inside, top, bot=None, seed=1, jitter=0.2, joints=2.2, bulge=0.1, warp=None, tone=(0.72, 1.0), chamfer=True, mids=(0.2, 0.8)):
    """Voronoi kesitli bazalt sütunları. Yalnız komşusundan taşan duvarlar örülür (içeride gizli yüz yok, dikiş su geçirmez).
    bounds: (x0, x1, y0, y1); inside(x, y) → sütun var mı; top/bot(x, y) → üst/alt yükseklik (bot None: -2.5).
    joints: yatay soğuma çatlaklarının ortalama aralığı (0 = yok). warp(p) → p: sonradan bükme."""
    rnd = random.Random(seed)
    x0, x1, y0, y1 = bounds
    dx, dy = r * math.sqrt(3), r * 1.5
    cells = {}
    for j in range(int((y0 - 2 * dy) // dy), int((y1 + 2 * dy) // dy) + 1):
        for i in range(int((x0 - 2 * dx) // dx), int((x1 + 2 * dx) // dx) + 1):
            c = V((i * dx + (dx / 2 if j % 2 else 0) + rnd.uniform(-1, 1) * jitter * r, j * dy + rnd.uniform(-1, 1) * jitter * r, 0))
            cells[(i, j)] = c
    keys = list(cells)
    info = {}
    for q in keys:
        c = cells[q]
        if x0 <= c.x <= x1 and y0 <= c.y <= y1 and inside(c.x, c.y):
            zb = -2.5 if bot is None else bot(c.x, c.y)
            zt = top(c.x, c.y)
            if zt - zb > 0.25:
                info[q] = (zb, zt)
    base = len(k.co)
    for q, (zb, zt) in info.items():
        c = cells[q]
        poly = [(c + V((math.cos(a) * 3 * r, math.sin(a) * 3 * r, 0)), None) for a in (TAU * t / 12 for t in range(12))]
        for di in range(-2, 3):
            for dj in range(-2, 3):
                o = (q[0] + di, q[1] + dj)
                if o == q or o not in cells:
                    continue
                d = cells[o] - c
                poly = _clip(poly, c + d * 0.5, d, o)
        # sıfır uzunluktaki kenarları at
        poly = [e for i, e in enumerate(poly) if (poly[(i + 1) % len(poly)][0] - e[0]).length > 0.03 * r]
        n = len(poly)
        shade = rnd.uniform(*tone)
        hue = rnd.uniform(-0.03, 0.03)
        body = (shade * (1 + hue), shade, shade * (1 - hue))
        cuts = []
        if joints:
            z = zb + rnd.uniform(0.4, 1.3) * joints
            while z < zt - 0.35:
                cuts.append(z)
                z += rnd.uniform(0.6, 1.5) * joints
        k.new_group()
        ztop = zt - (0.1 * r if chamfer else 0)
        rim = []
        for e in range(n):
            a, tag = poly[e]
            b = poly[(e + 1) % n][0]
            ed = b - a
            out = V((ed.y, -ed.x, 0)).normalized()
            if out.dot((a + b) * 0.5 - c) < 0:
                out = -out
            nb = info.get(tag)
            spans = [(zb, ztop)] if nb is None else [s for s in ((zb, min(ztop, nb[0])), (max(zb, nb[1] - 0.12 * r), ztop)) if s[1] - s[0] > 0.02]
            open_top = nb is None or nb[1] < zt - 0.02
            rim += [a] + ([a.lerp(b, u) + out * bulge * r for u in mids] if open_top else [])
            for s0, s1 in spans:
                rows = [(s0, 1.0, 0.85)]
                for z in cuts:
                    if s0 + 0.2 < z < s1 - 0.2:
                        rows += [(z - 0.07, 1.0, 1.0), (z, 0.3, 0.5), (z + 0.07, 1.0, 1.0)]
                rows.append((s1, 1.0, 1.0))
                prev = None
                for z, bf, cf in rows:
                    row = [V((p.x, p.y, z)) for p in [a] + [a.lerp(b, u) + out * bulge * r * bf for u in mids] + [b]]
                    cc = [tuple(x * cf * g for x in body) for g in [0.5] + [1.0] * len(mids) + [0.5]]
                    if prev:
                        for h in range(len(row) - 1):
                            k.face([prev[0][h], prev[0][h + 1], row[h + 1], row[h]], 'bazalt', [prev[1][h], prev[1][h + 1], cc[h + 1], cc[h]], out=out)
                    prev = (row, cc)
        # kırık baş: pahlı kenar, hafif eğik ya da çukur yüz
        lift = rnd.uniform(0.0, 0.16) * r
        tx, ty = rnd.uniform(-0.12, 0.12), rnd.uniform(-0.12, 0.12)
        capc = tuple(min(1, x * 0.95) for x in body)
        if chamfer:
            inner = [V((c.x + (p.x - c.x) * 0.84, c.y + (p.y - c.y) * 0.84, zt + lift + (p.x - c.x) * tx + (p.y - c.y) * ty)) for p in rim]
            outer = [V((p.x, p.y, ztop)) for p in rim]
            for h in range(len(rim)):
                g = (h + 1) % len(rim)
                k.face([outer[h], outer[g], inner[g], inner[h]], 'bazalt_ust', capc, out=UP)
            k.face(inner, 'bazalt_ust', capc, out=UP)
        else:
            k.face([V((p.x, p.y, ztop)) for p in rim], 'bazalt_ust', capc, out=UP)
        if bot is not None and zb > -1.5:
            k.face([V((p.x, p.y, zb)) for p, _ in poly], 'bazalt', tuple(x * 0.6 for x in body), out=-UP)
    if warp:
        for i in range(base, len(k.co)):
            k.co[i] = warp(k.co[i])
    return info


def boulder(k, c, r, seed, mat='bazalt', sc=(1, 1, 1), cuts=9, col=None, depth=0.72):
    """Düzlemlerle yontulmuş, kenarları kırık kaya bloğu (dışbükey)."""
    import bmesh
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    for i in range(cuts):
        z = 1 - 2 * (i + 0.5) / cuts
        a = i * 2.39996 + rnd.uniform(-0.4, 0.4) + seed
        s = math.sqrt(1 - z * z)
        n = V((s * math.cos(a), s * math.sin(a), z + rnd.uniform(-0.2, 0.2))).normalized()
        d = rnd.uniform(depth - 0.12, depth + 0.1)
        g = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * d, plane_no=n, clear_outer=True)
        edges = [e for e in g['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.contextual_create(bm, geom=edges)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(4), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.045, segments=1, affect='EDGES', clamp_overlap=True)
    R = Matrix.Rotation(rnd.uniform(0, TAU), 3, 'Z')
    k.new_group()
    tone = rnd.uniform(0.75, 1.0) if col is None else col
    c = V(c)
    bm.normal_update()
    for f in bm.faces:
        ft = tone * rnd.uniform(0.9, 1.0) if isinstance(tone, float) else tone
        k.face([c + R @ V((v.co.x * sc[0], v.co.y * sc[1], v.co.z * sc[2])) * r for v in f.verts], mat, ft)
    bm.free()

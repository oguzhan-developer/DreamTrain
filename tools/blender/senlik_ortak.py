"""Renkli Balonlar Dünyası (balloons) ortak paleti, ağ toplayıcısı ve balon kurucusu.
senlik_balon.py ve senlik_yer.py bunu kullanır.

Sanat yönü: sabahın ilk ışığında çiyli çayırlarda bir balon şenliği. Güneş alçakta; kumaşların içinden geçer, brülörler
yandıkça balonlar içten ışır. Doygun, neşeli kumaş renkleri; altın bant ve püskül, hasır sepet, deri, pirinç.

Birim metre, Blender Z yukarı, zemin / sepet tabanı z = 0. Blender -Y = oyunda +Z. Ray Blender Y ekseni boyuncadır.
Kumaşlar tek yüzlüdür (oyunda DoubleSide); normaller dışa bakar. Renk: palet yuvası × köşe rengi × bake_ao.
LOD'lar sadeleştirmeyle değil, aynı kurucu daha az bölmeyle çağrılarak üretilir (dilim sınırları bozulmaz).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import _shade_layer, _write_colors, bake_ao, export_glb, mat, reset, stats  # noqa: E402
from orman_parcalar import _frames  # noqa: E402

V = Vector
TAU = math.pi * 2

PAL = {
    # kumaşlar
    'kirmizi': '#e8364a', 'turuncu': '#ff8a2b', 'sari': '#ffcb33', 'yesil': '#5fc45a', 'camgobegi': '#22b8b4',
    'mavi': '#2f86e0', 'mor': '#8a55d6', 'pembe': '#ff6fae', 'krem': '#fff0d2', 'gece': '#2b3a86', 'gece2': '#3f55b0',
    'mercan': '#ff6a4d', 'lila': '#c49af0',
    # donanım
    'altin': '#f0b63c', 'bant': '#8a4a3c', 'hasir': '#e0ac66', 'hasir_koyu': '#a06a38', 'deri': '#6b3a22',
    'celik': '#aab4bd', 'halat': '#cfae78', 'cuval': '#b98f5c', 'ahsap': '#a8743f', 'tup': '#d8453a',
    # doğa
    'ot': '#7fae4c', 'ot_koyu': '#4d8040', 'govde': '#6a4a36', 'tepe': '#6f9a5a', 'tepe_koyu': '#4b7350',
    # ışıyan
    'alev': '#ffb347',
}
FABRIC = ('kirmizi', 'turuncu', 'sari', 'yesil', 'camgobegi', 'mavi', 'mor', 'pembe', 'krem', 'gece', 'gece2', 'mercan', 'lila')
EMISSIVE = ('alev',)


def M(name):
    metal = {'altin': 0.5, 'celik': 0.6}.get(name, 0.0)
    rough = {'altin': 0.35, 'celik': 0.35, 'tup': 0.4}.get(name, 0.7)
    return mat(name, PAL[name], metal=metal, rough=rough, emit=PAL[name] if name in EMISSIVE else None, emit_strength=2)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def fbm(p, s=1.0, octv=3):
    return noise.fractal(V(p) * s, 0.6, 2.0, octv)


# ----------------------------------------------------------------------------- ağ toplayıcı
class Kit:
    def __init__(self):
        self.co, self.faces, self.mats, self.cols, self.slots, self.weld = [], [], [], [], [], {}
        self.group = 0
        self.mx = Matrix.Identity(4)

    def new(self):
        self.group += 1

    def face(self, pts, slot, col=1.0, out=None):
        """pts: yerel noktalar. col: sayı / (r,g,b) / fn(p) / köşe listesi. out: dışa bakan yön ipucu."""
        cs = [col(p) for p in pts] if callable(col) else (list(col) if isinstance(col, list) else [col] * len(pts))
        cs = [(c, c, c) if isinstance(c, (int, float)) else tuple(c) for c in cs]
        pts = list(pts)
        if out is not None:
            n = V()
            for i in range(1, len(pts) - 1):
                n += (pts[i] - pts[0]).cross(pts[i + 1] - pts[0])
            if n.dot(out) < 0:
                pts, cs = pts[::-1], cs[::-1]
        ids, cc = [], []
        for p, c in zip(pts, cs):
            w = self.mx @ p
            k = (self.group, round(w.x, 3), round(w.y, 3), round(w.z, 3))
            i = self.weld.get(k)
            if i is None:
                i = self.weld[k] = len(self.co)
                self.co.append(w)
            if i not in ids:
                ids.append(i)
                cc.append(c)
        if len(ids) < 3:
            return
        if slot not in self.slots:
            self.slots.append(slot)
        self.faces.append(ids)
        self.mats.append(self.slots.index(slot))
        self.cols.append(cc)

    def loft(self, rings, slot, col=1.0, cap0=True, cap1=True):
        self.new()
        start = len(self.faces)
        n = len(rings[0])
        sf = slot if callable(slot) else (lambda i, k: slot)
        for i in range(len(rings) - 1):
            A, B = rings[i], rings[i + 1]
            for k in range(n):
                j = (k + 1) % n
                self.face([A[k], A[j], B[j], B[k]], sf(i, k), col)
        if cap0:
            self.face(list(rings[0])[::-1], sf(0, 0), col)
        if cap1:
            self.face(list(rings[-1]), sf(len(rings) - 2, 0), col)
        # ters sarımlı kabuğu dışa çevir
        if len(self.faces) == start:
            return
        o, vol = self.co[self.faces[start][0]], 0.0
        for f in self.faces[start:]:
            a = self.co[f[0]] - o
            for i in range(1, len(f) - 1):
                vol += a.dot((self.co[f[i]] - o).cross(self.co[f[i + 1]] - o))
        if vol < 0:
            for k in range(start, len(self.faces)):
                self.faces[k].reverse()
                self.cols[k].reverse()

    def box(self, c, size, slot, col=1.0, rot=None, ch=0.0):
        c = V(c)
        x, y, z = (s / 2 for s in size)
        h = ch
        poly = [(-x + h, -y), (x - h, -y), (x, -y + h), (x, y - h), (x - h, y), (-x + h, y), (-x, y - h), (-x, -y + h)] if h else [(-x, -y), (x, -y), (x, y), (-x, y)]
        R = rot or Matrix.Identity(3)
        self.loft([[c + R @ V((a, b, -z)) for a, b in poly], [c + R @ V((a, b, z)) for a, b in poly]], slot, col)

    def tube(self, pts, r, slot, col=1.0, sides=5, cap=True):
        pts, fr = _frames(pts)
        rs = [r] * len(pts) if isinstance(r, (int, float)) else r
        self.loft([[p + (n1 * math.cos(TAU * k / sides) + n2 * math.sin(TAU * k / sides)) * rs[i] for k in range(sides)]
                   for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr))], slot, col, cap, cap)

    def lathe(self, c, prof, slot, col=1.0, sides=10, cap0=True, cap1=True, rot=None):
        c, R = V(c), rot or Matrix.Identity(3)
        self.loft([[c + R @ V((r * math.cos(TAU * k / sides), r * math.sin(TAU * k / sides), z)) for k in range(sides)]
                   for r, z in prof], slot, col, cap0, cap1)

    def sheet(self, grid, slot, col=1.0, out=None, split=False):
        """grid[i][j] noktaları; slot/col fonksiyon olabilir: slot(i, j), col(i, j). split: her sütun ayrı gölgelenir."""
        sf = slot if callable(slot) else (lambda i, j: slot)
        cf = col if callable(col) else (lambda i, j: col)
        self.new()
        for j in range(len(grid[0]) - 1):
            if split:
                self.new()
            for i in range(len(grid) - 1):
                ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                self.face([grid[a][b] for a, b in ids], sf(i, j), [cf(a, b) for a, b in ids], out=out)

    def build(self, name='senlik', angle=48):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.co], [], self.faces)
        for s in self.slots:
            me.materials.append(M(s))
        me.polygons.foreach_set('material_index', self.mats)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        dtmodel._select(o)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        col = [x for cc in self.cols for c in cc for x in (min(1, max(0, c[0])), min(1, max(0, c[1])), min(1, max(0, c[2])), 1.0)]
        _write_colors(me, _shade_layer(me), col)
        return o


def make(build, details=(0,), ao=None, ground=None, view=(0.7, -1.0, 0.12), dist=2.5, angle=48):
    """build(kit, detay) → model. Her ayrıntı düzeyi ayrı kurulur ve GLB / .lod1 / .lod2 olarak yazılır."""
    name = dtmodel.model_name()
    dtmodel.PREVIEW_DIR_VEC, dtmodel.PREVIEW_DIST = view, dist
    for i, d in enumerate(details):
        reset()
        k = Kit()
        build(k, d)
        k.build(angle=angle)
        bake_ao(dist=ao or 1.0, strength=0.75, rays=20 if i == 0 else 12, ground=ground, skip=EMISSIVE + ('hasir', 'hasir_koyu'), tone=(0.82, 0.8, 0.95))
        path = os.path.join(dtmodel.OUT_DIR, name + (f'.lod{i}' if i else '') + '.glb')
        export_glb(path)
        size = os.path.getsize(path) / 1024
        print(f'[model] {name}{f" lod{i}" if i else ""}: {stats()} üçgen, {size:.1f} KB -> {path}')
        if i == 0 and not os.environ.get('MODEL_NO_PREVIEW'):
            dtmodel._preview_shade(True)
            dtmodel.render_preview(os.path.join(dtmodel.PREVIEW_DIR, name + '.png'))


# ----------------------------------------------------------------------------- balon zarfı
def spline(pts, n):
    """Catmull-Rom ile n aralığa bölünmüş (yaklaşık eşit uzunluklu) profil: [(r, z)]."""
    P = [V((r, z, 0)) for r, z in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    dense = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for s in range(24):
            t = s / 24
            dense.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    dense.append(P[-2])
    ln = [0.0]
    for a, b in zip(dense, dense[1:]):
        ln.append(ln[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n + 1):
        s = ln[-1] * i / n
        while j < len(ln) - 2 and ln[j + 1] < s:
            j += 1
        p = dense[j].lerp(dense[j + 1], (s - ln[j]) / max(1e-9, ln[j + 1] - ln[j]))
        out.append((max(0.0, p.x), p.y))
    return out


class Envelope:
    """Dilimli balon zarfı. pattern(g, j) → (alt üçgen yuvası, üst üçgen yuvası, köşegen yönü ±1)."""

    def __init__(self, prof, gores, rows, bulge=0.05, puff=0.0, warp=None):
        self.prof, self.gores, self.rows, self.bulge, self.puff, self.warp = prof, gores, rows, bulge, puff, warp
        self.fine = spline(prof, rows * 12)

    def at(self, a, v, off=0.0):
        """a: açı (dilim birimi), v: 0 (ağız) … rows (tepe) → yüzey noktası."""
        f = max(0.0, min(1.0, v / self.rows)) * (len(self.fine) - 1)
        i = min(len(self.fine) - 2, int(f))
        (r0, z0), (r1, z1) = self.fine[i], self.fine[i + 1]
        t = f - i
        r, z = r0 + (r1 - r0) * t, z0 + (z1 - z0) * t
        tr, tz = r1 - r0, z1 - z0
        L = math.hypot(tr, tz) or 1
        u = a - math.floor(a)
        rise = smooth(0.0, 0.18, v / self.rows)
        b = self.bulge * math.sin(math.pi * u) ** 0.8 * rise * r + self.puff * abs(math.sin(math.pi * v)) * math.sin(math.pi * u) + off
        r, z = r + b * tz / L, z - b * tr / L
        th = TAU * a / self.gores
        p = V((r * math.cos(th), r * math.sin(th), z))
        return self.warp(p) if self.warp else p

    def normal(self, a, v):
        e = 0.02
        n = (self.at(a + e, v) - self.at(a - e, v)).cross(self.at(a, v + e) - self.at(a, v - e))
        return n.normalized()

    def build(self, k, pattern, n=3, shade=None, tape='bant', tape_w=0.05):
        for g in range(self.gores):
            k.new()
            for j in range(self.rows):
                lo, hi, d = pattern(g, j)
                P = [[self.at(g + (0.0001 if x == 0 else x / n if x < n else 0.9999), j + y / n) for x in range(n + 1)] for y in range(n + 1)]

                def col(x, y):
                    e = 0.86 if x in (0, n) else 1.0
                    e *= 0.92 if y in (0, n) else 1.0
                    return e * (shade(g + x / n, j + y / n) if shade else 1.0)

                for y in range(n):
                    for x in range(n):
                        A, B, C, D = (x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)
                        # köşegen: d>0 → sol alttan sağ üste; lo = köşegenin altı
                        tris = [(A, B, C), (A, C, D)] if d > 0 else [(A, B, D), (B, C, D)]
                        for q, t in enumerate(tris):
                            cx = sum(p[0] for p in t) / 3 / n
                            cy = sum(p[1] for p in t) / 3 / n
                            low = cy < cx if d > 0 else cy < 1 - cx
                            pts = [P[p[1]][p[0]] for p in t]
                            k.face(pts, lo if low else hi, [col(*p) for p in t])
        if tape:                                    # yük bantları: dilim dikişlerinin üstünde kabarık şerit
            m = self.rows * n
            for g in range(self.gores):
                rows = []
                for i in range(m + 1):
                    v = self.rows * i / m
                    p = self.at(g + 0.0001, v)
                    th = TAU * g / self.gores
                    side = V((-math.sin(th), math.cos(th), 0))
                    if self.warp:
                        side = (self.at(g + 0.02, v) - self.at(g - 0.02, v)).normalized()
                    nn = self.normal(g + 0.5, v)
                    r = V((math.cos(th), math.sin(th), 0))
                    nn = nn if self.warp else (r * nn.dot(V((math.cos(th + math.pi / self.gores), math.sin(th + math.pi / self.gores), 0))) + V((0, 0, nn.z))).normalized()
                    w = min(tape_w, (self.at(g + 0.5, v) - p).length * 0.3)
                    rows.append([p - side * w + nn * 0.025, p + nn * 0.075, p + side * w + nn * 0.025])
                k.sheet(rows, tape, 1.0)


def scallop(k, env, v0, depth, slot, drop=1.0, per=1, off=0.07, n=8, trim='altin', tassel=False):
    """Zarfın çevresine dikili sarkan kumaş kavisleri (kavis başına per dilim); altın kenar ve isteğe bağlı püskül."""
    cnt = env.gores // per
    for g in range(cnt):
        k.new()
        top, bot = [], []
        for i in range(n + 1):
            u = i / n
            a = (g + u) * per
            top.append(env.at(a + (1e-4 if i == 0 else -1e-4 if i == n else 0), v0, off * 0.5))
            bot.append(env.at(a + (1e-4 if i == 0 else -1e-4 if i == n else 0), v0 - depth * (0.12 + 0.88 * math.sin(math.pi * u) ** 0.7), off + 0.12 * math.sin(math.pi * u)))
        mid = [t.lerp(b, 0.5) + (env.normal((g + i / n) * per, v0) * 0.07 * math.sin(math.pi * i / n)) for i, (t, b) in enumerate(zip(top, bot))]
        s = slot(g) if callable(slot) else slot
        ev = env.normal((g + 0.5) * per, v0 - depth * 0.5)
        k.sheet([top, mid, bot], s, lambda i, j: (1.0, 0.92, 0.78)[i] * (0.82 if j in (0, n) else 1.0), out=ev)
        if trim:
            k.tube(bot, 0.05, trim, 1.0, sides=4, cap=False)
        if tassel:
            p = env.at(g * per + 1e-4, v0 - depth * 0.1, off + 0.08)
            k.lathe(p, [(0.02, 0.05), (0.13, -0.06), (0.09, -0.2), (0.17, -0.75), (0.02, -0.76)], 'altin', lambda q: 0.7 + 0.3 * smooth(-0.8, 0, q.z - p.z), sides=6)


# ----------------------------------------------------------------------------- sepet, brülör, halatlar
def rrect(w, d, r, n):
    """Köşeleri yuvarlak dikdörtgen çevresi: n nokta (eşit aralıklı)."""
    x, y = w / 2 - r, d / 2 - r
    segs = [('l', V((-x, -d / 2)), V((x, -d / 2))), ('a', V((x, -y)), -90), ('l', V((w / 2, -y)), V((w / 2, y))), ('a', V((x, y)), 0),
            ('l', V((x, d / 2)), V((-x, d / 2))), ('a', V((-x, y)), 90), ('l', V((-w / 2, y)), V((-w / 2, -y))), ('a', V((-x, -y)), 180)]
    ln = [(s[2] - s[1]).length if s[0] == 'l' else math.pi * r / 2 for s in segs]
    tot, out = sum(ln), []
    for i in range(n):
        s = tot * i / n
        for sg, L in zip(segs, ln):
            if s <= L:
                t = s / max(L, 1e-9)
                if sg[0] == 'l':
                    out.append(sg[1].lerp(sg[2], t))
                else:
                    a = math.radians(sg[2] + 90 * t)
                    out.append(sg[1] + V((math.cos(a), math.sin(a))) * r)
                break
            s -= L
    return out


def basket(k, detail=0, W=2.5, D=2.0, H=1.5, bags=True, seed=1):
    """Örgü sepet: atkı-çözgü kabartması, deri ağız, kayış, kızak, kum torbaları. Taban z = 0."""
    rnd = random.Random(seed)
    n, rows = (44, 9) if detail == 0 else (16, 2)
    loop = rrect(W, D, 0.35, n)

    def ring(z, grow, amp=0.0, row=0):
        out = []
        for i, p in enumerate(loop):
            q = p * (1 + grow)
            nrm = p.normalized()
            q = q + nrm * (amp * (1 if (i // 2 + row) % 2 else -1))
            out.append(V((q.x, q.y, z)))
        return out

    def flare(z):
        return -0.05 + 0.10 * (z / H) + 0.05 * math.sin(math.pi * z / H)

    z0 = 0.14
    k.new()
    grid = []
    for r in range(rows + 1):
        z = z0 + (H - z0) * r / rows
        g = ring(z, flare(z), 0.028 if detail == 0 else 0.0, r)
        grid.append(g + [g[0]])
    shade = [rnd.uniform(0.82, 1.0) for _ in range(rows + 1)]

    def wcol(i, j):
        s = shade[i] * (0.84 + 0.16 * i / rows)
        return s

    def weave(i, j, b):
        """Örgü gözü: iki sütunluk atkı bir üstten bir alttan geçer; alttan geçen koyu, gözün kenarı gölgeli."""
        if detail:
            return 0.9
        over = (j // 2 + i) % 2
        return (1.0 if b % 2 else 0.72) if over else (0.5 if b % 2 else 0.66)
    for i in range(rows):
        for j in range(n):
            ids = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            k.face([grid[a][b] for a, b in ids], 'hasir_koyu' if detail == 0 and i in (1, 7) else 'hasir', [wcol(a, b) * weave(i, j, b) for a, b in ids])
    inner = [V((p.x * 0.93, p.y * 0.93, 0)) for p in loop]
    k.loft([[p + V((0, 0, H)) for p in inner], [p * 0.95 + V((0, 0, 0.3)) for p in inner]], 'hasir_koyu', 0.45, False, True)
    # iç yüz içe bakar
    top = ring(H + 0.02, flare(H) - 0.03)
    k.tube(top + [top[0], top[1]], 0.10 if detail == 0 else 0.11, 'deri', lambda p: 1.0, sides=8 if detail == 0 else 4, cap=False)
    base = [V((p.x * 0.97, p.y * 0.97, 0.0)) for p in loop[:: 2 if detail == 0 else 2]]
    k.loft([[p + V((0, 0, 0.0)) for p in base], [p + V((0, 0, 0.16)) for p in base]], 'deri', 0.7)
    if detail:
        return
    for x in (-0.75, 0.75):                         # kızaklar
        k.box((x, 0, -0.03), (0.16, D * 1.02, 0.1), 'ahsap', 0.8)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):   # köşe kayışları
        a = math.atan2(sy * D, sx * W)
        c, s = sx * (W / 2 - 0.10), sy * (D / 2 - 0.10)
        t = V((-s, c, 0)).normalized()
        o = V((c, s, 0)).normalized()
        pts = [V((c * (1 + flare(z)) * 1.0, s * (1 + flare(z)), z)) + o * 0.075 for z in (0.1, 0.5, 0.9, 1.3, H)]
        k.sheet([[p - t * 0.09, p + o * 0.02, p + t * 0.09] for p in pts], 'deri', 0.95, out=o)
        k.lathe(pts[2] + o * 0.02, [(0.05, 0), (0.05, 0.03)], 'altin', 1.0, sides=6, rot=o.to_track_quat('Z', 'Y').to_matrix())
    if bags:
        for (x, y) in ((-0.8, -1), (0.0, -1), (0.8, -1), (-0.8, 1), (0.8, 1), (1, -0.4), (1, 0.45), (-1, 0.0)):
            nx, ny = (0, y) if abs(y) == 1 else (x, 0)
            px = x if ny else x * (W / 2 + 0.24)
            py = y if nx else y * (D / 2 + 0.24)
            z = H - 0.28 - rnd.random() * 0.12
            sandbag(k, (px, py, z - 0.62), rnd.uniform(0.92, 1.08), rnd)
            k.tube([V((px, py, z - 0.05)), V((px, py, H - 0.1)), V((px - nx * 0.2, py - ny * 0.2, H + 0.13)), V((px - nx * 0.34, py - ny * 0.34, H))], 0.022, 'halat', 0.9, sides=3, cap=False)


def sandbag(k, c, s=1.0, rnd=random):
    j = rnd.uniform(0.82, 1.0)
    k.lathe(c, [(0.08 * s, 0), (0.2 * s, 0.04 * s), (0.235 * s, 0.17 * s), (0.2 * s, 0.36 * s), (0.1 * s, 0.48 * s), (0.055 * s, 0.52 * s), (0.1 * s, 0.6 * s), (0.03 * s, 0.61 * s)],
            lambda i, q: 'deri' if i == 4 else 'cuval', lambda p: j * (0.75 + 0.25 * smooth(0, 0.4, p.z - c[2])), sides=6)


BZ = 3.15   # brülör çerçevesi yüksekliği


def rig(k, mouth_z, mouth_r, detail=0, W=2.5, D=2.0, H=1.5, cables=8):
    """Dikmeler, brülör çerçevesi, çift brülör, alev, ağza çıkan çelik halatlar."""
    x, y = W / 2 - 0.28, D / 2 - 0.24
    fx, fy = x * 0.72, y * 0.72
    cor = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    for sx, sy in cor:
        a, b = V((sx * x, sy * y, H - 0.1)), V((sx * fx, sy * fy, BZ))
        k.tube([a, a.lerp(b, 0.5), b], 0.06 if detail == 0 else 0.07, 'deri', 1.0, sides=6 if detail == 0 else 3, cap=False)
    fr = [V((sx * fx, sy * fy, BZ)) for sx, sy in cor]
    if detail == 0:
        for i in range(4):
            k.tube([fr[i], fr[(i + 1) % 4]], 0.045, 'celik', 0.95, sides=6)
        k.tube([V((-fx, 0, BZ)), V((fx, 0, BZ))], 0.05, 'celik', 0.9, sides=6)
        for sx in (-0.26, 0.26):
            c = V((sx, 0, BZ - 0.1))
            k.lathe(c, [(0.05, -0.12), (0.1, -0.08), (0.1, 0.1), (0.2, 0.18), (0.22, 0.5), (0.19, 0.52)], 'celik', 0.9, sides=12, cap1=False)
            coil = [c + V((0.24 * math.cos(t * 0.7), 0.24 * math.sin(t * 0.7), 0.2 + t * 0.0085)) for t in range(0, 37, 1)]
            k.tube(coil, 0.02, 'altin', 1.0, sides=3, cap=False)
            k.tube([c + V((0, 0, -0.1)), c + V((sx * 1.3, 0.2, -0.5)), V((sx * 3.2, fy, BZ - 0.9)), V((sx * 3.3, y * 0.9, H - 0.2))], 0.03, 'tup', 0.6, sides=4, cap=False)
    for sx in ((-0.26, 0.26) if detail == 0 else (0.0,)):
        s = 1.0 if detail == 0 else 1.3
        k.lathe((sx, 0, BZ + 0.36), [(0.05, 0), (0.15 * s, 0.14), (0.19 * s, 0.42), (0.13 * s, 0.9), (0.05, 1.35), (0.0, 1.6)], 'alev', lambda p: (1.0, 1.0 - 0.32 * smooth(3.7, 5.0, p.z), 1.0 - 0.7 * smooth(3.5, 4.6, p.z)), sides=8 if detail == 0 else 5, cap1=False)
    for i in range(cables if detail == 0 else 4):
        a = TAU * (i + 0.5) / (cables if detail == 0 else 4)
        t = V((mouth_r * math.cos(a), mouth_r * math.sin(a), mouth_z + 0.05))
        q = min(fr, key=lambda f: (f.xy - t.xy).length)
        k.tube([q, t], 0.018 if detail == 0 else 0.03, 'celik', 0.75, sides=3, cap=False)


def skirt(k, env, slots, depth=1.0, n=16, detail=0, flare=1.18):
    """Ağız eteği: dalgalı ucu olan, dışa açılan kumaş."""
    r0, z0 = env.fine[0]
    m = n * (4 if detail == 0 else 1)
    rows = []
    for i in range(3):
        t = i / 2
        row = []
        for j in range(m + 1):
            a = TAU * j / m
            s = abs(math.sin(math.pi * j / m * n)) if detail == 0 else 0.5
            r = r0 * (1 + (flare - 1) * t) * (1 + 0.02 * t * math.cos(a * n))
            row.append(V((r * math.cos(a), r * math.sin(a), z0 - depth * t - 0.22 * s * (t == 1))))
        rows.append(row)
    k.new()
    for i in range(2):
        for j in range(m):
            ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            c = V((math.cos(TAU * (j + 0.5) / m), math.sin(TAU * (j + 0.5) / m), 0))
            k.face([rows[a][b] for a, b in ids], slots[(j * n // m) % len(slots)], [1.0 - 0.12 * a for a, b in ids], out=c)
    if detail == 0:
        k.tube([V((r0 * math.cos(TAU * j / 24), r0 * math.sin(TAU * j / 24), z0)) for j in range(26)], 0.05, 'altin', 0.95, sides=5, cap=False)


def trail_rope(k, x, y, z0, length=7.0, seed=0):
    rnd = random.Random(seed)
    pts = [V((x + 0.35 * math.sin(i * 0.8 + seed) * i / 8, y + 0.25 * math.cos(i * 0.7) * i / 8, z0 - length * i / 8)) for i in range(9)]
    k.tube(pts, 0.035, 'halat', 0.9, sides=4)
    for i in range(3):
        k.lathe(pts[-1] + V((0, 0, -0.25 + 0.06 * i)), [(0.02, 0), (0.07 + 0.02 * i, 0.04), (0.02, 0.09)], 'halat', 0.8, sides=5)


def crown(k, env, slot='altin'):
    """Tepe halkası ve paraşüt kapak bandı."""
    v = env.rows * 0.93
    k.tube([env.at(env.gores * i / 32, v, 0.03) for i in range(34)], 0.07, slot, 1.0, sides=5, cap=False)
    r, z = env.fine[-1]
    k.lathe((0, 0, z), [(0.34, -0.06), (0.36, 0.05), (0.2, 0.1), (0.05, 0.3), (0.12, 0.42), (0.0, 0.55)], slot, 1.0, sides=12)

"""Origami Krallığı ortak paleti ve kâğıt kurucusu (origami_yapi.py, origami_doga.py, origami_canli.py kullanır).

Sanat yönü: altın saatte, washi kâğıdından elle katlanmış bir diyar. Her şey gerçek bir kâğıt yaprak gibi iki yüzlüdür
(renkli ön, açık arka), ince kalınlığı ve açık kesik kenarı vardır; hacim yalnızca katla kurulur: akordeon pli, şemsiye
katı, yelpaze, turna. Kat izleri, lifler ve ışık geçirgenliği oyunda gölgelendiriciden gelir (src/biomes/origami/paper.js).

Birim metre, Blender Z yukarı, zemin z = 0. Blender -Y yönü oyunda +Z'dir (gelen trene bakan yüz). Ray Y ekseni boyunca.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import finish, mat, reset, tint  # noqa: E402,F401

TAU = math.tau
UP = Vector((0, 0, 1))

PAL = {
    'washi': '#f0e2c6',        # doğal kâğıt
    'kar': '#faf5ea',          # ağartılmış beyaz kâğıt
    'kenar': '#fff3da',        # kesik kenar
    'kirmizi': '#d5402c',
    'kirmizi_koyu': '#9c2a26',
    'turuncu': '#ea8a3c',
    'altin': '#e2a83a',
    'lacivert': '#29457a',
    'mavi': '#3f86bd',
    'gok': '#9fcbdc',
    'cam': '#4f9372',
    'cam_koyu': '#2b6655',
    'filiz': '#a5c063',
    'pembe': '#f2a6b6',
    'pembe_koyu': '#d6607e',
    'mor': '#7b68aa',
    'kahve': '#875c44',
    'murekkep': '#322c38',
    'isik': '#ffcf8a',         # içten ışıyan kâğıt (oyunda 1'in üstüne çarpılır)
}
EMISSIVE = ('isik',)


def M(name):
    return mat(name, PAL[name], rough=0.9, emit=PAL[name] if name in EMISSIVE else None)


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def rot(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def move(x, y, z):
    return Matrix.Translation((x, y, z))


class K:
    """Kâğıt kurucu: bütün yüzler düz gölgeli; her yüzün yuvası ve köşe rengi çarpanı vardır."""

    def __init__(self):
        self.faces = []          # (noktalar, yuva, renkler)
        self.m = Matrix.Identity(4)
        self._stack = []

    # -- dönüşüm yığını: with k.at(move(..) @ rot(..)):
    def at(self, m):
        k = self

        class _C:
            def __enter__(self):
                k._stack.append(k.m.copy())
                k.m = k.m @ m
                return k

            def __exit__(self, *a):
                k.m = k._stack.pop()
        return _C()

    def face(self, pts, slot, col=1.0):
        pts = [self.m @ Vector(p) for p in pts]
        cs = [col(p) if callable(col) else col for p in pts]
        if self.m.determinant() < 0:
            pts, cs = pts[::-1], cs[::-1]
        self.faces.append((pts, slot, [(c, c, c) if isinstance(c, (int, float)) else c for c in cs]))

    def sheet(self, V, F, on='washi', arka='washi', t=0.04, out=UP, kenar='kenar', col=0.92, col2=None):
        """İki yüzlü, kalınlıklı kâğıt. out: ön yüzün baktığı yön (Vector) ya da ('p', nokta) → noktadan dışarı.
        on: tek yuva ya da yüz başına liste."""
        bm = bmesh.new()
        vs = [bm.verts.new(Vector(v)) for v in V]
        slots, back = {}, {}
        for i, f in enumerate(F):
            fs = []
            for j in f:
                if vs[j] not in fs:
                    fs.append(vs[j])
            if len(fs) < 3:
                continue
            bf = bm.faces.new(fs)
            slots[bf] = on[i] if isinstance(on, (list, tuple)) else on
            back[bf] = arka[i] if isinstance(arka, (list, tuple)) else arka
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.normal_update()
        s = 0.0
        for f in bm.faces:
            d = (f.calc_center_median() - Vector(out[1])) if isinstance(out, tuple) else Vector(out)
            s += f.normal.dot(d.normalized() if d.length > 1e-6 else d) * f.calc_area()
        if s < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.normal_update()
        off = {}
        for v in bm.verts:
            if not v.link_faces:
                continue
            n = sum((f.normal for f in v.link_faces), Vector())
            n = n.normalized() if n.length > 1e-6 else v.link_faces[0].normal.copy()
            k = min(abs(n.dot(f.normal)) for f in v.link_faces)
            off[v] = v.co - n * t / max(0.45, k)
        for f in bm.faces:
            self.face([v.co for v in f.verts], slots[f], col)
            self.face([off[v] for v in reversed(f.verts)], back[f], col2 if col2 is not None else col)
            for lp in f.loops:
                if kenar != 'yok' and len(lp.edge.link_faces) == 1:
                    a, b = lp.vert, lp.link_loop_next.vert
                    self.face([a.co, off[a], off[b], b.co], kenar or slots[f], 1.0)
        bm.free()

    def solid(self, V, F, slot, col=0.92):
        """Kapalı katlanmış hacim."""
        bm = bmesh.new()
        vs = [bm.verts.new(Vector(v)) for v in V]
        slots = {}
        for i, f in enumerate(F):
            slots[bm.faces.new([vs[j] for j in f])] = slot[i] if isinstance(slot, (list, tuple)) else slot
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        for f in bm.faces:
            self.face([v.co for v in f.verts], slots[f], col)
        bm.free()

    # ------------------------------------------------------------------ hazır katlar
    def box(self, c, s, slot, col=0.92, taper=1.0):
        """Kutu katı; taper: üst yüz oranı."""
        x, y, z = c
        a, b, h = s[0] / 2, s[1] / 2, s[2] / 2
        V = [(x + sx * a * k, y + sy * b * k, z + dz) for k, dz in ((1, -h), (taper, h)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.solid(V, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], slot, col)

    def beam(self, a, b, w, slot, w2=None, sides=4, col=0.92, twist=0.0, flat=1.0):
        """a→b katlanmış boru (sides kenarlı), uca doğru w2 genişliğine iner (0 = sivri)."""
        a, b = Vector(a), Vector(b)
        w2 = w if w2 is None else w2
        t = (b - a).normalized()
        ref = UP if abs(t.z) < 0.9 else Vector((0, 1, 0))
        n1 = t.cross(ref).normalized()
        n2 = n1.cross(t)
        ring = lambda p, r: [p + (n1 * math.cos(TAU * (i + 0.5) / sides + twist) + n2 * math.sin(TAU * (i + 0.5) / sides + twist) * flat) * r for i in range(sides)]
        A = ring(a, w / 2)
        if w2 < 1e-4:
            V = A + [b]
            F = [tuple(range(sides))] + [(i, (i + 1) % sides, sides) for i in range(sides)]
        else:
            V = A + ring(b, w2 / 2)
            F = [tuple(range(sides)), tuple(range(sides, 2 * sides))] + [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
        self.solid(V, F, slot, col)

    def path(self, pts, ws, slot, sides=4, col=0.92, flat=1.0):
        """Kırık çizgi boyunca katlanmış boru (dal, boyun). Son genişlik 0 ise sivri biter."""
        pts = [Vector(p) for p in pts]
        V, rings = [], []
        prev = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if prev is None:
                ref = UP if abs(t.z) < 0.9 else Vector((0, 1, 0))
                n1 = t.cross(ref).normalized()
            else:
                n1 = (prev - t * prev.dot(t)).normalized()
            prev = n1
            n2 = n1.cross(t)
            if ws[i] < 1e-4:
                rings.append([len(V)])
                V.append(p)
            else:
                rings.append(list(range(len(V), len(V) + sides)))
                V += [p + (n1 * math.cos(TAU * (k + 0.5) / sides) + n2 * math.sin(TAU * (k + 0.5) / sides) * flat) * ws[i] / 2 for k in range(sides)]
        F = [tuple(rings[0])]
        for A, B in zip(rings, rings[1:]):
            for k in range(sides):
                j = (k + 1) % sides
                F.append((A[k], A[j], B[0]) if len(B) == 1 else (A[k], A[j], B[j], B[k]))
        if len(rings[-1]) > 1:
            F.append(tuple(rings[-1]))
        self.solid(V, F, slot, col)

    def pleats(self, rows, n, on, arka='washi', t=0.04, out=UP, arc=None, col=0.92, col2=None, alt=None, kenar='kenar'):
        """Akordeon pli. rows: [(r_sırt, r_çukur, z_sırt, z_çukur), ...]; n sırt sayısı.
        arc: (a0, a1) derece → açık yelpaze. alt: çukurdan sonraki yarım plinin yuvası (iki renkli pli)."""
        m = 2 * n if arc is None else 2 * n + 1
        V = []
        for (r1, r2, z1, z2) in rows:
            for k in range(m):
                a = TAU * k / m if arc is None else math.radians(lerp(arc[0], arc[1], k / (m - 1)))
                r, z = (r1, z1) if k % 2 == 0 else (r2, z2)
                V.append((math.cos(a) * r, math.sin(a) * r, z))
        F, S = [], []
        for i in range(len(rows) - 1):
            for k in range(m if arc is None else m - 1):
                j = (k + 1) % m
                A, B, C, D = i * m + k, i * m + j, (i + 1) * m + j, (i + 1) * m + k
                F += [(A, B, C), (A, C, D)] if k % 2 == 0 else [(A, B, D), (B, C, D)]
                S += [(alt if alt and k % 2 else on)] * 2
        # sıfır yarıçaplı satırlar tek noktaya iner
        used, V2, mp = {}, [], []
        for v in V:
            key = tuple(round(c, 5) for c in v)
            if key not in used:
                used[key] = len(V2)
                V2.append(v)
            mp.append(used[key])
        F2, S2 = [], []
        for f, s in zip(F, S):
            g = tuple(mp[i] for i in f)
            if len(set(g)) == 3:
                F2.append(g)
                S2.append(s)
        self.sheet(V2, F2, S2, arka, t, out, kenar, col, col2)

    def rosette(self, r, n, on, alt=None, depth=0.12, r0=0.0, t=0.03, arka='washi', arc=None, kenar='kenar'):
        """Düz pli rozet / yelpaze; XY düzleminde, +Z'ye bakar."""
        d = depth * r
        self.pleats([(r, r * 0.985, d, -d), (max(r0, 1e-6), max(r0, 1e-6), d * 0.3, d * 0.3 if r0 < 1e-3 else -d * 0.3)], n, on, arka, t, arc=arc, alt=alt, kenar=kenar)

    def roof(self, wx, wy, tx, ty, z0, h, on, arka='washi', step=0.9, amp=0.12, lift=0.5, flare=0.35, t=0.07, rows=3, hip='altin'):
        """Köşeleri kıvrık, pli kırma çatı. wx/wy saçak yarı genişliği, tx/ty üst yarı genişlik."""
        for side in range(4):
            A, B = (wx, wy) if side % 2 == 0 else (wy, wx)       # A: saçak boyunca, B: dışa
            Ta, Tb = (tx, ty) if side % 2 == 0 else (ty, tx)
            m = max(4, 2 * round(A / step))
            V, F = [], []
            for i in range(rows + 1):
                v = i / rows
                hh = v ** 1.45
                for j in range(m + 1):
                    u = 2 * j / m - 1
                    c = abs(u) ** 5 * (1 - v) ** 2
                    p = 0.0 if j in (0, m) else (amp if j % 2 else -amp) * (1 - 0.5 * v)
                    V.append((u * (lerp(A, Ta, v) + flare * c), -(lerp(B, Tb, v) + flare * c), z0 + h * hh + lift * c + p))
            for i in range(rows):
                for j in range(m):
                    a, b, c_, d = i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j
                    F += [(a, b, c_), (a, c_, d)] if j % 2 else [(a, b, d), (b, c_, d)]
            with self.at(rot('Z', 90 * side)):
                self.sheet(V, F, on, arka, t, Vector((0, -0.4, 1)))
            # köşe sırtı: iki yaprağın birleştiği yerde katlanmış şerit
            if hip:
                pts = []
                for i in range(rows + 1):
                    v = i / rows
                    c = (1 - v) ** 2
                    pts.append(Vector((lerp(wx, tx, v) + flare * c, -(lerp(wy, ty, v) + flare * c), z0 + h * v ** 1.45 + lift * c + 0.03)))
                sx, sy = [(1, 1), (1, -1), (-1, -1), (-1, 1)][side]
                pts = [Vector((p.x * sx, p.y * sy, p.z)) for p in pts]
                tip = pts[0] + (pts[0] - pts[1]).normalized() * 0.35 + UP * 0.22
                pts = [tip] + pts
                self.path(pts, [0.05] + [0.2] * (rows + 1), hip)

    def lantern(self, c, r=0.35, h=0.9, n=8, cord=0.0, cap='murekkep'):
        """Körüklü kâğıt fener; c üst kapağın üstü."""
        x, y, z = c
        with self.at(move(x, y, z - h)):
            rows = []
            seg = 6 if r > 0.3 else 4
            for i in range(seg * 2 + 1):
                u = i / (seg * 2)
                bell = 0.55 + 0.45 * math.sin(math.pi * (0.12 + 0.76 * u))
                k = r * bell * (1.0 if i % 2 else 0.86)
                rows.append((k, k, h * (0.08 + 0.84 * u), h * (0.08 + 0.84 * u)))
            V, F = [], []
            for (k, _, zz, _) in rows:
                V += [(math.cos(TAU * j / n) * k, math.sin(TAU * j / n) * k, zz) for j in range(n)]
            for i in range(len(rows) - 1):
                F += [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for j in range(n)]
            for f in F:
                pts = [Vector(V[q]) for q in f]
                self.face(pts, 'isik', lambda p, s=self.m.inverted(): 0.72 + 0.28 * math.sin(math.pi * max(0, min(1, (s @ p).z / h))))
            for zz in (0.0, h * 0.9):
                self.solid([(math.cos(TAU * j / n) * r * 0.52, math.sin(TAU * j / n) * r * 0.52, zz + e) for e in (0, h * 0.1) for j in range(n)],
                           [tuple(range(n)), tuple(range(n, 2 * n))] + [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)], cap)
            self.beam((0, 0, 0), (0, 0, -h * 0.35), r * 0.12, 'kirmizi', r * 0.3)
            if cord:
                self.beam((0, 0, h), (0, 0, h + cord), 0.04, 'murekkep')

    def crane(self, s=1.0, on='kar', arka='washi', wing=18.0, neck=None, t=0.02, wings=True, only_wings=False, curl=0.0):
        """Geleneksel katlanmış turna; -Y'ye bakar. Gövde ortası orijinde. Kanat açıklığı ≈5 s, boy ≈4 s."""
        neck = neck or on
        with self.at(Matrix.Scale(s, 4)):
            if not only_wings:
                V = [(0, 0, -0.5), (0, -0.78, 0.05), (0, 0.78, 0.05), (0, 0, 0.42), (0.27, -0.4, 0.06), (0.27, 0.4, 0.06), (-0.27, -0.4, 0.06), (-0.27, 0.4, 0.06)]
                self.solid(V, [(1, 0, 4), (0, 5, 4), (0, 2, 5), (1, 4, 3), (4, 5, 3), (5, 2, 3), (0, 1, 6), (7, 0, 6), (2, 0, 7), (6, 1, 3), (7, 6, 3), (2, 7, 3)], on)
                # boyun, gaga (içe ters kat) ve kuyruk: ince uzun üçgen katlar
                self.path([(0, -0.55, 0.0), (0, -1.2, 0.78), (0, -1.68, 1.42)], [0.34, 0.2, 0.11], neck, col=0.95, flat=1.5)
                self.path([(0, -1.62, 1.44), (0, -1.86, 1.36), (0, -2.3, 1.02)], [0.15, 0.13, 0.0], neck, flat=1.3)
                self.path([(0, 0.55, 0.0), (0, 1.25, 0.72), (0, 1.95, 1.4)], [0.34, 0.2, 0.0], on, flat=1.6)
            if wings:
                for sx in (1, -1):
                    a1, a2 = math.radians(wing), math.radians(wing + curl - 12)
                    r1, r2 = 1.15, 1.45
                    q = Vector((0.2, 0, 0.1))
                    e = Vector((math.cos(a1), 0, math.sin(a1)))
                    f = Vector((math.cos(a2), 0, math.sin(a2)))
                    P = [q + Vector((0, -0.42, 0)), q + Vector((0, 0.42, 0)), q + e * r1 + Vector((0, 0.6, -0.04)), q + e * r1 + Vector((0, -0.42, 0)),
                         q + e * r1 + f * r2 + Vector((0, 0.42, 0)), q + e * r1 * 0.5 + Vector((0, 0.0, 0.05))]
                    P = [Vector((p.x * sx, p.y, p.z)) for p in P]
                    self.sheet(P, [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 0, 5), (3, 2, 4)], on, arka, t)

    def flower(self, r, on, arka=None, cup=0.35, n=5, heart='altin', t=0.012, single=False):
        """Beş yapraklı katlanmış çiçek; +Z'ye bakar. Her yaprak ortasından katlı uçurtma biçimi."""
        arka = arka or on
        for i in range(n):
            a = TAU * i / n
            w = math.pi / n * 0.96
            P = lambda rr, aa, z: (math.cos(a + aa) * rr * r, math.sin(a + aa) * rr * r, z * r)
            V = [(0, 0, 0), P(0.62, -w, cup * 0.75), P(1.0, 0, cup), P(0.62, w, cup * 0.75), P(0.55, 0, cup * 0.35)]
            F = [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]
            if single:
                for f in ([(0, 1, 2), (0, 2, 3)] if single == 2 else F):
                    self.face([V[j] for j in f], on, lambda p: 0.95)
            else:
                self.sheet(V, F, on, arka, t * r / 0.3 if r < 0.3 else t)
        if heart:
            self.solid([(math.cos(TAU * k / 5) * r * 0.16, math.sin(TAU * k / 5) * r * 0.16, r * 0.1) for k in range(5)] + [(0, 0, r * 0.3)],
                       [(k, (k + 1) % 5, 5) for k in range(5)] + [(4, 3, 2, 1, 0)], heart)

    # ------------------------------------------------------------------ çıktı
    def obj(self, name):
        me = bpy.data.meshes.new(name)
        vs, fs = [], []
        for pts, _, _ in self.faces:
            fs.append(tuple(range(len(vs), len(vs) + len(pts))))
            vs += [tuple(p) for p in pts]
        me.from_pydata(vs, [], fs)
        slots = []
        for _, s, _ in self.faces:
            if s not in slots:
                slots.append(s)
        for s in slots:
            me.materials.append(M(s))
        a = me.color_attributes.new(dtmodel.SHADE, 'FLOAT_COLOR', 'CORNER')
        col = []
        for p, (_, s, cs) in zip(me.polygons, self.faces):
            p.material_index = slots.index(s)
            p.use_smooth = False
            for c in cs:                     # köşe sırası yüz sırasıyla aynı
                col += [*c, 1.0]
        dtmodel._write_colors(me, a, col)
        me.color_attributes.active_color = a
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        bpy.context.view_layer.update()
        return o


def begin(view=(0.55, -1.0, 0.35), dist=2.4, seed=1):
    reset()
    dtmodel.PREVIEW_DIR_VEC = view
    dtmodel.PREVIEW_DIST = dist
    random.seed(seed)
    return K()


def done(k, budget, ao=1.0, strength=0.7, ground=0.0, fade=None):
    """Nesneyi kurar, dipten hafif koyulaştırır, gölgeyi pişirir ve dışa aktarır. fade: (z, koyuluk) dip geçişi."""
    o = k.obj(dtmodel.model_name())
    if fade:
        z1, d = fade
        tint(o, lambda p, n, s: 1.0 if s in EMISSIVE else 1 - d * (1 - smooth(-0.1, z1, p.z)))
    # Yüzler büyük, köşeler seyrek: komşu parçanın içine gömülü bir köşe bütün yüzü karartmasın diye gölge alttan sınırlıdır
    layer = o.data.color_attributes[dtmodel.SHADE]
    before = dtmodel._corner_data(o.data, layer)[1]
    dtmodel.bake_ao(dist=ao, strength=strength, ground=ground, skip=EMISSIVE, tone=(0.92, 0.82, 0.84))
    layer = o.data.color_attributes[dtmodel.SHADE]
    after = dtmodel._corner_data(o.data, layer)[1]
    dtmodel._write_colors(o.data, layer, [1.0 if i % 4 == 3 else 0.45 * b + 0.55 * c for i, (b, c) in enumerate(zip(before, after))])
    finish(budget=budget, lods=False)

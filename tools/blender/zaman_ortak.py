"""Zaman Vadisi biyomu ortak paleti ve yardımcıları (zaman_agac.py, zaman_yapi.py, zaman_doga.py bunu kullanır).

Sanat yönü: altın saatinde bir sonbahar vadisi. Yosunlu bal rengi taş ve eskimiş pirinç; kızıl, turuncu ve altın yaprak
örtüsü serin zeytin yeşili çayıra karşı parlar. İmza görüntüler: rayın üstünde dişli çarklı taş kemer köprü ve
ufukta sisin içinden yükselen dev saat kadranı.

Birim metre, Blender Z yukarı, zemin z = 0 (temeller -1 … -2'ye iner). Ön yüz Blender -Y (oyunda +Z). Ray Blender Y boyunca.
Dönen parçalar (çark, ibre, su değirmeni çarkı) kendi modelidir: merkez orijinde, ekseni Y; oyunda yerine takılır.
Renk zenginliği dokuyla değil: palet yuvası × yüz tonu (Mesh.tone) × tint() × bake_ao().
Önizleme: ZM_VIEW="x,y,z" yön, ZM_DIST=1.8 uzaklık, ZM_SCALE=0.05 küçültme (uzak modeller; sonra değişkensiz üretin).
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
from dtmodel import finish, mat, reset  # noqa: E402,F401
from orman_parcalar import _frames, curve_pts, fbm  # noqa: E402,F401

V = Vector
TAU = 2 * math.pi

PAL = {
    # yapılar
    'tas': '#a89a82',          # bal rengi kesme taş
    'tas_koyu': '#786c5c',     # temel, derz arkası, gölgeli taş
    'tas_acik': '#c9bba0',     # köşe taşı, silme, kemer taşı
    'arduvaz': '#56606e',      # çatı
    'kiremit': '#8d4a35',      # değirmen çatısı
    'siva': '#dccba8',
    'ahsap': '#7b5638',
    'ahsap_koyu': '#4b3424',
    'pirinc': '#c3913f',
    'pirinc_koyu': '#7d5a2c',
    'bakir': '#5f9482',        # yeşillenmiş bakır
    'kadran': '#f1e6cb',
    'murekkep': '#2c2420',     # rakam, ibre
    'demir': '#3d3d42',
    # doğa
    'kabuk': '#5c4636',
    'hus_kabuk': '#e6dfd0',
    'yaprak_kizil': '#b5301c',
    'yaprak_turuncu': '#df6a1e',
    'yaprak_altin': '#f2a324',
    'yaprak_koyu': '#6e2114',  # taç içi
    'yosun': '#6d7738',
    'ot': '#a08c46',
    'ot_koyu': '#6b6a35',
    'kaya': '#857d70',
    'toprak': '#6a4d35',
    'balkabagi': '#dd7a22',
    # ışıyan
    'isik': '#ffc46b',
}
SLOTS = list(PAL)
EMISSIVE = ('isik',)
METALS = {'pirinc': 0.38, 'pirinc_koyu': 0.5, 'demir': 0.5, 'bakir': 0.6}


def M(name):
    return mat(name, PAL[name], rough=METALS.get(name, 0.85), metal=0.6 if name in ('pirinc', 'pirinc_koyu') else 0.0,
               emit=PAL[name] if name in EMISSIVE else None)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mixc(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


# ---- dtmodel.tint / bake_ao'nun toplu okuyup yazan eşi: özel normalli ağda köşe başına erişim karesel yavaşlıyor
def _loops(me):
    n = len(me.loops)
    co, nr, vi, col = [0.0] * (3 * len(me.vertices)), [0.0] * (3 * n), [0] * n, [0.0] * (4 * n)
    me.vertices.foreach_get('co', co)
    me.corner_normals.foreach_get('vector', nr)
    me.loops.foreach_get('vertex_index', vi)
    a = dtmodel._shade_layer(me)
    a.data.foreach_get('color', col)
    P = [V(co[3 * i:3 * i + 3]) for i in vi]
    N = [V(nr[3 * i:3 * i + 3]) for i in range(n)]
    slots = [me.materials[p.material_index].name for p in me.polygons for _ in p.loop_indices]
    return a, P, N, vi, slots, col


def tint(o, fn):
    a, P, N, _, slots, col = _loops(o.data)
    for i, (p, n, s) in enumerate(zip(P, N, slots)):
        r = fn(p, n, s)
        r = (r, r, r) if isinstance(r, (int, float)) else r
        for k in range(3):
            col[4 * i + k] = max(0.0, min(1.0, col[4 * i + k] * r[k]))
    a.data.foreach_set('color', col)


def bake(o, dist, strength, ground, skip, tone, rays=24):
    from mathutils.bvhtree import BVHTree
    me = o.data
    a, P, N, vi, slots, col = _loops(me)
    tree = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    mid = [V(p.center) for p in me.polygons for _ in p.loop_indices]
    eps = dist * 0.006
    dirs = []
    for i in range(rays):
        u, ph = (i + 0.5) / rays, i * 2.399963
        dirs.append((math.sqrt(u) * math.cos(ph), math.sqrt(u) * math.sin(ph), math.sqrt(1 - u)))
    cache = {}
    for i, (p, n, s) in enumerate(zip(P, N, slots)):
        if s in skip:
            continue
        key = (vi[i], round(n.x, 2), round(n.y, 2), round(n.z, 2))
        k = cache.get(key)
        if k is None:
            q = p.lerp(mid[i], 0.04) + n * eps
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
            col[4 * i + j] *= (1 - k) * (1 - k * (1 - tone[j]))
    a.data.foreach_set('color', col)


def start(view=(0.6, -1.0, 0.25), dist=2.2):
    reset()
    ev = os.environ.get('ZM_VIEW')
    dtmodel.PREVIEW_DIR_VEC = tuple(float(x) for x in ev.split(',')) if ev else view
    dtmodel.PREVIEW_DIST = float(os.environ.get('ZM_DIST') or dist)


class Mesh:
    """Yuva adıyla çalışan bmesh sarmalayıcısı. tone: sonraki yüzlerin renk çarpanı; T: sonraki köşelere uygulanan dönüşüm."""

    def __init__(self):
        self.bm = bmesh.new()
        self.sm, self.tones, self.nrm = [], [], []
        self.tone = 1.0
        self.T = Matrix.Identity(4)
        self._stack = []

    def push(self, mtx):
        self._stack.append(self.T)
        self.T = self.T @ mtx

    def pop(self):
        self.T = self._stack.pop()

    def v(self, p):
        return self.bm.verts.new(self.T @ V(p))

    def f(self, verts, slot, sm=False, n=None, tone=None):
        """n: yüzün tüm köşelerine verilen özel normal (yaprak örtüsü için)."""
        try:
            face = self.bm.faces.new(verts)
        except ValueError:
            return None
        face.material_index = SLOTS.index(slot)
        self.sm.append(sm)
        t = self.tone if tone is None else tone
        self.tones.append((t, t, t) if isinstance(t, (int, float)) else t)
        self.nrm.append(n)
        return face

    def poly(self, pts, slot, **k):
        return self.f([self.v(p) for p in pts], slot, **k)

    def bridge(self, A, B, slot, sm=False, closed=True):
        n = len(A)
        for k in range(n if closed else n - 1):
            j = (k + 1) % n
            self.f((A[k], A[j], B[j], B[k]), slot, sm)

    def fan(self, ring, apex, slot, sm=False):
        a = self.v(apex)
        for k in range(len(ring)):
            self.f((ring[k], ring[(k + 1) % len(ring)], a), slot, sm)

    # ---- katılar
    def hexa(self, p, slot, skip=()):
        """p: alt dörtgen (yukarıdan CCW) + üst dörtgen."""
        v = [self.v(x) for x in p]
        if 'bot' not in skip:
            self.f((v[3], v[2], v[1], v[0]), slot)
        if 'top' not in skip:
            self.f((v[4], v[5], v[6], v[7]), slot)
        for k in range(4):
            j = (k + 1) % 4
            self.f((v[k], v[j], v[4 + j], v[4 + k]), slot)

    def box(self, c, s, slot, rot=None, b=0.0, skip=(), taper=1.0):
        """Kutu; b > 0: üst ve dikey kenarları pahlı. rot: Euler radyan üçlüsü ya da Z açısı. taper: üst yüz oranı."""
        R = Matrix.Identity(4)
        if rot is not None:
            e = (0, 0, rot) if isinstance(rot, (int, float)) else rot
            R = Matrix.Rotation(e[2], 4, 'Z') @ Matrix.Rotation(e[1], 4, 'Y') @ Matrix.Rotation(e[0], 4, 'X')
        self.push(Matrix.Translation(V(c)) @ R)
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        if b <= 0:
            q = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
            self.hexa([(x, y, -hz) for x, y in q] + [(x * taper, y * taper, hz) for x, y in q], slot, skip)
        else:
            def ring(ix, z, k=1.0):
                ax, ay = hx * k - ix, hy * k - ix
                cc = b
                return [self.v(p) for p in ((-ax + cc, -ay, z), (ax - cc, -ay, z), (ax, -ay + cc, z), (ax, ay - cc, z),
                                            (ax - cc, ay, z), (-ax + cc, ay, z), (-ax, ay - cc, z), (-ax, -ay + cc, z))]
            lo, up, tp = ring(0, -hz), ring(0, hz - b, taper), ring(b * 0.8, hz, taper)
            self.bridge(lo, up, slot)
            self.bridge(up, tp, slot)
            if 'top' not in skip:
                self.f(tp, slot)
            if 'bot' not in skip:
                self.f(list(reversed(lo)), slot)
        self.pop()

    def lathe(self, c, prof, sides, slot=None, sm=True, a0=0.0, cap_top=True, cap_bot=False, fn=None):
        """prof: [(r, z) ya da (r, z, slot)] alttan üste. fn(a, i) → yarıçap çarpanı."""
        c = V(c)
        prof = [(p[0], p[1], p[2] if len(p) > 2 else slot) for p in prof]
        rings = []
        for i, (r, z, _) in enumerate(prof):
            ring = []
            for k in range(sides):
                a = a0 + TAU * k / sides
                q = r * (fn(a, i) if fn else 1.0)
                ring.append(self.v(c + V((q * math.cos(a), q * math.sin(a), z))))
            rings.append(ring)
        for i in range(len(prof) - 1):
            self.bridge(rings[i], rings[i + 1], prof[i][2], sm)
        if cap_top:
            self.f(rings[-1], prof[-1][2])
        if cap_bot:
            self.f(list(reversed(rings[0])), prof[0][2])
        return rings

    def tube(self, pts, radii, slot, sides=6, sm=True, caps=True, fn=None):
        if not isinstance(radii, (list, tuple)):
            radii = [radii] * len(pts)
        pts, fr = _frames(pts)
        rings = []
        for i, (p, r, (t, n1, n2)) in enumerate(zip(pts, radii, fr)):
            ring = []
            for k in range(sides):
                a = TAU * k / sides
                q = r * (fn(i, a, p) if fn else 1.0)
                ring.append(self.v(p + (n1 * math.cos(a) + n2 * math.sin(a)) * q))
            rings.append(ring)
        for i in range(len(rings) - 1):
            self.bridge(rings[i], rings[i + 1], slot, sm)
        if caps:
            self.f(list(reversed(rings[0])), slot)
            self.f(rings[-1], slot)
        return rings

    def ball(self, c, r, slot, sub=1, sc=(1, 1, 1), amp=0.0, freq=1.7, seed=0, sm=True, zmin=None, slot_fn=None):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
        off = V((seed * 7.31, seed * 3.17, seed * 5.93))
        vm = {}
        for v in tmp.verts:
            d = v.co.normalized()
            rr = r * (1 + amp * 1.6 * noise.noise(d * freq + off))
            p = V((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * rr + V(c)
            if zmin is not None and p.z < zmin:
                p.z = zmin
            vm[v] = self.v(p)
        for f in tmp.faces:
            nn = f.normal
            self.f([vm[v] for v in f.verts], slot_fn(nn, f.calc_center_median()) if slot_fn else slot, sm)
        tmp.free()

    # ---- taş örgü: düzgün derz arkası + tek tek kabartma taşlar
    def masonry(self, fn, W, H, rnd, course=0.6, stone=1.1, gap=0.05, depth=0.12, slot='tas', back='tas_koyu',
                skip=None, closed=False, tones=(0.78, 1.0), bev=0.07, backing=True, nu=8, accent=None):
        """fn(u, v, d) → nokta: u ∈ [0, W], v ∈ [0, H], d: yüzeyden dışarı. skip(u0, u1, v0, v1) → o taşı atla
        (True) ya da (u0, u1) ile kısalt. Dönen: yok. closed: u çevresel (dikişte taş bölünmez)."""
        if backing:
            nv = max(1, int(H / 1.6))
            g = [[self.v(fn(W * i / nu, H * j / nv, 0.0)) for i in range(nu + 1)] for j in range(nv + 1)]
            for j in range(nv):
                for i in range(nu):
                    um, vm = W * (i + 0.5) / nu, H * (j + 0.5) / nv
                    if skip and skip(um - 0.01, um + 0.01, vm - 0.01, vm + 0.01) is True:
                        continue
                    self.f((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]), back, tone=0.75)
        nc = max(1, round(H / course))
        zs = [0.0]
        for j in range(nc):
            zs.append(zs[-1] + rnd.uniform(0.82, 1.18))
        zs = [z * H / zs[-1] for z in zs]
        for j in range(nc):
            v0, v1 = zs[j] + gap / 2, zs[j + 1] - gap / 2
            us = [0.0]
            if j % 2:
                us.append(stone * rnd.uniform(0.4, 0.6))
            while us[-1] < W - stone * 0.45:
                us.append(us[-1] + stone * rnd.uniform(0.7, 1.35))
            us[-1] = W
            if len(us) > 2 and us[-1] - us[-2] < stone * 0.35:
                us.pop(-2)
            for i in range(len(us) - 1):
                u0, u1 = us[i] + gap / 2, us[i + 1] - gap / 2
                if skip:
                    s = skip(u0, u1, v0, v1)
                    if s is True:
                        continue
                    if s:
                        u0, u1 = s
                        if u1 - u0 < 0.15:
                            continue
                d = depth * rnd.uniform(0.55, 1.25)
                b = min(bev, (u1 - u0) * 0.3, (v1 - v0) * 0.3)
                lo = [self.v(fn(u, v, -0.02)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
                hi = [self.v(fn(u, v, d * rnd.uniform(0.85, 1.1))) for u, v in
                      ((u0 + b, v0 + b), (u1 - b, v0 + b), (u1 - b, v1 - b), (u0 + b, v1 - b))]
                k = rnd.uniform(*tones)
                w = rnd.uniform(-0.05, 0.05)
                self.tone = (min(1, k * (1 + w)), k, max(0, k * (1 - w)))
                sl = accent if accent and rnd.random() < 0.12 else slot
                self.f(hi, sl)
                self.bridge(lo, hi, sl)
        self.tone = 1.0

    # ---- dişli: ekseni Y, ön yüz -Y, merkez orijin (T ile taşınır)
    def gear(self, R, teeth, th=0.4, spokes=6, slot='pirinc', dark='pirinc_koyu', rim=0.2, hub=0.2, back=True, lite=False):
        """R: bölüm dairesi yarıçapı. Modül = 2R/diş; aynı modüllü iki dişli merkez uzaklığı R1+R2 ile kavuşur."""
        mod = 2 * R / teeth
        ro, rr, ri = R + 0.85 * mod, R - 1.05 * mod, R * (1 - rim) - mod
        h = th / 2
        c = min(0.12 * mod, th * 0.2)
        out, base = [], []
        for t in range(teeth):
            a = TAU * t / teeth
            s = TAU / teeth
            for da, r in ((-0.25, rr), (-0.13, ro), (0.13, ro), (0.25, rr)):
                out.append((a + da * s, r))
        n = len(out)

        def P(a, r, y):
            return self.v((r * math.cos(a), y, r * math.sin(a)))
        F0 = [P(a, r - c, -h) for a, r in out]
        F1 = [P(a, r, -h + c) for a, r in out]
        B1 = [P(a, r, h - c) for a, r in out]
        I0 = [P(a, ri, -h) for a, r in out]
        I1 = [P(a, ri, h) for a, r in out]
        # ön yüzde kabartma bilezik
        rm = (ri + rr) / 2
        J0 = [P(a, ri + (rm - ri) * 0.55, -h) for a, r in out]
        J1 = [P(a, ri + (rm - ri) * 0.75, -h - th * 0.14) for a, r in out]
        J2 = [P(a, rm + (rm - ri) * 0.15, -h - th * 0.14) for a, r in out]
        J3 = [P(a, rm + (rm - ri) * 0.35, -h) for a, r in out]
        # yüz yönü: -Y'den bakınca açı artışı saat yönünün tersi (x sağ, z yukarı) → normal -Y
        def ring(A, B, sl, sm=False):
            for k in range(n):
                j = (k + 1) % n
                self.f((A[k], B[k], B[j], A[j]), sl, sm)
        if lite:
            ring(I0, F0, slot)
        else:
            ring(I0, J0, slot)
            ring(J0, J1, slot, True)
            ring(J1, J2, slot, True)
            ring(J2, J3, slot, True)
            ring(J3, F0, slot)
        ring(F0, F1, slot)
        ring(F1, B1, slot)
        if back:
            B0 = [P(a, r - c, h) for a, r in out]
            ring(B1, B0, slot)
            ring(B0, I1, slot)
        ring(I1, I0, dark, True)
        # kollar: göbeğe doğru genişleyen, sırtlı
        rh = R * hub
        for s in range(spokes):
            a = TAU * (s + 0.5) / spokes
            d, e = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a)))
            w0, w1 = R * 0.115, R * 0.075
            r0, r1 = rh * 0.7, ri * 1.02
            y = h * 0.62
            q = []
            for r, w in ((r0, w0), (r1, w1)):
                q.append([self.v(d * r + e * (sx * w) + V((0, yy, 0))) for sx, yy in ((-1, y), (-1, -y * 0.55), (0, -y * 1.15), (1, -y * 0.55), (1, y))])
            for k in range(4):
                self.f((q[0][k], q[1][k], q[1][k + 1], q[0][k + 1]), slot)
            if back:
                self.f((q[0][4], q[1][4], q[1][0], q[0][0]), dark)
        # göbek
        hs = 14 if not lite else 8
        prof = [(rh * 1.25, -h * 0.7), (rh * 1.25, -h * 1.15), (rh * 1.1, -h * 1.35), (rh * 0.75, -h * 1.35),
                (rh * 0.68, -h * 1.9), (rh * 0.3, -h * 2.05)]
        rs = [[self.v((r * math.cos(TAU * k / hs), y, r * math.sin(TAU * k / hs))) for k in range(hs)] for r, y in prof]
        for A, B in zip(rs, rs[1:]):
            for k in range(hs):
                j = (k + 1) % hs
                self.f((A[k], A[j], B[j], B[k]), slot if A is not rs[3] else dark)
        self.f(rs[-1], dark)
        if back:
            A = [self.v((rh * 1.25 * math.cos(TAU * k / hs), h * 0.9, rh * 1.25 * math.sin(TAU * k / hs))) for k in range(hs)]
            for k in range(hs):
                j = (k + 1) % hs
                self.f((A[k], A[j], rs[0][j], rs[0][k]), slot)
            self.f(list(reversed(A)), slot)

    # ---- yaprak: katlanmış uçurtma, özel normalli
    def leaf(self, p, n, up, size, slot, tone, fold=0.25, shade_n=None):
        """p: sap ucu, n: yüzey yönü, up: yaprağın uzandığı yön."""
        p, n = V(p), V(n).normalized()
        u = (V(up) - n * V(up).dot(n))
        u = u.normalized() if u.length > 1e-4 else n.orthogonal().normalized()
        s = n.cross(u)
        a = self.v(p)
        b = self.v(p + u * size * 0.45 + s * size * 0.36 - n * size * fold)
        c = self.v(p + u * size + n * size * 0.04)
        d = self.v(p + u * size * 0.45 - s * size * 0.36 - n * size * fold)
        q = shade_n if shade_n is not None else n
        self.f((a, d, c), slot, True, n=q, tone=tone)
        self.f((a, c, b), slot, True, n=q, tone=tone)

    def tris(self):
        return sum(len(f.verts) - 2 for f in self.bm.faces)

    def mark(self, label):
        n = self.tris()
        print('[model] üçgen %s %d' % (label, n - getattr(self, '_n', 0)))
        self._n = n

    def obj(self, name):
        used = sorted({f.material_index for f in self.bm.faces})
        remap = {o: i for i, o in enumerate(used)}
        for f in self.bm.faces:
            f.material_index = remap[f.material_index]
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        for i in used:
            me.materials.append(M(SLOTS[i]))
        me.polygons.foreach_set('use_smooth', self.sm)
        if any(n is not None for n in self.nrm):
            nn = [V(c.vector) for c in me.corner_normals]
            for p, n in zip(me.polygons, self.nrm):
                if n is not None:
                    for li in p.loop_indices:
                        nn[li] = n
            me.normals_split_custom_set(nn)
        dtmodel._shade_layer(me).data.foreach_set('color', [c for p, t in zip(me.polygons, self.tones) for _ in p.loop_indices for c in (*t, 1.0)])
        return o


def weather(o, moss=0.6, moss_h=2.5, grime=0.25, warm=0.12, slots=('tas', 'tas_koyu', 'tas_acik', 'kaya', 'siva'), ms=0.55):
    """Taş yıpranması: dipte ve yukarı bakan yüzlerde yosun, dikey akıntı lekeleri, geniş sıcak/soğuk renk oynaması;
    pirinçte oyuklara çöken yeşil pas."""
    green = (0.50, 0.62, 0.26)

    def fn(p, n, slot):
        if slot in ('pirinc', 'pirinc_koyu'):
            k = smooth(0.0, 0.55, fbm(p, 0.55) + 0.15)
            return mixc((1.0, 1.0, 1.0), (0.46, 0.74, 0.68), 0.45 * k)
        if slot not in slots:
            return 1.0
        s = noise.noise(V((p.x * 1.3, p.y * 1.3, p.z * 0.22)))
        g = 1 - grime * max(0.0, s + 0.2)
        w = warm * noise.noise(V(p) * 0.21)
        c = (min(1, g * (1 + w)), g, g * (1 - w))
        q = fbm(p, ms)
        m = smooth(-0.1, 0.5, q + 0.9 * (1 - smooth(0.0, moss_h, p.z)) - 0.45) + smooth(0.55, 0.9, n.z + 0.45 * q) * 0.9
        return tuple(a * b for a, b in zip(c, mixc((1, 1, 1), green, min(1.0, m) * moss)))
    tint(o, fn)


def done(o, budget, ao_dist, strength=0.75, ground=0.0, check=None):
    """Sınırları ve kullanılan yuvaları yazar; gölge pişirip dışa aktarır (gölge tonu sıcak)."""
    co = [v.co for v in o.data.vertices]
    print('[model] bounds %s ' % dtmodel.model_name() + ' '.join(
        '%s %.2f..%.2f' % ('xyz'[i], min(c[i] for c in co), max(c[i] for c in co)) for i in range(3)))
    if check:
        check(co)
    k = float(os.environ.get('ZM_SCALE') or 1)
    if k != 1:
        o.data.transform(Matrix.Scale(k, 4))
    bake(o, ao_dist * k, strength, ground, EMISSIVE, (0.86, 0.84, 1.0))
    finish(budget=budget, lods=False)

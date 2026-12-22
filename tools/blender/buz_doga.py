"""Kristal Buzul biyomu doğa modelleri ve donmuş kale (models/buz_{kristal,yigin,cam,zirve,kale}.py).

Birim metre, Z yukarı, ön yüz -Y. Oyunda FrontSide çizilebilsin diye yüz sarımı dışa bakacak şekilde kurulur.
Büyük modellerin (zirve, kale) yalnız önizlemesini yargılamak için: BUZ_SCALE=0.05 (GLB de küçülür; sonra
değişkensiz yeniden üretin).
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

import dtmodel
from buz_ortak import M, _obj
from dtmodel import finish, reset


# ----------------------------------------------------------------------------- ortak
def _start():
    reset()
    dtmodel.PREVIEW_DIR_VEC = (0.55, -1.0, 0.18)
    dtmodel.PREVIEW_DIST = 2.3


class Mesh:
    """Yuva adlarıyla çalışan bmesh sarmalayıcısı; her yüz kendi yumuşak/düz bayrağını taşır."""

    def __init__(self, slots):
        self.slots = list(slots)
        self.bm = bmesh.new()
        self.smooth = []

    def v(self, p):
        return self.bm.verts.new(p)

    def f(self, verts, slot, smooth=False):
        try:
            face = self.bm.faces.new(verts)
        except ValueError:
            return None
        face.material_index = self.slots.index(slot)
        face.smooth = smooth
        return face

    def bridge(self, A, B, slot, smooth=False, closed=True):
        """A alt halka, B üst halka (yukarıdan bakınca saat yönü tersi) → dışa bakan yüzler."""
        n = len(A)
        for k in range(n if closed else n - 1):
            j = (k + 1) % n
            self.f((A[k], A[j], B[j], B[k]), slot, smooth)

    def fan(self, ring, apex, slot, smooth=False):
        for k in range(len(ring)):
            j = (k + 1) % len(ring)
            self.f((ring[k], ring[j], apex), slot, smooth)

    def done(self, name, budget, angle=50, rough=None):
        mats = [M(s, (rough or {}).get(s, 0.6)) for s in self.slots]
        flags = [f.smooth for f in self.bm.faces]
        o = _obj(name, self.bm, mats, smooth=True, angle=angle)
        for p, s in zip(o.data.polygons, flags):
            p.use_smooth = s
        co = [v.co for v in o.data.vertices]
        mn = [min(c[i] for c in co) for i in range(3)]
        mx = [max(c[i] for c in co) for i in range(3)]
        used = sorted({self.slots[p.material_index] for p in o.data.polygons})
        print('[model] bounds %s x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f' % (name, mn[0], mx[0], mn[1], mx[1], mn[2], mx[2]))
        print('[model] slots %s %s' % (name, ', '.join(used)))
        if os.environ.get('BUZ_GROUND'):
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, 0, 0),
                                   plane_no=(0, 0, 1), clear_inner=True)
            bm.to_mesh(o.data)
            bm.free()
        k = float(os.environ.get('BUZ_SCALE', '1') or 1)
        if k != 1:
            o.data.transform(Matrix.Scale(k, 4))
        finish(budget=budget, lods=False)


def rock(m, c, r, sc, slot, sub=1, amp=0.3, seed=0, smooth=False, zmin=None):
    """Gürültülü ikosfer (kaya, buz kırığı, kar topağı)."""
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
    off = Vector((seed * 7.31, seed * 3.17, seed * 5.93))
    vm = {}
    for v in tmp.verts:
        d = v.co.normalized()
        rr = r * (1 + amp * noise.noise(d * 1.6 + off) * 1.6)
        p = Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * rr + Vector(c)
        if zmin is not None:
            p.z = max(p.z, zmin)
        vm[v] = m.v(p)
    faces = [m.f([vm[v] for v in f.verts], slot, smooth) for f in tmp.faces]
    tmp.free()
    return faces


def snow_cap(m, faces, up=0.45, th=0.07):
    """Yukarı bakan yüzleri izleyen kalın kar kabuğu (eteği kayaya değer)."""
    for f in faces:
        f.normal_update()
    top = [f for f in faces if f.normal.z > up]
    nrm = {}
    for f in top:
        for v in f.verts:
            nrm[v] = nrm.get(v, Vector()) + f.normal
    new = {v: m.v(v.co + n.normalized() * th * 0.6 + Vector((0, 0, th))) for v, n in nrm.items()}
    edges = []
    for f in top:
        vs = list(f.verts)
        edges += [(vs[i], vs[(i + 1) % len(vs)]) for i in range(len(vs))]
        m.f([new[v] for v in vs], 'kar', True)
    have = set(edges)
    for a, b in edges:
        if (b, a) not in have:
            m.f((a, b, new[b], new[a]), 'kar', True)


def mound(m, c, rx, ry, h, slot='kar', sides=14, rings=4, seed=0, irr=0.22):
    """Alçak, düzensiz kar tümseği; kenarı ince ve z<0."""
    cx, cy = c
    prev = None
    fr = [1.0 - i / rings for i in range(rings)]
    for i, t in enumerate(fr):
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            w = 1 + irr * noise.noise(Vector((math.cos(a) * 1.7 + seed, math.sin(a) * 1.7, 0.4))) * 2
            z = -0.06 if i == 0 else h * (1 - t ** 2) ** 1.2 * (1 + 0.25 * noise.noise(Vector((a * 1.3, t * 3, seed))))
            ring.append(m.v((cx + rx * t * w * math.cos(a), cy + ry * t * w * math.sin(a), z)))
        if prev:
            m.bridge(prev, ring, slot, True)
        prev = ring
    m.fan(prev, m.v((cx, cy, h * 1.02)), slot, True)


# ----------------------------------------------------------------------------- kristal
def kristal(seed=4):
    _start()
    rnd = random.Random(seed)
    m = Mesh(['kristal', 'kristal_uc', 'kar', 'buz'])

    def crystal(base, tilt, az, L, r, tipf):
        t, a = math.radians(tilt), math.radians(az)
        ax = Vector((math.sin(t) * math.cos(a), math.sin(t) * math.sin(a), math.cos(t)))
        n1 = ax.orthogonal().normalized()
        n2 = ax.cross(n1).normalized()
        b = Vector(base)
        rot = rnd.uniform(0, 1.0)
        ang = [rot + k * math.pi / 3 + rnd.uniform(-0.2, 0.2) for k in range(6)]
        rad = [r * rnd.uniform(0.86, 1.12) for _ in range(6)]
        off = [n1 * math.cos(g) * q + n2 * math.sin(g) * q for g, q in zip(ang, rad)]
        sh = L * (1 - tipf)
        lo = [m.v(b - ax * 0.25 + o * 0.92) for o in off]
        hi = [m.v(b + ax * (sh + rnd.uniform(-0.25, 0.25) * r) + o) for o in off]
        m.bridge(lo, hi, 'kristal')
        ga = rnd.uniform(0, 6.28)
        apex = m.v(b + ax * L + (n1 * math.cos(ga) + n2 * math.sin(ga)) * r * 0.55)
        m.fan(hi, apex, 'kristal_uc')

    # (taban, yatıklık°, yön°, boy, yarıçap, uç oranı)
    crystal((-0.05, 0.05, 0.12), 5, 200, 2.55, 0.34, 0.27)
    crystal((0.3, -0.04, 0.1), 12, 350, 1.85, 0.24, 0.30)   # ana kristalle iç içe
    crystal((-0.34, -0.06, 0.1), 30, 188, 1.65, 0.22, 0.30)
    crystal((0.34, 0.12, 0.08), 42, 18, 1.35, 0.19, 0.31)
    crystal((0.05, -0.32, 0.08), 33, 285, 1.15, 0.18, 0.33)
    crystal((0.02, 0.34, 0.08), 24, 95, 1.75, 0.21, 0.28)
    crystal((-0.26, -0.3, 0.06), 45, 232, 0.8, 0.12, 0.34)
    crystal((0.42, -0.24, 0.06), 45, 325, 0.72, 0.11, 0.34)
    crystal((-0.46, 0.22, 0.06), 40, 140, 0.95, 0.10, 0.34)

    mound(m, (0.0, 0.04), 0.8, 0.66, 0.4, sides=13, rings=3, seed=seed, irr=0.3)
    mound(m, (-0.58, -0.14), 0.42, 0.36, 0.25, sides=8, rings=2, seed=seed + 5, irr=0.3)
    mound(m, (0.55, 0.2), 0.48, 0.38, 0.29, sides=8, rings=2, seed=seed + 9, irr=0.3)
    mound(m, (0.22, -0.44), 0.36, 0.3, 0.2, sides=8, rings=2, seed=seed + 2, irr=0.3)
    rock(m, (0.72, -0.45, 0.12), 0.17, (1.2, 0.8, 0.9), 'buz', seed=1, amp=0.45)
    rock(m, (-0.7, -0.5, 0.1), 0.14, (1.0, 1.1, 1.0), 'buz', seed=2, amp=0.45)
    rock(m, (-0.2, -0.72, 0.08), 0.09, (1.3, 1.0, 0.9), 'buz', seed=3, amp=0.45)
    m.done('buz_kristal', 520, rough={'kristal': 0.25, 'kristal_uc': 0.2, 'buz': 0.3})


# ----------------------------------------------------------------------------- kar yığını
def yigin(seed=6):
    """Rüzgâr -X'ten: uzun tatlı kuyruk -X'te, kıvrık keskin kenar +X'te."""
    _start()
    m = Mesh(['kar', 'kaya'])
    # enine kesit (s: 0..1 kuyruktan burna, h: 0..1 yükseklik)
    curl = [(0.0, -0.05), (0.08, 0.05), (0.18, 0.13), (0.30, 0.24), (0.43, 0.40), (0.55, 0.58), (0.66, 0.76),
            (0.76, 0.91), (0.85, 1.0), (0.93, 0.98), (1.0, 0.87), (0.95, 0.79), (0.935, 0.62), (0.96, 0.38),
            (1.0, 0.14), (1.05, -0.07)]
    plain = [(0.0, -0.05), (0.08, 0.05), (0.18, 0.13), (0.30, 0.24), (0.43, 0.40), (0.54, 0.55), (0.63, 0.68),
             (0.71, 0.78), (0.78, 0.83), (0.83, 0.81), (0.87, 0.71), (0.90, 0.58), (0.93, 0.43), (0.96, 0.27),
             (0.99, 0.11), (1.05, -0.07)]
    H, NY = 0.82, 12
    rows = []
    for j in range(NY):
        v = -1 + 2 * j / (NY - 1)
        env = max(0.0, 1 - abs(v) ** 2.0) ** 0.8
        # yuvarlak dış hat; rüzgâr altı kenarı hilal gibi kıvrılır
        o = math.sqrt(max(0.0, 1 - abs(v) ** 2.2)) * 0.86 + 0.14
        mid = -0.15 + 0.75 * v * v
        x0 = mid - 2.3 * o + 0.14 * math.sin(v * 5.0)
        x1 = mid + 1.75 * o + 0.14 * math.sin(v * 3.6 + 1.0)
        k = max(0.0, min(1.0, (env - 0.3) / 0.5))
        row = []
        for i, ((sc, hc), (sp, hp)) in enumerate(zip(curl, plain)):
            s = sp + (sc - sp) * k
            h = hp + (hc - hp) * k
            x = x0 + (x1 - x0) * s
            y = 1.5 * v + 0.1 * math.sin(x * 1.9 + j) * (1 - abs(v))
            z = H * h * env * (1 + 0.1 * math.sin(v * 4.2 + 0.7))
            if 0 < i < 8:  # sastrugi: rüzgâr yönünde sığ oluk ve sırtlar
                z += 0.05 * env * math.sin(v * 13.0 + s * 3.0) * math.sin(math.pi * s)
            if i == 0 or i == len(curl) - 1 or j in (0, NY - 1):
                z = -0.06
            row.append(m.v((x, y, z)))
        rows.append(row)
    for j in range(NY - 1):
        for i in range(len(curl) - 1):
            A, B = rows[j], rows[j + 1]
            m.f((A[i], A[i + 1], B[i + 1], B[i]), 'kar', True)
    # kara kaya ve üstündeki kar şapkası
    cx, cy = -0.85, -0.55
    big = rock(m, (cx, cy, 0.22), 0.42, (1.3, 0.85, 1.0), 'kaya', sub=2, amp=0.45, seed=seed + 3, zmin=-0.06)
    rock(m, (cx + 0.5, cy - 0.22, 0.14), 0.2, (1.1, 0.9, 1.1), 'kaya', sub=1, amp=0.4, seed=seed + 4, zmin=-0.06)
    snow_cap(m, big, up=0.7, th=0.04)
    m.done('buz_yigin', 520, angle=55, rough={'kar': 0.75, 'kaya': 0.95})


# ----------------------------------------------------------------------------- karlı ladin
def cam(seed=8):
    _start()
    dtmodel.PREVIEW_DIST = 2.6  # tepe kadraja girsin
    rnd = random.Random(seed)
    m = Mesh(['kabuk', 'ladin', 'kar'])

    def tri(a, b, c, slot, ref, smooth=False):
        """Normali ref yönüne bakan üçgen."""
        if (b.co - a.co).cross(c.co - a.co).dot(ref) < 0:
            b, c = c, b
        m.f((a, b, c), slot, smooth)

    def quad(a, b, c, d, slot, ref, smooth=False):
        tri(a, b, c, slot, ref, smooth)
        tri(a, c, d, slot, ref, smooth)

    UP = Vector((0, 0, 1))

    def bough(z0, yaw, R, slope, snowy):
        """Uzun, dar, dik sarkan dal: tırtıklı koyu yeşil etek + üstünde kenarlı kar yastığı."""
        d = Vector((math.cos(yaw), math.sin(yaw), 0))
        sd = Vector((-math.sin(yaw), math.cos(yaw), 0))
        L = R * math.sqrt(1 + (0.72 * slope) ** 2)
        hw = L / 5.1 + 0.05            # yarım genişlik → boy ≈ 2,6 × en
        th = 0.08 + 0.05 * R

        def P(t, side=0.0, lift=0.0):
            z = z0 - R * slope * (0.45 * t + 0.27 * t * t)
            return m.v(Vector((0, 0, z + lift - 0.3 * abs(side) * hw)) + d * (R * t) + sd * (side * hw))

        nose = P(0.74)
        tip = P(0.96)
        if snowy:
            bA = {k: P(0.04, 0.48 * k) for k in (-1, 1)}
            bB = {k: P(0.5, 0.92 * k) for k in (-1, 1)}
        else:
            mid = (P(0.04, 0, 0.05), P(0.46, 0, 0.1))
            bA = {k: mid[0] for k in (-1, 1)}
            bB = {k: mid[1] for k in (-1, 1)}
        for k in (-1, 1):
            g = P(0.45 + rnd.uniform(-0.05, 0.05), 1.18 * k)
            n1 = P(0.62, 0.6 * k)
            t1 = P(0.76, 0.86 * k * rnd.uniform(0.85, 1.15))
            n2 = P(0.81, 0.27 * k)
            tri(bA[k], g, bB[k], 'ladin', UP)
            tri(bB[k], g, n1, 'ladin', UP)
            tri(bB[k], n1, nose, 'ladin', UP)
            tri(nose, n1, t1, 'ladin', UP)
            tri(nose, t1, n2, 'ladin', UP)
            tri(nose, n2, tip, 'ladin', UP)
        if not snowy:
            return
        cA = P(0.04, 0, th * 1.5)
        cB = P(0.48, 0, th * 1.4)
        nb = {k: P(0.73, 0.34 * k) for k in (-1, 1)}          # küt, yuvarlak kar burnu
        nt = {k: P(0.72, 0.3 * k, th * 0.6) for k in (-1, 1)}
        for k in (-1, 1):
            eA = P(0.04, 0.48 * k, th * 0.7)
            eB = P(0.5, 0.92 * k, th * 0.75)
            quad(eA, eB, cB, cA, 'kar', UP, True)
            tri(eB, nt[k], cB, 'kar', UP, True)
            out = sd * k + d * 0.3
            quad(bA[k], bB[k], eB, eA, 'kar', out, True)
            quad(bB[k], nb[k], nt[k], eB, 'kar', out, True)
        tri(cB, nt[-1], nt[1], 'kar', UP, True)
        quad(nb[-1], nb[1], nt[1], nt[-1], 'kar', d, True)
        # koyu alt yüz
        quad(bA[-1], bB[-1], bB[1], bA[1], 'ladin', -UP)
        tri(bB[-1], nose, bB[1], 'ladin', -UP)

    # gövde yalnız dipte görünür; alt halkaların içinde biter
    prev = None
    for r, z in [(0.46, -0.4), (0.3, 0.3), (0.2, 3.2)]:
        cur = [m.v((r * math.cos(2 * math.pi * k / 8), r * math.sin(2 * math.pi * k / 8), z)) for k in range(8)]
        if prev:
            m.bridge(prev, cur, 'kabuk', True)
        prev = cur

    counts = [8, 8, 7, 7, 6, 6, 6, 5, 5, 4, 4, 4, 3]
    W = len(counts)
    Rs = [2.45 * (1 - w / W) ** 0.9 + 0.36 for w in range(W)]
    # halka aralığı dal boyuyla orantılı: her halka alttakini en az yarı yarıya örter
    gaps = [Rs[w] + 0.75 for w in range(W - 1)]
    z, zs = 3.35, []
    for w in range(W):
        zs.append(z)
        if w < W - 1:
            z += gaps[w] * (12.2 - 3.35) / sum(gaps)
    n = 0
    for w, cnt in enumerate(counts):
        f = w / (W - 1)
        for b in range(cnt):
            yaw = w * 2.39996 + 2 * math.pi * b / cnt + rnd.uniform(-0.16, 0.16)
            R = Rs[w] * rnd.uniform(0.8, 1.13)
            n += 1
            bough(zs[w] + rnd.uniform(-0.14, 0.14), yaw, R, rnd.uniform(0.82, 1.05) + 0.45 * f, n % 5 != 3)
    # ince tepe sürgünü
    prev = None
    for r, z in [(0.13, 11.7), (0.035, 13.0)]:
        cur = [m.v((r * math.cos(2 * math.pi * k / 5), r * math.sin(2 * math.pi * k / 5), z)) for k in range(5)]
        if prev:
            m.bridge(prev, cur, 'ladin')
        prev = cur
    for k in range(4):
        bough(12.75 - 0.1 * k, k * 2.39996, 0.34 + 0.04 * k, 1.35, True)
    rock(m, (0, 0, 12.93), 0.13, (1.0, 1.0, 1.6), 'kar', sub=1, amp=0.15, seed=seed, smooth=True)
    mound(m, (0.0, 0.0), 2.1, 1.9, 0.34, sides=14, rings=3, seed=seed, irr=0.12)
    m.done('buz_cam', 2300, angle=60, rough={'kar': 0.75, 'ladin': 0.9, 'kabuk': 0.95})


# ----------------------------------------------------------------------------- uzak sıradağ
def _clip(poly, key, thr):
    """Çokgeni (p, attr) köşeleriyle key alanının thr eşiğinden ikiye böler → (üst, alt)."""
    hi, lo = [], []
    n = len(poly)
    for i in range(n):
        a, b = poly[i], poly[(i + 1) % n]
        va, vb = a[1][key] - thr, b[1][key] - thr
        (hi if va >= 0 else lo).append(a)
        if (va >= 0) != (vb >= 0):
            # ortak kenarda iki komşu yüz aynı noktayı üretsin
            t = va / (va - vb)
            p = a[0].lerp(b[0], t)
            attr = {k: a[1][k] + (b[1][k] - a[1][k]) * t for k in a[1]}
            hi.append((p, attr))
            lo.append((p, attr))
    return (hi if len(hi) > 2 else None), (lo if len(lo) > 2 else None)


def zirve(seed=12):
    _start()
    NX, NF, NB = 60, 16, 5
    W = 620.0
    peaks = [(-188, 128, 1.25), (-52, 186, 1.2), (78, 146, 1.45), (212, 100, 0.95)]

    def crest_y(x):
        return 28 + 16 * math.sin(x * 0.017 + 0.6) + 8 * math.sin(x * 0.047)

    def crest_h(x):
        h = 38 + 10 * math.sin(x * 0.031)
        for px, ph, k in peaks:
            dx = x - px
            h = max(h, ph - abs(dx) * k * (1.15 if dx > 0 else 0.9))
        h += 11 * (1 - 2 * abs(noise.noise(Vector((x * 0.035, 0.7, seed)))))
        for px, ph, _ in peaks:  # doruklar tam yüksekliğinde
            w = max(0.0, 1 - abs(x - px) / 16)
            h = h * (1 - w) + max(h, ph) * w
        e = min(1.0, (W / 2 - abs(x)) / 80)
        return h * max(0.0, e) ** 0.8

    # -Y'ye inen sırtlar: (x0, yanal eğim, genişlik, yükseklik oranı)
    spurs = [(-250, -0.35, 26, 0.9), (-188, -0.45, 36, 0.93), (-112, 0.15, 24, 0.95), (-52, -0.3, 44, 0.9),
             (10, 0.55, 30, 0.92), (78, 0.1, 36, 0.92), (150, -0.2, 24, 0.95), (212, 0.45, 32, 0.9),
             (268, 0.3, 22, 0.85)]

    def height(x, y):
        yc = crest_y(x)
        if y >= yc:
            d = (y - yc) / (100 - yc)
            h = crest_h(x) * max(0.0, 1 - d) ** 1.25
        else:
            d = (yc - y) / (yc + 100)
            h = crest_h(x) * max(0.0, 1 - d) ** 1.55
            for sx, sl, wd, k in spurs:
                line = sx + sl * (yc - y) + 9 * math.sin(y * 0.07 + sx)
                t = max(0.0, 1 - abs(x - line) / (wd * (0.55 + 0.8 * d)))
                if t > 0:
                    s = crest_h(sx) * k * max(0.0, 1 - d) ** 0.9
                    h = max(h, h + (s - h) * t ** 1.15)
        r = 1 - 2 * abs(noise.noise(Vector((x * 0.028, y * 0.022, seed * 0.37))))
        r2 = 1 - 2 * abs(noise.noise(Vector((x * 0.07, y * 0.055, seed * 0.91))))
        amp = min(1.0, h / 60) * min(1.0, abs(y - yc) / 22 + 0.25)
        # etek çizgisi düz kesik görünmesin
        front = max(0.0, (yc - y) / (yc + 100) - 0.62) / 0.38
        cut = front * (10 + 30 * max(0.0, 0.5 + noise.noise(Vector((x * 0.022, 4.4, seed)))))
        return h + (17 * r + 8 * r2 - 9) * amp - cut

    xs = [-W / 2 + W * i / NX for i in range(NX + 1)]
    for px, _, _ in peaks:
        i = min(range(1, NX), key=lambda k: abs(xs[k] - px))
        xs[i] = px
    rows = NF + NB
    P = []
    for j in range(rows + 1):
        row = []
        for i, x in enumerate(xs):
            yc = crest_y(x)
            y = -100 + (yc + 100) * j / NF if j <= NF else yc + (100 - yc) * (j - NF) / NB
            edge = j in (0, rows) or i in (0, NX)
            row.append(Vector((x, y, -8.0 if edge else max(-6.0, height(x, y) - 1.0))))
        P.append(row)

    # yumuşatılmış eğim alanları (bölge sınırları yüzey eğimini izlesin)
    def normal(j, i):
        dx = P[j][min(NX, i + 1)] - P[j][max(0, i - 1)]
        dy = P[min(rows, j + 1)][i] - P[max(0, j - 1)][i]
        n = dx.cross(dy).normalized()
        return n

    N = [[normal(j, i) for i in range(NX + 1)] for j in range(rows + 1)]

    def smooth_field(F, it):
        for _ in range(it):
            F = [[(2 * F[j][i] + F[max(0, j - 1)][i] + F[min(rows, j + 1)][i] + F[j][max(0, i - 1)]
                   + F[j][min(NX, i + 1)]) / 6 for i in range(NX + 1)] for j in range(rows + 1)]
        return F

    steep = smooth_field([[1 - N[j][i].z for i in range(NX + 1)] for j in range(rows + 1)], 2)
    east = smooth_field([[N[j][i].x for i in range(NX + 1)] for j in range(rows + 1)], 2)

    def glacier(x, y):
        """>0: asma buzul dili (iki sırt arasındaki yalak)."""
        best = -1.0
        yc = crest_y(x)
        d = (yc - y) / (yc + 100)
        for gx, sl, wd, d0, d1 in [(-16, 0.22, 17, 0.34, 0.9), (118, -0.08, 11, 0.3, 0.72)]:
            line = gx + sl * (yc - y) + 11 * math.sin(y * 0.075 + gx) + 9 * noise.noise(Vector((x * 0.05, y * 0.08, 1.0)))
            u = (d - d0) / (d1 - d0)
            if 0 < u < 1:
                w = wd * (0.25 + 1.0 * u) * min(1.0, 0.3 + 3 * u, 4 * (1 - u))
                best = max(best, 1 - abs(x - line) / max(w, 0.1))
        return best

    def attrs(j, i):
        p = P[j][i]
        g = glacier(p.x, p.y)
        # düşey kaya sırtları ve kar olukları
        rib = noise.noise(Vector((p.x * 0.085 + p.y * 0.02, p.y * 0.022, 2.2)))
        rocky = steep[j][i] + 0.4 * rib + 0.1 * min(1, p.z / 180) - 0.03
        return (p, {'rock': rocky, 'east': east[j][i], 'gl': g})

    m = Mesh(['kaya', 'kar', 'kar_golge', 'buz'])
    cache = {}

    def vert(p):
        k = (round(p.x, 2), round(p.y, 2), round(p.z, 2))
        if k not in cache:
            cache[k] = m.v(p)
        return cache[k]

    def emit(poly, slot):
        if not poly:
            return
        vs = []
        for p, _ in poly:
            v = vert(p)
            if v not in vs:
                vs.append(v)
        for k in range(1, len(vs) - 1):
            m.f((vs[0], vs[k], vs[k + 1]), slot, slot != 'kaya')

    for j in range(rows):
        for i in range(NX):
            q = [attrs(j, i), attrs(j, i + 1), attrs(j + 1, i + 1), attrs(j + 1, i)]
            # köşegeni sırtı izleyecek yönde seç (yüksek orta noktalı olan)
            if q[0][0].z + q[2][0].z >= q[1][0].z + q[3][0].z:
                tris = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
            else:
                tris = [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]
            for t in tris:
                ice, rest = _clip(t, 'gl', 0.05)
                emit(ice, 'buz')
                if not rest:
                    continue
                rk, snow = _clip(rest, 'rock', 0.5)
                emit(rk, 'kaya')
                if snow:
                    shade, lit = _clip(snow, 'east', 0.3)
                    emit(shade, 'kar_golge')
                    emit(lit, 'kar')
    m.done('buz_zirve', 4500, angle=42, rough={'kaya': 0.95, 'kar': 0.8, 'kar_golge': 0.8, 'buz': 0.35})


# ----------------------------------------------------------------------------- donmuş kale
def kale(seed=19):
    _start()
    rnd = random.Random(seed)
    m = Mesh(['buz', 'buz_derin', 'kar', 'tas', 'cati', 'pencere'])

    def V(pts, z):
        return [m.v((x, y, z)) for x, y in pts]

    def poly(cx, cy, r, n, rot=0.0):
        return [(cx + r * math.cos(rot + 2 * math.pi * k / n), cy + r * math.sin(rot + 2 * math.pi * k / n)) for k in range(n)]

    def solid(lo, z0, hi, z1, slot, top=None):
        A, B = V(lo, z0), V(hi, z1)
        m.bridge(A, B, slot)
        if top:
            m.f(B, top)
        return A, B

    # ---- kayalık: oluklu buz sütunları ve karlı sekiler
    def crag(cx, cy, rx, ry, levels, sides, sd):
        def nz(a, f, o):
            return noise.noise(Vector((math.cos(a) * f + sd + o, math.sin(a) * f, 0.3)))

        ang = [2 * math.pi * (k + 0.3 * noise.noise(Vector((k * 1.7, sd, 0)))) / sides for k in range(sides)]
        fl = [nz(a, 2.2, 0) * 1.1 + nz(a, 5.5, 3) * 0.8 for a in ang]
        deep = [nz(a, 1.4, 8) for a in ang]   # geniş, bitişik derin buz yarıkları

        def ring(sc, z, jit):
            out = []
            for k, a in enumerate(ang):
                w = sc * (1 + 0.24 * fl[k] + 0.1 * noise.noise(Vector((k * 0.8, z * 0.11, sd))))
                zz = z + (jit * noise.noise(Vector((k * 0.33, z * 0.05, sd + 4))) * 1.7 if z > 0 else 0)
                out.append(m.v((cx + rx * w * math.cos(a), cy + ry * w * math.sin(a), zz)))
            return out

        prev = ring(levels[0][0], levels[0][1], 0)
        for idx, (sc, z, kind) in enumerate(levels[1:]):
            cur = ring(sc, z, 7.0 if idx < len(levels) - 2 else 1.0)
            for k in range(sides):
                j = (k + 1) % sides
                if kind == 'ledge':
                    slot = 'kar'
                else:
                    slot = 'buz_derin' if deep[k] + deep[j] < -0.3 else 'buz'
                m.f((prev[k], prev[j], cur[j], cur[k]), slot)
            prev = cur
        m.fan(prev, m.v((cx, cy, levels[-1][1] + 1.5)), 'kar')

    def shard(cx, cy, r, z1, sd, lean=(0, 0)):
        """Kayalıktan yükselen sivri buz dişi."""
        n = 7
        lo = [m.v((cx + r * (1 + 0.3 * math.sin(k * 2.3 + sd)) * math.cos(2 * math.pi * k / n),
                   cy + r * 0.8 * math.sin(2 * math.pi * k / n), -6)) for k in range(n)]
        hi = [m.v((cx + lean[0] * 0.6 + r * 0.5 * math.cos(2 * math.pi * k / n),
                   cy + lean[1] * 0.6 + r * 0.4 * math.sin(2 * math.pi * k / n),
                   z1 * (0.6 + 0.14 * math.sin(k * 1.9 + sd)))) for k in range(n)]
        m.bridge(lo, hi, 'buz')
        apex = Vector((cx + lean[0], cy + lean[1], z1))
        mid = [m.v(v.co.lerp(apex, 0.55 + 0.12 * math.sin(k * 3.1 + sd))) for k, v in enumerate(hi)]
        m.bridge(hi, mid, 'buz')
        m.fan(mid, m.v(apex), 'kar')

    crag(0, 0, 84, 50, [(1.2, -8, None), (0.99, 12, 'side'), (0.93, 13.5, 'ledge'), (0.85, 27, 'side'),
                        (0.79, 28.5, 'ledge'), (0.82, 37, 'side')], 40, 3)
    crag(14, 12, 48, 30, [(1.1, 30, None), (0.98, 45, 'side'), (0.9, 46.5, 'ledge'), (0.89, 55, 'side')], 30, 9)
    crag(-88, -44, 17, 15, [(1.3, -8, None), (0.92, 11, 'side'), (0.82, 12.5, 'ledge'), (0.7, 24, 'side')], 14, 15)
    crag(72, -10, 20, 18, [(1.25, -8, None), (0.95, 20, 'side'), (0.78, 21.5, 'ledge'), (0.66, 40, 'side')], 14, 21)
    for k, (x, y, r, z, ln) in enumerate([(-66, -32, 9, 34, (-5, -3)), (-48, -46, 7, 22, (-2, -4)), (24, -51, 8, 27, (2, -4)),
                                          (48, -43, 10, 38, (4, -3)), (84, 4, 9, 33, (7, 0)), (-72, 16, 10, 40, (-6, 2)),
                                          (-4, -50, 6, 17, (-1, -3))]):
        shard(x, y, r, z, k * 1.7, ln)

    # ---- yapı parçaları
    def window(p, n, w, h):
        """Duvar yüzünden dışa taşan sivri kemerli pencere."""
        n = Vector((n[0], n[1], 0)).normalized()
        t = Vector((-n.y, n.x, 0))
        p = Vector(p)
        pts = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h * 0.2), (0, h / 2), (-w / 2, h * 0.2)]
        front = [m.v(p + t * u + Vector((0, 0, z)) + n * 0.6) for u, z in pts]
        back = [m.v(p + t * u + Vector((0, 0, z)) - n * 0.3) for u, z in pts]
        m.f(front, 'pencere')
        for k in range(5):
            j = (k + 1) % 5
            m.f((back[k], back[j], front[j], front[k]), 'tas')

    def spire(cx, cy, r, z, h, n, rot, sd):
        """Çan eteğili ince külah; saçakta ince, tepede kalın kar."""
        prof = [(1.26, 0.0), (0.86, 0.14), (0.5, 0.45)]
        rings = [V(poly(cx, cy, r * a, n, rot), z + h * b) for a, b in prof]
        A = V(poly(cx, cy, r * 1.0, n, rot), z - 0.2)
        m.bridge(A, rings[0], 'kar')
        m.bridge(rings[0], rings[1], 'cati')
        m.bridge(rings[1], rings[2], 'cati')
        apex = m.v((cx, cy, z + h))
        m.fan(rings[2], apex, 'cati')
        # kar külahı: kat kat, alt kenarı düzensiz, çatıdan 0.6 m dışarıda
        low = []
        for k, (x, y) in enumerate(poly(cx, cy, 1.0, n, rot)):
            b = 0.46 + 0.13 * math.sin(k * 2.7 + sd)
            a = 0.5 * (1 - (b - 0.45) / 0.55) if b > 0.45 else 0.5 + (0.45 - b) * 1.16
            low.append(m.v((cx + (x - cx) * (r * a + 0.6), cy + (y - cy) * (r * a + 0.6), z + h * b)))
        m.fan(low, m.v((cx, cy, z + h + 0.9)), 'kar', False)

    def merlons(path, z, closed, size=2.3, gap=4.8, depth=1.8):
        pts = path + ([path[0]] if closed else [])
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            d = Vector((bx - ax, by - ay, 0))
            L = d.length
            d.normalize()
            nr = Vector((d.y, -d.x, 0))
            cnt = max(1, int(L / gap))
            for c in range(cnt):
                p = Vector((ax, ay, 0)) + d * (L * (c + 0.5) / cnt)
                q = [p - d * size / 2 + nr * depth / 2, p + d * size / 2 + nr * depth / 2,
                     p + d * size / 2 - nr * depth / 2, p - d * size / 2 - nr * depth / 2]
                q = [(v.x, v.y) for v in q]
                solid(q, z - 0.2, q, z + 2.2, 'tas', top='kar')

    def wall(a, b, z0, z1, th=5.0, crenel=True):
        a, b = Vector((a[0], a[1])), Vector((b[0], b[1]))
        d = (b - a).normalized()
        nr = Vector((d.y, -d.x))  # dışa (ön) normal
        q = [a + nr * th / 2, b + nr * th / 2, b - nr * th / 2, a - nr * th / 2]
        q = [tuple(v) for v in q]
        solid(q, z0, q, z1, 'tas')
        w = [a + nr * (th / 2 + 0.6), b + nr * (th / 2 + 0.6), b - nr * (th / 2 + 0.6), a - nr * (th / 2 + 0.6)]
        w = [tuple(v) for v in w]
        solid(w, z1 - 0.3, w, z1 + 0.8, 'kar', top='kar')
        if crenel:
            merlons([tuple(a + nr * (th / 2 - 0.3)), tuple(b + nr * (th / 2 - 0.3))], z1 + 0.6, False)

    def tower(cx, cy, r, z0, z1, roof, n=12, rot=None, wins=(), crown=False, sd=0):
        rot = math.pi / n if rot is None else rot
        solid(poly(cx, cy, r * 1.1, n, rot), z0, poly(cx, cy, r, n, rot), z1 - 3.5, 'tas')
        solid(poly(cx, cy, r, n, rot), z1 - 3.5, poly(cx, cy, r * 1.2, n, rot), z1 - 1.5, 'tas')
        solid(poly(cx, cy, r * 1.2, n, rot), z1 - 1.5, poly(cx, cy, r * 1.2, n, rot), z1 + 1.0, 'tas', top='kar')
        if crown:
            merlons(poly(cx, cy, r * 1.13, n, rot), z1 + 1.0, True, size=1.6, gap=4.0, depth=1.2)
        spire(cx, cy, r * (0.9 if crown else 1.0), z1 + 1.0, roof, n, rot, sd)
        for ang, z in wins:
            step = 2 * math.pi / n
            a0 = rot + step / 2
            a = a0 + round((math.radians(ang) - a0) / step) * step
            t = (z - z0) / max(1.0, z1 - 3.5 - z0)
            rr = r * (1.1 - 0.1 * t) * math.cos(step / 2)
            window((cx + rr * math.cos(a), cy + rr * math.sin(a), z), (math.cos(a), math.sin(a)),
                   rnd.uniform(1.5, 1.9), rnd.uniform(2.4, 2.8))

    def gable(x0, x1, y0, y1, z0, z1, roof, axis='x'):
        """Gövde + dik beşik çatı (mahya axis yönünde) + mahya karı."""
        q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        solid(q, z0, q, z1, 'tas')
        if axis == 'x':
            ym = (y0 + y1) / 2
            e = [m.v(p) for p in [(x0 - 0.8, y0 - 1.2, z1), (x1 + 0.8, y0 - 1.2, z1), (x1 + 0.8, y1 + 1.2, z1), (x0 - 0.8, y1 + 1.2, z1)]]
            r0, r1 = m.v((x0 + 1.5, ym, z1 + roof)), m.v((x1 - 1.5, ym, z1 + roof))
            m.f((e[0], e[1], r1, r0), 'cati')
            m.f((e[2], e[3], r0, r1), 'cati')
            m.f((e[1], e[2], r1), 'tas')
            m.f((e[3], e[0], r0), 'tas')
            # mahyadan aşağı kar örtüsü
            for sg in (-1, 1):
                ye = (y0 - 1.2) if sg < 0 else (y1 + 1.2)
                pts = [Vector((x0 + 1.3, ym, z1 + roof + 0.7))]
                segs = 6
                for k in range(segs + 1):
                    u = k / segs
                    f = 0.42 + 0.17 * math.sin(k * 2.2 + sg)
                    pts.append(Vector((x0 + 1.3 + (x1 - x0 - 2.6) * u, ym + (ye - ym) * f, z1 + roof * (1 - f) + 0.7)))
                pts.append(Vector((x1 - 1.3, ym, z1 + roof + 0.7)))
                vs = [m.v(p) for p in pts]
                m.f(vs if sg < 0 else vs[::-1], 'kar')

    def buttress(x, y, z0, z1, depth, w=3.0):
        """Ön yüze (-Y) yaslanan kademeli payanda."""
        lo = [(x - w / 2, y - depth), (x + w / 2, y - depth), (x + w / 2, y + 0.5), (x - w / 2, y + 0.5)]
        hi = [(x - w / 2, y - 0.8), (x + w / 2, y - 0.8), (x + w / 2, y + 0.5), (x - w / 2, y + 0.5)]
        solid(lo, z0, hi, z1, 'tas', top='kar')

    # ---- alt avlu surları (basamaklı)
    front = [(-64, -10), (-46, -31), (-22, -37), (10, -38), (36, -31), (60, -16)]
    tops = [47, 45, 45, 49, 52]
    for (a, b), zt in zip(zip(front, front[1:]), tops):
        wall(a, b, 18, zt)
    wall((60, -16), (62, 16), 30, 52)
    wall((62, 16), (30, 36), 30, 50, crenel=False)
    wall((-30, 34), (-64, -10), 30, 47)
    for x, y in [(-10, -40.3), (2, -40.8), (20, -38.8)]:
        buttress(x, y, 13, 43, 7)

    tower(-64, -10, 8.0, 10, 62, 22, wins=[(-100, 52), (-70, 45)], sd=1)
    tower(36, -32, 6.0, 8, 70, 24, wins=[(-90, 63), (-90, 56), (-90, 49)], sd=2)
    tower(60, -15, 9.5, 9, 66, 20, crown=True, wins=[(-90, 55), (-60, 46), (-120, 43)], sd=3)
    tower(62, 17, 5.5, 34, 76, 24, wins=[(-70, 66)], sd=4)

    # kapı binası: iki ince kule arasında karanlık kemer
    gable(-41, -27, -41, -29, 18, 55, 11)
    tower(-43, -39, 4.6, 8, 60, 18, n=10, wins=[(-90, 52)], sd=5)
    tower(-25, -40, 4.6, 8, 57, 16, n=10, wins=[(-80, 49)], sd=6)
    arch = [(-37.5, 38), (-30.5, 38), (-30.5, 44), (-34, 48), (-37.5, 44)]
    m.f([m.v((x, -41.5, z)) for x, z in arch], 'buz_derin')
    window((-36.5, -41, 51.5), (0, -1), 1.6, 2.4)
    window((-31.5, -41, 51.5), (0, -1), 1.6, 2.4)

    # ---- kemerli köprü: dış kayalıktan kapıya
    A, B = Vector((-86, -46, 25)), Vector((-35, -43, 38))
    d = Vector((B.x - A.x, B.y - A.y, 0))
    L = d.length
    d.normalize()
    nr = Vector((d.y, -d.x, 0))
    spans, seg = 3, 8
    under, deck = [], []
    for s in range(spans):
        for k in range(seg + 1):
            u = (s + k / seg) / spans
            p = A.lerp(B, u)
            v = k / seg
            arc = math.sqrt(max(0.0, 1 - (2 * (v - 0.5) / 0.78) ** 2)) if abs(v - 0.5) < 0.39 else 0.0
            zlow = -4 + arc * (p.z - 3.5 + 4)
            deck.append(p)
            under.append(Vector((p.x, p.y, zlow)))
    faces = {}
    for side in (1, -1):
        faces[side] = ([m.v(p + nr * 3.2 * side) for p in under], [m.v(p + nr * 3.2 * side) for p in deck])
    for k in range(len(deck) - 1):
        for side in (1, -1):
            u, t = faces[side]
            q = (u[k], u[k + 1], t[k + 1], t[k])
            m.f(q if side > 0 else q[::-1], 'tas')
        m.f((faces[1][1][k], faces[1][1][k + 1], faces[-1][1][k + 1], faces[-1][1][k]), 'kar')
        m.f((faces[-1][0][k], faces[-1][0][k + 1], faces[1][0][k + 1], faces[1][0][k]), 'tas')
    for side in (1, -1):
        for p, q in [(A, B)]:
            a2, b2 = p + nr * 2.8 * side, q + nr * 2.8 * side
            o = nr * 0.6
            base = [(a2 - o), (b2 - o), (b2 + o), (a2 + o)]
            lo = [m.v(v) for v in base]
            hi = [m.v(v + Vector((0, 0, 2.0))) for v in base]
            m.bridge(lo[::-1], hi[::-1], 'tas')
            m.f(hi[::-1], 'kar')
    tower(-90, -46, 4.2, 18, 41, 15, n=8, wins=[(-90, 34)], sd=7)

    # ---- büyük salon ve ana kule (üst kaya)
    gable(-14, 30, -12, 8, 40, 66, 17)
    for x in (-13, -2, 9, 20, 29):
        buttress(x, -12, 40, 61, 5.5, 2.6)
    for x in (-7.5, 3.5, 14.5, 24.5):
        for z, h in ((53.5, 2.3), (60, 2.5)):
            window((x, -12, z), (0, -1), 1.8, h + 0.0)
    # yan kanat
    gable(30, 46, -4, 14, 38, 64, 13)
    for x, z in ((34, 58), (41, 58), (41, 50)):
        window((x, -4, z), (0, -1), 1.6, 2.3)

    # ana kule (donjon)
    q = [(-4, 4), (22, 4), (22, 28), (-4, 28)]
    solid(q, 40, q, 96, 'tas')
    o = [(-5.6, 2.4), (23.6, 2.4), (23.6, 29.6), (-5.6, 29.6)]
    solid(q, 92, o, 95, 'tas')
    solid(o, 95, o, 97.5, 'tas', top='kar')
    merlons(o, 97.5, True, size=2.0, gap=4.6, depth=1.4)
    spire(9, 16, 13.0, 97.5, 33, 8, math.pi / 8, 8)
    for cx, cy, z1, sd in [(-4, 4, 101, 9), (22, 4, 95, 10), (22, 28, 103, 11), (-4, 28, 93, 12)]:
        tower(cx, cy, 3.6, 76, z1, 15, n=8, sd=sd)
    for x, z in [(4, 90), (4, 84.5), (4, 79), (14, 90), (14, 84.5), (9, 72)]:
        window((x, 4, z), (0, -1), 1.7, 2.6)
    for x in (-2.0, 20.0):
        buttress(x, 4, 60, 82, 4)

    # ince yüksek nöbet kulesi + ek kule
    tower(-20, 4, 5.4, 34, 100, 27, wins=[(-90, 92), (-90, 85), (-90, 74), (-60, 62)], sd=13)
    tower(-14.5, 1.0, 2.4, 80, 108, 11, n=8, sd=14)
    tower(36, 20, 7.0, 42, 86, 24, wins=[(-90, 76), (-90, 69)], sd=15)
    tower(72, -10, 6.0, 36, 58, 17, n=10, wins=[(-90, 50)], sd=16)
    wall((62, 2), (70, -7), 30, 50)

    # ---- yıkık kule
    n, r = 12, 7.5
    cx, cy = -43, 8
    zt = [74, 76, 71, 66, 60, 57, 63, 59, 68, 70, 66, 72]
    out = poly(cx, cy, r, n, 0.2)
    inn = poly(cx, cy, r * 0.68, n, 0.2)
    a = V(poly(cx, cy, r * 1.12, n, 0.2), 30)
    b = [m.v((x, y, z)) for (x, y), z in zip(out, zt)]
    c = [m.v((x, y, z)) for (x, y), z in zip(inn, zt)]
    e = V(inn, 50)
    m.bridge(a, b, 'tas')
    m.bridge(b, c, 'kar')
    m.bridge(c, e, 'buz_derin')
    m.f(e, 'kar')
    for ang, z in [(-100, 52), (-100, 44)]:
        a0 = 0.2 + math.pi / n
        an = a0 + round((math.radians(ang) - a0) / (2 * math.pi / n)) * (2 * math.pi / n)
        rr = r * (1.12 - 0.12 * (z - 30) / 34) * math.cos(math.pi / n)
        window((cx + rr * math.cos(an), cy + rr * math.sin(an), z), (math.cos(an), math.sin(an)), 1.7, 2.5)
    for k, (px, py, pz, s) in enumerate([(-50, -3, 39, 2.6), (-37, -4, 38.5, 1.8), (-45, -6, 38, 1.5)]):
        rock(m, (px, py, pz), s, (1.2, 1.0, 0.8), 'tas', seed=k, amp=0.3)

    # sur pencereleri (muhafız odaları)
    for (ax, ay), (bx, by), z in [((-46, -31), (-22, -37), 40), ((10, -38), (36, -31), 42), ((36, -31), (60, -16), 45)]:
        d = Vector((bx - ax, by - ay, 0)).normalized()
        nr = Vector((d.y, -d.x, 0))
        for u in (0.3, 0.42, 0.72):
            p = Vector((ax + (bx - ax) * u, ay + (by - ay) * u, z + rnd.uniform(-0.8, 0.8))) + nr * 2.5
            window(tuple(p), (nr.x, nr.y), 1.5, 1.9)

    m.done('buz_kale', 6000, angle=35, rough={'buz': 0.3, 'buz_derin': 0.3, 'kar': 0.8, 'tas': 0.85, 'cati': 0.6})

"""Gökkuşağı Tüneli doğası: süsen öbeği, kuvars damarlı arduvaz, yosunlu yassı kayalar, uzak sırt (models/gok_*.py)."""
import math
import random

import bmesh
from mathutils import noise

from gok_ortak import M, V, done, loft, make, spectrum, start
from dtmodel import tint


def _strip(bm, pts, widths, side, mi, fold=0.0):
    """Ortası katlı ince yaprak: pts boyunca genişlik; side yatay yön."""
    rows = []
    for p, w in zip(pts, widths):
        rows.append([bm.verts.new(p - side * w), bm.verts.new(p + V((0, 0, -fold * w))), bm.verts.new(p + side * w)])
    for A, B in zip(rows, rows[1:]):
        for k in range(2):
            bm.faces.new((A[k], A[k + 1], B[k + 1], B[k])).material_index = mi


def _petal(bm, c, a, prof, mi, cup=0.25):
    """prof: [(dışa, yukarı, yarı genişlik)] → a yönünde açılan, kenarı kıvrık taç yaprağı."""
    d, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
    rows = []
    for r, z, w in prof:
        o = c + d * r + V((0, 0, z))
        rows.append([bm.verts.new(o + s * w * k + V((0, 0, 1)) * cup * w * (abs(k) ** 1.5)) for k in (-1, -0.4, 0.4, 1)])
    for A, B in zip(rows, rows[1:]):
        for k in range(3):
            bm.faces.new((A[k], A[k + 1], B[k + 1], B[k])).material_index = mi


def susen():
    """Yağmur sonrası süsen öbeği: kılıç yapraklar, beş çiçek (üç dik, üç sarkık taç yaprağı) ve goncalar."""
    start((0.5, -1.0, 0.35), 2.4)
    rnd = random.Random(12)
    bm = bmesh.new()
    for i in range(17):               # kılıç yapraklar
        a = i * 2.4
        r = 0.08 + 0.32 * rnd.random()
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0))
        h, lean = rnd.uniform(0.75, 1.2), rnd.uniform(0.15, 0.6)
        pts = [d * (r + lean * t ** 2.2) + V((0, 0, -0.12 + h * (t - 0.18 * lean * t ** 3))) for t in (0, 0.35, 0.7, 1)]
        _strip(bm, pts, [0.05, 0.055, 0.04, 0.003], s, 0 if i % 3 else 1, 0.5)
    for i in range(5):                # sap + çiçek
        a = i * 1.256 + 0.4
        r = 0.3 * rnd.uniform(0.5, 1.2)
        top = V((math.cos(a) * r * 1.9, math.sin(a) * r * 1.9, rnd.uniform(1.05, 1.5)))
        b = V((math.cos(a) * r * 0.6, math.sin(a) * r * 0.6, -0.1))
        ring = lambda p, q: [p + V((q * math.cos(k * 1.571), q * math.sin(k * 1.571), 0)) for k in range(4)]
        mid = b.lerp(top, 0.55) - V((math.cos(a), math.sin(a), 0)) * 0.05
        loft(bm, [ring(b, 0.018), ring(mid, 0.016), ring(top, 0.024)], 1)
        k = rnd.uniform(0.85, 1.1)
        t0 = rnd.uniform(0, 2)
        for j in range(3):
            aa = t0 + j * 2.094
            _petal(bm, top, aa, [(0.01, 0, 0.022 * k), (0.12 * k, 0.05 * k, 0.05 * k), (0.23 * k, -0.01, 0.105 * k), (0.29 * k, -0.13 * k, 0.095 * k), (0.29 * k, -0.22 * k, 0.03 * k)], 2, 0.3)
            _petal(bm, top + V((0, 0, 0.012)), aa, [(0.05 * k, 0.03 * k, 0.012), (0.12 * k, 0.062 * k, 0.022 * k), (0.2 * k, 0.022 * k, 0.012)], 3, 0.1)
            _petal(bm, top, aa + 1.047, [(0.01, 0, 0.02 * k), (0.085 * k, 0.1 * k, 0.07 * k), (0.085 * k, 0.21 * k, 0.09 * k), (0.02 * k, 0.29 * k, 0.03 * k)], 2, -0.2)
    o = make('susen', bm, [M('yaprak'), M('yaprak_acik'), M('tac'), M('tac_goz')], smooth=True, angle=70)

    def f(p, n, slot):
        if slot.startswith('yaprak'):
            return 0.45 + 0.55 * min(1, max(0, p.z) / 0.7)
        return 1
    tint(o, f)
    done(1400, ao={'dist': 0.25, 'strength': 0.45})


def _rock(bm, c, s, seed, layers=5):
    """Arduvaz çıkıntısı: hafif yatık, kırık kenarlı tabakalar üst üste; üst yüzü kısmen yosunlu."""
    rnd = random.Random(seed)
    tx, ty = rnd.uniform(-0.12, 0.12), rnd.uniform(0.05, 0.2) * rnd.choice((-1, 1))
    n = 11
    base = [1 + rnd.uniform(-0.2, 0.16) for _ in range(n)]
    z = -0.7
    hs = [rnd.uniform(0.7, 1.3) for _ in range(layers)]
    hs[0] = 1.2
    tot = sum(hs)
    dx = dy = 0.0
    for i in range(layers):
        h = hs[i] / tot * (s[2] + 0.7)
        k = 1 - 0.62 * (i / layers) ** 1.3
        rr = [base[j] * k * (1 + rnd.uniform(-0.09, 0.07)) for j in range(n)]
        if i:                         # tabakanın bir yanı kopmuş
            j0, cut = rnd.randrange(n), rnd.uniform(0.62, 0.85)
            for q in range(3):
                rr[(j0 + q) % n] *= cut
        ch = min(0.09, h * 0.3)

        def ring(m, zz):
            out = []
            for j in range(n):
                a = 2 * math.pi * j / n
                x, y = math.cos(a) * rr[j] * m * s[0] + dx, math.sin(a) * rr[j] * m * s[1] + dy
                out.append(V((c[0] + x, c[1] + y, c[2] + zz + x * tx + y * ty)))
            return out
        rings = [ring(1.0, z - 0.05), ring(1.03, z + h * 0.5), ring(1.0, z + h - ch), ring(0.955, z + h)]
        vs = loft(bm, rings, 0, caps=False)
        bm.faces.new(list(reversed(vs[0]))).material_index = 0
        # üst yüz: iç halka; yosun iç kısımda
        inn = [bm.verts.new(p.lerp(sum(rings[-1], V()) / n, 0.16 + 0.2 * rnd.random()) + V((0, 0, 0.03))) for p in rings[-1]]
        for j in range(n):
            q = (j + 1) % n
            bm.faces.new((vs[-1][j], vs[-1][q], inn[q], inn[j])).material_index = 0
        bm.faces.new(inn).material_index = 1 if i >= layers - 2 or rnd.random() < 0.4 else 0
        z += h
        dx += rnd.uniform(-0.1, 0.1) * s[0]
        dy += rnd.uniform(-0.1, 0.1) * s[1]


def _crystal(bm, base, d, r, h, rot, mi):
    """Altıgen kuvars: gövde ve kayık altı yüzlü uç."""
    d = V(d).normalized()
    u = d.cross(V((0.3, 1, 0.1))).normalized()
    w = d.cross(u)
    ring = lambda q, z: [V(base) + d * z + (u * math.cos(rot + k * 1.0472) + w * math.sin(rot + k * 1.0472)) * q * (1 + 0.14 * (k % 2)) for k in range(6)]
    b = ring(r * 0.86, h * 0.76)
    loft(bm, [ring(r * 0.9, -0.5), ring(r, h * 0.3), b, [V(base) + d * h + (p - V(base) - d * h * 0.76) * 0.06 + u * r * 0.15 for p in b]], mi)


def kume():
    """Islak arduvazdan yelpaze gibi açılan berrak kuvars damarı."""
    start((0.5, -1.0, 0.3), 2.3)
    rk, gl = bmesh.new(), bmesh.new()
    for c, s, k, m in (((0, 0.2, 0), (2.7, 1.9, 0.75), 1, 3), ((2.3, -0.7, -0.05), (1.5, 1.2, 0.5), 2, 2), ((-2.2, -0.9, -0.05), (1.4, 1.1, 0.45), 5, 2)):
        _rock(rk, c, s, k, m)
    rnd = random.Random(3)
    for i, (x, y, lx, ly, r, h) in enumerate(((0.0, 0.2, 0.05, 0.0, 0.5, 4.2), (0.75, -0.1, 0.34, -0.12, 0.38, 3.1), (-0.75, 0.1, -0.36, 0.02, 0.42, 3.3), (0.35, -0.6, 0.12, -0.42, 0.3, 2.1),
                                              (-0.45, -0.55, -0.3, -0.48, 0.24, 1.8), (1.35, 0.2, 0.7, 0.05, 0.26, 2.0), (-1.4, 0.3, -0.75, 0.15, 0.24, 1.8), (0.4, 0.85, 0.2, 0.42, 0.3, 2.3), (2.3, -0.7, 0.3, -0.25, 0.2, 1.3), (2.6, -0.6, 0.75, -0.1, 0.14, 0.95))):
        _crystal(gl, (x, y, 0.35), (lx, ly, 1), r, h, rnd.random() * 2, 0)
    o = make('kaya', rk, [M('kaya', 0.7), M('yosun', 0.9)], smooth=False)
    g = make('kuvars', gl, [M('cam')])
    tint(o, lambda p, n, s: 0.62 + 0.38 * min(1, max(0, p.z)))
    tint(g, lambda p, n, s: tuple(c * (0.7 + 0.3 * min(1, max(0, p.z - 0.4) / 1.5)) for c in spectrum(0.5 + p.x / 6)))
    done(1900)


def kaya():
    """Yağmur suyuyla parlayan yassı, yosunlu arduvaz kayalar."""
    start((0.5, -1.0, 0.4), 2.3)
    bm = bmesh.new()
    for c, s, k, m in (((0, 0, 0), (2.7, 2.0, 2.5), 7, 6), ((2.7, 1.0, 0), (1.8, 1.5, 1.3), 8, 4), ((-2.7, -0.8, 0), (1.6, 1.3, 0.7), 11, 3), ((0.9, -2.3, 0), (1.0, 0.8, 0.4), 14, 2)):
        _rock(bm, c, s, k, m)
    o = make('kaya', bm, [M('kaya', 0.7), M('yosun', 0.9)], smooth=False)
    tint(o, lambda p, n, s: (0.62 + 0.38 * min(1, max(0, p.z) / 1.1)) * (0.86 + 0.14 * math.sin(p.z * 9 + p.x)))
    done(1600)


def sirt():
    """Uzak dağ sırası: aşınmış, katmanlı sırtlar (tek yüzey, 700 m)."""
    start((0.2, -1.0, 0.25), 2.2)
    bm = bmesh.new()
    nx, ny = 120, 16
    rows = []
    for j in range(ny + 1):
        v = j / ny
        row = []
        for i in range(nx + 1):
            x = (i / nx - 0.5) * 700
            y = (v - 0.5) * 170
            env = max(0.0, math.sin(math.pi * i / nx)) ** 0.6
            big = 0.5 + 0.5 * noise.noise(V((x * 0.0085, 1.3, 0)))
            rid = max(0.0, 1 - abs(noise.fractal(V((x * 0.017, y * 0.013, 4.2)), 0.7, 2.1, 5)))
            z = env * max(0.0, math.sin(math.pi * min(1, v * 1.15))) ** 1.2 * (22 + 78 * big ** 1.6) * (0.35 + 0.85 * rid ** 2.4)
            row.append(bm.verts.new((x + 6 * noise.noise(V((i * 0.3, j * 0.5, 9))), y, z - 3)))
        rows.append(row)
    for A, B in zip(rows, rows[1:]):
        for i in range(nx):
            bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    o = make('sirt', bm, [M('uzak')], smooth=True, angle=40)
    tint(o, lambda p, n, s: 0.55 + 0.45 * min(1, max(0, p.z) / 70))
    done(4200, ao={'dist': 30, 'strength': 0.5, 'ground': None})

"""Origami Krallığı doğası: ağaçlar, bambu, çiçekler, nilüfer, dağlar (models/origami_*.py sarmalayıcıları)."""
import math
import random

from mathutils import Matrix, Vector

from origami_ortak import K, TAU, UP, begin, done, lerp, move, rot, smooth  # noqa: F401


def cam():
    """Şemsiye katlı çam: içbükey, iki tonlu pli etekler; katlanmış dört köşe gövde. ≈7.4 m."""
    k = begin(view=(0.7, -1.0, 0.25), dist=2.3)
    k.path([(0, 0, -0.6), (0, 0, 0.5), (0.03, 0, 2.2)], [0.95, 0.55, 0.42], 'kahve')
    tiers = [(1.25, 2.15, 2.5), (2.5, 1.8, 2.3), (3.75, 1.42, 2.05), (4.9, 1.05, 1.75), (5.95, 0.68, 1.45)]
    for i, (z, r, h) in enumerate(tiers):
        n = [11, 10, 9, 8, 7][i]
        with k.at(move(0.02 * i, 0, z) @ rot('Z', 23 * i) @ rot('X', [2, -2, 1.5, -1, 0][i])):
            k.pleats([(r, r * 0.84, -0.12, 0.1), (r * 0.56, r * 0.43, h * 0.3, h * 0.36), (0, 0, h, h)], n, 'cam', 'filiz', 0.035, alt='cam_koyu')
    done(k, 1600, ao=1.0, strength=0.65)


def _branch(k, a, b, w0, w1, bend, slot='kahve'):
    a, b = Vector(a), Vector(b)
    m = a.lerp(b, 0.5) + Vector(bend)
    k.path([a, m, b], [w0, (w0 + w1) / 2, w1], slot)
    return b


def kiraz_uzak():
    kiraz(uzak=True)


def kiraz(on='pembe', on2='kar', koyu='pembe_koyu', uzak=False):
    """Kiraz ağacı: kırık hatlı katlanmış gövde, uçlarda beş yapraklı kâğıt çiçek topları. ≈7.5 m."""
    k = begin(view=(0.6, -1.0, 0.2), dist=2.3, seed=5)
    rnd = random.Random(7)
    k.path([(0, 0, -0.6), (0.05, 0, 0.35), (0.35, 0.05, 1.5), (0.05, -0.1, 2.7)], [1.3, 0.72, 0.56, 0.5], 'kahve')
    top = Vector((0.05, -0.1, 2.65))
    tips = []
    for a, L, z, s in [(15, 2.7, 1.9, 1.5), (80, 2.2, 2.5, 1.35), (150, 2.9, 1.7, 1.5), (215, 2.3, 2.3, 1.3), (285, 2.7, 2.0, 1.45), (330, 1.2, 3.5, 1.5)]:
        d = Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0))
        e = _branch(k, top - UP * 0.15, top + d * L + UP * z, 0.36, 0.12, -d * 0.25 + UP * 0.35)
        tips.append((e, s))
        e2 = e + d * 0.2 - UP * 0.75 + Vector((-d.y, d.x, 0)) * rnd.choice((-1, 1)) * 1.25
        _branch(k, top.lerp(e, 0.6) + UP * 0.2, e2, 0.18, 0.08, UP * 0.2)
        tips.append((e2, s * 0.68))
    for e, s in tips:
        # iç top: koyu, katlı çekirdek (boşluklardan görünür)
        with k.at(move(*e) @ rot('Z', rnd.uniform(0, 90)) @ Matrix.Diagonal((1, 1, 0.8, 1))):
            n = 7
            q = s * 0.66
            k.pleats([(0, 0, -q, -q), (q * 0.8, q * 0.7, -q * 0.6, -q * 0.6), (q, q * 0.88, 0, 0), (q * 0.8, q * 0.7, q * 0.6, q * 0.6), (0, 0, q, q)], n, koyu, koyu, 0.02, ('p', (0, 0, 0)), col=0.88)
            m = round((7 if uzak else 18) * s)
            for i in range(m):
                zz = 1 - 2 * (i + 0.5) / m
                if zz < -0.88:
                    continue
                ph = i * 2.39996 + rnd.uniform(-0.15, 0.15)
                rr = math.sqrt(1 - zz * zz)
                nrm = Vector((rr * math.cos(ph), rr * math.sin(ph), zz))
                fr = nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4()
                with k.at(move(*(nrm * s * rnd.uniform(0.72, 0.86))) @ fr @ rot('Z', rnd.uniform(0, 72))):
                    k.flower(rnd.uniform(0.46, 0.6) * (0.8 + 0.2 * s) * (1.95 if uzak else 1), on2 if rnd.random() < 0.28 else on, single=2 if uzak else 1, cup=0.42, heart='altin' if zz > -0.3 and not uzak else None)
    done(k, 13000, ao=0.9, strength=0.55)


def leaf(k, p, d, L, w, on, arka, t=0.012, droop=0.25, kenar='kenar'):
    """Ortasından katlı mızrak yaprak."""
    p, d = Vector(p), Vector(d).normalized()
    s = d.cross(UP).normalized() if abs(d.z) < 0.98 else Vector((1, 0, 0))
    u = s.cross(d)
    m = p + d * L * 0.4 + u * w * 0.05
    e = p + d * L - UP * L * droop
    k.sheet([p, m + s * w * 0.5 + u * w * 0.22, e, m - s * w * 0.5 + u * w * 0.22, m - u * w * 0.12 - UP * L * droop * 0.12], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)] if t > 0.01 or kenar != 'yok' else [(0, 1, 2), (0, 2, 3)], on, arka, t, kenar=kenar)


def bambu():
    """Bambu öbeği: boğumlu altıgen kâğıt borular, demet demet katlı yapraklar. ≈9.5 m."""
    k = begin(view=(0.6, -1.0, 0.15), dist=2.2)
    rnd = random.Random(3)
    for (x, y, h, w) in [(0, 0, 9.4, 0.3), (0.95, 0.35, 8.0, 0.26), (-0.8, 0.55, 7.2, 0.25), (0.35, -0.85, 6.3, 0.23), (-0.6, -0.6, 5.0, 0.2), (1.5, -0.45, 4.2, 0.18)]:
        lean = Vector((rnd.uniform(-0.09, 0.09), rnd.uniform(-0.09, 0.09), 1))
        n = max(4, round(h / 1.15))
        for i in range(n):
            a = Vector((x, y, -0.4)) + lean * (h * i / n)
            b = Vector((x, y, -0.4)) + lean * (h * (i + 1) / n)
            wi = w * (1 - 0.5 * i / n)
            k.beam(a, a.lerp(b, 0.07), wi * 1.28, 'filiz', wi * 1.28, sides=6)
            k.beam(a.lerp(b, 0.07), b, wi, 'cam' if i % 2 else 'cam', wi * 0.95, sides=6, col=0.9 + 0.08 * (i % 2))
            if i >= n * 0.35:
                for q in range(2 if i < n - 1 else 3):
                    az = rnd.uniform(0, TAU)
                    d = Vector((math.cos(az), math.sin(az), 0.35))
                    tip = b + d * rnd.uniform(0.5, 1.0)
                    k.beam(b, tip, 0.05, 'filiz', 0.03, sides=3)
                    for j in range(4):
                        da = az + (j - 1.5) * 0.62
                        leaf(k, tip, (math.cos(da), math.sin(da), rnd.uniform(-0.25, 0.3)), rnd.uniform(0.95, 1.4), 0.27, 'cam' if j % 2 else 'filiz', 'filiz', droop=0.3, kenar='yok')
    # dipte sürgünler
    for q in range(4):
        a = q * 1.7 + 0.4
        k.pleats([(0.17, 0.13, -0.2, -0.2), (0.12, 0.09, 0.4, 0.4), (0, 0, 0.95, 0.95)], 4, 'filiz', 'washi', 0.01, ('p', (0, 0, 0))) if q == 0 else None
        with k.at(move(math.cos(a) * 1.5, math.sin(a) * 1.3, 0)):
            k.pleats([(0.17, 0.13, -0.2, -0.2), (0.12, 0.09, 0.4, 0.4), (0, 0, 0.95, 0.95)], 4, 'filiz', 'washi', 0.01, ('p', (0, 0, 0)))
    done(k, 6500, ao=0.6, strength=0.45)


def nilufer():
    """Nilüfer öbeği (su yüzeyi z = 0): pli yapraklar, üç sıra katlı taç yapraklı açık çiçek ve bir tomurcuk. ≈3.4 m."""
    k = begin(view=(0.5, -1.0, 0.75), dist=2.3)
    for (x, y, r, a, on) in [(0, 0, 1.05, 30, 'cam'), (1.35, 0.55, 0.72, 160, 'cam_koyu'), (-1.0, 0.95, 0.62, 250, 'cam'), (0.55, -1.25, 0.55, 80, 'cam_koyu')]:
        with k.at(move(x, y, 0.03) @ rot('Z', a)):
            k.pleats([(r, r * 0.95, 0.10 * r + 0.03, 0.02), (r * 0.5, r * 0.5, 0.045, 0.01), (0, 0, 0.0, 0.0)], 9, on, 'pembe_koyu', 0.025, arc=(16, 344), alt=on)

    def lotus(x, y, z, r, rings):
        for (n, cup, L, w, a0, on) in rings:
            for i in range(n):
                with k.at(move(x, y, z) @ rot('Z', a0 + 360 * i / n) @ rot('Y', -cup)):
                    q = L * r
                    V = [(0.04, 0, 0), (q * 0.52, -q * w, q * 0.10), (q, 0, q * 0.16), (q * 0.52, q * w, q * 0.10), (q * 0.55, 0, -q * 0.03)]
                    k.sheet(V, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], on, 'pembe_koyu', 0.014, col=0.96)
    lotus(-0.05, 0.05, 0.12, 0.95, [(8, 8, 1.0, 0.3, 0, 'pembe'), (7, 34, 0.92, 0.3, 20, 'pembe'), (5, 58, 0.8, 0.3, 5, 'kar')])
    k.pleats([(0.15, 0.12, 0.14, 0.14), (0.2, 0.17, 0.36, 0.36), (0, 0, 0.40, 0.40)], 7, 'altin', 'altin', 0.01, ('p', (-0.05, 0.05, 0.2)))
    k.beam((1.0, -0.75, -0.3), (1.05, -0.8, 0.75), 0.07, 'cam', 0.06, sides=5)
    lotus(1.05, -0.8, 0.72, 0.5, [(5, 76, 1.0, 0.33, 0, 'pembe_koyu'), (4, 82, 1.02, 0.3, 30, 'pembe')])
    done(k, 2600, ao=0.35, strength=0.7)


def cicek():
    """Yol kıyısı çiçek öbeği: katlı lale/süsen başları (oyunda örnek rengi alır), uzun katlı yapraklar. ≈1.3 m."""
    k = begin(view=(0.5, -1.0, 0.4), dist=2.2)
    rnd = random.Random(4)
    for i in range(7):
        a = i * 2.4 + 0.3
        r = 0.07 + 0.055 * i
        x, y = math.cos(a) * r, math.sin(a) * r
        h = rnd.uniform(0.75, 1.3) - 0.04 * i
        tip = Vector((x * 2.1, y * 2.1, h))
        k.beam((x, y, -0.25), tip, 0.045, 'cam', 0.032, sides=3)
        with k.at(move(*tip) @ rot('Z', rnd.uniform(0, 360)) @ rot('X', rnd.uniform(-22, 22))):
            s = rnd.uniform(0.2, 0.27)
            for j in range(5):
                with k.at(rot('Z', 72 * j) @ rot('Y', -50)):
                    k.sheet([(0.01, 0, 0), (s * 0.75, -s * 0.42, 0.03), (s * 1.55, 0, -s * 0.12), (s * 0.75, s * 0.42, 0.03), (s * 0.7, 0, -s * 0.2)],
                            [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'kar', 'pembe', 0.012, Vector((0.6, 0, -1)), 'yok', col=0.97)
            k.beam((0, 0, 0.02), (0, 0, s * 1.15), 0.05, 'altin', 0.08, sides=5)
        for q in range(3):
            b = a + rnd.uniform(-1.2, 1.2)
            leaf(k, (x, y, -0.05), (math.cos(b) * 0.55, math.sin(b) * 0.55, 1.0), rnd.uniform(0.65, 1.0), 0.13, ('filiz', 'cam', 'cam_koyu')[q], 'filiz', 0.011, 0.18, 'yok')
    done(k, 2200, ao=0.3, strength=0.75, fade=(0.5, 0.3))


def ot():
    """Kâğıt çimen tutamı: yelpaze gibi açılan katlı şeritler. ≈0.9 m."""
    k = begin(view=(0.5, -1.0, 0.4), dist=2.2)
    rnd = random.Random(9)
    for i in range(13):
        a = i * 2.4
        o = 0.18 + 0.05 * (i % 5)
        leaf(k, (math.cos(a) * 0.12, math.sin(a) * 0.12, -0.15), (math.cos(a) * o * 2, math.sin(a) * o * 2, 1), rnd.uniform(0.6, 1.1), 0.10, ('cam', 'filiz', 'cam_koyu')[i % 3], 'filiz', 0.008, 0.2, 'yok')
    done(k, 500, ao=0.25, strength=0.8, fade=(0.45, 0.35))


def firildak():
    """Yel fırıldağı çiçeği: sap ve dört kanatlı baş. Baş oyunda (0, 1.7) çevresinde döner: z > 0.05 olan köşeler."""
    k = begin(view=(0.45, -1.0, 0.2), dist=2.2)
    k.beam((0, 0.0, -0.3), (0, 0.0, 1.78), 0.055, 'washi', 0.045)
    leaf(k, (0, 0, 0.35), (0.7, 0.02, 0.8), 0.5, 0.16, 'cam', 'filiz', 0.01)
    leaf(k, (0, 0, 0.15), (-0.7, 0.02, 0.8), 0.6, 0.17, 'filiz', 'cam', 0.01)
    with k.at(move(0, -0.08, 1.7) @ rot('X', 90)):
        fan4(k, 0.62, 0.014)
    done(k, 420, ao=0.25, strength=0.5)


def fan4(k, r, t, on='kirmizi', ic='kar'):
    """Kare kâğıttan dört kanatlı fırıldak; XY düzleminde, +Z'ye bakar."""
    with k.at(Matrix.Scale(r, 4)):
        for i in range(4):
            with k.at(rot('Z', 90 * i)):
                k.sheet([(0, 0, 0.0), (1.0, 0, 0.02), (0.74, 0.74, 0.0)], [(0, 1, 2)], ic, on, t / r, col=0.95)
                k.sheet([(1.0, 0, 0.025), (0.74, 0.74, 0.01), (0.60, 0.30, 0.24), (0.05, 0.05, 0.17)], [(0, 1, 2), (0, 2, 3)], on, ic, t / r, col=0.95)
        k.pleats([(0.13, 0.10, 0.15, 0.15), (0, 0, 0.27, 0.27)], 5, 'altin', 'altin', 0.01)


def _peak(k, x, y, r, h, n, seed, slots, cap, snow=0.62, rows=5, t=0.0, sy=1.0):
    """Akordeon katlı dağ: tepeden eteğe inen düzensiz sırt/vadi plileri; üstünde ayrı yaprak kar örtüsü."""
    rnd = random.Random(seed)
    m = 2 * n
    ang = [TAU * (i + rnd.uniform(-0.22, 0.22)) / m for i in range(m)]
    rad = [(rnd.uniform(0.92, 1.18) if i % 2 == 0 else rnd.uniform(0.62, 0.78)) for i in range(m)]
    lean = Vector((rnd.uniform(-0.12, 0.12) * r, rnd.uniform(-0.1, 0.1) * r, 0))

    def P(i, u, lift=0.0):
        # u: 0 etek → 1 tepe; içbükey profil
        q = (1 - u) ** 1.12
        k1 = lerp(rad[i], 1.0, u * 0.35)
        zz = h * (u ** 1.05) + (0.05 * h * math.sin(math.pi * u) if i % 2 == 0 else -0.03 * h * math.sin(math.pi * u))
        return Vector((x + math.cos(ang[i]) * r * q * k1 + lean.x * u, y + math.sin(ang[i]) * r * q * k1 * sy + lean.y * u, zz + lift))
    us = [0, 0.2, 0.42, 0.68]
    V = [P(i, u) for u in us for i in range(m)] + [P(0, 1.0)]
    F, S = [], []
    top = len(V) - 1
    for a in range(len(us)):
        for i in range(m):
            j = (i + 1) % m
            if a == len(us) - 1:
                F.append((a * m + i, a * m + j, top))
                S.append(slots[min(a, len(slots) - 1)])
            else:
                A, B, C, D = a * m + i, a * m + j, (a + 1) * m + j, (a + 1) * m + i
                F += [(A, B, C), (A, C, D)] if i % 2 == 0 else [(A, B, D), (B, C, D)]
                S += [slots[min(a, len(slots) - 1)]] * 2
    for f, s in zip(F, S):
        pts = [V[q] for q in f]
        if (pts[1] - pts[0]).cross(pts[2] - pts[0]).dot(sum(pts, Vector()) / 3 - Vector((x, y, -h))) < 0:
            pts.reverse()
        k.face(pts, s, lambda p: 0.72 + 0.26 * smooth(0, h * 0.75, p.z))
    # kar: tepeden sarkan, ucu zikzak kesilmiş ikinci yaprak
    if cap:
        e = 0.018 * h
        low = [P(i, snow + (rnd.uniform(-0.16, -0.05) if i % 2 == 0 else rnd.uniform(0.02, 0.09)), e) for i in range(m)]
        low = [p + Vector((math.cos(ang[i]), math.sin(ang[i]), 0)) * e for i, p in enumerate(low)]
        apex = P(0, 1.0, e * 1.6)
        for i in range(m):
            j = (i + 1) % m
            k.face([low[i], low[j], apex], cap, 0.97)
            lo = [low[j] - UP * e * 1.6 - (low[j] - apex) * 0.02, low[i] - UP * e * 1.6 - (low[i] - apex) * 0.02]
            k.face([low[j], low[i], lo[1], lo[0]], 'kenar', 0.8)


def dag():
    """Orta plan dağı: üç doruklu akordeon kütle, karlı. ≈52 × 36 × 30 m."""
    k = begin(view=(0.4, -1.0, 0.3), dist=2.2)
    _peak(k, 0, 0, 21, 30, 9, 2, ['cam_koyu', 'mavi', 'mavi', 'lacivert'], 'kar', 0.62, sy=0.85)
    _peak(k, -17, 3, 15, 19, 8, 5, ['cam', 'cam_koyu', 'mavi', 'mavi'], 'kar', 0.72, sy=0.85)
    _peak(k, 16, 4, 13, 14, 7, 8, ['cam', 'cam_koyu', 'cam_koyu', 'mavi'], None, sy=0.85)
    done(k, 1000, ao=6, strength=0.6)


def sira():
    """Ufuk sıradağı: 9 doruk, ≈330 m geniş. Oyunda sis rengine karışır."""
    k = begin(view=(0.1, -1.0, 0.15), dist=1.9)
    rnd = random.Random(21)
    for i, (x, r, h) in enumerate([(-150, 38, 40), (-112, 50, 66), (-66, 44, 50), (-28, 62, 98), (22, 50, 62), (62, 58, 82), (104, 46, 52), (140, 40, 58), (-90, 40, 34)]):
        _peak(k, x, rnd.uniform(-14, 14) - (18 if i == 8 else 0), r, h, 8, 30 + i, ['mor', 'lacivert', 'lacivert', 'lacivert'] if i % 2 else ['cam_koyu', 'mor', 'lacivert', 'lacivert'], 'kar' if h > 45 else None, 0.66, sy=0.6)
    done(k, 2600, ao=14, strength=0.55, ground=None)


def gunes():
    """Güneş yelpazesi: iç içe üç pli rozet, XZ düzleminde -Y'ye bakar; yarıçap 1."""
    k = begin(view=(0.12, -1.0, 0.08), dist=2.3)
    with k.at(rot('X', 90)):
        k.rosette(1.0, 40, 'altin', 'turuncu', 0.035, r0=0.42, t=0.008)
        with k.at(move(0, 0, 0.05)):
            k.rosette(0.72, 32, 'turuncu', 'kirmizi', 0.04, r0=0.3, t=0.008)
        with k.at(move(0, 0, 0.10)):
            k.rosette(0.46, 24, 'kar', 'altin', 0.05, t=0.008)
    done(k, 1400, ao=0.12, strength=0.6, ground=None)


def bulut():
    """Kesme kâğıt bulut: arka arkaya dört yaprak, düz taban, yuvarlak tepeler. ≈30 m."""
    k = begin(view=(0.15, -1.0, 0.1), dist=2.1)
    layers = [(3.0, 'gok', [(-9, 0, 4.2), (-3, 1.5, 6.2), (4.5, 1.0, 5.6), (11, 0, 3.8), (-13.5, -0.5, 2.6)]),
              (1.6, 'washi', [(-6.5, 0, 4.2), (0.5, 1.0, 5.2), (7.5, 0, 3.9), (12, -0.5, 2.4)]),
              (0.2, 'kar', [(-10, 0, 2.6), (-4.5, 0.2, 3.7), (2, 0, 3.2), (6, 0, 2.3)])]
    for y, on, cs in layers:
        x0 = min(c[0] - c[2] for c in cs)
        x1 = max(c[0] + c[2] for c in cs)
        N = 46
        top = []
        for i in range(N + 1):
            x = lerp(x0, x1, i / N)
            z = max([cz + math.sqrt(max(0, r * r - (x - cx) ** 2)) for cx, cz, r in cs if abs(x - cx) <= r] + [0.0])
            top.append((x, z))
        t = 0.3
        for (xa, za), (xb, zb) in zip(top, top[1:]):
            k.face([(xa, y, -0.6), (xb, y, -0.6), (xb, y, zb), (xa, y, za)], on, lambda p: 0.8 + 0.18 * smooth(-1, 6, p.z))
            k.face([(xb, y + t, -0.6), (xa, y + t, -0.6), (xa, y + t, za), (xb, y + t, zb)], on, 0.8)
            k.face([(xa, y, za), (xb, y, zb), (xb, y + t, zb), (xa, y + t, za)], 'kenar', 1.0)
            k.face([(xb, y, -0.6), (xa, y, -0.6), (xa, y + t, -0.6), (xb, y + t, -0.6)], 'kenar', 0.75)
    done(k, 1300, ao=1.6, strength=0.6, ground=None)

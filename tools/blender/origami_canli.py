"""Origami Krallığı canlıları ve hareketlileri (models/origami_*.py sarmalayıcıları). Hepsi -Y'ye (oyunda +Z) bakar."""
import math

from mathutils import Matrix, Vector

from origami_ortak import K, TAU, UP, begin, done, lerp, move, rot, smooth  # noqa: F401


def turna():
    """Uçan turna; kanat çırpışı oyunda |x| ile. Açıklık ≈5.4 m."""
    k = begin(view=(0.6, -1.0, 0.5), dist=2.2)
    k.crane(1.0, 'kar', 'pembe', wing=10, neck='kar', t=0.025)
    k.solid([(0, -1.62, 1.55), (0.07, -1.75, 1.45), (-0.07, -1.75, 1.45), (0, -1.9, 1.42), (0, -1.74, 1.38)], [(0, 1, 3), (0, 3, 2), (1, 4, 3), (4, 2, 3), (0, 2, 4), (0, 4, 1)], 'kirmizi')
    done(k, 260, ao=0.5, strength=0.5, ground=None)


def fener():
    """Yükselen kâğıt fener; orijin ortada, ≈1.5 m."""
    k = begin(view=(0.6, -1.0, 0.3), dist=2.2)
    k.lantern((0, 0, 0.65), 0.55, 1.3, n=10)
    done(k, 700, ao=0.3, strength=0.4, ground=None)


def _loft(k, rings, slots, tip=True):
    """rings: her halka aynı sayıda nokta; slots(i, j) → yuva. Uçlar kapanır."""
    V, F, S = [], [], []
    n = len(rings[0])
    for r in rings:
        V += [Vector(p) for p in r]
    for i in range(len(rings) - 1):
        for j in range(n):
            F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
            S.append(slots(i, j))
    F += [tuple(range(n)), tuple(range((len(rings) - 1) * n, len(rings) * n))]
    S += [slots(0, 0), slots(len(rings) - 2, 0)]
    k.solid(V, F, S)


def balik():
    """Katlanmış koi; boy ≈1.9 m. Kuyruk dalgası oyunda."""
    k = begin(view=(0.8, -0.8, 0.6), dist=2.2)
    ys = [(-0.85, 0.05, 0.05), (-0.6, 0.2, 0.18), (-0.15, 0.27, 0.27), (0.3, 0.17, 0.19), (0.62, 0.06, 0.09)]
    rings = [[(0, y, h), (w, y, 0.02), (0, y, -h * 0.85), (-w, y, 0.02)] for y, w, h in ys]
    pat = [['kirmizi', 'kar'], ['kar', 'kar'], ['kirmizi', 'kar'], ['kar', 'kar']]
    _loft(k, rings, lambda i, j: pat[i][0] if j in (0, 3) else pat[i][1])
    k.sheet([(0, 0.58, 0.03), (0, 0.86, 0.0), (0, 1.12, 0.38), (0, 1.1, -0.34)], [(0, 2, 1), (0, 1, 3)], 'kirmizi', 'kar', 0.02, Vector((1, 0, 0)))
    k.sheet([(0, -0.35, 0.22), (0.02, 0.05, 0.46), (0, 0.28, 0.17), (0.02, 0.0, 0.2)], [(0, 1, 3), (1, 2, 3)], 'kirmizi', 'kirmizi', 0.02, Vector((1, 0, 0)))
    for s in (-1, 1):
        k.sheet([(s * 0.2, -0.42, -0.02), (s * 0.2, -0.18, -0.03), (s * 0.55, 0.0, -0.16), (s * 0.5, -0.24, -0.08)], [(0, 1, 3), (1, 2, 3)], 'kar', 'pembe', 0.016)
        k.beam((s * 0.13, -0.63, 0.07), (s * 0.2, -0.63, 0.08), 0.07, 'murekkep', 0.05, sides=5)
    done(k, 260, ao=0.3, strength=0.4, ground=None)


def kayik():
    """Klasik kâğıt gemi; su z = 0, boy 5.4 m, pruvada fener."""
    k = begin(view=(0.9, -0.9, 0.45), dist=2.2)
    for s in (-1, 1):
        V = [(0, -2.7, 1.35), (0, -1.25, -0.25), (0, 1.25, -0.25), (0, 2.7, 1.35), (s * 1.0, 0, 0.8), (s * 0.55, 0, -0.18)]
        k.sheet(V, [(0, 1, 4), (1, 5, 4), (1, 2, 5), (2, 4, 5), (2, 3, 4)], 'kar', 'gok', 0.05, Vector((s, 0, -0.2)))
        k.sheet([(0, -1.5, 0.45), (0, 1.5, 0.45), (0, 0, 2.35), (s * 0.42, 0, 0.55)], [(0, 3, 2), (3, 1, 2)], 'kar', 'kar', 0.05, Vector((s, 0, 0)))
        k.sheet([(s * 0.02, -2.72, 1.36), (s * 1.03, 0, 0.82), (s * 1.0, 0, 0.62), (s * 0.03, -2.55, 1.14)], [(0, 1, 2, 3)], 'kirmizi', 'kirmizi', 0.02, Vector((s, 0, 0)))
        k.sheet([(s * 0.02, 2.72, 1.36), (s * 1.03, 0, 0.82), (s * 1.0, 0, 0.62), (s * 0.03, 2.55, 1.14)], [(0, 1, 2, 3)], 'kirmizi', 'kirmizi', 0.02, Vector((s, 0, 0)))
    k.beam((0, -2.2, 0.9), (0, -2.75, 2.5), 0.09, 'kahve', 0.06)
    k.beam((0, -2.75, 2.48), (0, -3.15, 2.42), 0.07, 'kahve', 0.05)
    k.lantern((0, -3.1, 2.42), 0.28, 0.72)
    k.beam((0, 0, 2.2), (0, 0, 3.1), 0.06, 'kahve', 0.04)
    k.sheet([(0, 0.0, 3.08), (0, 0.0, 2.6), (0.06, 0.5, 2.9), (-0.02, 0.95, 2.84)], [(0, 1, 2), (0, 2, 3), (1, 3, 2)], 'kirmizi', 'kirmizi', 0.02, Vector((1, 0, 0)))
    done(k, 1000, ao=0.5, strength=0.16, ground=None)


def tilki():
    """Koşan katlanmış tilki; omuz ≈1.1 m, boy ≈2.9 m. Bacaklar oyunda salınır (y < 0.62)."""
    k = begin(view=(0.9, -0.8, 0.35), dist=2.2)
    T, W, D = 'turuncu', 'kar', 'murekkep'
    # gövde: göğüs beyaz, sırtı keskin katlı
    ys = [(-0.72, 0.13, 1.12, 0.78), (-0.45, 0.25, 1.2, 0.62), (0.15, 0.2, 1.1, 0.72), (0.62, 0.24, 1.12, 0.66), (0.85, 0.08, 1.0, 0.86)]
    rings = [[(0, y, zt), (w, y, lerp(zb, zt, 0.62)), (w * 0.55, y, zb), (-w * 0.55, y, zb), (-w, y, lerp(zb, zt, 0.62))] for y, w, zt, zb in ys]
    _loft(k, rings, lambda i, j: W if j == 2 and i < 2 else T)
    # boyun ve üçgen baş
    k.path([(0, -0.55, 0.98), (0, -0.85, 1.3)], [0.42, 0.3], T, flat=1.2)
    H = [(0, -0.72, 1.56), (0.27, -0.86, 1.4), (-0.27, -0.86, 1.4), (0, -1.42, 1.22), (0, -0.95, 1.12), (0, -1.02, 1.5)]
    k.solid(H, [(0, 1, 5), (0, 5, 2), (5, 1, 3), (5, 3, 2), (1, 4, 3), (4, 2, 3), (0, 4, 1), (0, 2, 4)], [T, T, T, T, W, W, T, T])
    k.beam((0, -1.38, 1.24), (0, -1.47, 1.2), 0.1, D, 0.05)
    for s in (-1, 1):
        k.solid([(s * 0.07, -0.84, 1.48), (s * 0.27, -0.84, 1.42), (s * 0.17, -0.7, 1.46), (s * 0.21, -0.8, 1.86)], [(0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)], [T, T, T, T])
        k.solid([(s * 0.105, -0.853, 1.5), (s * 0.235, -0.853, 1.46), (s * 0.198, -0.822, 1.74)], [(0, 1, 2)], W)
        k.beam((s * 0.125, -1.03, 1.375), (s * 0.15, -1.08, 1.375), 0.065, D, 0.05, sides=5)
        for (y, lean) in ((-0.48, -0.2), (0.62, 0.22)):
            k.path([(s * 0.17, y, 0.86), (s * 0.19, y + lean * 0.35, 0.48), (s * 0.19, y + lean, 0.16)], [0.27, 0.15, 0.11], T)
            k.path([(s * 0.19, y + lean * 0.95, 0.2), (s * 0.19, y + lean * 1.05, 0.04), (s * 0.19, y + lean * 1.05 - 0.14, 0.02)], [0.12, 0.12, 0.05], D)
    # kabarık kuyruk: iki katlı büyük yaprak, ucu beyaz
    ts = [(0.78, 0.05, 0.98), (1.15, 0.2, 1.12), (1.6, 0.25, 1.28), (1.85, 0.2, 1.36), (2.25, 0.01, 1.42)]
    rings = [[(0, y, z + w * 0.8), (w, y, z), (0, y, z - w * 0.7), (-w, y, z)] for y, w, z in ts]
    _loft(k, rings, lambda i, j: W if i >= 2 else T)
    done(k, 420, ao=0.5, strength=0.55)


# --------------------------------------------------------------------------- ejderha
def ejder_bas():
    """Ejderha başı: kama burun, açık çene, boynuzlar, yelpaze yele. -Y'ye bakar; ≈7 m."""
    k = begin(view=(0.9, -1.0, 0.35), dist=2.1)
    R, A, W = 'kirmizi', 'altin', 'kar'
    # kafatası: üstten bakınca ok ucu
    ys = [(2.2, 1.35, 1.2, -0.7), (0.7, 1.85, 1.65, -0.8), (-1.0, 1.35, 1.25, -0.35), (-2.6, 0.95, 0.95, -0.15), (-3.7, 0.72, 0.8, 0.0)]
    rings = [[(0, y, zt), (w * 0.62, y, zt * 0.92), (w, y, lerp(zb, zt, 0.45)), (w * 0.7, y, zb), (-w * 0.7, y, zb), (-w, y, lerp(zb, zt, 0.45)), (-w * 0.62, y, zt * 0.92)] for y, w, zt, zb in ys]
    _loft(k, rings, lambda i, j: A if j == 3 else ('kirmizi_koyu' if j in (2, 4) else R))
    k.solid([(-0.55, -3.6, 0.8), (0.55, -3.6, 0.8), (0.3, -4.0, 1.25), (-0.3, -4.0, 1.25), (0, -4.15, 0.6)], [(0, 1, 2, 3), (1, 4, 2), (4, 0, 3), (2, 4, 3), (0, 4, 1)], A)
    # alt çene
    ys = [(1.6, 1.1, -0.75, -1.35), (-0.6, 0.95, -1.1, -1.75), (-3.0, 0.55, -1.75, -2.15)]
    rings = [[(w, y, zt), (w * 0.7, y, zb), (-w * 0.7, y, zb), (-w, y, zt)] for y, w, zt, zb in ys]
    _loft(k, rings, lambda i, j: 'kirmizi_koyu' if j == 3 else A)
    for s in (-1, 1):
        for i in range(5):                                         # katlanmış dişler
            y = -3.4 + i * 0.62
            q = lerp(0.62, 1.0, i / 4)
            k.beam((s * q, y, 0.02 - i * 0.05), (s * q * 0.95, y - 0.08, -0.62 - i * 0.02), 0.3, W, 0.0, sides=3)
            if i < 4:
                k.beam((s * lerp(0.48, 0.8, i / 3), y + 0.3, -1.68 + i * 0.15), (s * lerp(0.46, 0.78, i / 3), y + 0.2, -1.2 + i * 0.13), 0.24, W, 0.0, sides=3)
        # kaş, göz, burun deliği
        k.sheet([(s * 1.0, 0.7, 1.5), (s * 1.95, 0.2, 1.75), (s * 1.25, -1.5, 1.15), (s * 0.85, -0.6, 1.42)], [(0, 1, 3), (1, 2, 3)], A, 'kirmizi', 0.08)
        k.solid([(s * 1.15, -1.15, 0.72), (s * 1.62, -0.05, 0.85), (s * 1.35, -0.25, 1.3), (s * 1.0, -0.5, 0.9)], [(0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)], 'isik')
        k.beam((s * 0.45, -3.72, 0.95), (s * 0.55, -3.95, 0.98), 0.24, 'murekkep', 0.12, sides=5)
        # boynuz: kırık hatlı, bir çatallı
        k.path([(s * 0.85, 1.2, 1.4), (s * 1.35, 2.4, 2.6), (s * 1.25, 3.7, 3.3), (s * 1.7, 4.9, 4.4)], [0.62, 0.44, 0.3, 0.0], A)
        k.path([(s * 1.32, 2.6, 2.7), (s * 2.0, 3.0, 3.5), (s * 2.1, 3.6, 4.1)], [0.34, 0.22, 0.0], A)
        # bıyık şeridi
        k.path([(s * 0.75, -3.4, 0.45), (s * 2.0, -3.9, 0.1), (s * 2.9, -2.6, -0.7), (s * 3.6, -0.6, -0.4), (s * 4.3, 1.0, -1.0)], [0.22, 0.17, 0.13, 0.09, 0.0], W)
    # yele: baş arkasında iki kat pli yelpaze yaka
    for (y, r, n, on, alt) in ((2.5, 3.6, 15, A, 'turuncu'), (1.9, 2.75, 13, R, 'kirmizi_koyu')):
        with k.at(move(0, y, 0.25) @ rot('X', 80)):
            k.rosette(r, n, on, alt, 0.09, r0=1.0, t=0.07, arc=(-35, 215))
    done(k, 2300, ao=1.2, strength=0.65, ground=None)


def ejder_govde():
    """Gövde halkası: körük kesiti, sırtta üçgen yelpaze, yanlarda pul katları. Uzunluk 4.6 m (Y), iki ucu birbirine geçer."""
    k = begin(view=(1.0, -0.7, 0.4), dist=2.2)
    A = [90, 35, -20, -62, -118, -160, 145]
    ring = lambda y, r: [(math.cos(math.radians(a)) * r, y, math.sin(math.radians(a)) * r * (0.95 if a > -30 or a > 100 else 0.85)) for a in A]
    ys = [(-2.35, 1.12), (-1.2, 1.62), (-0.05, 1.3), (1.1, 1.62), (2.35, 1.12)]
    _loft(k, [ring(y, r) for y, r in ys], lambda i, j: 'altin' if j == 3 else ('turuncu' if j in (2, 4) else ('kirmizi' if i % 2 == 0 else 'kirmizi_koyu')))
    for y in (-1.2, 1.1):
        k.sheet([(0, y - 1.0, 1.2), (0.05, y + 0.1, 1.45), (0, y + 1.1, 1.25), (0, y + 1.25, 2.9), (0, y + 0.35, 2.3)], [(0, 1, 4), (1, 3, 4), (1, 2, 3)], 'altin', 'turuncu', 0.07, Vector((1, 0, 0)))
        for s in (-1, 1):
            k.sheet([(s * 1.35, y - 0.6, 0.45), (s * 1.35, y - 0.6, -0.35), (s * 2.05, y + 1.1, 0.0), (s * 1.72, y + 0.1, 0.12)], [(0, 2, 3), (3, 2, 1), (0, 3, 1)], 'turuncu', 'altin', 0.05, Vector((s, 0, 0.2)))
    done(k, 420, ao=1.0, strength=0.6, ground=None)


def ejder_kanat():
    """İki kanat tek modelde: kemik çubuklar arasında pli yelpaze zar. Açıklık ≈30 m; çırpış oyunda |x| ile."""
    k = begin(view=(0.5, -1.0, 0.7), dist=2.1)
    for s in (-1, 1):
        root = Vector((s * 1.2, -0.6, 0.6))
        wrist = Vector((s * 5.4, -3.2, 2.0))
        n = 13
        tips = []
        for i in range(n):
            u = i / (n - 1)
            a = math.radians(lerp(-16, -128, u))
            r = lerp(11.0, 6.0, u ** 0.8) * (1.0 if i % 2 == 0 else 0.84)
            tips.append(wrist + Vector((s * math.cos(a) * r, -math.sin(a) * r, (0.35 if i % 2 == 0 else -0.35) - 0.5 * u)))
        V = [wrist] + tips
        k.sheet(V, [(0, i + 1, i + 2) for i in range(n - 1)], ['altin' if i % 4 < 2 else 'turuncu' for i in range(n - 1)], 'kirmizi', 0.08)
        k.sheet([root, wrist, tips[-1], Vector((s * 1.1, 3.4, 0.4)), (root + tips[-1]) / 2 + UP * 0.4], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 'kirmizi', 'altin', 0.08)
        k.path([root, wrist, tips[0]], [0.7, 0.5, 0.0], 'kirmizi_koyu')
        for i in range(2, n, 2):
            k.path([wrist + UP * 0.05, tips[i] + UP * 0.03], [0.3, 0.0], 'kirmizi_koyu')
        k.beam(wrist, wrist + Vector((s * 0.5, -1.5, 0.5)), 0.4, 'kar', 0.0)
    done(k, 900, ao=1.5, strength=0.5, ground=None)


def ejder_kuyruk():
    """Kuyruk: incelen körük ve üç yelpaze yaprak. +Y arkaya uzanır, ≈9 m."""
    k = begin(view=(1.0, -0.7, 0.5), dist=2.1)
    A = [90, 20, -50, -130, 160]
    ring = lambda y, r: [(math.cos(math.radians(a)) * r, y, math.sin(math.radians(a)) * r) for a in A]
    ys = [(-2.3, 1.2), (-1.0, 1.35), (0.2, 0.95), (1.4, 1.0), (2.6, 0.62), (3.8, 0.6), (5.0, 0.25)]
    _loft(k, [ring(y, r) for y, r in ys], lambda i, j: 'altin' if j == 2 else ('kirmizi' if i % 2 == 0 else 'kirmizi_koyu'))
    with k.at(move(0, 4.4, 0) @ rot('Z', 90)):
        k.rosette(4.6, 7, 'altin', 'turuncu', 0.06, r0=0.3, t=0.07, arc=(-42, 42))
    with k.at(move(0, 4.2, 0) @ rot('Z', 90) @ rot('X', 90)):
        k.rosette(3.8, 6, 'kirmizi', 'kirmizi_koyu', 0.06, r0=0.3, t=0.07, arc=(-34, 34))
    done(k, 500, ao=1.0, strength=0.5, ground=None)

"""Origami Krallığı yapıları: yelpaze kemer, turna kapısı, saray, kule, köy, köprü, değirmen (models/origami_*.py)."""
import math
import random

from mathutils import Matrix, Vector

from origami_ortak import K, TAU, UP, begin, done, lerp, move, rot, smooth  # noqa: F401

STAND = rot('X', 90)             # XY düzlemindeki rozeti ayağa kaldırır: +Z → -Y (trene bakar)


def kemer():
    """Rayın üstünde üç katmanlı yelpaze kemer (iç yarıçap 13.2 m, merkez z = 1.5). Turna dizileri ayrı modeldir."""
    k = begin(view=(0.45, -1.0, 0.22), dist=2.2)
    with k.at(move(0, 0, 1.5)):
        for y, r0, r1, n, on, alt, d in [(1.5, 15.2, 20.4, 23, 'lacivert', 'mavi', 0.62), (0.2, 14.0, 17.6, 27, 'kirmizi', 'washi', 0.5), (-0.9, 13.2, 14.7, 33, 'altin', 'altin', 0.3)]:
            with k.at(move(0, y, 0) @ STAND):
                k.pleats([(r1, r1 - 0.28, d, -d), (r0, r0 + 0.12, d * 0.7, -d * 0.7)], n, on, 'washi', 0.09, arc=(-9, 189), alt=alt)
        # tepe: iç içe iki rozet ve önünde uçan turna
        with k.at(move(0, -1.4, 17.4) @ STAND):
            k.rosette(3.5, 18, 'washi', 'kar', 0.10, t=0.06)
            with k.at(move(0, 0, 0.5)):
                k.rosette(2.35, 14, 'kirmizi', 'kirmizi_koyu', 0.10, t=0.06)
        with k.at(move(0, -2.7, 17.1)):
            k.crane(0.95, 'kar', 'altin', wing=30, t=0.05)
    # ayaklar: katlanmış kaideler ve fenerler
    for sx in (-1, 1):
        x = sx * 16.4
        k.box((x, 0.3, 0.1), (7.4, 4.6, 2.2), 'lacivert', taper=0.9)
        k.box((x, 0.3, 1.45), (6.2, 3.7, 0.5), 'washi', taper=0.92)
        with k.at(move(x, -2.05, 0.25) @ rot('X', 96)):
            k.rosette(1.0, 10, 'altin', 'kirmizi', 0.1, t=0.04)
        for dx in (-2.6, 2.6):
            k.beam((x + dx, -2.9, -0.8), (x + dx, -2.9, 3.6), 0.26, 'murekkep', 0.18)
            k.beam((x + dx, -2.9, 3.55), (x + dx, -3.9, 3.75), 0.14, 'murekkep', 0.1)
            k.lantern((x + dx, -3.75, 3.6), 0.5, 1.25)
    done(k, 6500, ao=2.2, strength=0.75, fade=(3.0, 0.15))


def _bay(k, a, b, z0, z1, n=2, m=3, sill=0.24, slot='murekkep', w=0.07):
    """a→b duvar açıklığı: ışıklı kâğıt pano, kafes çıtalar, altta katlı süpürgelik. Dışa bakan yön: a→b'nin sağı."""
    a, b = Vector((*a, 0)), Vector((*b, 0))
    d = (b - a).normalized()
    o = Vector((d.y, -d.x, 0))
    zs = lerp(z0, z1, sill)
    q = lambda t, z, e=0.0: a.lerp(b, t) + UP * z + o * e
    k.face([q(0, zs), q(1, zs), q(1, z1), q(0, z1)], 'isik', lambda p: 0.68 + 0.3 * (1 - abs((p.z - zs) / (z1 - zs) - 0.45)))
    k.sheet([q(0, z0, 0.03), q(0.5, z0, 0.10), q(1, z0, 0.03), q(1, zs, 0.03), q(0.5, zs, 0.10), q(0, zs, 0.03)], [(0, 1, 4, 5), (1, 2, 3, 4)], 'washi', 'washi', 0.03, o)
    L = (b - a).length
    for i in range(1, n + 1):
        k.beam(q(i / (n + 1), zs, 0.03), q(i / (n + 1), z1, 0.03), w, slot)
    for i in range(0, m + 1):
        z = lerp(zs, z1, i / m)
        k.beam(q(0, z, 0.04), q(1, z, 0.04), w * (1.7 if i in (0, m) else 1.0), slot)
    return L


def _hall(k, wx, wy, z0, z1, nx, ny, post='kirmizi', pw=0.32, n=2, m=3, core=True):
    """Dikdörtgen gövde: köşe ve ara dikmeler, aralarında ışıklı panolar."""
    C = [(-wx, -wy), (wx, -wy), (wx, wy), (-wx, wy)]
    k.box((0, 0, z1 + 0.09), (2 * wx + 0.7, 2 * wy + 0.7, 0.16), 'washi')   # tavan: saçak altından içi görünmez
    for s in range(4):
        a, b = Vector(C[s]), Vector(C[(s + 1) % 4])
        c = nx if s % 2 == 0 else ny
        for i in range(c):
            p, q = a.lerp(b, i / c), a.lerp(b, (i + 1) / c)
            _bay(k, p, q, z0, z1, n, m)
            k.beam((p.x, p.y, z0 - 0.05), (p.x, p.y, z1 + 0.1), pw, post, sides=6)


def _railing(k, wx, wy, z, h=0.7, on='kirmizi', step=0.7):
    """Zikzak katlı kâğıt korkuluk."""
    C = [(-wx, -wy), (wx, -wy), (wx, wy), (-wx, wy)]
    P = []
    for s in range(4):
        a, b = Vector(C[s]), Vector(C[(s + 1) % 4])
        n = max(2, 2 * round((b - a).length / step / 2))
        P += [(a.lerp(b, i / n), i % 2) for i in range(n)]
    V, F = [], []
    for p, odd in P:
        k2 = 0.93 if odd else 1.0
        V += [(p.x * k2, p.y * k2, z), (p.x * k2, p.y * k2, z + h * (0.86 if odd else 1.0))]
    n = len(P)
    for i in range(n):
        j = (i + 1) % n
        F.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    k.sheet(V, F, on, 'washi', 0.05, ('p', (0, 0, z)))


def _steps(k, x, y, z1, w, n=6, depth=0.42, slot='washi'):
    """Akordeon merdiven: yerden z1'e, -Y yönüne iner."""
    V, F = [], []
    r = (z1 + 0.6) / n
    for i in range(n + 1):
        for (yy, zz) in ((y - i * depth, z1 - i * r), (y - (i + 1) * depth, z1 - i * r)) if i < n else ((y - n * depth, z1 - n * r),):
            V += [(x - w / 2, yy, zz), (x + w / 2, yy, zz)]
    F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(V) // 2 - 1)]
    k.sheet(V, F, slot, 'washi', 0.08, Vector((0, -1, 1)))
    for sx in (-1, 1):
        k.path([(x + sx * (w / 2 + 0.15), y + 0.1, z1 + 0.25), (x + sx * (w / 2 + 0.15), y - n * depth, z1 - n * r + 0.4), (x + sx * (w / 2 + 0.15), y - n * depth - 0.5, -0.8)], [0.34, 0.34, 0.34], 'kirmizi')


def _finial(k, z, s=1.0):
    """Tepe süsü: iğne üstünde küçülen pli rozetler."""
    k.beam((0, 0, z - 0.4), (0, 0, z + 3.6 * s), 0.16 * s, 'altin', 0.05)
    for i, r in enumerate((0.75, 0.62, 0.5, 0.38)):
        with k.at(move(0, 0, z + (0.35 + 0.62 * i) * s)):
            k.pleats([(r * s, r * s * 0.86, 0, 0.05), (0.06, 0.06, 0.26 * s, 0.26 * s)], 9, 'altin', 'kirmizi', 0.025)
    with k.at(move(0, 0, z + 3.3 * s)):
        k.solid([(0.2, 0, 0), (0, 0.2, 0), (-0.2, 0, 0), (0, -0.2, 0), (0, 0, 0.45), (0, 0, -0.3)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)], 'altin')


def kule():
    """Beş katlı kâğıt kule. Taban 12 m, yükseklik ≈29 m."""
    k = begin(view=(0.6, -1.0, 0.12), dist=2.25)
    k.box((0, 0, -0.5), (12.4, 12.4, 3.0), 'lacivert', taper=0.94)
    k.box((0, 0, 1.2), (10.6, 10.6, 0.5), 'washi', taper=0.96)
    _railing(k, 5.0, 5.0, 1.42, 0.75)
    _steps(k, 0, -5.3, 1.42, 2.6)
    z, w = 1.45, 3.7
    roofs = ['lacivert', 'cam', 'lacivert', 'cam', 'kirmizi']
    for i in range(5):
        h = 2.7 - 0.12 * i
        _hall(k, w, w, z, z + h, 3, 3, pw=0.34 - 0.03 * i, n=2 if i < 2 else 1, m=3 if i < 3 else 2)
        ew = w + 2.2 - 0.16 * i
        # saçak altı: ters pli destek
        k.pleats([(w * 1.36, w * 1.2, z + h + 0.25, z + h + 0.05), (w * 1.22, w * 1.18, z + h - 0.35, z + h - 0.35)], 16, 'altin', 'washi', 0.04, ('p', (0, 0, z + h)))
        last = i == 4
        nw = w * 0.84
        rh = 2.9 if last else 1.35
        k.roof(ew, ew, 0.12 if last else nw + 0.15, 0.12 if last else nw + 0.15, z + h + 0.1, rh, roofs[i], 'washi', step=0.62, amp=0.1, lift=0.75, flare=0.5, t=0.09)
        for sx in (-1, 1):
            for sy in (-1, 1):
                k.lantern((sx * (ew + 0.42), sy * (ew + 0.42), z + h + 0.62), 0.24, 0.62, n=6, cord=0.12)
        z += h + 0.1 + rh
        w = nw
        if not last:
            k.box((0, 0, z - 0.02), (2 * w + 0.9, 2 * w + 0.9, 0.16), 'washi')
            _railing(k, w + 0.42, w + 0.42, z + 0.04, 0.5, step=0.55)
            z += 0.06
    _finial(k, z, 1.0)
    done(k, 23000, ao=1.4, strength=0.8, fade=(2.0, 0.2))


def saray():
    """Kâğıt saray: iki katlı ana salon, yelpaze alınlıklı giriş, iki yanda kuleli kanatlar. ≈30 × 13 × 17 m."""
    k = begin(view=(0.5, -1.0, 0.25), dist=2.0)
    k.box((0, 0.4, -0.7), (31, 15, 3.4), 'lacivert', taper=0.965)
    k.box((0, 0.4, 1.2), (29, 13.4, 0.45), 'washi', taper=0.985)
    _railing(k, 14.0, 6.2, 1.4, 0.7, step=0.8)
    _steps(k, 0, -6.2, 1.4, 5.0, n=6, depth=0.5)
    z = 1.42
    _hall(k, 7.0, 4.2, z, z + 3.6, 6, 3, pw=0.42, n=2, m=4)
    k.roof(9.6, 6.6, 5.3, 2.9, z + 3.65, 2.3, 'cam', 'washi', step=0.62, amp=0.12, lift=0.95, flare=0.6, t=0.1)
    z2 = z + 5.9
    k.box((0, 0, z2 + 0.02), (11.6, 6.8, 0.2), 'washi')
    _railing(k, 5.6, 3.2, z2 + 0.1, 0.55, step=0.6)
    _hall(k, 4.7, 2.5, z2, z2 + 2.7, 4, 2, pw=0.36, n=2, m=3)
    k.roof(7.0, 4.8, 4.0, 0.14, z2 + 2.75, 3.1, 'lacivert', 'washi', step=0.6, amp=0.12, lift=0.95, flare=0.6, t=0.1)
    rz = z2 + 5.85
    k.beam((-4.4, 0, rz), (4.4, 0, rz), 0.42, 'altin')
    for sx in (-1, 1):                                           # mahya uçları: yukarı kıvrılan turna boynu
        k.path([(sx * 4.2, 0, rz), (sx * 4.9, 0, rz + 0.55), (sx * 4.75, 0, rz + 1.5), (sx * 5.5, 0, rz + 1.25)], [0.5, 0.36, 0.22, 0.0], 'altin')
    with k.at(move(0, 0, rz + 0.6)):
        k.crane(0.9, 'kar', 'kirmizi', wing=34, t=0.05)
    # giriş: iki direk üstünde yarım yelpaze alınlık
    for sx in (-1, 1):
        k.beam((sx * 2.6, -7.0, 0.4), (sx * 2.6, -7.0, 5.0), 0.44, 'kirmizi', sides=6)
        k.beam((sx * 2.6, -7.0, 4.75), (sx * 2.6, -4.2, 4.75), 0.3, 'kirmizi')
        k.lantern((sx * 1.75, -7.1, 4.55), 0.42, 1.1)
    k.beam((-3.3, -7.0, 4.8), (3.3, -7.0, 4.8), 0.36, 'murekkep')
    with k.at(move(0, -7.05, 4.95) @ STAND):
        k.rosette(3.3, 13, 'kirmizi', 'washi', 0.07, r0=0.8, t=0.07, arc=(0, 180))
        with k.at(move(0, 0, 0.3)):
            k.rosette(1.7, 9, 'altin', 'altin', 0.08, t=0.06, arc=(0, 180))
    k.sheet([(-3.4, -7.0, 4.95), (3.4, -7.0, 4.95), (0, -7.0, 8.2), (-3.4, -4.0, 4.95), (3.4, -4.0, 4.95), (0, -4.0, 8.2)], [(0, 2, 5, 3), (2, 1, 4, 5)], 'cam', 'washi', 0.08)
    # kanatlar
    for sx in (-1, 1):
        with k.at(move(sx * 10.9, 0.6, 0)):
            _hall(k, 2.3, 2.3, z, z + 3.1, 2, 2, pw=0.34, n=2, m=3)
            k.roof(3.9, 3.9, 1.9, 1.9, z + 3.15, 1.4, 'lacivert', 'washi', step=0.6, amp=0.1, lift=0.7, flare=0.45, t=0.09)
            _hall(k, 1.6, 1.6, z + 4.55, z + 6.6, 1, 1, pw=0.28, n=2, m=3)
            k.roof(3.1, 3.1, 0.12, 0.12, z + 6.65, 2.3, 'cam', 'washi', step=0.55, amp=0.1, lift=0.7, flare=0.45, t=0.09)
            _finial(k, z + 8.9, 0.6)
        x0, x1 = sorted((sx * 7.0, sx * 8.6))
        _bay(k, (x0, -1.0), (x1, -1.0), z, z + 2.6, 1, 3)
        _bay(k, (x1, 2.2), (x0, 2.2), z, z + 2.6, 1, 3)
        k.sheet([(x0 - 0.3, -1.7, z + 2.6), (x1 + 0.3, -1.7, z + 2.6), (x1 + 0.3, 0.6, z + 3.5), (x0 - 0.3, 0.6, z + 3.5), (x1 + 0.3, 2.9, z + 2.6), (x0 - 0.3, 2.9, z + 2.6)], [(0, 1, 2, 3), (3, 2, 4, 5)], 'cam', 'washi', 0.08)
        with k.at(move(sx * 5.6, -5.4, 2.25) @ rot('Z', sx * 25)):  # bahçede oturan turnalar
            k.crane(0.95, 'kar', 'altin', wing=48, t=0.04)
    done(k, 26000, ao=1.6, strength=0.8, fade=(2.0, 0.2))


def _gable(k, wx, wy, z0, h, on, step=0.5, amp=0.09, over=0.6, sag=0.18, t=0.09):
    """Beşik çatı: mahya X boyunca, pliler mahyadan saçağa iner."""
    m = 2 * round((wx + over) / step)
    V, F = [], []
    rows = [(-(wy + 0.9), z0 - 0.45), (-wy * 0.5, z0 + h * 0.5 - sag), (0, z0 + h), (wy * 0.5, z0 + h * 0.5 - sag), (wy + 0.9, z0 - 0.45)]
    for (y, z) in rows:
        for j in range(m + 1):
            x = lerp(-(wx + over), wx + over, j / m)
            c = abs(2 * j / m - 1) ** 4
            V.append((x, y, z + (amp if j % 2 else -amp) + 0.28 * c))
    for i in range(4):
        for j in range(m):
            a, b, c, d = i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j
            F += [(a, b, c), (a, c, d)] if j % 2 else [(a, b, d), (b, c, d)]
    k.sheet(V, F, on, 'washi', t)
    k.path([(-(wx + over + 0.35), 0, z0 + h + 0.55), (-(wx + over) * 0.7, 0, z0 + h + 0.16), ((wx + over) * 0.7, 0, z0 + h + 0.16), (wx + over + 0.35, 0, z0 + h + 0.55)], [0.1, 0.34, 0.34, 0.1], 'altin')


def _house(k, wx, wy, h, rh, roof, nx=3, ny=2, wall='washi'):
    """Kâğıt ev: ışıklı pencereli duvarlar, üçgen kalkan duvarı ve rozet pencere, pli çatı."""
    k.box((0, 0, -0.35), (2 * wx + 0.9, 2 * wy + 0.9, 1.5), 'lacivert', taper=0.95)
    z = 0.4
    _hall(k, wx, wy, z, z + h, nx, ny, post='kahve', pw=0.26, n=1, m=3)
    for sx in (-1, 1):
        x = sx * wx
        k.sheet([(x, -wy - 0.2, z + h), (x + sx * 0.12, 0, z + h), (x, wy + 0.2, z + h), (x + sx * 0.05, 0, z + h + rh - 0.1)], [(0, 1, 3), (1, 2, 3)], wall, 'washi', 0.06, Vector((sx, 0, 0)))
        with k.at(move(x + sx * 0.13, 0, z + h + rh * 0.36) @ rot('Y', 90 * sx)):
            k.rosette(rh * 0.2, 8, 'kirmizi', 'altin', 0.12, t=0.03)
    _gable(k, wx, wy, z + h, rh, roof)
    k.sheet([(-0.95, -wy - 0.1, z + h * 0.92), (0.95, -wy - 0.1, z + h * 0.92), (1.1, -wy - 1.25, z + h * 0.7), (-1.1, -wy - 1.25, z + h * 0.7), (0, -wy - 0.1, z + h * 1.05), (0, -wy - 1.3, z + h * 0.84)], [(0, 4, 5, 3), (4, 1, 2, 5)], 'kirmizi', 'washi', 0.05)
    for sx in (-1, 1):
        k.beam((sx * 0.95, -wy - 1.15, -0.4), (sx * 0.95, -wy - 1.15, z + h * 0.72), 0.13, 'kahve')
    k.lantern((0, -wy - 1.2, z + h * 0.8), 0.24, 0.62, n=6)


def koy():
    """Üç evlik mahalle: avluda fenerli direk ve akordeon çit. ≈24 × 16 m."""
    k = begin(view=(0.4, -1.0, 0.35), dist=2.0)
    with k.at(move(-6.6, 1.2, 0) @ rot('Z', 14)):
        _house(k, 3.6, 2.5, 2.6, 3.1, 'kirmizi', 4, 2)
    with k.at(move(5.4, 2.6, 0) @ rot('Z', -10)):
        _house(k, 3.0, 2.3, 4.6, 2.7, 'lacivert', 3, 2)
    with k.at(move(2.6, -4.9, 0) @ rot('Z', -62)):
        _house(k, 2.3, 1.9, 2.3, 2.3, 'cam', 3, 2)
    # fener direği
    k.beam((-1.6, -3.4, -0.6), (-1.6, -3.4, 4.6), 0.2, 'murekkep', 0.14)
    for sx in (-1, 1):
        k.beam((-1.6, -3.4, 4.3), (-1.6 + sx * 1.0, -3.4, 4.55), 0.12, 'murekkep', 0.08)
        k.lantern((-1.6 + sx * 0.92, -3.4, 4.45), 0.34, 0.9)
    # akordeon çit
    V, F = [], []
    pts = [(-11.6, -1.5), (-10.4, -5.4), (-5.5, -7.2), (-3.4, -7.4)]
    P = []
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        n = 2 * max(1, round((b - a).length / 1.1))
        P += [a.lerp(b, i / n) for i in range(n)]
    P.append(Vector(pts[-1]))
    for i, p in enumerate(P):
        o = 0.22 if i % 2 else 0.0
        V += [(p.x + o, p.y + o, -0.7), (p.x + o, p.y + o, 0.95 if i % 2 else 1.15)]
    F = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(P) - 1)]
    k.sheet(V, F, 'filiz', 'washi', 0.06, Vector((-0.3, -1, 0)))
    done(k, 11000, ao=1.1, strength=0.8, fade=(1.2, 0.2))


def kopru():
    """Nehri aşan akordeon köprü; X boyunca 19 m, tabliye 2.8 m, ortada 2.9 m yüksek."""
    k = begin(view=(0.5, -1.0, 0.35), dist=2.0)
    L, N = 9.5, 34
    zf = lambda x: 0.35 + 2.55 * (1 - (x / L) ** 2)
    xs = [lerp(-L, L, i / N) for i in range(N + 1)]
    V = [(x, y, zf(x) + (0.10 if i % 2 else -0.06)) for i, x in enumerate(xs) for y in (-1.4, 1.4)]
    k.sheet(V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(N)], ['washi' if i % 4 < 2 else 'kirmizi' for i in range(N)], 'altin', 0.1)
    for sy in (-1, 1):
        V = []
        for i, x in enumerate(xs):
            y = sy * (1.42 + (0.2 if i % 2 else 0.0))
            V += [(x, y, zf(x) - 0.3), (x, y, zf(x) + (0.72 if i % 2 else 0.86))]
        k.sheet(V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(N)], 'kirmizi', 'washi', 0.06, Vector((0, sy, 0)))
        k.path([(x, sy * 1.52, zf(x) + 0.93) for x in xs[::2]], [0.17] * len(xs[::2]), 'murekkep')
        k.path([(x, sy * 1.2, zf(x) - 0.42) for x in xs[::2]], [0.42] * len(xs[::2]), 'kirmizi_koyu')
        for x in (-L + 0.1, -L * 0.42, L * 0.42, L - 0.1):
            z = zf(x)
            k.beam((x, sy * 1.55, z - 0.9), (x, sy * 1.55, z + 1.35), 0.3, 'murekkep')
            k.box((x, sy * 1.55, z + 1.42), (0.42, 0.42, 0.2), 'altin', taper=0.3)
        for x in (-L * 0.42, L * 0.42):
            k.beam((x, sy * 1.2, zf(x) - 0.3), (x * 1.12, sy * 1.35, -1.6), 0.4, 'kirmizi_koyu', 0.5)
    for sx in (-1, 1):
        k.box((sx * (L + 0.5), 0, -0.4), (2.2, 4.0, 1.6), 'lacivert', taper=0.85)
        for sy in (-1, 1):
            k.beam((sx * (L - 0.1), sy * 1.55, 1.5), (sx * (L - 0.1), sy * 1.55, 3.0), 0.16, 'murekkep')
            k.beam((sx * (L - 0.1), sy * 1.55, 2.95), (sx * (L + 0.75), sy * 1.55, 3.1), 0.1, 'murekkep', 0.07)
            k.lantern((sx * (L + 0.68), sy * 1.55, 3.0), 0.3, 0.8)
    done(k, 6500, ao=1.0, strength=0.75)


def degirmen():
    """Yel değirmeni: pli konik gövde. Çark ayrı modeldir (origami_cark), göbeği (0, -2.75, 9.3)."""
    k = begin(view=(0.5, -1.0, 0.15), dist=2.2)
    k.pleats([(4.4, 3.95, -1.6, -1.6), (3.9, 3.5, 0.9, 0.9)], 12, 'lacivert', 'washi', 0.08, ('p', (0, 0, 0)))
    k.pleats([(3.95, 3.55, 0.92, 0.92), (3.3, 3.2, 1.1, 1.1)], 12, 'altin', 'washi', 0.05)
    k.pleats([(3.2, 2.75, 0.9, 0.9), (2.55, 2.2, 5.0, 5.0), (2.1, 1.85, 8.6, 8.6)], 12, 'washi', 'washi', 0.07, ('p', (0, 0, 4)), alt='kar')
    k.pleats([(3.1, 2.7, 5.0, 5.15), (2.35, 2.05, 5.8, 5.8)], 12, 'kirmizi', 'washi', 0.06)
    k.pleats([(3.15, 2.7, 8.35, 8.55), (1.5, 1.2, 9.9, 9.9), (0, 0, 12.2, 12.2)], 12, 'kirmizi', 'washi', 0.08, alt='kirmizi_koyu')
    k.beam((0, 0, 12.0), (0, 0, 13.4), 0.18, 'altin', 0.0)
    k.beam((0, 0.4, 9.3), (0, -2.75, 9.3), 0.5, 'kahve', 0.36, sides=6)
    # kapı ve pencereler: ışıklı pano + katlı saçak
    for (a, z, w, h) in [(0, 0.95, 1.5, 2.3), (120, 2.6, 0.9, 1.1), (240, 2.6, 0.9, 1.1), (60, 6.3, 0.8, 0.9), (180, 6.3, 0.8, 0.9), (300, 6.3, 0.8, 0.9)]:
        r = lerp(3.2, 2.1, (z + h * 0.3) / 8.6) + 0.06
        with k.at(rot('Z', a) @ move(0, -r, 0)):
            _bay(k, (-w / 2, 0), (w / 2, 0), z, z + h, 1, 3, sill=0.02 if a else 0.35)
            for sx in (-1, 1):
                k.beam((sx * w / 2, 0.05, z - 0.05), (sx * w / 2, 0.05, z + h + 0.05), 0.2, 'kahve')
            k.sheet([(-w * 0.75, 0.35, z + h + 0.05), (0, 0.35, z + h + 0.42), (w * 0.75, 0.35, z + h + 0.05), (w * 0.8, -0.55, z + h - 0.05), (0, -0.62, z + h + 0.3), (-w * 0.8, -0.55, z + h - 0.05)], [(0, 1, 4, 5), (1, 2, 3, 4)], 'lacivert', 'washi', 0.05)
    _steps(k, 0, -3.75, 0.95, 1.9, n=4, depth=0.42)
    done(k, 6500, ao=1.2, strength=0.8, fade=(1.8, 0.2))


def cark():
    """Değirmen çarkı: sekiz kanatlı dev fırıldak; orijin göbekte, -Y'ye bakar, yarıçap 5.4 m."""
    from origami_doga import fan4
    k = begin(view=(0.4, -1.0, 0.15), dist=2.3)
    with k.at(STAND):
        fan4(k, 5.6, 0.06, 'kirmizi', 'kar')
        with k.at(move(0, 0, -0.35) @ rot('Z', 45)):
            fan4(k, 4.9, 0.06, 'altin', 'washi')
    done(k, 900, ao=1.4, strength=0.6, ground=None)


def turnalar():
    """Turna kapısı: rayın iki yanında dev iki turna, pli kanatları tren üstünde buluşur (|x| < 8.5'te boşluk > 11 m)."""
    k = begin(view=(0.35, -1.0, 0.12), dist=2.1)
    S = 6.0
    for sx in (-1, 1):
        cx, cz = sx * 18.5, 4.9
        with k.at(move(cx, 0, cz) @ rot('Z', sx * 5)):
            k.crane(S, 'kar', 'altin', wings=False, t=0.05)
            with k.at(Matrix.Scale(S, 4)):                       # kırmızı taç
                k.solid([(0, -1.60, 1.60), (0.085, -1.75, 1.47), (-0.085, -1.75, 1.47), (0, -1.93, 1.42), (0, -1.74, 1.38)], [(0, 1, 3), (0, 3, 2), (1, 4, 3), (4, 2, 3), (0, 2, 4), (0, 4, 1)], 'kirmizi')
        # kaide: pli etekli iki basamak
        with k.at(move(cx, 0, 0) @ Matrix.Diagonal((1.0, 1.35, 1, 1))):
            k.pleats([(4.9, 4.4, -1.6, -1.6), (4.2, 3.8, 1.5, 1.5)], 14, 'lacivert', 'washi', 0.08, ('p', (0, 0, 0)))
            k.pleats([(4.45, 4.0, 1.5, 1.6), (0, 0, 1.95, 1.95)], 14, 'altin', 'washi', 0.06, alt='turuncu')

        def wing(J, m=9, amp=0.17):
            """J: (x, üst z, y, kiriş boyu, dışa savrulma) eklemleri. Kanat perde gibi öne bakar: üstte altın kenar, altta uzayan
            uçuş tüyleri; kiriş boyunca m pli."""
            V, F, on, un = [], [], [], []
            n = len(J) - 1
            for i, (x, z, y, c, sweep) in enumerate(J):
                for j in range(m + 1):
                    u = j / m
                    e = c * (u + (0.10 if j == m and i % 2 == 0 else 0.0))
                    V.append((sx * (x + sweep * u), y + 0.35 * e + (amp if j % 2 else -amp) * (1 - 0.5 * i / n) - 0.8 * math.sin(math.pi * u), z - 0.93 * e))
            for i in range(n):
                for j in range(m):
                    a, b_, c, d = i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j
                    F += [(a, b_, c), (a, c, d)]
                    t_ = ('kar' if j % 2 else 'washi') if j < m - 3 else ('gok', 'mavi', 'lacivert')[j - (m - 3)]
                    on += [t_] * 2
                    un += [('washi' if j % 2 else 'pembe') if j < m - 3 else ('turuncu', 'kirmizi', 'kirmizi_koyu')[j - (m - 3)]] * 2
            k.sheet(V, F, on, un, 0.09, Vector((0.0, -1, 0.2)))
            k.path([V[i * (m + 1)] for i in range(n + 1)], [0.7, 0.62, 0.55, 0.5, 0.42, 0.36, 0.3][:n + 1], 'altin')
        wing([(17.6, 5.6, -0.6, 1.6, 0.0), (17.0, 9.6, -0.8, 3.6, 0.9), (15.2, 13.6, -0.9, 5.0, 1.0), (12.2, 16.8, -0.9, 5.4, 0.8), (8.4, 18.9, -0.8, 5.3, 0.5), (4.2, 20.0, -0.7, 4.7, 0.2), (0.2, 20.3, -0.6, 3.6, 0.0)])
        wing([(19.4, 5.6, -0.6, 1.6, 0.0), (20.4, 9.8, -0.6, 3.6, 0.3), (22.4, 13.8, -0.4, 5.0, 0.8), (25.4, 17.0, 0.0, 5.0, 1.6), (29.0, 19.2, 0.6, 2.6, 1.6)])
    # kanat uçlarının buluştuğu düğüm: önde ve arkada pli rozet
    for s_ in (1, -1):
        with k.at((rot('Z', 180) if s_ < 0 else Matrix.Identity(4)) @ move(0, -1.75 if s_ > 0 else -1.6, 19.4) @ STAND):
            k.rosette(2.7, 16, 'altin', 'turuncu', 0.09, t=0.06)
            with k.at(move(0, 0, 0.35)):
                k.rosette(1.8, 12, 'kar', 'washi', 0.09, t=0.05)
            with k.at(move(0, 0, 0.65)):
                k.rosette(1.0, 9, 'kirmizi', 'kirmizi_koyu', 0.1, t=0.05)
    k.beam((0, -1.7, 19.4), (0, 1.55, 19.4), 0.7, 'altin', sides=6)
    done(k, 3600, ao=2.0, strength=0.6, fade=(3.0, 0.12))


def dizi():
    """Asılı turna dizisi; orijin asma noktasıdır, 4.3 m aşağı sarkar."""
    k = begin(view=(0.5, -1.0, 0.1), dist=2.2)
    k.beam((0, 0, 0.1), (0, 0, -4.0), 0.03, 'kirmizi')
    cols = [('kirmizi', 'washi'), ('kar', 'altin'), ('mavi', 'gok'), ('altin', 'kar'), ('pembe', 'kar')]
    for i, (on, ar) in enumerate(cols):
        z = -0.55 - 0.74 * i
        with k.at(move(0, 0, z) @ rot('Z', 63 * i)):
            k.crane(0.34, on, ar, wing=28, t=0.03)
        with k.at(move(0, 0, z - 0.36)):
            k.pleats([(0, 0, -0.07, -0.07), (0.1, 0.08, 0, 0), (0, 0, 0.07, 0.07)], 5, 'altin', 'altin', 0.005, ('p', (0, 0, 0)))
    k.pleats([(0.17, 0.12, -4.35, -4.3), (0.05, 0.04, -3.9, -3.9)], 7, 'kirmizi', 'altin', 0.012, ('p', (0, 0, -4.1)))
    done(k, 1100, ao=0.3, strength=0.5, ground=None)

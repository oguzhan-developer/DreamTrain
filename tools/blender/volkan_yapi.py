"""Volkanik Cam Dünyası yapı modelleri: rayın üstünde bazalt kemer, sütun kayalıkları, lav şelalesi, dövmehane kalıntısı
(models/volkan_{kemer,sutun,sutun_k,selale,kale}.py sarmalayıcıları)."""
import math
import random

from mathutils import Matrix, noise

from volkan_ortak import TAU, UP, V, Kit, ash_tint, boulder, cmul, columns, done, fbm, jit, mixc, smooth, start, tint


def nz(x, y, s=0.0, f=0.35):
    return noise.noise(V((x * f, y * f, s)))


def rubble(k, pts, seed, r=(0.35, 0.9), mat='bazalt'):
    rnd = random.Random(seed)
    for i, (x, y) in enumerate(pts):
        rr = rnd.uniform(*r)
        boulder(k, (x, y, rr * 0.25), rr, seed * 13 + i, mat, sc=(1.15, 0.95, 0.8), cuts=8)


def stubs(k, pts, seed, r=0.62):
    """Devrilmiş sütun parçaları (altıgen gövde, yatık)."""
    rnd = random.Random(seed)
    for i, (x, y, yaw) in enumerate(pts):
        L = rnd.uniform(1.6, 3.2)
        rr = r * rnd.uniform(0.85, 1.1)
        d = V((math.cos(yaw), math.sin(yaw), rnd.uniform(-0.12, 0.08))).normalized()
        c = V((x, y, rr * 0.72))
        col = jit(seed * 7 + i, 0.72, 1.0)
        a, b = c - d * L / 2, c + d * L / 2
        k.tube([a, a + d * 0.07, b - d * 0.07, b], [rr * 0.88, rr, rr, rr * 0.88], lambda q, h: 'bazalt', col, sides=6, phase=rnd.uniform(0, 1))


# ----------------------------------------------------------------------------- volkan_kemer
def kemer():
    """Rayın üstünden geçen doğal bazalt kemer: koridor |x| < 8.5, alt yüz ≥ 10 m."""
    start(view=(0.45, -1.0, 0.12), dist=2.0)
    k = Kit()

    def arc(x):
        u = min(1.0, abs(x) / 11.9)
        return 14.2 * (1 - u ** 2.7) ** 0.45 if u < 1 else 0.0

    def depth(x):
        return 3.6 + 1.5 * smooth(8, 16, abs(x)) - 0.9 * math.exp(-(x / 5) ** 2) + 0.8 * nz(x, 0, 3.0, 0.3)

    def inside(x, y):
        return abs(y - 0.8 * nz(x, 1, 9.0, 0.15)) < depth(x) and abs(x) < 19.5 + 2 * nz(0, y, 2.0)

    def bot(x, y):
        a = arc(x)
        if a < 6.5:
            return -3.0
        e = abs(y) / depth(x)
        return a + 0.5 + 0.9 * abs(nz(x * 2.4, y * 2.4, 5.0, 0.9)) + 1.1 * smooth(0.55, 1.0, e)

    def top(x, y):
        s = 1 if x > 0 else -1
        crown = 18.2 + 1.1 * math.cos(x * 0.16) + 1.5 * nz(x, y, 1.0, 0.22)
        shoulder = smooth(11.5, 19.5, abs(x) + 0.35 * abs(y))
        z = crown - shoulder * (10.5 if s > 0 else 12.5)
        z -= 1.6 * smooth(0.6, 1.0, abs(y) / depth(x))
        z += 1.1 * nz(x * 3, y * 3, 7.0, 1.1)
        return max(0.8, round(z / 0.45) * 0.45 + 0.12 * nz(x * 9, y * 9, 8.0, 1.0))

    columns(k, (-21, 21, -6.5, 6.5), 0.74, inside, top, bot, seed=11, joints=3.0, bulge=0.12)
    rubble(k, [(-13.2, -6.6), (-16.6, -6.2), (13.8, -6.9), (18.6, -5.4), (-12.6, 6.4), (15.0, 6.7), (20.4, 2.4), (-20.6, -1.5)], 5)
    stubs(k, [(-15.0, -7.4, 0.4), (16.6, -7.2, 2.6), (12.9, 7.1, 0.9)], 4)
    o = k.build('kemer')
    ash_tint(o, scale=0.22, amount=0.55, base=3.0)
    done(o, 29000, ao_dist=2.6, strength=0.85)


# ----------------------------------------------------------------------------- volkan_sutun (kayalık)
def sutun():
    start(view=(0.5, -1.0, 0.2), dist=2.1)
    k = Kit()

    def inside(x, y):
        return (x / 9.6) ** 2 + (y / 5.8) ** 2 < 1 + 0.5 * nz(x, y, 1.0, 0.3)

    def top(x, y):
        d1 = math.hypot((x + 2.2) / 5.0, (y - 1.2) / 4.2)
        d2 = math.hypot((x - 4.6) / 3.4, (y - 0.6) / 3.2)
        z = max(13.6 * (1 - smooth(0.45, 1.45, d1)), 8.6 * (1 - smooth(0.4, 1.5, d2)), 1.0)
        z += 1.5 * nz(x * 2, y * 2, 4.0, 0.8)
        return max(0.5, z)

    def warp(p):      # soğuma yönü: tepeye doğru hafif yelpaze
        t = max(0, p.z) / 13
        return p + V((-1.3 * t * t + 0.5 * math.sin(p.z * 0.3) * t, 0.5 * t * t, 0))

    columns(k, (-11.5, 11.5, -7.5, 7.5), 0.8, inside, top, seed=21, joints=2.6, bulge=0.12, warp=warp)
    rubble(k, [(-7.2, -5.6), (-3.0, -7.0), (3.4, -6.7), (9.4, -4.0), (-10.8, -1.4)], 8, r=(0.4, 1.0))
    stubs(k, [(-5.2, -6.6, 0.5), (6.4, -6.0, 2.4), (0.6, -7.2, 1.3)], 3, r=0.7)
    o = k.build('sutun')
    ash_tint(o, scale=0.25, amount=0.55, base=2.4)
    done(o, 13500, lods=True, ao_dist=2.2, strength=0.85)


def sutun_k():
    """Yakın plan: basamak basamak alçak sütun kümesi."""
    start(view=(0.5, -1.0, 0.35), dist=2.3)
    k = Kit()

    def inside(x, y):
        return (x / 2.7) ** 2 + (y / 1.9) ** 2 < 1 + 0.6 * nz(x, y, 6.0, 0.7)

    def top(x, y):
        z = 3.5 * math.exp(-((x + 0.7) ** 2 / 1.7 + (y - 0.45) ** 2 / 1.3)) + 0.45 + 0.75 * nz(x * 2, y * 2, 3.0, 0.9)
        return max(0.2, z)

    columns(k, (-3.4, 3.4, -2.6, 2.6), 0.44, inside, top, seed=33, joints=1.7, bulge=0.15, mids=(0.5,))
    stubs(k, [(2.4, -1.7, 0.6)], 2, r=0.36)
    rubble(k, [(-2.5, -1.9), (3.1, 0.6)], 3, r=(0.22, 0.4))
    o = k.build('sutun_k')
    ash_tint(o, scale=0.6, amount=0.6, base=0.8)
    done(o, 4000, lods=True, ao_dist=0.8, strength=0.85)


# ----------------------------------------------------------------------------- volkan_selale
def selale():
    """Lav şelaleli bazalt amfitiyatro. Lav dili ön yüze (-Y) 15 m uzanır ve nehirde biter."""
    start(view=(0.35, -1.0, 0.25), dist=1.9)
    k = Kit()
    LIP = 10.6

    def inside(x, y):
        front = -1.2 - 2.9 * smooth(3.5, 11, abs(x - 0.5)) + 1.2 * nz(x, 3, 2.0, 0.35)
        return front < y < 7.0 + 1.5 * nz(x, 8, 5.0, 0.3) and abs(x) < 15.5

    def top(x, y):
        ch = smooth(1.9, 3.3, abs(x - 0.25 * math.sin(y)))          # oluk
        wall = 15.6 - 0.065 * (x + 3) ** 2 + 1.8 * nz(x, y, 1.0, 0.25)
        wall -= 5.0 * smooth(1.0, -3.4, y - 0.6 * nz(x, 1, 4.0, 0.5)) * smooth(2, 6, abs(x))
        wall -= 2.4 * smooth(5.0, 7.5, y)
        z = (LIP - 0.5 + 0.2 * y * 0.3) * (1 - ch) + wall * ch
        return max(0.7, z + 1.0 * ch * nz(x * 3, y * 3, 7.0, 0.9))

    columns(k, (-16.5, 16.5, -6, 8.5), 0.86, inside, top, seed=41, joints=3.0, bulge=0.12)

    # lav: olukta akar, dudaktan dökülür, gölde yayılır, dil olup öne uzanır
    path = []     # (y, z, yarı genişlik, sıcaklık)
    for i in range(4):
        path.append((6.0 - i * 2.0, LIP + 0.55 - i * 0.12, 1.75 - 0.05 * i, 0.9))
    for t in (0.0, 0.12, 0.26, 0.42, 0.6, 0.8, 1.0):
        path.append((-1.35 - 1.5 * t ** 0.55, LIP + 0.1 - (LIP - 0.45) * t ** 1.55, 1.6 - 0.45 * math.sin(min(1, t * 1.3) * math.pi) + 0.35 * t, 1.0))
    for y, hw in ((-4.3, 3.1), (-5.9, 3.7), (-7.6, 3.1), (-9.4, 2.3), (-11.2, 2.0), (-13.0, 2.2), (-15.0, 2.9), (-17.0, 3.6)):
        path.append((y, 0.42 - 0.075 * max(0, -y - 9), hw, 0.95 - 0.02 * (-y - 4)))
    nx = 9
    grid = []
    for i, (y, z, hw, h) in enumerate(path):
        row = []
        for j in range(nx):
            u = -1 + 2 * j / (nx - 1)
            wob = 0.28 * nz(u * 2.0, y * 1.2 + z * 0.35, 3.0, 1.0)
            cx = 0.9 * math.sin(max(0, -y - 4) * 0.22) if y < -4 else 0.0
            fall = 4 <= i <= 10
            q = V((cx + u * hw * (1 + 0.12 * nz(3, i, 1.0, 0.9)), y, z))
            if fall:
                q.y -= 0.42 * (1 - u * u) + wob * 0.8
            else:
                q.z += 0.2 * (1 - u ** 4) - 0.5 * smooth(0.8, 1.0, abs(u)) + wob * 0.25
            row.append(q)
        grid.append(row)
    k.new_group()
    for i in range(len(grid) - 1):
        for j in range(nx - 1):
            def heat(a, b):
                u = abs(-1 + 2 * b / (nx - 1))
                return max(0.35, path[a][3] * (1 - 0.5 * u ** 3))
            ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            k.face([grid[a][b] for a, b in ids], 'lav', [heat(a, b) for a, b in ids], out=V((0, -1, 0.6)))
    # göl kıyısında ve dil boyunca donmuş setler
    rnd = random.Random(5)
    for i in range(11, len(path) - 1):
        y, z, hw, _ = path[i]
        cx = 0.9 * math.sin(max(0, -y - 4) * 0.22)
        for s in (-1, 1):
            r = rnd.uniform(0.7, 1.05)
            boulder(k, (cx + s * (hw + r * 0.55), y + rnd.uniform(-0.3, 0.3), 0.05), r, i * 10 + s, 'bazalt', sc=(0.9, 1.35, 0.72), cuts=8)
    rubble(k, [(-7.5, -5.6), (-11.8, -5.2), (7.6, -5.9), (12.4, -4.6), (-5.6, -7.6), (6.2, -8.0)], 6, r=(0.6, 1.3))
    stubs(k, [(-9.0, -6.8, 0.6), (9.6, -6.9, 2.5)], 7, r=0.75)
    o = k.build('selale')
    ash_tint(o, scale=0.2, amount=0.5, base=3.0)

    def warm(p, n, slot):       # lava bakan yüzler kızıla çalar
        if slot in ('lav', 'kor'):
            return 1.0
        d = math.hypot(p.x, (p.y + 3) * 0.6)
        return mixc((1, 0.72, 0.6), (1, 1, 1), smooth(1.5, 9, d))
    tint(o, warm)
    done(o, 26000, ao_dist=2.6, strength=0.8)


# ----------------------------------------------------------------------------- volkan_kale (dövmehane)
def _block_wall(k, a, b, z0, tops, thick, seed, course=0.95, blen=1.7, mat='kesme', batter=0.0, inward=None, hole=None):
    """a→b taş duvarı: sıra sıra, şaşırtmalı bloklar. tops(t) → üst yükseklik; hole(t, z) → boşluk mu."""
    rnd = random.Random(seed)
    a, b = V(a), V(b)
    L = (b - a).length
    d = (b - a) / L
    inn = V(inward).normalized() if inward else V((0, 0, 0))
    R = Matrix.Rotation(math.atan2(d.y, d.x), 3, 'Z')
    z, row = z0, 0
    while z < z0 + 60:
        s = -(row % 2) * blen * 0.5
        any_ = False
        while s < L:
            ln = blen * rnd.uniform(0.85, 1.2)
            s0, s1 = max(0, s), min(L, s + ln)
            if L - s1 < 0.45:
                s1 = L
            tm = (s0 + s1) / 2
            if s1 - s0 > 0.25 and z + course * 0.6 < tops(tm / L):
                any_ = True
                spans = [(s0, s1)]
                if hole:
                    cl = [q / 24 for q in range(25)]
                    ok = [not hole((s0 + (s1 - s0) * q), z + course / 2) for q in cl]
                    if not all(ok):
                        run = [q for q, g in zip(cl, ok) if g]
                        spans = [(s0 + (s1 - s0) * run[0], s0 + (s1 - s0) * run[-1])] if run and (ok[0] or ok[-1]) else []
                for q0, q1 in spans:
                    if q1 - q0 < 0.15:
                        continue
                    th = thick * rnd.uniform(0.96, 1.05)
                    c = a + d * (q0 + q1) / 2 + inn * batter * (z - z0) + V((0, 0, z + course / 2))
                    k.box(c, (q1 - q0 - 0.05, th, course - 0.05), mat, jit(rnd.randint(0, 9999), 0.7, 1.0), rot=R, ch=0.07)
            s += ln
        if not any_:
            break
        z += course
        row += 1


def _blade(k, base, h, w, lean, yaw, seed, mat='obsidyen', broken=0.0):
    """Obsidyen kama sütun: baklava kesitli, yukarı incelen, dışa yaslanan bıçak."""
    base = V(base)
    R = Matrix.Rotation(yaw, 3, 'Z')
    prof = [(0.0, 1.0), (0.12, 1.06), (0.5, 0.86), (0.82, 0.55), (1.0, 0.05)]
    if broken:
        prof = [p for p in prof if p[0] < broken] + [(broken, 0.72)]
    rings = []
    rnd = random.Random(seed)
    for t, s in prof:
        c = base + V((lean[0] * t * t, lean[1] * t * t, h * t))
        ring = []
        for i, (x, y) in enumerate(((-1, 0), (-0.42, -0.34), (0.42, -0.34), (1, 0), (0.42, 0.34), (-0.42, 0.34))):
            dz = rnd.uniform(-0.5, 0.5) if broken and t == broken else 0
            ring.append(c + R @ V((x * w * s, y * w * s, dz)))
        rings.append(ring)
    k.new_group()
    st = len(k.faces)
    for i in range(len(rings) - 1):
        for j in range(6):
            q = (j + 1) % 6
            k.face([rings[i][j], rings[i][q], rings[i + 1][q], rings[i + 1][j]], mat, (0.8, 1.0, 0.72)[j % 3])
    k.face(list(rings[-1]), mat, 1.0)
    k.face(list(rings[0])[::-1], mat, 1.0)
    k.solid(st)


def kale():
    start(view=(0.5, -1.0, 0.2), dist=1.95)
    k = Kit()
    # 1) üç basamaklı kaide (blok blok)
    rnd = random.Random(3)
    for lv, (hx, hy, z) in enumerate(((11.2, 8.8, 0.0), (10.0, 7.7, 0.55), (8.9, 6.7, 1.1))):
        k.box((0, 0.6, z - 0.9), (hx * 2 - 1.6, hy * 2 - 1.6, 2.8 if lv == 0 else 1.0), 'kesme', 0.6)
        for ax in (0, 1):
            ln = hx * 2 if ax == 0 else (hy - 1.05) * 2      # köşeler çakışmasın
            for s in (-1, 1):
                p = -ln / 2
                while p < ln / 2 - 0.2:
                    L = min(rnd.uniform(1.5, 2.5), ln / 2 - p)
                    if ln / 2 - p - L < 0.6:
                        L = ln / 2 - p
                    m = p + L / 2
                    c = (m, s * hy + 0.6 - s * 0.5) if ax == 0 else (s * hx - s * 0.5, m + 0.6)
                    dz = -rnd.choice((0, 0, 0, 0.04, 0.1))
                    sz = (L - 0.05, 1.1, 1.4 if lv == 0 else 0.6) if ax == 0 else (1.1, L - 0.05, 1.4 if lv == 0 else 0.6)
                    k.box((c[0], c[1], z + 0.55 - sz[2] / 2 + dz), sz, 'kesme', jit(rnd.randint(0, 9999), 0.72, 1.0), ch=0.08)
                    p += L
    F = 1.65        # avlu kotu
    # 2) ana salon: içe yatık duvarlar, önde sivri kapı; üst sıralar yıkık
    X, Y0, Y1 = 6.6, -3.6, 5.2
    dw, dh = 1.9, 6.6

    def door(s, z):
        x = abs(s - X)
        zz = z - F
        return zz < dh and x < dw * (1.0 if zz < 2.6 else max(0.0, 1 - ((zz - 2.6) / (dh - 2.6)) ** 1.15))

    def front(t):
        return F + 9.2 - 3.6 * smooth(0.72, 1.0, t) + 0.8 * nz(t * 9, 0, 2.0, 1.0) - 0.9 * smooth(0.2, 0.0, t)
    _block_wall(k, (-X, Y0, 0), (X, Y0, 0), F, front, 1.3, 1, batter=0.05, inward=(0, 1, 0), hole=door)
    _block_wall(k, (X, Y0 + 0.68, 0), (X, Y1 - 0.62, 0), F, lambda t: F + 5.6 + 1.8 * nz(t * 6, 1, 4.0, 1.0) + 2.6 * smooth(0.6, 1, t), 1.2, 2, batter=0.05, inward=(-1, 0, 0),
                hole=lambda s, z: abs(s - 4.4) < 0.42 and 2.2 < z - F < 4.8)
    _block_wall(k, (-X, Y1 - 0.62, 0), (-X, Y0 + 0.68, 0), F, lambda t: F + 8.4 + 0.8 * nz(t * 6, 5, 4.0, 1.0), 1.2, 3, batter=0.05, inward=(1, 0, 0),
                hole=lambda s, z: min(abs(s - 2.6), abs(s - 5.8)) < 0.42 and 2.6 < z - F < 5.8)
    _block_wall(k, (X, Y1, 0), (-X, Y1, 0), F, lambda t: F + 8.2 + 1.0 * nz(t * 8, 7, 4.0, 1.0), 1.2, 4, batter=0.05, inward=(0, -1, 0))
    # 3) iç içe üç sivri çerçeve (kapı pervazı), tunç kakmalı
    for lv, (g, dy, mt, th) in enumerate(((0.62, -0.95, 'obsidyen', 0.5), (0.22, -0.72, 'tunc', 0.2), (0.02, -0.5, 'kesme', 0.36))):
        w, h = dw + g, dh + g * 1.6
        pts = [(-w, 0), (-w, 2.6)] + [(-w * (1 - t ** 1.15), 2.6 + (h - 2.6) * t) for t in (0.35, 0.68)] + [(0, h)]
        pts += [(-x, z) for x, z in pts[-2::-1]]
        line = [V((x, Y0 + dy + 0.05 * z, F + z)) for x, z in pts]
        k.tube(line, th * 0.62, mt, 0.95, sides=4, phase=math.pi / 4)
    # kapının içi: ocağın ışığı (derinde lav havuzu + arka duvarda kızıllık)
    k.box((0, 0.8, F + 0.12), (9.6, 5.6, 0.2), 'kesme', 0.5)
    k.new_group()
    k.face([V((-3.4, 3.2, F + 0.9)), V((3.4, 3.2, F + 0.9)), V((2.2, 3.7, F + 6.2)), V((-2.2, 3.7, F + 6.2))], 'lav', [0.95, 0.95, 0.5, 0.5], out=V((0, -1, 0)))
    for s in (-1, 1):
        k.box((s * 3.5, 2.8, F + 2.6), (1.1, 1.4, 5.2), 'obsidyen', 0.8, ch=0.2)
    # 4) lav oluğu: kapıdan basamaklardan aşağı, öndeki tekneye
    ys = [3.0, Y0 - 1.2, -6.15, -6.5, -7.1, -7.5, -8.2, -8.6, -10.8, -13.2]
    zs = [F + 0.34, F + 0.30, F + 0.24, 1.35, 1.25, 0.82, 0.74, 0.42, 0.3, 0.2]
    k.new_group()
    for i in range(len(ys) - 1):
        w0, w1 = (0.78 if i < 8 else 0.9), (0.78 if i < 7 else 1.0)
        for s in (-1, 1):
            k.face([V((0, ys[i], zs[i] + 0.06)), V((0, ys[i + 1], zs[i + 1] + 0.06)), V((s * w1, ys[i + 1], zs[i + 1])), V((s * w0, ys[i], zs[i]))],
                   'lav', [1.0, 1.0, 0.6, 0.6], out=V((0, -0.3, 1)))
    for s in (-1, 1):
        for y0, y1, z in ((Y0 - 0.9, -6.1, F + 0.18), (-6.1, -7.2, 1.16), (-7.2, -8.3, 0.62), (-8.3, -11.0, 0.12)):
            n = max(1, round((y0 - y1) / 1.2))
            for i in range(n):
                a, b = y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n
                k.box((s * 1.02, (a + b) / 2, z), (0.4, a - b - 0.05, 0.85), 'obsidyen', jit(int(y0 * 10) + i + 7, 0.8, 1.0), ch=0.08)
    # tekne: sekizgen lav havuzu
    c = V((0, -12.4, 0))
    ring = lambda r, z, sd=8: [c + V((r * math.cos(TAU * (i + 0.5) / sd), r * math.sin(TAU * (i + 0.5) / sd), z)) for i in range(sd)]
    k.loft([ring(3.0, -1.5), ring(2.85, 0.55), ring(2.65, 0.72), ring(2.25, 0.72), ring(2.1, 0.2)], 'kesme', lambda p: 0.75 + 0.25 * nz(p.x, p.y, 1.0, 1.0), cap0=False, cap1=False)
    k.new_group()
    k.face(ring(2.2, 0.42), 'lav', 0.95, out=UP)
    # 5) köşe kamaları: dışa yaslanan obsidyen bıçaklar (biri kırık)
    for x, y, h, br, sd in ((-7.6, -4.9, 14.5, 0, 1), (7.6, -4.9, 14.5, 0.46, 2), (-7.6, 6.2, 12.5, 0, 3), (7.6, 6.2, 12.0, 0, 4)):
        s = 1 if x > 0 else -1
        k.box((x, y, F + 0.45), (2.7, 2.7, 1.1), 'kesme', 0.85, ch=0.35)
        k.box((x, y, F + 1.15), (2.2, 2.2, 0.4), 'tunc', 0.8, ch=0.35)
        _blade(k, (x, y, F + 1.2), h, 1.35, (s * 1.9, (-1 if y < 0 else 1) * 1.2), s * -0.6 if y < 0 else s * 0.6, sd, broken=br)
    # devrilen kırık uç
    tip = [V((8.6, -9.6, 0.9)), V((10.8, -10.6, 0.8)), V((13.4, -11.5, 0.45)), V((15.6, -12.2, 0.1))]
    k.tube(tip, [1.05, 0.9, 0.55, 0.08], 'obsidyen', 0.9, sides=6, sq=0.6)
    # 6) baca: arkada yükselen sekizgen kule, tepesinde ocak yarıkları, ağzı kırık
    bc = V((0.6, 3.4, 0))
    def oct_(r, z, j=0.0, sd=5):
        rr = random.Random(sd)
        return [bc + V((r * math.cos(TAU * (i + 0.5) / 8), r * math.sin(TAU * (i + 0.5) / 8), z + (rr.uniform(-1, 1) * j if j else 0))) for i in range(8)]
    z, r = F + 5.0, 3.0
    i = 0
    while z < 21.5:
        h = 1.25 if i % 4 != 3 else 0.42
        rr = r + (0.24 if i % 4 == 3 else 0)
        j = 0.7 if z + h > 21 else 0
        k.loft([oct_(rr, z), oct_(rr * 0.985, z + h - 0.04, j)], 'tunc' if i % 4 == 3 else 'kesme', jit(50 + i, 0.72, 1.0))
        z += h
        r *= 0.968
        i += 1
    for q in range(8):          # dikey yarıklar: yalnız çerçeveli, içleri kor
        a = TAU * q / 8
        d = V((math.cos(a), math.sin(a), 0))
        s = V((-d.y, d.x, 0))
        z0, z1 = 15.1, 18.0
        r0, r1 = 2.21, 2.03
        k.new_group()
        k.face([bc + d * r0 - s * 0.2 + UP * z0, bc + d * r0 + s * 0.2 + UP * z0, bc + d * r1 + s * 0.2 + UP * (z1 - 0.5), bc + d * (r1 - 0.02) + UP * z1, bc + d * r1 - s * 0.2 + UP * (z1 - 0.5)], 'kor', 1.0, out=d)
        for sg in (-1, 1):
            k.tube([bc + d * (r0 + 0.02) + s * sg * 0.3 + UP * (z0 - 0.15), bc + d * (r1 + 0.02) + s * sg * 0.28 + UP * (z1 - 0.45), bc + d * (r1 + 0.02) + UP * (z1 + 0.2)], 0.1, 'obsidyen', 0.9, sides=4)
    # 7) örs anıtı (solda) ve moloz (sağda)
    ox, oy = -6.4, -10.6
    k.box((ox, oy, 0.35), (3.6, 2.8, 1.5), 'kesme', 0.85, ch=0.18)
    k.box((ox, oy, 1.25), (2.9, 2.1, 0.35), 'tunc', 0.75, ch=0.15)
    def rect(w, d_, zz, dx=0):
        return [V((ox + dx + sx * w, oy + sy * d_, zz)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    k.loft([rect(1.1, 0.8, 1.42), rect(1.05, 0.75, 1.75), rect(0.55, 0.45, 2.1), rect(0.5, 0.42, 2.6), rect(0.95, 0.6, 2.95), rect(1.35, 0.66, 3.1), rect(1.35, 0.66, 3.65)], 'obsidyen', 0.95)
    k.tube([V((ox + 1.3, oy, 3.35)), V((ox + 1.9, oy, 3.42)), V((ox + 2.5, oy, 3.55)), V((ox + 3.0, oy, 3.66))], [0.42, 0.34, 0.2, 0.04], 'obsidyen', 0.95, sides=10, cap0=False)
    k.box((ox - 1.6, oy, 3.45), (0.6, 0.9, 0.4), 'obsidyen', 0.9, ch=0.06)
    for i, (x, y, r) in enumerate(((7.2, -6.7, 0.8), (5.4, -9.6, 0.6), (11.8, -5.6, 0.9), (12.6, 1.2, 0.7), (-12.4, -4.2, 0.8), (-11.9, 5.5, 0.6), (4.0, -10.9, 0.4))):
        R = Matrix.Rotation(i * 1.3, 3, 'Z') @ Matrix.Rotation(0.3 + 0.2 * (i % 3), 3, 'X')
        k.box((x, y, r * 0.42 + (F if abs(x) < 8.5 and y > -6.0 else 0)), (r * 1.7, r * 1.2, r * 1.1), 'kesme', jit(80 + i, 0.75, 1.0), rot=R, ch=0.1)
    o = k.build('kale', angle=30)
    ash_tint(o, scale=0.28, amount=0.5, base=2.0)

    def soot(p, n, slot):
        if slot in ('lav', 'kor'):
            return 1.0
        g = 1.0
        if p.z > 14:
            g *= 1 - 0.4 * smooth(14, 21, p.z)
        near = math.exp(-math.hypot(p.x, 0) / 2.2) * smooth(3.0, -3, p.y - 0.0) * (1 - smooth(6, 11, p.z))
        return mixc((g, g, g), (g, g * 0.72, g * 0.58), near)
    tint(o, soot)
    done(o, 17000, ao_dist=2.0, strength=0.85)

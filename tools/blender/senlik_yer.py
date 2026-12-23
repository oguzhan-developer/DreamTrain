"""Şenlik alanı modelleri (models/senlik_*.py): rayın üstündeki balonlu kumaş kemer, bayrak ipi ve rüzgâr tulumu,
şişirilen balon, sönük balonlu kamp, kır çiçeği öbeği, ağaç, uzak tepeler. Zemin z = 0; ray Y ekseni boyunca.
Ray boşluğu: |x| < 8,5 içinde her şey z ≥ 9,8."""
import math
import random

from mathutils import Matrix, Vector as V

from senlik_ortak import (TAU, Envelope, basket, fbm, make, rrect, sandbag, scallop, skirt, smooth)

RAINBOW = ['kirmizi', 'turuncu', 'sari', 'yesil', 'camgobegi', 'mavi', 'mor', 'pembe']


def sag(a, b, s, n=10):
    a, b = V(a), V(b)
    return [a.lerp(b, i / n) - V((0, 0, 4 * s * (i / n) * (1 - i / n))) for i in range(n + 1)]


def pennants(k, pts, cols, step=1.05, size=0.95, seed=0):
    """İp boyunca üçgen flamalar: hafif kıvrık, çift yüzlü görünür (oyunda DoubleSide)."""
    rnd = random.Random(seed)
    ln = [0.0]
    for a, b in zip(pts, pts[1:]):
        ln.append(ln[-1] + (b - a).length)

    def at(s):
        for i in range(len(pts) - 1):
            if s <= ln[i + 1]:
                return pts[i].lerp(pts[i + 1], (s - ln[i]) / (ln[i + 1] - ln[i]))
        return pts[-1]
    n = int((ln[-1] - 0.4) / step)
    off = (ln[-1] - n * step) / 2
    side = (pts[-1] - pts[0]).cross(V((0, 0, 1))).normalized()
    for i in range(n):
        s = off + i * step
        a, b = at(s + 0.06), at(s + step - 0.06)
        c = a.lerp(b, 0.5) - V((0, 0, size * rnd.uniform(0.92, 1.05))) + side * rnd.uniform(-0.22, 0.22)
        m = a.lerp(b, 0.5) + side * rnd.uniform(-0.08, 0.08)
        ma, mb = a.lerp(c, 0.5), b.lerp(c, 0.5)
        mm = ma.lerp(mb, 0.5) + side * rnd.uniform(-0.1, 0.1)
        k.new()
        col = cols[i % len(cols)]
        for t in ((a, ma, mm), (a, mm, m), (m, mm, b), (b, mm, mb), (ma, c, mm), (mm, c, mb)):
            k.face(t, col, [1.0 if p in (a, b, m) else 0.93 for p in t], out=side)
        k.sheet([[a + V((0, 0, 0.05)), a - V((0, 0, 0.07))], [b + V((0, 0, 0.05)), b - V((0, 0, 0.07))]], 'krem', 0.95, out=side)


def tassel(k, p, s=1.0):
    p = V(p)
    k.lathe(p, [(0.02, 0.05), (0.12 * s, -0.08 * s), (0.08 * s, -0.2 * s), (0.17 * s, -0.8 * s), (0.02, -0.82 * s)], 'altin', lambda q: 0.68 + 0.32 * smooth(-0.8 * s, 0, q.z - p.z), sides=7)


def mini_balloon(k, at, scale, kind):
    """Kemeri taşıyan sepetsiz balon; ağzı `at` noktasında."""
    profs = {
        'helezon': ([(0.55, 0), (1.5, 1.1), (2.9, 3.2), (3.4, 5.3), (3.0, 7.3), (1.7, 8.6), (0.15, 9.0)], 12, 9),
        'zikzak': ([(0.55, 0), (2.0, 0.9), (3.4, 2.7), (3.8, 4.6), (3.2, 6.4), (1.7, 7.5), (0.15, 7.7)], 12, 8),
    }
    prof, g, r = profs[kind]
    env = Envelope(prof, g, r, bulge=0.05)
    k.mx = Matrix.Translation(at) @ Matrix.Scale(scale, 4)
    if kind == 'helezon':
        pat = lambda a, j: (RAINBOW[(a * 2 // 3 + j) % 8], RAINBOW[(a * 2 // 3 + j) % 8], 1)
        pat = lambda a, j: (['pembe', 'krem', 'mor', 'sari'][(a + j) % 4], ['pembe', 'krem', 'mor', 'sari'][(a + j + 1) % 4], -1)
    else:
        b = ['mercan', 'sari', 'krem', 'camgobegi', 'krem', 'camgobegi', 'mavi', 'krem', 'mercan']
        pat = lambda a, j: (b[j], b[j + 1], 1 if a % 2 else -1)
    env.build(k, pat, 2, lambda a, v: 0.9 + 0.1 * smooth(0, 3, v), tape='altin', tape_w=0.05)
    skirt(k, env, ['sari', 'krem'], depth=0.7, n=g, detail=0, flare=1.25)
    k.lathe((0, 0, env.fine[-1][1]), [(0.2, -0.05), (0.2, 0.06), (0.05, 0.2), (0.1, 0.32), (0.0, 0.42)], 'altin', 1.0, sides=8)
    k.mx = Matrix.Identity(4)


# ----------------------------------------------------------------------------- imza: balonların taşıdığı kumaş kemer
def kemer():
    def build(k, d):
        rnd = random.Random(4)
        Y = 2.5
        sup = [(-14.0, 11.6), (-5.0, 15.0), (5.0, 15.0), (14.0, 11.6)]
        # taşıyıcı sırıklar (ray boyunca), altın başlık
        for x, z in sup:
            k.tube([V((x, -Y - 0.45, z)), V((x, Y + 0.45, z))], 0.11, 'ahsap', 0.95, sides=8)
            for s in (-1, 1):
                R = Matrix.Rotation(-s * math.pi / 2, 3, 'X')
                k.lathe((x, s * (Y + 0.42), z), [(0.12, 0), (0.2, 0.05), (0.12, 0.14), (0.22, 0.28), (0.16, 0.45), (0, 0.55)], 'altin', 1.0, sides=8, rot=R)
        # tavan kumaşı: destekler arasında sarkan üç bölüm; enine renkli şeritler, boyuna kıvrım
        N = 24
        for q in range(3):
            (x0, z0), (x1, z1) = sup[q], sup[q + 1]
            s = 1.5
            grid = []
            for i in range(N + 1):
                t = i / N
                row = []
                for j in range(9):
                    v = j / 8 * 2 - 1
                    fold = 0.13 * math.sin(v * 9 + q) * math.sin(math.pi * t)
                    row.append(V((x0 + (x1 - x0) * t, v * (Y - 0.35 * math.sin(math.pi * t)), z0 + (z1 - z0) * t - 4 * s * t * (1 - t) + fold - 0.12)))
                grid.append(row)
            col = lambda i, j, q=q: RAINBOW[((i // 3) + q * 8) % 8] if (i // 3) % 2 == 0 or True else 'krem'
            k.sheet(grid, col, lambda i, j: (1.0 if 0 < i % 3 else 0.86) * (0.9 + 0.1 * math.sin(j * 1.7)), out=V((0, 0, -1)))
            # yan etekler: fistolu saçak, altın şerit, püskül
            for sd in (0, 8):
                sgn = -1 if sd == 0 else 1
                edge = [grid[i][sd] for i in range(N + 1)]
                k.tube([p + V((0, sgn * 0.02, 0.02)) for p in edge], 0.07, 'altin', 1.0, sides=5, cap=False)
                for m in range(8):
                    a, b, c, e = (edge[m * 3 + h] for h in range(4))
                    top = [a, b, c, e]
                    bot = [p - V((0, sgn * -0.08, 0.35 + 0.75 * math.sin(math.pi * (0.08 + 0.84 * h / 3)))) for h, p in enumerate(top)]
                    k.sheet([top, [p.lerp(r, 0.5) + V((0, sgn * 0.10, 0)) for p, r in zip(top, bot)], bot],
                            'krem' if m % 2 else ['kirmizi', 'mor', 'mavi'][q], lambda i, j: (0.95, 1.0, 0.85)[i], out=V((0, sgn, 0)))
                    k.tube(bot, 0.035, 'altin', 1.0, sides=3, cap=False)
                for m in (0, 4, 8):
                    if m or q == 0:
                        tassel(k, edge[m * 3] + V((0, sgn * 0.1, -0.35)), 1.0)
        # iki yanda yere inen perdeler: ortadan altın iple boğulmuş
        for sx in (-1, 1):
            x0, z0 = sx * 14.0, 11.5
            rows, H = [], 15
            for i in range(H + 1):
                t = i / H
                z = z0 * (1 - t) - 1.5 * t
                pinch = 1 - 0.72 * math.exp(-((z - 4.6) / 1.7) ** 2)
                row = []
                for j in range(25):
                    v = j / 24 * 2 - 1
                    f = math.sin(v * 17) * (0.10 + 0.24 * t) * (0.5 + 0.5 * pinch)
                    row.append(V((x0 + sx * (f + 1.6 * t * t), v * Y * pinch * (1 + 0.12 * t), z)))
                rows.append(row)
            k.sheet(rows, lambda i, j: ['pembe', 'krem', 'mor', 'krem', 'sari', 'krem', 'camgobegi', 'krem'][(j // 3) % 8], lambda i, j: 0.80 + 0.20 * (0.5 + 0.5 * math.sin((j / 24 * 2 - 1) * 17)), out=V((sx, 0, 0)))
            zc = 4.6
            t = (z0 - zc) / (z0 + 1.5)
            cx = x0 + sx * 1.6 * t * t
            k.tube([V((cx + 0.42 * math.cos(TAU * i / 14), 0.86 * math.sin(TAU * i / 14), zc)) for i in range(16)], 0.12, 'altin', 1.0, sides=6, cap=False)
            for y in (-0.35, 0.05):
                tassel(k, (cx + sx * 0.5, y, zc - 0.1), 1.6)
            # germe halatları, kazık, kum torbaları
            for sy in (-1, 1):
                k.tube([V((x0, sy * (Y + 0.3), 11.6)), V((sx * 17.0, sy * 5.6, 5.4)), V((sx * 19.6, sy * 8.2, -0.8))], 0.04, 'halat', 0.9, sides=4)
                k.box((sx * 19.3, sy * 7.9, -0.2), (0.18, 0.18, 1.6), 'ahsap', 0.8, rot=Matrix.Rotation(sx * 0.35, 3, 'Y'))
            for i in range(9):
                a = i * 0.7
                sandbag(k, (x0 + sx * (1.9 + 0.75 * math.cos(a)), 2.4 * math.sin(a * 1.31), -0.25 + 0.3 * (i % 2)), 1.7, rnd)
        # balonlar ve taşıma halatları
        for (x, z), (kind, s, up) in zip(sup, [('zikzak', 1.25, 4.2), ('helezon', 1.0, 3.4), ('zikzak', 0.95, 4.6), ('helezon', 1.3, 4.0)]):
            top = V((x * 1.03, 0.3 * math.copysign(1, x), z + up))
            mini_balloon(k, top, s, kind)
            for i in range(6):
                a = TAU * (i + 0.5) / 6
                m = top + V((0.56 * s * math.cos(a), 0.56 * s * math.sin(a), 0.05))
                e = V((x, math.copysign(Y * (0.35 if i in (0, 2, 3, 5) else 0.95), math.sin(a)), z + 0.05))
                k.tube([m, e], 0.028, 'halat', 1.0, sides=3, cap=False)
    make(build, (0,), ao=0.9, ground=None, view=(0.35, -1.0, 0.1), dist=2.3)


# ----------------------------------------------------------------------------- bayrak ipleri + rüzgâr tulumu
def bayrak():
    def build(k, d):
        top = 13.2
        P = {}
        for sx in (-1, 1):
            x = sx * 11.5
            k.lathe((x, 0, -2.5), [(0.19, 0), (0.18, 6), (0.12, top + 2.5)], 'krem', lambda p: 0.85 + 0.15 * smooth(0, 5, p.z), sides=10)
            hel = [V((x + (0.222 - 0.0009 * i) * math.cos(i * 0.6), (0.222 - 0.0009 * i) * math.sin(i * 0.6), i * top / 90)) for i in range(90)]
            k.sheet([[p - V((0, 0, 0.3)), p + V((0, 0, 0.3))] for p in hel], 'kirmizi' if sx < 0 else 'mavi', 1.0)
            k.lathe((x, 0, top), [(0.12, -0.1), (0.26, 0.0), (0.12, 0.1), (0.3, 0.34), (0.3, 0.46), (0.14, 0.72), (0.0, 0.95)], 'altin', 1.0, sides=12)
            for i in range(6):
                a = TAU * i / 6
                sandbag(k, (x + 0.62 * math.cos(a), 0.62 * math.sin(a), -0.15), 1.5, random.Random(i))
            P[sx] = x
        a, b = P[-1], P[1]
        for i, (y0, z, s, seed) in enumerate(((0, top - 0.15, 1.35, 1), (0, top - 0.75, 1.55, 2))):
            pts = sag((a, y0, z), (b, y0, z), s, 18)
            k.tube(pts, 0.03, 'halat', 1.0, sides=3, cap=False)
            pennants(k, pts, RAINBOW if i == 0 else ['krem', 'mercan', 'sari', 'camgobegi'], seed=seed, size=1.05 if i == 0 else 0.9)
        for sx in (-1, 1):
            for sy in (-1, 1):
                pts = sag((P[sx], 0, top - 0.3), (sx * 20.5, sy * 9.5, -0.6), 0.9, 14)
                k.tube(pts, 0.03, 'halat', 1.0, sides=3, cap=False)
                pennants(k, pts[:12], RAINBOW[::-1] if sy < 0 else ['pembe', 'krem', 'mavi', 'sari'], seed=5 + sy + sx * 2, size=0.85)
                k.box((sx * 20.4, sy * 9.4, -0.3), (0.16, 0.16, 1.5), 'ahsap', 0.8)
        # rüzgâr tulumu: çizgili, ucu sarkık
        c = V((P[1] + 0.2, 0, top - 0.6))
        k.tube([V((P[1] + 0.12 * math.cos(t), 0.12 * math.sin(t), c.z)) for t in [TAU * i / 8 for i in range(10)]], 0.04, 'celik', 1.0, sides=4, cap=False)
        path = [c + V((0.35 + 0.55 * i, 0.18 * math.sin(i * 0.9), -0.02 * i * i)) for i in range(11)]
        rings = [[p + V((0, (0.62 - 0.034 * i) * math.cos(TAU * j / 14), (0.62 - 0.034 * i) * math.sin(TAU * j / 14))) for j in range(14)] for i, p in enumerate(path)]
        k.loft(rings, lambda i, j: 'mercan' if i % 4 < 2 else 'krem', 1.0, False, False)
        k.tube([rings[0][j % 14] for j in range(16)], 0.04, 'celik', 1.0, sides=4, cap=False)
        for j in (0, 5, 9):
            k.tube([rings[0][j], c], 0.015, 'halat', 1.0, sides=3, cap=False)
    make(build, (0,), ao=0.6, view=(0.35, -1.0, 0.12), dist=2.3)


# ----------------------------------------------------------------------------- yere yatık, şişirilen balon
def sisen():
    def build(k, d):
        prof = [(1.5, 0), (2.6, 1.6), (4.3, 4.6), (5.4, 8.2), (5.5, 11.2), (4.6, 14.0), (2.8, 15.8), (0.3, 16.4)]

        def warp(p):
            # eksen +X'e yatar; alt taraf yere yayılır, üstte hafif çökme ve kırışık
            x, y, z = p.z, p.y, -p.x
            R = 3.6
            h = z + R * smooth(-2, 7, x) + 1.55 * (1 - smooth(-2, 7, x)) - 0.0
            q = V((x, y, h))
            w = 0.22 * fbm((x * 0.8, y * 0.35, z * 0.35), 1.0) + 0.09 * math.sin(x * 2.6 + y)
            q += V((0, y, z)).normalized() * w if abs(y) + abs(z) > 0.01 else V()
            if q.z < 0.35:
                over = 0.35 - q.z
                q.y *= 1 + over * 0.10
                q.z = 0.35 * math.exp(-over * 1.1) - 0.02
            return q
        env = Envelope(prof, 16, 12, bulge=0.06, warp=warp)
        cs = ['sari', 'kirmizi', 'sari', 'mor']
        env.build(k, lambda g, j: ('krem', 'krem', 1) if j in (7,) else (cs[g % 4], cs[g % 4], 1), 2, lambda a, v: 0.92, tape='krem', tape_w=0.05)
        # yan yatmış sepet ve brülör
        k.mx = Matrix.Translation((-5.4, 0, 1.12)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        basket(k, 0, bags=False, seed=3)
        k.mx = Matrix.Identity(4)
        for sy in (-1, 1):
            for z in (0.45, 1.8):
                k.tube([V((-4.0, sy * 0.72, z)), V((-2.2, sy * 0.55, 1.12 + (z - 1.12) * 0.75))], 0.06, 'deri', 1.0, sides=6)
        fr = [V((-2.2, sy * 0.55, z)) for sy, z in ((-1, 0.62), (1, 0.62), (1, 1.63), (-1, 1.63))]
        for i in range(4):
            k.tube([fr[i], fr[(i + 1) % 4]], 0.045, 'celik', 0.95, sides=6)
        Rx = Matrix.Rotation(math.pi / 2, 3, 'Y')
        for sy in (-0.26, 0.26):
            k.lathe((-2.3, sy, 1.12), [(0.05, -0.12), (0.1, -0.08), (0.1, 0.1), (0.2, 0.18), (0.22, 0.5), (0.19, 0.52)], 'celik', 0.9, sides=12, cap1=False, rot=Rx)
            k.lathe((-1.85, sy, 1.12), [(0.05, 0), (0.17, 0.3), (0.24, 0.9), (0.18, 1.9), (0.06, 2.8), (0.0, 3.2)], 'alev', lambda p: (1.0, 1.0 - 0.3 * smooth(-1, 1.2, p.x), 1.0 - 0.7 * smooth(-1.6, 0.8, p.x)), sides=8, rot=Rx)
        for g in range(0, 16, 2):
            m = env.at(g + 1e-4, 0)
            k.tube([min(fr, key=lambda f: (f - m).length), m], 0.02, 'celik', 0.75, sides=3, cap=False)
        # üfleyici fan: kafesli çember, pervane, ayak
        f = V((-3.0, -3.1, 1.0))
        face = (V((0.2, 0, 1.3)) - f)
        R = face.to_track_quat('Z', 'Y').to_matrix()
        k.lathe(f, [(0.95, -0.3), (1.02, -0.3), (1.02, 0.25), (0.95, 0.25), (0.95, -0.3)], 'tup', 0.95, sides=24, cap0=False, cap1=False, rot=R)
        for r in (0.3, 0.55, 0.8):
            k.tube([f + R @ V((r * math.cos(TAU * i / 20), r * math.sin(TAU * i / 20), 0.27)) for i in range(22)], 0.014, 'celik', 1.0, sides=3, cap=False)
        for i in range(8):
            a = TAU * i / 8
            k.tube([f + R @ V((0.1 * math.cos(a), 0.1 * math.sin(a), 0.27)), f + R @ V((0.97 * math.cos(a), 0.97 * math.sin(a), 0.27))], 0.014, 'celik', 1.0, sides=3, cap=False)
        k.lathe(f, [(0.16, -0.5), (0.2, -0.45), (0.2, 0.1), (0.1, 0.2)], 'celik', 0.8, sides=10, rot=R)
        for i in range(4):
            a = TAU * i / 4
            u, w = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
            k.sheet([[f + R @ (u * r - w * 0.14 + V((0, 0, -0.06))), f + R @ (u * r + w * 0.14 + V((0, 0, 0.08)))] for r in (0.18, 0.55, 0.9)], 'sari', 0.9)
        for s in (-1, 1):
            b = R @ V((s * 0.8, 0, 0))
            k.tube([f + b, V((f.x + b.x * 1.15, f.y + b.y * 1.15, 0)), V((f.x + b.x * 1.15 - 0.5, f.y + b.y * 1.15 - 0.6, 0.0))], 0.05, 'celik', 0.8, sides=5)
        # tepe halatı ve kazıklar
        e = env.fine[-1][1]
        k.tube([V((e, 0, 3.4)), V((e + 2.5, 0.6, 0.6)), V((e + 5.5, 1.4, 0.05)), V((e + 7, 0.6, 0.05))], 0.04, 'halat', 1.0, sides=4)
        for i, (x, y) in enumerate(((-6.6, 1.9), (-6.9, -1.7), (-1.0, 3.0))):
            sandbag(k, (x, y, 0), 1.5, random.Random(i))
    make(build, (0,), ao=1.0, ground=0.0, view=(-0.35, -1.0, 0.35), dist=2.3)


# ----------------------------------------------------------------------------- sönük balonlu kamp
def cylinder(k, c, rnd):
    x, y, z = c
    k.lathe(c, [(0.16, 0), (0.2, 0.05), (0.2, 0.8), (0.14, 0.93), (0.06, 0.97), (0.06, 1.06)], lambda i, j: 'celik' if i > 3 else 'tup', lambda p: rnd.uniform(0.9, 1.0) * (0.75 + 0.25 * smooth(0, 0.5, p.z - z)), sides=12)
    k.lathe((x, y, z + 0.92), [(0.13, 0), (0.14, 0.16), (0.12, 0.16)], 'celik', 0.8, sides=10, cap0=False, cap1=False)


def kamp():
    def build(k, d):
        rnd = random.Random(12)
        # yere serili sönük zarf: dilim şeritli kumaş, sırt sırt katlanmış
        cs = ['mavi', 'krem', 'turuncu', 'krem', 'pembe', 'krem', 'yesil', 'krem']
        NI, NJ = 34, 32
        grid = []
        for i in range(NI + 1):
            u = i / NI
            wid = 0.7 + 2.9 * math.sin(math.pi * min(1, 0.06 + u * 0.92)) ** 0.75
            row = []
            for j in range(NJ + 1):
                v = j / NJ * 2 - 1
                x = -1.0 + 9.5 * u
                y = v * wid + 0.5 * math.sin(u * 4)
                edge = smooth(1.0, 0.72, abs(v)) * smooth(0, 0.06, u) * smooth(1, 0.93, u)
                h = 0.62 * abs(math.sin(v * 7.5 + 1.6 * fbm((u * 3, v, 0), 1.0) + u * 2)) ** 1.6 + 0.42 * max(0, fbm((x * 0.7, y * 0.9, 2), 1.0)) + 0.12
                row.append(V((x, y - 0.4, h * edge - 0.1 * (1 - edge))))
            grid.append(row)
        k.sheet(grid, lambda i, j: cs[(j // 4) % 8], lambda i, j: 0.95 if j % 4 else 0.8, out=V((0, 0, 1)))
        # dik duran sepet
        k.mx = Matrix.Translation((-3.6, 0.4, 0.06)) @ Matrix.Rotation(0.35, 4, 'Z')
        basket(k, 0, seed=4)
        k.mx = Matrix.Identity(4)
        for i in range(5):                          # sepetten zarfa halatlar
            a, b = V((-2.6, 0.1 + 0.2 * i, 1.45)), V((-0.9, -0.9 + 0.35 * i, 0.12))
            k.tube([a, a.lerp(b, 0.5) - V((0, 0, 0.45)), b], 0.025, 'halat', 0.95, sides=3, cap=False)
        for c in ((-5.6, -1.3, 0), (-5.95, -0.75, 0), (-5.35, -0.7, 0)):
            cylinder(k, c, rnd)
        for i in range(7):                          # torba yığını
            sandbag(k, (-3.0 + (i % 4) * 0.62 + (0.3 if i > 3 else 0), -2.4 + 0.12 * (i % 2), 0.42 * (i // 4)), 1.25, rnd)
        # kapaklı hasır sandık ve üstünde katlı kumaş
        for z, h, s in ((0.45, 0.8, 1.0), (0.92, 0.16, 1.06)):
            for r in range(5 if s == 1 else 1):
                hh = h / (5 if s == 1 else 1)
                loop = rrect(1.5 * s, 0.95 * s, 0.12, 28)
                a = [V((p.x - 5.5, p.y + 2.1, z - h / 2 + r * hh)) for p in loop]
                b = [V(((p.x * 1.02) - 5.5, (p.y * 1.02) + 2.1, z - h / 2 + (r + 0.5) * hh)) for p in loop]
                c = [p + V((0, 0, hh)) for p in a]
                k.loft([a, b, c], 'hasir', 0.78 + 0.18 * (r % 2), False, s != 1)
        for i, c in enumerate(('mor', 'sari', 'kirmizi')):
            k.box((-5.5 + 0.05 * i, 2.1, 1.06 + 0.12 * i), (0.95 - 0.06 * i, 0.62, 0.11), c, 1.0, rot=Matrix.Rotation(0.1 * i - 0.1, 3, 'Z'), ch=0.05)
        for i in range(3):                          # halat kangalı
            k.tube([V((-1.4 + (0.5 - 0.05 * i) * math.cos(TAU * t / 18), 2.9 + (0.5 - 0.05 * i) * math.sin(TAU * t / 18), 0.06 + 0.1 * i)) for t in range(20)], 0.06, 'halat', 0.9, sides=5, cap=False)
        # fenerli kanca direği
        k.tube([V((-6.6, 1.2, -0.6)), V((-6.6, 1.2, 2.7)), V((-6.5, 1.2, 3.0)), V((-6.2, 1.2, 3.05)), V((-6.0, 1.2, 2.85))], 0.045, 'ahsap', 0.8, sides=6)
        k.lathe((-6.0, 1.2, 2.2), [(0.16, 0), (0.16, 0.05), (0.02, 0.06)], 'altin', 0.9, sides=8)
        k.lathe((-6.0, 1.2, 2.25), [(0.1, 0), (0.14, 0.15), (0.1, 0.32)], 'alev', 1.0, sides=8)
        k.lathe((-6.0, 1.2, 2.56), [(0.18, 0), (0.05, 0.14), (0.03, 0.28)], 'altin', 0.9, sides=8)
    make(build, (0,), ao=0.8, ground=0.0, view=(-0.55, -1.0, 0.45), dist=2.2)


# ----------------------------------------------------------------------------- doğa
def cicek():
    def build(k, d):
        rnd = random.Random(3)
        for i in range(28):
            a, r = rnd.uniform(0, TAU), 1.25 * math.sqrt(rnd.random())
            b = V((r * math.cos(a), r * math.sin(a), -0.15))
            h, w = rnd.uniform(0.35, 0.75), 0.045
            o = V((math.cos(a), math.sin(a), 0)) * rnd.uniform(0.05, 0.35)
            t = V((-math.sin(a + 0.6), math.cos(a + 0.6), 0)) * w
            m = b + V((0, 0, h * 0.6)) + o * 0.35
            k.sheet([[b - t, b + t], [m - t * 0.8, m + t * 0.8], [b + V((0, 0, h)) + o, b + V((0, 0, h)) + o + t * 0.1]], 'ot' if i % 3 else 'ot_koyu', lambda i, j: (0.5, 0.85, 1.0)[i])
        for i in range(11):
            a, r = rnd.uniform(0, TAU), 1.15 * math.sqrt(rnd.random())
            b = V((r * math.cos(a), r * math.sin(a), -0.1))
            top = b + V((rnd.uniform(-0.12, 0.12), rnd.uniform(-0.12, 0.12), rnd.uniform(0.6, 1.05)))
            k.tube([b, b.lerp(top, 0.5) + V((0.03, 0, 0)), top], 0.013, 'ot_koyu', 0.9, sides=3, cap=False)
            tilt = Matrix.Rotation(rnd.uniform(0.2, 0.7), 3, V((math.cos(a), math.sin(a), 0)))
            kind = i % 3
            slot, n, L, up = [('kirmizi', 5, 0.17, 0.75), ('krem', 9, 0.16, 0.12), ('mor', 6, 0.14, 0.5)][kind]
            for p in range(n):
                th = TAU * p / n
                u, s = V((math.cos(th), math.sin(th), 0)), V((-math.sin(th), math.cos(th), 0))
                w = L * (0.62 if kind == 0 else 0.26 if kind == 1 else 0.42)
                pts = [V((0, 0, 0)), u * L * 0.6 + s * w + V((0, 0, L * up * 0.6)), u * L + V((0, 0, L * up)), u * L * 0.6 - s * w + V((0, 0, L * up * 0.6))]
                k.new()
                k.face([top + tilt @ q for q in pts], slot, [0.7, 1, 1, 1], out=tilt @ V((0, 0, 1)))
            k.lathe(top + tilt @ V((0, 0, 0.0)), [(0.045, 0), (0.05, 0.03), (0.0, 0.06)], 'sari' if kind else 'gece', 1.0, sides=6, rot=tilt)
    make(build, (0,), ao=0.3, ground=0.0, view=(0.7, -1, 0.5), dist=2.3)


def leafy(k, c, r, sc, seed, seg=12, ring=8):
    """Yumuşak yaprak kütlesi: yumrulu küre, altı koyu."""
    c = V(c)
    rings = []
    for i in range(ring + 1):
        ph = math.pi * i / ring
        row = []
        for j in range(seg):
            th = TAU * (j + 0.5 * (i % 2)) / seg
            n = V((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), -math.cos(ph)))
            q = r * (1 + 0.2 * fbm(n * 1.3 + V((seed, seed * 2, 0)), 1.0))
            row.append(c + V((n.x * sc[0], n.y * sc[1], n.z * sc[2])) * q)
        rings.append(row)
    k.loft(rings, 'ot_koyu', lambda p: 0.62 + 0.38 * smooth(-r * sc[2], r * sc[2] * 0.7, p.z - c.z), False, False)


def agac():
    def build(k, d):
        rnd = random.Random(8)
        k.tube([V((0, 0, -0.8)), V((0.05, 0, 0.6)), V((0.2, 0.05, 2.4)), V((0.1, 0, 4.6))], [0.5, 0.34, 0.26, 0.12], 'govde', 0.9, sides=8)
        for a, z in ((0.4, 2.3), (2.5, 2.7), (4.4, 2.5)):
            k.tube([V((0.18, 0, z - 0.4)), V((0.9 * math.cos(a), 0.9 * math.sin(a), z + 0.6)), V((1.5 * math.cos(a), 1.5 * math.sin(a), z + 1.5))], [0.14, 0.1, 0.05], 'govde', 0.85, sides=5)
        leafy(k, (0, 0, 5.2), 2.1, (1.1, 1.1, 1.0), 1, 14, 8)
        for i in range(7):
            a = TAU * i / 7 + rnd.uniform(-0.2, 0.2)
            leafy(k, (1.75 * math.cos(a), 1.75 * math.sin(a), 4.3 + 0.9 * (i % 3)), rnd.uniform(1.1, 1.45), (1, 1, 0.9), i + 3, 10, 6)
        leafy(k, (0.2, 0.1, 6.9), 1.35, (1, 1, 0.85), 20, 10, 6)
    make(build, (0,), ao=1.6, ground=0.0, view=(0.7, -1, 0.2), dist=2.4, angle=85)


def tepeler():
    """Uzak tepe sırası (x boyunca 300 m): yumuşak sırtlar, tarla şeritleri, sırtta ağaç kümeleri."""
    def build(k, d):
        rnd = random.Random(21)

        def hz(x, y):
            e = smooth(0, 60, 150 - abs(x))
            return (-4 + (34 * smooth(-10, 75, y) * (0.62 + 0.38 * math.sin(x * 0.026 + 0.8)) + 9 * math.sin(x * 0.055 + y * 0.03) * smooth(0, 50, y)) + 5 * fbm((x * 0.02, y * 0.03, 4), 1.0) * smooth(0, 40, y)) * e - 6 * (1 - e)
        nx, ny = 48, 12
        g = [[V((-150 + 300 * i / nx, 80 * j / ny, hz(-150 + 300 * i / nx, 80 * j / ny))) for j in range(ny + 1)] for i in range(nx + 1)]
        k.sheet(g, 'tepe', lambda i, j: tuple(c * (0.8 + 0.2 * smooth(0, 9, j)) for c in (1 - 0.35 * smooth(-0.1, 0.3, fbm((i * 0.22, j * 0.45, 9), 1.0)), 1 - 0.2 * smooth(-0.1, 0.3, fbm((i * 0.22, j * 0.45, 9), 1.0)), 1.0)), out=V((0, -0.3, 1)))
        for q in range(26):
            x, y = rnd.uniform(-125, 125), rnd.uniform(18, 74)
            for i in range(rnd.randint(2, 5)):
                px, py = x + rnd.uniform(-8, 8), y + rnd.uniform(-3, 3)
                r = rnd.uniform(1.6, 3.0)
                leafy(k, (px, py, hz(px, py) + r * 0.8), r, (1, 1, 1.15), q + i, 7, 4)
    make(build, (0,), ao=8.0, view=(0.1, -1.0, 0.25), dist=2.2)

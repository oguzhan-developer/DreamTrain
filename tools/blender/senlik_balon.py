"""Şenlik balonları (models/senlik_balon_*.py, senlik_minik.py). Sepet tabanı z = 0; ağız z ≈ 5,4; çap 11–16 m."""
import math
import random

from mathutils import Matrix, Vector as V

from senlik_ortak import (TAU, Envelope, Kit, basket, crown, make, rig, scallop, skirt, smooth, trail_rope)

MZ = 5.4


def shade_v(env):
    """Alta doğru ısınan, tepeye doğru hafif koyulaşan kumaş geçişi."""
    def fn(a, v):
        t = v / env.rows
        return 0.88 + 0.12 * smooth(0.0, 0.35, t) - 0.10 * smooth(0.75, 1.0, t)
    return fn


def gear(k, env, d, slots, seed, skirt_n=16):
    lod = 0 if d == 0 else 1
    r, z = env.fine[0]
    if d < 2:
        basket(k, lod, seed=seed)
        rig(k, z, r, lod)
        skirt(k, env, slots, n=skirt_n, detail=lod)
    else:
        k.box((0, 0, 0.8), (2.4, 2.0, 1.6), 'hasir', 0.9)
        k.lathe((0, 0, 3.4), [(0.1, 0), (0.3, 0.6), (0.0, 1.9)], 'alev', 1.0, sides=4)
    if d == 0:
        crown(k, env)
        trail_rope(k, 1.1, -1.25, 1.35, 7.0, seed)


SUB = {0: 2, 1: 2, 2: 1}


def star(k, env, a, v, r, slot='altin', pts=5, rot=0.0, inner=0.42):
    """Yüzeye dikili yıldız aplik."""
    c = env.at(a, v, 0.09)
    n = env.normal(a, v)
    t = V((0, 0, 1)).cross(n).normalized()
    b = n.cross(t)
    ring = []
    for i in range(pts * 2):
        th = math.pi * i / pts + math.pi / 2 + rot
        rr = r if i % 2 == 0 else r * inner
        x, y = rr * math.cos(th), rr * math.sin(th)
        # yüzey eğriliğine uy
        ring.append(c + t * x + b * y - n * (x * x + y * y) / 15.0)
    k.new()
    for i in range(pts * 2):
        k.face([c + n * 0.05, ring[i], ring[(i + 1) % (pts * 2)]], slot, [1.0, 0.88, 0.88], out=n)


# ---- A: gökkuşağı helezonu (klasik damla)
def helezon():
    cols = ['kirmizi', 'turuncu', 'sari', 'yesil', 'camgobegi', 'mavi', 'mor', 'pembe']
    prof = [(1.55, MZ), (2.9, 7.2), (5.0, 10.3), (6.75, 14.2), (7.2, 17.2), (6.6, 20.3), (4.7, 22.8), (2.2, 24.0), (0.3, 24.3)]

    def build(k, d):
        env = Envelope(prof, 16, 14, bulge=0.045, puff=0.05)
        env.build(k, lambda g, j: (cols[(g + j) % 8], cols[(g + j + 1) % 8], -1), SUB[d], shade_v(env), tape='krem' if d == 0 else None, tape_w=0.045)
        gear(k, env, d, ['kirmizi', 'sari', 'mavi', 'krem'], 1)
    make(build, (0, 1, 2), ao=0.6)


# ---- B: yıldızlı gece (uzun, zarif; altın kavisler ve püsküller)
def yildizli():
    prof = [(1.5, MZ), (2.3, 7.6), (3.9, 11.0), (5.4, 15.2), (6.0, 19.0), (5.75, 22.4), (4.5, 25.3), (2.4, 27.0), (0.3, 27.5)]

    def build(k, d):
        env = Envelope(prof, 14, 14, bulge=0.06)

        def pat(g, j):
            if j < 4:
                s = 'pembe' if (g + j) % 2 else 'mor'
                return s, ('mor' if (g + j) % 2 else 'pembe') if j == 3 else s, 1 if g % 2 else -1
            if j == 12:
                return 'gece', 'altin', 1 if g % 2 else -1
            if j == 13:
                return 'altin', 'altin', 1
            s = 'gece' if g % 2 else 'gece2'
            return s, s, 1
        env.build(k, pat, SUB[d], shade_v(env), tape='altin' if d == 0 else None, tape_w=0.045)
        if d < 2:
            scallop(k, env, 7.35, 1.7, lambda g: 'krem' if g % 2 else 'pembe', per=2, n=10 if d == 0 else 4, tassel=d == 0, trim='altin' if d == 0 else None, off=0.12)
            for g in range(14):
                star(k, env, g + 0.5, 9.0 + (g % 2) * 1.35, 0.95 if g % 2 else 0.62, rot=0.2 * (g % 3 - 1), slot='altin' if g % 2 else 'krem')
                if d == 0:
                    star(k, env, g + 0.5, 11.2 - (g % 2) * 2.6, 0.3, slot='krem', pts=4, inner=0.35)
        gear(k, env, d, ['mor', 'altin'], 2, 14)
    make(build, (0, 1, 2), ao=0.6)


# ---- C: zikzak (basık, geniş omuzlu)
def zikzak():
    bands = ['krem', 'camgobegi', 'krem', 'mercan', 'sari', 'mercan', 'krem', 'camgobegi', 'mavi', 'camgobegi', 'krem', 'mercan', 'sari', 'sari', 'sari']
    prof = [(1.6, MZ), (3.6, 7.0), (6.3, 9.6), (7.9, 12.9), (8.1, 15.8), (7.1, 18.5), (4.8, 20.4), (2.1, 21.2), (0.3, 21.4)]

    def build(k, d):
        env = Envelope(prof, 20, 13, bulge=0.035, puff=0.04)
        env.build(k, lambda g, j: (bands[j], bands[j + 1], 1 if g % 2 else -1), SUB[d], shade_v(env), tape='bant' if d == 0 else None, tape_w=0.04)
        gear(k, env, d, ['mercan', 'krem', 'camgobegi'], 3, 20)
    make(build, (0, 1, 2), ao=0.6)


# ---- D: lale (derin loblu, taç yapraklı)
def lale():
    prof = [(1.5, MZ), (3.4, 6.7), (5.7, 9.0), (6.7, 12.0), (6.5, 14.8), (5.5, 17.6), (3.9, 19.8), (2.0, 21.0), (0.3, 21.2)]

    def build(k, d):
        env = Envelope(prof, 10, 12, bulge=0.17)
        cs = ['pembe', 'lila']

        def pat(g, j):
            s = 'krem' if j == 8 else cs[g % 2]
            return s, s, 1

        def sh(a, v):
            u = a - math.floor(a)
            t = v / env.rows
            return (0.80 + 0.20 * math.sin(math.pi * u) ** 0.6) * (0.9 + 0.1 * smooth(0, 0.4, t))
        env.build(k, pat, {0: 4, 1: 3, 2: 2}[d], sh, tape='altin' if d == 0 else None, tape_w=0.06)
        if d < 2:
            nn = 10 if d == 0 else 5
            scallop(k, env, 11.6, 2.6, 'yesil', off=0.10, n=nn, trim='altin' if d == 0 else None)
            scallop(k, env, 6.0, 1.5, lambda g: 'mor' if g % 2 else 'sari', off=0.12, n=nn, tassel=d == 0, trim='altin' if d == 0 else None)
        gear(k, env, d, ['pembe', 'krem'], 4, 10)
    make(build, (0, 1, 2), ao=0.6)


# ---- E: demet (sepeti taşıyan onlarca küçük balon — eski dünyanın balonları)
def ball(k, c, r, slot, up, sides, rings, knot=True):
    """Lateks balon: hafif damla biçimi, düğüm. up: ipin tersi yön."""
    R = V(up).to_track_quat('Z', 'Y').to_matrix()
    prof = []
    for i in range(rings + 1):
        t = math.pi * i / rings
        rr = math.sin(t) * (1 - 0.10 * math.cos(t) * -1 * 0)
        z = -math.cos(t)
        if z < 0:
            rr *= 1 - 0.16 * z * z
            z *= 1.18
        prof.append((max(0.0, rr) * r, z * r))
    c = V(c)

    def col(p):
        q = R.transposed() @ (p - c)
        return 0.80 + 0.20 * smooth(-1.1, 0.5, q.z / r)
    k.lathe(c, prof, slot, col, sides=sides, cap0=False, cap1=False, rot=R)
    if knot:
        k.lathe(c - R @ V((0, 0, r * 1.18)), [(0.11 * r, -0.12 * r), (0.03 * r, -0.02 * r), (0.09 * r, 0.05 * r)], slot, 0.8, sides=6, rot=R)


def demet():
    cols = ['kirmizi', 'sari', 'mavi', 'yesil', 'pembe', 'turuncu', 'mor', 'camgobegi']

    def build(k, d):
        rnd = random.Random(9)
        items, tries = [], 0
        N = {0: 46, 1: 46, 2: 26}[d]
        while len(items) < N and tries < 9000:
            tries += 1
            u, th = rnd.uniform(-1, 1), rnd.uniform(0, TAU)
            s = math.sqrt(1 - u * u)
            rr = rnd.random() ** 0.33
            p = V((5.6 * rr * s * math.cos(th), 5.6 * rr * s * math.sin(th), 15.0 + (6.0 if u > 0 else 5.0) * rr * u))
            r = rnd.uniform(1.15, 1.65) * (1.35 if d == 2 else 1)
            if all((p - q).length > (r + s2) * 0.97 for q, s2 in items):
                items.append((p, r))
        knot = V((0, 0, 4.6))
        for i, (p, r) in enumerate(items):
            up = (p - knot).normalized()
            s = {0: (14, 9), 1: (7, 5), 2: (6, 4)}[d]
            ball(k, p, r, cols[i % 8], up.lerp(V((0, 0, 1)), 0.35).normalized(), s[0], s[1], d == 0)
            if d < 2:
                b = p - up * r * 1.15
                k.tube([knot, knot.lerp(b, 0.5) + V((0, 0, -0.15)), b], 0.018 if d == 0 else 0.03, 'krem', 0.9, sides=3, cap=False)
        if d == 2:
            k.box((0, 0, 0.8), (2.4, 2.0, 1.6), 'hasir', 0.9)
            return
        basket(k, d, seed=7)
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            k.tube([V((sx * 1.05, sy * 0.85, 1.45)), V((sx * 0.5, sy * 0.4, 3.2)), knot], 0.045, 'halat', 1.0, sides=5 - d, cap=False)
        k.lathe(knot, [(0.05, -0.3), (0.2, -0.18), (0.24, 0.0), (0.16, 0.2), (0.05, 0.3)], 'halat', 0.85, sides=8)
        if d == 0:
            for sg in (-1, 1):                      # kurdele fiyonk
                pts = [knot + V((sg * (0.2 + 1.5 * math.sin(math.pi * t)), -0.25, 0.75 * math.sin(TAU * t) * (0.6 + 0.4 * t))) for t in [i / 10 for i in range(11)]]
                k.sheet([[p + V((0, -0.16, 0)), p + V((0, 0.16, 0))] for p in pts], 'kirmizi', 0.95)
                tail = [knot + V((sg * (0.15 + 0.35 * t + 0.12 * math.sin(t * 5)), -0.3, -2.2 * t)) for t in [i / 8 for i in range(9)]]
                k.sheet([[p + V((-0.15, 0, 0)), p + V((0.15, 0, 0))] for p in tail], 'kirmizi', lambda i, j: 1.0 - 0.02 * i, out=V((0, -1, 0)))
            trail_rope(k, 1.1, -1.25, 1.35, 7.0, 5)
    make(build, (0, 1, 2), ao=0.6)


# ---- küçük tek balon (oyunda örnek rengi alır)
def minik():
    def build(k, d):
        ball(k, (0, 0, 0), 0.62, 'krem', (0, 0, 1), 13, 9)
        pts = [V((0.09 * math.sin(i * 1.1) * i / 8, 0.07 * math.cos(i * 0.9) * i / 8, -0.8 - 2.3 * i / 8)) for i in range(9)]
        k.tube(pts, 0.012, 'krem', 0.95, sides=3, cap=False)
    make(build, (0,), ao=0.1, view=(0.7, -1, 0.1), dist=2.4)

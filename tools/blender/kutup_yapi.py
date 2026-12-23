"""Salonun taşıyıcıları ve büyük yapıları: ray üstü kemer (kemer), yıldız resimli tonoz (tavan), avize,
sarmal merdivenli kitap kulesi (kule), dev gök küresi (kure), durmuş anıt saat (saat), uzak galeri ve uçan ada."""
import math

from kutup_ortak import EMISSIVE, PI, TAU, UP, Kit, LEATHER, Matrix, Shelf, V, capital, cmul, done, fbm, random, smooth, spline, start
from kutup_duvar import FROZEN, clock_face, console, hand, panel

RX = Matrix.Rotation(PI / 2, 3, 'X')      # +Z → -Y (öne)


def candle(k, p, h=0.42, r=0.07, lod=0):
    """Mum ve alevi; p mumun dibi."""
    p = V(p)
    s = 4 if lod else 6
    if not lod:
        k.lathe(p, [(r * 0.7, -0.1), (r * 2.0, -0.02), (r * 2.1, 0.03), (r * 1.1, 0.02)], 'yaldiz', sides=7)
    k.lathe(p, [(r, 0), (r * 0.9, h), (0.0, h)], 'kagit', sides=s)
    q = p + V((0, 0, h + 0.03))
    k.lathe(q, [(0.0, 0.0), (r * 0.75, 0.09), (r * 0.5, 0.2), (0.0, 0.34)], 'alev', sides=s)


# ============================================================================= ray üstü kemer
SPR = 16.4          # kemer başlangıcı
EA, EB = 11.55, 7.6  # iç elips yarıçapları


def kemer(lod=0):
    start((0.45, -1.0, 0.05), 2.0)
    k = Kit()
    hy = 0.95
    for s in (-1, 1):
        X = lambda a, b: tuple(sorted((s * a, s * b)))
        # paye
        a, b = X(11.3, 13.02)             # duvar yüzünde biter: rafların içine girmez
        k.box(a, b, -hy - 0.2, hy + 0.2, -0.95, 1.5, 'mermer_koyu', 1.0, 'fblr')
        k.box(a, b, -hy, hy, 1.5, 14.8, 'tas', 0.95, 'fblr')
        cx = s * 11.05
        sides = 8 if lod else 20
        # sütun: kaide, yeşil mermer gövde, yaldız başlık
        k.box(cx - 0.8, cx + 0.8, -0.8, 0.8, -0.95, 1.3, 'mermer_koyu', 1.0, 'fblrt')
        k.lathe((cx, 0, 1.3), [(0.78, 0), (0.78, 0.14), (0.68, 0.2), (0.62, 0.3), (0.7, 0.4), (0.66, 0.5), (0.56, 0.56)] if not lod else [(0.76, 0), (0.56, 0.56)], 'yaldiz', sides=sides)
        k.lathe((cx, 0, 1.8), [(0.56, 0), (0.57, 1.2), (0.565, 3.6), (0.54, 6), (0.51, 8.6), (0.47, 11.3)] if not lod else [(0.56, 0), (0.47, 11.3)], 'mermer', sides=sides)
        k.lathe((cx, 0, 13.1), [(0.47, 0), (0.56, 0.05), (0.56, 0.14), (0.48, 0.18), (0.5, 0.6), (0.68, 1.15), (0.86, 1.4)] if not lod else [(0.47, 0), (0.5, 0.6), (0.86, 1.4)], 'yaldiz', 0.9, sides=sides)
        k.box(cx - 0.92, cx + 0.92, -0.92, 0.92, 14.5, 14.8, 'yaldiz', 1.0, 'fblrtd')
        if not lod:
            for i in range(8):                       # akantus
                a0 = TAU * (i + 0.5) / 8
                d, t = V((math.cos(a0), math.sin(a0), 0)), V((-math.sin(a0), math.cos(a0), 0))
                c = V((cx, 0, 13.3))
                k.sheet([[c + d * 0.5 - t * 0.17, c + d * 0.56, c + d * 0.5 + t * 0.17],
                         [c + d * 0.6 - t * 0.17 + UP * 0.5, c + d * 0.68 + UP * 0.5, c + d * 0.6 + t * 0.17 + UP * 0.5],
                         [c + d * 0.82 - t * 0.06 + UP * 0.72, c + d * 0.94 + UP * 0.66, c + d * 0.82 + t * 0.06 + UP * 0.72]],
                        'yaldiz', lambda i, j: (0.65, 0.85, 1.0)[i], out=d + UP * 0.2)
        # saçak bloğu
        a, b = X(10.0, 13.5)
        prof = [(14.8, 0.0), (15.1, 0.0), (15.16, 0.08), (15.7, 0.08), (15.85, 0.3), (16.15, 0.34), (16.4, 0.42)]
        k.group += 1
        for (z0, e0), (z1, e1) in zip(prof, prof[1:]):
            r0 = [(s * (10.15 - e0), -hy - e0, z0), (s * 13.5, -hy - e0, z0), (s * 13.5, hy + e0, z0), (s * (10.15 - e0), hy + e0, z0)]
            r1 = [(s * (10.15 - e1), -hy - e1, z1), (s * 13.5, -hy - e1, z1), (s * 13.5, hy + e1, z1), (s * (10.15 - e1), hy + e1, z1)]
            for i, d in ((0, (0, -1, 0)), (2, (0, 1, 0)), (3, (-s, 0, 0))):
                j = (i + 1) % 4
                k.face([r0[i], r0[j], r1[j], r1[i]], 'yaldiz' if z0 in (15.1, 16.15) else 'tas', 1.0, out=V(d) + UP * (e0 - e1))
        k.face([(s * 10.15, -hy, 14.8), (s * 13.5, -hy, 14.8), (s * 13.5, hy, 14.8), (s * 10.15, hy, 14.8)], 'tas', 0.8, out=(0, 0, -1))
        k.face([(s * 9.73, -hy - 0.42, 16.4), (s * 13.5, -hy - 0.42, 16.4), (s * 13.5, hy + 0.42, 16.4), (s * 9.73, hy + 0.42, 16.4)], 'tas', 1.0, out=(0, 0, 1))
        if not lod:
            # paye yüzünde pano ve iki kollu mumluk (yanlarda, sütunun iki yanında)
            for sy in (-1, 1):
                k.mx = Matrix.Rotation(PI if sy > 0 else 0, 4, 'Z')
                xa, xb = sorted((s * 11.68 * (1 if sy < 0 else -1), s * 12.88 * (1 if sy < 0 else -1)))
                for z0, z1 in ((2.2, 7.4), (8.2, 14.2)):
                    panel(k, xa, xb, z0, z1, -hy, 'tas', 0.06, 0.2)
                k.mx = Matrix.Identity(4)
                b0 = V((s * 11.2, sy * 0.55, 4.7))
                e = V((s * 10.55, sy * 0.95, 4.75))
                k.tube([b0, b0.lerp(e, 0.4) - UP * 0.32, b0.lerp(e, 0.8) - UP * 0.2, e], [0.05, 0.045, 0.04, 0.035], 'yaldiz', sides=5)
                candle(k, e + UP * 0.08, 0.36, 0.07)
    # kaburga: elips boyunca kesit süpürülür
    n = 16 if lod else 36
    H = 1.15
    prof = [(0.0, -hy + 0.25), (0.0, -hy), (0.25, -hy), (0.3, -hy - 0.12), (0.5, -hy - 0.12), (0.6, -hy + 0.02), (H, -hy + 0.02)]
    if lod:
        prof = [(0.0, -hy), (H, -hy)]
    prof = prof + [(r, -y) for r, y in prof[::-1]]
    slot = lambda i: 'yaldiz' if not lod and i in (3, len(prof) - 5) else 'tas'
    pt = lambda a, r, y: V((-math.cos(a) * (EA + r), y, SPR + math.sin(a) * (EB + r)))
    k.group += 1
    for i in range(n):
        a0, a1 = PI * i / n, PI * (i + 1) / n
        for q in range(len(prof)):
            (r0, y0), (r1, y1) = prof[q], prof[(q + 1) % len(prof)]
            f = [pt(a0, r0, y0), pt(a1, r0, y0), pt(a1, r1, y1), pt(a0, r1, y1)]
            am = (a0 + a1) / 2
            rad = V((-math.cos(am), 0, math.sin(am)))
            nn = rad * (-(y1 - y0)) + V((0, r1 - r0, 0))
            if q < len(prof) // 2 and r1 > r0 or q == len(prof) - 1 or True:
                # kesit çevresi: (0,-)…(H,-),(H,+)…(0,+): dış yön = teğet × kesit yönü
                nn = V((0, 0, 0)) + rad * (y1 - y0) - V((0, 1, 0)) * (r1 - r0)
            top = q == len(prof) // 2 - 1
            if top and lod:
                pass
            k.face(f, slot(q), 0.95 if q != len(prof) - 1 else 0.9, out=nn)
    if not lod:
        # iç yüzde kasetler ve rozetler
        m = 15
        for i in range(m):
            a = PI * (i + 0.5) / m
            if abs(i - m // 2) < 1:
                continue
            c = pt(a, -0.0, 0)
            rad = V((-math.cos(a) / EA, 0, math.sin(a) / EB)).normalized()
            t = V((rad.z, 0, -rad.x))
            y = V((0, 1, 0))
            R = Matrix((t, y, -rad)).transposed()
            if R.determinant() < 0:
                R = Matrix((-t, y, -rad)).transposed()
            hw, hl = 0.52, 0.62
            for sa, sb, (u0, u1, v0, v1) in ((0, 0, (-hl, hl, -hw, -hw + 0.09)), (0, 0, (-hl, hl, hw - 0.09, hw)), (0, 0, (-hl, -hl + 0.09, -hw, hw)), (0, 0, (hl - 0.09, hl, -hw, hw))):
                q = [c + R @ V((u, v, 0.05)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
                k.face(q, 'yaldiz', 0.95, out=-rad)
            k.lathe(c, [(0.3, 0.0), (0.27, 0.08), (0.14, 0.1), (0.1, 0.18), (0.0, 0.2)], 'yaldiz', 0.95, sides=8, rot=R)
        # kilit taşı: kartuş
        for sy in (-1, 1):
            z = SPR + EB
            c = V((0, sy * (hy + 0.12), z + 0.55))
            Rf = Matrix.Rotation(PI / 2 * (1 if sy < 0 else -1), 3, 'X')
            k.lathe(c, [(0.95, 0.0), (0.95, 0.12), (0.78, 0.2), (0.7, 0.1), (0.66, 0.1)], 'yaldiz', sides=18, sc=(0.8, 1.05), rot=Rf)
            k.lathe(c, [(0.68, 0.08), (0.4, 0.2), (0.0, 0.24)], 'mermer', sides=18, sc=(0.8, 1.05), rot=Rf)
    done(k, 'kemer', 6000 if not lod else 700, ao_dist=1.4, angle=38)


# ============================================================================= tonoz
def tavan(lod=0):
    start((0.25, -1.0, -0.9), 1.7)
    k = Kit()
    L, A, B, Z = 15.0, 12.7, 8.25, 16.9
    n = 12 if lod else 20
    P = lambda a, y, d=0.0: V((-math.cos(a) * (A - d), y, Z + math.sin(a) * (B - d)))
    ny = 2 if lod else 6
    ys = [-L + 2 * L * i / ny for i in range(ny + 1)]
    def paint(i, j):
        t = math.sin(PI * i / n)
        c = 0.55 + 0.45 * (1 - t) ** 1.2 + 0.1 * fbm(P(PI * i / n, ys[j]), 0.12)
        return (min(1, c * 1.05), min(1, c * 1.0), min(1, c))
    k.sheet([[P(PI * i / n, y) for y in ys] for i in range(n + 1)], 'lacivert', paint, out=lambda q: V((0, 0, Z)) - V(((q[0].x + q[2].x) / 2, 0, (q[0].z + q[2].z) / 2)))
    # enine ve boyuna yaldız/krem kuşaklar
    def strap(pts0, pts1, d, mat, c=1.0):
        k.group += 1
        for a in range(len(pts0) - 1):
            q = [pts0[a][0], pts0[a + 1][0], pts1[a + 1][0], pts1[a][0]]
            m = sum(q, V()) / 4
            o = V((0, m.y, Z)) - m
            k.face(q, mat, c, out=o)
            for w, sg in ((pts0, -1), (pts1, 1)):
                e = [w[a][0], w[a + 1][0], w[a + 1][1], w[a][1]]
                side = (pts1[a][0] - pts0[a][0]) * sg
                k.face(e, mat, c * 0.7, out=side)
    for y in ((0,) if lod else (-10, -5, 0, 5, 10)):
        w = 0.32
        g = lambda yy: [(P(PI * i / n, yy, 0.28), P(PI * i / n, yy, 0)) for i in range(n + 1)]
        strap(g(y - w), g(y + w), 0.2, 'tas', 0.95)
        if not lod:
            g2 = lambda yy: [(P(PI * i / n, yy, 0.31), P(PI * i / n, yy, 0.27)) for i in range(n + 1)]
            strap(g2(y - 0.1), g2(y + 0.1), 0.02, 'yaldiz')
    for a in ((PI / 2,) if lod else (PI * 0.2, PI * 0.36, PI * 0.5, PI * 0.64, PI * 0.8)):
        da = 0.022
        g = lambda aa: [(P(aa, y, 0.24), P(aa, y, 0)) for y in (-L, L)]
        strap(g(a - da), g(a + da), 0.2, 'tas', 0.95)
    # kenar kirişi (duvar olmayan açıklıkları da geçer)
    for s in (-1, 1):
        prof = [(12.2, 15.95), (12.2, 16.35), (12.05, 16.42), (12.05, 16.6), (12.4, 16.95), (12.7, 16.95)]
        k.group += 1
        for i, ((xa, za), (xb, zb)) in enumerate(zip(prof, prof[1:])):
            k.face([(s * xa, -L, za), (s * xa, L, za), (s * xb, L, zb), (s * xb, -L, zb)], 'yaldiz' if i == 2 else 'tas', 1.0, out=(-s, 0, 0) if zb - za > 0.05 and xb >= xa - 0.2 else (0, 0, 1))
        k.face([(s * 12.2, -L, 15.95), (s * 12.2, L, 15.95), (s * 13.5, L, 15.95), (s * 13.5, -L, 15.95)], 'tas', 0.8, out=(0, 0, -1))
        k.face([(s * 13.5, -L, 15.95), (s * 13.5, L, 15.95), (s * 13.5, L, 17.2), (s * 13.5, -L, 17.2)], 'tas', 0.8, out=(s, 0, 0))
    # yıldızlar ve takımyıldız çizgileri
    r = random.Random(5)
    def star(a, y, sz):
        c = P(a, y, 0.05)
        o = (V((0, y, Z)) - c).normalized()
        t, u = V((0, 1, 0)), o.cross(V((0, 1, 0))).normalized()
        k.group += 1
        for i in range(4):
            d, e = (t, u) if i % 2 == 0 else (u, t)
            if i > 1:
                d = -d
            k.face([c + d * sz, c + e * sz * 0.2, c - e * sz * 0.2], 'yildiz', 1.0, out=o)
        return c, o
    cells = [(a, y) for a in (0.28, 0.43, 0.57, 0.72) for y in (-12.5, -7.5, -2.5, 2.5, 7.5, 12.5)]
    for ai, y in cells:
        if lod:
            star(PI * ai, y, 0.55)
            continue
        pts = []
        for _ in range(r.randint(3, 5)):
            pts.append(star(PI * (ai + r.uniform(-0.055, 0.055)), y + r.uniform(-1.8, 1.8), r.uniform(0.16, 0.42)))
        if r.random() < 0.65:
            pts.sort(key=lambda q: q[0].y)
            for (c0, o0), (c1, o1) in zip(pts, pts[1:]):
                s = (c1 - c0).cross(o0).normalized() * 0.022
                k.face([c0 - s, c0 + s, c1 + s, c1 - s], 'yaldiz', 0.9, out=o0)
    done(k, 'tavan', 2600 if not lod else 420, ao_dist=1.0, ground=None, strength=0.6)


# ============================================================================= avize
def avize(lod=0):
    """Askı noktası z = 0; en alçak nokta ≈ -10.6 (kemer tepesinden asılınca raydan 13 m yukarıda)."""
    start((0.6, -1.0, 0.1), 2.3)
    k = Kit()
    zc = -9.3
    if lod:
        k.tube([(0, 0, 0.1), (0, 0, zc + 2)], 0.05, 'yaldiz', sides=3)
        k.lathe((0, 0, zc), [(0.0, -1.0), (0.4, -0.5), (0.25, 0.6), (0.2, 2.1)], 'yaldiz', sides=5)
        k.ring((0, 0, zc), 2.3, 0.09, 'yaldiz', seg=12, sides=3, axis='z')
        for i in range(12):
            a = TAU * i / 12
            k.lathe((math.cos(a) * 2.3, math.sin(a) * 2.3, zc + 0.35), [(0.08, -0.3), (0.12, 0.2), (0, 0.6)], 'alev', sides=3)
        done(k, 'avize', 400, ground=None)
        return
    k.lathe((0, 0, 0), [(0.0, -0.32), (0.18, -0.26), (0.42, -0.06), (0.42, 0.04)], 'yaldiz', sides=12)
    n = 16
    for i in range(n):                           # zincir baklaları
        z = -0.4 - i * (6.5 / n)
        k.ring((0, 0, z), 0.12, 0.028, 'yaldiz', seg=8, sides=3, axis='y' if i % 2 else 'x', sc=(1, 1.75))
    # gövde: tornalı boğumlar
    k.lathe((0, 0, zc), [(0.0, -1.35), (0.1, -1.3), (0.14, -1.2), (0.07, -1.1), (0.2, -0.95), (0.42, -0.7), (0.46, -0.52), (0.3, -0.36), (0.2, -0.2), (0.34, 0.0), (0.3, 0.16), (0.15, 0.3),
                         (0.13, 0.8), (0.26, 1.0), (0.3, 1.16), (0.18, 1.32), (0.1, 1.5), (0.1, 2.0), (0.2, 2.15), (0.12, 2.35), (0.0, 2.42)], 'yaldiz', sides=14)
    for cnt, R, z, dz in ((12, 2.35, zc, 0.0), (6, 1.35, zc + 1.12, 0.0)):
        for i in range(cnt):
            a = TAU * i / cnt
            d = V((math.cos(a), math.sin(a), 0))
            c = V((0, 0, z))
            pts = [c + d * 0.25, c + d * R * 0.35 - UP * 0.42, c + d * R * 0.62 - UP * 0.5, c + d * R * 0.86 - UP * 0.3, c + d * R * 1.0 + UP * 0.02]
            k.tube(spline(pts, 2), [0.06 - 0.002 * q for q in range(9)], 'yaldiz', sides=4)
            k.tube([c + d * R * 0.62 - UP * 0.5, c + d * R * 0.5 - UP * 0.2, c + d * R * 0.62 - UP * 0.05, c + d * R * 0.72 - UP * 0.16], [0.035, 0.03, 0.025, 0.015], 'yaldiz', sides=3)
            candle(k, c + d * R + UP * 0.12, 0.45, 0.075)
        k.ring((0, 0, z - 0.42), R * 0.62, 0.04, 'yaldiz', seg=24, sides=4, axis='z')
    done(k, 'avize', 5200, ao_dist=0.6, ground=None, strength=0.5)


# ============================================================================= sarmal merdivenli kitap kulesi
def _ring_books(k, R, z, H, seed, a0=0.0, a1=TAU, gold=True, top=False):
    """Silindirik rafta sırtı dışa bakan kitap sırası."""
    r = random.Random(seed)
    a, n = a0, 0
    base, bh, bw = None, 0, 0
    while True:
        if n <= 0:
            c, j = r.choice(LEATHER), r.uniform(0.75, 1.15)
            base = tuple(min(1, x * j) for x in c)
            bh, bw, n, st = r.uniform(0.66, 0.92), r.uniform(0.18, 0.36), r.choice((1, 2, 3, 4, 6)), r.random()
            if r.random() < 0.12:
                a += r.uniform(0.05, 0.12)
        da = bw / R
        if a + da > a1:
            break
        col = cmul(base, r.uniform(0.9, 1.08))
        h = H * bh
        rr = R - r.uniform(0.0, 0.07)
        P = lambda t, q, zz: V((math.cos(t) * q, math.sin(t) * q, zz))
        k.group += 1
        m = a + da / 2
        g = 0.006
        for u, v, cu, cv in ((a + g, m, 0.72, 1.08), (m, a + da - g, 1.08, 0.72)):
            ru, rv = (rr - 0.04, rr + 0.02) if u != m else (rr + 0.02, rr - 0.04)
            k.face([P(u, ru, z), P(v, rv, z), P(v, rv, z + h), P(u, ru, z + h)], 'kitap', [cmul(col, cu), cmul(col, cv), cmul(col, cv), cmul(col, cu)], out=P(m, 1, 0))
            if gold and st > 0.45:
                for f in (0.14, 0.82):
                    k.face([P(u, ru + 0.012, z + h * f), P(v, rv + 0.012, z + h * f), P(v, rv + 0.012, z + h * f + 0.035), P(u, ru + 0.012, z + h * f + 0.035)], 'yaldiz', 0.9, out=P(m, 1, 0))
        k.face([P(a + g, rr - 0.04, z + h * 0.55), P(a + g, rr - 0.8, z + h * 0.55), P(a + g, rr - 0.8, z + h), P(a + g, rr - 0.04, z + h)], 'kitap', cmul(col, 0.6), out=P(a - PI / 2, 1, 0))
        if top:
            k.face([P(a + g, rr - 0.04, z + h), P(m, rr + 0.02, z + h), P(a + da - g, rr - 0.04, z + h), P(m, rr - 0.8, z + h)], 'kagit', 0.8, out=UP)
        a += da
        n -= 1


def disc(k, r0, r1, z0, z1, mat, col=1.0, sides=32, top=True, bottom=True):
    """Halka döşeme."""
    k.lathe((0, 0, 0), [(r1, z0), (r1, z1)], mat, col, sides=sides)
    for z, d, on in ((z1, 1, top), (z0, -1, bottom)):
        if on:
            k.group += 1
            for i in range(sides):
                a, b = TAU * i / sides, TAU * (i + 1) / sides
                k.face([(math.cos(a) * r0, math.sin(a) * r0, z), (math.cos(b) * r0, math.sin(b) * r0, z), (math.cos(b) * r1, math.sin(b) * r1, z), (math.cos(a) * r1, math.sin(a) * r1, z)], mat, cmul((col,) * 3, 1.0 if d > 0 else 0.8), out=(0, 0, d))


def kule():
    """Yuvarlak kitap kulesi: 4,2 m yarıçaplı raflar, dıştan dolanan dökme demir merdiven, balkonlu kubbe feneri."""
    start((0.35, -1.0, 0.18), 2.3)
    k = Kit()
    R = 4.0
    k.lathe((0, 0, 0), [(6.6, -0.9), (6.6, 0.16), (6.5, 0.2), (6.1, 0.2), (6.1, 0.42), (6.0, 0.46), (5.6, 0.46)], 'tas', 0.9, sides=40)
    disc(k, 3.5, 5.6, 0.3, 0.46, 'mermer_koyu', sides=40, bottom=False)
    k.lathe((0, 0, 0.46), [(R + 0.22, 0), (R + 0.22, 0.7), (R + 0.1, 0.8), (R + 0.02, 0.9)], 'ceviz', 0.9, sides=40)
    rows, H, z0 = 14, 1.12, 1.36
    k.lathe((0, 0, 0), [(R - 0.85, z0), (R - 0.85, z0 + rows * H)], 'ceviz_koyu', 0.6, sides=24)
    for i in range(rows + 1):
        z = z0 + i * H
        big = i in (0, 5, 10, rows)
        k.lathe((0, 0, z), [(R - 0.8, -0.09), (R + (0.12 if big else 0.0), -0.09), (R + (0.12 if big else 0.0), 0.0), (R - 0.8, 0.0)], 'yaldiz' if big else 'ceviz', 1.0, sides=40)
        if i < rows:
            _ring_books(k, R - 0.06, z, H - 0.1, 100 + i, gold=i < 4, top=i < 2)
    for i in range(8):                            # dikmeler
        a = TAU * i / 8
        k.mx = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -R + 0.02, 0))
        k.box(-0.22, 0.22, -0.18, 0.8, z0 - 0.1, z0 + rows * H, 'ceviz', faces='flr', ch=0.06)
        capital(k, -0.24, 0.24, -0.18, z0 + rows * H - 0.8, 0.75, lod=1)
    k.mx = Matrix.Identity(4)
    k.mark('raflar')
    zt = z0 + rows * H                            # 17.04
    # balkon ve fener odası
    k.lathe((0, 0, zt), [(R, 0), (R + 0.2, 0.1), (R + 0.2, 0.3), (R + 1.0, 0.7), (R + 1.5, 0.8), (R + 1.5, 1.02), (R + 1.56, 1.06), (R + 1.56, 1.14)], lambda i, q: 'yaldiz' if i in (1, 6) else 'ceviz', sides=40)
    disc(k, 2.6, R + 1.56, zt + 1.0, zt + 1.14, 'ceviz', sides=40, bottom=False)
    rail(k, R + 1.42, zt + 1.14, 0, TAU, 30)
    zf = zt + 1.14
    k.lathe((0, 0, zf), [(2.5, 0), (2.5, 0.5), (2.35, 0.55)], 'ceviz', sides=24)
    k.lathe((0, 0, zf), [(2.3, 0.55), (2.3, 3.2)], 'cam', lambda p: 0.75 + 0.25 * smooth(zf + 3.2, zf + 0.6, p.z), sides=24)
    for i in range(12):
        k.mx = Matrix.Rotation(TAU * i / 12, 4, 'Z') @ Matrix.Translation((0, -2.36, 0))
        k.box(-0.1, 0.1, -0.08, 0.1, zf + 0.5, zf + 3.2, 'demir' if i % 3 else 'yaldiz', faces='flr')
    k.mx = Matrix.Identity(4)
    k.lathe((0, 0, zf + 3.2), [(2.5, 0), (2.8, 0.08), (2.8, 0.26), (2.62, 0.34), (2.55, 0.9), (2.2, 1.7), (1.55, 2.4), (0.75, 2.85), (0.4, 3.0), (0.36, 3.5), (0.5, 3.6), (0.3, 3.8), (0.06, 4.1), (0.05, 5.4), (0.0, 5.5)],
            lambda i, q: 'yaldiz' if i in (0, 1) or i > 7 or q % 4 == 0 else 'mermer', sides=24)
    k.mark('fener')
    # sarmal merdiven: iki tam tur
    turns, steps = 1.75, 78
    a0 = -PI * 0.62
    zs0, zs1 = 0.46, zt + 1.05
    ri, ro = R + 0.25, R + 1.5
    A = lambda t: a0 + TAU * turns * t
    Z = lambda t: zs0 + (zs1 - zs0) * t
    P = lambda a, r, z: V((math.cos(a) * r, math.sin(a) * r, z))
    for i in range(steps):
        a, b, z = A(i / steps), A((i + 1.08) / steps), Z((i + 1) / steps)
        k.group += 1
        q = [P(a, ri, z), P(b, ri, z), P(b, ro, z), P(a, ro, z)]
        lo = [p - UP * 0.05 for p in q]
        k.face(q, 'demir', 1.0, out=UP)
        k.face(lo, 'demir', 0.7, out=-UP)
        k.face([lo[0], lo[3], q[3], q[0]], 'yaldiz', 0.9, out=P(a - PI / 2, 1, 0))
        k.face([lo[3], lo[2], q[2], q[3]], 'demir', 0.9, out=P(a, 1, 0))
    n = 64
    for r, w, zo in ((ro + 0.03, 0.05, -0.32), (ri - 0.02, 0.05, -0.32)):         # limon kirişleri
        k.group += 1
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            for rr, s in ((r, 1), (r - w, -1)):
                k.face([P(A(t0), rr, Z(t0) + zo), P(A(t1), rr, Z(t1) + zo), P(A(t1), rr, Z(t1) + 0.12), P(A(t0), rr, Z(t0) + 0.12)], 'demir', 0.9, out=P(A(t0), s, 0))
            k.face([P(A(t0), r - w, Z(t0) + zo), P(A(t1), r - w, Z(t1) + zo), P(A(t1), r, Z(t1) + zo), P(A(t0), r, Z(t0) + zo)], 'demir', 0.7, out=-UP)
    k.tube([P(A(i / n), ro, Z(i / n) + 1.15) for i in range(n + 1)], 0.05, 'yaldiz', sides=5)
    for i in range(0, steps, 2):
        t = (i + 0.5) / steps
        p = P(A(t), ro, Z(t))
        k.tube([p, p + UP * 1.15], 0.022, 'demir', sides=4)
        if i % 8 == 0:
            k.tube([p + UP * 0.12, p + UP * 0.6 + P(A(t) + PI / 2, 0.28, 0), p + UP * 1.05], 0.018, 'demir', sides=3)
    for i in range(1, 9):                          # duvara bağlayan konsollar
        t = i / 9
        k.tube([P(A(t), R - 0.05, Z(t) - 1.1), P(A(t), R + 0.5, Z(t) - 0.95), P(A(t), ro - 0.05, Z(t) - 0.3)], [0.07, 0.055, 0.04], 'yaldiz', sides=4)
    k.mark('merdiven')
    # taban lambaları
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        p = P(a, 6.3, 0.2)
        k.lathe(p, [(0.22, 0), (0.18, 0.1), (0.07, 0.2), (0.06, 1.5), (0.1, 1.6), (0.05, 1.7), (0.05, 2.3)], 'yaldiz', sides=8)
        k.lathe(p + UP * 2.3, [(0.06, -0.05), (0.27, 0.18), (0.3, 0.38), (0.2, 0.58), (0.0, 0.64)], 'alev', 0.6, sides=10)
    done(k, 'kule', 20000, ao_dist=1.2)


def rail(k, R, z, a0, a1, n, h=1.05):
    P = lambda a, zz: V((math.cos(a) * R, math.sin(a) * R, zz))
    m = max(8, n)
    k.tube([P(a0 + (a1 - a0) * i / m, z + h) for i in range(m + 1)], 0.05, 'yaldiz', sides=5)
    k.tube([P(a0 + (a1 - a0) * i / m, z + 0.12) for i in range(m + 1)], 0.025, 'demir', sides=3)
    for i in range(n):
        a = a0 + (a1 - a0) * (i + 0.5) / n
        k.tube([P(a, z), P(a, z + h)], 0.028 if i % 3 == 0 else 0.018, 'demir', sides=4)


# ============================================================================= dev gök küresi
def globe(k, c, R, tilt=0.41, segs=36, rings=18, seed=3):
    """Lacivert gök küresi: yaldız meridyenler, yıldızlar, takımyıldız çizgileri; tunç meridyen halkası ve ufuk halkası dışarıda."""
    c = V(c)
    T = Matrix.Rotation(tilt, 3, 'Y')
    S = lambda la, lo, r=R: c + T @ V((math.cos(la) * math.cos(lo) * r, math.cos(la) * math.sin(lo) * r, math.sin(la) * r))
    g = [[S(-PI / 2 + PI * i / rings, TAU * j / segs) for j in range(segs + 1)] for i in range(rings + 1)]
    def shade(i, j):
        t = fbm((g[i][j] - c) / R * 2.2 + V((seed, 0, 0)), 1.0)
        v = 0.75 + 0.7 * max(0, t)
        return (min(1, v * 0.95), min(1, v), min(1, v))
    k.sheet(g, 'lacivert', shade, out=lambda q: (q[0] + q[2]) / 2 - c)
    def line(pts, w):
        k.group += 1
        for p, q in zip(pts, pts[1:]):
            o = (p - c).normalized()
            s = (q - p).cross(o).normalized() * w
            k.face([p - s, p + s, q + s, q - s], 'yaldiz', 0.95, out=o)
    n = segs
    for i in range(6):
        lo = PI * i / 3
        line([S(-1.35 + 2.7 * j / 16, lo, R * 1.004) for j in range(17)], R * 0.006)
    for la, w in ((0, 0.012), (0.41, 0.006), (-0.41, 0.006), (1.0, 0.006)):
        line([S(la, TAU * j / n, R * 1.004) for j in range(n + 1)], R * w)
    ec = Matrix.Rotation(0.41, 3, 'X')
    line([c + T @ ec @ V((math.cos(TAU * j / n) * R * 1.005, math.sin(TAU * j / n) * R * 1.005, 0)) for j in range(n + 1)], R * 0.012)
    r = random.Random(seed)
    for _ in range(26):
        la, lo = r.uniform(-0.9, 1.1), r.uniform(0, TAU)
        last = None
        for _ in range(r.randint(3, 5)):
            p = S(la, lo, R * 1.006)
            o = (p - c).normalized()
            t = o.cross(UP).normalized()
            u = o.cross(t)
            z = R * r.uniform(0.02, 0.045)
            k.group += 1
            for i in range(4):
                d, e = (t, u) if i % 2 == 0 else (u, t)
                d = -d if i > 1 else d
                k.face([p + d * z, p + e * z * 0.22, p - e * z * 0.22], 'yildiz', 1.0, out=o)
            if last:
                line([last, p], R * 0.0035)
            last = p
            la += r.uniform(-0.22, 0.22)
            lo += r.uniform(-0.25, 0.25)
    return T


def kure():
    """5,2 m yarıçaplı değil, 4,3 m'lik dev gök küresi; basamaklı mermer sekide dört aslan ayaklı ceviz kaide."""
    start((0.4, -1.0, 0.15), 2.3)
    k = Kit()
    R = 4.3
    c = V((0, 0, 7.6))
    for i, (r, z0, z1) in enumerate(((6.9, -0.9, 0.22), (6.2, 0.22, 0.48), (5.5, 0.48, 0.74))):
        k.lathe((0, 0, 0), [(r, z0), (r, z1 - 0.05), (r - 0.06, z1), (r - 0.75, z1)], 'tas' if i % 2 == 0 else 'mermer_koyu', 0.95, sides=44)
    disc(k, 0.0001, 4.9, 0.6, 0.745, 'mermer', sides=32, bottom=False)
    T = globe(k, c, R)
    k.mark('kure')
    # meridyen halkası (dikey, eksenle birlikte) ve derece dişleri
    RR = R + 0.32
    k.group += 1
    n = 56
    for i in range(n):
        a, b = TAU * i / n, TAU * (i + 1) / n
        D = lambda t, r, y: c + V((math.sin(t) * r, y, math.cos(t) * r))
        for (r0, y0), (r1, y1) in (((RR - 0.12, -0.11), (RR + 0.14, -0.11)), ((RR + 0.14, -0.11), (RR + 0.14, 0.11)), ((RR + 0.14, 0.11), (RR - 0.12, 0.11)), ((RR - 0.12, 0.11), (RR - 0.12, -0.11))):
            q = [D(a, r0, y0), D(b, r0, y0), D(b, r1, y1), D(a, r1, y1)]
            m = c + (D((a + b) / 2, RR, 0) - c)
            k.face(q, 'yaldiz', 1.0, out=sum(q, V()) / 4 - m)
    ax = T @ V((0, 0, 1))
    for s in (1, -1):
        k.tube([c + ax * s * (R - 0.05), c + ax * s * (RR + 0.4)], 0.14, 'yaldiz', sides=8, cap1=True)
        k.lathe(c + ax * s * (RR + 0.32), [(0.0, -0.24), (0.22, -0.1), (0.24, 0.06), (0.12, 0.2), (0, 0.24)], 'yaldiz', sides=10)
    # ufuk halkası: geniş ceviz tabla, burç bölmeleri kakmalı
    zh = c.z - 0.0
    Ri, Ro = R + 0.55, R + 1.45
    k.lathe((0, 0, zh), [(Ri, -0.14), (Ro - 0.1, -0.2), (Ro, -0.12), (Ro, 0.02), (Ro - 0.05, 0.08), (Ri, 0.08), (Ri, -0.14)], lambda i, q: 'yaldiz' if i in (2,) else 'ceviz', sides=48)
    for i in range(24):
        a, w = TAU * i / 24, 0.05 if i % 2 == 0 else 0.025
        d, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        p = V((0, 0, zh + 0.09))
        k.face([p + d * (Ri + 0.1) - s * w, p + d * (Ro - 0.15) - s * w, p + d * (Ro - 0.15) + s * w, p + d * (Ri + 0.1) + s * w], 'yaldiz', 0.95, out=UP)
    # ayaklar: S kıvrımlı dört taşıyıcı ve orta göbek
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        d = V((math.cos(a), math.sin(a), 0))
        prof = [(4.35, 0.75), (4.55, 0.95), (4.4, 1.3), (3.7, 2.0), (3.35, 2.8), (3.7, 3.9), (4.6, 5.0), (5.15, 6.1), (5.3, 7.0), (5.3, zh - 0.16)]
        rr = [0.42, 0.44, 0.36, 0.3, 0.27, 0.25, 0.25, 0.25, 0.27, 0.3]
        sp = spline([(r, z, w) for (r, z), w in zip(prof, rr)], 3)
        k.tube([d * r + UP * z for r, z, _ in sp], [w for _, _, w in sp], 'ceviz', sides=10, sq=1.25, cap0=True, cap1=True)
        k.lathe(d * 4.45 + UP * 0.74, [(0.62, 0), (0.62, 0.12), (0.5, 0.3), (0.3, 0.38)], 'yaldiz', sides=12)
        k.lathe(d * 5.3 + UP * (zh - 0.75), [(0.29, 0), (0.42, 0.1), (0.36, 0.3), (0.5, 0.55)], 'yaldiz', sides=10)
        k.tube([d * 3.4 + UP * 2.6, d * 2.2 + UP * 2.25, d * 0.5 + UP * 2.3], [0.16, 0.14, 0.14], 'ceviz', sides=6)
    k.lathe((0, 0, 0.74), [(1.1, 0), (1.1, 0.2), (0.8, 0.35), (0.5, 0.6), (0.4, 1.1), (0.75, 1.5), (0.8, 1.75), (0.45, 2.0), (0.4, 2.25), (0.62, 2.45), (0.3, 2.5)], lambda i, q: 'yaldiz' if i in (1, 5, 8) else 'ceviz', sides=20)
    # sekide açık atlas sehpası, kenarda mum
    done(k, 'kure', 12000, ao_dist=1.6)


# ============================================================================= durmuş anıt saat
def saat():
    """Astronomik anıt saat: kitaplık kaideli, çift sütunlu barok kasa; ışıyan kadran, altında ay evreleri penceresi, durmuş sarkaç."""
    start((0.35, -1.0, 0.1), 2.2)
    k = Kit()
    c = V((0, -1.62, 14.2))
    # kaide
    k.box(-6.0, 6.0, -2.6, 2.6, -0.9, 0.35, 'mermer_koyu', faces='flrtb')
    k.box(-5.4, 5.4, -2.2, 2.4, 0.35, 0.7, 'tas', faces='flrtb')
    k.box(-4.6, 4.6, -1.2, 2.0, 0.7, 9.0, 'ceviz', faces='flrb')
    for a, b in ((-4.6, -2.3), (2.3, 4.6)):      # yan kitaplıklar
        k.mx = Matrix.Translation((0, -1.65, 0))
        k.box(a, b, -0.1, 0.6, 0.7, 1.3, 'ceviz', faces='flrt')
        sh = Shelf(k, 60 + int(a))
        for i in range(6):
            z = 1.36 + i * 1.12
            k.box(a, b, -0.05, 0.44, z - 0.09, z, 'ceviz', faces='ftd')
            sh.row(a + 0.12, b - 0.12, z, 1.0, y=0.02, yb=0.44, detail=2 if i < 4 else 1, top=i < 4)
        for x in (a, b - 0.14):
            k.box(x, x + 0.14, -0.08, 0.6, 1.3, 8.1, 'ceviz', faces='flr')
        k.box(a, b, -0.1, 0.6, 8.02, 9.0, 'ceviz', faces='flrd')
        k.mx = Matrix.Identity(4)
    k.mark('kaide')
    # orta niş: sarkaç
    for x in (-2.3, 2.12):
        k.box(x, x + 0.18, -1.75, -1.0, 0.7, 9.0, 'ceviz', faces='flr')
    k.face([(-2.2, -1.19, 0.7), (2.2, -1.19, 0.7), (2.2, -1.19, 9), (-2.2, -1.19, 9)], 'lacivert', 0.55, out=(0, -1, 0))
    k.box(-2.3, 2.3, -1.85, -1.0, 0.7, 1.4, 'ceviz', faces='ft')
    panel(k, -2.0, 2.0, 0.78, 1.32, -1.85)
    piv, bob = V((0, -1.5, 8.9)), V((1.05, -1.5, 3.1))     # sarkaç salınımın ucunda donmuş
    k.tube([piv, bob], 0.06, 'yaldiz', sides=6)
    k.lathe(bob + V((0, 0.08, 0)), [(0.85, 0), (0.85, 0.06), (0.7, 0.14), (0.3, 0.2), (0, 0.22)], 'yaldiz', sides=24, rot=RX)
    for x, z in ((-1.35, 4.6), (-0.75, 5.6)):               # ağırlıklar
        k.tube([(x, -1.45, 8.9), (x, -1.45, z)], 0.018, 'yaldiz', sides=3)
        k.lathe((x, -1.45, z - 1.1), [(0.0, 0), (0.17, 0.04), (0.19, 0.1), (0.19, 1.0), (0.1, 1.1), (0, 1.12)], 'yaldiz', sides=10)
    # saçak
    k.molding(-5.0, 5.0, [(-1.7, 8.95), (-1.8, 9.05), (-1.8, 9.3), (-2.1, 9.45), (-2.3, 9.5), (-2.3, 9.75), (-2.4, 9.85), (-1.0, 9.85)], lambda i: 'yaldiz' if i in (0, 5) else 'ceviz')
    k.box(-5.0, 5.0, -1.0, 2.2, 9.0, 9.85, 'ceviz', faces='lrbt')
    # üst kasa
    k.box(-4.0, 4.0, -1.2, 1.8, 9.85, 18.4, 'ceviz', faces='flrb')
    for s in (-1, 1):
        for x in (s * 4.35, s * 5.35)[:1]:
            k.box(x - 0.5, x + 0.5, -2.0, -1.0, 9.85, 10.7, 'mermer_koyu', faces='flrt')
            k.lathe((x, -1.5, 10.7), [(0.46, 0), (0.46, 0.12), (0.34, 0.26), (0.4, 0.36), (0.32, 0.44)], 'yaldiz', sides=14)
            k.lathe((x, -1.5, 11.14), [(0.32, 0), (0.325, 2.0), (0.27, 5.9)], 'mermer', sides=14)
            k.lathe((x, -1.5, 17.0), [(0.27, 0), (0.33, 0.06), (0.29, 0.14), (0.32, 0.5), (0.54, 0.95)], 'yaldiz', sides=14)
            k.box(x - 0.58, x + 0.58, -2.08, -0.9, 17.95, 18.2, 'yaldiz', faces='flrtd')
        # yan kıvrımlar (volüt)
        pts = []
        for i in range(24):
            t = i / 23
            a = PI * 0.5 + t * TAU * 1.3
            r = 1.25 * (1 - t) ** 0.8 + 0.12
            pts.append((s * (5.9 - 0.4 + math.cos(a) * r * 0.9), -0.4, 11.15 + math.sin(a) * r))
        # salyangozun üstünden kasaya yumuşakça çıkan sap
        neck = spline([(s * 4.2, -0.4, 17.2, 0.16), (s * 4.45, -0.4, 15.6, 0.22), (s * 4.6, -0.4, 14.2, 0.28), (s * 4.72, -0.4, 13.2, 0.32), (s * 5.02, -0.4, 12.62, 0.33), (*pts[0], 0.33)], 4)[:-1]
        k.tube([q[:3] for q in neck] + pts, [q[3] for q in neck] + [0.33 * (1 - 0.6 * i / 23) for i in range(24)], 'yaldiz', 0.95, sides=7, cap0=True, cap1=True)
    # kadran: ışıyan cam, yaldız çerçeve
    clock_face(k, c + V((0, 0.0, 0)), 3.1, slot='cam')
    for i in range(60):                            # dakika bilezikleri
        a = TAU * i / 60
        d, s = V((math.sin(a), 0, math.cos(a))), V((math.cos(a), 0, -math.sin(a)))
        q = c + V((0, 0.05, 0))
        k.face([q + d * 2.72 - s * 0.02, q + d * 2.72 + s * 0.02, q + d * 2.84 + s * 0.02, q + d * 2.84 - s * 0.02], 'ceviz_koyu', 0.7, out=(0, -1, 0))
    # köşelerde yaldız pano
    for sx in (-1, 1):
        for z in (10.35, 17.7):
            k.lathe((sx * 3.25, -1.2, z), [(0.42, 0), (0.42, 0.08), (0.3, 0.14), (0.26, 0.06), (0, 0.1)], 'yaldiz', sides=14, rot=RX)
    # yan yüzler: panolar ve dönen saçak (yan salondan ve geçitten yandan görülür)
    for sg in (1, -1):
        k.mx = Matrix.Rotation(sg * PI / 2, 4, 'Z')
        a, b = (-1.2, 2.0) if sg > 0 else (-2.0, 1.2)
        for z0, z1 in ((1.0, 4.6), (4.9, 8.6)):
            panel(k, a + 0.2, b - 0.2, z0, z1, -4.6, d=0.08, m=0.22)
        k.molding(a - 0.2, b + 0.2, [(-4.6, 0.7), (-4.8, 0.7), (-4.8, 0.95), (-4.6, 1.02)], 'ceviz', 0.9)
        k.molding(a - 0.2, b + 0.2, [(-4.6, 8.7), (-4.9, 9.05), (-4.9, 9.3), (-5.1, 9.45), (-5.1, 9.85)], lambda i: 'yaldiz' if i == 1 else 'ceviz')
        panel(k, a + 0.2, b - 0.4, 10.3, 14.0, -4.0, d=0.08, m=0.22)
        panel(k, a + 0.2, b - 0.4, 14.3, 17.8, -4.0, d=0.08, m=0.22)
    k.mx = Matrix.Identity(4)
    # tepe: kırık alınlık, gök küresi, meşaleler
    k.molding(-5.0, 5.0, [(-1.2, 18.2), (-2.1, 18.2), (-2.1, 18.5), (-2.35, 18.7), (-2.6, 18.75), (-2.6, 19.0), (-2.7, 19.1), (0, 19.1)], lambda i: 'yaldiz' if i in (1, 5) else 'ceviz')
    k.box(-5.0, 5.0, 0.0, 2.1, 18.2, 19.1, 'ceviz', faces='lrbt')
    for s in (-1, 1):
        n = 14
        pts = [(s * (4.9 - 3.7 * (i / n)), -1.6, 19.2 + 2.1 * math.sin(PI / 2 * (i / n)) ) for i in range(n + 1)]
        end = V(pts[-1])
        for i in range(1, 12):
            a = PI / 2 + i / 11 * TAU * 0.9
            r = 0.5 * (1 - i / 14)
            pts.append((end.x + s * -1 * (math.cos(a) * r) * -1, -1.6, end.z - 0.5 + math.sin(a) * r))
        k.tube(pts, [0.3] * (n + 1) + [0.28 - 0.016 * i for i in range(11)], 'ceviz', sides=6, cap0=True, cap1=True, phase=PI / 6)
        k.group += 1
        for i in range(n):                         # alınlık dolgusu
            a, b = pts[i], pts[i + 1]
            k.face([(a[0], -1.5, 19.0), (b[0], -1.5, 19.0), (b[0], -1.5, b[2]), (a[0], -1.5, a[2])], 'ceviz', 0.85, out=(0, -1, 0))
            k.face([(a[0], -1.1, 19.0), (b[0], -1.1, 19.0), (b[0], -1.1, b[2]), (a[0], -1.1, a[2])], 'ceviz', 0.85, out=(0, 1, 0))
        k.lathe((s * 4.5, -1.5, 19.1), [(0.4, 0), (0.4, 0.15), (0.15, 0.3), (0.12, 0.6), (0.45, 1.05), (0.5, 1.3), (0.4, 1.4)], 'yaldiz', sides=12)
        k.lathe((s * 4.5, -1.5, 20.45), [(0.36, 0), (0.38, 0.25), (0.2, 0.75), (0, 1.2)], 'alev', lambda p: 1.0 if p.z < 21 else 0.75, sides=8)
    k.lathe((0, -1.3, 19.1), [(0.7, 0), (0.7, 0.3), (0.35, 0.5), (0.28, 1.6), (0.5, 1.75), (0.3, 1.9)], 'yaldiz', sides=14)
    globe(k, (0, -1.3, 22.0), 0.95, segs=20, rings=10, seed=8)
    k.ring((0, -1.3, 22.0), 1.15, 0.06, 'yaldiz', seg=28, sides=5, axis='y')
    k.ring((0, -1.3, 22.0), 1.15, 0.05, 'yaldiz', seg=28, sides=5, axis='z')
    k.lathe((0, -1.3, 23.1), [(0.1, 0), (0.05, 0.2), (0.04, 1.1), (0, 1.3)], 'yaldiz', sides=6)
    done(k, 'saat', 15000, ao_dist=1.3)


# ============================================================================= uzak katman
def galeri():
    """120 m genişlikte, kat kat raf galerisi silueti: kemerli gözlerde ışık, araları raf sıraları."""
    start((0.2, -1.0, 0.12), 2.0)
    k = Kit()
    r = random.Random(9)
    x = -66.0
    while x < 62:
        w = r.choice((16, 20, 24))
        tiers = r.randint(4, 8)
        th = 13.0
        dep = r.uniform(-4, 4)
        k.box(x, x + w, dep, dep + 14, -6, tiers * th + 1, 'ceviz', 0.8, 'flrt')
        n = 2 if w < 20 else 3
        bw = w / n
        for t in range(tiers):
            z = t * th
            k.box(x - 0.8, x + w + 0.8, dep - 1.8, dep, z - 0.8, z + 0.4, 'ceviz', 1.0, 'flrtd')
            k.box(x - 0.8, x + w + 0.8, dep - 1.75, dep - 1.7, z + 0.4, z + 1.7, 'yaldiz', 0.5, 'f')
            for i in range(n):
                cx = x + (i + 0.5) * bw
                k.box(x + i * bw - 0.55, x + i * bw + 0.55, dep - 0.8, dep, z + 0.4, z + th - 0.8, 'tas', 0.75, 'flr')
                hw, zs = bw / 2 - 1.3, z + th - 1.6 - (bw / 2 - 1.3)
                lit = r.random() < 0.3
                k.group += 1
                m = 6
                P = [(cx - hw, z + 1.6)] + [(cx - hw * math.cos(PI * q / m), zs + hw * math.sin(PI * q / m)) for q in range(m + 1)] + [(cx + hw, z + 1.6)]
                k.face([(a, dep - 0.06, b) for a, b in P], 'cam' if lit else 'ceviz_koyu', (lambda p, z=z: 0.55 + 0.45 * smooth(z + th, z + 2, p.z)) if lit else 0.8, out=(0, -1, 0))
                rows = 0 if lit else 5
                for q in range(rows):              # raf sıraları: renk blokları
                    zz = z + 1.7 + q * (th - 4.4) / 5
                    half = hw * (1 if zz + 1.4 < zs else math.sqrt(max(0, 1 - ((zz + 1.4 - zs) / hw) ** 2)))
                    u = cx - half
                    while u < cx + half - 0.6:
                        bwid = min(r.uniform(0.7, 2.0), cx + half - u)
                        k.face([(u, dep - 0.12, zz), (u + bwid * 0.94, dep - 0.12, zz), (u + bwid * 0.94, dep - 0.12, zz + r.uniform(1.0, 1.4)), (u, dep - 0.12, zz + 1.2)], 'kitap', r.choice(LEATHER), out=(0, -1, 0))
                        u += bwid
            k.box(x + w - 0.55, x + w + 0.55, dep - 0.8, dep, z + 0.4, z + th - 0.8, 'tas', 0.75, 'flr')
        zt = tiers * th
        k.box(x - 1.2, x + w + 1.2, dep - 2.2, dep + 14, zt - 0.4, zt + 1.2, 'tas', 0.8, 'flrtd')
        roof = r.random()
        if roof < 0.45:                             # kubbe
            k.lathe((x + w / 2, dep + 6, zt + 1.2), [(w * 0.36, 0), (w * 0.36, 3), (w * 0.38, 3.2), (w * 0.37, 5), (w * 0.31, 8), (w * 0.2, 10.6), (w * 0.07, 12), (w * 0.05, 15), (0.0, 16)],
                    lambda i, q: 'yaldiz' if i in (1, 6) else 'cam' if i == 0 and q % 2 else 'mermer', 0.9, sides=16)
        elif roof < 0.75:                           # alınlık
            k.face([(x - 1, dep - 2, zt + 1.2), (x + w + 1, dep - 2, zt + 1.2), (x + w / 2, dep - 2, zt + 1.2 + w * 0.26)], 'tas', 0.8, out=(0, -1, 0))
            for s in (0, 1):
                a = (x - 1, x + w + 1)[s]
                k.face([(a, dep - 2, zt + 1.2), (x + w / 2, dep - 2, zt + 1.2 + w * 0.26), (x + w / 2, dep + 14, zt + 1.2 + w * 0.26), (a, dep + 14, zt + 1.2)], 'mermer', 0.8, out=(s * 2 - 1, 0, 1))
        x += w + 1.4
    done(k, 'galeri', 11000, ao_dist=5, strength=0.8, ground=None, grime=0.1)


def ada():
    """Gökyüzünde süzülen küçük kubbeli kitaplık: altı ters duran raf ve kaya kökü."""
    start((0.5, -1.0, -0.1), 2.4)
    k = Kit()
    n = 30
    prof = spline([(13.0, 0.0), (13.6, -1.2), (12.6, -3.5), (10.2, -7), (7.6, -11), (5.0, -15.5), (2.7, -20), (0.3, -25)], 2)
    g = []
    for i, (r, z) in enumerate(prof):
        row = []
        for j in range(n + 1):
            a = TAU * (j % n) / n
            q = V((math.cos(a), math.sin(a), 0))
            # düşey sırtlar ve yatay kaya basamakları
            rib = abs(fbm(q * 3.1 + V((0, 0, z * 0.05)), 1.0))
            f = 1 + ((0.62 * rib - 0.16 + 0.1 * math.sin(z * 1.5 + 3 * fbm(q * 2, 1.0))) * smooth(0, 3, i) if i else 0)
            row.append(q * r * f + UP * (z if i == 0 else z + 2.2 * fbm(q * 2.4 + V((5, 0, 0)), 1.0) * smooth(0, 3, i)))
        g.append(row)
    k.sheet(g, lambda i, j: 'mese' if i == 0 else 'ceviz', lambda i, j: 0.9 - 0.035 * i, out=lambda q: V((q[0].x + q[2].x, q[0].y + q[2].y, -2)))
    r = random.Random(2)
    for i in range(9):                             # sarkan kökler
        a, rr = r.uniform(0, TAU), r.uniform(4, 10)
        p = V((math.cos(a) * rr, math.sin(a) * rr, -2 - (13 - rr) * 1.1))
        ln = r.uniform(5, 11)
        k.tube([p, p + V((r.uniform(-1, 1), r.uniform(-1, 1), -ln * 0.4)), p + V((r.uniform(-1.5, 1.5), r.uniform(-1.5, 1.5), -ln))], [0.4, 0.25, 0.05], 'ceviz_koyu', sides=5)
    k.face([p for p in g[0][:-1]], 'mermer', 0.9, out=UP)
    # bahçe duvarı, basamak, rotunda
    k.lathe((0, 0, 0), [(9.4, 0), (9.4, 0.5), (8.8, 0.5), (8.8, 1.0), (8.2, 1.0)], 'tas', sides=28)
    disc(k, 5.0, 8.3, 0.8, 1.0, 'tas', 0.9, sides=28, bottom=False)
    k.lathe((0, 0, 1.0), [(5.4, 0), (5.4, 8.4)], 'ceviz', 0.75, sides=16)
    for i in range(16):
        a = TAU * i / 16
        k.mx = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -5.42, 0))
        if i % 2:
            k.lathe((0, -1.7, 1.0), [(0.62, 0), (0.6, 0.3), (0.44, 0.5), (0.38, 7.4), (0.7, 8.2), (0.7, 8.4)], 'tas', sides=8)
        else:
            m = 6
            pp = [(-0.8, 1.6)] + [(-0.8 * math.cos(PI * q / m), 6.0 + 0.8 * math.sin(PI * q / m)) for q in range(m + 1)] + [(0.8, 1.6)]
            k.face([(u, -0.1, z) for u, z in pp], 'cam', 1.0, out=(0, -1, 0))
    k.mx = Matrix.Identity(4)
    k.lathe((0, 0, 9.4), [(7.9, 0), (8.1, 0.2), (8.1, 1.0), (8.4, 1.3), (8.4, 1.6), (6.0, 1.8), (6.0, 3.8), (6.3, 4.0), (6.2, 5.6), (5.5, 7.8), (4.0, 9.8), (2.2, 10.9), (1.3, 11.2), (1.3, 13.2), (1.6, 13.4), (0.9, 14.4), (0.15, 15.2), (0.1, 18), (0, 18.2)],
            lambda i, q: 'yaldiz' if i in (3, 6, 13) or i > 14 or (6 < i < 11 and q % 4 == 0) else 'mermer' if 6 < i < 12 else 'cam' if i in (5, 12) and q % 2 else 'tas', sides=32)
    disc(k, 5.3, 7.9, 9.3, 9.4, 'tas', 0.8, sides=28, top=False)
    # yanlarda bodur raf kuleleri, sarkan merdiven
    for a, h, w in ((0.6, 7, 3.2), (2.5, 9, 3.0), (4.4, 6, 3.6)):
        k.mx = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -10.4, 0))
        k.box(-w / 2, w / 2, -0.7, 0.7, 0, h, 'ceviz', faces='flrbt')
        r = random.Random(int(h))
        for s in (-1, 1):
            for q in range(int(h / 1.4)):
                u = -w / 2 + 0.2
                while u < w / 2 - 0.4:
                    bw = r.uniform(0.25, 0.7)
                    k.face([(u, s * 0.74, 0.4 + q * 1.4), (u + bw, s * 0.74, 0.4 + q * 1.4), (u + bw, s * 0.74, 1.45 + q * 1.4), (u, s * 0.74, 1.45 + q * 1.4)], 'kitap', r.choice(LEATHER), out=(0, s, 0))
                    u += bw + 0.03
    k.mx = Matrix.Identity(4)
    done(k, 'ada', 5500, ao_dist=4, ground=None, angle=30)

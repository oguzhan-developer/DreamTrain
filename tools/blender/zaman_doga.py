"""Zaman Vadisi doğası ve uzak katman: kuru taş duvar, yaprak yığını, yosunlu kaya, kuru ot öbeği, akçaağaç yaprağı, yaban kazı;
uzak: ormanlı sisli tepe sırası ve dev saat kadranı (ibreleri zaman_akrep / zaman_yelkovan ile döner)."""
from zaman_ortak import *  # noqa: F401,F403
from zaman_ortak import V, TAU, Mesh, curve_pts, done, fbm, mixc, smooth, start, tint, weather
from zaman_yapi import ROMAN, at, heap, ivy, lantern, tufts
import math
import random
from mathutils import Matrix, noise

PI = math.pi


def duvar():
    """≈8 m kuru taş duvar: düzensiz taşlar, kapak taşları, ortada yıkık bölüm, bir ucunda fenerli babataş."""
    start(view=(0.4, -1.0, 0.35), dist=2.3)
    rnd = random.Random(3)
    m = Mesh()
    L = 7.6

    def top(x):
        return 1.25 - 0.75 * math.exp(-((x - 1.1) / 0.85) ** 2) + 0.05 * math.sin(x * 2.1)
    z = -0.35
    r = 0
    while z < 1.25:
        h = rnd.uniform(0.3, 0.42)
        x = -L / 2 + (0.25 if r % 2 else 0)
        while x < L / 2:
            w = rnd.uniform(0.55, 1.05)
            if z + h * 0.6 < top(x + w / 2):
                m.tone = rnd.uniform(0.7, 1.0)
                m.box((x + w / 2, rnd.uniform(-0.03, 0.03), z + h / 2), (w - 0.03, 0.72 - 0.12 * max(z, 0) + rnd.uniform(-0.06, 0.08), h - 0.02),
                      rnd.choice(('tas', 'tas', 'kaya', 'tas_acik')), rot=(0, rnd.uniform(-0.04, 0.04), rnd.uniform(-0.05, 0.05)), b=0.05, skip=('bot', 'top') if z < 0.75 else ('bot',))
            x += w
        z += h
        r += 1
    x = -L / 2
    while x < L / 2:                                             # dik kapak taşları
        w = rnd.uniform(0.3, 0.46)
        if top(x) > 1.1:
            m.tone = rnd.uniform(0.75, 1.0)
            m.box((x + w / 2, 0, top(x) + 0.17), (w - 0.02, 0.66, 0.42), 'tas', rot=(0, rnd.uniform(-0.18, 0.1), 0), b=0.05)
        x += w
    for i in range(7):                                           # yıkılan taşlar
        m.tone = rnd.uniform(0.75, 1.0)
        m.box((1.1 + rnd.uniform(-1.1, 1.1), -0.75 - rnd.uniform(0, 0.8), 0.1), (rnd.uniform(0.35, 0.65), 0.4, 0.3), 'tas',
              rot=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0, 3)), b=0.05)
    m.tone = 1.0
    bx = -L / 2 - 0.45
    m.box((bx, 0, 0.75), (0.95, 0.95, 2.4), 'tas', b=0.08, taper=0.92)
    m.box((bx, 0, 2.03), (1.15, 1.15, 0.2), 'tas_acik', b=0.06)
    lantern(m, (bx, 0, 2.12), 1.7)
    heap(m, (-1.6, -0.75, 0), 1.3, 0.6, 0.4, rnd, n=36, size=0.32)
    ivy(m, lambda u, v, d: (u, -0.3 - d, v), [(-3.0, 0.1, 1.5, 0.9), (3.0, 0.1, 1.4, 0.8)], rnd, n=40, size=0.28)
    tufts(m, [(-2.9, -0.7, 0), (0.2, -0.65, 0), (2.4, -0.6, 0), (3.6, 0.5, 0), (-0.6, 0.6, 0)], rnd, h=0.6, n=7)
    m.mark('duvar')
    o = m.obj('duvar')
    weather(o, moss=0.7, moss_h=0.9, ms=1.1)
    done(o, 3800, ao_dist=0.4, strength=0.7)


def yigin():
    start(view=(0.4, -1.0, 0.6), dist=2.3)
    rnd = random.Random(8)
    m = Mesh()
    heap(m, (0, 0, 0), 1.35, 1.1, 0.5, rnd, n=150, size=0.27)
    m.mark('yigin')
    done(m.obj('yigin'), 400, ao_dist=0.3, strength=0.5)


def kaya():
    """Yosunlu iki kaya, dibinde otlar ve yapraklar."""
    start(view=(0.4, -1.0, 0.45), dist=2.3)
    rnd = random.Random(4)
    m = Mesh()
    m.ball((0, 0, 0.45), 1.15, 'kaya', sub=3, sc=(1.25, 0.95, 0.85), amp=0.3, freq=1.2, seed=2, sm=False, zmin=-0.4)
    m.ball((1.35, -0.45, 0.2), 0.62, 'kaya', sub=2, sc=(1.1, 1, 0.8), amp=0.3, seed=5, sm=False, zmin=-0.3)
    tufts(m, [(-1.2, -0.7, 0), (0.6, -1.1, 0), (1.6, 0.5, 0), (-0.8, 0.9, 0)], rnd, h=0.7, n=8)
    for _ in range(26):
        a, r = rnd.uniform(0, TAU), rnd.uniform(1.1, 2.0)
        m.leaf((r * math.cos(a), r * math.sin(a) * 0.9, 0.05), V((rnd.uniform(-.4, .4), rnd.uniform(-.4, .4), 1)), V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)),
               0.32, rnd.choice(('yaprak_kizil', 'yaprak_turuncu', 'yaprak_altin')), rnd.uniform(0.8, 1.0), fold=0.12)
    o = m.obj('kaya')
    weather(o, moss=0.9, moss_h=0.9, ms=0.9)
    done(o, 700, ao_dist=0.5, strength=0.65)


def ot():
    """Kuru çayır öbeği: eğilen uzun otlar, birkaç başaklı sap."""
    start(view=(0.4, -1.0, 0.35), dist=2.4)
    rnd = random.Random(14)
    m = Mesh()
    for k in range(34):
        a, r = rnd.uniform(0, TAU), rnd.random() ** 0.7 * 0.55
        b = V((r * math.cos(a), r * math.sin(a), -0.08))
        d = V((math.cos(a + rnd.uniform(-0.6, 0.6)), math.sin(a + rnd.uniform(-0.6, 0.6)), 0))
        h = rnd.uniform(0.55, 1.15)
        s = V((-d.y, d.x, 0)) * rnd.uniform(0.022, 0.036)
        mid, tip = b + d * h * 0.16 + V((0, 0, h * 0.6)), b + d * h * 0.55 + V((0, 0, h))
        n = V((d.x * 0.25, d.y * 0.25, 0.95)).normalized()
        sl = rnd.choice(('ot', 'ot', 'ot_koyu'))
        t = rnd.uniform(0.75, 1.0)
        m.poly([b - s, b + s, mid + s * 0.8, mid - s * 0.8], sl, sm=True, n=n, tone=t * 0.72)
        m.poly([mid - s * 0.8, mid + s * 0.8, tip], sl, sm=True, n=n, tone=t)
    for k in range(5):
        a = TAU * k / 5 + 0.4
        d = V((math.cos(a), math.sin(a), 0))
        p = d * 0.2
        q = p + d * 0.22 + V((0, 0, rnd.uniform(1.15, 1.45)))
        s = V((-d.y, d.x, 0)) * 0.012
        m.poly([p - s, p + s, q + s, q - s], 'ot_koyu', sm=True, n=V((0, 0, 1)), tone=0.8)
        w = V((-d.y, d.x, 0)) * 0.045
        t = q + d * 0.08 + V((0, 0, 0.3))
        m.poly([q, (q + t) / 2 + w, t, (q + t) / 2 - w], 'toprak' if k % 2 else 'ot', sm=True, n=V((0, 0, 1)))
    done(m.obj('ot'), 200, ao_dist=0.3, strength=0.35)


def yaprak():
    """Tek akçaağaç yaprağı: beş loplu, damardan katlı, uçları kıvrık (≈1 birim)."""
    start(view=(0.2, -1.0, 0.5), dist=2.6)
    m = Mesh()
    half = [(0.0, -0.32), (0.10, -0.30), (0.34, -0.36), (0.27, -0.20), (0.50, -0.08), (0.42, 0.02), (0.52, 0.20), (0.26, 0.14), (0.17, 0.18), (0.20, 0.34), (0.10, 0.34), (0.0, 0.62)]

    def P(x, y):
        return (x, 0.42 * abs(x) ** 1.4 - 0.22 * max(0, y - 0.1) ** 1.6 * 2, y)
    c = (0.0, -0.18)
    for s in (-1, 1):
        for a, b in zip(half, half[1:]):
            q = [P(0, -0.18), P(s * a[0], a[1]), P(s * b[0], b[1])]
            f = m.poly(q if s > 0 else [q[0], q[2], q[1]], 'kadran', sm=False)
            f and f
    m.poly([P(-0.02, -0.3), P(0.02, -0.3), (0.03, -0.05, -0.64)], 'kabuk')
    done(m.obj('yaprak'), 60, ao_dist=0.05, strength=0.1, ground=None)


def kaz():
    """Süzülen yaban kazı: uzun boyun, gövde +(-Y) yönünde uçar; kanat uçları oyunda çırpılır (|x| ile)."""
    start(view=(0.7, -1.0, 0.6), dist=2.4)
    m = Mesh()
    body = [(0, 0.75, 0.02), (0, 0.5, 0.0), (0, 0.15, -0.03), (0, -0.25, 0.0), (0, -0.5, 0.05), (0, -0.75, 0.09), (0, -1.0, 0.11), (0, -1.1, 0.115)]
    m.tube(body, [0.02, 0.09, 0.17, 0.15, 0.065, 0.05, 0.06, 0.05], 'kaya', sides=8)
    m.tube([(0, -1.13, 0.115), (0, -1.2, 0.105), (0, -1.3, 0.09)], [0.045, 0.035, 0.012], 'murekkep', sides=6)
    for s in (-1, 1):
        chord = [(0.12, -0.28, 0.22), (0.55, -0.36, 0.14), (0.95, -0.24, 0.12), (1.35, 0.02, 0.10), (1.5, 0.12, 0.09)]
        rows = []
        for i, (x, y0, _) in enumerate(chord):
            c = (0.42, 0.40, 0.34, 0.2, 0.05)[i]
            z = 0.06 + 0.10 * math.sin(x * 1.4)
            rows.append([(s * x, y0, z), (s * x, y0 + c * 0.4, z + 0.035), (s * x, y0 + c, z - 0.01)])
        for A, B in zip(rows, rows[1:]):
            for k in range(2):
                q = [A[k], B[k], B[k + 1], A[k + 1]]
                sl = 'tas_acik' if k == 0 else 'kaya'
                m.poly(q if s > 0 else list(reversed(q)), sl, sm=True, tone=0.95 if k == 0 else 0.7)
    m.poly([(-0.05, 0.6, 0.02), (0.05, 0.6, 0.02), (0.13, 0.95, 0.0), (0, 1.0, 0.0), (-0.13, 0.95, 0.0)], 'tas_acik')
    done(m.obj('kaz'), 260, ao_dist=0.2, strength=0.4, ground=None)


# ----------------------------------------------------------------------------- uzak katman
def _ridge(x, seed):
    return 34 + 26 * noise.noise(V((x * 0.011, seed, 0))) * 1.6 + 9 * noise.noise(V((x * 0.035, seed, 4.0)))


def tepe(seed=2.3):
    """≈420 m ormanlı tepe sırası: önde çayırlı yamaç, sırtta sonbahar ağaç örtüsü, yamaçta küçük bir köy ve kule."""
    start(view=(0.15, -1.0, 0.22), dist=2.0)
    rnd = random.Random(19)
    m = Mesh()
    W, NX, NY = 420.0, 54, 14
    D = 150.0

    def H(x, y):
        e = smooth(W / 2, W / 2 - 90, abs(x)) if False else 1 - smooth(W / 2 - 110, W / 2, abs(x))
        t = (y + D / 2) / D
        prof = math.sin(min(1.0, t * 1.25) * PI / 2) ** 1.4
        return -10 + (_ridge(x, seed) + 12) * prof * (0.12 + 0.88 * e) + 5 * noise.noise(V((x * 0.03, y * 0.03, seed)))
    g = [[m.v((-W / 2 + W * i / NX, -D / 2 + D * j / NY, H(-W / 2 + W * i / NX, -D / 2 + D * j / NY))) for i in range(NX + 1)] for j in range(NY + 1)]
    for j in range(NY):
        for i in range(NX):
            m.f((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]), 'ot', True)
    n = 0
    for _ in range(3000):                                        # ağaç örtüsü: öbek öbek küçük taçlar
        x, y = rnd.uniform(-W / 2 + 8, W / 2 - 8), rnd.uniform(-D / 2 + 18, D / 2 - 10)
        q = noise.noise(V((x * 0.022, y * 0.03, 11))) + 0.55 * (y / D)
        if q < -0.06 or n > 560:
            continue
        n += 1
        r = rnd.uniform(3.4, 6.2)
        t = noise.noise(V((x * 0.03, y * 0.03, 2))) + rnd.uniform(-0.35, 0.35)
        sl = 'yaprak_kizil' if t < -0.12 else 'yaprak_turuncu' if t < 0.22 else 'yaprak_altin'
        m.tone = rnd.uniform(0.75, 1.0)
        m.ball((x, y, H(x, y) + r * 0.75), r, sl, sub=1, sc=(1, 1, rnd.uniform(0.9, 1.5)), amp=0.22, seed=n)
    m.tone = 1.0
    for i in range(9):                                           # köy
        x, y = -40 + rnd.uniform(-26, 26), -38 + rnd.uniform(-10, 10)
        z, w, d, h = H(x, y), rnd.uniform(7, 10), 6.5, rnd.uniform(5, 7)
        m.push(Matrix.Translation(V((x, y, z))) @ Matrix.Rotation(rnd.uniform(-0.5, 0.5), 4, 'Z'))
        m.box((0, 0, h / 2 - 2), (w, d, h + 4), 'siva', skip=('bot',))
        a, b, zz = w / 2 + 0.6, d / 2 + 0.8, h - 0.2
        for s in (-1, 1):
            q = [(-a, s * b, zz), (a, s * b, zz), (a, 0, zz + 4.2), (-a, 0, zz + 4.2)]
            m.poly(q if s < 0 else list(reversed(q)), 'kiremit')
            t = [(s * w / 2, -d / 2, h), (s * w / 2, d / 2, h), (s * w / 2, 0, h + 3.7)]
            m.poly(t if s > 0 else list(reversed(t)), 'siva')
        for xx in (-w * 0.25, w * 0.25):
            m.poly([(xx - 0.7, -d / 2 - 0.1, h * 0.4), (xx + 0.7, -d / 2 - 0.1, h * 0.4), (xx + 0.7, -d / 2 - 0.1, h * 0.4 + 1.8), (xx - 0.7, -d / 2 - 0.1, h * 0.4 + 1.8)], 'isik')
        m.pop()
    z = H(-40, -36)
    m.box((-40, -36, z + 8), (5.5, 5.5, 22), 'tas')
    m.lathe((-40, -36, z + 19), [(4.6, 0), (0.05, 13)], 4, 'arduvaz', sm=False, a0=PI / 4)
    m.mark('tepe')
    o = m.obj('tepe')

    def cayir(p, n_, s):                                         # çayırın geniş renk geçişi
        if s != 'ot':
            return 1.0
        k = smooth(-0.3, 0.35, noise.noise(V((p.x * 0.018, p.y * 0.03, 7))) + 0.4 * noise.noise(V((p.x * 0.06, p.y * 0.08, 1))))
        return mixc((0.55, 0.62, 0.5), (1.0, 0.95, 0.85), k)
    tint(o, cayir)
    done(o, 15000, ao_dist=14, strength=0.6, ground=None)


def dev_kadran():
    """Ufukta yarısı tepelere gömülü dev iskelet saat kadranı (yarıçap 62 m): çift halka, delikli Roma rakamları,
    yer yer kırık dış çember, sarmaşık kaplı dip. Merkez orijinde; ibreler ayrı takılır (R = 62)."""
    start(view=(0.25, -1.0, 0.1), dist=2.3)
    rnd = random.Random(23)
    m = Mesh()
    R = 62.0

    def arc(r0, r1, a0, a1, th, slot, seg):
        n = max(1, int(seg * abs(a1 - a0) / TAU))
        rows = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            c, s = math.sin(a), math.cos(a)
            rows.append([m.v((r * c, y, r * s)) for r, y in ((r0, -th / 2), (r1, -th / 2), (r1, th / 2), (r0, th / 2))])
        for A, B in zip(rows, rows[1:]):
            for k in range(4):
                j = (k + 1) % 4
                m.f((A[k], A[j], B[j], B[k]), slot)
        m.f(list(reversed(rows[0])), slot)
        m.f(rows[-1], slot)
    arc(R * 0.93, R * 1.02, -2.7, 0.62, 5.0, 'pirinc', 72)         # dış çember (sağ üstte kırık)
    arc(R * 0.93, R * 1.02, 0.86, 2.7, 5.0, 'pirinc', 72)
    arc(R * 0.60, R * 0.64, -PI, PI, 3.6, 'pirinc', 60)
    arc(R * 0.07, R * 0.12, -PI, PI, 6.0, 'pirinc_koyu', 24)
    for i in range(60):
        a = TAU * i / 60
        if 0.6 < a < 0.88:
            continue
        m.push(Matrix.Rotation(a, 4, 'Y'))
        m.box((0, -2.8, R * 0.975), (1.6 if i % 5 else 3.0, 1.2, R * 0.05), 'pirinc_koyu')
        m.pop()
    adv = {'I': 0.36, 'V': 0.72, 'X': 0.72}
    for i, txt in enumerate(ROMAN):
        m.push(Matrix.Rotation(TAU * i / 12, 4, 'Y') @ Matrix.Translation(V((0, 0, R * 0.785))))
        h, k = R * 0.31, R * 0.17
        x = -sum(adv[c] for c in txt) * k / 2
        for c in txt:
            cx = x + adv[c] * k / 2
            for xa, xb, w in {'I': [(0, 0, 3.0)], 'V': [(-.25, 0, 3.0), (.25, 0, 1.8)], 'X': [(-.25, .25, 3.0), (.25, -.25, 1.8)]}[c]:
                a, b = V((cx + xa * k, 0, h / 2)), V((cx + xb * k, 0, -h / 2))
                m.push(Matrix.Translation((a + b) / 2) @ Matrix.Rotation(math.atan2((a - b).x, (a - b).z), 4, 'Y'))
                m.box((0, 0, 0), (w, 3.0, (a - b).length), 'pirinc')
                m.pop()
            x += adv[c] * k
        m.pop()
    for k in range(4):                                              # merkeze giden ince kollar
        a = TAU * k / 4 + TAU / 8
        m.push(Matrix.Rotation(a, 4, 'Y'))
        m.box((0, 1.0, R * 0.36), (1.8, 2.0, R * 0.5), 'pirinc_koyu')
        m.pop()
    m.mark('kadran')
    o = m.obj('kadran')

    def pas(p, n, s):
        k = 0.8 + 0.2 * noise.noise(V(p) * 0.05)
        q = smooth(-0.1, 0.5, fbm(V(p) * 0.02) + 0.2)
        return mixc((k, k, k), (0.45 * k, 0.72 * k, 0.65 * k), 0.6 * q)
    tint(o, pas)
    done(o, 4000, ao_dist=10, strength=0.5, ground=None)

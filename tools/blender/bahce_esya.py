"""Dev Bahçe'nin büyük nesneleri, küçük canlıları ve uzak silüetleri (bkz. bahce_ortak.py)."""
from bahce_ortak import *  # noqa: F403
from bahce_ortak import _frames, fbm


# ----------------------------------------------------------------------------- uğurböceği
def ugurbocegi_at(b, m, s=1.0):
    """m çerçevesine (Z = yüzey normali, -Y = baş) uğurböceği kurar; s = yarım boy (m)."""
    keep = b.mx.copy()
    b.mx = m @ Matrix.Scale(s, 4)

    def dome(u, v):                       # u: tepeden etek, v: çevre
        a = TAU * v
        t = u * math.pi / 2
        return Vector((0.80 * math.sin(t) * math.cos(a), 0.98 * math.sin(t) * math.sin(a), 0.12 + 0.72 * math.cos(t)))
    b.grid(dome, 5, 18, 'ugur', wrap=True, solid=True, C=lambda u, v: mulc((1.0, 0.9, 0.85), 1.0 - 0.35 * smooth(0.55, 1.0, u) - 0.5 * math.exp(-(math.cos(TAU * v) / 0.09) ** 2) * (u > 0.1)))
    b.lathe([(0.0, 0.05), (0.80, 0.12)], 18, 'siyah', rfn=lambda i, a: 1 + 0.22 * abs(math.sin(a)))
    b.ball((0, -0.92, 0.26), 0.42, 'siyah', sc=(1.15, 0.75, 0.75), sub=2)
    b.ball((0, -1.24, 0.22), 0.25, 'siyah', sc=(1.1, 0.8, 0.8), sub=1)
    for sx in (-1, 1):
        b.ball((sx * 0.30, -1.04, 0.42), 0.12, 'krem', sc=(1, 1, 0.6), sub=1)
        b.tube([(sx * 0.1, -1.38, 0.3), (sx * 0.24, -1.62, 0.46), (sx * 0.4, -1.72, 0.42)], 0.03, 3, 'siyah')
        for k in range(3):
            y = -0.62 + 0.52 * k
            b.tube([(sx * 0.6, y, 0.16), (sx * 1.0, y - 0.12 + 0.12 * k, 0.26), (sx * 1.22, y - 0.2 + 0.2 * k, 0.0)], 0.05, 4, 'siyah')
        for (u, v) in [(0.42, 0.10), (0.74, 0.03), (0.72, 0.19), (0.66, -0.12), (0.34, -0.09)]:
            vv = v if sx > 0 else 0.5 - v
            p = dome(u, vv)
            n = Vector((p.x / 0.64, p.y / 0.96, (p.z - 0.12) / 0.52)).normalized()
            q = b.mx.copy()
            b.mx = b.mx @ frame(p + n * 0.012, n)
            c = b.v((0, 0, 0.02))
            r = 0.17
            ring = [b.v((r * math.cos(TAU * i / 8), r * math.sin(TAU * i / 8), -0.025)) for i in range(8)]
            for i in range(8):
                b.f((ring[i], ring[(i + 1) % 8], c), 'siyah', True)
            b.mx = q
    b.mx = keep


def _heart_leaf(b, p, out, R, rnd, slot='sarmasik', nu=3, nv=5, droop=0.5):
    """Yürek biçimli sarmaşık yaprağı: p sapın ucu, `out` yaprağın baktığı (üst yüz) yön."""
    n = Vector(out).normalized()
    down = Vector((0, 0, -1))
    d = (down - n * down.dot(n))
    d = (d.normalized() if d.length > 0.1 else Vector((1, 0, 0)))
    s = n.cross(d)
    tone = rnd.uniform(0.80, 1.0)

    def P(u, v):
        w = v * 2 - 1
        a = w * 2.75
        t = abs(a)
        # yürek: sivri uç (a = 0), geniş omuz (≈ 1,9), sapta çentik (a → ±2,75)
        out = (1.08, 0.80, 0.70, 0.74, 0.62, 0.20)
        k = min(4.999, t / 2.75 * 5)
        r = R * u * lerp(out[int(k)], out[int(k) + 1], k - int(k))
        q = p + d * (r * math.cos(a) + 0.16 * R) + s * (r * math.sin(a))
        return q + n * (0.16 * abs(math.sin(a)) * r - droop * r * r / R * 0.35)

    def C(u, v):
        w = abs(v * 2 - 1)
        vein = max(math.exp(-(w / 0.10) ** 2), 0.8 * math.exp(-((w - 0.5) / 0.10) ** 2))
        c = mixc((0.72, 0.78, 0.60), (0.92, 0.96, 0.9), smooth(0.2, 1.0, u))
        return mulc(mixc(c, (1.0, 1.0, 0.95), vein * 0.7), tone)
    b.grid(P, nu, nv * 2, slot, C=C)


def _trumpet(b, p, d, R, rnd):
    """Gündüzsefası: huni taç, beyaz yıldız kolları, açık boğaz, yeşil çanak."""
    b.mx = frame(p, d, rnd.random() * 6)
    prof = [(0.10, 0.0), (0.14, 0.35), (0.20, 0.72), (0.42, 1.0), (0.78, 1.16), (1.0, 1.15)]
    t = rnd.uniform(0.86, 1.0)

    def C(i, a, r, z):
        star = max(0.0, math.cos(5 * a)) ** 3
        if i <= 2:
            return (1.0, 0.96, 0.86)
        c = mixc((1.0, 0.98, 0.95), (0.80, 0.80, 0.96), smooth(0.2, 0.62, r / R))
        return mulc(mixc(c, (1.0, 0.92, 1.0), 0.75 * star), t)
    b.lathe([(r * R, z * R) for r, z in prof], 15, 'sefa', solid=False, C=C, rfn=lambda i, a: 1 + (0.05 * math.cos(5 * a) if i == 5 else 0))
    # boğazın içindeki açık renk: tacın içine oturan ikinci küçük huni
    b.lathe([(0.02, 0.62 * R), (0.17 * R, 0.80 * R), (0.36 * R, 0.985 * R)], 10, 'tohum', solid=False, C=lambda i, a, r, z: (1.0, 0.97, 0.80) if i else (0.95, 0.85, 0.4))
    for i in range(5):
        a = TAU * i / 5
        b.blade(0.55 * R, 0.10 * R, lambda u: 1.45 - 0.5 * u, 'sap', lambda u: 1 - u ** 2 * 0.95, yaw=a, base=(0.10 * R * math.cos(a), 0.10 * R * math.sin(a), -0.05), nu=3, nv=1)
    b.mx = Matrix()


# ----------------------------------------------------------------------------- ray üstü dal kemeri
def kemer():
    """İki yandan eğilip rayın üstünde birbirine dolanan kalın dallar; gündüzsefası ve sarmaşık sarmış.
    Koridor: |x| < 8,8 içinde her şey z ≥ 10 (oyunda zemin -0,4)."""
    reset()
    view((0.45, -1.0, 0.12), 2.1)
    rnd = random.Random(23)
    b = B()

    def bark(sd):
        def C(u, a):
            g = noise.noise(Vector((u * 26, a * 1.6, sd)))
            return mulc(mixc((0.62, 0.60, 0.52), WHITE, 0.5 + 0.5 * math.cos(5 * a + 7 * u)), 0.82 + 0.22 * g)
        return C

    def ridge(u, a):
        return 1 + 0.07 * math.cos(5 * a + 7 * u) + 0.10 * noise.noise(Vector((u * 14, math.cos(a), math.sin(a))))
    A = catmull([(-13.6, 0.4, -1.6), (-14.3, 0.2, 3.4), (-13.7, -0.5, 8.0), (-10.4, -0.6, 12.4), (-5.0, 0.5, 14.6), (0.6, 0.9, 14.3), (5.6, 0.0, 13.9), (9.6, -0.9, 13.3), (13.4, -1.4, 14.8), (16.0, -1.6, 17.2)], 6)
    Bp = catmull([(13.8, -0.5, -1.6), (14.2, 0.0, 3.8), (13.4, 0.7, 8.4), (10.0, 0.7, 12.0), (5.2, -0.6, 13.2), (0.0, -0.8, 13.9), (-5.4, -0.6, 15.6), (-9.6, -0.2, 16.6), (-13.0, 0.4, 19.2)], 6)
    ra = lambda u: 1.15 * (1 - u) ** 0.8 + 0.16 + 0.5 * math.exp(-u * 26)
    b.tube(A, ra, 11, 'dal', C=bark(1), rfn=ridge)
    b.tube(Bp, lambda u: ra(u) * 0.9, 11, 'dal', C=bark(5), rfn=ridge)
    # yan sürgünler
    for (src, i, tip) in [(A, 14, (-17.4, -2.2, 13.8)), (A, 26, (-3.6, 2.6, 18.4)), (Bp, 15, (17.0, 2.0, 12.6)), (Bp, 25, (6.6, -2.8, 17.6)), (A, 40, (7.6, 2.6, 17.0))]:
        p = src[i]
        q = Vector(tip)
        pts = bez(p, p.lerp(q, 0.4) + Vector((0, 0, 0.8)), q, 6)
        b.tube(pts, lambda u: 0.34 - 0.24 * u, 6, 'dal', C=bark(i))
        for k in range(2, 7):
            for sd in (-1, 1):
                if rnd.random() < 0.85:
                    a = rnd.uniform(0, TAU)
                    _heart_leaf(b, pts[k] + Vector((0, 0.15 * sd, 0)), (0.5 * math.cos(a), sd * 0.9 - 0.2, 0.7), rnd.uniform(0.8, 1.3), rnd)

    # iki dala sarılan yeşil sarmaşık
    def wrap(path, turns, off, r, phase, i0=0, i1=None):
        path = path[i0:i1]
        pts, fr = _frames(path)
        n = len(pts) - 1
        dense = []
        for j in range(n * 3 + 1):
            t = j / 3
            i = min(n - 1, int(t))
            f = t - i
            p = pts[i].lerp(pts[i + 1], f)
            T, n1, n2 = fr[i]
            a = phase + TAU * turns * t / n
            rr = ra((i0 + t) / 54) + off + 0.12 * math.sin(t * 1.3)
            dense.append((p + (n1 * math.cos(a) + n2 * math.sin(a)) * rr, (n1 * math.cos(a) + n2 * math.sin(a))))
        b.tube([q for q, _ in dense], lambda u: r * (1 - 0.5 * u), 5, 'sap', C=lambda u, a: mixc((0.62, 0.62, 0.42), (0.85, 0.9, 0.7), u))
        return dense
    w1 = wrap(A, 7.5, 0.12, 0.20, 0.3, 0, 50)
    w2 = wrap(Bp, 6.5, 0.12, 0.18, 2.0, 0, 46)
    spots = []
    for w in (w1, w2):
        k = 5
        while k < len(w) - 2:
            p, o = w[k]
            low = abs(p.x) < 9.6 and p.z < 12.6 and o.z < 0.3     # koridorun üstünde aşağı sarkma
            out = (o + Vector((0, -0.55 if rnd.random() < 0.6 else 0.45, 0.35))).normalized()
            R = rnd.uniform(1.0, 1.75) * (0.75 if p.z < 4 else 1.0)
            if not low:
                _heart_leaf(b, p + o * 0.35 + out * 0.15, out, R, rnd)
                spots.append((p, o, out))
            k += rnd.choice((2, 2, 3))
    # çiçekler: gelen trene (-Y → oyunda +Z) ve yukarı bakar
    placed = []
    for (p, o, out) in rnd.sample(spots, len(spots)):
        if len(placed) >= 17 or p.z < 2.5:
            continue
        if any((p - q).length < 2.7 for q in placed) or o.y > 0.5:
            continue
        placed.append(p)
        d = Vector((o.x * 0.5, -1.0, 0.25 + 0.4 * o.z + rnd.uniform(-0.1, 0.3)))
        _trumpet(b, p + o * 0.4 + Vector((0, -0.45, 0)), d, rnd.uniform(1.25, 1.75), rnd)
    # sarmal filizler ve damlalar
    for (p, o, out) in spots[::9]:
        if abs(p.x) < 9.5 or p.z < 5:
            continue
        pts = [p + o * (0.4 + 0.10 * k) + Vector((0.34 * math.cos(k * 0.75) * (1 - k / 22), 0.34 * math.sin(k * 0.75) * (1 - k / 22), -0.09 * k)) for k in range(18)]
        b.tube(pts, 0.05, 3, 'sap')
    for x in (-6.5, -1.5, 3.0, 7.0):
        near = min((p for p in A if p.z > 11), key=lambda p: abs(p.x - x))
        b.drop((near.x, near.y, near.z - ra(A.index(near) / (len(A) - 1)) - 0.12), 0.30)
    # diplerde toprak kabartısı ve yosun
    for sx in (-1, 1):
        for i in range(7):
            a = rnd.random() * TAU
            b.ball((sx * 13.8 + 1.7 * math.cos(a), 1.7 * math.sin(a), -0.2), rnd.uniform(0.7, 1.3), 'yaprak' if i % 2 else 'toprak', sc=(1, 1, 0.55), sub=1, amp=0.3, freq=2, seed=i + 9 * sx, C=lambda d: mulc((0.8, 0.84, 0.6), 0.6 + 0.4 * max(0, d.z)))
    o = b.build('kemer', angle=60)
    bad = min((v.co.z for v in o.data.vertices if abs(v.co.x) < 8.8), default=99)
    print(f'[kemer] koridor en alçak nokta: {bad:.2f}')
    assert bad > 9.9, 'kemer koridora giriyor'
    done(20000, ao_dist=2.6, strength=0.6)


# ----------------------------------------------------------------------------- devrik saksı
def saksi():
    """≈17 m devrik pişmiş toprak saksı: kalın dudağı kırık, toprağı saçılmış, içinden filizler çıkmış; üstünde uğurböceği."""
    reset()
    view((0.7, -1.0, 0.3), 2.2)
    rnd = random.Random(41)
    b = B()
    L = 15.5
    # yerel eksen: z = 0 taban, z = L ağız
    prof = [(0.9, 0.05), (0.95, 0.0), (5.0, 0.0), (5.25, 0.22), (7.05, L - 4.0), (7.0, L - 3.85), (7.95, L - 3.75), (8.1, L - 3.55), (8.3, L - 0.35), (8.1, L), (7.35, L), (7.15, L - 0.3), (6.45, L - 4.5), (4.4, 1.0), (0.95, 0.9)]

    def notch(a):   # ağızdaki kırık: pürüzlü kama
        d = (a - 1.15 + math.pi) % TAU - math.pi
        if abs(d) > 0.46:
            return 0.0
        return 3.0 * (1 - abs(d) / 0.46) ** 0.7 * (0.85 + 0.35 * noise.noise(Vector((d * 14, 3, 1))))
    dv = Vector((0.30, -1.0, 0.17)).normalized()
    M0 = Matrix.Translation((-2.0, 6.5, 4.75)) @ frame((0, 0, 0), dv, 0.4)
    b.mx = M0
    n = len(prof) - 1
    sides = 48

    def P(u, v):
        r, z = prof[round(u * n)]
        a = TAU * v
        k = notch(a)
        if k and z > L - 3.6:
            z = min(z, L - k + (0.10 if r < 8 else 0.0))
        rr = r * (1 + 0.004 * math.sin(3 * a))
        return Vector((rr * math.cos(a), rr * math.sin(a), z))

    def C(u, v):
        r, z = prof[round(u * n)]
        i = round(u * n)
        p = Vector((r * math.cos(TAU * v), r * math.sin(TAU * v), z))
        g = 0.88 + 0.16 * fbm(p, 0.25)
        c = mixc((1.0, 1.0, 1.0), (0.86, 0.96, 1.0), 0.5 * smooth(0.1, 0.6, fbm(p, 0.4)))      # kireç lekesi
        if i <= 4:
            c = mixc(c, (0.62, 0.72, 0.55), 0.7 * smooth(5.0, 0.5, z + 2.5 * fbm(p, 0.35)))    # dipte yosun lekesi
        if i >= 11:
            c = mixc((0.45, 0.42, 0.42), (0.85, 0.82, 0.8), smooth(2, L, z))
        return mulc(c, g)
    b.grid(P, n, sides, 'pismis', wrap=True, solid=True, C=C, slotfn=lambda u, v: 'pismis_ic' if u > 10.2 / n else 'pismis')
    # içeride kalan toprak: alt yarıyı dolduran eğimli dolgu
    b.mx = Matrix()

    def soil(p, s=0.55):
        return 0.55 * fbm(p, s) + 0.25 * noise.noise(Vector(p) * 1.7)

    def PS(u, v):       # u: derinden dışarı, v: enine
        zl = lerp(2.0, L - 0.4, u)
        half = lerp(4.0, 6.7, u) * 0.93
        x = (v * 2 - 1) * half
        q = M0 @ Vector((0, 0, zl))
        right = Vector((1, 0.30, 0)).normalized()
        w = q + right * x
        w.z = q.z - lerp(0.2, 3.2, u) + soil(w) * 0.6 - 0.12 * abs(x)
        return w
    dark = lambda p: mulc((0.92, 0.88, 0.84), 0.72 + 0.35 * noise.noise(Vector(p) * 1.9))
    b.grid(lambda u, v: PS(u, 1 - v), 9, 12, 'toprak', solid=False, C=lambda u, v: dark(PS(u, 1 - v)))
    # dökülen toprak yelpazesi
    mouth = M0 @ Vector((0, 0, L))
    c0 = Vector((mouth.x + 0.3, mouth.y + 2.4, 0))

    def PF(u, v):
        a = TAU * v
        r = 11.0 * u * (1 + 0.16 * math.sin(3 * a + 1) + 0.10 * math.sin(5 * a))
        x, y = c0.x + r * math.cos(a) * 0.95, c0.y - 2.2 + r * math.sin(a) * 0.72
        h = 4.6 * (1 - smooth(0, 1, u)) ** 1.25 - 0.9 * smooth(0.72, 1, u)
        return Vector((x, y, h + soil((x, y, 0)) * (0.9 if u < 0.95 else 0.2)))
    b.grid(lambda u, v: PF(u, 1 - v), 10, 40, 'toprak', wrap=True, solid=False, C=lambda u, v: dark(PF(u, 1 - v)))
    for i in range(30):  # kesekler ve çakıllar
        a, r = rnd.random() * TAU, rnd.uniform(4, 11.5)
        p = Vector((c0.x + r * math.cos(a), c0.y - 2.2 + r * math.sin(a) * 0.72, 0))
        p.z = PF(min(0.97, r / 11), a / TAU).z
        b.ball(p, rnd.uniform(0.22, 0.75), 'tas' if i % 6 == 0 else 'toprak', sc=(1, 1, 0.75), sub=1, amp=0.35, freq=1.6, seed=i, C=lambda d: mulc((0.98, 0.94, 0.9), 0.72 + 0.28 * max(0, d.z)))
    # kopan dudak parçası: toprağa saplanmış kavisli kiremit
    b.mx = Matrix.Translation((c0.x + 9.2, c0.y - 5.4, -0.5)) @ Matrix.Rotation(0.9, 4, 'Z') @ Matrix.Rotation(0.42, 4, 'X')
    N = 9
    th = 0.85

    def shard(j, side, top):
        a = (j / N - 0.5) * 0.9
        h = 3.6 * (1 - abs(j / N * 2 - 1) ** 1.6) * (0.9 + 0.2 * math.sin(j * 2.7)) + 0.4
        r = 8.2 if side else 8.2 - th
        return Vector((r * math.sin(a), 8.0 - r * math.cos(a), h if top else -0.8))
    ring = [[b.v(shard(j, s, t), 0.92 if s else 0.8) for (s, t) in ((1, 0), (1, 1), (0, 1), (0, 0))] for j in range(N + 1)]
    for j in range(N):
        for k in range(4):
            b.f((ring[j][k], ring[j][(k + 1) % 4], ring[j + 1][(k + 1) % 4], ring[j + 1][k]), 'pismis' if k != 1 else 'pismis_ic', True)
    b.f(ring[0], 'pismis_ic', True)
    b.f(ring[-1], 'pismis_ic', True)
    b.mx = Matrix()
    # dökülen toprakta filizlenen fideler ve çim
    for (x, y, h) in [(-3.2, -1.0, 4.6), (2.2, -2.8, 3.4), (4.6, 0.8, 4.0), (-0.4, -4.4, 2.6)]:
        p = Vector((c0.x + x, c0.y + y, 0.3))
        p.z = max(0.0, 3.6 - 0.45 * math.hypot(x, y + 2.2))
        yaw = rnd.random() * TAU
        tip = p + Vector((0.5 * math.cos(yaw), 0.5 * math.sin(yaw), h))
        b.tube(bez(p - Vector((0, 0, 0.8)), p + Vector((-0.3, 0.2, h * 0.6)), tip, 5), lambda u: 0.17 - 0.06 * u, 6, 'sap', C=lambda u, a: mixc((0.9, 0.75, 0.6), WHITE, u))
        for k in range(4):
            a = yaw + k * math.pi / 2
            big = k % 2 == 0
            b.blade((1.7 if big else 1.25) * h / 4, (0.55 if big else 0.42) * h / 4, lambda u, e=0.55 if big else 1.0: e - 0.7 * u, 'cim', lambda u: math.sqrt(max(0.02, math.sin(math.pi * min(0.97, 0.12 + 0.86 * u)))), yaw=a, base=tip, nu=5, nv=2, cup=0.25,
                    C=lambda u, v: mulc(WHITE, 0.88 + 0.12 * abs(v)))
    # saksının en üst çizgisi (dünya) — böcek dudağın üstünde
    ax = M0 @ Vector((0, 0, L - 2.0))
    upn = (Vector((0, 0, 1)) - dv * dv.z).normalized()
    ugurbocegi_at(b, frame(ax + upn * 8.22, upn, 0.9), 0.85)
    b.build('saksi', angle=32)
    done(8500, ao_dist=5.0, strength=0.85)


# ----------------------------------------------------------------------------- sulama kabı
def sulama():
    """≈19 m eski çinko sulama kabı: boğumlu gövde, uzun ağız ve pirinç süzgeç, çatlak boyalı kuşak, dipte pas ve yosun."""
    reset()
    view((0.35, -1.0, 0.22), 2.15)
    rnd = random.Random(52)
    b = B()
    R, H = 6.0, 11.0
    b.mx = Matrix.Rotation(0.05, 4, 'Y') @ Matrix.Rotation(-0.04, 4, 'X')

    def zinc(p, z):
        g = 0.90 + 0.18 * fbm(p, 0.45)
        c = mixc((0.95, 0.72, 0.52), WHITE, smooth(-0.2, 2.6, z + 1.8 * fbm(p, 0.6)))
        run = noise.noise(Vector((p[0] * 0.9, p[1] * 0.9, 4.0)))
        return mulc(c, g * (1 - 0.18 * max(0, run) * smooth(11, 3, z)))
    prof = [(0, -0.4), (R * 0.98, -0.4), (R * 1.05, -0.2), (R * 1.05, 0.35), (R * 0.985, 0.55), (R * 0.97, 2.2), (R * 1.01, 2.4), (R * 1.01, 2.65), (R * 0.97, 2.85),
            (R * 0.965, 7.6), (R * 1.0, 7.8), (R * 1.0, 8.05), (R * 0.96, 8.25), (R * 0.95, H - 0.3), (R * 0.99, H - 0.1), (R * 0.99, H + 0.2), (R * 0.93, H + 0.25), (R * 0.92, H - 0.6), (R * 0.90, 4.0)]
    b.lathe(prof, 44, 'cinko', C=lambda i, a, r, z: zinc((r * math.cos(a), r * math.sin(a), z), z) if i < 17 else (0.35, 0.38, 0.38),
            slotfn=lambda i: 'boya' if i == 8 else 'cinko')
    # yarım kapak: ağzın ön (+X) yarısını örten kubbe
    def hood(u, v):
        a = (v - 0.5) * math.pi
        t = u * math.pi / 2
        r = R * 0.965 * math.cos(t)
        return Vector((r * math.cos(a), r * math.sin(a), H + 0.15 + 2.1 * math.sin(t)))
    b.grid(hood, 5, 18, 'cinko', solid=False, C=lambda u, v: mulc(WHITE, 0.84 + 0.16 * u))
    # ağız borusu
    A0, A1 = Vector((R * 0.80, 0, 2.6)), Vector((16.4, 0, 14.6))
    d = (A1 - A0).normalized()
    b.tube([A0.lerp(A1, i / 9) + Vector((0, 0, -0.35 * math.sin(math.pi * i / 9))) for i in range(10)], lambda u: lerp(1.55, 0.72, u), 18, 'cinko', cap=False, C=lambda u, a: mulc(WHITE, 0.88 + 0.12 * math.cos(a)))
    for t in (0.03, 0.55, 0.97):
        p = A0.lerp(A1, t) + Vector((0, 0, -0.35 * math.sin(math.pi * t)))
        r = lerp(1.55, 0.72, t) + 0.10
        b.mx = b.mx @ frame(p, d)
        b.lathe([(r - 0.05, -0.3), (r + 0.12, -0.2), (r + 0.12, 0.2), (r - 0.05, 0.3)], 18, 'cinko')
        b.mx = Matrix.Rotation(0.05, 4, 'Y') @ Matrix.Rotation(-0.04, 4, 'X')
    # pirinç süzgeç
    keep = b.mx.copy()
    b.mx = keep @ frame(A1 - d * 0.1, (d + Vector((0.15, 0, 0.25))).normalized())
    Rs = 2.5
    b.lathe([(0.75, 0), (0.95, 0.5), (Rs * 0.96, 2.5), (Rs * 1.04, 2.6), (Rs * 1.04, 2.95), (Rs * 0.95, 3.05), (Rs * 0.6, 3.35), (0, 3.5)], 26, 'pirinc', C=lambda i, a, r, z: mulc(WHITE, 0.9 + 0.1 * math.cos(2 * a)) if i < 6 else (0.95, 0.9, 0.85))
    for i in range(34):
        q = math.sqrt((i + 0.5) / 34) * 0.88
        a = i * 2.399963
        z = 3.5 - 0.45 * q ** 2 + 0.03
        c = b.v((q * Rs * math.cos(a), q * Rs * math.sin(a), z), 0.4)
        ring = [b.v((q * Rs * math.cos(a) + 0.13 * math.cos(TAU * k / 6), q * Rs * math.sin(a) + 0.13 * math.sin(TAU * k / 6), z), 0.4) for k in range(6)]
        for k in range(6):
            b.f((ring[k], ring[(k + 1) % 6], c), 'siyah')
    b.mx = keep
    # destek çubuğu ve kulplar (yassı şerit)
    b.tube([(R * 0.93, 0, 9.6), (9.0, 0, 9.4), (11.6, 0, 9.9)], 0.22, 8, 'cinko')

    def strap(pts, w=0.62, t=0.16):
        pts, fr = _frames(pts)
        m = len(pts) - 1
        side = Vector((0, 1, 0))
        rows = []
        for i, (p, (T, _, _)) in enumerate(zip(pts, fr)):
            up = T.cross(side).normalized()
            rows.append([b.v(p + side * (w * sx) + up * (t * sz), 0.95 if sz > 0 else 0.8) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        for i in range(m):
            for k in range(4):
                b.f((rows[i][k], rows[i][(k + 1) % 4], rows[i + 1][(k + 1) % 4], rows[i + 1][k]), 'cinko', True)
    strap(catmull([(3.4, 0, H + 1.9), (2.4, 0, H + 4.9), (-1.6, 0, H + 6.3), (-5.2, 0, H + 4.4), (-6.0, 0, H - 0.6)], 6))
    strap(catmull([(-5.7, 0, 9.3), (-8.6, 0, 9.5), (-10.0, 0, 6.6), (-8.4, 0, 3.4), (-5.6, 0, 2.6)], 6))
    for (x, z) in [(-5.95, 9.3), (-5.85, 2.62)]:
        for y in (-0.4, 0.4):
            b.ball((x - 0.05, y, z), 0.17, 'pirinc', sub=1)
    # süzgecin altından sarkan damla
    b.mx = Matrix()
    b.drop((18.9, -0.2, 15.0), 0.34)
    # dip: yosun, toprak
    for i in range(20):
        a = TAU * i / 20 + rnd.uniform(-0.1, 0.1)
        r = R * 1.08 + rnd.uniform(-0.2, 0.7)
        b.ball((r * math.cos(a), r * math.sin(a), -0.15), rnd.uniform(0.6, 1.25), 'yaprak' if i % 3 else 'toprak', sc=(1.1, 1.1, 0.6), sub=1, amp=0.35, freq=2, seed=i, C=lambda d: mulc((0.8, 0.85, 0.58), 0.6 + 0.4 * max(0, d.z)))
    b.build('sulama', angle=35)
    done(8000, ao_dist=4.0, strength=0.8)


# ----------------------------------------------------------------------------- bahçe küreği
def kurek():
    """≈21 m toprağa saplı el küreği: oluklu çelik ağız, kıvrık boyun, pirinç bilezik, torna ahşap sap, deri askı."""
    reset()
    view((0.6, -1.0, 0.2), 2.2)
    rnd = random.Random(63)
    b = B()
    b.mx = Matrix.Translation((0, 0, -4.2)) @ Matrix.Rotation(-0.30, 4, 'Y') @ Matrix.Rotation(0.16, 4, 'X')
    # ağız: z 0 (uç, toprakta) → 11 (omuz); kesiti oluk
    L, W = 11.0, 3.1

    def hw(u):
        return W * min(1.0, math.sqrt(max(0.0, 1 - (1 - min(1, u / 0.45)) ** 2))) * (1 - 0.10 * smooth(0.6, 1, u)) * (1 if u < 0.94 else lerp(1.0, 0.72, (u - 0.94) / 0.06))

    def P(u, v, s):
        w = v * 2 - 1
        x = hw(u) * w
        y = -1.25 * (1 - w * w) * smooth(0, 0.4, u) * (1 + 0.15 * u)
        return Vector((x, y + s * 0.11 * (1 - 0.6 * abs(w) ** 6), L * u))

    def steel(u, v):
        w = abs(v * 2 - 1)
        p = P(u, v, 0)
        c = mixc((0.72, 0.56, 0.42), WHITE, smooth(0.40, 0.72, u + 0.18 * fbm(p, 0.6)))
        return mulc(c, 0.86 + 0.10 * math.sin(p.x * 9 + 2 * noise.noise(p * 0.7)) * 0.4 + 0.14 * smooth(0.85, 1, w))
    for s in (-1, 1):
        b.grid(lambda u, v, s=s: P(u, v if s < 0 else 1 - v, s), 14, 10, 'celik', solid=False, C=lambda u, v, s=s: steel(u, v if s < 0 else 1 - v))
    # boyun
    neck = catmull([(0, -1.35, L - 1.8), (0, -1.5, L + 0.2), (0, -0.2, L + 2.6), (0, 0.5, L + 4.2), (0, 0.6, L + 5.6)], 5)
    b.tube(neck, lambda u: lerp(0.80, 0.50, smooth(0, 0.35, u)), 12, 'celik', C=lambda u, a: mulc(WHITE, 0.9))
    b.mx = b.mx @ frame((0, 0.6, L + 5.0), (0, 0.02, 1))
    b.lathe([(0.55, 0.0), (0.86, 0.1), (0.92, 0.5), (0.92, 1.7), (0.86, 1.95)], 20, 'pirinc', C=lambda i, a, r, z: mulc(WHITE, 0.92))
    hp = [(0.80, 1.9), (1.0, 2.1), (1.08, 2.6), (0.95, 3.4), (1.02, 4.8), (1.22, 6.6), (1.26, 7.8), (1.12, 9.0), (1.02, 9.7), (1.12, 10.1), (1.02, 10.7), (0.6, 11.1), (0, 11.2)]

    def wood(i, a, r, z):
        g = noise.noise(Vector((math.cos(a) * 2.2, math.sin(a) * 2.2, z * 0.22)))
        ring = 0.72 if i in (2, 9) else 1.0
        return mulc(mixc((0.80, 0.70, 0.60), WHITE, 0.5 + g), 0.94 * ring)
    b.lathe(hp, 24, 'ahsap', C=wood)
    # deri askı: saptaki delikten geçen ilmek
    b.tube(catmull([(-1.05, 0, 9.4), (-1.9, -0.3, 10.4), (-2.5, -0.5, 8.6), (-2.2, -0.3, 6.6), (-1.6, 0.1, 7.2), (-1.02, 0.1, 9.2)], 5), 0.13, 6, 'pismis_ic')
    b.mx = Matrix()
    # saplandığı yerde kabarmış toprak + kesekler
    def PM(u, v):
        a = TAU * v
        r = 5.6 * u * (1 + 0.14 * math.sin(3 * a) + 0.08 * math.sin(7 * a))
        x, y = 1.2 + r * math.cos(a) * 1.15, r * math.sin(a)
        return Vector((x, y, 3.0 * (1 - smooth(0.10, 1, u)) - 0.9 * smooth(0.8, 1, u) + 0.55 * fbm((x, y, 0), 0.7) * (u < 0.98)))
    b.grid(lambda u, v: PM(u, 1 - v), 8, 30, 'toprak', wrap=True, solid=False, C=lambda u, v: mulc((0.92, 0.88, 0.84), 0.74 + 0.35 * noise.noise(PM(u, 1 - v) * 1.9)))
    for i in range(20):
        a, r = rnd.random() * TAU, rnd.uniform(2.8, 6.8)
        b.ball((1.2 + r * math.cos(a), r * math.sin(a), 1.0 if r < 4.4 else 0.2), rnd.uniform(0.3, 0.8), 'tas' if i % 7 == 0 else 'toprak', sc=(1, 1, 0.75), sub=1, amp=0.35, freq=1.7, seed=i + 40, C=lambda d: mulc((0.98, 0.94, 0.9), 0.72 + 0.28 * max(0, d.z)))
    b.build('kurek', angle=40)
    done(5000, ao_dist=3.2, strength=0.8)


# ----------------------------------------------------------------------------- çakıl
def cakil():
    """Suyun yuvarladığı iri çakıllar (≈1-4 m): benekli, damarlı; dipleri nemli koyu."""
    reset()
    view((0.6, -1.0, 0.45))
    rnd = random.Random(9)
    b = B()
    items = [(0, 0, 1.75, 'tas', (1.25, 1.0, 0.72)), (2.5, -0.9, 1.15, 'tas_sicak', (1.0, 1.2, 0.72)), (-1.9, -1.5, 0.95, 'beyaz_boya', (1.2, 0.9, 0.7)), (0.9, -2.3, 0.62, 'tas', (1, 1.2, 0.7)),
             (-2.4, 0.9, 0.7, 'tas_sicak', (1.3, 1, 0.65)), (3.4, 0.9, 0.5, 'tas', (1, 1, 0.75)), (1.2, 2.1, 0.55, 'tas_sicak', (1.2, 1, 0.7))]
    for i, (x, y, r, slot, sc) in enumerate(items):
        vein = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 1))).normalized()

        def C(d, i=i, vein=vein):
            k = 0.86 + 0.16 * noise.noise(d * 5 + Vector((i, 0, 0)))
            band = math.exp(-((d.dot(vein) - 0.25 + 0.10 * noise.noise(d * 3)) / 0.055) ** 2) if i in (0, 1, 4) else 0
            c = mixc((0.52, 0.50, 0.46), (0.93, 0.93, 0.93), smooth(-0.5, 0.15, d.z))
            return mulc(mixc(c, (1, 1, 1), band * 0.8), k)
        b.ball((x, y, r * sc[2] * 0.45), r, slot, sc=sc, sub=3 if i == 0 else 2 if i < 3 else 1, amp=0.16, freq=0.9, seed=i * 3 + 1, C=C)
    for i in range(9):
        a, r = rnd.random() * TAU, rnd.uniform(1.8, 3.6)
        b.ball((r * math.cos(a), r * math.sin(a), 0.05), rnd.uniform(0.14, 0.3), ('tas', 'tas_sicak', 'beyaz_boya')[i % 3], sub=1, amp=0.2, seed=i, C=lambda d: mulc(WHITE, 0.7 + 0.25 * max(0, d.z)))
    b.build('cakil', angle=80)
    done(3000, ao_dist=1.4, strength=0.9)


# ----------------------------------------------------------------------------- salyangoz
def salyangoz():
    """≈7 m salyangoz: sarmal bantlı kabuk, pürtüklü yumuşak gövde, göz sapları, ardında parlak iz yok — yalnız ıslak ayak."""
    reset()
    view((1.0, -0.8, 0.3), 2.4)
    b = B()
    # gövde: baş -Y'de. yol boyunca elips kesit
    ys = [-4.42, -4.36, -4.05, -3.6, -2.9, -2.0, -0.8, 0.8, 2.4, 3.6, 4.5, 5.1]
    wd = [0.02, 0.36, 0.62, 0.82, 0.86, 0.95, 1.15, 1.2, 1.0, 0.7, 0.36, 0.05]
    ht = [0.02, 0.45, 0.85, 1.05, 0.95, 0.95, 1.1, 1.1, 0.8, 0.5, 0.25, 0.06]
    zc = [1.7, 1.7, 1.6, 1.35, 1.0, 0.72, 0.62, 0.6, 0.45, 0.3, 0.16, 0.05]
    prof = catmull([(y, w, h) for y, w, h in zip(ys, wd, ht)], 2)
    zc = [p.x for p in catmull([(z, 0, 0) for z in zc], 2)]
    ys, wd, ht = [p.x for p in prof], [max(0.02, p.y) for p in prof], [max(0.02, p.z) for p in prof]
    n = len(ys) - 1
    ns = 20

    def P(u, v):
        i = round(u * n)
        a = TAU * v
        x, z = wd[i] * math.cos(a), zc[i] + ht[i] * math.sin(a)
        if math.sin(a) < -0.2:       # ayak: yere yayılır
            foot = smooth(-3.6, -2.0, ys[i])
            z = lerp(z, 0.04, foot)
            x *= 1 + 0.30 * foot * (1 if abs(math.cos(a)) > 0.3 else 0.2)
        return Vector((x, ys[i], z))
    b.grid(P, n, ns, 'salyangoz', wrap=True, solid=True, C=lambda u, v: mulc(mixc((0.72, 0.66, 0.58), WHITE, smooth(-0.6, 0.6, math.sin(TAU * v))), 0.86 + 0.14 * math.sin(u * 60 + v * 90)))
    for sx in (-1, 1):
        q = catmull([(sx * 0.35, -3.9, 2.1), (sx * 0.62, -4.5, 3.3), (sx * 0.95, -4.7, 4.5)], 4)
        b.tube(q, lambda u: 0.17 - 0.07 * u, 7, 'salyangoz')
        b.ball(q[-1] + Vector((0, 0, 0.1)), 0.23, 'siyah', sub=1)
        b.tube([(sx * 0.35, -4.25, 1.45), (sx * 0.55, -4.85, 1.35)], [0.12, 0.07], 6, 'salyangoz')
    # kabuk: yana hafif çıkan logaritmik sarmal (eksen ≈ X)
    turns = 3.1
    N = 54
    c0 = Vector((0.0, 0.55, 3.0))

    def center(u):
        th = TAU * turns * u
        R = 1.95 * math.exp(-0.185 * TAU * turns * (1 - u) * 0.86)
        a = math.pi + 0.75 + (TAU * turns - th)          # ağız önde ve altta, gövdeye oturur
        return c0 + Vector((-0.30 * (1 - u), R * math.cos(a), R * math.sin(a))), R

    def S(u, v):
        p, R = center(u)
        radial = (p - c0)
        radial.x = 0
        radial = radial.normalized() if radial.length > 1e-5 else Vector((0, 1, 0))
        r = R * 0.70 + 0.03
        a = TAU * v
        return p + radial * (r * math.cos(a) * 0.98) + Vector((1, 0, 0)) * (r * math.sin(a) * 1.02 + 0.55 * (1 - u) * math.sin(a))

    def SC(u, v):
        a = TAU * v
        band = max(math.exp(-((math.cos(a - 0.9) - 0.75) / 0.16) ** 2), math.exp(-((math.cos(a + 0.9) - 0.75) / 0.16) ** 2))
        c = mixc((1.0, 0.94, 0.86), (0.52, 0.32, 0.22), band * 0.85)
        return mulc(c, 0.88 + 0.12 * math.sin(u * N * 1.9))
    b.grid(S, N, 14, 'kabuk', wrap=True, solid=True, C=SC)
    # ağız dudağı
    p, R = center(1.0)
    ring = [S(1.0, i / 14) for i in range(14)]
    b.tube(ring + [ring[0]], 0.16, 6, 'kabuk_acik', cap=False)
    b.build('salyangoz', angle=70)
    done(3800, ao_dist=1.6, strength=0.85)


# ----------------------------------------------------------------------------- kelebek ve arı
def kelebek():
    """Kanat açıklığı ≈5 m kelebek: kanatlar z = 0 düzleminde (oyunda |x| ile çırpar), baş -Y. Kanat rengi örnekten gelir."""
    reset()
    view((0.3, -0.7, 1.0), 2.2)
    b = B()
    fore = [(0.12, -0.55), (0.9, -1.55), (1.9, -2.15), (2.55, -2.05), (2.62, -1.55), (2.3, -0.85), (1.95, -0.25), (1.2, 0.05), (0.12, 0.05)]
    hind = [(0.12, -0.05), (1.1, 0.0), (1.85, 0.25), (2.05, 0.85), (1.75, 1.45), (1.35, 1.65), (1.15, 2.15), (0.95, 1.6), (0.5, 1.15), (0.12, 0.55)]
    for sx in (-1, 1):
        for pts, z, hub in ((fore, 0.05, (0.45, -0.45)), (hind, 0.0, (0.4, 0.3))):
            m = len(pts)
            rows = []
            for k, (t, col) in enumerate([(0.0, 0.9), (0.45, 1.0), (0.80, 0.82), (0.84, 0.14), (1.0, 0.10)]):
                row = []
                for i, (x, y) in enumerate(pts):
                    px, py = lerp(hub[0], x, t), lerp(hub[1], y, t)
                    c = col
                    if k == 3 and 1 <= i < m - 1 and i % 2 == 0:
                        c = 0.95                       # siyah kenarda açık benekler
                    if k == 1 and i == 3:
                        c = 0.25
                    row.append(b.v((sx * px, py, z + 0.05 * t * math.sin(i * 1.3)), c))
                rows.append(row)
            for k in range(len(rows) - 1):
                for i in range(m - 1):
                    b.f((rows[k][i], rows[k][i + 1], rows[k + 1][i + 1], rows[k + 1][i]), 'kanat')
    b.tube([(0, -0.95, 0.02), (0, -0.6, 0.06), (0, -0.1, 0.05), (0, 0.6, 0.0), (0, 1.3, -0.05)], [0.12, 0.2, 0.19, 0.13, 0.05], 7, 'siyah')
    b.ball((0, -1.02, 0.05), 0.18, 'siyah', sub=1)
    for sx in (-1, 1):
        b.tube([(sx * 0.06, -1.12, 0.12), (sx * 0.3, -1.65, 0.3), (sx * 0.55, -1.95, 0.32)], [0.022, 0.018, 0.045], 3, 'siyah')
    b.build('kelebek')
    done(420, ao_dist=0.2, strength=0.1, ground=None)


def ari():
    """≈2,4 m tombul bal arısı: tüylü göğüs, kahve kuşaklar, saydam görünüşlü kanatlar, çiçek tozu torbaları; baş -Y."""
    reset()
    view((1.0, -1.0, 0.5), 2.4)
    b = B()
    prof = [(0.0, -1.35), (0.24, -1.28), (0.44, -1.0), (0.56, -0.7), (0.62, -0.35), (0.60, 0.0), (0.42, 0.18)]
    b.mx = Matrix.Translation((0, 0.05, 0)) @ Matrix.Rotation(math.pi / 2 + 0.14, 4, 'X')
    b.lathe(prof, 14, 'ari_sari', slotfn=lambda i: 'siyah' if i in (0, 2, 4) else 'ari_sari', C=lambda i, a, r, z: mulc(WHITE, 0.9 + 0.1 * math.sin(a)))
    b.mx = Matrix()
    b.ball((0, -0.45, 0.06), 0.52, 'ari_sari', sub=2, amp=0.18, freq=4.5, C=lambda d: mixc((0.75, 0.6, 0.45), WHITE, smooth(-0.4, 0.8, d.z)))
    b.ball((0, -1.05, 0.0), 0.36, 'siyah', sc=(1.05, 0.8, 0.95), sub=2)
    for sx in (-1, 1):
        b.ball((sx * 0.27, -1.16, 0.06), 0.17, 'siyah', sc=(0.6, 0.9, 1.2), sub=1)
        b.tube([(sx * 0.1, -1.3, 0.2), (sx * 0.24, -1.6, 0.36), (sx * 0.32, -1.78, 0.18)], 0.03, 3, 'siyah')
        b.ball((sx * 0.48, 0.2, -0.42), 0.17, 'sari_goz', sub=1)
        for k in range(3):
            y = -0.7 + 0.32 * k
            b.tube([(sx * 0.3, y, -0.3), (sx * 0.52, y + 0.05, -0.52), (sx * 0.46, y + 0.2, -0.86)], [0.06, 0.05, 0.03], 4, 'siyah')
        for (L, W, yaw, y) in ((1.75, 0.42, 0.42, -0.5), (1.2, 0.32, 0.85, -0.28)):
            b.blade(L, W, lambda u: 0.32 - 0.2 * u, 'ari_kanat', lambda u: math.sqrt(max(0.03, math.sin(math.pi * min(0.98, 0.06 + 0.86 * u)))), yaw=yaw if sx > 0 else math.pi - yaw, base=(sx * 0.2, y, 0.42), nu=5, nv=2,
                    C=lambda u, v: (0.72, 0.62, 0.5) if abs(v) < 0.1 else WHITE)
    b.build('ari', angle=60)
    done(1100, ao_dist=0.4, strength=0.5, ground=None)


# ----------------------------------------------------------------------------- uzak katman
def cit():
    """Uzak bahçe çiti: ≈125 m boyunda sivri tahtalar (biri kırık, biri yana yatmış), iki kuşak, dibinde dev bitkiler."""
    reset()
    view((0.2, -1.0, 0.12), 2.1)
    rnd = random.Random(71)
    b = B()

    def slab(x, w, z0, h, y=0.0, lean=0.0, broken=False, tone=1.0):
        t = 5
        top = [(-w / 2, h - w * 0.55), (0, h), (w / 2, h - w * 0.55)] if not broken else [(-w / 2, h * 0.62), (-w * 0.2, h * 0.70), (0.05 * w, h * 0.58), (w * 0.25, h * 0.66), (w / 2, h * 0.52)]
        pts = [(-w / 2, z0), (w / 2, z0), *[(px, pz) for px, pz in reversed(top)]]
        rot = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(lean, 4, 'Y')
        keep = b.mx
        b.mx = rot
        n = len(pts)
        col = lambda z: mulc(mixc((0.66, 0.74, 0.55), WHITE, smooth(0, 60, z)), tone)
        fr = [b.v((px, -t, pz), col(pz)) for px, pz in pts]
        bk = [b.v((px, t, pz), mulc(col(pz), 0.7)) for px, pz in pts]
        b.f(fr, 'beyaz_boya', True)
        b.f(bk, 'beyaz_boya', True)
        for i in range(n):
            b.f((fr[i], fr[(i + 1) % n], bk[(i + 1) % n], bk[i]), 'beyaz_boya', True)
        b.mx = keep
    for i in range(11):
        slab((i - 5) * 33 + rnd.uniform(-1.5, 1.5), 24, -8, 122 + rnd.uniform(-4, 4), y=-7, lean=0.085 if i == 7 else rnd.uniform(-0.012, 0.012), broken=(i == 3), tone=rnd.uniform(0.86, 1.0))
    for z in (34, 86):
        keep = b.mx
        b.mx = Matrix.Translation((0, 3, z))
        for (y0, y1) in ((-4, 4),):
            vs = [b.v((x, y, zz), 0.8) for x in (-178, 178) for y, zz in ((y0, -7), (y1, -7), (y1, 7), (y0, 7))]
            for k in range(4):
                b.f((vs[k], vs[(k + 1) % 4], vs[4 + (k + 1) % 4], vs[4 + k]), 'beyaz_boya', True)
        b.mx = keep
    # dipte otlar ve gülhatmiler
    for i in range(120):
        x = rnd.uniform(-185, 185)
        h = rnd.uniform(20, 52)
        yaw = rnd.choice((0, math.pi)) + rnd.uniform(-0.5, 0.5)
        b.blade(h, h * 0.05 + 0.8, lambda u, e=rnd.uniform(1.2, 1.5), k=rnd.uniform(0.3, 1.3): e - k * u * u, 'cim', lambda u: 1 - u ** 2 * 0.95, yaw=yaw, base=(x, -14 + rnd.uniform(-5, 5), -6), nu=4, nv=1, C=lambda u, v: mulc((0.8, 0.86, 0.7), 0.6 + 0.4 * u))
    for i in range(9):
        x = -165 + i * 41 + rnd.uniform(-10, 10)
        h = rnd.uniform(70, 112)
        slot = rnd.choice(('lale_pembe', 'lale_kirmizi', 'beyaz_tac', 'can'))
        b.tube([(x, -17, -5), (x + rnd.uniform(-4, 4), -17, h * 0.6), (x + rnd.uniform(-7, 7), -17, h)], [1.6, 1.2, 0.5], 4, 'sap')
        for k in range(10):
            z = h * (0.32 + 0.066 * k)
            r = lerp(8.5, 2.6, k / 9)
            sx = (-1) ** k
            b.mx = frame((x + sx * r * 0.5, -19, z), (sx * 0.4, -1, 0.15), k)
            c = b.v((0, 0, 0), 0.55)
            ring = [b.v((r * math.cos(TAU * j / 7), r * math.sin(TAU * j / 7), r * 0.35), 0.98 - 0.12 * (j % 2)) for j in range(7)]
            for j in range(7):
                b.f((c, ring[j], ring[(j + 1) % 7]), slot)
            b.mx = Matrix()
    b.build('cit', angle=30)
    done(3600, ao_dist=22, strength=0.7)


def ev():
    """Uzak kır evi silüeti (≈250 m): dik kiremit çatı, baca, çatı penceresi, ışıklı camlar, iki yanında ağaçlar."""
    reset()
    view((0.2, -1.0, 0.12), 2.1)
    rnd = random.Random(83)
    b = B()

    def cube(x0, x1, y0, y1, z0, z1, slot, c=1.0):
        vs = [b.v((x, y, z), c) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        for q in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
            b.f([vs[i] for i in q], slot, True)

    def roof(x0, x1, y0, y1, z0, h, slot='kiremit', over=9):
        ym = (y0 + y1) / 2
        n = 10
        for sy, ye in ((-1, y0 - over), (1, y1 + over)):
            b.grid(lambda u, v: Vector((lerp(x0 - over, x1 + over, v), lerp(ye, ym, u), lerp(z0 - over * 0.9, z0 + h, u) - 3.5 * math.sin(math.pi * u) + (2.0 if round(u * n) % 2 else 0))), n, 8, slot, C=lambda u, v: 1.0 if round(u * n) % 2 else 0.78)
        for x in (x0, x1):
            b.f([b.v((x, y0, z0), 0.92), b.v((x, y1, z0), 0.92), b.v((x, ym, z0 + h - 2), 1.0)], 'beyaz_boya', True)
    cube(-85, 65, -35, 35, -10, 72, 'beyaz_boya', 0.95)
    roof(-85, 65, -35, 35, 72, 82)
    cube(65, 118, -22, 26, -10, 46, 'beyaz_boya', 0.88)
    roof(65, 118, -22, 26, 46, 48)
    cube(-62, -44, -4, 14, 100, 178, 'pismis', 0.9)
    cube(-65, -41, -7, 17, 172, 178, 'pismis', 0.75)
    # öne bakan çatı penceresi
    cube(-14, 16, -46, -8, 78, 106, 'beyaz_boya', 0.98)
    for sx in (-1, 1):
        b.f([b.v((1 + sx * 20, -50, 103), 0.8), b.v((1, -50, 124)), b.v((1, 6, 124)), b.v((1 + sx * 20, 6, 103), 0.8)], 'kiremit')
    b.f([b.v((-14, -46, 105)), b.v((16, -46, 105)), b.v((1, -46, 121))], 'beyaz_boya')
    wins = [(-62, 38, 9, 13, -35.6), (-30, 38, 9, 13, -35.6), (34, 38, 9, 13, -35.6), (1, 92, 7, 9, -46.6), (92, 26, 8, 10, -22.6)]
    for (x, z, w, h, y) in wins:
        cube(x - w - 2, x + w + 2, y - 0.6, y, z - h - 2, z + h + 2, 'ahsap', 0.8)
        cube(x - w, x + w, y - 1.0, y - 0.6, z - h, z + h, 'cam', 1.0)
        cube(x - 0.9, x + 0.9, y - 1.6, y - 1.0, z - h, z + h, 'ahsap', 0.8)
        cube(x - w, x + w, y - 1.6, y - 1.0, z - 0.9, z + 0.9, 'ahsap', 0.8)
    cube(-6, 14, -36.6, -35.6, -10, 42, 'boya', 0.9)
    # ağaçlar ve çalılar
    for (x, y, z, r) in [(-150, 20, 110, 58), (-190, 5, 70, 46), (-118, 30, 66, 38), (165, 18, 96, 52), (206, 0, 56, 40), (138, -8, 36, 28), (-245, 0, 34, 34), (255, 5, 30, 32), (-95, -40, 14, 20), (58, -42, 12, 18), (30, -44, 10, 14)]:
        for k in range(5 if r > 30 else 2):
            a = rnd.random() * TAU
            q = Vector((x + r * 0.5 * math.cos(a), y, z + r * 0.42 * math.sin(a)))
            b.ball(q, r * rnd.uniform(0.55, 0.75), 'yaprak' if k % 2 else 'yonca', sub=2 if r > 45 else 1, amp=0.4, freq=2.4, seed=int(x) + k, C=lambda d: mixc((0.45, 0.55, 0.45), WHITE, smooth(-0.6, 0.8, d.z)))
        b.tube([(x, y, -10), (x + 3, y, z)], [r * 0.14, r * 0.07], 6, 'dal')
    b.grid(lambda u, v: Vector((lerp(-330, 330, v), lerp(-70, 60, u), 14 * math.sin(math.pi * v) ** 0.6 * u - 14 + 5 * math.sin(v * 9))), 3, 18, 'cim', C=lambda u, v: (0.85, 0.9, 0.7))
    b.build('ev', angle=40)
    done(6500, ao_dist=30, strength=0.7)


def tarla():
    """Uzak dev çiçek tarlası (≈300 m şerit): sırt üstünde papatya, gelincik, lale başları ve uzun otlar."""
    reset()
    view((0.2, -1.0, 0.2), 2.1)
    rnd = random.Random(97)
    b = B()

    def hill(x, y):
        return 16 * math.exp(-(x / 105) ** 2) + 5 * math.sin(x * 0.045 + 1) + y * 0.10 - 4
    b.grid(lambda u, v: Vector((lerp(-170, 170, v), lerp(-55, 45, u), hill(lerp(-170, 170, v), lerp(-55, 45, u)) - (14 if u < 0.01 or v in (0, 1) else 0))), 6, 26, 'cim', C=lambda u, v: mulc((0.70, 0.80, 0.55), 0.75 + 0.25 * u))
    for i in range(330):
        x, y = rnd.uniform(-165, 165), rnd.uniform(-52, 40)
        h = rnd.uniform(12, 30)
        b.blade(h, 0.9, lambda u, e=rnd.uniform(1.2, 1.5), k=rnd.uniform(0.2, 1.2): e - k * u * u, 'cim', lambda u: 1 - u ** 2 * 0.95, yaw=rnd.choice((0, math.pi)) + rnd.uniform(-0.5, 0.5), base=(x, y, hill(x, y) - 1), nu=3, nv=1, C=lambda u, v: mulc(WHITE, 0.6 + 0.4 * u))
    kinds = [('beyaz_tac', 9, 1.0), ('gelincik', 5, 1.5), ('lale_pembe', 6, 1.6), ('lale_sari', 6, 1.6), ('can', 7, 1.2), ('beyaz_tac', 9, 1.0)]
    for i in range(150):
        x, y = rnd.uniform(-160, 160), rnd.uniform(-50, 38)
        slot, m, cup = rnd.choice(kinds)
        h = rnd.uniform(20, 46)
        r = rnd.uniform(4.5, 8.0) * (0.8 if cup > 1.4 else 1.0)
        z = hill(x, y)
        top = Vector((x + rnd.uniform(-4, 4), y, z + h))
        b.tube([(x, y, z - 1), top], [0.75, 0.5], 3, 'sap', cap=False)
        a, t = rnd.random() * TAU, rnd.uniform(0.2, 0.8)
        b.mx = frame(top, (math.cos(a) * t, math.sin(a) * t - 0.35, 0.8), rnd.random())
        c = b.v((0, 0, 0), 0.6)
        up = {1.0: 0.15, 1.2: 0.5, 1.5: 0.5, 1.6: 1.1}[cup] * r
        for k in range(m):
            a0, a1, am = TAU * k / m, TAU * (k + 0.86) / m, TAU * (k + 0.43) / m
            b.f((c, b.v((0.72 * r * math.cos(a0), 0.72 * r * math.sin(a0), up * 0.7), 0.86), b.v((r * math.cos(am), r * math.sin(am), up)), b.v((0.72 * r * math.cos(a1), 0.72 * r * math.sin(a1), up * 0.7), 0.86)), slot)
        if cup < 1.4:
            b.lathe([(r * 0.3, 0.1), (r * 0.22, r * 0.18), (0, r * 0.24)], 6, 'sari_goz', solid=False)
        b.mx = Matrix()
    b.build('tarla')
    done(7500, ao_dist=8, strength=0.4)

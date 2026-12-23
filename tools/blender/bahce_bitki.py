"""Dev Bahçe bitkileri: papatya, lale, gelincik, karahindiba, çançiçeği, çim, yonca, mantar.

Çiçek ve yaprak yüzeyleri tek katlıdır (oyunda DoubleSide + ışık geçiren malzeme). Uzak kopyalar için `_uzak`
betikleri aynı bitkiyi az bölmeyle kurar (Decimate ince yaprakları parçalar)."""
from bahce_ortak import *  # noqa: F403
from bahce_ortak import fbm  # noqa: F401

STEM_LO = (0.55, 0.62, 0.42)


def _stem(b, pts, r0, r1, sides=8, slot='sap', red=0.0):
    """Sap: dibi koyu, ışık alan ucu açık; red > 0 ise dibe doğru kızarır."""
    def C(u, a):
        c = mixc(STEM_LO, WHITE, smooth(0.0, 0.7, u))
        if red:
            c = mixc(c, (1.0, 0.55, 0.45), red * (1 - u))
        return mulc(c, 0.92 + 0.08 * math.cos(3 * a))
    return b.tube(pts, lambda u: lerp(r0, r1, u) * (1 + 0.9 * max(0, 0.12 - u) / 0.12 * 0.5), sides, slot, C=C)


def _spoon(b, yaw, L, W, e0, e1, slot='yaprak', nu=7, nv=4, base=(0, 0, 0), waist=0.35, vein=0.05):
    """Dip rozeti yaprağı: kaşık biçimli, orta damarlı, kenarı hafif dalgalı."""
    ph = yaw * 3.1

    def width(u):
        w = lerp(waist, 1.0, smooth(0.15, 0.62, u))
        return max(0.03, w * math.sqrt(max(0.0, 1 - max(0.0, (u - 0.62) / 0.38) ** 2)))

    def C(u, v):
        rib = 1 - abs(v)
        c = mixc((0.62, 0.70, 0.5), WHITE, smooth(0.05, 0.6, u))
        c = mulc(c, 0.84 + 0.16 * abs(math.sin((u * 6.5 + abs(v) * 1.2) * math.pi)))
        return mixc(c, (1.0, 1.0, 0.86), 0.7 * smooth(0.8, 1.0, rib))
    return b.blade(L, W, lambda u: lerp(e0, e1, u), slot, width, yaw=yaw, base=base, nu=nu, nv=nv, cup=0.22, C=C,
                   ridge=lambda u, v: -vein * L * 0.3 * (1 - abs(v)) + 0.035 * W * math.sin(u * 17 + ph) * abs(v))


# ----------------------------------------------------------------------------- papatya
def _daisy_head(b, R, rnd, hi):
    """Papatya başı (yerel Z = baktığı yön): iki sıra oluklu beyaz taç yaprak, tepecikli sarı göbek, yeşil çanak."""
    n = 21 if hi else 15
    nu, nv = (5, 4) if hi else (3, 2)

    def width(u):
        return lerp(0.34, 1.0, smooth(0.0, 0.55, u)) * (1.0 if u < 0.8 else math.sqrt(max(0.0, 1 - ((u - 0.8) / 0.215) ** 2)))

    for ring in range(2 if hi else 1):
        for i in range(n):
            yaw = TAU * (i + 0.5 * ring) / n + rnd.uniform(-0.05, 0.05)
            L = R * rnd.uniform(0.9, 1.04) * (0.78 if hi else 0.80)
            e0 = rnd.uniform(0.18, 0.34) + (0.16 if ring else 0.0)
            e1 = e0 - rnd.uniform(0.45, 0.8)
            tone = rnd.uniform(0.94, 1.0) * (0.95 if ring == 0 else 1.0)
            pink = 0.14 if rnd.random() < 0.6 else 0.05

            def C(u, v, tone=tone, pink=pink):
                c = mixc((0.80, 0.86, 0.60), WHITE, smooth(0.0, 0.35, u))
                c = mixc(c, (1.0, 0.72, 0.80), pink * 3 * smooth(0.75, 1.0, u))
                return mulc(c, tone * (0.90 + 0.10 * abs(math.cos(v * math.pi))))
            b.blade(L, R * (0.118 if hi else 0.165), lambda u, e0=e0, e1=e1: lerp(e0, e1, u), 'beyaz_tac', width, yaw=yaw,
                    base=(math.cos(yaw) * R * 0.2, math.sin(yaw) * R * 0.2, 0.04 * R * ring), nu=nu - (0 if ring or not hi else 1), nv=nv if ring else 2, cup=-0.12, C=C,
                    ridge=(lambda u, v: 0.018 * R * math.cos(v * TAU) * smooth(0, 0.3, u)) if hi and ring else None, twist=rnd.uniform(-0.12, 0.12))
    # göbek: kubbe + altın sarmal çiçekçikler
    rc = R * 0.30
    prof = [(rc * 0.9, -0.02 * R), (rc, 0.06 * R), (rc * 0.86, 0.155 * R), (rc * 0.55, 0.215 * R), (0, 0.235 * R)]
    b.lathe(prof, 18 if hi else 10, 'sari_goz', C=lambda i, a, r, z: mixc((0.86, 0.55, 0.30), (1.0, 0.88, 0.6), i / 4))
    if hi:
        for i in range(1, 96):
            q = math.sqrt(i / 96)
            a = i * 2.399963
            r = rc * 0.97 * q
            z = R * (0.235 - 0.175 * q ** 2.6)
            s = R * 0.030 * (0.75 + 0.5 * q)
            c = mixc((1.0, 0.95, 0.72), (1.0, 0.80, 0.42), q)
            top = b.v((r * math.cos(a) * 1.05, r * math.sin(a) * 1.05, z + s * 1.5), c)
            ring = [b.v((r * math.cos(a) + s * math.cos(a + k * TAU / 4), r * math.sin(a) + s * math.sin(a + k * TAU / 4), z - s * 0.2), mulc(c, 0.62)) for k in range(4)]
            for k in range(4):
                b.f((ring[k], ring[(k + 1) % 4], top), 'sari_goz', True)
    # çanak
    b.lathe([(R * 0.05, -0.22 * R), (R * 0.17, -0.17 * R), (R * 0.27, -0.06 * R), (R * 0.31, 0.02 * R)], 12 if hi else 8, 'yaprak',
            C=lambda i, a, r, z: mulc((0.8, 0.86, 0.7), 0.8 + 0.2 * math.cos(6 * a)))


def papatya(hi=True):
    """≈15 m papatya öbeği: üç açık çiçek, bir tomurcuk, dipte kaşık yapraklar."""
    reset()
    view()
    rnd = random.Random(5)
    b = B()
    for (x, y, tx, ty, h, R, lean, az) in [(-0.4, 0.2, -1.6, 0.5, 15.2, 3.5, 0.62, 3.6), (0.9, -0.3, 2.6, -1.5, 11.6, 3.1, 0.75, 5.35),
                                           (0.2, 0.8, 0.9, 3.4, 8.4, 2.5, 0.85, 1.3)]:
        top = Vector((tx, ty, h))
        d = Vector((math.cos(az) * math.sin(lean), math.sin(az) * math.sin(lean), math.cos(lean)))
        pts = catmull([(x, y, -0.8), (x + 0.1, y, h * 0.3), (lerp(x, tx, 0.75) - d.x * 0.5, lerp(y, ty, 0.75) - d.y * 0.5, h * 0.8), top - d * 0.22 * R], 4 if hi else 2)
        _stem(b, pts, 0.27, 0.2, sides=8 if hi else 5)
        b.mx = frame(top, d, rnd.random() * 6)
        _daisy_head(b, R, rnd, hi)
        b.mx = Matrix()
    if hi:  # tomurcuk
        pts = catmull([(-0.6, -0.5, -0.6), (-1.0, -0.9, 2.6), (-1.7, -1.9, 5.6)], 4)
        _stem(b, pts, 0.2, 0.15, sides=6)
        b.mx = frame(pts[-1], (-0.3, -0.4, 1))
        b.lathe([(0.1, -0.1), (0.62, 0.25), (0.78, 0.75), (0.6, 1.15), (0, 1.3)], 12, 'yaprak', C=lambda i, a, r, z: mulc(WHITE, 0.75 + 0.25 * abs(math.cos(4 * a))))
        for i in range(9):
            a = TAU * i / 9
            b.blade(1.1, 0.24, lambda u: lerp(1.35, 1.75, u), 'beyaz_tac', lambda u: math.sqrt(max(0.02, 1 - (u - 0.4) ** 2 / 0.4)), yaw=a, base=(0.45 * math.cos(a), 0.45 * math.sin(a), 0.75), nu=3, nv=1)
        b.mx = Matrix()
    n = 8 if hi else 5
    for i in range(n):
        yaw = TAU * i / n + rnd.uniform(-0.25, 0.25)
        cen, nor = _spoon(b, yaw, rnd.uniform(3.8, 5.6), rnd.uniform(0.85, 1.1), rnd.uniform(0.75, 1.05), rnd.uniform(-0.45, -0.1), nu=7 if hi else 3, nv=4 if hi else 2,
                          base=(0.25 * math.cos(yaw), 0.25 * math.sin(yaw), -0.4))
        if hi and i % 3 == 0:
            p = cen[4] + nor[4] * 0.2
            b.drop(p, 0.26)
    b.build('papatya')
    done(7000 if hi else 1300, ao_dist=2.2)


# ----------------------------------------------------------------------------- lale
def _tulip(b, x, y, tx, ty, h, R, slot, edge, rnd, hi):
    top = Vector((tx, ty, h))
    d = Vector((tx - x, ty - y, h * 1.4)).normalized()
    pts = catmull([(x, y, -0.8), (lerp(x, tx, 0.35), lerp(y, ty, 0.35), h * 0.45), top], 6 if hi else 3)
    _stem(b, pts, 0.36, 0.28, sides=8 if hi else 5)
    b.mx = frame(top, d, rnd.random() * 6)
    H = R * 2.35

    def width(u):
        return max(0.03, (0.35 + 0.65 * smooth(0.0, 0.42, u)) * (1.0 if u < 0.55 else math.cos((u - 0.55) / 0.45 * math.pi / 2) ** 0.62))

    for ring in range(2):
        for i in range(3):
            yaw = TAU * (i + 0.5 * ring) / 3
            k = 0.93 if ring else 1.0
            op = rnd.uniform(-0.05, 0.12)

            def el(u, op=op):  # dipte yatık başlar, dik çıkar, uçta hafif dışa döner
                return lerp(0.15, 1.72, smooth(0.0, 0.34, u)) - (0.42 + op) * smooth(0.55, 1.0, u)

            def C(u, v):
                c = mixc((1.0, 0.92, 0.45), (0.86, 0.78, 0.80), smooth(0.0, 0.22, u))   # dipte sarı leke
                c = mixc(c, WHITE, smooth(0.25, 0.8, u))
                c = mixc(c, edge, 0.75 * smooth(0.70, 1.0, max(abs(v) * smooth(0.2, 0.5, u), smooth(0.86, 1.02, u))))
                return mulc(c, 0.90 + 0.10 * math.cos(v * 9) - 0.10 * (1 - smooth(0, 0.16, abs(v))))
            b.blade(H * 1.18, R * 0.80 * k, el, slot, width, yaw=yaw, base=(0.12 * R * k * math.cos(yaw), 0.12 * R * k * math.sin(yaw), 0), nu=8 if hi else 4, nv=6 if hi else 2,
                    cup=lambda u: 0.62 - 0.25 * u, C=C, ridge=lambda u, v: -0.05 * R * (1 - smooth(0, 0.22, abs(v))) * smooth(0.1, 0.4, u) if hi else 0.0)
    if hi:  # dişi organ ve ercikler
        b.lathe([(0.14 * R, 0.05), (0.15 * R, 0.85 * R), (0.24 * R, 0.98 * R), (0, 1.08 * R)], 7, 'lale_sari', C=lambda i, a, r, z: (0.72, 0.9, 0.5))
        for i in range(6):
            a = TAU * i / 6
            b.tube([(0.2 * R * math.cos(a), 0.2 * R * math.sin(a), 0.1), (0.42 * R * math.cos(a), 0.42 * R * math.sin(a), 0.75 * R), (0.44 * R * math.cos(a), 0.44 * R * math.sin(a), 1.12 * R)],
                   [0.03 * R, 0.03 * R, 0.07 * R], 4, 'siyah')
    b.mx = Matrix()


def lale(hi=True):
    """≈16 m üç lale (kırmızı-sarı kenar, pembe, sarı) ve geniş, oluklu, kıvrık kılıç yapraklar."""
    reset()
    view()
    rnd = random.Random(12)
    b = B()
    _tulip(b, 0, 0, 0.5, 0.6, 15.6, 2.25, 'lale_kirmizi', (1.0, 1.0, 1.0), rnd, hi)
    _tulip(b, 1.5, -0.7, 4.0, -1.7, 12.4, 2.05, 'lale_pembe', (1.0, 1.0, 1.0), rnd, hi)
    _tulip(b, -1.3, 0.9, -3.4, 1.6, 10.4, 1.9, 'lale_sari', (1.0, 0.72, 0.45), rnd, hi)

    def width(u):
        return max(0.02, (0.45 + 0.55 * smooth(0, 0.35, u)) * max(0.0, 1 - u ** 2.6))
    leaves = [(0.2, 9.5, 1.15), (1.35, 7.5, 0.95), (2.5, 10.2, 1.2), (3.6, 8.2, 1.0), (4.55, 9.0, 1.1), (5.6, 7.0, 0.95)]
    for (yaw, L, W) in leaves if hi else leaves[::2]:
        e0 = rnd.uniform(1.25, 1.42)
        e1 = rnd.uniform(-0.5, 0.35)

        def C(u, v):
            c = mixc((0.52, 0.62, 0.50), WHITE, smooth(0.0, 0.6, u))
            return mulc(c, 0.90 + 0.10 * math.cos(v * 14) - 0.08 * (1 - smooth(0, 0.2, abs(v))))
        cen, nor = b.blade(L, W, lambda u, e0=e0, e1=e1: lerp(e0, e1, u ** 1.8), 'yaprak', width, yaw=yaw, base=(0.5 * math.cos(yaw), 0.5 * math.sin(yaw), -0.6),
                           nu=9 if hi else 5, nv=4 if hi else 2, cup=lambda u: 0.75 - 0.5 * u, C=C, twist=rnd.uniform(-0.6, 0.6), lean=rnd.uniform(-0.08, 0.08))
        if hi and W > 1.05:
            b.drop(cen[6] + nor[6] * 0.22, 0.24)
    b.build('lale')
    done(4200 if hi else 900, ao_dist=2.2)


# ----------------------------------------------------------------------------- gelincik
def _poppy(b, top, d, R, rnd, hi):
    b.mx = frame(top, d, rnd.random() * 6)
    nu, nv = (6, 8) if hi else (3, 4)
    for ring in range(2):
        for i in range(2):
            yaw = math.pi * i + (math.pi / 2 if ring else 0)
            sd = rnd.random() * 50
            half = 1.02 if ring else 1.12     # taç yaprağının yarım açısı
            k = 1.0 if ring else 1.1

            def P(u, v, yaw=yaw, sd=sd, k=k):
                w = (0.5 - v) * 2
                a = yaw + w * half
                r = R * k * u ** 0.85 * (1 - 0.18 * w ** 4)
                r *= 1 + 0.06 * u * math.sin(w * 13 + sd)
                z = R * (0.52 * (u ** 1.5) - 0.20 * u ** 4 + (0.06 if ring else 0.0) * u)
                z += R * 0.075 * u * math.sin(w * 9 + sd) * smooth(0.3, 1.0, u) + R * 0.05 * u * noise.noise(Vector((w * 3, u * 3, sd)))
                return Vector((math.cos(a) * r, math.sin(a) * r, z))

            def C(u, v, sd=sd):
                w = v * 2 - 1
                if u < 0.05:
                    return (0.12, 0.10, 0.16)
                c = mixc((0.10, 0.08, 0.16), (0.88, 0.80, 0.85), smooth(0.20, 0.36, u + 0.05 * math.sin(w * 6)))
                return mulc(mixc(c, WHITE, smooth(0.35, 0.9, u)), 0.90 + 0.10 * math.sin(w * 26 + sd))
            b.grid(P, nu, nv, 'gelincik', C=C)
    # tohum başı ve ercik halkası
    b.lathe([(0.10 * R, 0.0), (0.16 * R, 0.14 * R), (0.17 * R, 0.24 * R), (0.20 * R, 0.27 * R), (0, 0.31 * R)], 10 if hi else 6, 'yaprak',
            C=lambda i, a, r, z: (0.62, 0.66, 0.5) if i > 2 else (0.8, 0.9, 0.7))
    if hi:
        for i in range(26):
            a = i * 2.39996
            q = 0.24 + 0.16 * (i % 5) / 4
            p = Vector((math.cos(a) * q * R, math.sin(a) * q * R, R * (0.24 + 0.05 * (i % 3))))
            b.tube([(math.cos(a) * 0.13 * R, math.sin(a) * 0.13 * R, 0.06 * R), p], [0.007 * R, 0.007 * R], 3, 'siyah', cap=False)
            b.ball(p, 0.032 * R, 'siyah', sc=(1, 1, 1.4), sub=0)
    b.mx = Matrix()


def gelincik(hi=True):
    """≈13 m gelincik öbeği: iki açık ipek çiçek, boynu bükük tomurcuk, tohum kapsülü, tırtıklı yapraklar."""
    reset()
    view()
    rnd = random.Random(31)
    b = B()
    for (x, y, tx, ty, h, R, tilt, az) in [(0.2, 0, 1.0, -1.0, 13.4, 3.2, 0.7, 5.0), (-0.6, 0.3, -3.6, 0.6, 9.8, 2.7, 0.65, 3.4)]:
        d = Vector((math.cos(az) * math.sin(tilt), math.sin(az) * math.sin(tilt), math.cos(tilt)))
        top = Vector((tx, ty, h))
        pts = catmull([(x, y, -0.7), (x * 1.5, y + 0.4, h * 0.4), (lerp(x, tx, 0.9), lerp(y, ty, 0.7), h * 0.82), top], 5 if hi else 2)
        _stem(b, pts, 0.2, 0.13, sides=6 if hi else 4, red=0.35)
        _poppy(b, top, d, R, rnd, hi)
    if hi:
        # sarkık tomurcuk
        pts = catmull([(0.6, 0.4, -0.5), (1.4, 1.5, 4.5), (2.4, 2.9, 8.2), (3.3, 3.8, 8.5), (3.7, 4.2, 7.5)], 5)
        _stem(b, pts, 0.17, 0.12, sides=6, red=0.4)
        b.mx = frame(pts[-1], (0.15, 0.2, -1))
        b.lathe([(0.12, 0), (0.55, 0.3), (0.72, 0.95), (0.55, 1.7), (0, 2.05)], 10, 'yaprak', C=lambda i, a, r, z: mulc((0.85, 0.92, 0.75), 0.75 + 0.25 * abs(math.cos(a))))
        b.blade(1.5, 0.16, lambda u: 1.35, 'gelincik', lambda u: math.sin(math.pi * (0.1 + 0.85 * u)), yaw=0.0, base=(0.6, 0, 0.35), nu=3, nv=1)
        b.mx = Matrix()
        # tohum kapsülü
        pts = catmull([(-0.2, -0.4, -0.5), (-0.6, -1.4, 3.6), (-0.7, -2.2, 7.4)], 4)
        _stem(b, pts, 0.16, 0.12, sides=6)
        b.mx = frame(pts[-1], (0, -0.15, 1))
        b.lathe([(0.14, 0), (0.42, 0.35), (0.62, 1.0), (0.5, 1.5), (0.44, 1.55), (0.78, 1.62), (0.7, 1.78), (0, 1.9)], 12, 'sap',
                C=lambda i, a, r, z: mulc((1.0, 0.92, 0.74), (0.72 + 0.28 * abs(math.cos(6 * a))) if i > 4 else 0.9))
        b.mx = Matrix()
    # parçalı yapraklar: orta damardan çıkan ikişer dar lob
    n = 7 if hi else 4
    for i in range(n):
        yaw = TAU * i / n + rnd.uniform(-0.3, 0.3)
        L = rnd.uniform(3.6, 5.4)
        e0, e1 = rnd.uniform(0.95, 1.2), rnd.uniform(-0.55, -0.1)
        lob = 4 if hi else 0
        cen, nor = b.blade(L, 0.3 if hi else 0.9, lambda u: lerp(e0, e1, u), 'yaprak', lambda u: max(0.05, 1 - u ** 2), yaw=yaw, base=(0.2 * math.cos(yaw), 0.2 * math.sin(yaw), -0.4), nu=6 if hi else 3, nv=2, cup=0.2,
                           C=lambda u, v: mixc((0.55, 0.66, 0.48), WHITE, smooth(0, 0.6, u)))
        for k in range(lob):
            u = 0.30 + 0.17 * k
            c = cen[min(6, round(u * 6))]
            for sd in (-1, 1):
                b.blade(L * (0.30 - 0.045 * k), 0.17, lambda t, u=u: lerp(e0, e1, u) * 0.6 - 0.2 * t, 'yaprak', lambda t: max(0.04, 1 - t ** 1.6), yaw=yaw + sd * 0.85, base=c, nu=3, nv=2, cup=0.25,
                        C=lambda t, v: mulc(WHITE, lerp(0.75, 1.0, t)))
    b.build('gelincik')
    done(4600 if hi else 900, ao_dist=2.0)


# ----------------------------------------------------------------------------- karahindiba (tohum topu)
def karahindiba():
    """≈14 m karahindiba: güneşte parlayan tohum topu (bir yanından birkaç tohum kopmuş), tırtıklı dip yaprakları."""
    reset()
    view()
    rnd = random.Random(8)
    b = B()
    top = Vector((0.5, -0.4, 12.0))
    pts = catmull([(0, 0, -0.7), (-0.3, 0.1, 5.0), top], 6)
    _stem(b, pts, 0.3, 0.21, sides=8, red=0.45)
    R = 3.0
    b.ball(top + Vector((0, 0, 0.2)), 0.5, 'tohum', sub=1, C=lambda d: (0.72, 0.66, 0.5))
    for i in range(7):
        a = TAU * i / 7
        b.blade(1.2, 0.16, lambda u: lerp(-0.2, -1.4, u), 'yaprak', lambda u: 1 - u * 0.9, yaw=a, base=top + Vector((0.3 * math.cos(a), 0.3 * math.sin(a), 0)), nu=3, nv=1)
    N = 92
    for i in range(N):
        z = 1 - 2 * (i + 0.5) / N
        a = i * 2.399963
        q = math.sqrt(1 - z * z)
        d = Vector((q * math.cos(a), q * math.sin(a), z))
        if d.z < -0.86 or (d.x > 0.62 and d.z > 0.2 and rnd.random() < 0.75):
            continue
        b.mx = frame(top + Vector((0, 0, 0.2)), d, rnd.random() * 6)
        r = R * rnd.uniform(0.95, 1.03)
        # tohum tanesi + ince sap (üç kenarlı) + ışınsal tüy şemsiyesi
        b.tube([(0, 0, 0.45), (0, 0, 0.95)], [0.03, 0.075], 3, 'dal', cap=False, solid=False)
        b.tube([(0, 0, 0.95), (0, 0, r * 0.78)], [0.022, 0.016], 3, 'tohum', cap=False, solid=False, C=lambda u, a: (0.82, 0.76, 0.6))
        c = b.v((0, 0, r * 0.78), (0.8, 0.76, 0.64))
        m = 9
        for k in range(m):
            aa = TAU * k / m
            w = 0.055
            rr = R * 0.34
            zz = r * 0.78 + R * 0.24
            b.f((c, b.v((rr * math.cos(aa - w), rr * math.sin(aa - w), zz)), b.v((rr * math.cos(aa + w), rr * math.sin(aa + w), zz))), 'tohum')
        b.mx = Matrix()
    # tırtıklı yapraklar
    for i in range(8):
        yaw = TAU * i / 8 + rnd.uniform(-0.2, 0.2)
        e0, e1 = rnd.uniform(0.55, 0.95), rnd.uniform(-0.5, -0.15)

        def width(u):
            t = (u * 5.0) % 1.0
            return max(0.04, (0.28 + 0.72 * u) * (0.35 + 0.65 * t) * (1 - smooth(0.88, 1.0, u)))
        b.blade(rnd.uniform(5.0, 6.8), 1.25, lambda u: lerp(e0, e1, u), 'yaprak', width, yaw=yaw, base=(0, 0, -0.3), nu=20, nv=2, cup=0.18,
                C=lambda u, v: mixc(mixc((0.58, 0.66, 0.48), WHITE, smooth(0, 0.6, u)), (1.0, 0.95, 0.85), 0.6 * (1 - abs(v))), ridge=lambda u, v: -0.10 * (1 - abs(v)))
    b.build('karahindiba')
    done(5200, ao_dist=1.6, strength=0.5)


# ----------------------------------------------------------------------------- çançiçeği
def cancicegi():
    """≈11 m mor çançiçeği: yay gibi eğilen iki sap, sarkan çanlar, şerit yapraklar."""
    reset()
    view()
    rnd = random.Random(44)
    b = B()
    for (yaw, h, reach, n) in [(0.3, 11.0, 5.2, 8), (3.7, 8.6, 4.6, 7)]:
        d = Vector((math.cos(yaw), math.sin(yaw), 0))
        s = Vector((-d.y, d.x, 0))
        pts = catmull([(0, 0, -0.6), d * reach * 0.12 + Vector((0, 0, h * 0.55)), d * reach * 0.5 + Vector((0, 0, h)), d * reach + Vector((0, 0, h * 0.86))], 7)
        _stem(b, pts, 0.23, 0.08, sides=6)
        for i in range(n):
            t = 0.42 + 0.58 * i / (n - 1)
            p = pts[round(t * (len(pts) - 1))]
            sd = -1 if i % 2 else 1
            k = lerp(1.15, 0.55, i / (n - 1))
            q = p + s * sd * 0.7 * k + Vector((0, 0, -0.55 * k)) + d * 0.2
            b.tube(bez(p, p + s * sd * 0.55 * k + Vector((0, 0, 0.25)), q, 3), 0.06, 4, 'sap', cap=False)
            b.mx = frame(q, Vector((d.x * 0.25, d.y * 0.25, -1)) + s * sd * 0.28, rnd.random())
            b.lathe([(0.12 * k, -0.05), (0.42 * k, 0.12 * k), (0.62 * k, 0.6 * k), (0.66 * k, 1.15 * k), (0.86 * k, 1.6 * k), (1.18 * k, 1.85 * k)], 12, 'can', solid=False,
                    rfn=lambda i, a: 1 + (0.16 * math.cos(6 * a) if i == 5 else 0.05 * math.cos(6 * a) if i == 4 else 0.0),
                    C=lambda i, a, r, z: mulc(mixc((0.62, 0.55, 0.86), WHITE, i / 5), 0.88 + 0.12 * math.cos(6 * a)))
            b.lathe([(0.2 * k, -0.22 * k), (0.3 * k, -0.02), (0.44 * k, 0.2 * k)], 6, 'sap')
            b.tube([(0, 0, 0.2 * k), (0, 0, 1.75 * k)], [0.05 * k, 0.09 * k], 4, 'sari_goz')
            b.mx = Matrix()
    for i in range(9):
        yaw = TAU * i / 9 + rnd.uniform(-0.3, 0.3)
        b.blade(rnd.uniform(5.5, 7.5), 0.42, lambda u, e=rnd.uniform(1.05, 1.35), f=rnd.uniform(-0.9, -0.2): lerp(e, f, u ** 1.5), 'yaprak', lambda u: max(0.03, 1 - u ** 3), yaw=yaw,
                base=(0.25 * math.cos(yaw), 0.25 * math.sin(yaw), -0.4), nu=7, nv=2, cup=0.5, C=lambda u, v: mixc((0.5, 0.6, 0.45), WHITE, smooth(0, 0.6, u)))
    b.build('cancicegi')
    done(3800, ao_dist=1.8)


# ----------------------------------------------------------------------------- çim
def cim(hi=True):
    """Çim tutamı: dipten açılan, V kesitli, ucu kıvrılan yapraklar (≈5-9 m); biri kırılıp devrilmiş, birinde çiy."""
    reset()
    view()
    rnd = random.Random(3)
    b = B()
    n = 9 if hi else 5
    for i in range(n):
        yaw = TAU * i / n + rnd.uniform(-0.4, 0.4)
        L = rnd.uniform(5.2, 9.2)
        e0 = rnd.uniform(1.25, 1.5)
        bend = rnd.uniform(0.5, 1.9)
        tone = rnd.uniform(0.84, 1.0)
        dry = 0.35 if rnd.random() < 0.25 else 0.0

        def C(u, v, tone=tone, dry=dry):
            c = mixc((0.42, 0.52, 0.38), WHITE, smooth(0.0, 0.55, u))
            c = mixc(c, (1.0, 0.86, 0.62), dry * smooth(0.6, 1.0, u))
            return mulc(c, tone * (1.0 if abs(v) > 0.4 else 0.86))
        r0 = rnd.uniform(0.1, 0.55)
        cen, nor = b.blade(L, rnd.uniform(0.26, 0.4), lambda u, e0=e0, bend=bend: e0 - bend * u ** 2.0, 'cim', lambda u: max(0.02, (0.7 + 0.3 * smooth(0, 0.3, u)) * (1 - u ** 2.4)), yaw=yaw,
                           base=(r0 * math.cos(yaw), r0 * math.sin(yaw), -0.6), nu=7 if hi else 5, nv=2, cup=0.55, C=C, twist=rnd.uniform(-0.9, 0.9), lean=rnd.uniform(-0.08, 0.08))
        if hi and i in (2, 6):
            b.drop(cen[-1] - Vector((0, 0, 0.05)), 0.2, sub=1)
            b.drop(cen[4] + nor[4] * 0.12, 0.13, sub=1)
    b.build('cim')
    done(620 if hi else 110, ao_dist=1.6, strength=0.5)


# ----------------------------------------------------------------------------- yonca
def _clover_leaf(b, p, d, R, rnd, hi, four=False):
    b.mx = frame(p, d, rnd.random() * 6)
    m = 4 if four else 3
    half = 0.82 if m == 3 else 0.70
    nu, nv = (5, 6) if hi else (3, 4)
    for i in range(m):
        yaw = TAU * i / m
        lift = rnd.uniform(0.05, 0.22)

        def P(u, v, yaw=yaw, lift=lift):
            w = (0.5 - v) * 2
            a = yaw + w * half
            r = R * u * (1 - 0.17 * math.exp(-(w / 0.22) ** 2) - 0.34 * abs(w) ** 5)
            z = R * (lift * u + 0.10 * u * abs(w) * 1.4 - 0.16 * u ** 3)      # orta damardan katlanır, ucu eğilir
            return Vector((math.cos(a) * r, math.sin(a) * r, z))

        def C(u, v):
            w = abs(v * 2 - 1)
            c = mixc((0.60, 0.72, 0.52), WHITE, smooth(0.0, 0.9, u))
            band = math.exp(-((u - 0.52 - 0.12 * (1 - w)) / 0.13) ** 2)   # açık hilal leke
            return mixc(mulc(c, 0.84 + 0.10 * w), (1.0, 1.0, 1.0), 0.85 * band)
        b.grid(P, nu, nv, 'yonca', C=C)
    b.mx = Matrix()


def yonca(hi=True):
    """≈3-6 m yonca kümesi: hilal lekeli üç yapraklar (biri dört yapraklı), yuvarlak çiçek başı, çiy damlaları."""
    reset()
    view((0.6, -1.0, 0.55))
    rnd = random.Random(19)
    b = B()
    items = [(0.3, 0.2, 5.6, 1.7), (2.1, 0.7, 4.3, 1.5), (-1.7, 1.2, 4.7, 1.55), (-1.5, -1.6, 3.5, 1.35), (1.3, -2.0, 3.2, 1.4), (3.2, -1.3, 2.6, 1.1), (-3.3, -0.2, 2.7, 1.15), (0.4, 2.8, 3.1, 1.3)]
    for i, (x, y, h, R) in enumerate(items if hi else items[:5]):
        d = Vector((x * 0.10 + rnd.uniform(-0.1, 0.1), y * 0.10 + rnd.uniform(-0.1, 0.1), 1)).normalized()
        p = Vector((x, y, h))
        pts = bez((x * 0.15, y * 0.15, -0.5), (x * 0.4, y * 0.4, h * 0.75), p, 6 if hi else 2)
        _stem(b, pts, 0.11, 0.075, sides=5 if hi else 3)
        _clover_leaf(b, p, d, R, rnd, hi, four=(i == 1))
        if hi and i in (0, 2, 4):
            a = rnd.random() * 6
            b.drop(p + Vector((math.cos(a) * R * 0.4, math.sin(a) * R * 0.4, 0.16 + R * 0.05)), 0.2 if i else 0.26)
    if hi:
        pts = catmull([(0.1, -0.2, -0.5), (0.7, -0.6, 3.5), (1.4, -0.4, 6.9)], 4)
        _stem(b, pts, 0.12, 0.1, sides=6)
        c = pts[-1] + Vector((0, 0, 0.55))
        for i in range(54):   # çiçek başı: dışa bakan ince taç yapraklar
            z = 1 - 1.75 * (i + 0.5) / 54
            a = i * 2.399963
            q = math.sqrt(max(0, 1 - z * z))
            d = Vector((q * math.cos(a), q * math.sin(a), z))
            up = (d + Vector((0, 0, 0.7))).normalized()
            s = d.cross(Vector((0, 0, 1))).normalized() if q > 0.05 else Vector((1, 0, 0))
            c0 = mixc((0.95, 0.62, 0.72), WHITE, smooth(-0.6, 0.5, z))
            b.f((b.v(c + d * 0.35 - s * 0.1, mulc(c0, 0.7)), b.v(c + d * 0.35 + s * 0.1, mulc(c0, 0.7)), b.v(c + d * 0.72 + up * 0.18 + s * 0.13, c0), b.v(c + d * 0.80 + up * 0.38, c0), b.v(c + d * 0.72 + up * 0.18 - s * 0.13, c0)), 'yonca_cicek')
    b.build('yonca')
    done(2600 if hi else 520, ao_dist=1.6, strength=0.55)


# ----------------------------------------------------------------------------- mantar
def _shroom(b, x, y, h, R, tilt, az, open_, rnd, sides):
    axis = Vector((math.cos(az) * math.sin(tilt), math.sin(az) * math.sin(tilt), math.cos(tilt)))
    base = Vector((x, y, -0.7))
    top = Vector((x, y, 0)) + Vector((axis.x * h * 0.8, axis.y * h * 0.8, h))
    pts = catmull([base, base + Vector((0, 0, 0.7 + h * 0.4)), top], 5)
    rs = R * 0.20
    b.tube(pts, lambda u: rs * (1.0 + 0.75 * math.exp(-((u - 0.10) / 0.10) ** 2) - 0.12 * u), sides // 2 + 2, 'mantar_sap', cap=False,
           C=lambda u, a: mulc(mixc((0.74, 0.66, 0.50), WHITE, smooth(0.08, 0.5, u)), 0.93 + 0.07 * math.cos(5 * a + u * 4)))
    b.mx = frame(top, (axis + Vector((0, 0, 0.6))).normalized(), rnd.random() * 6)
    H = R * lerp(0.95, 0.52, open_)
    dip = R * lerp(-0.28, 0.02, open_)
    # şapka: kenarda içe kıvrılır, alt yüzü lamelli
    cap = [(0, H), (R * 0.30, H * 0.95), (R * 0.58, H * 0.78), (R * 0.82, H * 0.48), (R * 0.96, H * 0.16), (R, dip * 0.6), (R * 0.965, dip - 0.05 * R)]
    b.lathe(cap, sides, 'sapka', C=lambda i, a, r, z: mulc(mixc((1.0, 0.84, 0.72), (0.80, 0.66, 0.66), smooth(0.3, 1.0, r / R)) if i < 5 else (0.95, 0.72, 0.5), 0.95 + 0.05 * math.cos(3 * a)))
    b.lathe([(R * 0.965, dip - 0.05 * R), (R * 0.62, dip + 0.10 * R), (R * 0.16, dip + 0.05 * R)], sides * 2, 'mantar_sap', solid=False,
            C=lambda i, a, r, z: mulc((1.0, 0.95, 0.84), 1.0 if round(a / TAU * sides * 2) % 2 else 0.66))
    # beyaz siğiller: yüzeye oturan düzensiz yassı parçalar
    n = 30
    for i in range(n):
        q = math.sqrt((i + 0.4) / n) * 0.93
        a = i * 2.399963 + rnd.uniform(-0.2, 0.2)
        r = R * q
        z = H * (1 - (r / R) ** 2 * 0.80) if q < 0.85 else H * 0.36
        k = [j for j in range(len(cap) - 1) if cap[j][0] <= r <= cap[j + 1][0]]
        j = k[0] if k else 4
        t = (r - cap[j][0]) / max(1e-4, cap[j + 1][0] - cap[j][0])
        z = lerp(cap[j][1], cap[j + 1][1], t)
        nrm = Vector((cap[j][1] - cap[j + 1][1], 0, cap[j + 1][0] - cap[j][0])).normalized()
        nrm = Vector((nrm.x * math.cos(a), nrm.x * math.sin(a), nrm.z))
        s = R * rnd.uniform(0.05, 0.10) * (1.1 - 0.35 * q)
        keep = b.mx.copy()
        b.mx = b.mx @ frame((r * math.cos(a), r * math.sin(a), z), nrm, rnd.random() * 6)
        jit = [rnd.uniform(0.75, 1.2) for _ in range(7)]
        b.lathe([(s, -0.25 * s), (s * 0.92, 0.32 * s), (s * 0.5, 0.55 * s), (0, 0.6 * s)], 7, 'benek', rfn=lambda i, a, jit=jit: jit[round(a / TAU * 7) % 7],
                C=lambda i, a, r, z: mulc(WHITE, 0.86 + 0.05 * i))
        b.mx = keep
    b.mx = Matrix()
    # etek (halka)
    q = pts[-3]
    b.mx = frame(q, pts[-2] - pts[-4], 0)
    b.lathe([(rs * 0.95, 0.22 * R), (rs * 1.5, 0.12 * R), (rs * 2.1, -0.06 * R), (rs * 2.25, -0.18 * R)], sides, 'mantar_sap', solid=False, rfn=lambda i, a: 1 + 0.05 * i * math.sin(9 * a) * 0.5,
            C=lambda i, a, r, z: mulc((1.0, 0.98, 0.90), 0.88 + 0.12 * math.cos(9 * a)))
    b.mx = Matrix()


def mantar():
    """≈9 m benekli mantar ailesi: açılmış büyük şapka, eğik orta boy, kapalı genç mantar; dipte yosun ve uğurböceği."""
    reset()
    view((0.6, -1.0, 0.18))
    rnd = random.Random(77)
    b = B()
    _shroom(b, 0, 0, 7.2, 4.1, 0.08, 1.0, 0.9, rnd, 28)
    _shroom(b, 4.2, -1.8, 4.3, 2.5, 0.22, 5.6, 0.55, rnd, 22)
    _shroom(b, -2.9, -2.3, 2.4, 1.35, 0.18, 4.0, 0.05, rnd, 18)
    for i in range(15):
        a = rnd.random() * TAU
        r = rnd.uniform(1.2, 4.2)
        b.ball((r * math.cos(a) + 0.6, r * math.sin(a) - 0.6, -0.1), rnd.uniform(0.4, 0.85), 'yaprak', sc=(1, 1, 0.55), sub=1, amp=0.35, freq=2.2, seed=i,
               C=lambda d: mulc((0.80, 0.86, 0.55), 0.6 + 0.4 * max(0, d.z)))
    from bahce_esya import ugurbocegi_at
    ugurbocegi_at(b, frame((1.05, -1.62, 7.2 + 1.86), (0.24, -0.38, 1), 0.7), 0.62)
    b.build('mantar', angle=45)
    done(7000, ao_dist=3.2, strength=0.8)

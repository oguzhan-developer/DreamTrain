"""Bulut Ovası adaları (models/bulut_{koy,degirmen,kanat,selale,su,adacik_a,adacik_b}.py).

Hepsi: çayırı raya (-Y) eğimli, kıyısından çim ve sarmaşık sarkan, altı katmanlı kayaya daralan ada. z = 0 ön kıyıya yakın.
Değirmen kanadı ve şelale suyu ayrı modeldir (oyunda döner / akar); orijinleri aşağıdaki HUB ve ada orijinidir.
"""
from bulut_ortak import *  # noqa: F401,F403

HUB = (0.0, -3.9, 14.2)     # değirmen kanat göbeği (Blender); oyunda [0, 14.2, 3.9]


def steps(b, top, pts, w=1.1, n=10, slot='tas'):
    """Yamaçta taş basamaklı patika: pts [(x, y)] kırık çizgisi."""
    seg = []
    tot = sum((V(pts[i + 1]) - V(pts[i])).length for i in range(len(pts) - 1))
    for i in range(n):
        s = tot * (i + 0.5) / n
        for k in range(len(pts) - 1):
            L = (V(pts[k + 1]) - V(pts[k])).length
            if s <= L:
                p = V(pts[k]).lerp(V(pts[k + 1]), s / L)
                d = V(pts[k + 1]) - V(pts[k])
                seg.append((p, math.atan2(d.y, d.x)))
                break
            s -= L
    for i, (p, a) in enumerate(seg):
        j = 0.85 + 0.3 * _h(i)
        b.box((p.x, p.y, top(p.x, p.y) + 0.02), (tot / n * 0.82, w * j, 0.24), slot, yaw=a + 0.12 * (_h(i + 9) - 0.5), col=0.86 + 0.14 * _h(i + 3), ch=0.05)


def _h(i):
    return random.Random(i * 7919).random()


def wall(b, top, pts, h=0.75, w=0.42, seed=0):
    """Kuru taş duvar: tek tek taşlar, üstünde kapak taşları."""
    r = random.Random(seed)
    for k in range(len(pts) - 1):
        A, C = V(pts[k]), V(pts[k + 1])
        L = (C - A).length
        yaw = math.atan2(C.y - A.y, C.x - A.x)
        n = max(1, int(L / 0.75))
        for i in range(n):
            p = A.lerp(C, (i + 0.5) / n)
            z = top(p.x, p.y)
            hh = h * r.uniform(0.92, 1.05)
            b.box((p.x, p.y, z + hh / 2 - 0.15), (L / n * 0.98, w * r.uniform(0.9, 1.08), hh + 0.3), 'tas' if r.random() < 0.7 else 'tas_koyu', yaw=yaw, col=r.uniform(0.84, 1.0), ch=0.05)


def koy():
    """Köy adası: yamaca dizilmiş beş ev, çan kulesi, taş patika, selviler, çiçekli ağaçlar, çamaşır ipi."""
    begin((0.25, -1.0, 0.24), 2.2)
    b = B()

    def top(x, y):
        z = 1.0 + 0.24 * (y + 11)
        # iki teras
        z = z * 0.45 + 0.55 * (1.0 + 1.9 * (smooth(-6.5, -4.5, y + 0.12 * x) + smooth(0.5, 2.6, y - 0.1 * x)) + 0.05 * (y + 11))
        return z - 0.9 * smooth(10, 15, abs(x)) - 1.2 * smooth(8, 12.5, y)

    rim = island(b, 14.0, 3, top, 13.0, n=52, rings=9, sq=0.86, lobes=[(-7, 1, 5.2, 9), (6.5, -1.5, 5.6, 11), (1, 5, 4.6, 8)], tip=(1.5, 1.0))
    vines(b, rim, 3, 34, 3.2)
    H = lambda x, y: V((x, y, top(x, y)))
    house(b, H(-5.6, -3.6), 0.18, 4.6, 3.8, 3.1, 1.7, 1, low=2.2)
    house(b, H(3.4, -3.4), -0.10, 4.0, 3.6, 5.5, 1.6, 2, low=2.2, two=True)
    house(b, H(8.6, -0.2), -0.45, 3.6, 3.4, 2.9, 1.5, 3, low=2.0, shut='yaprak')
    house(b, H(-1.8, 4.2), 0.06, 4.8, 4.0, 5.7, 1.9, 4, low=2.4, two=True)
    house(b, H(-8.3, 2.4), 0.4, 3.6, 3.4, 3.0, 1.5, 5, low=2.2, shut='yaprak')
    # çan kulesi: kare gövde, kemerli çan katı, mavi kubbe
    T = H(4.6, 4.6)
    b.box(T + V((0, 0, 3.9)), (2.6, 2.6, 9.4), 'siva', taper=0.10, ch=0.07)
    b.box(T + V((0, 0, 0.0)), (3.0, 3.0, 2.4), 'tas', ch=0.08)
    window(b, T + V((0, -1.24, 4.4)), 0, 0.6, 1.0, None, True, False)
    b.box(T + V((0, 0, 8.65)), (2.85, 2.85, 0.28), 'tas', ch=0.06)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box(T + V((sx * 0.92, sy * 0.92, 9.9)), (0.5, 0.5, 2.3), 'siva', ch=0.04)
    b.lathe(T + V((0, 0, 9.25)), [(0.50, 0.0), (0.44, 0.12), (0.30, 0.5), (0.2, 0.72), (0.05, 0.8)], 12, 'sari', 0.85)
    b.box(T + V((0, 0, 10.35)), (1.9, 0.12, 0.14), 'ahsap_koyu')
    b.box(T + V((0, 0, 11.1)), (2.75, 2.75, 0.3), 'tas', ch=0.06)
    b.lathe(T + V((0, 0, 11.2)), [(1.18, 0.0), (1.2, 0.4), (1.08, 0.9), (0.78, 1.35), (0.36, 1.62), (0.1, 1.72)], 16, 'mavi', lambda i, z: 0.85 + 0.15 * i / 5)
    b.tube([T + V((0, 0, 12.8)), T + V((0, 0, 13.9))], [0.07, 0.03], 6, 'sari')
    b.ico(T + V((0, 0, 13.2)), 0.17, 'sari', sub=1)
    # patika ve duvarlar
    steps(b, top, [(-1.2, -10.6), (-1.0, -7.0), (-0.9, -3.0), (0.6, 0.6), (1.6, 3.6)], 1.3, 22)
    steps(b, top, [(-0.9, -4.6), (-3.2, -6.2), (-5.0, -6.4)], 1.0, 7)
    wall(b, top, [(-10.8, -5.0), (-8.0, -7.4), (-4.6, -9.0), (-2.4, -9.8)], seed=1)
    wall(b, top, [(0.4, -9.8), (3.6, -9.2), (7.2, -7.6), (10.4, -4.6)], seed=2)
    # bitkiler
    for x, y, h, s in ((-10.6, -1.2, 6.8, 1), (-9.6, 0.3, 5.4, 2), (7.0, 3.6, 7.6, 3), (1.5, 7.4, 6.6, 4), (11.2, 1.6, 5.2, 5)):
        cypress(b, H(x, y), h, s)
    tree(b, H(7.6, -5.0), 4.8, 11, leaves=46)
    tree(b, H(-10.2, -4.0 + 0.2), 3.9, 12, leaves=36)
    tree(b, H(-5.4, 7.0), 5.4, 13, 'yaprak', 'yosun', leaves=36)
    for x, y, r, s, fl in ((-7.9, -6.4, 0.7, 1, 'cicek_koyu'), (1.2, -6.0, 0.6, 2, 'papatya'), (5.9, -6.9, 0.75, 3, 'sari'), (-3.2, -1.6, 0.6, 4, 'cicek_koyu'), (6.2, -1.0, 0.55, 5, None),
                           (-6.9, 0.4, 0.7, 6, 'papatya'), (1.9, 1.9, 0.6, 7, 'cicek_koyu')):
        bush(b, H(x, y), r, s, flower=fl)
    lantern_post(b, H(-2.2, -7.9), 2.2)
    lantern_post(b, H(1.0, -2.2), 2.2)
    # çamaşır ipi
    A, C = H(8.8, -4.2), H(11.6, -2.2)
    for p in (A, C):
        b.tube([p, p + V((0, 0, 2.0))], 0.05, 5, 'ahsap_koyu')
    rnd = random.Random(4)
    for i in range(6):
        p = (A + V((0, 0, 1.95))).lerp(C + V((0, 0, 1.95)), (i + 0.7) / 6.6)
        d = (C - A).normalized() * 0.2
        L = rnd.uniform(0.55, 0.95)
        b.two([p - d, p + d, p + d * 0.92 + V((0.05, -0.12, -L)), p - d * 0.92 + V((0.05, -0.14, -L * 0.96))], ('papatya', 'kumas_a', 'mavi', 'papatya', 'kumas_c', 'cicek')[i], 0.95)
    meadow(b, top, [(-4, -8), (5, -8), (9, -5.6), (-9, -3), (0.8, -8.6), (-6, -8)], 5, 95, 1.3)
    b.obj('koy')
    done(20000, 1.6, 0.8, lods=True)


def degirmen():
    """Değirmen adası: badanalı gövdeli yel değirmeni, buğday öbekleri, küçük kulübe, çit, saman."""
    begin((0.35, -1.0, 0.2), 2.2)
    b = B()

    def top(x, y):
        return 1.0 + 0.17 * (y + 8) + 2.2 * math.exp(-((x) ** 2 + (y - 0.6) ** 2) / 22) - 0.7 * smooth(7, 11, abs(x)) - 1.0 * smooth(5, 9, y)

    rim = island(b, 10.2, 8, top, 11.0, n=44, rings=8, sq=0.9, lobes=[(-4.5, 1, 3.9, 8), (4.6, -1, 4.2, 9.5)], tip=(-1.2, 0.5))
    vines(b, rim, 8, 26, 2.8)
    c = V((0, 0.6, top(0, 0.6)))
    zb = c.z
    hub = HUB[2] - zb
    # gövde: hafif iç bükey konik, taş etek, kat kuşağı
    b.lathe(c, [(3.35, -1.6, 'tas'), (3.25, 0.5, 'tas'), (3.12, 0.55, 'siva'), (2.75, 2.6), (2.45, 5.0), (2.26, 7.4), (2.2, hub - 1.6)], 26, 'siva',
            lambda i, z: 0.9 + 0.1 * smooth(0, 6, z), sm=True)
    b.lathe(c + V((0, 0, hub - 1.75)), [(2.2, 0.0), (2.46, 0.12), (2.46, 0.36), (2.2, 0.42)], 26, 'ahsap', sm=False, cap_top=False)
    # külah: ahşap şerit çatı
    b.lathe(c + V((0, 0, hub - 1.35)), [(2.56, 0.0), (2.42, 0.5), (1.95, 1.75), (1.2, 2.9), (0.45, 3.65), (0.08, 3.95)], 20, 'mavi', lambda i, z: 0.78 + 0.22 * i / 5, sm=False, rfn=lambda i, k: 1.03 if k % 2 else 0.98)
    b.ico(c + V((0, 0, hub + 2.72)), 0.2, 'sari', sub=1)
    # mil yuvası
    m = V((0, 0.6, HUB[2]))
    b.box(m + V((0, -2.35, 0)), (1.3, 1.7, 1.3), 'ahsap', ch=0.1)
    b.tube([m + V((0, -2.8, 0)), V(HUB) + V((0, -0.1, 0))], [0.3, 0.24], 10, 'ahsap_koyu')
    # balkon
    zbal = 5.0
    n = 16
    R0 = 2.45
    ring = lambda r, z: [b.v(c + V((r * math.cos(TAU * k / n), r * math.sin(TAU * k / n), z)), 0.95) for k in range(n)]
    b.grid([ring(R0 - 0.1, zbal), ring(R0 + 1.05, zbal), ring(R0 + 1.05, zbal + 0.14), ring(R0 - 0.1, zbal + 0.14)], 'ahsap', closed=True, sm=False)
    for k in range(n):
        a = TAU * k / n
        d = V((math.cos(a), math.sin(a), 0))
        p = c + d * (R0 + 0.95) + V((0, 0, zbal))
        b.box(p + V((0, 0, 0.55)), (0.09, 0.09, 0.95), 'ahsap_koyu', yaw=a)
        b.tube([c + d * (R0 - 0.1) + V((0, 0, zbal - 0.95)), c + d * (R0 + 0.8) + V((0, 0, zbal))], 0.07, 4, 'ahsap_koyu', sm=False)
        a2 = TAU * (k + 1) / n
        q = c + V((math.cos(a2), math.sin(a2), 0)) * (R0 + 0.95) + V((0, 0, zbal))
        for z in (0.55, 1.0):
            b.tube([p + V((0, 0, z)), q + V((0, 0, z))], 0.045, 4, 'ahsap', sm=False)
    def wall_r(z):
        t = [(0.55, 3.12), (2.6, 2.75), (5.0, 2.45), (7.4, 2.26), (30, 2.2)]
        for (z0, r0), (z1, r1) in zip(t, t[1:]):
            if z <= z1:
                return lerp(r0, r1, (z - z0) / (z1 - z0))
    door(b, c + V((0, -wall_r(0.6) - 0.02, 0.35)), 0, 1.25, 2.3)
    for a, z in ((0.0, 3.9), (0.0, 7.2), (1.2, 2.4), (-1.2, 3.0), (1.25, 6.7), (-1.1, 7.0)):
        r = wall_r(z) - 0.02
        window(b, c + V((math.sin(a) * r, -math.cos(a) * r, z)), a, 0.65, 0.95, 'mavi', True, False)
    H = lambda x, y: V((x, y, top(x, y)))
    house(b, H(6.2, 1.2), -0.35, 3.6, 3.0, 2.5, 1.4, 7, low=1.8, shut='yaprak')
    # çit
    pts = [(-8.2, -3.6), (-6.4, -5.8), (-3.8, -7.4), (-1.4, -8.0)]
    for k in range(len(pts) - 1):
        for i in range(3):
            p = V(pts[k]).lerp(V(pts[k + 1]), i / 3)
            q = V(pts[k]).lerp(V(pts[k + 1]), (i + 1) / 3)
            P0, P1 = H(p.x, p.y), H(q.x, q.y)
            b.box(P0 + V((0, 0, 0.42)), (0.13, 0.13, 1.1), 'ahsap', yaw=0.3, ch=0.02)
            for z in (0.45, 0.8):
                b.tube([P0 + V((0, 0, z)), P1 + V((0, 0, z))], 0.05, 4, 'ahsap', 0.9, sm=False)
    # buğday tarlası: sıralı başaklar
    rnd = random.Random(3)
    for i in range(11):
        for j in range(7):
            x, y = -7.8 + i * 0.44 + rnd.uniform(-0.12, 0.12), -4.6 + j * 0.55 + rnd.uniform(-0.12, 0.12)
            if x * x / 81 + y * y / 64 > 0.92 or math.hypot(x, y - 0.6) < 3.5:
                continue
            p = H(x, y)
            h = rnd.uniform(0.85, 1.15)
            a = rnd.uniform(0, TAU)
            for k in range(2):
                d = V((math.cos(a + k * 1.57), math.sin(a + k * 1.57), 0)) * 0.2
                ln = V((0.12, -0.05, 0))
                b.two([p - d * 0.6, p + d * 0.6, p + d + ln + V((0, 0, h)), p - d + ln + V((0, 0, h * 0.94))], 'sari' if k else 'kumas_c', rnd.uniform(0.82, 1.0))
    # saman balyaları, el arabası yerine çuvallar
    for x, y, a in ((4.0, -3.6, 0.3), (5.0, -3.0, 1.1), (4.5, -3.3, 0.6)):
        z = 0.42 + (0.8 if a == 0.6 else 0)
        p = H(x, y) + V((0, 0, z))
        d = V((math.cos(a), math.sin(a), 0)) * 0.55
        b.tube([p - d, p - d * 0.96, p + d * 0.96, p + d], [0.4, 0.44, 0.44, 0.4], 12, 'hasir', 0.96, sm=False)
    steps(b, top, [(2.6, -8.0), (2.0, -5.6), (0.2, -3.4)], 1.1, 9)
    tree(b, H(7.4, -3.2), 4.6, 21, leaves=48)
    tree(b, H(-6.6, 3.2), 5.4, 22, 'yaprak', 'yosun', leaves=40)
    for x, y, r, s, fl in ((3.4, -1.9, 0.6, 1, 'papatya'), (-3.2, -2.6, 0.55, 2, 'cicek_koyu'), (6.6, -5.0, 0.6, 3, 'sari')):
        bush(b, H(x, y), r, s, flower=fl)
    lantern_post(b, H(1.4, -4.6), 2.1)
    meadow(b, top, [(4, -6), (0.5, -6.8), (7, -4.4), (-3.4, -5.6)], 6, 70, 1.2)
    b.obj('degirmen')
    done(13000, 1.4, 0.8, lods=True)


def kanat():
    """Değirmen kanatları: dört kafesli kol, yelken bezleri; göbek orijinde, -Y'ye bakar."""
    begin((0.2, -1.0, 0.1), 2.2)
    b = B()
    b.tube([V((0, 0.3, 0)), V((0, -0.32, 0))], [0.42, 0.36], 10, 'ahsap_koyu', sm=False)
    b.ico((0, -0.36, 0), 0.24, 'sari', sub=2, sc=(1, 0.7, 1))
    L = 6.4
    for k in range(4):
        b.xf = Matrix.Rotation(k * math.pi / 2, 4, 'Y')
        b.box((0, 0, L / 2), (0.2, 0.2, L), 'ahsap_koyu', taper=0.35)
        x0, x1 = 0.12, 1.55
        for x in (0.8, x1):
            b.box((x, -0.02, 1.2 + (L - 1.3) / 2), (0.07, 0.07, L - 1.3), 'ahsap')
        n = 8
        for i in range(n + 1):
            z = 1.2 + (L - 1.35) * i / n
            b.box(((x0 + x1) / 2 - 0.1, 0.0, z), (x1 - x0 + 0.45, 0.06, 0.07), 'ahsap')
        # bez: hafif şişkin, kırmızı şerit uçta
        rows = []
        for i in range(9):
            z = 1.32 + (L - 1.6) * i / 8
            rows.append([(x0 + 0.05 + (x1 - x0) * j / 3, -0.10 - 0.16 * math.sin(math.pi * j / 3) - 0.03 * math.sin(i * 1.6), z) for j in range(4)])
        for side in (False, True):
            vs = [[b.v(p, 0.98 if not side else 0.85) for p in r] for r in rows]
            b.grid(vs, lambda i, j: 'kumas_a' if i in (6,) else 'kumas_b', flip=side, sm=True)
    b.xf = None
    b.obj('kanat')
    done(2600, 0.5, 0.25)


# --- şelale adası: su yolu ortak (ada ve su modeli aynı sayıları kullanır)
FALLS = dict(pond=(0.2, -0.6, 2.7), lipx=0.9)
SEL = dict(R=12.4, seed=14, sq=0.88, amp=0.12)
CLIFFS = [  # (cx, cy, rx, ry, z0, h, tohum); ilkinden su dökülür
    (0.4, 6.0, 4.0, 3.0, 1.2, 6.9, 5), (-4.3, 5.8, 3.4, 2.6, 1.0, 4.9, 6), (4.9, 5.7, 3.5, 2.7, 1.0, 5.6, 7), (1.6, 7.9, 3.6, 2.3, 1.0, 9.6, 8),
    (-2.3, 7.8, 2.8, 2.2, 1.0, 7.4, 9), (7.6, 4.2, 2.0, 1.7, 1.0, 2.9, 10), (-6.9, 4.4, 1.9, 1.6, 1.0, 2.6, 11)]


def lip_y(x=0.9):
    """Kıyının (x, y) düzleminde öndeki y'si (şelalenin döküldüğü yer)."""
    best = min((abs(math.cos(a) * r - x), math.sin(a) * r) for a in [-math.pi / 2 + k * 0.004 for k in range(-80, 81)]
               for r in [rim_r(a, SEL['R'], SEL['seed'], SEL['amp']) * math.sqrt(math.cos(a) ** 2 + (math.sin(a) * SEL['sq']) ** 2)])
    return best[1]


def cliff_k(a, u, seed, kk, j=None):
    """Kaya kütlesinin a yönünde, u (0..1) yüksekliğinde yarıçap çarpanı."""
    d = V((math.cos(a), math.sin(a), 0))
    k = (1 - 0.30 * u) * (1 + 0.34 * nz(d, 1.4, seed * 2.3) + 0.12 * nz(d + V((0, 0, u * 2)), 2.6, seed))
    if j is not None:
        k *= 1 - 0.12 * _h(seed * 1000 + kk * 50 + (j + kk) // 3) - 0.10 * _h(seed * 77 + j // 4)
    return k


def _stop(x, y):
    """Şelale adasının yamacı: arkada kaya duvarı, ortada gölet çanağı, öne inen dere yatağı."""
    z = 1.0 + 0.13 * (y + 11)
    px, py, pr = FALLS['pond']
    d = math.hypot((x - px) / 1.25, y - py)
    pond_z = 2.05
    z = lerp(pond_z - 0.45, max(z, pond_z + 0.12), smooth(pr * 0.8, pr * 1.25, d))
    # dere: göletten ön kıyıya
    sx = stream_x(y)
    if y < -2.4:
        k = 1 - smooth(1.05, 1.9, abs(x - sx))
        z = lerp(max(z, stream_z(y) + 0.12), stream_z(y) - 0.16, k)
    return z - 0.6 * smooth(9, 13, abs(x)) - 0.6 * smooth(7, 11, y)


def stream_x(y):
    px = FALLS['pond'][0]
    return px + 0.55 * math.sin((y + 2) * 0.55) * smooth(-9.5, -6.5, y) + (FALLS['lipx'] - px) * (1 - smooth(-10, -3, y))


def stream_z(y):
    return lerp(2.05, 1.12, 1 - smooth(-10.5, -2.6, y))


def selale():
    """Şelale adası: kayalıktan gölete, göletten kıyıya, kıyıdan buluta dökülen su; çiçekli ağaçlar, taş köprü."""
    begin((0.25, -1.0, 0.26), 2.2)
    b = B()
    rim = island(b, SEL['R'], SEL['seed'], _stop, 12.5, n=60, rings=11, sq=SEL['sq'], amp=SEL['amp'], first=0.15, lobes=[(-6, 0.5, 4.8, 9), (5.8, -1, 5.0, 10.5)], tip=(0.8, 0.8))
    vines(b, rim, 14, 32, 3.2)
    H = lambda x, y: V((x, y, _stop(x, y)))
    # kayalık: katmanlı üç kütle; ortadakinden su dökülür
    def cliff(cx, cy, rx, ry, z0, h, seed, n=24):
        levels = max(3, int(h / 1.05))
        rows = []
        for k in range(levels + 1):
            u = k / levels
            for e in ((0, 1) if 0 < k < levels else ((1,) if k == 0 else (0,))):
                kk = k if e else k - 1
                row = []
                for j in range(n):
                    a = TAU * j / n
                    d = V((math.cos(a), math.sin(a), 0))
                    r = cliff_k(a, u, seed, kk, j)
                    row.append(b.v((cx + d.x * rx * r, cy + d.y * ry * r, z0 + h * u + (0.55 * nz(d, 1.2, seed + kk // 2) if 0 < k else 0)), 0.84 + 0.16 * _h(seed * 31 + kk * 7 + j // 3)))
                rows.append(row)
        b.grid(rows, lambda i, j: 'kaya_acik' if _h(seed * 9 + i // 2) < 0.3 else 'kaya', closed=True, sm=False)
        # çayırlı tepe
        c = b.v((cx, cy, z0 + h + 0.55), 0.95)
        mid = [b.v(V(v.co).lerp(V((cx, cy, z0 + h + 0.5)), 0.35) + V((0, 0, 0.28)), 1.0) for v in rows[-1]]
        lip = [b.v(V(v.co) + (V(v.co) - V((cx, cy, v.co.z))).normalized() * 0.14 + V((0, 0, -0.22 if j % 2 else -0.05)), (0.8, 0.86, 0.74)) for j, v in enumerate(rows[-1])]
        b.grid([lip, mid], 'cimen', closed=True, sm=True)
        b.fan(mid, c, 'cimen_acik', True)
    for q in CLIFFS:
        cliff(*q)
    # gölet yüzeyi ve dere (durgun; akan kısım bulut_su)
    px, py, pr = FALLS['pond']
    n = 24
    pc = b.v((px, py, 2.06), (0.62, 0.86, 0.94))
    ring = [b.v((px + math.cos(TAU * k / n) * pr * 1.25 * 1.12, py + math.sin(TAU * k / n) * pr * 1.12, 2.06), (0.74, 0.93, 0.97)) for k in range(n)]
    b.fan(ring, pc, 'su', True)
    rows = []
    for i in range(12):
        y = lerp(-2.6, lip_y() + 0.05, i / 11)
        rows.append([b.v((stream_x(y) + s, y, stream_z(y) + 0.02), (0.78, 0.94, 0.98)) for s in (-1.05, 0, 1.05)])
    b.grid(rows, 'su', flip=True, sm=True)
    # gölet ve dere kıyısı taşları
    rnd = random.Random(9)
    for k in range(20):
        a = TAU * k / 20 + rnd.uniform(-0.1, 0.1)
        if abs(((a + math.pi / 2 + math.pi) % TAU) - math.pi) < 0.42:
            continue
        x, y = px + math.cos(a) * pr * 1.25 * 1.12, py + math.sin(a) * pr * 1.12
        boulder(b, (x, y, 2.1), rnd.uniform(0.22, 0.5), k)
    for i in range(12):
        y = lerp(-3.6, -10.2, i / 11)
        for s in (-1, 1):
            if rnd.random() < 0.62:
                x = stream_x(y) + s * rnd.uniform(1.15, 1.4)
                boulder(b, (x, y, stream_z(y) + 0.1), rnd.uniform(0.2, 0.42), 40 + i * 2 + s)
    # taş köprü
    yb = -6.2
    xb = stream_x(yb)
    zb = max(_stop(xb - 2.4, yb), _stop(xb + 2.4, yb))
    N = 9
    for i in range(N):
        t = (i + 0.5) / N * 2 - 1
        z = zb + 0.95 * (1 - t * t) + 0.05
        b.box((xb + t * 2.3, yb, z - 0.16), (4.6 / N * 1.03, 1.5, 0.42), 'tas', col=0.86 + 0.14 * _h(i), ch=0.04, tilt=Matrix.Rotation(2 * 0.95 * t / 2.3, 3, 'Y'))
        for s in (-1, 1):
            b.box((xb + t * 2.3, yb + s * 0.72, z + 0.28), (4.6 / N * 0.96, 0.24, 0.5), 'tas_koyu' if i % 3 == 1 else 'tas', col=0.88 + 0.12 * _h(i + 20), ch=0.04, tilt=Matrix.Rotation(2 * 0.95 * t / 2.3, 3, 'Y'))
    # ağaçlar: suyun iki yanında çiçek, arkada yeşil
    tree(b, H(-5.0, -3.6), 6.4, 31, leaves=70)
    tree(b, H(5.4, -3.0), 5.6, 32, leaves=64)
    tree(b, H(-9.0, 0.4), 5.0, 33, 'yaprak', 'yosun', leaves=40)
    tree(b, H(9.0, 0.8), 5.6, 34, leaves=50)
    tree(b, (-4.3, 5.8, 6.1), 3.8, 35, 'yaprak', 'yosun', leaves=36)
    tree(b, (4.9, 5.7, 6.8), 3.6, 36, leaves=36)
    for x, y, r, s, fl in ((-3.4, 1.6, 0.8, 1, 'cicek_koyu'), (4.2, 0.9, 0.8, 2, 'papatya'), (-2.4, -8.4, 0.6, 3, 'sari'), (3.6, -7.6, 0.65, 4, 'cicek_koyu'), (-7.8, -5.4, 0.7, 5, 'papatya'), (8.6, -4.6, 0.7, 6, 'sari')):
        bush(b, H(x, y), r, s, flower=fl)
    lantern_post(b, H(xb - 3.1, yb - 0.6), 2.2)
    meadow(b, _stop, [(-4, -7), (4.6, -6.4), (7, -5), (-7, -4), (3, -8.6), (-1.8, -9)], 15, 100, 1.2)
    b.obj('selale')
    done(19500, 1.5, 0.8, lods=True)


def su():
    """Akan sular (oyunda saydam malzeme; köşe rengi kırmızısı = saydamlık): kayalıktan gölete ve kıyıdan buluta."""
    begin((0.25, -1.0, 0.1), 2.2)
    b = B()

    def fall(p0, w0, w1, z1, out, cols=7, rows=16, d=V((0, -1, 0)), fade=True):
        """p0'dan z1'e dökülen perde: önce kemerlenir, sonra dikine iner, aşağıda genişleyip söner."""
        p0 = V(p0)
        s = V((-d.y, d.x, 0))
        R = []
        for i in range(rows + 1):
            t = i / rows
            z = lerp(p0.z, z1, t ** 1.35)
            fwd = out * (1 - math.exp(-t * 5.0)) + 0.25 * t
            w = lerp(w0, w1, t ** 0.8)
            a = (1.0 if t > 0.02 else 0.85) * ((1 - smooth(0.45, 1.0, t)) if fade else 1 - 0.35 * t)
            R.append([b.v(p0 + d * (fwd + 0.12 * math.sin(j * 2.1)) + s * (w * (j / cols - 0.5)) + V((0, 0, z - p0.z)),
                          a * (0.55 + 0.45 * math.sin(math.pi * (j + 0.5) / (cols + 1)))) for j in range(cols + 1)])
        b.grid(R, 'su', sm=True)
    # kayalıktan gölete: kaya yüzünü izleyerek iner
    cx, cy, rx, ry, z0, h, sd = CLIFFS[0]
    for x, w0, w1, off, cols in ((0.35, 1.3, 2.3, 0.18, 7), (-0.5, 0.45, 1.0, 0.10, 3)):
        R = []
        for i in range(17):
            t = i / 16
            z = lerp(z0 + h + 0.25, 2.05, t ** 1.15)
            u = max(0.0, min(1.0, (z - z0) / h))
            y = cy - ry * cliff_k(-math.pi / 2, u, sd, 0) - off - 0.25 * smooth(0.0, 0.15, t) + (0.9 if i == 0 else 0)
            w = lerp(w0, w1, t)
            R.append([b.v((x + w * (j / cols - 0.5), y + 0.10 * math.sin(j * 2.1), z), 0.55 + 0.45 * math.sin(math.pi * (j + 0.5) / (cols + 1))) for j in range(cols + 1)])
        b.grid(R, 'su', sm=True)
    # kıyıdan buluta
    ly = lip_y()
    zl = stream_z(-10.5) + 0.05
    fall((FALLS['lipx'], ly + 0.2, zl), 2.0, 4.2, -13.0, 1.25, cols=9, rows=20)
    fall((FALLS['lipx'] + 0.25, ly + 0.15, zl - 0.05), 1.2, 3.4, -11.0, 1.75, cols=5, rows=16)
    b.obj('su')
    done(1200, 0.01, 0.0)


def adacik_a():
    """Küçük ada: çiçekli ağaç, altında tahta bank ve fener, taşlar."""
    begin((0.35, -1.0, 0.25), 2.2)
    b = B()
    top = lambda x, y: 0.35 + 0.10 * (y + 4) + 0.35 * math.exp(-((x + 0.8) ** 2 + (y - 0.6) ** 2) / 3)
    rim = island(b, 4.0, 21, top, 6.0, n=28, rings=4, sq=0.9, lobes=[(1.2, 0.3, 1.9, 4.6)], levels=8, tip=(-0.6, 0.3))
    vines(b, rim, 21, 14, 1.8)
    H = lambda x, y: V((x, y, top(x, y)))
    tree(b, H(-0.8, 0.6), 5.0, 41, leaves=70, sub=2)
    c = H(1.5, -0.9)
    for y in (-0.14, 0.12):
        b.box(c + V((0, y, 0.48)), (1.5, 0.2, 0.07), 'ahsap')
    b.box(c + V((0, 0.3, 0.86)), (1.5, 0.07, 0.28), 'ahsap')
    for x in (-0.6, 0.6):
        b.box(c + V((x, 0.0, 0.2)), (0.1, 0.42, 0.55), 'ahsap_koyu')
        b.box(c + V((x, 0.33, 0.6)), (0.1, 0.08, 0.95), 'ahsap_koyu')
    lantern_post(b, H(2.7, 0.2), 1.9, 0.9)
    boulder(b, H(-2.4, -1.5), 0.5, 3)
    boulder(b, H(-1.9, -1.9), 0.3, 4)
    bush(b, H(-2.6, 1.0), 0.5, 6, flower='papatya')
    meadow(b, top, [(0.4, -2.2), (-1.4, -1.4), (2.0, -2.0)], 22, 34, 0.8)
    b.obj('adacik')
    dtmodel.LOD_RATIOS = (0.42, 0.12)
    done(4600, 0.9, 0.8, lods=True)


def adacik_b():
    """Küçük ada: bayraklı rüzgâr direği, yeşil ağaç, sandık ve küp, çalılar."""
    begin((0.35, -1.0, 0.25), 2.2)
    b = B()
    top = lambda x, y: 0.35 + 0.12 * (y + 4) + 0.3 * nz((x, y, 0), 0.4, 3)
    rim = island(b, 3.7, 27, top, 6.6, n=26, rings=4, sq=0.95, lobes=[(-1.1, -0.2, 1.8, 5.2)], levels=8, tip=(0.7, 0.2))
    vines(b, rim, 27, 14, 1.9)
    H = lambda x, y: V((x, y, top(x, y)))
    tree(b, H(1.2, 1.0), 4.0, 51, 'yaprak', 'yosun', leaves=36)
    ana, b = b, B()
    # rüzgâr direği: gergi ipleri, dalgalanan flamalar, rüzgâr oku
    p = H(-1.3, 0.3)
    h = 5.2
    b.tube([p - V((0, 0, 0.3)), p + V((0, 0, h))], [0.10, 0.06], 7, 'ahsap')
    b.box(p + V((0, 0, 0.1)), (0.7, 0.7, 0.3), 'tas', ch=0.05)
    b.ico(p + V((0, 0, h + 0.12)), 0.13, 'sari', sub=1)
    b.tube([p + V((-0.5, 0, h - 0.3)), p + V((0.5, 0, h - 0.3))], 0.03, 4, 'ahsap_koyu', sm=False)
    b.tube([p + V((0.48, 0, h - 0.3)), p + V((0.9, 0, h - 0.3))], [0.15, 0.01], 6, 'kumas_a', sm=False)
    b.box(p + V((-0.5, 0, h - 0.3)), (0.3, 0.03, 0.3), 'kumas_a')
    ends = [H(1.6, -2.4) + V((0, 0, 0.1)), H(-3.2, -1.2) + V((0, 0, 0.1))]
    cols = ['kumas_a', 'papatya', 'mavi', 'kumas_c', 'cicek_koyu', 'papatya']
    for e, q in enumerate(ends):
        a = p + V((0, 0, h - 0.6))
        pts = [a.lerp(q, t / 8) - V((0, 0, 0.45 * math.sin(math.pi * t / 8))) for t in range(9)]
        b.tube(pts, 0.018, 3, 'halat', sm=False)
        for i in range(1, 8):
            d = (pts[i] - pts[i - 1]).normalized() * 0.17
            m = pts[i]
            b.two([m - d, m + d, m + V((0.05, -0.12, -0.42))], cols[(i + e * 2) % 6])
        b.tube([q - V((0, 0, 0.3)), q + V((0, 0, 0.1))], 0.05, 5, 'ahsap_koyu')
    b.obj('ince_direk')
    b = ana
    c = H(1.6, -0.7)
    b.box(c + V((0, 0, 0.3)), (0.75, 0.6, 0.65), 'ahsap', yaw=0.4, ch=0.04)
    b.box(c + V((0, 0, 0.64)), (0.82, 0.67, 0.09), 'ahsap_koyu', yaw=0.4)
    b.lathe(H(0.8, -1.2), [(0.18, 0.0), (0.3, 0.22), (0.28, 0.45), (0.15, 0.6), (0.2, 0.68)], 10, 'cati')
    boulder(b, H(2.4, 0.2), 0.42, 5)
    bush(b, H(-2.3, 1.4), 0.55, 8, flower='cicek_koyu')
    bush(b, H(0.2, 2.2), 0.6, 9)
    meadow(b, top, [(0.2, -2.0), (-1.4, -1.2), (2.2, -1.3)], 28, 30, 0.8)
    b.obj('adacik')
    dtmodel.LOD_RATIOS = (0.42, 0.12)
    done(3800, 0.9, 0.8, lods=True)

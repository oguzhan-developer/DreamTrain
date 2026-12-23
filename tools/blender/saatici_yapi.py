"""Dev Saatin İçi: sabit parçalar (duvar plakaları, halka taşıyıcısı, balans köprüsü, yer yatağı, kadran, akrep, yelkovan).
Dişlilerin yerleri src/biomes/micro/clockwork.js'teki takımlarla (DUVAR_A, DUVAR_B, HALKA, KALP) aynıdır."""
from saatici_ortak import *  # noqa: F401,F403

ALT = -1.6   # plaka zemine gömülür


def _oyuklar(bm, daireler, detay):
    """Çarkların arkasındaki ortak yuva: daireler tek boşlukta birleşir, kenarı parlak pahla çevrilidir."""
    f = bir(0.5, *[daire(x, y, r) for (x, y), r in daireler])
    g = lambda x, y: np.maximum(f(x, y), ALT - y)  # noqa: E731
    box = (-24, -9, 24, 30)
    step, tol = (0.25, 0.015) if detay else (0.5, 0.14)
    levha(bm, kontur(g, box, step, tol, 6.0), -0.05, 0.03, 0.0, 'koyu', 'koyu')
    levha(bm, kontur(lambda x, y: np.maximum(np.abs(f(x, y) - 0.14) - 0.15, ALT - y), box, step if detay else 0.2, tol, 6.0), -0.05, 0.12, 0.06 if detay else 0.0, 'cila', 'cila')


def _kopru(bm, f, box, w0, w1, ayaklar, muhurler, detay, slot='kopru', arka=False):
    """Köprü plakası: pahlı gövde, plakaya inen ayaklar (vidalı), yakut yataklar."""
    levha(bm, kontur(f, box, 0.2 if detay else 0.45, 0.012 if detay else 0.14, 5.0), w0, w1, 0.16 if detay else 0.0, slot, 'cila', arka=arka)
    for i, (x, y, r) in enumerate(ayaklar):
        torna(bm, [(r * 0.92, 0.0), (r * 0.92, w0 + 0.02)], (x, y), 28 if detay else 10, slot, cap=False)
        vida(bm, (x, y), w1, r * 0.42, 0.5 + i * 1.3, detay)
    for x, y, r in muhurler:
        yatak(bm, (x, y), w1, r, detay)


def _plaka(bm, ust, detay):
    """Ana plaka: 45 m'lik duvar parçası, dalgalı tepe hattı, dipte pirinç süpürgelik, kenar vidaları."""
    f = cikar(0.6, bir(3.0, kutu(-22.35, ALT - 3, 22.35, 23.0, 0.4), *[daire(x, y, r) for x, y, r in ust[0]]), *[daire(x, y, r) for x, y, r in ust[1]])
    g = lambda x, y: np.maximum(np.maximum(f(x, y), np.abs(x) - 22.35), ALT - y)  # noqa: E731
    levha(bm, kontur(g, (-24, ALT - 1, 24, 40), 0.3 if detay else 0.6, 0.015 if detay else 0.15, 6.0), -1.2, 0.0, 0.2 if detay else 0.0, 'nikel', 'cila')
    for x in (-21, 21):
        for y in (4.5, 20.5):
            vida(bm, (x, y), 0.0, 0.62, x * y, detay)


def _supurgelik(bm, x0, x1, detay):
    L = [(x0, ALT), (x1, ALT), (x1, 1.0), (x0, 1.0)]
    levha(bm, [L], 0.0, 1.0, 0.22 if detay else 0.0, 'pirinc', 'cila')
    levha(bm, [[(x0, 1.0), (x1, 1.0), (x1, 1.7), (x0, 1.7)]], 0.0, 0.5, 0.14 if detay else 0.0, 'cila', 'cila')


def duvar_a():
    def kur(bm, d):
        _plaka(bm, ([(-9.5, 17, 11.5), (5, 20, 9.0)], [(19.5, 27.5, 6.0), (-22.4, 25.5, 3.2)]), d)
        _supurgelik(bm, -22.3, 22.3, d)
        _oyuklar(bm, (((-9.5, 12), 9.7), ((0.65, 15.69), 6.1), ((6.55, 11.56), 4.3), ((15.41, 13.12), 6.1)), d)
        # köprüler: büyük çarkın köprüsü, iki milli Y köprü, son çarkın köprüsü
        _kopru(bm, bir(1.6, daire(-9.5, 25.2, 2.3), yol([(-9.5, 25.2), (-10.9, 19.5), (-9.5, 12)], [1.9, 1.35, 1.7])), (-15, 8, -4, 29), 2.9, 3.8, [(-9.5, 25.2, 1.9)], [(-9.5, 12, 0.85)], d)
        _kopru(bm, bir(2.2, daire(7.2, 23.8, 2.6), daire(0.65, 15.69, 1.9), daire(6.55, 11.56, 1.75), yol([(7.2, 23.8), (3.2, 20.0), (0.65, 15.69)], [2.2, 1.7, 1.5]),
                             yol([(7.2, 23.8), (7.6, 17.5), (6.55, 11.56)], [2.2, 1.5, 1.4])), (-4, 7, 12, 29), 2.9, 3.8, [(7.2, 23.8, 2.0)], [(0.65, 15.69, 0.75), (6.55, 11.56, 0.65)], d)
        _kopru(bm, bir(1.6, daire(17.6, 4.3, 1.9), yol([(17.6, 4.3), (17.4, 9.0), (15.41, 13.12)], [1.6, 1.15, 1.4])), (12, 1, 22, 16), 2.0, 2.8, [(17.6, 4.3, 1.6)], [(15.41, 13.12, 0.7)], d)
        # tespit yayı: mavi çelik ince dil
        levha(bm, kontur(bir(0.6, daire(3.5, 4.6, 0.95), yol([(3.5, 4.6), (7.5, 3.9), (11.0, 5.2), (12.6, 7.6)], [0.5, 0.3, 0.24, 0.3])), (1, 2, 15, 10), 0.14, 0.012 if d else 0.1), 0.0, 0.7, 0.07 if d else 0.0, 'mavi', 'mavi', 'mavi')
        vida(bm, (3.5, 4.6), 0.7, 0.5, 0.9, d, 'celik')
    bitir(kur, ao=dict(dist=3.0, strength=0.9, skip=('yakut', 'koyu', 'nikel', 'cila')), yon=(0.35, -1.5, 0.25), uzaklik=2.5)


def duvar_b():
    def kur(bm, d):
        _plaka(bm, ([(3.4, 18, 10.5), (-9, 19.5, 8.5)], [(17.0, 29.5, 6.5), (-20.5, 27.0, 4.6)]), d)
        _oyuklar(bm, (((8, 6.5), 9.7), ((3.44, 16.29), 6.1), ((-7.26, 17.79), 6.1), ((-10.86, 11.55), 4.3), ((-13.94, 3.09), 6.1)), d)
        _supurgelik(bm, 17.9, 22.3, d)
        _supurgelik(bm, -7.7, -1.9, d)
        _kopru(bm, bir(1.8, daire(18.6, 13.2, 2.3), yol([(18.6, 13.2), (14.2, 9.6), (8, 6.5)], [1.9, 1.35, 1.7])), (4, 3, 23, 18), 2.9, 3.8, [(18.6, 13.2, 1.9)], [(8, 6.5, 0.85)], d)
        _kopru(bm, bir(2.2, daire(-2.2, 25.0, 2.6), daire(3.44, 16.29, 1.9), daire(-7.26, 17.79, 1.9), yol([(-2.2, 25.0), (2.2, 21.5), (3.44, 16.29)], [2.2, 1.6, 1.5]),
                             yol([(-2.2, 25.0), (-6.2, 22.4), (-7.26, 17.79)], [2.2, 1.6, 1.5])), (-12, 12, 8, 30), 2.9, 3.8, [(-2.2, 25.0, 2.0)], [(3.44, 16.29, 0.75), (-7.26, 17.79, 0.75)], d)
        _kopru(bm, bir(1.6, daire(-19.6, 12.6, 1.9), yol([(-19.6, 12.6), (-15.4, 13.2), (-10.86, 11.55)], [1.6, 1.1, 1.35])), (-23, 8, -7, 16), 2.9, 3.7, [(-19.6, 12.6, 1.6)], [(-10.86, 11.55, 0.65)], d)
        _kopru(bm, bir(1.4, daire(-20.4, 5.6, 1.6), yol([(-20.4, 5.6), (-17.4, 5.2), (-13.94, 3.09)], [1.4, 1.0, 1.25])), (-23, 0, -11, 9), 2.0, 2.7, [(-20.4, 5.6, 1.35)], [(-13.94, 3.09, 0.6)], d)
    bitir(kur, ao=dict(dist=3.0, strength=0.9, skip=('yakut', 'koyu', 'nikel', 'cila')), yon=(-0.35, -1.5, 0.25), uzaklik=2.5)


def _ayna(bm, fn):
    """fn'in eklediği parçaların u = 0'a göre eşini de ekler."""
    n0, f0 = len(bm.verts), set(bm.faces)
    fn()
    bm.verts.ensure_lookup_table()
    fs = [f for f in bm.faces if f not in f0]
    vm = {v: bm.verts.new((-v.co.x, v.co.y, v.co.z)) for v in bm.verts[n0:]}
    for f in fs:
        g = bm.faces.new([vm[v] for v in reversed(f.verts)])
        g.material_index = f.material_index


def tasiyici():
    """Halkayı süren iki çarkın ayakları: yerden yükselen kemerli köprü, duvara kol, önde yakut yataklı dil."""
    cx, cy = 20.66, 15.19

    def kur(bm, d):
        def yan():
            f = bir(2.0, yol([(22.6, ALT - 1), (22.0, 5.0), (cx, cy)], [3.0, 1.7, 1.9]), yol([(cx, cy), (25.6, 20.6), (33, 21.6)], [1.7, 2.0, 2.6]), daire(cx, cy, 2.4), daire(25.8, 20.8, 2.2))
            g = lambda x, y: np.maximum(np.maximum(cikar(0.5, f, daire(22.1, 9.6, 0.62), daire(22.05, 6.2, 0.75), daire(29.4, 21.1, 0.9))(x, y), ALT - y), x - 31.2)  # noqa: E731
            levha(bm, kontur(g, (14, ALT - 1, 33, 26), 0.2 if d else 0.45, 0.012 if d else 0.14, 5.0), -2.4, -1.3, 0.16 if d else 0.0, 'kopru', 'cila', arka=True)
            h = bir(1.4, daire(25.8, 20.8, 1.9), yol([(25.8, 20.8), (23.8, 17.2), (cx, cy)], [1.6, 1.1, 1.4]))
            levha(bm, kontur(h, (17, 12, 29, 24), 0.18 if d else 0.45, 0.012 if d else 0.12), 1.1, 1.8, 0.13 if d else 0.0, 'kopru', 'cila', arka=True)
            torna(bm, [(1.5, -1.4), (1.5, 1.2)], (25.8, 20.8), 28 if d else 10, 'cila', cap=False)
            vida(bm, (25.8, 20.8), 1.8, 0.75, 0.7, d)
            yatak(bm, (cx, cy), 1.8, 0.7, d)
            for y, x in ((2.6, 22.2),):
                vida(bm, (x, y), -1.3, 0.8, 0.3, d)
        _ayna(bm, yan)
    bitir(kur, ao=dict(dist=2.0, strength=0.8), yon=(0.3, -1.5, 0.2), uzaklik=2.4)


KY = 24.0                                    # balans mili yüksekliği
CATAL = (7.52, KY - 2.74)                    # çatal mili
KACIS = (12.78, KY - 4.65)                   # kaçış çarkı mili
ALT_C = (21.6, 13.2)                         # sağ alt 60'lık çark
KOVAN = (-22.4, 14.6)


def kalp():
    """Balans köprüsü: rayın üstünde duvardan duvara uzanan oyma plaka. Ortasında balans, sağında maşa ve kaçış çarkı."""
    def kur(bm, d):
        yuva = daire(0, KY, 10.2)
        govde = bir(3.0, halka(0, KY, 11.5, 1.5), halka(KACIS[0], KACIS[1], 5.7, 0.75),
                    yol([(-10.5, KY + 4), (-20, KY + 3.2), (-33, KY + 5.5)], [2.0, 1.7, 3.2]), yol([(13, KY + 3), (21, KY + 2.6), (33, KY + 5.5)], [2.0, 1.7, 3.2]),
                    yol([(-9.5, KY - 7), (-14.5, 13.0), (KOVAN[0], KOVAN[1]), (-33, 12.5)], [1.9, 1.6, 2.0, 2.8]),
                    yol([(16, KY - 8.5), (ALT_C[0], ALT_C[1]), (33, 11)], [1.5, 1.9, 2.8]))
        ic = bir(1.2, kapsul((-10.8, KY), (0, KY), 0.62, 1.15), kapsul((0, KY), (KACIS[0], KACIS[1]), 1.1, 0.85), kapsul((0, KY), (0, KY + 10.8), 1.0, 0.7))
        f = bir(0.9, cikar(0.4, govde, yuva, daire(KACIS[0], KACIS[1], 4.95)), ic)
        g = lambda x, y: np.maximum(f(x, y), np.abs(x) - 31.3)  # noqa: E731
        levha(bm, kontur(g, (-33, 5, 33, 40), 0.22 if d else 0.5, 0.013 if d else 0.15, 6.0), -1.3, 0.0, 0.2 if d else 0.0, 'kopru', 'cila', arka=True)
        # öndeki balans köprüsü (horoz): üstten iner, ucunda büyük yakut
        h = bir(2.2, daire(0, KY + 11.6, 2.5), yol([(0, KY + 11.6), (1.5, KY + 6.0), (0, KY)], [2.1, 1.2, 1.55]))
        levha(bm, kontur(h, (-5, KY - 3, 6, KY + 16), 0.2 if d else 0.45, 0.012 if d else 0.12), 3.2, 4.1, 0.17 if d else 0.0, 'kopru', 'cila', arka=True)
        torna(bm, [(2.0, -0.1), (2.0, 3.3)], (0, KY + 11.6), 32 if d else 12, 'cila', cap=False)
        vida(bm, (0, KY + 11.6), 4.1, 1.0, 0.6, d)
        yatak(bm, (0, KY), 4.1, 1.0, d)
        # spiralin dış ucunu tutan sabit pim
        torna(bm, [(0.22, 2.1), (0.22, 3.3)], (6.6, KY), 10, 'celik')
        levha(bm, kontur(kapsul((0.9, KY + 4.6), (6.6, KY), 0.42, 0.34), (-1, KY - 2, 8, KY + 6), 0.15, 0.02), 3.0, 3.3, 0.05 if d else 0.0, 'celik', 'celik', arka=True)
        # kaçış ve maşa mil yatakları (gövdenin üstünde)
        for a, i in ((-0.9, 0), (0.55, 1), (2.45, 2), (3.75, 3), (4.7, 4), (1.15, 5), (1.95, 6)):
            vida(bm, (11.5 * math.cos(a), KY + 11.5 * math.sin(a)), 0.0, 0.62, i * 1.7, d)
        for x, y in ((-27.5, KY + 4.4), (27.5, KY + 4.4), (-28.5, 13.2), (28.5, 11.8)):
            vida(bm, (x, y), 0.0, 0.85, x, d)
        for x in (-20.0, 21.0):
            yatak(bm, (x, KY + 3.0), 0.0, 0.7, d)
    bitir(kur, ao=dict(dist=2.5, strength=0.8), yon=(0.25, -1.5, 0.05), uzaklik=2.4)


def yer_yatagi():
    """Yerdeki yakut yatak: geniş altın bilezik, içten ışıyan taş (ray boyunca yol ışığı)."""
    def kur(bm, d):
        n = 40 if d else 14
        torna(bm, [(1.7, -1.2), (1.7, 0.16), (1.58, 0.28), (1.2, 0.28), (1.1, 0.14)], (0, 0), n, 'altin', cap=False)
        torna(bm, [(1.1, 0.14), (1.0, 0.42), (0.78, 0.58), (0.45, 0.66), (0.0, 0.68)], (0, 0), n, 'yakut')
        if d:
            for i in range(6):
                a = TAU * i / 6
                vida(bm, (1.4 * math.cos(a), 1.4 * math.sin(a)), 0.28, 0.12, a)
    bitir(kur, ao=dict(dist=0.6), yon=(0.8, -1.2, 0.5))


# ----------------------------------------------------------------------------- kadran (yarıçap 100 birim)
def _cizgi(x0, y0, x1, y1, w):
    dx, dy = x1 - x0, y1 - y0
    L = math.hypot(dx, dy)
    nx, ny = -dy / L * w / 2, dx / L * w / 2
    return [(x0 + nx, y0 + ny), (x0 - nx, y0 - ny), (x1 - nx, y1 - ny), (x1 + nx, y1 + ny)]


def _rakam(s):
    """Tırnaklı Roma rakamı: çokgen listesi, tabanı y = 0, yüksekliği 1, ortalanmış."""
    out, x = [], 0.0
    H, K, N = 1.0, 0.17, 0.06
    for ch in s:
        if ch == 'I':
            w = 0.34
            out += [_cizgi(x + w / 2, 0, x + w / 2, H, K)]
            ser = [(x + 0.01, x + w - 0.01)]
            ser = [(a, b, y) for a, b in ser for y in (0, H)]
        else:
            w = 0.86 if ch == 'V' else 0.92
            if ch == 'V':
                out += [_cizgi(x + 0.14, H, x + w / 2, 0.0, K), _cizgi(x + w - 0.14, H, x + w / 2, 0.0, N * 1.1)]
                ser = [(x, x + 0.32, H), (x + w - 0.28, x + w, H)]
            else:
                out += [_cizgi(x + 0.14, H, x + w - 0.14, 0, K), _cizgi(x + w - 0.14, H, x + 0.14, 0, N * 1.1)]
                ser = [(x, x + 0.3, H), (x + w - 0.3, x + w, H), (x, x + 0.3, 0), (x + w - 0.3, x + w, 0)]
        out += [_cizgi(a, y, b, y, 0.065) for a, b, y in ser]
        x += w + 0.03
    return [[(px - x / 2, py) for px, py in L] for L in out]


def kadran():
    def kur(bm, d):
        def koy(L, z0=0.0, z1=1.0, slot='koyu'):
            A = sum(L[i - 1][0] * L[i][1] - L[i][0] * L[i - 1][1] for i in range(len(L)))
            levha(bm, [L if A > 0 else L[::-1]], z0, z1, 0.0, slot, slot)

        rk = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
        for i, s in enumerate(rk):
            a = TAU * i / 12
            for L in _rakam(s):
                # içeriden bakılır: saat yönü ters döner, rakamlar ayna görüntüsüdür
                pts = []
                for x, y in L:
                    r, t = 64.5 + y * 18.0, x * 13.5
                    X, Y = t * math.cos(a) + r * math.sin(a), -t * math.sin(a) + r * math.cos(a)
                    pts.append((-X, Y))
                koy(pts)
        for r, w in ((61.5, 0.45), (86.5, 0.45), (92.0, 0.45), (30.0, 0.35)):
            levha(bm, [daireL(r + w, 144), daireL(r - w, 144, cw=True)], 0.0, 1.0, 0.0, 'koyu', 'koyu')
        for i in range(60):
            a = TAU * i / 60
            c, s = math.sin(a), math.cos(a)
            koy(_cizgi(86.5 * c, 86.5 * s, 92 * c, 92 * s, 1.9 if i % 5 == 0 else 0.6))
        # taşıyıcı ışınsal çubuklar (camın önünde ince iskelet)
        for i in range(12):
            a = TAU * (i + 0.5) / 12
            c, s = math.sin(a), math.cos(a)
            koy(_cizgi(4 * c, 4 * s, 96 * c, 96 * s, 0.55), 1.0, 2.0)
        # dış çerçeve: kademeli pirinç bilezik
        torna(bm, [(108, -2), (108, 5), (105, 7), (101, 7), (99.5, 4), (97, 4), (96, 1.5), (96, -1)], (0, 0), 144, 'pirinc', cap=False)
    bitir(kur, lod=False, yon=(0.0, -1, 0.0), uzaklik=2.4)


def _ibre(f, box, isim_w=(3.0, 4.2)):
    def kur(bm, d):
        levha(bm, kontur(f, box, 0.4, 0.05, 20.0), isim_w[0], isim_w[1], 0.0, 'mavi', 'mavi')
        torna(bm, [(3.4, isim_w[0]), (3.4, isim_w[1] + 0.8), (2.4, isim_w[1] + 1.4)], (0, 0), 32, 'altin')
    bitir(kur, lod=False, yon=(0.0, -1, 0.0))


def akrep():
    """Akrep: delikli elma uçlu ince kol, +v yönünde."""
    _ibre(bir(0.8, cikar(0.0, bir(1.0, kapsul((0, -10), (0, 34), 1.5, 1.0), daire(0, 39, 6.2), kapsul((0, 44), (0, 56), 2.2, 0.3)), daire(0, 40.2, 4.0))), (-10, -14, 10, 60))


def yelkovan():
    """Yelkovan: aynı ailenin uzun ince kolu."""
    _ibre(bir(0.6, cikar(0.0, bir(0.8, kapsul((0, -16), (0, 60), 1.3, 0.75), daire(0, 64, 4.6), kapsul((0, 68), (0, 85), 1.5, 0.25)), daire(0, 64.9, 3.0))), (-8, -20, 8, 90), (5.0, 6.0))

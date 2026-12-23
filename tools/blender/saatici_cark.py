"""Dev Saatin İçi: dönen parçalar (çarklar, pinyon, ray çevresindeki halka, balans takımı, zemberek kovanı)."""
from saatici_ortak import *  # noqa: F401,F403


def _gobek(bm, r, w, detay, mil=(-1.0, 0.8)):
    """Çelik göbek + mil: kademeli torna."""
    n = 24 if detay else 10
    if detay:
        torna(bm, [(r, w - 0.02), (r, w + 0.16), (r - 0.1, w + 0.24), (r * 0.72, w + 0.24), (r * 0.68, w + 0.14), (r * 0.5, w + 0.14),
                   (r * 0.46, w + 0.4), (r * 0.34, w + 0.5), (r * 0.3, w + mil[1])], (0, 0), n, ['mavi', 'mavi', 'mavi', 'koyu', 'koyu', 'celik', 'celik', 'celik', 'celik'])
    else:
        torna(bm, [(r, w - 0.02), (r, w + 0.2), (r * 0.4, w + 0.25), (r * 0.3, w + mil[1])], (0, 0), n, ['mavi', 'mavi', 'celik', 'celik'])
    torna(bm, [(r * 0.45, mil[0]), (r * 0.45, 0.05)], (0, 0), 10, 'celik', cap=False)


def cark(N, kol, egri, gobek, jant, kalin=0.7, w=(0.75, 0.42), taban='pirinc'):
    R = MODUL * N / 2

    def kur(bm, detay):
        ic = R - 1.25 * MODUL - jant
        pen = pencere(kollar(gobek + 0.35, ic, kol, w[0], w[1], egri, 0.6), R, detay)
        levha(bm, [dis_halkasi(N, detay)] + pen, 0.0, kalin, 0.07 if detay else 0.0, taban, 'pirinc', sirt=True)
        if detay:   # jantta ince parlak kanal
            r = R - 1.25 * MODUL - jant * 0.42
            torna(bm, [(r + 0.09, kalin), (r + 0.05, kalin + 0.05), (r - 0.05, kalin + 0.05), (r - 0.09, kalin)], (0, 0), 96 if N > 40 else 60, 'cila', cap=False)
        _gobek(bm, gobek, kalin, detay)
        if detay and N > 30:
            for i in range(kol):
                a = TAU * (i + 0.5) / kol
                vida(bm, (math.cos(a) * gobek * 1.28, math.sin(a) * gobek * 1.28), kalin, 0.16, a)
    bitir(kur, ao=dict(dist=1.0))


def pinyon():
    """12 yapraklı çelik pinyon; iki katı da besler (uzun)."""
    def kur(bm, detay):
        levha(bm, [dis_halkasi(12, detay)], -0.15, 0.95, 0.08 if detay else 0.0, 'celik', 'celik', 'celik', sirt=True)
        torna(bm, [(0.95, 0.95), (0.95, 1.05), (0.85, 1.12), (0.5, 1.12), (0.42, 1.7)], (0, 0), 18 if detay else 8, ['mavi', 'mavi', 'mavi', 'celik', 'celik'])
    bitir(kur, ao=dict(dist=0.6))


def halka_cark():
    """Rayı çevreleyen 120 dişli halka: iki yüzü de işli, yuvarlak pencereli, altın yuvalı yakutlu."""
    N = 120

    def kur(bm, detay):
        ic = daireL(14.7, 96 if detay else 48, cw=True)
        pens = []
        for i in range(24):
            if i % 4 == 0:
                continue
            a0, a1 = TAU * (i - 0.33) / 24, TAU * (i + 0.33) / 24
            pts = [(16.1 * math.cos(a0 + (a1 - a0) * q / 4), 16.1 * math.sin(a0 + (a1 - a0) * q / 4)) for q in range(5)]
            c = pts[2]
            box = (c[0] - 2.6, c[1] - 2.6, c[0] + 2.6, c[1] + 2.6)
            pens += [L[::-1] for L in kontur(yol(pts, 0.55), box, 0.15 if detay else 0.3, 0.02 if detay else 0.12)]
        levha(bm, [dis_halkasi(N, detay), ic] + pens, -0.6, 0.6, 0.09 if detay else 0.0, 'pirinc', 'pirinc', 'cila', arka=True)
        for i in range(0, 24, 4):
            a = TAU * i / 24
            at = (16.1 * math.cos(a), 16.1 * math.sin(a))
            yatak(bm, at, 0.6, 0.62, detay, vidali=False)
            if detay:   # arka yüz aynası
                n0 = len(bm.verts)
                fs0 = set(bm.faces)
                yatak(bm, at, 0.6, 0.62, detay, vidali=False)
                bm.verts.ensure_lookup_table()
                for v in bm.verts[n0:]:
                    v.co.y = -v.co.y
                for f in [f for f in bm.faces if f not in fs0]:
                    f.normal_flip()
    bitir(kur, ao=dict(dist=1.0), yon=(0.4, -1.5, 0.2))


def balans():
    """Balans çarkı: üç kollu parlak jant, altın ayar vidaları, alt yüzünde yakut itki taşı."""
    def kur(bm, detay):
        R, ic = 9.0, 8.15
        pen = pencere(kollar(1.5, ic, 3, 0.62, 0.36, 0.0, 0.7), R, detay)
        levha(bm, [daireL(R, 120 if detay else 40)] + pen, 0.0, 0.7, 0.1 if detay else 0.0, 'pirinc', 'cila', arka=bool(detay))
        n = 18
        for i in range(n):   # jantın dışındaki ağırlık vidaları (radyal)
            a = TAU * (i + 0.5) / n
            uz = 0.75 if i % 3 else 1.05
            c, s = math.cos(a), math.sin(a)
            for (r0, r1, q, sl) in ((R - 0.05, R + 0.2, 0.13, 'celik'), (R + 0.2, R + 0.2 + uz * 0.6, 0.3, 'altin')):
                m = 10 if detay else 5
                ra = []
                for rr, qq in ((r0, q), (r1 - 0.05, q), (r1, q * 0.75)):
                    ra.append([bm.verts.new(P(c * rr - s * qq * math.cos(TAU * j / m), s * rr + c * qq * math.cos(TAU * j / m), 0.35 + qq * math.sin(TAU * j / m))) for j in range(m)])
                for A, B in zip(ra, ra[1:]):
                    for j in range(m):
                        bm.faces.new((A[j], B[j], B[(j + 1) % m], A[(j + 1) % m])).material_index = S[sl]
                bm.faces.new(ra[-1][::-1]).material_index = S[sl]
        _gobek(bm, 1.15, 0.7, detay, mil=(-1.1, 2.3))
        torna(bm, [(1.5, -0.5), (1.5, -0.28)], (0, 0), 24 if detay else 10, 'celik')
        torna(bm, [(1.5, -0.28), (1.5, -0.5), (0.4, -0.5)], (0, 0), 24 if detay else 10, 'celik', cap=False)
    bitir(kur, ao=dict(dist=1.0))


def spiral():
    """Balans yayı: mavi çelik şerit, 8 tur. İç ucu balansla döner, dış ucu köprüde sabittir (oyunda gölgelendirici büker)."""
    def kur(bm, detay):
        tur, r0, r1 = 8, 1.0, 6.6
        n = tur * (40 if detay else 16)
        t, h = 0.055, 0.24
        prev = None
        for i in range(n + 1):
            k = i / n
            a = k * tur * TAU
            r = r0 + (r1 - r0) * k
            c, s = math.cos(a), math.sin(a)
            ring = [bm.verts.new(P(c * (r + dr), s * (r + dr), dw)) for dr, dw in ((-t, -h), (t, -h), (t, h), (-t, h))]
            if prev:
                for j in range(4):
                    bm.faces.new((prev[j], ring[j], ring[(j + 1) % 4], prev[(j + 1) % 4])).material_index = S['mavi']
            prev = ring
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        torna(bm, [(1.05, -h * 1.3), (1.05, h * 1.3), (0.8, h * 1.6)], (0, 0), 20 if detay else 10, 'altin')
    bitir(kur)


def kacis():
    """15 dişli kaçış çarkı: çizme uçlu parlak çelik dişler, dört ince kol."""
    def kur(bm, detay):
        R, N = 4.6, 15
        L = []
        for i in range(N):
            for a, r in ((-0.30, 0.80), (-0.02, 0.86), (0.10, 0.965), (0.02, 1.0), (0.26, 1.035), (0.30, 0.985), (0.24, 0.93), (0.30, 0.83)):
                t = (i + a) * TAU / N
                L.append((R * r * math.cos(t), R * r * math.sin(t)))
        pen = pencere(kollar(0.95, R * 0.71, 4, 0.34, 0.2, 0.35, 0.4), R, detay)
        levha(bm, [L] + pen, 0.0, 0.4, 0.05 if detay else 0.0, 'celik', 'celik', 'cila', arka=bool(detay))
        _gobek(bm, 0.7, 0.4, detay, mil=(-0.6, 0.9))
    bitir(kur, ao=dict(dist=0.7))


def catal():
    """Palet çatalı: mil orijinde, kol +u yönünde balansa uzanır; -u tarafında iki yakut palet."""
    def kur(bm, detay):
        g = bir(0.5, daire(0, 0, 0.75), kapsul((0, 0), (6.1, 0), 0.42, 0.24), yol([(0.1, 0), (-0.9, 1.7), (-1.75, 2.5)], [0.6, 0.42, 0.36]),
                yol([(0.1, 0), (-0.9, -1.7), (-1.75, -2.5)], [0.6, 0.42, 0.36]), kapsul((6.1, -0.55), (6.1, 0.55), 0.3), kapsul((6.1, 0.55), (6.95, 0.5), 0.26, 0.16),
                kapsul((6.1, -0.55), (6.95, -0.5), 0.26, 0.16))
        levha(bm, kontur(g, (-4, -4, 8, 4), 0.1, 0.012 if detay else 0.06), 0.0, 0.4, 0.06 if detay else 0.0, 'celik', 'celik', 'cila', arka=bool(detay))
        for sg in (1, -1):
            c = Vector((-1.75, 2.45 * sg))
            d = Vector((-0.95, -0.42 * sg)).normalized()
            q = Vector((-d.y, d.x)) * 0.2
            L = [tuple(c - d * 0.35 - q), tuple(c + d * 1.0 - q), tuple(c + d * 0.86 + q), tuple(c - d * 0.35 + q)]
            levha(bm, [L], -0.04, 0.5, 0.05 if detay else 0.0, 'yakut', 'yakut', 'yakut', arka=True)
        _gobek(bm, 0.5, 0.4, detay, mil=(-0.5, 0.8))
    bitir(kur, ao=dict(dist=0.7))


def kovan():
    """Zemberek kovanı: dişli tambur (50 diş), açık yüzünde sarılı ana yay ve kare başlı mil."""
    def kur(bm, detay):
        N = 50
        R = MODUL * N / 2
        levha(bm, [dis_halkasi(N, detay), daireL(6.3, 64 if detay else 28, cw=True)], 0.0, 0.8, 0.07 if detay else 0.0, 'pirinc', 'pirinc', sirt=True)
        n = 64 if detay else 28
        torna(bm, [(6.75, 0.8), (6.75, 1.9), (6.6, 2.05), (6.32, 2.05), (6.2, 1.95), (6.2, 0.4)], (0, 0), n, ['pirinc', 'cila', 'cila', 'cila', 'koyu', 'koyu'], cap=False)
        torna(bm, [(6.2, 0.42), (1.0, 0.42)], (0, 0), n, 'koyu', cap=False)
        torna(bm, [(0.6, 0.02), (6.4, 0.02)], (0, 0), n, 'pirinc', cap=False)   # arka kapak
        # ana yay: dışta sıkı sarılı, ortada mile açılan S
        tur = 9 if detay else 6
        m = tur * (36 if detay else 14)
        prev = None
        for i in range(m + 1):
            k = i / m
            a = k * tur * TAU
            r = 1.3 + 4.75 * k ** 0.55
            c, s = math.cos(a), math.sin(a)
            ring = [bm.verts.new(P(c * (r + dr), s * (r + dr), w)) for dr, w in ((-0.06, 0.45), (-0.06, 1.7), (0.06, 1.7), (0.06, 0.45))]
            if prev:
                for j in range(3):
                    bm.faces.new((prev[j + 1], ring[j + 1], ring[j], prev[j])).material_index = S['mavi']
            prev = ring
        torna(bm, [(1.3, 0.42), (1.3, 1.95), (1.15, 2.1), (0.8, 2.1)], (0, 0), 24 if detay else 10, 'celik')
        q = 0.52
        levha(bm, [[(-q, -q), (q, -q), (q, q), (-q, q)]], 2.05, 2.9, 0.08 if detay else 0.0, 'celik', 'celik', 'celik')
        torna(bm, [(0.6, -1.0), (0.6, 0.1)], (0, 0), 10, 'celik', cap=False)
    bitir(kur, ao=dict(dist=1.2))

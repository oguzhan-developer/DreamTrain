"""Bulut Ovası yapıları ve canlıları (models/bulut_{kemer,balon,kus,balina,balina_kuyruk,balina_yuzgec}.py).

kemer ray koordinatındadır: z = 0 ray üstü, koridor |x| < 8.5 içinde her şey z ≥ 9.2.
"""
from bulut_ortak import *  # noqa: F401,F403


def corridor(o, lx=8.5, lz=9.2):
    lo = min((v.co.z for v in o.data.vertices if abs(v.co.x) < lx), default=99)
    print('[model] koridor en alçak nokta %.2f %s' % (lo, 'TAMAM' if lo >= lz else 'HATA'))


def raceme(b, p, L, r, seed):
    """Sarkan mor salkım: aşağı incelen, taç yapraklarından örülü koni."""
    rnd = random.Random(seed)
    p = V(p)
    b.lathe(p - V((0, 0, L)), [(0.01, 0.0), (r * 0.42, L * 0.3), (r * 0.72, L * 0.68), (r * 0.5, L * 0.95)], 5, 'salkim', lambda i, z: 0.68 + 0.08 * i, sm=True, a0=seed)
    n = int(9 * L + 5)
    for i in range(n):
        t = (i + 0.5) / n
        rr = r * math.sin(math.pi * min(0.97, 0.14 + 0.72 * t)) ** 0.8
        a = i * 2.39996
        d = V((math.cos(a), math.sin(a), -0.15))
        c = mixc((1.0, 1.0, 1.0), (1.0, 0.82, 0.95), t) if t < 0.8 else (1.0, 1.0, 1.0)
        leaf(b, p + V((d.x * rr, d.y * rr, -L * (1 - t))), d, 0.15, 'salkim', mul(c, rnd.uniform(0.84, 1.0)), rnd, 0.6, d + V((0, 0, 0.3)))


def kemer():
    """Rayın üstünde taş kemer: iki kaya adacığından yükselen ayaklar, örme kemer taşları, korkuluk, mor salkım, fenerler."""
    begin((0.55, -1.0, 0.12), 2.2)
    b = B()
    X = 13.4              # ayak ekseni
    RI, RO = 10.6, 12.1   # kemer iç/dış yarıçapı
    ZC = 3.1              # kemer merkezi yüksekliği
    D = 3.0               # derinlik (ray boyunca)
    tops = {}
    # ayakların bastığı kaya adacıkları
    for s in (-1, 1):
        tb = B()
        tb.bm.free()
        tb.bm, tb.cols, tb.slots, tb.sm, tb.nrm, tb.noao = b.bm, b.cols, b.slots, b.sm, b.nrm, b.noao
        tb.xf = Matrix.Translation((s * 14.0, 0, 0))
        top = lambda x, y: -0.9 + 0.12 * nz((x, y, 0), 0.5, s * 4) - 0.25 * smooth(2.6, 4.6, math.hypot(x, y))
        rim = island(tb, 4.5, 61 + s, top, 9.0, n=30, rings=5, levels=9, lobes=[(0.8 * s, 0.6, 2.2, 6.5)], tip=(s * 0.8, 0.3), amp=0.08)
        vines(tb, rim, 62 + s, 16, 2.0)
        H = lambda x, y: V((x, y, top(x, y)))
        for x, y, r, k in ((s * 2.9, -1.8, 0.7, 1), (s * 2.5, 2.4, 0.8, 2), (-s * 1.2, -3.2, 0.5, 3), (-s * 1.0, 3.3, 0.5, 4)):
            bush(tb, H(x, y), r, 70 + k + s, flower=('cicek_koyu', 'papatya', 'sari', 'salkim')[k - 1])
        for x, y, r in ((-s * 2.2, -2.6, 0.4), (s * 3.5, 0.6, 0.5), (0.2, 3.8, 0.35)):
            boulder(tb, H(x, y), r, int(r * 10) + s)
        meadow(tb, top, [(-s * 1.4, -3.0), (s * 2.4, -2.8), (-s * 1.6, 2.9), (s * 2.6, 2.6)], 63 + s, 26, 0.5)
    rnd = random.Random(5)
    deck = lambda x: ZC + RO + 0.55 - 0.0135 * x * x
    tone = lambda: 0.80 + 0.2 * rnd.random()
    # ayaklar: sıra sıra kesme taş (kemer başlangıcına kadar), kaide ve başlık silmesi
    for s in (-1, 1):
        cx = s * (RI + RO) / 2 + s * 0.35
        b.box((cx + s * 0.1, 0, -0.55), (3.3, D + 1.0, 1.1), 'tas_koyu', ch=0.1)
        b.box((cx + s * 0.05, 0, 0.12), (2.8, D + 0.6, 0.34), 'tas', ch=0.08)
        nk = 4
        hk = (ZC - 0.15 - 0.29) / nk
        for k in range(nk):                               # ayak sıraları: derz her sırada kayar
            z = 0.29 + hk * (k + 0.5)
            cut = cx + (0.28 if k % 2 else -0.28)
            for x0, x1 in ((cx - 1.2, cut), (cut, cx + 1.2)):
                b.box(((x0 + x1) / 2, 0, z), (x1 - x0 - 0.02, D + 0.1 + 0.05 * rnd.random(), hk - 0.02), 'tas' if rnd.random() < 0.8 else 'tas_koyu', ch=0.05, col=tone())
        b.box((cx, 0, ZC - 0.02), (2.7, D + 0.4, 0.26), 'tas', ch=0.06, col=0.96)
        # omuz örgüsü: kemer sırtıyla yol arasını dolduran yatay taş sıraları
        hk = 0.62
        for k in range(20):
            zz = ZC + 0.12 + k * hk
            q = zz + hk - ZC
            x = max(math.sqrt(max(0.0, RO * RO - q * q)) - 0.45, 0.0)
            first = True
            while x < 13.0:
                L = rnd.uniform(0.85, 1.35) * (0.6 if first and k % 2 else 1)
                x1 = 13.3 if x + L > 12.7 else x + L
                xc = (x + x1) / 2
                if deck(x1) - 0.1 > zz + hk * 0.6:
                    b.box((s * xc, 0, zz + hk / 2), (x1 - x - 0.03, D - 0.25 + 0.07 * rnd.random(), hk - 0.03), 'tas' if rnd.random() < 0.78 else 'tas_koyu', col=tone())
                x, first = x1, False
    # kemer taşları (voussoir): iki yüzde de okunan, bir uzun bir kısa
    N = 27
    for i in range(N):
        a0, a1 = math.pi * i / N + 0.004, math.pi * (i + 1) / N - 0.004
        key = i == N // 2
        ro = RO + (0.55 if key else 0.0 if i % 2 else 0.22)
        dd = D / 2 + (0.3 if key else 0.12 if i % 2 == 0 else 0.05)
        ri = RI - (0.12 if key else 0)
        c = tone()
        P = lambda r, a, y: b.v((r * math.cos(a), y, ZC + r * math.sin(a)), c * (0.9 if r < RI + 0.1 else 1.0))
        g = 0.06
        ringA = [P(ri, a0, -dd + g), P(ro, a0, -dd + g), P(ro, a1, -dd + g), P(ri, a1, -dd + g)]
        mm = lambda a, k: a + (k * g / RI)
        face = [P(ri + g, mm(a0, 1), -dd), P(ro - g, mm(a0, 1), -dd), P(ro - g, mm(a1, -1), -dd), P(ri + g, mm(a1, -1), -dd)]
        ringB = [P(ri, a0, dd - g), P(ro, a0, dd - g), P(ro, a1, dd - g), P(ri, a1, dd - g)]
        faceB = [P(ri + g, mm(a0, 1), dd), P(ro - g, mm(a0, 1), dd), P(ro - g, mm(a1, -1), dd), P(ri + g, mm(a1, -1), dd)]
        sl = 'tas_koyu' if i % 5 == 2 else 'tas'
        b.f(face, sl)
        b.grid([face, ringA, ringB, faceB], sl, closed=True, flip=True, sm=False)
        b.f(faceB[::-1], sl)
    # köprü yolu: kemerin üstünde hafif kambur, korkuluklu
    n = 22
    for i in range(n):
        x = -13.2 + 26.4 * (i + 0.5) / n
        w = 26.4 / n
        a = math.atan(-2 * 0.0135 * x)
        t = Matrix.Rotation(-a, 3, 'Y')
        z = deck(x)
        b.box((x, 0, z), (w * 1.02, D + 0.5, 0.3), 'tas_koyu' if i % 4 == 1 else 'tas', col=tone(), ch=0.05, tilt=t)
        for y in (-1, 1):
            b.box((x, y * (D / 2 + 0.05), z + 0.5), (w * 0.97, 0.34, 0.75), 'tas', col=tone(), ch=0.05, tilt=t)
            b.box((x, y * (D / 2 + 0.05), z + 0.95), (w * 1.0, 0.46, 0.18), 'tas', col=0.9 + 0.1 * rnd.random(), ch=0.04, tilt=t)
    for x in (-13.1, -4.4, 4.4, 13.1):
        for y in (-1, 1):
            z = deck(x)
            b.box((x, y * (D / 2 + 0.05), z + 0.7), (0.62, 0.62, 1.25), 'tas', ch=0.06)
            b.box((x, y * (D / 2 + 0.05), z + 1.4), (0.78, 0.78, 0.18), 'tas', ch=0.05)
            b.ico((x, y * (D / 2 + 0.05), z + 1.72), 0.27, 'tas', 0.95, sub=2)
    # asma dalları: ayaktan yukarı sarılıp korkuluk boyunca uzanır
    for y in (-1, 1):
        for s in (-1, 1):
            pts = []
            for i in range(15):
                t = i / 14
                if t < 0.45:
                    u = t / 0.45
                    p = V((s * (13.25 + 0.25 * math.sin(u * 9)), y * (D / 2 + 0.12 + 0.12 * math.cos(u * 9)), -0.9 + (deck(13) + 1.9) * u))
                else:
                    u = (t - 0.45) / 0.55
                    x = s * lerp(13.1, 0.6, u)
                    p = V((x, y * (D / 2 + 0.36), deck(x) + 0.72 + 0.22 * math.sin(u * 13 + s)))
                pts.append(p)
            b.tube(pts, [0.17 - 0.009 * i for i in range(15)], 5, 'govde', 0.9)
    # salkımlar ve yapraklar: kemer yüzü boyunca sarkar; koridorda kısa
    k = 0
    for y in (-1, 1):
        for i in range(46):
            x = -13.4 + 26.8 * (i + rnd.uniform(0.1, 0.9)) / 46
            dens = 0.5 + 0.5 * nz((x, y * 3, 0), 0.35, 4) + 0.35 * (abs(x) > 8)
            if dens < 0.38:
                continue
            z = deck(x) + rnd.uniform(0.15, 0.75)
            yy = y * (D / 2 + rnd.uniform(0.32, 0.62))
            L = rnd.uniform(1.0, 2.3) + (1.1 if abs(x) > 9.5 else 0)
            L = min(L, z - 9.5) if abs(x) < 9.2 else L
            raceme(b, (x, yy, z), L, rnd.uniform(0.24, 0.36), k)
            k += 1
        for i in range(210):
            x = rnd.uniform(-13.6, 13.6)
            if nz((x, y * 3, 0), 0.35, 4) < -0.35:
                continue
            p = V((x, y * (D / 2 + rnd.uniform(0.25, 0.6)), deck(x) + rnd.gauss(0.75, 0.32)))
            leaf(b, p, (0, y, 0.7), rnd.uniform(0.2, 0.32), 'yaprak' if rnd.random() < 0.7 else 'yosun', rnd.uniform(0.75, 1.0), rnd, 0.7, V((0, y, 0.8)))
        for s in (-1, 1):                              # ayak boyunca yaprak
            for i in range(60):
                u = rnd.random()
                p = V((s * (13.35 + rnd.uniform(-0.5, 0.45)), y * (D / 2 + rnd.uniform(0.05, 0.4)), lerp(-0.6, deck(13), u)))
                leaf(b, p, (s * 0.6, y, 0.4), rnd.uniform(0.18, 0.3), 'yaprak' if rnd.random() < 0.7 else 'yosun', rnd.uniform(0.75, 1.0), rnd, 0.7, V((s * 0.5, y, 0.6)))
    # ayak fenerleri: demir kolda asılı
    for s in (-1, 1):
        for y in (-1, 1):
            p = V((s * 11.6, y * (D / 2 + 0.05), 4.6))
            b.tube([p, p + V((0, y * 0.75, 0.35)), p + V((0, y * 0.95, 0.12))], 0.05, 5, 'ahsap_koyu')
            lantern(b, p + V((0, y * 0.95, 0.12)), 1.25)
    o = b.obj('kemer')
    corridor(o)
    done(23000, 1.3, 0.8)


def balon():
    """Sıcak hava balonu: 16 şişkin dilim, renkli kuşak, etek, halat ağı, hasır sepet, alev, kum torbaları. z = 0 sepet altı."""
    begin((0.4, -1.0, 0.1), 2.3)
    b = B()
    G = 16
    prof = [(0.98, 4.3), (1.5, 5.0), (2.35, 6.1), (3.05, 7.4), (3.38, 8.7), (3.28, 10.0), (2.72, 11.2), (1.75, 12.15), (0.75, 12.62), (0.02, 12.72)]
    fine = []
    for i in range(len(prof) - 1):                       # profili yumuşat (Catmull-Rom)
        q = [prof[max(0, i - 1)], prof[i], prof[i + 1], prof[min(len(prof) - 1, i + 2)]]
        for t in (0.0, 0.5):
            fine.append(tuple(0.5 * (2 * q[1][k] + (q[2][k] - q[0][k]) * t + (2 * q[0][k] - 5 * q[1][k] + 4 * q[2][k] - q[3][k]) * t * t
                                     + (3 * q[1][k] - q[0][k] - 3 * q[2][k] + q[3][k]) * t ** 3) for k in (0, 1)))
    prof = fine + [prof[-1]]
    sub = 4
    rows = []
    for i, (r, z) in enumerate(prof):
        row = []
        for j in range(G * sub):
            a = TAU * j / (G * sub)
            u = (j % sub) / sub
            bul = math.sin(math.pi * u)
            rr = r * (0.955 + 0.075 * bul)
            row.append(b.v((rr * math.cos(a), rr * math.sin(a), z), (0.78 + 0.22 * bul ** 0.6) * (0.84 + 0.16 * smooth(4.3, 9.5, z))))
        rows.append(row)

    def slot(i, j):
        g = j // sub
        i //= 2
        if i in (3, 4):                                 # kuşak: zıt renkli damalar
            return 'kumas_b' if (g + (i == 4)) % 2 else 'kumas_c'
        return ('kumas_a', 'kumas_b', 'kumas_a', 'kumas_c')[g % 4]
    b.grid(rows, slot, closed=True, sm=True)
    # etek
    n = 32
    sk = [[b.v((r * (1 + 0.03 * (k % 2)) * math.cos(TAU * k / n), r * (1 + 0.03 * (k % 2)) * math.sin(TAU * k / n), z), c) for k in range(n)] for r, z, c in ((0.86, 3.55, 0.85), (0.98, 4.3, 0.95))]
    b.grid(sk, 'kumas_a', closed=True, sm=False)
    # tepe halkası, yük halkası
    b.lathe((0, 0, 12.62), [(0.42, 0.0), (0.36, 0.12), (0.1, 0.2)], 12, 'kumas_b')
    circ = lambda r, z, m=16: [V((r * math.cos(TAU * k / m), r * math.sin(TAU * k / m), z)) for k in range(m + 1)]
    b.tube(circ(0.72, 2.75), 0.045, 5, 'ahsap_koyu', caps=False)
    for k in range(8):
        a = TAU * k / 8
        d = V((math.cos(a), math.sin(a), 0))
        b.tube([d * 0.72 + V((0, 0, 2.75)), d * 0.92 + V((0, 0, 3.9)), d * 1.5 * 0.97 + V((0, 0, 5.0))], 0.022, 3, 'halat', sm=False)
    # sepet: hasır örgü (yatay sıra gölgeli), deri kenar
    hw = 0.72
    def ring(z, k, c):
        q = []
        for i in range(24):
            t = i / 24 * 4
            s, f = int(t), t - int(t)
            x, y = [(-1 + 2 * f, -1), (1, -1 + 2 * f), (1 - 2 * f, 1), (-1, 1 - 2 * f)][s]
            m = (abs(x) ** 5 + abs(y) ** 5) ** (-0.2)    # yuvarlatılmış kare
            wv = 0.022 * (1 if (i + int(z * 20)) % 2 else -1)
            q.append(b.v((x * m * hw * k * (1 + wv), y * m * hw * k * (1 + wv), z), c))
        return q
    R = [ring(0.04 + i * 0.1, 0.86 + 0.014 * i, 0.72 + 0.28 * (i % 2)) for i in range(11)]
    b.f(R[0][::-1], 'hasir')
    b.grid(R, 'hasir', closed=True, sm=False)
    inn = [ring(1.04, 0.92, 0.7), ring(0.12, 0.8, 0.45)]
    b.grid([R[-1], inn[0], inn[1]], 'hasir', closed=True, sm=False)
    b.f(inn[1], 'ahsap', False)
    rim = [V((x, y, 1.08)) for x, y in ((-hw, -hw * 0.6), (-hw * 0.6, -hw), (hw * 0.6, -hw), (hw, -hw * 0.6), (hw, hw * 0.6), (hw * 0.6, hw), (-hw * 0.6, hw), (-hw, hw * 0.6), (-hw, -hw * 0.6))]
    b.tube(rim, 0.075, 6, 'ahsap_koyu', caps=False)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.tube([V((sx * 0.62, sy * 0.62, 1.05)), V((sx * 0.51, sy * 0.51, 2.75))], 0.03, 4, 'ahsap_koyu', sm=False)
            b.tube([V((sx * 0.5, sy * 0.74, 1.0)), V((sx * 0.5, sy * 0.82, 0.8))], 0.015, 3, 'halat', sm=False)
            b.ico((sx * 0.5, sy * 0.86, 0.62), 0.17, 'halat', 0.95, sub=1, sc=(0.8, 0.8, 1.2))
    # ocak ve alev
    b.lathe((0, 0, 2.45), [(0.2, 0.0), (0.24, 0.12), (0.16, 0.34)], 8, 'ahsap_koyu', sm=False, cap_bot=True)
    b.lathe((0, 0, 2.8), [(0.10, 0.0), (0.17, 0.22), (0.10, 0.6), (0.01, 0.95)], 8, 'isik')
    b.obj('balon')
    done(4800, 1.2, 0.7)


def kus():
    """Süzülen turna: uzun boyun, geriye uzanan bacaklar, parmaklı kanat uçları. Baş -Y (oyunda +Z), kanatlar ±X (açıklık ~2.4 m)."""
    begin((0.6, -1.0, 0.7), 2.4)
    b = B()
    ys = [(-1.02, 0.02, 0.035), (-0.92, 0.03, 0.055), (-0.82, 0.02, 0.05), (-0.55, 0.0, 0.038), (-0.36, -0.01, 0.075), (-0.15, -0.02, 0.135), (0.1, -0.02, 0.13), (0.3, 0.0, 0.075), (0.48, 0.01, 0.03)]
    b.tube([V((0, y, z)) for y, z, _ in ys], [r for *_, r in ys], 7, 'kus', lambda t: 1.0)
    b.lathe((0, 0, 0), [(0, 0)], 3, 'kus', cap_top=False)
    b.tube([V((0, -0.99, 0.03)), V((0, -1.26, 0.0))], [0.026, 0.004], 5, 'gaga')
    b.ico((0, -0.93, 0.075), 0.035, 'kumas_a', sub=1, sc=(1, 1.4, 0.6))
    for s in (-1, 1):
        b.tube([V((s * 0.035, 0.35, -0.03)), V((s * 0.04, 0.95, -0.02))], [0.014, 0.01], 3, 'kus_koyu', sm=False)
        # kanat: 7 istasyon; hücum kenarı, orta, firar kenarı; uç tüyler koyu ve ayrık
        st = [(0.08, -0.22, 0.20), (0.3, -0.30, 0.22), (0.55, -0.32, 0.18), (0.8, -0.26, 0.16), (1.0, -0.17, 0.17)]
        rows = []
        for x, y0, y1 in st:
            rows.append([b.v((s * x, y0, 0.05 + 0.03 * x)), b.v((s * x, lerp(y0, y1, 0.35), 0.085 + 0.03 * x)), b.v((s * x, lerp(y0, y1, 0.68), 0.05 + 0.03 * x)), b.v((s * x, y1, 0.03 + 0.03 * x), 0.95)])
        b.grid(rows, lambda i, j: 'kus_koyu' if j == 2 and i > 1 else 'kus', flip=(s > 0), sm=True)
        for i in range(5):
            y = lerp(-0.16, 0.15, i / 4)
            L = 0.42 - 0.05 * i
            b.poly([(s * 0.98, y - 0.035, 0.08), (s * (1.0 + L * 0.7), y - 0.03 + 0.06 * i * 0.6, 0.10), (s * (1.0 + L), y + 0.02 + 0.07 * i, 0.11), (s * 0.98, y + 0.05, 0.075)], 'kus_koyu')
    for i in range(3):
        a = (i - 1) * 0.22
        b.poly([(-0.03, 0.4, 0.01), (0.03, 0.4, 0.01), (0.05 + math.sin(a) * 0.3, 0.68, 0.0), (-0.05 + math.sin(a) * 0.3, 0.68, 0.0)], 'kus')
    b.obj('kus')
    done(420, 0.2, 0.4)

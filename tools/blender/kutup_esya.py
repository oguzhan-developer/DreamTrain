"""Yakın plan eşyalar: okuma masası, okuma köşesi (berjer), kitap yığını, küçük gök küresi; uçan kitap, sayfa ve
hayalet saatin parçaları (kadran, akrep, yelkovan)."""
import math

from kutup_ortak import LEATHER, PAGE, PAL, PI, TAU, UP, Kit, Matrix, V, cmul, done, hex_rgb, random, smooth, start
from kutup_yapi import candle, globe

PAL['kapak'] = '#ffffff'      # uçan kitabın cildi: oyunda örnek rengiyle boyanır
RX = Matrix.Rotation(PI / 2, 3, 'X')


def book_flat(k, c, w, d, t, ang, col):
    """Yatık kapalı kitap: iki kapak, içeride sayfa bloğu, yuvarlak sırt."""
    k.mx = Matrix.Translation(c) @ Matrix.Rotation(ang, 4, 'Z')
    cv = 0.018
    k.box(-w / 2, w / 2, -d / 2, d / 2, 0, cv, 'kitap', col, 'flrbd')
    k.box(-w / 2, w / 2, -d / 2, d / 2, t - cv, t, 'kitap', col, 'flrbtd')
    k.box(-w / 2 + 0.01, w / 2 - 0.03, -d / 2 + 0.03, d / 2 - 0.03, cv, t - cv, 'kagit', 0.85, 'frb')
    k.group += 1
    a = [(-w / 2, 0.0), (-w / 2 - 0.03, t * 0.25), (-w / 2 - 0.035, t * 0.5), (-w / 2 - 0.03, t * 0.75), (-w / 2, t)]
    for (xa, za), (xb, zb) in zip(a, a[1:]):
        k.face([(xa, -d / 2, za), (xa, d / 2, za), (xb, d / 2, zb), (xb, -d / 2, zb)], 'kitap', cmul(col, 0.95), out=(-1, 0, 0))
    for y, o in ((-d / 2 + 0.012, -1), (d / 2 - 0.012, 1)):      # sırt ucu (şiraze)
        k.face([(x, y, z) for x, z in a] + [(-w / 2 + 0.02, y, t), (-w / 2 + 0.02, y, 0)], 'kagit', 0.6, out=(0, o, 0))
    k.mx = Matrix.Identity(4)


def book_open(k, c, w, d, ang, tilt=0.0, col=(0.2, 0.05, 0.03)):
    """Açık kitap: sayfalar sırttan iki yana kabarır; satır izi yerine silik sütun gölgesi (yazı yok)."""
    k.mx = Matrix.Translation(c) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X')
    k.box(-w - 0.02, w + 0.02, -d / 2 - 0.02, d / 2 + 0.02, 0, 0.02, 'kitap', col, 'flrbt')
    n = 7
    for s in (-1, 1):
        top = [(s * w * i / n, 0.03 + 0.09 * math.sin(PI * min(1, (i / n) * 1.0) * 0.86 + 0.25) * (1 - 0.35 * i / n)) for i in range(n + 1)]
        k.sheet([[(x, y, z) for y in (-d / 2, d / 2)] for x, z in top], 'kagit', lambda i, j: 0.72 + 0.28 * smooth(0, 2.5, i), out=UP)
        for y, o in ((-d / 2, -1), (d / 2, 1)):
            k.group += 1
            for (xa, za), (xb, zb) in zip(top, top[1:]):
                k.face([(xa, y, 0.02), (xb, y, 0.02), (xb, y, zb), (xa, y, za)], 'kagit', 0.75, out=(0, o, 0))
        x, z = top[-1]
        k.face([(x, -d / 2, 0.02), (x, d / 2, 0.02), (x, d / 2, z), (x, -d / 2, z)], 'kagit', 0.8, out=(s, 0, 0))
    k.mx = Matrix.Identity(4)


def stack(k, x, y, z, n, seed, s=1.0):
    r = random.Random(seed)
    for _ in range(n):
        t = r.uniform(0.07, 0.17) * s
        w, d = r.uniform(0.42, 0.62) * s, r.uniform(0.32, 0.44) * s
        book_flat(k, (x + r.uniform(-0.04, 0.04), y + r.uniform(-0.04, 0.04), z), w, d, t, r.uniform(-0.5, 0.5) + (PI if r.random() < 0.4 else 0), cmul(r.choice(LEATHER), r.uniform(0.8, 1.1)))
        z += t
    return z


def desk_lamp(k, x, y, z, s=1.0):
    """Yeşil opal abajurlu pirinç masa lambası."""
    p = V((x, y, z))
    k.lathe(p, [(0.2 * s, 0), (0.2 * s, 0.03 * s), (0.12 * s, 0.07 * s), (0.04 * s, 0.1 * s), (0.035 * s, 0.3 * s), (0.06 * s, 0.34 * s), (0.03 * s, 0.38 * s), (0.03 * s, 0.62 * s)], 'yaldiz', sides=12)
    n, m = 14, 5                                   # yarım silindir abajur
    L, R = 0.36 * s, 0.17 * s
    c = p + UP * 0.62 * s
    g = []
    for i in range(m + 3):
        a = -0.15 + (PI + 0.3) * i / (m + 2)
        g.append([c + V((u * L, math.cos(a) * R, math.sin(a) * R * 0.95)) for u in (-1, -0.92, 0, 0.92, 1)])
    k.sheet(g, 'abajur', lambda i, j: (0.62 + 0.38 * math.sin(PI * i / (m + 2))) * (0.75 if j in (0, 4) else 1.0), out=lambda q: (q[0] + q[2]) / 2 - c, two=False)
    for sx in (-1, 1):
        k.face([row[0 if sx < 0 else 4] for row in g], 'abajur', 0.7, out=(sx, 0, 0))
    k.face([g[0][0], g[0][4], g[-1][4], g[-1][0]], 'alev', 0.9, out=(0, 0, -1))
    k.tube([c + UP * R * 0.94, c + UP * (R + 0.07 * s)], 0.025 * s, 'yaldiz', sides=6, cap1=True)


def turned_leg(k, x, y, h, r=0.09):
    k.lathe((x, y, 0), [(r * 0.8, -0.6), (r * 0.8, 0.02), (r * 1.1, 0.08), (r * 0.7, 0.16), (r * 0.6, 0.3), (r * 1.2, h * 0.52), (r * 1.25, h * 0.62), (r * 0.6, h * 0.72), (r * 1.1, h * 0.78), (r * 1.1, h * 0.82), (r * 0.8, h * 0.84)], 'ceviz', sides=9)
    k.box(x - r * 1.15, x + r * 1.15, y - r * 1.15, y + r * 1.15, h * 0.82, h, 'ceviz', faces='flrb')


def chair(k, x, y, ang):
    """Deri oturaklı, oymalı sırtlı okuma sandalyesi."""
    k.mx = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(ang, 4, 'Z')
    for sx in (-1, 1):
        k.tube([(sx * 0.27, -0.26, -0.5), (sx * 0.27, -0.26, 0.55)], 0.035, 'ceviz', sides=5)
        k.tube([(sx * 0.27, 0.3, -0.5), (sx * 0.26, 0.26, 0.55), (sx * 0.26, 0.3, 1.1), (sx * 0.27, 0.4, 1.5)], 0.035, 'ceviz', sides=5, cap1=True)
        k.tube([(sx * 0.27, -0.26, 0.2), (sx * 0.27, 0.28, 0.2)], 0.02, 'ceviz', sides=4)
    k.box(-0.33, 0.33, -0.32, 0.32, 0.5, 0.58, 'ceviz', faces='flrbd')
    k.lathe((0, 0, 0.58), [(0.42, 0), (0.43, 0.04), (0.36, 0.09), (0.0, 0.1)], 'yesil', sides=12, sc=(0.76, 0.74))
    k.sheet([[(x2, 0.27 + 0.13 * smooth(0.7, 1.5, z) + 0.03 * (1 - (x2 / 0.25) ** 2) - 0.03, z) for x2 in (-0.25, -0.12, 0, 0.12, 0.25)] for z in (0.85, 1.15, 1.42)], 'yesil', 0.95, out=(0, -1, 0))
    k.sheet([[(x2, 0.33 + 0.13 * smooth(0.7, 1.5, z), z) for x2 in (-0.25, 0, 0.25)] for z in (0.85, 1.15, 1.42)], 'ceviz', 0.95, out=(0, 1, 0))
    k.tube([(-0.29, 0.4, 1.46), (-0.12, 0.41, 1.54), (0, 0.42, 1.6), (0.12, 0.41, 1.54), (0.29, 0.4, 1.46)], 0.045, 'ceviz', sides=5, cap0=True, cap1=True)
    k.mx = Matrix.Identity(4)


def masa():
    """Uzun okuma masası (ray boyunca 5,6 m): deri altlıklar, üç yeşil lamba, açık kitaplar, sandalyeler."""
    start((0.5, -1.0, 0.45), 2.3)
    k = Kit()
    L, D, H = 2.8, 0.72, 1.12
    k.molding(-L, L, [(-D + 0.1, H - 0.02), (-D, H), (-D - 0.02, H + 0.04), (-D, H + 0.08)], 'mese')
    k.box(-L, L, -D, D, H, H + 0.08, 'mese', 1.0, 'lrbt')
    k.box(-L + 0.12, L - 0.12, -D + 0.1, D - 0.1, H - 0.2, H, 'ceviz', faces='flrb')
    for x in (-1.85, 0, 1.85):                     # çekmece kulpları
        k.lathe((x, -D + 0.1, H - 0.11), [(0.03, 0), (0.035, 0.03), (0, 0.045)], 'yaldiz', sides=6, rot=RX)
        k.box(x - 0.7, x + 0.7, -D + 0.085, -D + 0.1, H - 0.175, H - 0.04, 'mese', 0.8, 'flrtd')
    for x in (-L + 0.25, 0, L - 0.25):
        for y in (-D + 0.2, D - 0.2):
            turned_leg(k, x, y, H - 0.02)
    k.tube([(-L + 0.25, 0, 0.28), (L - 0.25, 0, 0.28)], 0.05, 'ceviz', sides=6)
    for x in (-L + 0.25, 0, L - 0.25):
        k.tube([(x, -D + 0.2, 0.28), (x, D - 0.2, 0.28)], 0.045, 'ceviz', sides=5)
    zt = H + 0.081
    for i, x in enumerate((-1.85, 0.0, 1.85)):
        k.box(x - 0.42, x + 0.42, -0.64, -0.14, zt, zt + 0.008, 'yesil', 1.0, 'ft')
        desk_lamp(k, (-1.25, 0.75, 1.75)[i], 0.14, zt, 1.15)
    book_open(k, (-1.85, -0.4, zt + 0.01), 0.27, 0.4, 0.12, col=LEATHER[0])
    book_open(k, (1.9, -0.38, zt + 0.01), 0.25, 0.36, -0.2, col=LEATHER[3])
    stack(k, 0.1, -0.05, zt, 4, 3)
    stack(k, -2.4, 0.3, zt, 3, 5)
    stack(k, 2.35, 0.22, zt, 5, 8, 0.95)
    # mürekkep hokkası ve kalem
    k.lathe((0.0, -0.42, zt), [(0.07, 0), (0.075, 0.07), (0.035, 0.1), (0.035, 0.13), (0, 0.13)], 'lacivert', sides=8)
    k.sheet([[(0.02, -0.42, zt + 0.1), (0.03, -0.42, zt + 0.1)], [(0.09, -0.38, zt + 0.3), (0.15, -0.4, zt + 0.28)], [(0.16, -0.33, zt + 0.5), (0.2, -0.34, zt + 0.48)]], 'kagit', 1.0, two=True)
    chair(k, -1.8, -1.12, PI + 0.12)
    chair(k, 0.25, -1.2, PI - 0.35)
    chair(k, 1.7, 1.1, 0.1)
    chair(k, -1.0, 1.08, -0.06)
    done(k, 'masa', 5600, ao_dist=0.45)


def koltuk():
    """Okuma köşesi: kapitone berjer, ayaklı lamba, yuvarlak sehpa, halı."""
    start((0.6, -1.0, 0.4), 2.3)
    k = Kit()
    # halı
    k.box(-1.7, 1.7, -1.35, 1.25, 0.0, 0.025, 'kadife', 0.75, 'flrbt')
    for a, b, m, c in ((1.55, 1.12, 'yaldiz', 0.75), (1.5, 1.07, 'lacivert', 0.9), (1.2, 0.8, 'yaldiz', 0.75), (1.15, 0.76, 'kadife', 0.95)):
        z = 0.027 + 0.003 * (1.6 - a)
        k.face([(-a, -b - 0.05, z), (a, -b - 0.05, z), (a, b - 0.05, z), (-a, b - 0.05, z)], m, c, out=UP)
    k.mx = Matrix.Translation((-0.25, 0.25, 0)) @ Matrix.Rotation(-0.25, 4, 'Z')
    for sx in (-1, 1):
        for y in (-0.42, 0.42):
            k.lathe((sx * 0.42, y, 0), [(0.03, 0.0), (0.06, 0.05), (0.035, 0.12), (0.07, 0.26)], 'ceviz', sides=7)
    k.box(-0.52, 0.52, -0.5, 0.5, 0.24, 0.46, 'kadife', 0.85, 'flrbd', ch=0.06)
    n = 8                                          # minder
    k.sheet([[(-0.4 + 0.8 * i / n, -0.54 + 0.98 * j / 6, 0.46 + 0.19 * (math.sin(PI * (0.08 + 0.84 * i / n)) * math.sin(PI * (0.08 + 0.84 * j / 6))) ** 0.35) for j in range(7)] for i in range(n + 1)], 'kadife', 1.0, out=UP)
    k.face([(-0.4, -0.54, 0.46), (0.4, -0.54, 0.46), (0.4, -0.54, 0.56), (-0.4, -0.54, 0.56)], 'kadife', 0.9, out=(0, -1, 0))
    # sırt: kapitone
    nx, nz = 12, 12
    def back(i, j, o=0.0):
        u, t = -1 + 2 * i / nx, j / nz
        w = 0.44 + 0.05 * math.sin(PI * t)
        z = 0.55 + 1.02 * t + 0.1 * (1 - u * u) * smooth(0.6, 1, t)
        dimple = 0.035 * abs(math.sin(u * PI * 1.5 + PI * t * 3)) ** 0.5 + 0.035 * abs(math.sin(u * PI * 1.5 - PI * t * 3)) ** 0.5
        y = 0.34 + 0.2 * t - dimple - 0.16 * abs(u) ** 6
        return V((u * w, y, z)), dimple / 0.07
    k.sheet([[back(i, j)[0] for j in range(nz + 1)] for i in range(nx + 1)], 'kadife', lambda i, j: 0.55 + 0.45 * back(i, j)[1], out=(0, -1, 0))
    k.sheet([[V((-0.46 + 0.92 * i / 4, 0.52 + 0.2 * j / 3, 0.4 + 1.2 * j / 3 + (0.1 * (1 - ((i - 2) / 2) ** 2) if j == 3 else 0))) for j in range(4)] for i in range(5)], 'kadife', 0.85, out=(0, 1, 0))
    for sx in (-1, 1):                             # kanatlar ve kolçaklar
        prof = [(0.5, 1.64), (0.22, 1.58), (0.1, 1.3), (0.16, 1.02), (-0.1, 0.9), (-0.46, 0.86), (-0.54, 0.76), (-0.52, 0.4), (0.5, 0.4)]
        inn, ot = sx * 0.4, sx * 0.56
        for x, d in ((inn, -sx), (ot, sx)):
            k.face([(x, y, z) for y, z in prof], 'kadife', 0.9, out=(d, 0, 0))
        k.group += 1
        for (ya, za), (yb, zb) in zip(prof[:-1], prof[1:-1]):
            k.face([(inn, ya, za), (ot, ya, za), (ot, yb, zb), (inn, yb, zb)], 'kadife', 1.0, out=(0, zb - za, -(yb - ya)))
        k.tube([(ot - sx * 0.02, 0.5, 0.42), (ot - sx * 0.02, -0.52, 0.42)], 0.02, 'yaldiz', sides=4)
        k.lathe((sx * 0.48, -0.55, 0.8), [(0.1, 0), (0.09, 0.03), (0.0, 0.05)], 'yaldiz', sides=10, rot=RX)
    k.mx = Matrix.Identity(4)
    book_open(k, (-0.33, 0.0, 0.67), 0.17, 0.26, -0.1, col=LEATHER[5])
    # ayaklı lamba
    p = V((-1.25, 0.65, 0))
    k.lathe(p, [(0.26, 0), (0.26, 0.05), (0.1, 0.1), (0.04, 0.2), (0.03, 0.9), (0.06, 0.95), (0.03, 1.0), (0.025, 1.9)], 'yaldiz', sides=12)
    k.lathe(p + UP * 1.8, [(0.44, 0), (0.4, 0.12), (0.2, 0.44)], 'abajur', lambda q: 1.0 - 0.35 * smooth(1.8, 2.25, q.z), sides=16)
    k.lathe(p + UP * 1.8, [(0.0, 0.03), (0.42, 0.02)], 'alev', 0.8, sides=16)
    k.lathe(p + UP * 1.8, [(0.45, -0.02), (0.46, 0.0), (0.45, 0.02)], 'yaldiz', sides=16)
    k.lathe(p + UP * 2.24, [(0.2, 0), (0.1, 0.05), (0.05, 0.12), (0, 0.16)], 'yaldiz', sides=10)
    # sehpa
    q = V((0.95, -0.1, 0))
    for i in range(3):
        a = TAU * i / 3 + 0.4
        d = V((math.cos(a), math.sin(a), 0))
        k.tube([q + UP * 0.38, q + d * 0.16 + UP * 0.22, q + d * 0.32 + UP * 0.03], [0.035, 0.03, 0.035], 'ceviz', sides=5, cap1=True)
    k.lathe(q, [(0.03, 0.3), (0.06, 0.4), (0.035, 0.5), (0.08, 0.66), (0.1, 0.7), (0.42, 0.72), (0.44, 0.75), (0.42, 0.78), (0.0, 0.78)], 'mese', sides=18)
    z = stack(k, 0.9, -0.05, 0.785, 3, 21, 0.75)
    k.lathe((1.18, -0.25, 0.785), [(0.09, 0), (0.1, 0.015), (0.04, 0.02), (0.05, 0.06), (0.065, 0.09)], 'tas', sides=10)
    stack(k, 1.15, 0.75, 0.02, 6, 33, 1.0)
    done(k, 'koltuk', 5200, ao_dist=0.4)


def yigin():
    """Yere yığılmış kitap kuleleri; en yükseğinde açık kitap ve şamdan."""
    start((0.5, -1.0, 0.35), 2.2)
    k = Kit()
    z = stack(k, 0, 0, 0, 13, 4, 1.5)
    book_open(k, (0, 0, z), 0.36, 0.5, 0.3, col=LEATHER[1])
    stack(k, 0.95, 0.2, 0, 8, 9, 1.4)
    z3 = stack(k, -0.85, 0.35, 0, 10, 14, 1.35)
    candle(k, (-0.85, 0.35, z3 + 0.1), 0.42, 0.06)
    stack(k, 0.45, -0.75, 0, 4, 19, 1.3)
    stack(k, -0.75, -0.65, 0, 2, 25, 1.4)
    k.mx = Matrix.Translation((1.32, -0.45, 0)) @ Matrix.Rotation(-0.3, 4, 'Z') @ Matrix.Rotation(-0.32, 4, 'Y')
    for x in (0.0, 0.12):                           # yığına yaslanan kitap: iki kapak, sayfa bloğu, sırt
        k.box(x, x + 0.02, -0.24, 0.26, 0, 0.78, 'kitap', LEATHER[6], 'flrbt')
    k.box(0.02, 0.12, -0.2, 0.23, 0.02, 0.75, 'kagit', 0.85, 'fbt')
    k.box(0.0, 0.14, 0.25, 0.29, 0, 0.78, 'kitap', LEATHER[6], 'lrbt')
    k.mx = Matrix.Identity(4)
    done(k, 'yigin', 4200, ao_dist=0.4)


def kucuk_kure():
    """Ayaklı gök küresi (2,3 m)."""
    start((0.5, -1.0, 0.3), 2.2)
    k = Kit()
    c = V((0, 0, 1.5))
    R = 0.62
    globe(k, c, R, segs=22, rings=12, seed=12)
    k.ring(c, R + 0.07, 0.03, 'yaldiz', seg=30, sides=5, axis='y')
    k.lathe(c, [(R + 0.12, -0.05), (R + 0.3, -0.05), (R + 0.32, 0.0), (R + 0.3, 0.03), (R + 0.12, 0.03), (R + 0.12, -0.05)], lambda i, q: 'yaldiz' if i == 2 else 'ceviz', sides=30)
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        d = V((math.cos(a), math.sin(a), 0))
        k.lathe(d * (R + 0.2), [(0.05, -0.5), (0.06, 0.03), (0.09, 0.08), (0.05, 0.16), (0.045, 0.4), (0.085, 0.75), (0.09, 0.95), (0.05, 1.05), (0.08, 1.15), (0.05, 1.3), (0.06, 1.46)], 'ceviz', sides=8)
        k.tube([d * (R + 0.2) + UP * 0.4, UP * 0.42], 0.035, 'ceviz', sides=5)
    k.lathe((0, 0, 0.3), [(0.05, 0), (0.12, 0.06), (0.12, 0.2), (0.06, 0.28), (0.05, 0.42), (0.1, 0.5)], 'yaldiz', sides=10)
    done(k, 'kucuk_kure', 3200, ao_dist=0.4)


# ----------------------------------------------------------------------------- uçan kitap, sayfa, hayalet saat
def kitap():
    """Uçan açık kitap: sırt Y boyunca x = 0'da, kanatlar ±x (kanat çırpma oyunda). Kapak beyaz (örnek rengi)."""
    start((0.6, -1.0, 0.8), 2.4)
    k = Kit()
    n, W, D = 5, 0.72, 0.5
    for s in (-1, 1):
        X = [0.02 + (W - 0.02) * i / n for i in range(n + 1)]
        k.sheet([[(s * x, y, 0.0) for y in (-D, D)] for x in X], 'kapak', 1.0, out=(0, 0, -1), two=True)
        th = lambda i: 0.035 + 0.075 * math.sin(PI * (0.15 + 0.75 * i / n))
        k.sheet([[(s * x * 0.94, y, th(i)) for y in (-D + 0.05, -D * 0.3, D * 0.3, D - 0.05)] for i, x in enumerate(X)], 'kagit', lambda i, j: 0.7 + 0.3 * i / n, out=UP)
        for y, o in ((-D + 0.05, -1), (D - 0.05, 1)):
            k.group += 1
            for i in range(n):
                k.face([(s * X[i] * 0.94, y, 0.01), (s * X[i + 1] * 0.94, y, 0.01), (s * X[i + 1] * 0.94, y, th(i + 1)), (s * X[i] * 0.94, y, th(i))], 'kagit', 0.72, out=(0, o, 0))
        k.face([(s * W * 0.94, -D + 0.05, 0.01), (s * W * 0.94, D - 0.05, 0.01), (s * W * 0.94, D - 0.05, th(n)), (s * W * 0.94, -D + 0.05, th(n))], 'kagit', 0.8, out=(s, 0, 0))
        # kabarmış birkaç sayfa
        k.sheet([[(s * x * 0.9, y, th(i) + 0.02 + 0.16 * (i / n) ** 1.5) for y in (-D + 0.07, D - 0.07)] for i, x in enumerate(X)], 'kagit', lambda i, j: 0.8 + 0.2 * i / n, two=True)
    k.lathe((0, -D, -0.02), [(0.05, 0), (0.05, 2 * D)], 'kapak', 0.8, sides=8, rot=Matrix.Rotation(-PI / 2, 3, 'X'))
    done(k, 'kitap', 500, ground=None, ao_dist=0.15, strength=0.4)


def sayfa():
    """Kıvrık tek sayfa (iki yüzü oyunda DoubleSide)."""
    start((0.6, -1.0, 0.8), 2.4)
    k = Kit()
    n = 6
    k.sheet([[(-0.24 + 0.48 * i / n, -0.34 + 0.68 * j / 4, 0.09 * math.sin(PI * i / n * 1.3 + 0.4) + 0.05 * math.sin(j * 1.1)) for j in range(5)] for i in range(n + 1)], 'kagit', lambda i, j: 0.85 + 0.15 * math.sin(i), out=UP)
    done(k, 'sayfa', 60, ground=None, ao_dist=0.05, strength=0.1)


def kadran():
    """Hayalet saatin birim yarıçaplı ajurlu kadranı: çift halka, dakika dişleri, on iki yaprak, kıvrımlı göbek."""
    start((0.1, -1.0, 0.1), 2.4)
    k = Kit()
    k.ring((0, 0, 0), 1.0, 0.035, 'yaldiz', seg=72, sides=5)
    k.ring((0, 0, 0), 0.86, 0.014, 'yaldiz', seg=72, sides=4)
    k.ring((0, 0, 0), 0.4, 0.012, 'yaldiz', seg=40, sides=4)
    for i in range(60):
        a = TAU * i / 60
        d, s = V((math.sin(a), 0, math.cos(a))), V((math.cos(a), 0, -math.sin(a)))
        if i % 5 == 0:
            w = 0.034 if i % 15 == 0 else 0.022
            r0 = 0.6 if i % 15 == 0 else 0.67
            k.face([d * r0, d * (r0 + 0.07) + s * w, d * 0.85, d * (r0 + 0.07) - s * w], 'yaldiz', 1.0, out=(0, -1, 0))
            pts = [d * 0.4, d * 0.48 + s * 0.07, d * 0.57 + s * 0.05, d * 0.57 - s * 0.02]
            k.tube(pts, [0.012, 0.011, 0.009, 0.005], 'yaldiz', sides=4)
            k.tube([V((p.x, p.y, p.z)) - s * 2 * p.dot(s) for p in pts], [0.012, 0.011, 0.009, 0.005], 'yaldiz', sides=4)
        else:
            k.face([d * 0.88 - s * 0.005, d * 0.88 + s * 0.005, d * 0.96 + s * 0.005, d * 0.96 - s * 0.005], 'yaldiz', 0.8, out=(0, -1, 0))
    done(k, 'kadran', 4200, ground=None, ao_dist=0.05, strength=0.1, grime=0.02)


def _ibre(name, L, w):
    start((0.1, -1.0, 0.1), 2.4)
    k = Kit()
    f = (0, -1, 0)
    k.face([(-w * 0.4, 0, -L * 0.2), (w * 0.4, 0, -L * 0.2), (w * 0.3, 0, L * 0.55), (-w * 0.3, 0, L * 0.55)], 'demir', 1.0, out=f)
    k.ring((0, 0, L * 0.64), w * 1.5, w * 0.35, 'demir', seg=16, sides=4)
    k.face([(-w * 0.9, 0, L * 0.76), (0, 0, L * 0.72), (w * 0.9, 0, L * 0.76), (0, 0, L)], 'demir', 1.0, out=f)
    k.ring((0, 0, 0), w * 1.3, w * 0.5, 'demir', seg=16, sides=4)
    k.ring((0, 0, -L * 0.24), w * 0.9, w * 0.3, 'demir', seg=12, sides=4)
    done(k, name, 400, ground=None, ao_dist=0.05, strength=0.1, grime=0.02)


def akrep():
    _ibre('akrep', 0.5, 0.045)


def yelkovan():
    _ibre('yelkovan', 0.8, 0.034)

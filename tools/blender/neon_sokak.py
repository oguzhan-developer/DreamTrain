"""Neon Şehir sokak modelleri: lamba, elektrik direği (telleriyle), araba, minibüs, ağaç, köşe seti (otomat, bisiklet, saksı),
ray kenarı çiti, bordür, şemsiyeli yaya, yaya köprüsü, çelik viyadük ve metro. models/neon_*.py sarmalayıcıları.
Kaldırım kenarı modellerinde -Y raya bakar, x cadde boyuncadır; arabada ve yayada -Y gidiş yönüdür."""
import math

from mathutils import Matrix, Vector

from neon_ortak import Kit, NEON, Rz, T, TAU, V, awning, done, icon, outline, rail, sign_face, start


def Rx(deg):
    return Matrix.Rotation(math.radians(deg), 4, 'X')


def Ry(deg):
    return Matrix.Rotation(math.radians(deg), 4, 'Y')


# ============================================================================= lamba (ızgara: 30 m; başı y = -2,6, z = 7,9)
def lamba():
    start()
    k = Kit(5)
    k.lathe((0, 0, -0.3), [(0.24, 0), (0.24, 0.5), (0.2, 0.62), (0.13, 0.7), (0.105, 1.6), (0.12, 1.64), (0.12, 1.72), (0.095, 1.78), (0.07, 7.0)], 'metal_koyu', 1, 10)
    arm = [(0, 0, 6.6), (0, -0.15, 7.45), (0, -0.7, 7.95), (0, -1.5, 8.1), (0, -2.1, 8.1)]
    k.tube(arm, [0.07, 0.065, 0.055, 0.05, 0.05], 'metal_koyu', 1, 8)
    k.tube([(0, 0, 6.2), (0, -0.75, 7.0), (0, -1.45, 8.05)], 0.022, 'metal_koyu', 1, 5)
    k.push(T(0, -2.6, 8.0))                          # yassı gövdeli baş
    k.loft([[(x * w, y * d, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, d, z in ((0.17, 0.52, -0.02), (0.2, 0.56, 0.03), (0.15, 0.5, 0.12), (0.06, 0.4, 0.16))], 'metal_koyu', 1, False)
    k.flat(-0.15, 0.15, -0.48, 0.42, -0.02, 'isik', 1, up=False)
    k.pop()
    # kaldırım tarafında alçak fener
    k.tube([(0, 0, 3.9), (0, 0.5, 4.05), (0, 0.75, 4.0)], 0.03, 'metal_koyu', 1, 6)
    k.lathe((0, 0.75, 3.52), [(0.09, 0), (0.17, 0.05), (0.19, 0.36)], 'isik', 0.85, 8, cap0=True, cap1=False)
    k.lathe((0, 0.75, 3.88), [(0.26, -0.02), (0.24, 0.05), (0.06, 0.16)], 'metal_koyu', 1, 8, cap0=True)
    # çiçek sepeti ve çöp uyarısı yerine küçük bayrak: yazısız şerit
    k.box(-0.02, 0.02, -0.95, -0.12, 5.75, 5.79, 'metal_koyu')
    k.box(-0.02, 0.02, -0.95, -0.12, 4.05, 4.09, 'metal_koyu')
    for s in (90, -90):
        k.push(T(0.012 if s > 0 else -0.012, -0.9 if s > 0 else -0.16, 4.09) @ Rz(s))
        k.quad(0, 0.74, 0, 1.66, 'tente_kirmizi', 0.9)
        icon(k, 0.37, 1.15, 0.22, 'kumas', 0.9, 'dalga', -0.006)
        icon(k, 0.37, 0.5, 0.2, 'kumas', 0.9, 'daire', -0.006)
        k.pop()
    done(k, 'lamba', 900, ao=0.6, dirt=0.05, view=(1, -0.8, 0.1))


# ============================================================================= elektrik direği: 30 m aralıkla teller sürekli
def direk():
    start()
    k = Kit(6)
    k.lathe((0, 0, -0.8), [(0.17, 0), (0.12, 10.6)], 'beton', 1, 9)
    for i in range(7):                               # tırmanma basamakları
        z = 2.4 + i * 0.75
        s = 1 if i % 2 else -1
        k.tube([(0, 0, z), (0.34 * s, 0, z)], 0.014, 'metal', 1, 3)
    hang = []
    for z, w, n in ((9.2, 1.1, 4), (8.3, 0.9, 3)):
        k.box(-0.05, 0.05, -w, w, z - 0.06, z + 0.06, 'metal', 0.9)
        k.tube([(0.07, w * 0.7, z), (0.07, 0, z - 0.6)], 0.02, 'metal', 1, 3)
        k.tube([(0.07, -w * 0.7, z), (0.07, 0, z - 0.6)], 0.02, 'metal', 1, 3)
        for i in range(n):
            y = -w + 0.1 + (2 * w - 0.2) * i / (n - 1)
            k.lathe((0, y, z + 0.06), [(0.05, 0), (0.075, 0.05), (0.045, 0.09), (0.07, 0.14), (0.03, 0.2)], 'kumas', 0.9, 6)
            hang.append((y, z + 0.24, 0.55 + 0.05 * i, 0.016))
    # trafo
    k.lathe((0, 0.52, 6.5), [(0.3, 0), (0.33, 0.06), (0.33, 1.0), (0.3, 1.08), (0.12, 1.16)], 'metal', 0.95, 12, cap0=True)
    for i in range(10):
        a = TAU * i / 10
        k.push(T(0, 0.52, 6.5) @ Matrix.Rotation(a, 4, 'Z'))
        k.box(0.33, 0.4, -0.015, 0.015, 0.15, 0.95, 'metal', 0.85, skip='l')
        k.pop()
    k.box(-0.12, 0.12, 0.1, 0.55, 6.38, 6.5, 'metal_koyu')
    k.box(-0.2, 0.2, -0.34, -0.12, 4.2, 4.95, 'metal', 0.9, ch=0.03)
    k.box(-0.16, 0.16, 0.12, 0.3, 2.6, 3.2, 'kumas', 0.8)
    # teller (boyuna ±15 m; komşu direkle birleşir) + kalın demet
    hang += [(0.16, 7.35, 0.7, 0.04), (-0.17, 6.9, 0.85, 0.028), (0.18, 5.9, 0.6, 0.022)]
    for y, z, sag, r in hang:
        pts = []
        for i in range(-6, 7):
            t = i / 6
            u = abs(t)
            pts.append((15.02 * t, y, z - sag * 4 * (u / 2) * (1 - u / 2)))
        k.tube(pts, r, 'lastik', 1, 3)
    for z in (5.95, 7.4):                            # tel halkaları
        k.lathe((0.0, 0.2, z), [(0.2, 0), (0.24, 0.03), (0.2, 0.06)], 'lastik', 1, 9, cap1=False)
    # binaya giden eğik hatlar
    k.tube([(0, 0.1, 8.3), (1.6, 1.6, 7.7), (3.4, 3.2, 7.9)], 0.016, 'lastik', 1, 3)
    k.tube([(0, 0.1, 7.3), (-2.0, 1.8, 6.6), (-3.8, 3.2, 6.9)], 0.02, 'lastik', 1, 3)
    done(k, 'direk', 1600, ao=0.6, view=(1, -0.8, 0.1), dist=1.4)


# ============================================================================= araçlar
def _ring(w, y0, y1, z, r=0.22, crown=0.0):
    """Köşeleri yuvarlak dikdörtgen kesit (üstten bakışta saat yönü tersi)."""
    p = []
    for cx, cy, a0 in ((w - r, y0 + r, -90), (w - r, y1 - r, 0), (-w + r, y1 - r, 90), (-w + r, y0 + r, 180)):
        for i in range(4):
            a = math.radians(a0 + 30 * i)
            p.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return p


def _wheels(k, w, ys, r=0.33):
    for sx in (-1, 1):
        for y in ys:
            k.push(T(sx * w, y, r) @ Ry(90 * sx))
            k.lathe((0, 0, -0.2), [(r, 0), (r, 0.19), (r * 0.9, 0.225), (r * 0.7, 0.22)], 'lastik', 1, 14, cap1=False)
            k.lathe((0, 0, 0.0), [(r * 0.7, 0.02), (r * 0.62, 0.0), (r * 0.25, 0.02), (0.03, 0.035)], 'krom', 0.85, 14)
            k.group += 1                             # çamurluk karanlığı
            n = 10
            for i in range(n):
                a, b = math.pi * i / n, math.pi * (i + 1) / n
                R0, R1 = r * 1.0, r * 1.2
                q = [(-R0 * math.sin(a), R0 * math.cos(a) , 0.03), (-R1 * math.sin(a), R1 * math.cos(a), 0.03), (-R1 * math.sin(b), R1 * math.cos(b), 0.03), (-R0 * math.sin(b), R0 * math.cos(b), 0.03)]
                if sx < 0:
                    q = [(-x, y2, z) for x, y2, z in q][::-1]
                k.face(q, 'lastik', 1)
            k.pop()


def araba():
    start()
    k = Kit(7)
    k.loft([_ring(0.8, -2.16, 2.14, 0.2), _ring(0.88, -2.28, 2.26, 0.36), _ring(0.905, -2.3, 2.3, 0.55), _ring(0.9, -2.26, 2.3, 0.7), _ring(0.87, -2.16, 2.26, 0.8)],
           'boya', lambda p: 0.72 if p.z < 0.3 else 1.0, True, False)
    # kaput ve bagaj: eğimli üst
    a = _ring(0.87, -2.16, 2.26, 0.8)
    b = [(x * 0.93, y * 0.96, 0.86 + 0.13 * max(0, min(1, (y + 2.1) / 1.3))) for x, y, z in a]
    k.loft([a, b], 'boya', 1, False, True)
    # kabin camı ve tavan
    g = [_ring(0.79, -1.0, 1.78, 0.95, 0.16), _ring(0.72, -0.62, 1.52, 1.2, 0.16), _ring(0.63, -0.26, 1.2, 1.4, 0.16)]
    k.loft(g, 'cam', 1.0, False, False)
    k.loft([_ring(0.64, -0.28, 1.22, 1.39, 0.16), _ring(0.61, -0.2, 1.14, 1.45, 0.16), _ring(0.45, 0.0, 0.95, 1.475, 0.16)], 'boya', 1, False)
    for sx in (-1, 1):
        for ya, yb in ((-1.0, -0.24), (0.42, 0.42), (1.76, 1.18)):
            k.tube([(sx * 0.765, ya + (0.06 if ya < 0 else -0.06 if ya > 1 else 0), 0.96), (sx * 0.625, yb, 1.42)], 0.035, 'boya', 1, 4)
        k.box(sx * 0.98 - 0.09, sx * 0.98 + 0.09, -0.86, -0.72, 0.92, 1.05, 'boya', 0.9)
        k.quad(sx * 0.54 - 0.17, sx * 0.54 + 0.17, 0.6, 0.71, 'far', 1, -2.31)
        k.box(sx * 0.64 - 0.24, sx * 0.64 + 0.24, 2.2, 2.315, 0.62, 0.74, 'stop', 1)
        k.box(sx * 0.915 - 0.012, sx * 0.915 + 0.012, -0.05, 0.12, 0.74, 0.77, 'krom')
    k.quad(-0.34, 0.34, 0.4, 0.68, 'lastik', 1, -2.31)
    k.box(-0.4, 0.4, 2.26, 2.31, 0.655, 0.685, 'stop', 0.8)
    k.box(-0.26, 0.26, 2.27, 2.315, 0.42, 0.54, 'kumas', 0.9)
    _wheels(k, 0.89, (-1.42, 1.4))
    done(k, 'araba', 1500, ao=0.5, dirt=0.0, view=(0.8, -1, 0.45), dist=2.6, angle=50)


def minibus():
    """Kutu kasalı dağıtım kamyoneti."""
    start()
    k = Kit(8)
    k.loft([_ring(0.86, -2.5, 2.6, 0.32, 0.1), _ring(0.9, -2.56, 2.6, 0.5, 0.1)], 'metal_koyu', 1)
    k.loft([_ring(0.88, -2.56, -0.95, 0.5, 0.12), _ring(0.92, -2.6, -0.95, 0.85, 0.12), _ring(0.92, -2.55, -0.95, 1.15, 0.12)], 'boya', 1, True, True)
    k.loft([_ring(0.9, -2.52, -0.97, 1.15, 0.12), _ring(0.84, -2.2, -0.97, 1.86, 0.12)], 'cam', 1, False, False)
    k.loft([_ring(0.86, -2.22, -0.95, 1.84, 0.12), _ring(0.8, -2.1, -0.95, 1.98, 0.12)], 'boya', 1, False, True)
    for sx in (-1, 1):
        k.tube([(sx * 0.86, -2.46, 1.15), (sx * 0.79, -2.14, 1.86)], 0.045, 'boya', 1, 4)
        k.box(sx * 0.9 - 0.03, sx * 0.9 + 0.01 * sx, -1.2, -0.95, 1.1, 1.9, 'boya', 1)
        k.quad(sx * 0.66 - 0.18, sx * 0.66 + 0.18, 0.72, 0.9, 'far', 1, -2.615)
        k.box(sx * 0.8 - 0.09, sx * 0.8 + 0.09, 2.58, 2.66, 0.62, 0.95, 'stop', 1)
        k.box(sx * 1.1 - 0.07, sx * 1.1 + 0.07, -2.35, -2.25, 1.25, 1.65, 'lastik')
        k.tube([(sx * 0.9, -2.3, 1.62), (sx * 1.1, -2.3, 1.55)], 0.02, 'lastik', 1, 3)
    k.box(-1.0, 1.0, -0.85, 2.62, 0.62, 2.62, 'kumas', 1, ch=0.06)
    for z in (0.62, 1.2, 2.45):
        k.box(-1.02, 1.02, -0.87, 2.64, z, z + 0.07, 'metal', 0.8)
    for s in (90, -90):
        k.push(T(1.005 if s > 0 else -1.005, -0.4 if s > 0 else 2.2, 1.2) @ Rz(s))
        icon(k, 0.75, 0.62, 0.42, 'tente_kirmizi', 1, 'halka', -0.005)
        icon(k, 1.85, 0.62, 0.42, 'tente_kirmizi', 1, 'dalga', -0.005)
        k.pop()
    k.box(-0.01, 0.01, 2.6, 2.65, 0.7, 2.5, 'metal_koyu')
    _wheels(k, 0.88, (-1.75, 1.6), 0.36)
    done(k, 'minibus', 1500, ao=0.6, dirt=0.05, view=(0.8, -1, 0.4), dist=2.5, angle=50)


# ============================================================================= cadde ağacı
def agac():
    start()
    k = Kit(9)
    r = k.r
    # döküm ızgara ve gövde
    for a, b, c, d in ((-0.8, 0.8, -0.8, -0.62), (-0.8, 0.8, 0.62, 0.8), (-0.8, -0.62, -0.62, 0.62), (0.62, 0.8, -0.62, 0.62)):
        k.box(a, b, c, d, -0.1, 0.06, 'metal_koyu', 0.9, skip='d')
    k.flat(-0.62, 0.62, -0.62, 0.62, 0.02, 'govde', 0.6)
    k.tube([(0, 0, -0.1), (0.03, 0.02, 0.35), (0.05, 0.05, 1.6), (-0.02, 0.05, 3.0), (0.05, -0.03, 4.3), (0.0, 0.0, 5.6)], [0.19, 0.13, 0.11, 0.1, 0.075, 0.03], 'govde', 1, 7)
    lobes = []
    for i in range(9):
        a = TAU * i * 0.381966 * 1.0 + 0.4
        z0 = 2.5 + 0.3 * i
        ln = r.uniform(1.15, 1.55) * (1 - 0.075 * i)
        e = V((math.cos(a) * ln, math.sin(a) * ln, z0 + r.uniform(0.95, 1.3)))
        k.tube([(0.02, 0.02, z0), (e.x * 0.5, e.y * 0.5, z0 + 0.5), e], [0.05, 0.035, 0.012], 'govde', 1, 4)
        lobes.append((e, r.uniform(0.7, 0.9)))
    lobes += [(V((0, 0, 6.15)), 0.8), (V((0.25, -0.2, 5.1)), 1.0), (V((-0.3, 0.25, 4.3)), 0.9)]
    for c, rad in lobes:
        k.blob(c, rad * 0.55, 'yaprak', 0.32, 1, 0.25)   # demetlerin arkasındaki koyu dolgu
        for _ in range(48):                          # dışa bakan yaprak demetleri
            n = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1) + 0.25)).normalized()
            p = c + V((n.x, n.y, n.z * 0.85)) * rad * r.uniform(0.6, 1.1)
            f = (n + V((r.gauss(0, 0.5), r.gauss(0, 0.5), r.gauss(0, 0.5) + 0.3))).normalized()
            u = f.orthogonal().normalized()
            u.rotate(Matrix.Rotation(r.uniform(0, TAU), 3, f))
            w = f.cross(u)
            s = r.uniform(0.15, 0.27)
            sh = min(1.0, max(0.35, 0.62 + 0.3 * n.z + r.uniform(-0.14, 0.18)))
            col = (sh * r.uniform(0.85, 1.0), sh, sh * r.uniform(0.7, 0.95))
            k.group += 1
            k.face([p - u * s, p - w * s * 0.45 + f * 0.04, p + u * s, p + w * s * 0.45 + f * 0.04], 'yaprak', col)
    done(k, 'agac', 1900, ao=0.8, strength=0.5, dirt=0, view=(1, -0.9, 0.15), dist=2.3)


# ============================================================================= kaldırım köşe seti: otomatlar, saksı, bisikletler, çöp
def kose():
    start()
    k = Kit(10)
    r = k.r
    for i, (x, m) in enumerate(((-2.6, 'tente_kirmizi'), (-1.5, 'kumas'))):
        k.box(x - 0.5, x + 0.5, 0.0, 0.75, 0.06, 1.9, m, 0.95, ch=0.04)
        k.box(x - 0.46, x + 0.46, 0.04, 0.7, -0.2, 0.06, 'metal_koyu', skip='td')
        k.quad(x - 0.42, x + 0.42, 0.85, 1.78, 'isik_soguk', 0.55, -0.008)
        for row in range(3):
            z = 0.93 + row * 0.3
            k.box(x - 0.42, x + 0.42, -0.03, 0, z - 0.04, z - 0.01, 'cerceve', skip='b')
            for j in range(6):
                c = x - 0.35 + j * 0.14
                mm = r.choice(['tente_kirmizi', 'tente_yesil', 'tente_sari', 'kumas_mavi', 'krom'])
                k.box(c - 0.042, c + 0.042, -0.025, -0.012, z, z + 0.17, mm, 1.0, skip='bd')
        k.quad(x - 0.32, x + 0.32, 0.2, 0.42, 'cerceve', 1, -0.008)
        k.quad(x + 0.2, x + 0.4, 0.5, 0.78, 'metal_koyu', 1, -0.008)
        k.quad(x + 0.25, x + 0.35, 0.68, 0.74, 'neon_turkuaz', 0.8, -0.012)
    # geri dönüşüm kutusu
    k.box(-0.8, -0.35, 0.15, 0.6, 0, 0.95, 'metal', 0.9, ch=0.04)
    k.lathe((-0.575, 0.375, 0.95), [(0.09, 0.0), (0.09, 0.02)], 'lastik', 1, 8)
    # saksılı çalı
    k.box(0.1, 1.5, 0.1, 0.65, 0, 0.55, 'beton', 0.9, ch=0.04)
    for i in range(4):
        c = V((0.3 + i * 0.33, 0.38, 0.72 + 0.08 * (i % 2)))
        k.blob(c, 0.22, 'yaprak', 0.4, 1, 0.3)
        for _ in range(26):
            n = V((r.gauss(0, 1), r.gauss(0, 1), abs(r.gauss(0, 1)))).normalized()
            p, u = c + n * r.uniform(0.2, 0.36), n.orthogonal().normalized()
            u.rotate(Matrix.Rotation(r.uniform(0, TAU), 3, n))
            w, sh = n.cross(u), 0.55 + 0.4 * n.z
            k.group += 1
            k.face([p - u * 0.11, p - w * 0.05 + n * 0.02, p + u * 0.11, p + w * 0.05 + n * 0.02], 'yaprak', (sh * 0.9, sh, sh * 0.8))
    # iki bisiklet (duvara dik park)
    for bx, c in ((2.2, 'tente_yesil'), (2.85, 'kumas_mavi')):
        k.push(T(bx, 0.3, 0) @ Rx(0) @ Ry(6))
        for y in (-0.52, 0.52):
            k.push(T(0, y, 0.33) @ Ry(90))
            n = 14
            k.lathe((0, 0, 0), [(0.3, -0.018), (0.335, -0.018), (0.335, 0.018), (0.3, 0.018), (0.3, -0.018)], 'lastik', 1, n, cap1=False)
            for j in range(3):
                a = math.pi * j / 3
                k.tube([(0.3 * math.cos(a), 0.3 * math.sin(a), 0), (-0.3 * math.cos(a), -0.3 * math.sin(a), 0)], 0.006, 'krom', 1, 3)
            k.pop()
        P = {'bb': (0, 0.02, 0.3), 'st': (0, 0.2, 0.82), 'hd': (0, -0.36, 0.78), 'rw': (0, 0.52, 0.33), 'fw': (0, -0.52, 0.33), 'hb': (0, -0.32, 1.0)}
        for a, b in (('bb', 'st'), ('bb', 'hd'), ('st', 'rw'), ('bb', 'rw'), ('hd', 'fw'), ('hd', 'hb')):
            k.tube([P[a], P[b]], 0.02, c, 1, 4)
        k.tube([(0, 0.17, 0.72), P['hd']], 0.02, c, 1, 4)
        k.tube([(-0.27, -0.2, 1.02), (0, -0.33, 1.0), (0.27, -0.2, 1.02)], 0.014, 'krom', 1, 4)
        k.box(-0.06, 0.06, 0.08, 0.34, 0.84, 0.9, 'lastik', ch=0.02)
        k.box(-0.15, 0.15, -0.68, -0.42, 0.78, 0.98, 'ahsap', 0.8)
        k.pop()
    k.tube([(1.9, 0.75, 0), (1.9, 0.75, 0.7), (3.15, 0.75, 0.7), (3.15, 0.75, 0)], 0.03, 'krom', 1, 5)
    done(k, 'kose', 2000, ao=0.7, dirt=0.05, view=(0.5, -1, 0.35), dist=2.3)


# ============================================================================= ray kenarı çiti ve bordür (15 m)
def cit():
    start()
    k = Kit(12)
    for i in range(3):                               # prekast beton kaide
        a = -7.5 + i * 5
        c = 0.9 + 0.05 * (i % 2)
        k.loft([[(a + 0.02, -0.2, -1.4), (a + 4.98, -0.2, -1.4), (a + 4.98, 0.2, -1.4), (a + 0.02, 0.2, -1.4)],
                [(a + 0.02, -0.2, 0.35), (a + 4.98, -0.2, 0.35), (a + 4.98, 0.2, 0.35), (a + 0.02, 0.2, 0.35)],
                [(a + 0.02, -0.11, 0.62), (a + 4.98, -0.11, 0.62), (a + 4.98, 0.11, 0.62), (a + 0.02, 0.11, 0.62)]], 'beton', lambda p, c=c: c * (0.7 if p.z < 0 else 1), False)
        k.box(a + 2.35, a + 2.65, -0.215, -0.19, 0.12, 0.24, 'neon_kehribar', 0.35, skip='b')
    for i in range(6):
        x = -7.5 + i * 2.5
        k.box(x - 0.035, x + 0.035, -0.035, 0.035, 0.6, 1.75, 'metal_koyu', 1, skip='d')
    for z, rr in ((0.78, 0.018), (1.0, 0.012), (1.22, 0.012), (1.44, 0.012), (1.7, 0.03)):
        k.tube([(-7.5, 0, z), (7.5, 0, z)], rr, 'metal_koyu', 1, 4)
    done(k, 'cit', 300, ao=0.5, view=(0.5, -1, 0.3), dist=1.6)


def bordur():
    start()
    k = Kit(13)
    r = k.r
    for i in range(15):
        a = -7.5 + i
        c = r.uniform(0.78, 1.0)
        k.group += 1
        k.face([(a, -0.16, -0.5), (a + 1, -0.16, -0.5), (a + 1, -0.16, 0.1), (a, -0.16, 0.1)], 'tas', [c * 0.55, c * 0.55, c, c])
        k.face([(a, -0.16, 0.1), (a + 1, -0.16, 0.1), (a + 1, -0.12, 0.15), (a, -0.12, 0.15)], 'tas', c)
        k.face([(a, -0.12, 0.15), (a + 1, -0.12, 0.15), (a + 1, 0.2, 0.15), (a, 0.2, 0.15)], 'tas', c * 0.95)
    k.box(-7.5, 7.5, 0.2, 3.6, 0.0, 0.12, 'beton_koyu', 0.95, skip='fdblr')
    k.box(-7.5, 7.5, 0.75, 1.05, 0.1, 0.135, 'tente_sari', 0.75, skip='dblr')
    for i in range(1, 15):                           # kaplama derzleri
        k.box(-7.5 + i - 0.012, -7.5 + i + 0.012, 0.2, 3.6, 0.1, 0.124, 'lastik', 1, skip='dfblr')
    for y in (1.6, 2.6):
        k.box(-7.5, 7.5, y - 0.012, y + 0.012, 0.1, 0.124, 'lastik', 1, skip='dfblr')
    for x in (-5, 0, 5):                             # mazgal
        k.box(x - 0.45, x + 0.45, -0.55, -0.17, -0.1, 0.012, 'lastik', 1, skip='d')
        for j in range(5):
            k.box(x - 0.38 + j * 0.17, x - 0.3 + j * 0.17, -0.52, -0.2, 0, 0.022, 'metal', 0.9, skip='dfblr')
    for x in (-6.2, -2.4, 2.4, 6.2):                 # babalar
        k.lathe((x, 0.42, 0.1), [(0.07, 0), (0.06, 0.62), (0.075, 0.66), (0.02, 0.74)], 'metal_koyu', 1, 5)
    done(k, 'bordur', 600, ao=0.4, view=(0.4, -1, 0.5), dist=1.5)


# ============================================================================= şemsiyeli yaya
def yaya():
    start()
    k = Kit(14)
    for sx in (-1, 1):
        k.tube([(sx * 0.1, 0, 0.82), (sx * 0.1, 0.01, 0.45), (sx * 0.1, 0.02, 0.1)], [0.085, 0.07, 0.055], 'pantolon', 1, 6)
        k.loft([[(sx * 0.1 + x, y, z) for x, y in ((-0.05, -0.17), (0.05, -0.17), (0.06, 0.08), (-0.06, 0.08))] for z in (0.0, 0.07)], 'lastik', 1)
    k.lathe((0, 0, 0.62), [(0.25, 0), (0.22, 0.25), (0.19, 0.42), (0.225, 0.68), (0.22, 0.78), (0.1, 0.86)], 'palto', lambda p: 0.7 + 0.3 * min(1, (p.z - 0.62) / 0.5), 10, sy=0.72, cap0=True)
    k.lathe((0, 0, 1.42), [(0.115, 0), (0.12, 0.07), (0.09, 0.1)], 'tente_kirmizi', 0.9, 8)     # atkı
    k.lathe((0, -0.01, 1.48), [(0.05, 0), (0.095, 0.06), (0.105, 0.14), (0.085, 0.22), (0.03, 0.26)], 'ten', 1, 8, sy=1.1)
    k.lathe((0, 0.02, 1.56), [(0.112, 0), (0.115, 0.08), (0.09, 0.17), (0.02, 0.21)], 'govde', 0.7, 8, sy=1.1)
    k.tube([(-0.22, 0, 1.36), (-0.27, 0.02, 1.08), (-0.25, -0.06, 0.84)], [0.07, 0.06, 0.045], 'palto', 0.85, 6)
    k.tube([(0.22, 0, 1.36), (0.28, -0.04, 1.12), (0.17, -0.26, 1.22)], [0.07, 0.06, 0.045], 'palto', 0.9, 6)
    k.box(-0.36, -0.24, -0.2, 0.14, 0.52, 0.8, 'ahsap', 0.8, ch=0.02)
    # şemsiye: 8 dilim, dilim ortası çökük
    c = V((0.13, -0.24, 1.98))
    k.tube([(0.16, -0.27, 1.12), tuple(c + V((0, 0, 0.1)))], 0.012, 'metal_koyu', 1, 4)
    n = 16
    prof = ((0.0, 0.12), (0.3, 0.07), (0.52, -0.04), (0.64, -0.18))
    rings = []
    for rad, z in prof:
        rings.append([c + V((rad * (1 if i % 2 == 0 else 0.93) * math.cos(TAU * i / n), rad * (1 if i % 2 == 0 else 0.93) * math.sin(TAU * i / n), z + (0 if i % 2 == 0 else 0.03 * rad))) for i in range(n)])
    for s in (1, -1):
        k.group += 1
        for a, b in zip(rings, rings[1:]):
            for i in range(n):
                j = (i + 1) % n
                f = [a[i], b[i], b[j], a[j]]
                k.face(f if s > 0 else f[::-1], 'boya', (1.0 if i % 4 < 2 else 0.86) if s > 0 else 0.5)
    k.lathe(tuple(c + V((0, 0, 0.1))), [(0.015, 0), (0.012, 0.08)], 'krom', 1, 4)
    done(k, 'yaya', 700, ao=0.4, dirt=0, view=(0.8, -1, 0.15), dist=2.2, angle=50)


# ============================================================================= yaya köprüsü (rayın ve iki yolun üstünden)
def gecit():
    start()
    k = Kit(15)
    zd, hw, X = 10.6, 1.9, 21.6                      # döşeme üstü, yarı genişlik, uç
    # taşıyıcı ayaklar: orta refüjde ve kaldırımda ikişer çelik kolon + başlık
    for x in (-20.0, -9.4, 9.4, 20.0):
        for y in (-1.35, 1.35):
            k.lathe((x, y, -1.4), [(0.42, 0), (0.42, 1.8), (0.3, 1.95), (0.24, 2.1), (0.24, 10.6), (0.4, 11.2)], 'metal', 0.9, 10, cap1=False)
            k.lathe((x, y, 0.42), [(0.44, 0), (0.44, 0.12)], 'beton', 1, 10)
        k.box(x - 0.3, x + 0.3, -hw - 0.1, hw + 0.1, zd - 0.8, zd - 0.42, 'metal', 0.85)
        k.tube([(x, -1.35, 3.2), (x, 1.35, 8.8)], 0.06, 'metal_koyu')
        k.tube([(x, 1.35, 3.2), (x, -1.35, 8.8)], 0.06, 'metal_koyu')
    # döşeme
    k.box(-X, X, -hw, hw, zd - 0.42, zd - 0.1, 'metal_koyu', 0.9)
    k.box(-X, X, -hw + 0.1, hw - 0.1, zd - 0.1, zd, 'beton_koyu', 1.0, skip='d')
    for y in (-hw, hw):
        k.box(-X, X, y - 0.12, y + 0.12, zd - 0.6, zd + 0.12, 'metal', 1.0, ch=0.03)
        k.box(-X, X, y - 0.125 if y < 0 else y + 0.1, y - 0.1 if y < 0 else y + 0.125, zd - 0.36, zd - 0.3, 'isik', 0.8)   # kenar ışığı
    n = 14
    dx = 2 * X / n
    zt = zd + 2.7
    for y in (-hw, hw):                              # Warren kafes + cam korkuluk
        k.box(-X, X, y - 0.09, y + 0.09, zt - 0.09, zt + 0.09, 'metal', 1.0)
        for i in range(n + 1):
            x = -X + i * dx
            k.box(x - 0.055, x + 0.055, y - 0.055, y + 0.055, zd, zt, 'metal', 0.95, skip='td')
            if i < n:
                a, b = (zd + 0.1, zt - 0.08) if i % 2 else (zt - 0.08, zd + 0.1)
                k.tube([(x, y, a), (x + dx, y, b)], 0.055, 'metal', 0.95, 4)
        k.box(-X, X, y - 0.03 + (0.12 if y < 0 else -0.12), y + 0.03 + (0.12 if y < 0 else -0.12), zd + 1.05, zd + 1.11, 'krom', 1.0)
    # tonoz çatı: kaburgalar ve saydam olmayan buzlu cam şeritler
    m = 7
    arc = [(-hw - 0.25 + (2 * hw + 0.5) * j / m, zt + 0.1 + 0.85 * math.sin(math.pi * j / m)) for j in range(m + 1)]
    for i in range(n):
        x0, x1 = -X + i * dx, -X + (i + 1) * dx
        k.group += 1
        for (ya, za), (yb, zb) in zip(arc, arc[1:]):
            k.face([(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], 'cam', 2.2 if i % 2 else 2.0)
            k.face([(x0, yb, zb - 0.02), (x1, yb, zb - 0.02), (x1, ya, za - 0.02), (x0, ya, za - 0.02)], 'kumas', 0.75)
    for i in range(n + 1):
        x = -X + i * dx
        k.tube([(x, y, z + 0.02) for y, z in arc], 0.05, 'metal', 1, 4)
        if i < n:
            k.box(x + dx * 0.3, x + dx * 0.7, -0.09, 0.09, zt + 0.78, zt + 0.84, 'isik', 1.0)
    k.mark('govde')
    # merdivenler: kaldırım boyunca iki kol
    for sx in (-1, 1):
        x0, x1 = (sx * 20.0 - 1.1, sx * 20.0 + 1.1)
        L = 8.2
        for y0, z0, z1 in ((hw, zd, zd / 2), (hw + L + 1.6, zd / 2, 0.0)):
            ns = 17
            for i in range(ns):
                y = y0 + L * i / ns
                z = z0 - (z0 - z1) * i / ns
                k.box(x0 + 0.08, x1 - 0.08, y, y + L / ns + 0.05, z - 0.3, z - 0.24 + 0.05, 'beton', 0.9, skip='b')
                k.box(x0 + 0.08, x1 - 0.08, y - 0.02, y + 0.03, z - 0.2, z - 0.185, 'tente_sari', 0.8, skip='bdlr')
            for x in (x0, x1):
                k.tube([(x, y0, z0 - 0.3), (x, y0 + L, z1 - 0.3)], 0.16, 'metal', 0.9, 4)
                rail(k, [(x, y0, z0), (x, y0 + L, z1)], 1.05, 0.55, 'metal_koyu', 0.016, 0.035)
            if z1 > 1:
                k.box(x0, x1, y0 + L, y0 + L + 1.7, z1 - 0.35, z1 - 0.05, 'metal', 0.9)
                for x in (x0, x1):
                    rail(k, [(x, y0 + L, z1), (x, y0 + L + 1.6, z1)], 1.05, 0.55, 'metal_koyu', 0.016, 0.035)
                k.box(sx * 20 - 0.2, sx * 20 + 0.2, y0 + L + 0.6, y0 + L + 1.0, -1.2, z1 - 0.35, 'metal', 0.85, skip='td')
        # camlı asansör kulesi
        cx, cy, w = sx * 20.0, -hw - 1.5, 1.3
        for ax in (-w, w):
            for ay in (-w, w):
                k.box(cx + ax - 0.09, cx + ax + 0.09, cy + ay - 0.09, cy + ay + 0.09, -1.2, zt + 1.0, 'metal', 1.0, skip='d')
        for z in (0.2, 3.6, 7.0, zd, zt + 0.7):
            k.box(cx - w - 0.05, cx + w + 0.05, cy - w - 0.05, cy + w + 0.05, z - 0.09, z + 0.09, 'metal', 0.95)
        for s in range(4):
            k.push(T(cx, cy) @ Rz(90 * s))
            for a, b, i in ((0.3, 3.5, 0.2), (3.7, 6.9, 0.45), (7.1, zd - 0.1, 0.7), (zd + 0.1, zt + 0.6, 0.9)):
                k.pane(-w + 0.09, w - 0.09, a, b, 'p_dukkan', -w + 0.02, i)
            k.pop()
        k.box(cx - w - 0.25, cx + w + 0.25, cy - w - 0.25, cy + w + 0.25, zt + 1.0, zt + 1.2, 'metal_koyu')
    k.mark('uclar')
    # orta açıklıkta yazısız yön panosu
    k.push(T(-3.4, -hw - 0.35, zd - 0.05))
    k.box(0, 6.8, 0, 0.16, 0.15, 1.55, 'metal_koyu', 0.9)
    outline(k, 0.1, 6.7, 0.25, 1.45, 'neon_turkuaz', -0.012, 0.028)
    for i, q in enumerate(('ok', 'halka', 'dalga', 'halka', 'ok')):
        icon(k, 0.95 + i * 1.22, 0.85, 0.36, 'neon_turkuaz' if i % 2 else 'neon_beyaz', 0.9, q, -0.014)
    k.pop()
    done(k, 'gecit', 9000, ao=1.2, view=(0.5, -1, 0.35), dist=1.9)


# ============================================================================= çelik viyadük ve metro (raya dik geçer)
def viyaduk():
    start()
    k = Kit(16)
    X, zb, zt, hw = 150.0, 11.4, 13.0, 3.4            # yarı uzunluk, kiriş altı, kiriş üstü, yarı genişlik
    piers = [9.4, 19.4, 41, 63, 85, 107, 129]
    xs = sorted([-p for p in piers] + piers)
    for x in xs:
        near = abs(x) < 45
        for y in (-2.3, 2.3):
            k.box(x - 0.42, x + 0.42, y - 0.42, y + 0.42, -1.4, zb - 1.0, 'metal', 0.8, skip='td')
            k.box(x - 0.7, x + 0.7, y - 0.7, y + 0.7, -1.4, 0.7, 'beton', 0.9, skip='d', ch=0.08)
            if near:                                 # kolon başlığında kavisli konsol
                for s in (-1, 1):
                    k.tube([(x, y, zb - 3.4), (x + s * 0.9, y, zb - 1.7), (x + s * 2.4, y, zb - 0.1)], 0.13, 'metal', 0.85, 4)
        k.box(x - 0.5, x + 0.5, -hw, hw, zb - 1.0, zb, 'metal', 0.85)
        if near:
            k.tube([(x, -2.3, 2.0), (x, 2.3, 8.6)], 0.09, 'metal', 0.8)
            k.tube([(x, 2.3, 2.0), (x, -2.3, 8.6)], 0.09, 'metal', 0.8)
            k.box(x - 0.2, x + 0.2, -2.3, 2.3, 8.6, 9.0, 'metal', 0.8)
    for y in (-hw + 0.3, hw - 0.3):                  # perçinli levha kirişler
        k.box(-X, X, y - 0.05, y + 0.05, zb, zt, 'metal', 0.85, skip='td')
        for z in (zb, zt):
            k.box(-X, X, y - 0.28, y + 0.28, z - 0.07, z + 0.07, 'metal', 0.95)
        x = -66.0
        while x <= 66:
            k.box(x - 0.05, x + 0.05, y - 0.24, y + 0.24, zb + 0.07, zt - 0.07, 'metal', 0.9, skip='td')
            x += 1.65
    k.box(-X, X, -hw + 0.3, hw - 0.3, zb + 0.35, zb + 0.6, 'metal_koyu', 0.7)
    x = -64.0
    while x <= 64:                                   # enine kirişler (alttan görünür)
        k.box(x - 0.1, x + 0.1, -hw + 0.35, hw - 0.35, zb + 0.02, zb + 0.36, 'metal', 0.7, skip='tfb')
        x += 3.3
    k.box(-X, X, -hw - 0.5, hw + 0.5, zt + 0.07, zt + 0.22, 'beton_koyu', 0.9)
    for s in (-1, 1):
        k.box(-X, X, s * (hw + 0.5) - 0.06, s * (hw + 0.5) + 0.06, zt + 0.1, zt + 1.15, 'metal', 0.95, skip='d')
        k.box(-X, X, s * (hw + 0.5) - 0.12, s * (hw + 0.5) + 0.12, zt + 1.12, zt + 1.22, 'metal', 1.0)
        x = -60.0
        while x <= 60:
            k.box(x - 0.05, x + 0.05, s * (hw + 0.57) - 0.06, s * (hw + 0.57) + 0.06, zt + 0.1, zt + 1.12, 'metal', 0.85, skip='td')
            x += 3.0
    for y in (-0.75, 0.75):
        k.box(-X, X, y - 0.05, y + 0.05, zt + 0.22, zt + 0.4, 'krom', 0.8, skip='d')
    # alttan asılı servis lambaları: rayı ve yolu aydınlatır
    for x in (-14.4, -4.5, 4.5, 14.4):
        for y in (-1.6, 1.6):
            k.box(x - 0.55, x + 0.55, y - 0.1, y + 0.1, zb - 0.14, zb - 0.06, 'isik', 1.0)
            k.box(x - 0.6, x + 0.6, y - 0.14, y + 0.14, zb - 0.06, zb + 0.04, 'metal_koyu')
    for x in (-52, -26, 0, 26, 52):                  # katener direkleri
        for y in (-hw - 0.2, hw + 0.2):
            k.box(x - 0.09, x + 0.09, y - 0.09, y + 0.09, zt, zt + 6.2, 'metal', 0.95, skip='td')
        k.box(x - 0.09, x + 0.09, -hw - 0.3, hw + 0.3, zt + 6.1, zt + 6.3, 'metal', 0.95)
        k.tube([(x, -hw - 0.2, zt + 5.0), (x, -1.2, zt + 6.1)], 0.04, 'metal', 0.9)
        k.tube([(x, hw + 0.2, zt + 5.0), (x, 1.2, zt + 6.1)], 0.04, 'metal', 0.9)
    k.tube([(-X, 0, zt + 5.6), (X, 0, zt + 5.6)], 0.025, 'lastik', 1, 3)
    done(k, 'viyaduk', 6500, ao=1.5, view=(0.25, -1, 0.12), dist=0.8)


def metro():
    """Dört vagonlu metro (x boyunca, tekerlek altı z = 0; viyadükte z = 13,4)."""
    start()
    k = Kit(17)
    L, hw = 18.6, 1.42
    # kesit (y, z) sağ yarı: etek → omuz → tavan
    half = [(hw - 0.08, 0.55), (hw, 0.95), (hw, 1.45), (hw, 2.75), (hw - 0.08, 3.1), (hw - 0.4, 3.42), (0.45, 3.58)]
    sec = [(-y, z) for y, z in half][::-1]
    sec = half + sec                                 # sağ alttan yukarı, sola, aşağı
    for c in range(4):
        x0 = (c - 2) * (L + 0.7) + 0.35
        x1 = x0 + L
        ends = [(x0, 1.0), (x1, 1.0)]
        k.group += 1
        for i in range(len(sec) - 1):
            (ya, za), (yb, zb) = sec[i], sec[i + 1]
            if i in (2, len(sec) - 4):
                continue                             # pencere kuşağı ayrı
            m = 'tente_kirmizi' if i in (1, len(sec) - 3) else 'krom' if i in (0, 3, len(sec) - 5, len(sec) - 2) else 'metal'
            k.face([(x1, ya, za), (x0, ya, za), (x0, yb, zb), (x1, yb, zb)][::-1] if ya > 0 or i == 6 else [(x1, ya, za), (x0, ya, za), (x0, yb, zb), (x1, yb, zb)][::-1], m, 0.95)
        for s in (-1, 1):                            # pencere ve kapı kuşağı
            k.push((T(x0, -hw) if s < 0 else T(x1, hw) @ Rz(180)))
            n = 9
            w = L / n
            for i in range(n):
                door = i % 3 == 1
                a, b = i * w, (i + 1) * w
                k.quad(a, b, 1.45, 1.6 if door else 1.7, 'krom', 0.95)
                k.quad(a, b, 2.62, 2.75, 'krom', 0.95)
                pad = 0.12
                k.quad(a, a + pad, 1.45, 2.75, 'cerceve' if door else 'krom', 0.95, -0.005)
                k.quad(b - pad, b, 1.45, 2.75, 'cerceve' if door else 'krom', 0.95, -0.005)
                k.group += 1
                u0, u1 = i / n, (i + 1) / n
                k.pane(a + pad, b - pad, 1.6 if door else 1.7, 2.62, 'p_dukkan', 0.0, 0.62)
                if door:
                    k.box((a + b) / 2 - 0.025, (a + b) / 2 + 0.025, -0.012, 0, 0.6, 2.7, 'cerceve', skip='bd')
            k.pop()
        for x, d in ((x0, -90), (x1, 90)):           # alınlar
            k.group += 1
            pts = [(x, y, z) for y, z in sec]
            k.face(pts if d > 0 else pts[::-1], 'krom', 0.9)
            if (c == 0 and d < 0) or (c == 3 and d > 0):
                k.push(T(x, 0) @ Rz(d))
                k.quad(-1.15, 1.15, 1.75, 2.95, 'cam', 1.2, -0.012)
                for q in (-0.95, 0.95):
                    k.quad(q - 0.2, q + 0.2, 1.05, 1.22, 'far' if d > 0 else 'stop', 1, -0.014)
                k.quad(-0.5, 0.5, 2.98, 3.14, 'neon_kehribar', 0.8, -0.014)
                k.pop()
        k.box(x0 + 0.3, x1 - 0.3, -hw + 0.2, hw - 0.2, 0.28, 0.6, 'metal_koyu', 0.7)
        for q in (x0 + 3, x1 - 3):
            for y in (-0.8, 0.8):
                for e in (-1.05, 1.05):
                    k.push(T(q + e, y, 0.4) @ Rx(90))
                    k.lathe((0, 0, -0.06), [(0.4, 0), (0.4, 0.12)], 'lastik', 1, 10, cap0=True)
                    k.pop()
        k.box(x0 + 5, x0 + 8, -0.7, 0.7, 3.55, 3.85, 'metal', 0.85, skip='d', ch=0.08)
        k.box(x0 + 11, x0 + 14, -0.7, 0.7, 3.55, 3.85, 'metal', 0.85, skip='d', ch=0.08)
        if c in (0, 2):
            k.tube([(x0 + 9.0, 0, 3.6), (x0 + 9.9, 0, 4.6), (x0 + 9.0, 0, 5.55)], 0.05, 'metal_koyu')
            k.box(x0 + 8.9, x0 + 9.1, -0.8, 0.8, 5.52, 5.58, 'metal_koyu')
    for c in range(3):                               # körük
        x = (c - 1) * (L + 0.7)
        k.box(x - 0.4, x + 0.4, -1.1, 1.1, 0.7, 3.2, 'lastik', 1, skip='lr')
    done(k, 'metro', 2600, ao=0.8, dirt=0.08, view=(0.5, -1, 0.2), dist=1.4)

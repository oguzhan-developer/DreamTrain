"""Kozmik Boşluk yapı modelleri: rayın geçtiği halka kapı ve dönen iç çemberi, rasathane adası, dev usturlap ve dönen
çemberleri, sütunlu merdiven kalıntısı, ışık akan kırık su kemeri, moloz öbeği, yol feneri, ışık yelkenlisi, uzak
gözlemevi kenti (models/kozmik_*.py sarmalayıcıları).
"""
import math
import random

from mathutils import Matrix

from kozmik_ortak import (TAU, UP, Kit, V, arch_window, capital, cluster, cmul, column, done, fbm, island, jit, lantern, noise, pirinc, rock_col, smooth, star,
                          start, tas)

RX90 = Matrix.Rotation(math.pi / 2, 3, 'X')     # yerel XY düzlemi → dünya XZ, yerel Z → -Y (ön yüz)
D = math.radians


def P(r, a, z=0.0):
    return V((r * math.cos(a), r * math.sin(a), z))


def Rz(a):
    return Matrix.Rotation(a, 3, 'Z')


def boulder(k, c, r, seed, sc=(1, 1, 1), n=9, m=6):
    """Küçük köşeli kaya."""
    c = V(c)
    rn = random.Random(seed)
    off = V((seed * 1.7, seed * 0.9, 0))
    pl = [(V((rn.gauss(0, 1), rn.gauss(0, 1), rn.gauss(0, 1))).normalized(), rn.uniform(0.6, 0.9)) for _ in range(8)]
    rings = []
    for i in range(m + 1):
        e = -math.pi / 2 + math.pi * i / m
        ring = []
        for j in range(n):
            a = TAU * j / n + i * 0.35
            d = V((math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)))
            h = 1 + 0.2 * noise.noise(d * 1.8 + off)
            for q, dist in pl:
                if d.dot(q) > 0.05:
                    h = min(h, dist / d.dot(q))
            ring.append(c + V((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * h)
        rings.append(ring)
    k.loft(rings, 'kaya', rock_col)


# ============================================================================= HALKA KAPI
GC = 4.0            # halka merkezinin yüksekliği (oyunda y)


def _corridor(k, xl=9.0, zl=9.6):
    for p in k.co:
        assert not (abs(p.x) < xl and -1.0 < p.z < zl), f'koridora giren köşe: {tuple(round(v, 2) for v in p)}'


def kapi():
    """Yıldız kapısı: mermer taş çember (kırık sağ üstü dağılmış), pirinç dereceli iç kuşak, sekiz kabartma yıldız, tepede
    küçük usturlap, altta kaya omurga. Ray içinden geçer; merkez z = 4, iç yarıçap ≥ 11,9."""
    start((0.42, -1.0, 0.12), 1.95, [((-0.7, -0.75, -0.25), 1.95), ((0.12, -1.0, 0.0), 1.05)])
    k = Kit()
    r = random.Random(3)
    c = V((0, 0, GC))
    # kesit: (yarıçap, eksen) — basamaklı silme
    prof = [(12.9, -0.95), (13.2, -1.12), (13.6, -1.12), (13.75, -0.98), (14.5, -0.98), (14.65, -1.2), (15.1, -1.2), (15.25, -1.0),
            (15.25, 1.0), (15.1, 1.2), (14.65, 1.2), (14.5, 0.98), (13.75, 0.98), (13.6, 1.12), (13.2, 1.12), (12.9, 0.95)]
    N = 32
    gone = {3, 4, 5}                                    # sağ üstteki eksik taşlar
    for i in range(N):
        a0, a1 = TAU * i / N, TAU * (i + 1) / N
        if i in gone:
            continue
        g = 0.0035
        k.ring(c + P(r.uniform(-0.04, 0.05), 0), prof, a0 + g, a1 - g, 'tas', tas(i), n=2, R=RX90)
    # kopan taşlar: aynı yayın dışına doğru süzülür
    for i, (a, rr, tw, tl, fr) in enumerate(((D(39), 14.9, 0.25, 0.3, 1.0), (D(50), 15.9, -0.3, -0.4, 0.9), (D(61), 14.8, 0.15, 0.25, 0.7), (D(44), 17.6, 0.8, 0.9, 0.42), (D(57), 18.2, -0.7, 0.5, 0.3))):
        mid = c + RX90 @ P(rr, a)
        R = RX90 @ Rz(a) @ Matrix.Rotation(tw, 3, 'X') @ Matrix.Rotation(tl, 3, 'Y')
        da = TAU / N * 0.5 * fr
        pr = [((q - 14.1) * (0.5 + 0.5 * fr) + 14.1, h * (0.5 + 0.5 * fr)) for q, h in prof]
        k.ring(mid - R @ V((14.1, 0, 0)), pr, -da, da, 'tas', tas(40 + i), n=2, R=R)
    # pirinç dereceli iç kuşak (kesintisiz: taşlar düşse de çember durur)
    k.ring(c, [(12.35, -0.7), (12.64, -0.7), (12.95, -0.7), (12.95, 0.7), (12.64, 0.7), (12.35, 0.7), (12.35, 0.55), (12.35, -0.55)], 0, TAU, 'pirinc', pirinc(1), n=96, R=RX90)
    for s in (-1, 1):
        k.ring(c, [(12.25, s * 0.62), (12.62, s * 0.62), (12.62, s * 0.86), (12.25, s * 0.86)], 0, TAU, 'pirinc_koyu', 0.95, n=96, R=RX90)
    for i in range(120):
        a = TAU * i / 120
        big = i % 10 == 0
        mid = i % 5 == 0
        ln = 0.52 if big else 0.36 if mid else 0.22
        for s in (1,) if not big else (1, -1):
            R = RX90 @ Rz(a)
            k.box(c + R @ V((12.96 - ln / 2, 0, s * 0.74)), (ln, 0.13 if big else 0.07, 0.1), 'pirinc' if big or mid else 'pirinc_koyu', 1.0, rot=R)
    # taş kemerin ön ve arka yüzünde yıldızlar, aralarında ışıklı oyuk çizgi
    for s in (1, -1):
        for i in range(8):
            a = D(11.25 + 45 * i)
            if i == 1 or D(33) < a < D(68):
                continue
            star(k, c + RX90 @ P(14.12, a, s * 1.0), RX90 @ V((0, 0, s)), RX90 @ P(1, a), 0.82, i)
        for i in range(8):
            a0, a1 = D(11.25 + 45 * i + 5.5), D(11.25 + 45 * (i + 1) - 5.5)
            if i == 0:
                a1 = D(32)
            if i == 1:
                a0 = D(68.5)
            k.ring(c, [(14.03, s * 0.94), (14.21, s * 0.94), (14.21, s * 1.03), (14.03, s * 1.03)], a0, a1, 'isik', 0.8, n=6, R=RX90)
            for q in (13.93, 14.31):
                k.ring(c, [(q - 0.05, s * 0.94), (q + 0.05, s * 0.94), (q + 0.05, s * 1.08), (q - 0.05, s * 1.08)], a0, a1, 'pirinc', 0.95, n=6, R=RX90)
    k.mark('cember')
    # iki yanda payeler: taş gövde, kemerli niş ışığı, asılı fener kolu
    for s in (-1, 1):
        x = s * 15.9
        k.box((x, 0, GC), (1.7, 3.0, 4.6), 'tas', tas(60 + s), ch=0.3)
        k.box((x + s * 0.1, 0, GC + 2.45), (2.3, 3.6, 0.4), 'tas_koyu', tas(62), ch=0.3)
        k.box((x + s * 0.05, 0, GC + 2.75), (2.0, 3.2, 0.3), 'tas', tas(63), ch=0.3)
        k.box((x + s * 0.1, 0, GC - 2.45), (2.3, 3.6, 0.4), 'tas_koyu', tas(64), ch=0.3)
        k.lathe((x + s * 0.1, 0, GC - 2.6), [(0.0, -3.4), (0.16, -3.1), (0.32, -2.7), (0.2, -2.4), (0.45, -1.8), (0.95, -0.9), (1.25, -0.3), (1.3, 0.0)], 'tas', tas(65), sides=12)
        k.lathe((x + s * 0.1, 0, GC + 2.88), [(0.85, 0), (0.95, 0.25), (0.6, 0.55), (0.75, 0.8), (0.5, 1.4), (0.22, 2.2), (0.3, 2.45), (0.0, 3.3)], 'pirinc', pirinc(5), sides=12)
        arch_window(k, (x, -1.5, GC - 1.5), (0, -1, 0), 0.8, 2.7, 66)
        arch_window(k, (x, 1.5, GC - 1.5), (0, 1, 0), 0.8, 2.7, 67)
        for sy in (-1, 1):
            pts = [V((x + s * (0.8 + 1.5 * t), sy * 0.95, GC + 1.7 + 0.9 * math.sin(t * math.pi * 0.72))) for t in (0, 0.2, 0.45, 0.7, 0.9, 1.0)]
            k.tube(pts, [0.12, 0.1, 0.09, 0.08, 0.07, 0.06], 'pirinc', 0.95, sides=5)
            lantern(k, pts[-1], 1.15, chain=0.35)
    k.mark('paye')
    # taç: basamaklı kaide + küçük usturlap
    top = c + V((0, 0, 15.1))
    k.box(top + V((0, 0, 0.35)), (4.6, 2.9, 0.7), 'tas', tas(70), ch=0.35)
    k.box(top + V((0, 0, 0.88)), (3.4, 2.4, 0.4), 'tas_koyu', tas(71), ch=0.3)
    k.lathe(top + V((0, 0, 1.05)), [(1.05, 0), (1.1, 0.25), (0.6, 0.5), (0.42, 0.95), (0.62, 1.2), (0.5, 1.35)], 'pirinc', pirinc(7), sides=14)
    oc = top + V((0, 0, 4.0))
    for i, (tilt, spin, rr) in enumerate(((D(90), D(12), 1.75), (D(90), D(102), 1.6), (D(23), D(40), 1.45))):
        R = Rz(spin) @ Matrix.Rotation(tilt, 3, 'X')
        k.ring(oc, [(rr - 0.1, -0.11), (rr + 0.08, -0.11), (rr + 0.08, 0.11), (rr - 0.1, 0.11)], 0, TAU, 'pirinc', pirinc(8 + i), n=36, R=R)
    k.lathe(oc, [(0.5 * math.cos(e), 0.5 * math.sin(e)) for e in [D(-90 + 22.5 * i) for i in range(9)]], 'isik', 1.0, sides=14)
    k.tube([oc - UP * 1.7, oc - UP * 0.45], 0.06, 'pirinc', 1.0, sides=5)
    k.tube([oc + UP * 0.45, oc + UP * 2.5], [0.07, 0.015], 'pirinc', 1.0, sides=5)
    k.mark('tac')
    # alt omurga: çemberi taşıyan kaya, taş yastıklar, kristal kökler

    def outl(a):
        return 1.0 / math.sqrt((math.cos(a) / 8.0) ** 2 + (math.sin(a) / 2.9) ** 2) * (1 + 0.1 * math.sin(3 * a + 1))
    island(k, outl, 7.0, 5, z=GC - 14.6, rings=8, sides=34, roots=4, root_size=2.6)
    for i, a in enumerate((D(-118), D(-104), D(-90), D(-76), D(-62))):
        k.ring(c, [(15.1, -1.7), (16.2, -1.8), (16.2, 1.8), (15.1, 1.7)], a - D(5.6), a + D(5.6), 'tas_koyu', tas(80 + i), n=2, R=RX90)
    k.mark('omurga')
    _corridor(k)
    k.build('kapi')
    done(17000, ao_dist=1.6)


def kapi_halka():
    """Kapının içinde ray ekseni çevresinde dönen ince burç çemberi (merkez = orijin, yarıçap 11,3–12,1)."""
    start((0.3, -1.0, 0.1), 1.9)
    k = Kit()
    c = V((0, 0, 0))
    k.ring(c, [(11.55, -0.3), (11.85, -0.3), (11.85, 0.3), (11.55, 0.3)], 0, TAU, 'pirinc', pirinc(2), n=96, R=RX90)
    k.ring(c, [(11.85, -0.12), (12.05, -0.12), (12.05, 0.12), (11.85, 0.12)], 0, TAU, 'pirinc_koyu', 0.9, n=96, R=RX90)
    for i in range(12):
        a = TAU * i / 12
        R = RX90 @ Rz(a)
        if i % 3 == 0:                                   # gezegen boncuğu ve yuvası
            k.ring(c + R @ V((11.6, 0, 0)), [(0.44, -0.12), (0.6, -0.12), (0.6, 0.12), (0.44, 0.12)], 0, TAU, 'pirinc', 1.0, n=18, R=R @ Rz(0))
            k.lathe(c + R @ V((11.6, 0, 0)), [(0.4 * math.cos(D(e)), 0.4 * math.sin(D(e))) for e in (-90, -60, -30, 0, 30, 60, 90)], 'kristal' if i % 6 else 'isik', 1.0, sides=12)
        else:
            for s in (1, -1):
                star(k, c + R @ V((11.7, 0, s * 0.3)), R @ V((0, 0, s)), R @ V((1, 0, 0)), 0.36, i, gem=None)
    for i in range(72):
        if i % 6:
            R = RX90 @ Rz(TAU * i / 72)
            k.box(c + R @ V((11.7, 0, 0)), (0.22, 0.05, 0.68), 'pirinc_koyu', 0.9, rot=R)
    k.build('halka')
    done(5000, ao_dist=0.6)


# ============================================================================= RASATHANE
def _railing(k, pts, h=1.0, post='tas', step=1):
    """Korkuluk: taş babalar, pirinç küpeşte ve ince dikmeler."""
    for i, p in enumerate(pts):
        if i % step == 0 and (i == 0 or (p - pts[0]).length > 0.1):
            k.box(p + UP * h * 0.5, (0.26, 0.26, h), post, tas(i + 5), rot=Rz(math.atan2(p.y, p.x)))
            k.lathe(p + UP * h, [(0.1, 0), (0.17, 0.12), (0.12, 0.26), (0.0, 0.34)], 'pirinc', 1.0, sides=6)
    for a, b in zip(pts, pts[1:]):
        k.tube([a + UP * h * 0.86, b + UP * h * 0.86], 0.06, 'pirinc', 0.95, sides=4, cap0=False, cap1=False)
        k.tube([a + UP * h * 0.2, b + UP * h * 0.2], 0.035, 'pirinc_koyu', 0.95, sides=3, cap0=False, cap1=False)
        for t in (0.25, 0.5, 0.75):
            q = a.lerp(b, t)
            k.tube([q + UP * h * 0.2, q + UP * h * 0.86], 0.025, 'pirinc_koyu', 0.95, sides=3, cap0=False, cap1=False)


def _dome(k, c, R, slit, seed, rib=8, a_slit=-math.pi / 2, squash=1.0, mat='patina'):
    """Bakır rasathane kubbesi: pirinç kaburgalar, açık yarık (yarı açı slit), içeride sıcak ışık."""
    c = V(c)
    els = [D(v) for v in (0, 14, 28, 42, 55, 67, 77)]
    n = 28

    def Q(r, a, e):
        return c + V((r * math.cos(e) * math.cos(a), r * math.cos(e) * math.sin(a), r * math.sin(e) * squash))

    def half(e):                                         # yarığın kenarı: sabit genişlik
        return min(1.4, slit / max(0.2, math.cos(e)))
    k.new_group()
    g_o, g_i = [], []
    for e in els:
        w = half(e)
        aa = [a_slit + w + (TAU - 2 * w) * i / n for i in range(n + 1)]
        g_o.append([Q(R, a, e) for a in aa])
        g_i.append([Q(R * 0.95, a, e) for a in aa])
    pc = lambda p: cmul(jit(int((math.atan2(p.y - c.y, p.x - c.x) + 7) * n / TAU / 2) * 3 + int((p.z - c.z) / R * 5), 0.80, 1.0), 0.9 + 0.12 * fbm(p, 0.8))  # noqa: E731
    for i in range(len(els) - 1):
        for j in range(n):
            q = [g_o[i][j], g_o[i][j + 1], g_o[i + 1][j + 1], g_o[i + 1][j]]
            k.face(q, mat, pc, out=(q[0] + q[2]) / 2 - c)
    k.new_group()
    for i in range(len(els) - 1):
        for j in range(n):
            q = [g_i[i][j], g_i[i][j + 1], g_i[i + 1][j + 1], g_i[i + 1][j]]
            k.face(q, 'isik', 0.34, out=c - (q[0] + q[2]) / 2)
    # tepe başlığı
    k.lathe(c + UP * R * math.sin(els[-1]) * squash, [(R * 0.27, -0.06 * R), (R * 0.29, 0.02 * R), (R * 0.2, 0.07 * R), (R * 0.09, 0.1 * R), (R * 0.06, 0.2 * R), (R * 0.09, 0.24 * R), (0.0, 0.42 * R)],
            'pirinc', pirinc(seed), sides=14)
    # yarık kenar kirişleri
    for s in (0, n):
        k.tube([(g_o[i][s] + g_i[i][s]) / 2 for i in range(len(els))], R * 0.035, 'pirinc', 0.95, sides=5)
    for i in range(1, rib):
        a0 = a_slit + (TAU) * i / rib
        k.tube([Q(R * 1.012, a0, e) for e in els], R * 0.022, 'pirinc', 0.92, sides=4, cap0=False)
    e = els[3]
    w = half(e)
    k.tube([Q(R * 1.01, a_slit + w + (TAU - 2 * w) * i / 24, e) for i in range(25)], R * 0.018, 'pirinc', 0.92, sides=4)
    # dönme rayı
    k.ring(c, [(R * 0.98, -0.07 * R), (R * 1.09, -0.07 * R), (R * 1.09, 0.0), (R * 1.03, 0.05 * R), (R * 0.98, 0.05 * R)], 0, TAU, 'pirinc', pirinc(seed + 1), n=36)
    return els


def _telescope(k, c, d, ln, r):
    """Kademeli pirinç dürbün; c: dayanak noktası, d: bakış yönü."""
    c, d = V(c), V(d).normalized()
    x = d.orthogonal().normalized()
    y = d.cross(x)
    R = Matrix((x, y, d)).transposed()
    k.lathe(c, [(r * 0.35, -ln * 0.36), (r * 0.45, -ln * 0.34), (r * 0.45, -ln * 0.28), (r * 0.62, -ln * 0.26), (r * 0.62, -ln * 0.02), (r * 0.74, 0), (r * 0.74, ln * 0.05),
                (r * 0.68, ln * 0.06), (r * 0.74, ln * 0.34), (r * 0.84, ln * 0.35), (r * 0.84, ln * 0.39), (r * 0.78, ln * 0.4), (r * 0.9, ln * 0.6), (r * 1.06, ln * 0.61), (r * 1.06, ln * 0.67),
                (r * 0.9, ln * 0.67), (r * 0.86, ln * 0.64)], 'pirinc', pirinc(3), sides=20, rot=R, cap1=False)
    k.lathe(c, [(r * 0.0, ln * 0.655), (r * 0.5, ln * 0.65), (r * 0.88, ln * 0.635)], 'kristal', 0.45, sides=20, rot=R, cap0=False, cap1=False)


def rasathane():
    """Yüzen adada gözlemevi: yarığından dev dürbün çıkan bakır kubbe, sütunlu tambur, küçük yan kule, kırık merdiven."""
    start((0.42, -1.0, 0.2), 2.05, [((-0.9, -0.5, -0.2), 2.05), ((0.15, -1.0, 0.18), 1.1), ((0.5, 1, 0.3), 2.0)])
    k = Kit()
    r = random.Random(8)

    def outl(a):
        return 10.6 * (1 + 0.09 * math.sin(2 * a + 0.7) + 0.06 * math.sin(5 * a)) + 2.6 * math.exp(-((a - D(270)) / 0.35) ** 2) * 0.6
    island(k, outl, 12.5, 7, z=0.0, rings=10, sides=44, roots=6, root_size=3.4)
    k.mark('ada')
    # döşeme: iki basamaklı dairesel teras
    for lv, (r0, r1, z0, z1, n) in enumerate(((7.4, 9.5, -0.3, 0.42, 22), (6.0, 8.5, 0.1, 0.84, 20))):
        for i in range(n):
            a0, a1 = TAU * i / n + lv * 0.1, TAU * (i + 1) / n + lv * 0.1
            jj = r.uniform(-0.05, 0.03)
            k.ring((0, 0, 0), [(r0, z0), (r1, z0), (r1, z1 + jj - 0.08), (r1 - 0.08, z1 + jj), (r0, z1 + jj)], a0 + 0.004, a1 - 0.004, 'tas' if (i + lv) % 3 else 'tas_koyu', tas(i + lv * 30), n=2)
    # gövde: tambur + 10 yarım sütun + pencereler
    zb = 0.8
    k.lathe((0, 0, zb), [(6.5, 0), (6.5, 0.45), (6.2, 0.6), (6.05, 0.75), (5.95, 5.6), (6.0, 5.7)], 'tas', tas(50), sides=40, cap0=False, cap1=False)
    n = 10
    for i in range(n):
        a = D(-90) + TAU * (i + 0.5) / n
        column(k, P(6.55, a, zb + 0.5), 5.2, 60 + i, r=0.4, R=Rz(a))
    for i in range(n):
        a = D(-90) + TAU * i / n
        if i == 0:
            continue
        arch_window(k, P(6.05, a, zb + 1.5), P(1, a), 1.25, 3.2, 80 + i)
    # kapı: basamak, ışıklı kemer, alınlık yıldızı
    arch_window(k, (0, -6.1, zb + 0.12), (0, -1, 0), 1.9, 4.0, 90, mull=False)
    k.box((0, -6.15, zb + 1.35), (1.72, 0.16, 2.7), 'pirinc_koyu', 0.8)
    for s in (-1, 1):
        k.box((s * 0.44, -6.26, zb + 1.35), (0.72, 0.08, 2.4), 'pirinc', pirinc(4))
    star(k, (0, -6.62, zb + 5.05), (0, -1, 0), UP, 0.7, 1)
    # saçaklık
    for z0, z1, r1, m in ((5.6, 6.05, 7.1, 'tas'), (6.05, 6.45, 6.85, 'tas'), (6.45, 6.62, 7.25, 'tas_koyu'), (6.62, 6.95, 7.55, 'tas')):
        k.ring((0, 0, zb), [(5.6, z0), (r1, z0), (r1, z1 - 0.06), (r1 - 0.06, z1), (5.6, z1)], 0, TAU, m, tas(int(z0 * 10)), n=40)
    for i in range(40):
        a = TAU * i / 40
        k.box(P(6.97, a, zb + 6.36), (0.36, 0.26, 0.2), 'tas', 0.95, rot=Rz(a))
    # üst halka katı: ışıklı yuvarlak gözler, korkuluk, kubbe
    k.lathe((0, 0, zb + 6.95), [(5.3, 0), (5.3, 0.3), (5.05, 0.4), (5.05, 1.5), (5.3, 1.62), (5.3, 1.9)], 'tas', tas(51), sides=36, cap0=False)
    for i in range(18):
        a = TAU * (i + 0.5) / 18
        R = Matrix((V((-math.sin(a), math.cos(a), 0)), UP, P(1, a))).transposed()
        k.ring(P(5.03, a, zb + 7.9), [(0.3, 0.0), (0.44, 0.0), (0.44, 0.12), (0.3, 0.12)], 0, TAU, 'pirinc', 0.95, n=10, R=R)
        k.new_group()
        k.face([P(5.09, a, zb + 7.9) + R @ (P(0.31, TAU * j / 10)) for j in range(10)], 'isik', 0.9, out=P(1, a))
    _railing(k, [P(7.05, D(-90) + TAU * i / 24, zb + 6.95) for i in range(25)], 0.85, step=2)
    k.mark('govde')
    dc = V((0, 0, zb + 9.0))
    _dome(k, dc, 5.1, 0.24, 9, a_slit=D(-68))
    look = V((math.cos(D(-68)) * 0.8, math.sin(D(-68)) * 0.8, 0.62))
    _telescope(k, dc + UP * 0.9, look, 12.5, 0.95)
    k.box(dc + UP * 0.1, (2.0, 2.0, 1.6), 'pirinc_koyu', 0.85, ch=0.3)
    k.mark('kubbe')
    # yan kulecik (arka solda), küçük kubbeli, köprüyle bağlı
    tc = P(8.6, D(142), 0)
    k.lathe(tc, [(1.75, -0.6), (1.75, 0.5), (1.5, 0.75), (1.38, 7.6), (1.7, 7.95), (1.7, 8.25), (1.3, 8.3)], 'tas', tas(52), sides=18)
    for j, z in enumerate((2.2, 5.0)):
        arch_window(k, tc + P(1.42, D(-110 + 80 * j), z), P(1, D(-110 + 80 * j)), 0.6, 1.6, 95 + j)
        arch_window(k, tc + P(1.42, D(-20 - 175 * j), z + 0.6), P(1, D(-20 - 175 * j)), 0.6, 1.6, 97 + j)
    _dome(k, tc + UP * 8.35, 1.5, 0.14, 12, rib=6, a_slit=D(-150), squash=1.15)
    k.mark('kule')
    # önde merdiven: adadan aşağı iner, sonra basamaklar boşlukta süzülür
    for i in range(13):
        z = 0.36 - i * 0.36
        y = -9.4 - i * 0.62
        fl = max(0, i - 6)
        w = 4.2 - fl * 0.18
        rot = Rz(r.uniform(-0.03, 0.03) * (1 + fl * 2)) @ Matrix.Rotation(r.uniform(-0.02, 0.02) * (1 + fl * 2.2), 3, 'Y')
        c = V((r.uniform(-0.05, 0.05) * (1 + fl * 3), y - fl * 0.22, z - 0.2 - fl * 0.08))
        k.box(c, (w, 0.76, 0.4), 'tas' if i % 3 else 'tas_koyu', tas(100 + i), rot=rot, ch=0.05)
        if i < 7:
            k.box(c - UP * 0.5, (w * 0.86, 0.7, 0.7), 'tas_koyu', tas(120 + i))
    for s in (-1, 1):                                    # merdiven başında fenerli babalar
        k.box((s * 2.75, -9.3, 0.9), (0.9, 0.9, 2.0), 'tas', tas(130 + s), ch=0.12)
        k.box((s * 2.75, -9.3, 2.0), (1.15, 1.15, 0.24), 'tas_koyu', tas(131), ch=0.12)
        b = V((s * 2.75, -9.3, 2.1))
        k.tube([b, b + UP * 1.5, b + V((-s * 0.25, 0, 2.05)), b + V((-s * 0.7, 0, 2.1)), b + V((-s * 0.85, 0, 1.85))], 0.06, 'pirinc', 0.95, sides=5)
        lantern(k, b + V((-s * 0.85, 0, 1.85)), 0.95)
    # terasta küçük usturlap ve moloz
    sc = P(8.0, D(20), 0.84)
    k.lathe(sc, [(0.7, 0), (0.62, 0.3), (0.32, 0.5), (0.28, 1.2), (0.45, 1.4)], 'tas', tas(140), sides=10)
    for tilt, spin in ((90, 20), (90, 110), (30, 60)):
        k.ring(sc + UP * 2.35, [(0.82, -0.05), (0.94, -0.05), (0.94, 0.05), (0.82, 0.05)], 0, TAU, 'pirinc', pirinc(tilt), n=22, R=Rz(D(spin)) @ Matrix.Rotation(D(tilt), 3, 'X'))
    boulder(k, (-7.6, -6.2, 0.0), 1.0, 4)
    boulder(k, (9.6, -4.4, -0.2), 1.3, 6, (1, 1, 0.7))
    cluster(k, (-9.3, -4.6, -0.3), (-0.5, -0.4, 1), 1.7, 5, 77)
    cluster(k, (8.4, 5.8, 0.0), (0.4, 0.3, 1), 1.9, 5, 78)
    k.build('rasathane')
    done(24000, ao_dist=1.8)


# ============================================================================= USTURLAP
US_C = 12.4     # küre merkezinin yüksekliği


def _graduated(k, c, R, r, w, th, seed, ticks=72, mat='pirinc'):
    """Dereceli çember: yassı kuşak + kenar bilezikleri + çentikler."""
    e = w - 0.11    # bilezik içinde kalan köşeler gölgede karardığından yüz bilezikten önce bölünür
    k.ring(c, [(r - th, -w), (r, -w), (r, -e), (r, e), (r, w), (r - th, w), (r - th, e), (r - th, -e)], 0, TAU, mat, pirinc(seed), n=72, R=R)
    for s in (-1, 1):
        k.ring(c, [(r - th * 1.3, s * w - 0.07), (r + th * 0.5, s * w - 0.07), (r + th * 0.5, s * w + 0.07), (r - th * 1.3, s * w + 0.07)], 0, TAU, 'pirinc_koyu', 0.95, n=72, R=R)
    for i in range(ticks):
        big = i % 6 == 0
        Rt = R @ Rz(TAU * i / ticks)
        k.box(c + Rt @ V((r + 0.03, 0, 0 if big else -w * 0.45)), (0.1, 0.12 if big else 0.06, w * (1.7 if big else 0.8)), 'pirinc' if big else 'pirinc_koyu', 1.0, rot=Rt)


def usturlap():
    """Dev usturlap: adacıkta taş kaide, dört pençeli pirinç ayak, duran ufuk ve meridyen çemberleri."""
    start((0.5, -1.0, 0.16), 2.1, [((-0.8, -0.6, -0.2), 2.1), ((0.2, -1.0, 0.2), 1.2)])
    k = Kit()

    def outl(a):
        return 7.4 * (1 + 0.12 * math.sin(2 * a + 2.0) + 0.07 * math.sin(5 * a + 1))
    island(k, outl, 10.5, 17, rings=9, sides=36, roots=5, root_size=3.0)
    for lv, (r1, z1, n) in enumerate(((6.2, 0.35, 16), (5.2, 0.8, 14), (4.2, 1.25, 12))):
        for i in range(n):
            if lv == 0 and i in (4, 11):
                continue
            k.ring((0, 0, 0), [(r1 - 1.6, z1 - 0.8), (r1, z1 - 0.8), (r1, z1 - 0.07), (r1 - 0.07, z1), (r1 - 1.6, z1)], TAU * i / n + 0.006, TAU * (i + 1) / n - 0.006,
                   'tas' if (i + lv) % 3 else 'tas_koyu', tas(i + lv * 20), n=2)
    k.lathe((0, 0, 1.2), [(2.9, 0), (2.9, 0.3), (2.4, 0.5), (2.1, 1.5), (2.4, 1.75), (2.4, 2.0), (1.2, 2.05)], 'tas', tas(60), sides=8)
    for i in range(4):
        a = D(-90 + 90 * i)
        star(k, P(2.13, a, 2.2), P(1, a), UP, 0.5, i)
    c = V((0, 0, US_C))
    rr = 8.4
    for i in range(4):                                  # ayaklar: S kıvrımlı kol ufuk çemberini taşır
        a = D(45 + 90 * i)
        pts = [P(1.5, a, 3.1), P(2.6, a, 3.6), P(4.4, a, 5.0), P(6.4, a, 7.6), P(7.9, a, 10.2), P(rr + 0.25, a, 12.1)]
        pts2 = []
        for q0, q1 in zip(pts, pts[1:]):
            pts2 += [q0, q0.lerp(q1, 0.5)]
        k.tube(pts2 + [pts[-1]], [0.34 - 0.012 * j for j in range(len(pts2) + 1)], 'pirinc', pirinc(20 + i), sides=7)
        k.lathe(P(rr + 0.25, a, 11.9), [(0.3, 0), (0.42, 0.2), (0.42, 0.5), (0.3, 0.75), (0.16, 1.0), (0.22, 1.2), (0.0, 1.6)], 'pirinc', pirinc(21), sides=8)
        k.lathe(P(2.6, a, 3.5), [(0.0, -0.45), (0.4, -0.2), (0.5, 0.1), (0.35, 0.4), (0.0, 0.55)], 'pirinc_koyu', 0.95, sides=8)
        b = P(4.4, a, 5.0)
        lantern(k, b - UP * 0.25, 1.0, chain=0.4)
    # ufuk çemberi (yatay, geniş, taş kakma gibi iki tonlu)
    k.ring(c, [(rr - 0.75, -0.16), (rr + 0.55, -0.16), (rr + 0.55, 0.16), (rr - 0.75, 0.16)], 0, TAU, 'pirinc', pirinc(5), n=72)
    k.ring(c, [(rr - 0.45, 0.14), (rr + 0.2, 0.14), (rr + 0.2, 0.22), (rr - 0.45, 0.22)], 0, TAU, 'patina', 0.95, n=72)
    for i in range(48):
        R = Rz(TAU * i / 48)
        k.box(c + R @ V((rr - 0.12, 0, 0.22)), (0.6 if i % 4 == 0 else 0.3, 0.1, 0.1), 'pirinc', 1.0, rot=R)
    # meridyen çemberi (dikey, sabit)
    _graduated(k, c, Rz(D(28)) @ RX90, 8.0, 0.32, 0.22, 6)
    k.tube([c - UP * 9.2, c - UP * 7.9], 0.3, 'pirinc', 1.0, sides=8)
    k.lathe(c - UP * 9.35, [(1.3, 0), (1.2, 0.25), (0.6, 0.5), (0.45, 1.1), (0.7, 1.35), (0.5, 1.55)], 'pirinc', pirinc(9), sides=12)
    # etrafta: kırık sütun, kaya, kristal
    column(k, P(6.3, D(205), 0), 6.0, 70, r=0.5, broken=2.6)
    boulder(k, P(6.4, D(330), 0.1), 1.1, 9)
    boulder(k, P(6.9, D(300), -0.2), 0.6, 10)
    cluster(k, P(6.7, D(75), -0.2), (0.1, 0.5, 1), 2.0, 6, 31)
    cluster(k, P(7.0, D(232), -0.2), (-0.4, -0.4, 1), 1.5, 5, 33)
    k.build('usturlap')
    done(15000, ao_dist=1.6)


def usturlap_ic():
    """Usturlabın dönen iç çemberleri: burçlar kuşağı, iki yörünge, gezegenler ve ortada ışıyan güneş (merkez = orijin, eksen Z)."""
    start((0.5, -1.0, 0.4), 2.3)
    k = Kit()
    c = V((0, 0, 0))
    _graduated(k, c, Matrix.Rotation(D(23.5), 3, 'X'), 7.35, 0.5, 0.16, 1, ticks=60)
    k.ring(c, [(6.75, -0.12), (6.95, -0.12), (6.95, 0.12), (6.75, 0.12)], 0, TAU, 'pirinc', pirinc(2), n=60, R=RX90)
    k.ring(c, [(5.0, -0.09), (5.18, -0.09), (5.18, 0.09), (5.0, 0.09)], 0, TAU, 'pirinc', pirinc(3), n=52, R=Matrix.Rotation(D(-12), 3, 'X'))
    k.ring(c, [(3.4, -0.07), (3.54, -0.07), (3.54, 0.07), (3.4, 0.07)], 0, TAU, 'pirinc', pirinc(4), n=44, R=Matrix.Rotation(D(9), 3, 'Y'))
    k.tube([V((0, 0, -6.85)), V((0, 0, 6.85))], 0.11, 'pirinc', 1.0, sides=6)
    k.lathe((0, 0, 0), [(1.35 * math.cos(D(e)), 1.35 * math.sin(D(e))) for e in range(-90, 91, 15)], 'isik', 1.0, sides=24)
    for i in range(12):                                  # güneş ışınları
        a = TAU * i / 12
        k.tube([P(1.25, a), P(2.3 if i % 2 == 0 else 1.9, a)], [0.16, 0.02], 'pirinc', 1.0, sides=4)

    def ball(p, r, mat, col):
        k.lathe(p, [(r * math.cos(D(e)), r * math.sin(D(e))) for e in range(-90, 91, 22)] + [(0, r)], mat, col, sides=14)
    ball(Matrix.Rotation(D(-12), 3, 'X') @ P(5.09, 0.7), 0.52, 'patina', lambda p: 0.8 + 0.2 * math.sin(p.z * 14))
    ball(Matrix.Rotation(D(9), 3, 'Y') @ P(3.47, 3.6), 0.36, 'kristal', 0.6)
    q = Matrix.Rotation(D(-12), 3, 'X') @ P(5.09, 3.9)
    ball(q, 0.62, 'tas', lambda p: 0.75 + 0.25 * math.sin((p.z - q.z) * 11))
    k.ring(q, [(0.85, -0.03), (1.15, -0.03), (1.15, 0.03), (0.85, 0.03)], 0, TAU, 'pirinc', 1.0, n=24, R=Matrix.Rotation(D(25), 3, 'X'))
    k.build('ic')
    done(8000, ao_dist=0.9)


# ============================================================================= KALINTI (merdiven + sütunlu galeri)
def kalinti():
    """Uzun taş ada: kırık geniş merdiven, saçaklığı yarım kalmış sütun dizisi, tek başına duran yıldızlı kemer."""
    start((0.5, -1.0, 0.22), 2.1, [((-0.8, -0.7, -0.15), 2.1), ((0.1, -1.0, 0.1), 1.2)])
    k = Kit()
    r = random.Random(19)

    def outl(a):
        return 1.0 / math.sqrt((math.cos(a) / 14.5) ** 2 + (math.sin(a) / 6.6) ** 2) * (1 + 0.1 * math.sin(3 * a + 0.4) + 0.05 * math.sin(7 * a))
    island(k, outl, 9.5, 27, rings=9, sides=48, lobes=4, roots=6, root_size=3.0)
    # döşeme taşları (kenarda eksik)
    for ix in range(-6, 6):
        for iy in range(-2, 2):
            x, y = ix * 2.05 + 1.0, iy * 2.0 + 1.6
            if (x / 13.0) ** 2 + ((y - 0.4) / 5.6) ** 2 > 0.95 or (ix, iy) in ((2, -2), (-4, 1), (5, 0)):
                continue
            k.box((x, y, 0.12 + r.uniform(-0.05, 0.04)), (1.98, 1.93, 0.5), 'tas' if (ix + iy) % 2 else 'tas_koyu', tas(ix * 7 + iy + 60), rot=Rz(r.uniform(-0.012, 0.012)), ch=0.06)
    # stylobat ve sütun dizisi (arkada)
    for i in range(9):
        if i != 7:
            k.box((-10.6 + i * 2.45, 3.6, 0.55), (2.4, 2.0, 0.5), 'tas', tas(90 + i), ch=0.07)
    xs = [-10.2, -7.1, -4.0, -0.9, 2.2, 5.3]
    brk = {4: 4.9, 5: 2.2}
    for i, x in enumerate(xs):
        column(k, (x, 3.6, 0.8), 7.6, 30 + i, r=0.62, broken=brk.get(i))
    for i, (x0, x1) in enumerate(((-11.4, -8.7), (-8.68, -5.6), (-5.58, -2.45), (-2.43, 0.4))):
        for z0, z1, d, m in ((8.4, 8.95, 1.5, 'tas'), (8.95, 9.1, 1.36, 'tas_koyu'), (9.1, 9.6, 1.44, 'tas'), (9.6, 9.85, 2.1, 'tas')):
            k.box(((x0 + x1) / 2, 3.6, (z0 + z1) / 2), (x1 - x0, d, z1 - z0), m, tas(110 + i), ch=0.04)
        if i < 3:
            star(k, ((x0 + x1) / 2, 2.86, 9.35), (0, -1, 0), UP, 0.3, i, gem='isik' if i == 1 else None)
    # kopmuş saçaklık parçası: yerinden ayrılmış, eğik süzülür
    R = Matrix.Rotation(D(-14), 3, 'Y') @ Rz(D(6))
    for z0, z1, d, m in ((0, 0.55, 1.5, 'tas'), (0.55, 0.7, 1.36, 'tas_koyu'), (0.7, 1.2, 1.44, 'tas'), (1.2, 1.45, 2.1, 'tas')):
        k.box(V((2.3, 3.5, 9.7)) + R @ V((0, 0, (z0 + z1) / 2)), (2.7, d, z1 - z0), m, tas(118), rot=R, ch=0.04)
    for i, (x, y, z, s, a) in enumerate(((2.3, 3.4, 7.2, 1.0, 0.5), (5.2, 3.7, 4.6, 1.15, -0.4), (5.7, 3.4, 6.4, 0.9, 1.1), (4.3, 3.9, 8.4, 0.55, 0.8))):
        Rt = Matrix.Rotation(a, 3, 'X') @ Matrix.Rotation(a * 0.7, 3, 'Y')
        k.loft([[V((x, y, z)) + Rt @ V((0.55 * s * (0.88 if j % 2 else 1) * math.cos(TAU * j / 16), 0.55 * s * (0.88 if j % 2 else 1) * math.sin(TAU * j / 16), h)) for j in range(16)]
                for h in (-0.6 * s, 0.6 * s)], 'tas', tas(120 + i))
    k.mark('sutunlar')
    # sağ uçta kemer: iki paye + taş kemer, içinde asılı fener
    ax = 10.2
    for s in (-1, 1):
        px = ax + s * 2.0
        k.box((px, 1.4, 2.6), (1.15, 1.5, 4.8), 'tas', tas(130 + s), ch=0.12)
        k.box((px, 1.4, 0.55), (1.6, 1.95, 0.7), 'tas_koyu', tas(131), ch=0.12)
        k.box((px, 1.4, 5.1), (1.5, 1.85, 0.36), 'tas_koyu', tas(132), ch=0.1)
    for i in range(9):
        a0, a1 = math.pi * i / 9, math.pi * (i + 1) / 9
        out = 2.75 if i != 4 else 3.05
        k.ring((ax, 1.4, 5.3), [(1.42, -0.62), (out, -0.72), (out, 0.72), (1.42, 0.62)], a0 + 0.012, a1 - 0.012, 'tas' if i % 2 else 'tas_koyu', tas(140 + i), n=2, R=RX90)
    star(k, (ax, 0.62, 7.55), (0, -1, 0), UP, 0.62, 5)
    lantern(k, (ax, 1.4, 6.7), 1.35, chain=0.7)
    k.mark('kemer')
    # önde geniş merdiven: sola doğru yükselmez, boşluğa iner ve dağılır
    for i in range(11):
        z = 0.1 - i * 0.4
        y = -4.4 - i * 0.7
        fl = max(0, i - 5)
        n = 4
        for j in range(n):
            if (i, j) in ((4, 3), (6, 0), (7, 3), (8, 1), (9, 0), (9, 3), (10, 1), (10, 2)):
                continue
            x = -6.6 + j * 2.1
            rot = Rz(r.uniform(-0.05, 0.05) * fl) @ Matrix.Rotation(r.uniform(-0.09, 0.09) * fl, 3, 'Y')
            k.box((x + r.uniform(-0.1, 0.1) * fl, y - fl * 0.25, z - 0.2 - fl * 0.12 + r.uniform(-0.12, 0.12) * fl), (2.05, 0.86, 0.44), 'tas' if (i + j) % 3 else 'tas_koyu', tas(150 + i * 4 + j), rot=rot, ch=0.05)
        if i < 5:
            k.box((-3.45, y + 0.1, z - 0.75), (7.7, 0.8, 0.8), 'tas_koyu', tas(200 + i))
    # devrik sütun ve moloz
    R = Rz(D(24)) @ Matrix.Rotation(D(86), 3, 'Y')
    column(k, (3.4, -1.3, 1.0), 6.4, 210, r=0.6, broken=4.2, R=R)
    boulder(k, (12.4, -2.0, 0.0), 1.2, 12)
    boulder(k, (-12.6, 0.6, 0.0), 1.5, 13, (1.1, 1, 0.8))
    boulder(k, (-11.2, -2.4, 0.1), 0.7, 14)
    cluster(k, (-9.8, -3.7, -0.1), (-0.3, -0.5, 1), 2.2, 6, 41)
    cluster(k, (7.2, -4.5, -0.1), (0.2, -0.5, 1), 1.7, 5, 43)
    k.build('kalinti')
    done(18000, ao_dist=1.6)


# ============================================================================= KÖPRÜ (kırık su kemeri)
def kopru():
    """Raya koşut yüzen kırık su kemeri: üç göz, oluğundan ışıklı su akar ve kırık uçtan boşluğa dökülür. Uzunluk X boyunca."""
    start((0.45, -1.0, 0.2), 2.0, [((-0.8, -0.7, -0.2), 2.0), ((0.1, -1.0, 0.05), 1.2)])
    k = Kit()
    r = random.Random(29)
    S = 9.0                                              # göz açıklığı
    xs = [-13.5, -4.5, 4.5, 13.5]
    top = 9.0
    for i, x in enumerate(xs):
        # paye: taş sıraları
        z = -1.0
        j = 0
        while z < 3.6:
            h = r.uniform(0.85, 1.15)
            w = 2.7 - 0.05 * j
            k.box((x, 0, z + h / 2), (w + r.uniform(-0.05, 0.05), 3.0 + r.uniform(-0.05, 0.05), h - 0.02), 'tas' if j % 3 else 'tas_koyu', tas(i * 10 + j), ch=0.12)
            z += h
            j += 1
        k.box((x, 0, z + 0.2), (3.1, 3.4, 0.4), 'tas_koyu', tas(50 + i), ch=0.14)
        # alt: kaya parçası üstünde durur
        off = i * 1.3
        island(k, lambda a, o=off: 3.0 * (1 + 0.16 * math.sin(2 * a + o) + 0.1 * math.sin(3 * a - o)), 5.6 + 1.5 * (i % 2), 60 + i, z=-0.8, rings=7, sides=24, lobes=2, roots=2, root_size=2.2, at=(x, 0.0))
    zc = z + 0.4
    k.mark('payeler')

    def arch(xm, skip=()):
        R = S / 2 - 1.25
        n = 13
        for q in range(n):
            if q in skip:
                continue
            a0, a1 = math.pi * q / n, math.pi * (q + 1) / n
            k.ring((xm, 0, zc), [(R, -1.4), (R + 0.95, -1.5), (R + 0.95, 1.5), (R, 1.4)], a0 + 0.008, a1 - 0.008, 'tas' if q % 2 else 'tas_koyu', tas(int(xm * 3) + q + 70), n=1, R=RX90)
        # kemer sırtından tablaya dolgu (yalnız dış yüzler)
        m = 14
        for s in (1, -1):
            k.new_group()
            for q in range(m):
                a0, a1 = math.pi * q / m, math.pi * (q + 1) / m
                if any(sk / n * math.pi - 0.1 < (a0 + a1) / 2 < (sk + 1) / n * math.pi + 0.1 for sk in skip):
                    continue
                p0 = V((xm + (R + 0.96) * math.cos(a0), -1.36 * s, zc + (R + 0.96) * math.sin(a0)))
                p1 = V((xm + (R + 0.96) * math.cos(a1), -1.36 * s, zc + (R + 0.96) * math.sin(a1)))
                k.face([p0, p1, V((p1.x, p1.y, top - 0.24)), V((p0.x, p0.y, top - 0.24))], 'tas', tas(90), out=V((0, -s, 0)))
    for i, x in enumerate(xs):                           # göz aralarındaki dolu paye üstü
        k.box((x, 0, (zc + top - 0.24) / 2), (0.62, 2.72, top - 0.24 - zc), 'tas', tas(92 + i))
    arch(-9.0)
    arch(0.0)
    arch(9.0, skip=(5, 6, 7))
    for i in range(3):                                   # düşen kilit taşları
        p = V((8.4 + i * 0.7, r.uniform(-0.6, 0.6), zc + 1.2 - i * 1.5))
        Rt = Matrix.Rotation(r.uniform(-0.9, 0.9), 3, 'X') @ Matrix.Rotation(r.uniform(-0.9, 0.9), 3, 'Y')
        k.box(p, (0.95, 2.6 - 0.5 * i, 0.9), 'tas', tas(95 + i), rot=Rt, ch=0.1)
    k.mark('kemerler')
    # tabla, oluk duvarları, silme; sağ gözde kopuk
    segs = [(-15.6, -11.0), (-10.98, -6.8), (-6.78, -2.3), (-2.28, 2.3), (2.32, 7.2)]
    for i, (a, b) in enumerate(segs):
        xm, w = (a + b) / 2, b - a
        k.box((xm, 0, top + 0.2), (w, 3.3, 0.5), 'tas', tas(100 + i), ch=0.05)
        k.box((xm, 0, top - 0.12), (w, 3.0, 0.22), 'tas_koyu', tas(105 + i))
        for s in (-1, 1):
            k.box((xm, s * 1.3, top + 0.95), (w, 0.5, 1.05), 'tas', tas(110 + i * 2 + s), ch=0.05)
            k.box((xm, s * 1.32, top + 1.58), (w, 0.74, 0.24), 'tas_koyu', tas(120 + i), ch=0.05)
        k.box((xm, 0, top + 0.62), (w, 2.1, 0.5), 'kristal', lambda p: 0.5 + 0.22 * fbm(p, 0.9))
        for q in range(int(w / 0.8)):
            for s in (-1, 1):
                k.box((a + 0.4 + q * 0.8, s * 1.62, top - 0.1), (0.3, 0.3, 0.22), 'tas', 0.95)
    k.box((13.6, 0, top + 0.25), (4.0, 3.3, 0.5), 'tas', tas(108), ch=0.05)
    k.box((14.2, 1.3, top + 1.0), (2.8, 0.5, 1.05), 'tas', tas(109), ch=0.05)
    R = Matrix.Rotation(D(16), 3, 'Y') @ Matrix.Rotation(D(9), 3, 'X')
    pc = V((9.9, 0, top + 0.9))
    k.box(pc, (2.6, 3.3, 0.5), 'tas', tas(112), rot=R, ch=0.05)
    for s in (-1, 1):
        k.box(pc + R @ V((0.1 * s, s * 1.3, 0.75)), (2.4 - 0.4 * s, 0.5, 1.05), 'tas', tas(113), rot=R, ch=0.05)
    # dökülen ışık: kırık uçtan aşağı incelen perdeler
    for j, (y0, w, ln) in enumerate(((0.0, 0.95, 10.5), (-0.55, 0.4, 7.0), (0.6, 0.35, 8.5))):
        g = []
        for q in range(12):
            t = q / 11
            x = 7.2 + 1.7 * (1 - math.exp(-t * 4)) + 0.05 * j
            zz = top + 0.82 - 0.25 * t - ln * t * t
            ww = w * (1 - 0.72 * t) * (1 + 0.18 * math.sin(t * 9 + j))
            g.append([V((x + 0.12 * math.cos(e * 1.5), y0 + ww * e + 0.12 * math.sin(t * 5 + j), zz)) for e in (-1, -0.4, 0.3, 1)])
        k.sheet(g, 'kristal', lambda i2, j2: max(0.05, (0.75 if j2 in (1, 2) else 0.45) * (1 - i2 / 11) ** 0.7), thick=0.06)
    # fenerler ve kristaller
    for i, x in enumerate((-13.5, -4.5, 4.5)):
        b = V((x, -1.55, top + 1.65))
        k.tube([b, b + V((0, 0, 1.5)), b + V((0, -0.35, 2.05)), b + V((0, -0.85, 2.05)), b + V((0, -1.0, 1.8))], 0.07, 'pirinc', 0.95, sides=5)
        lantern(k, b + V((0, -1.0, 1.8)), 1.1)
    for i, x in enumerate(xs):
        if i != 1:
            cluster(k, (x + 1.7, -1.6, -0.9), (0.4, -0.6, 1), 1.7, 4, 61 + i)
    star(k, (-9.0, -1.42, zc + 5.0 - 0.9), (0, -1, 0), UP, 0.55, 1)
    star(k, (0.0, -1.42, zc + 5.0 - 0.9), (0, -1, 0), UP, 0.55, 2)
    k.build('kopru')
    done(17000, ao_dist=1.6)


# ============================================================================= MOLOZ, FENER
def parca():
    """Süzülen moloz öbeği: başlıklı sütun parçası, silmeli blok, dereceli çember kırığı, basamak, kaya."""
    start((0.5, -1.0, 0.3), 2.2, [((-0.9, 0.5, -0.2), 2.2)])
    k = Kit()
    # tek bir sütun, ekseni boyunca dağılmış: kırık gövdeli kaide, iki tambur, başlık
    ax = Matrix.Rotation(D(52), 3, 'Y') @ Matrix.Rotation(D(16), 3, 'X')
    o = V((-2.6, 0.3, -1.7))
    column(k, o, 5.2, 7, r=0.72, broken=2.0, R=ax)
    for i, (h, ln, dx, dy, tw) in enumerate(((3.2, 1.05, 0.12, -0.1, 0.2), (4.7, 0.8, -0.15, 0.22, -0.35))):
        R = ax @ Matrix.Rotation(tw, 3, 'X') @ Matrix.Rotation(tw * 0.6, 3, 'Y')
        q = o + ax @ V((dx, dy, h))
        k.loft([[q + R @ V((0.67 * w * (0.88 if j % 2 else 1) * math.cos(TAU * j / 20), 0.67 * w * (0.88 if j % 2 else 1) * math.sin(TAU * j / 20), z)) for j in range(20)]
                for z, w in ((-ln / 2, 0.93), (-ln / 2 + 0.06, 1.0), (ln / 2 - 0.06, 0.99), (ln / 2, 0.92))], 'tas', tas(30 + i))
        k.lathe(q, [(0.0, ln / 2 + 0.05), (0.16, ln / 2 + 0.05), (0.16, ln / 2 - 0.02)], 'pirinc_koyu', 0.9, sides=8, rot=R)
    capital(k, o + ax @ V((0.2, 0.1, 5.7)), 0.0, 7, r=0.74, R=ax @ Matrix.Rotation(-0.35, 3, 'X') @ Rz(0.4))
    # silmeli saçaklık bloğu, yüzünde yıldız; bir ucu kırık
    R = Rz(0.35) @ Matrix.Rotation(D(-17), 3, 'Y') @ Matrix.Rotation(D(10), 3, 'X')
    c = V((-0.4, -1.0, 1.7))
    for i, (z0, z1, d, m, x1) in enumerate(((0, 0.5, 1.2, 'tas', 1.3), (0.5, 0.64, 1.06, 'tas_koyu', 1.15), (0.64, 1.04, 1.15, 'tas', 1.2), (1.04, 1.28, 1.7, 'tas', 0.95))):
        yy = d / 2
        lo = [V((-1.3, -yy, z0)), V((x1 + 0.2, -yy, z0)), V((x1 - 0.15, 0.1, z0)), V((x1 + 0.1, yy, z0)), V((-1.3, yy, z0))]
        k.loft([[c + R @ q for q in lo], [c + R @ V((q.x - (0.12 if q.x > 0 else 0), q.y, z1)) for q in lo]], m, tas(3 + i // 2))
    star(k, c + R @ V((-0.2, -0.58, 0.84)), R @ V((0, -1, 0)), R @ UP, 0.34, 2, gem='isik')
    # dereceli pirinç çember kırığı
    R = Rz(-0.3) @ Matrix.Rotation(D(68), 3, 'X') @ Matrix.Rotation(D(12), 3, 'Y')
    c = V((0.6, 0.9, -0.6))
    k.ring(c, [(2.75, -0.24), (3.0, -0.24), (3.0, 0.24), (2.75, 0.24)], D(-78), D(8), 'pirinc', pirinc(2), n=16, R=R)
    for s in (-1, 1):
        k.ring(c, [(2.68, s * 0.24), (3.08, s * 0.24), (3.08, s * 0.34), (2.68, s * 0.34)], D(-78), D(8), 'pirinc_koyu', 0.95, n=16, R=R)
    for i in range(12):
        Rt = R @ Rz(D(-74 + i * 7))
        k.box(c + Rt @ V((3.03, 0, 0)), (0.08, 0.08, 0.4 if i % 3 == 0 else 0.22), 'pirinc', 1.0, rot=Rt)
    # basamak taşı ve kayalar
    k.box((-2.5, -1.5, 0.3), (1.8, 0.8, 0.42), 'tas_koyu', tas(9), rot=Rz(0.7) @ Matrix.Rotation(D(-22), 3, 'X'), ch=0.07)
    boulder(k, (1.7, -1.3, -1.7), 0.8, 3, n=11, m=7)
    boulder(k, (-3.5, 1.2, 0.9), 0.42, 5)
    boulder(k, (2.9, -0.5, -0.4), 0.34, 6)
    boulder(k, (-0.9, -0.9, -1.9), 0.3, 8)
    k.build('parca')
    done(3200, lods=True, ao_dist=0.8)


def fener():
    """Yol feneri: ray boyunca düzenli duran, taş sarkaçlı pirinç hilal kol ve asılı fener (boy ≈ 4,6)."""
    start((0.6, -1.0, 0.15), 2.3)
    k = Kit()
    k.lathe((0, 0, 0), [(0.0, -2.5), (0.07, -2.3), (0.16, -2.0), (0.1, -1.85), (0.28, -1.4), (0.5, -0.75), (0.62, -0.25), (0.62, 0.0), (0.72, 0.05), (0.72, 0.2), (0.5, 0.26)], 'tas', tas(2), sides=12)
    k.lathe((0, 0, 0), [(0.64, -0.3), (0.7, -0.24), (0.7, -0.12), (0.64, -0.06)], 'pirinc', 1.0, sides=16, cap0=False, cap1=False)
    k.lathe((0, 0, 0.22), [(0.42, 0), (0.46, 0.12), (0.22, 0.3), (0.13, 0.7), (0.2, 0.8), (0.12, 0.92)], 'pirinc', pirinc(1), sides=12)
    pts = []
    for i in range(15):                                  # hilal: 250° yay
        a = D(-90 + 236 * i / 14)
        pts.append(V((1.05 * math.cos(a) - 0.0, 0, 2.15 + 1.05 * math.sin(a))))
    k.tube(pts, [0.075 + 0.05 * math.sin(math.pi * i / 14) for i in range(15)], 'pirinc', pirinc(3), sides=7)
    lantern(k, V((0.0, 0, 3.12)), 1.05, chain=0.12)
    star(k, V((-1.0, -0.04, 2.55)), (0, -1, 0), UP, 0.3, 1, gem=None)
    star(k, V((-1.0, 0.04, 2.55)), (0, 1, 0), UP, 0.3, 1, gem=None)
    k.build('fener')
    done(1600, lods=True, ao_dist=0.5)


# ============================================================================= IŞIK YELKENLİSİ
def yelkenli():
    """Güneş yelkenlisi: ince pirinç-ahşap gövde, üç yelpaze yelken, kıç feneri. Burun Blender +Y → oyunda -Z (gidiş)."""
    start((0.8, -0.8, 0.35), 2.2, [((-0.9, 0.7, 0.1), 2.2)])
    k = Kit()
    ys = [-4.2, -3.9, -3.0, -1.6, 0.2, 2.0, 3.4, 4.4, 5.0]
    bs = [0.55, 0.72, 0.9, 1.0, 0.98, 0.8, 0.5, 0.22, 0.03]
    ks = [-0.1, -0.45, -0.75, -0.9, -0.92, -0.75, -0.42, 0.0, 0.42]
    tp = [0.95, 0.85, 0.62, 0.48, 0.45, 0.52, 0.68, 0.88, 1.02]
    rings = []
    for y, b, z, t in zip(ys, bs, ks, tp):
        rings.append([V((b * math.sin(a), y, z + (t - z) * (1 - math.cos(a)) * (0.62 if abs(a) < 1.5 else 0.0) if abs(a) < 1.5 else t))
                      for a in [D(v) for v in (-90, -66, -42, -20, 0, 20, 42, 66, 90)]])
    k.loft(rings, lambda i, j: 'pirinc_koyu' if j in (0, 7) else 'tas', lambda p: tas(3)(p) if p.z < 0.4 else 0.95)
    for s in (0, 8):
        k.tube([q[s] for q in rings], 0.07, 'pirinc', 1.0, sides=5)
    k.tube([V((0, 4.9, 0.95)), V((0, 5.8, 1.3)), V((0, 6.5, 1.9))], [0.08, 0.06, 0.02], 'pirinc', 1.0, sides=5)
    k.box((0, -2.9, 1.05), (1.3, 1.7, 0.8), 'tas', tas(5), ch=0.2)
    k.box((0, -2.9, 1.5), (1.55, 2.0, 0.14), 'patina', 0.95, ch=0.25)
    for s in (-1, 1):
        for y in (-3.3, -2.5):
            k.box((s * 0.66, y, 1.1), (0.05, 0.42, 0.36), 'isik', 1.0)
    k.box((0, -3.77, 1.1), (0.7, 0.05, 0.36), 'isik', 1.0)
    lantern(k, (0, -4.6, 2.35), 0.8)
    k.tube([V((0, -4.1, 0.9)), V((0, -4.3, 2.2)), V((0, -4.6, 2.35))], 0.05, 'pirinc', 1.0, sides=4)
    # direk + yelpaze yelkenler (üst, sağ, sol): kaburgalı, hafif bombeli
    mast = V((0, 0.4, 0.4))
    k.tube([mast, mast + UP * 6.6], [0.12, 0.05], 'pirinc', 1.0, sides=6)
    for q, (a0, a1, L, hub) in enumerate(((D(52), D(128), 6.6, V((0, 0.62, 1.4))), (D(-28), D(36), 6.2, V((0.35, 0.2, 0.9))), (D(144), D(208), 6.2, V((-0.35, 0.2, 0.9))))):
        n = 12
        ribs = []
        for i in range(n + 1):
            a = a0 + (a1 - a0) * i / n
            d = V((math.cos(a), 0, math.sin(a)))
            row = []
            for t in (0.1, 0.35, 0.6, 0.82, 1.0):
                L2 = L * (1.0 if i % 2 == 0 else 0.93 if t == 1.0 else 1.0)
                row.append(hub + d * L2 * t + V((0, -1.5 * math.sin(t * 1.9) + 0.9 * t * t + (0.16 if i % 2 else 0) * t, 0)))
            ribs.append(row)
        k.sheet(ribs, 'yelken', lambda i, j: (0.55, 0.72, 0.86, 0.95, 1.0)[j] * (1.0 if i % 4 < 2 else 0.86), thick=0.02)
        for i in range(0, n + 1, 2):
            k.tube(ribs[i], [0.05, 0.045, 0.04, 0.03, 0.02], 'pirinc', 1.0, sides=3, cap0=False)
        k.tube([row[3] for row in ribs], 0.025, 'pirinc_koyu', 1.0, sides=3)
    k.build('yelkenli')
    done(4200, lods=True, ao_dist=0.7)


# ============================================================================= UZAK KENT
def kent():
    """Uzak silüet: büyük bir asteroidin sırtına kurulmuş gözlemevi kenti — kubbeler, kuleler, ışıklı pencereler (≈150 m)."""
    start((0.2, -1.0, 0.15), 2.2)
    k = Kit()
    r = random.Random(41)

    def top(x):
        return 14 * math.exp(-((x + 8) / 34) ** 2) + 5 * math.exp(-((x - 42) / 16) ** 2) + 3 * noise.noise(V((x * 0.06, 0, 0)))

    def outl(a):
        return 1.0 / math.sqrt((math.cos(a) / 74) ** 2 + (math.sin(a) / 24) ** 2) * (1 + 0.08 * math.sin(3 * a + 1))
    island(k, outl, 52, 71, rings=11, sides=52, rim=5, lobes=5, roots=0)
    for i in range(7):                                   # sırtlar
        x = -48 + i * 16
        h = top(x) + 4
        boulder(k, (x, r.uniform(-4, 5), h * 0.25), 13, 80 + i, (1.15, 0.8, h / 13), n=12, m=7)

    def win(p, w, h):
        k.new_group()
        x, y, z = p
        k.face([V((x - w, y, z)), V((x + w, y, z)), V((x + w, y, z + h)), V((x - w, y, z + h))], 'isik', r.uniform(0.55, 1.0), out=V((0, -1, 0)))

    def dome(c, R, mat='patina'):
        k.lathe(c, [(R * 1.1, -0.1 * R), (R * 1.1, 0.05 * R)] + [(R * math.cos(D(e)), R * math.sin(D(e))) for e in (5, 25, 45, 63, 78)] + [(R * 0.1, R * 1.05), (0.0, R * 1.5)],
                mat, lambda p: 0.85 + 0.15 * math.sin(math.atan2(p.y - c[1], p.x - c[0]) * 6), sides=16)
        k.box((c[0] + R * 0.25, c[1] - R * 0.72, c[2] + R * 0.55), (R * 0.28, R * 0.5, R * 0.8), 'isik', 0.8, rot=Matrix.Rotation(D(-28), 3, 'X'))
    main = [(-10, 0, 9.5, 17, 1), (-30, 2, 6.2, 11, 1), (12, 1, 6.0, 12, 1), (41, 0, 6.5, 9, 1), (-47, 3, 4.0, 7, 1), (56, 2, 3.4, 6, 1), (-20, -6, 4.0, 5, 0), (3, -7, 3.6, 5, 0), (26, -3, 4.2, 6, 0), (-38, -5, 3.2, 5, 0), (48, -6, 3.0, 4, 0)]
    for i, (x, y, R, h, dm) in enumerate(main):
        z = top(x) - 2
        k.lathe((x, y, z), [(R * 1.25, -8), (R * 1.25, 0), (R, 0.6), (R * 0.97, h), (R * 1.12, h + 0.5), (R * 1.12, h + 1.4), (R * 0.9, h + 1.5)], 'tas', tas(i + 5), sides=16)
        if dm:
            dome(V((x, y, z + h + 1.6)), R * 0.92)
        else:
            k.lathe((x, y, z + h + 1.5), [(R * 0.95, 0), (R * 0.5, R * 0.7), (R * 0.2, R * 1.5), (0, R * 2.3)], 'pirinc_koyu', 0.95, sides=12)
        rows = max(1, int(h / 4.5))
        for q in range(rows):
            for s in (-0.55, 0.0, 0.55):
                if r.random() < 0.85:
                    win((x + R * s * 1.1, y - R * math.sqrt(1 - (s * 1.1) ** 2) - 0.35, z + 2.2 + q * 4.2), R * 0.09 + 0.12, 2.1)
    for i, (x, h) in enumerate(((-18.5, 34), (-2, 27), (20, 25), (34, 19), (-37, 21), (-55, 13))):   # ince kuleler
        z = top(x) - 3
        k.lathe((x, 3, z), [(2.0, -6), (1.9, 0), (1.35, h * 0.8), (2.1, h * 0.84), (2.1, h * 0.88), (1.5, h * 0.89), (1.5, h * 0.96), (1.9, h * 0.97), (0.7, h * 1.08), (0.0, h * 1.3)], 'tas', tas(40 + i), sides=10)
        for q in range(4):
            win((x, 3 - 1.95, z + h * (0.18 + q * 0.18)), 0.32, 1.5)
        win((x, 3 - 1.62, z + h * 0.9), 0.8, h * 0.05)
    # dev usturlap çemberi kentin üstünde
    c = V((-10, 0, top(-10) + 26))
    for R, rr in ((Rz(D(20)) @ RX90, 17.5), (Matrix.Rotation(D(24), 3, 'X'), 15.5)):
        k.ring(c, [(rr - 0.45, -0.7), (rr + 0.35, -0.7), (rr + 0.35, 0.7), (rr - 0.45, 0.7)], 0, TAU, 'pirinc', pirinc(1), n=64, R=R)
    # kemerli köprü: ana kubbeden sağ tepeye
    for i in range(5):
        x = 17.5 + i * 4.4
        k.ring((x + 1.6, -3, top(30) + 1.5), [(1.7, -0.9), (2.5, -0.9), (2.5, 0.9), (1.7, 0.9)], 0, math.pi, 'tas', tas(60 + i), n=6, R=RX90)
        k.box((x - 0.6, -3, top(30) - 1), (1.0, 1.9, 5.5), 'tas', tas(66 + i))
    k.box((28.4, -3, top(30) + 4.5), (24, 2.2, 1.1), 'tas', tas(70))
    for i in range(6):
        cluster(k, (r.uniform(-50, 50), r.uniform(-14, -10), -8 - r.uniform(0, 14)), (r.uniform(-0.3, 0.3), -0.8, -0.5), 9, 4, 90 + i)
    k.build('kent')
    done(12000, ao_dist=9)

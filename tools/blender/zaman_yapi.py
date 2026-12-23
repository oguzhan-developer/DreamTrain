"""Zaman Vadisi yapıları: ray üstü dişli köprü, saat kulesi, su değirmeni, çark harabesi, gömülü cep saati, güneş saati
meydanı; dönen parçalar (çarklar, ibreler, değirmen çarkı) ayrı modellerdir ve oyunda yerine takılır.

Dönen parçaların yeri src/biomes/time/index.js MACHINES tablosundadır; buradaki sabitler (KOPRU_CARK …) ile aynı olmalı.
"""
from zaman_ortak import *  # noqa: F401,F403
from zaman_ortak import V, TAU, Mesh, curve_pts, done, fbm, mixc, smooth, start, tint, weather
import math
import random
from mathutils import Matrix, noise

PI = math.pi


# ----------------------------------------------------------------------------- ortak parçalar
def at(p, yaw=0.0, pitch=0.0):
    """Ön yüzü -Y olan yerel (x sağ, y yukarı, z dışa) çerçeve."""
    return Matrix.Translation(V(p)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(PI / 2 + pitch, 4, 'X')


def place(p, yaw=0.0):
    return Matrix.Translation(V(p)) @ Matrix.Rotation(yaw, 4, 'Z')


ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']


def _stroke(m, a, b, w, z, slot):
    a, b = V((a[0], a[1], z)), V((b[0], b[1], z))
    d = (b - a).normalized()
    s = V((d.y, -d.x, 0)) * w / 2
    m.poly([a - s, a + s, b + s, b - s], slot)


def dial(m, R, ticks=True, sides=48, rim='pirinc', num=0.2):
    """Kadran: kademeli pirinç çerçeve, içe çökük mineli yüz, Roma rakamları. Yerel çerçeve: at()."""
    m.lathe((0, 0, 0), [(R * 1.2, -0.02 * R), (R * 1.2, 0.10 * R), (R * 1.16, 0.15 * R), (R * 1.09, 0.17 * R), (R * 1.06, 0.13 * R),
                        (R * 1.0, 0.13 * R), (R * 0.985, 0.05 * R)], sides, rim, cap_top=False)
    m.lathe((0, 0, 0), [(R * 0.985, 0.05 * R), (R * 0.93, 0.05 * R)], sides, 'kadran', cap_top=False)
    m.tone = 0.86
    m.lathe((0, 0, 0), [(R * 0.93, 0.05 * R), (R * 0.62, 0.05 * R)], sides, 'kadran', cap_top=False)
    m.tone = 1.0
    m.lathe((0, 0, 0), [(R * 0.62, 0.05 * R), (R * 0.17, 0.058 * R)], sides, 'kadran', cap_top=False)
    m.lathe((0, 0, 0), [(R * 0.17, 0.058 * R), (R * 0.155, 0.08 * R), (R * 0.06, 0.08 * R)], sides // 2, 'pirinc', cap_top=True)
    for r in (0.935, 0.60):
        m.lathe((0, 0, 0), [(R * r, 0.056 * R), (R * (r - 0.014), 0.056 * R)], sides, 'murekkep', cap_top=False)
    z = 0.062 * R
    if ticks:
        for i in range(60):
            a = TAU * i / 60
            d = (math.sin(a), math.cos(a))
            _stroke(m, (d[0] * R * 0.945, d[1] * R * 0.945), (d[0] * R * 0.98, d[1] * R * 0.98), R * (0.03 if i % 5 == 0 else 0.012), z, 'murekkep')
    h = R * num
    for i, txt in enumerate(ROMAN):
        a = TAU * i / 12
        adv = {'I': 0.36, 'V': 0.72, 'X': 0.72}
        w = sum(adv[c] for c in txt) * h * 0.55
        rot = Matrix.Rotation(-a, 4, 'Z')
        m.push(rot @ Matrix.Translation(V((0, R * 0.765, 0))))
        x = -w / 2
        k = h * 0.55
        for c in txt:
            cx = x + adv[c] * k / 2
            t, y0, y1 = h * 0.15, -h * 0.5, h * 0.5
            if c == 'I':
                _stroke(m, (cx, y0), (cx, y1), t, z, 'murekkep')
            elif c == 'V':
                _stroke(m, (cx - 0.25 * k, y1), (cx, y0), t, z, 'murekkep')
                _stroke(m, (cx, y0), (cx + 0.25 * k, y1), t * 0.55, z, 'murekkep')
            else:
                _stroke(m, (cx - 0.25 * k, y1), (cx + 0.25 * k, y0), t, z, 'murekkep')
                _stroke(m, (cx - 0.25 * k, y0), (cx + 0.25 * k, y1), t * 0.55, z + 0.002 * R, 'murekkep')
            x += adv[c] * k
        m.pop()


def window(m, w, h, lit='isik', frame='tas_acik', arch=True, bars=2, depth=0.18):
    """Işıklı pencere, söveli, kayıtlı. Yerel çerçeve at(): orijin alt orta."""
    n = 6 if arch else 1
    top = [(w / 2 * math.cos(PI * k / n), h - w / 2 * 0.9 + w / 2 * 0.9 * math.sin(PI * k / n)) for k in range(n + 1)] if arch else [(w / 2, h), (-w / 2, h)]
    prof = [(-w / 2, 0), (w / 2, 0)] + top
    f = 0.16 + 0.05 * w
    cx, cy = 0, h / 2

    def off(p, e):
        d = V((p[0] - cx, (p[1] - cy) * w / h))
        d = d.normalized() if d.length else d
        return p[0] + d.x * e * 1.2, p[1] + d.y * e * 1.2
    A = [m.v((x, y, 0.02)) for x, y in prof]
    B = [m.v((x, y, depth)) for x, y in prof]
    C = [m.v((*off(p, f), depth)) for p in prof]
    D = [m.v((*off(p, f * 1.1), 0.0)) for p in prof]
    m.f([m.v((x, y, 0.02)) for x, y in prof], lit)
    m.bridge(B, A, frame)
    m.bridge(C, B, frame)
    m.bridge(D, C, frame)
    m.box((0, -0.1, depth * 0.7), (w + f * 2.6, 0.16, depth * 1.5), frame)
    for i in range(1, bars):
        m.box((-w / 2 + w * i / bars, h * 0.47, 0.06), (0.05, h * 0.92, 0.05), 'ahsap_koyu')
    for k in (0.33, 0.64):
        m.box((0, h * k, 0.06), (w, 0.05, 0.05), 'ahsap_koyu')


def door(m, w, h):
    """Kemerli ahşap kapı, taş söve, demir menteşe. Yerel çerçeve at(): orijin eşik ortası."""
    n = 8
    arc = [(w / 2 * math.cos(PI * k / n), h - w / 2 + w / 2 * math.sin(PI * k / n)) for k in range(n + 1)]
    prof = [(-w / 2, 0), (w / 2, 0)] + arc
    m.f([m.v((x, y, 0.04)) for x, y in prof], 'ahsap')
    for i in range(1, 6):
        x = -w / 2 + w * i / 6
        m.box((x, h * 0.44, 0.05), (0.03, h * 0.86, 0.03), 'ahsap_koyu')
    for y in (h * 0.25, h * 0.68):
        m.box((-w * 0.1, y, 0.08), (w * 0.75, 0.09, 0.05), 'demir')
    m.ball((w * 0.3, h * 0.45, 0.12), 0.07, 'pirinc')
    # söve taşları
    for s in (-1, 1):
        y = 0.0
        k = 0
        while y < h - w / 2 - 0.05:
            hh = min(0.5, h - w / 2 - y)
            ww = 0.42 if k % 2 else 0.3
            m.tone = 0.88 + 0.12 * ((k * 7) % 3) / 2
            m.box((s * (w / 2 + ww / 2), y + hh / 2, 0.12), (ww, hh - 0.04, 0.3), 'tas_acik', b=0.04)
            y += hh
            k += 1
    for k in range(7):
        a = PI * (k + 0.5) / 7
        r = w / 2 + 0.2
        m.tone = 0.86 + 0.14 * (k % 2)
        m.push(Matrix.Translation(V((r * math.cos(a), h - w / 2 + r * math.sin(a), 0.14))) @ Matrix.Rotation(a, 4, 'Z'))
        m.box((0, 0, 0), (0.44, (w / 2 + 0.2) * PI / 7 - 0.03, 0.34), 'tas_acik', b=0.04)
        m.pop()
    m.tone = 1.0


def lantern(m, p, s=1.0, post=0.0):
    """Sıcak ışıklı fener; post > 0: döküm direkli. p: fener tabanı (direkte: direk dibi)."""
    m.push(Matrix.Translation(V(p)))
    if post:
        m.lathe((0, 0, -0.3), [(0.17, 0), (0.17, 0.5), (0.11, 0.62), (0.07, 0.8), (0.06, post + 0.1), (0.1, post + 0.2), (0.05, post + 0.3)], 8, 'demir')
        m.push(Matrix.Translation(V((0, 0, post))))
    m.lathe((0, 0, 0), [(0.10 * s, 0), (0.20 * s, 0.06 * s), (0.20 * s, 0.10 * s)], 6, 'demir', sm=False)
    m.lathe((0, 0, 0), [(0.13 * s, 0.10 * s), (0.18 * s, 0.50 * s)], 6, 'isik', sm=False)
    for k in range(6):
        a = TAU * k / 6
        m.tube([(0.15 * s * math.cos(a), 0.15 * s * math.sin(a), 0.1 * s), (0.2 * s * math.cos(a), 0.2 * s * math.sin(a), 0.5 * s)], 0.018 * s, 'demir', sides=3)
    m.lathe((0, 0, 0), [(0.27 * s, 0.50 * s), (0.16 * s, 0.64 * s), (0.04 * s, 0.76 * s), (0.04 * s, 0.86 * s)], 6, 'demir', sm=False)
    if post:
        m.pop()
    m.pop()


def ivy(m, fn, spots, rnd, n=90, size=0.3, slots=('yaprak_kizil', 'yaprak_kizil', 'yaprak_turuncu')):
    """Duvara tırmanan kızıl sarmaşık. spots: [(u, v0, v1, genişlik)] dikey şeritler; dipte sık, tepede seyrek."""
    for u, v0, v1, w in spots:
        for _ in range(n):
            t = rnd.random() ** 1.35
            v = v0 + (v1 - v0) * t
            uu = u + math.sin(t * 5 + u) * w * 0.35 + rnd.gauss(0, 0.5) * w * (1 - 0.65 * t)
            p, q = V(fn(uu, v, 0.14 + rnd.uniform(0, 0.12))), V(fn(uu, v, 1.2))
            nn = (q - p).normalized()
            j = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * 0.45
            m.leaf(p, nn + j, V((rnd.uniform(-0.5, 0.5), rnd.uniform(-0.5, 0.5), -1)), size * rnd.uniform(0.7, 1.3), rnd.choice(slots),
                   rnd.uniform(0.7, 1.0), shade_n=m.T.to_3x3() @ (nn + V((0, 0, 0.35))).normalized())


def heap(m, c, rx, ry, h, rnd, n=70, size=0.34):
    """Yaprak yığını: alçak kubbe + üstünde yatan tek tek yapraklar."""
    c = V(c)
    m.tone = (0.5, 0.42, 0.42)
    m.ball(c, 1.0, None, sub=2, sc=(rx, ry, h), amp=0.16, seed=int(c.x * 7 + c.y * 3), zmin=c.z - 0.25, sm=False,
           slot_fn=lambda n_, q: rnd.choice(('yaprak_kizil', 'yaprak_turuncu', 'toprak')))
    m.tone = 1.0
    for _ in range(n):
        a, q = rnd.uniform(0, TAU), rnd.random() ** 0.6 * 1.25
        z = math.sqrt(max(0.0, 1 - q * q)) * h if q < 1 else 0.0
        p = c + V((rx * q * math.cos(a), ry * q * math.sin(a), z + 0.05))
        nn = V((math.cos(a) * q * h / rx, math.sin(a) * q * h / ry, 1.0)).normalized()
        j = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * 0.5
        m.leaf(p, nn + j, V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0.1)), size * rnd.uniform(0.7, 1.3),
               rnd.choice(('yaprak_kizil', 'yaprak_turuncu', 'yaprak_turuncu', 'yaprak_altin')), rnd.uniform(0.75, 1.0), fold=0.12, shade_n=nn)


def tufts(m, pts, rnd, h=0.6, n=7):
    for p in pts:
        for k in range(n):
            a = rnd.uniform(0, TAU)
            d = V((math.cos(a), math.sin(a), 0))
            hh = h * rnd.uniform(0.6, 1.2)
            b = V(p) + d * 0.08
            tip = b + d * hh * 0.45 + V((0, 0, hh))
            s = V((-d.y, d.x, 0)) * 0.045
            m.poly([b - s, b + s, tip], rnd.choice(('ot', 'ot_koyu')), sm=True, n=V((d.x * 0.3, d.y * 0.3, 0.95)).normalized(), tone=rnd.uniform(0.7, 1.0))


def roof(m, fn, W, H, rnd, rows, cols, slot, th=0.09, tones=(0.72, 1.0)):
    """Bindirmeli kiremit/arduvaz sıraları. fn(u, v, d): u boyunca saçak, v saçaktan mahyaya; daralan yüzeyde fn kendisi daraltır."""
    for r in range(rows):
        v0, v1 = H * r / rows - 0.02 * H / rows, H * (r + 1.12) / rows
        v1 = min(v1, H)
        o = 0.5 if r % 2 else 0.0
        e = [0.0] + [W * (c + o) / cols for c in range(1 if o == 0 else 0, cols + 1) if 0 < W * (c + o) / cols < W] + [W]
        for a, b in zip(e, e[1:]):
            k = rnd.uniform(*tones)
            m.tone = (k, k * rnd.uniform(0.95, 1.0), k)
            j = rnd.uniform(-0.03, 0.03)
            p = [fn(a, v0 + j, th), fn(b, v0 + j, th), fn(b, v1, 0.015), fn(a, v1, 0.015)]
            q = [fn(a, v0 + j, 0.0), fn(b, v0 + j, 0.0)]
            v = [m.v(x) for x in p]
            w = [m.v(x) for x in q]
            m.f(v, slot)
            m.f((w[0], w[1], v[1], v[0]), slot)
    m.tone = 1.0


def quoins(m, x, y, z0, z1, rnd, s=0.55, h=0.7, out=0.1, sx=1, sy=-1):
    """Köşe taşları (dönüşümlü uzun-kısa); (x, y) köşe, sx/sy köşenin baktığı yön."""
    z, k = z0, 0
    while z < z1 - 0.1:
        hh = min(h * rnd.uniform(0.9, 1.1), z1 - z)
        a, b = (s * 1.55, s) if k % 2 else (s, s * 1.55)
        m.tone = rnd.uniform(0.82, 1.0)
        m.box((x + sx * (out - a / 2), y + sy * (out - b / 2), z + hh / 2), (a, b, hh - 0.05), 'tas_acik', b=0.05)
        z += hh
        k += 1
    m.tone = 1.0


# ----------------------------------------------------------------------------- dönen parçalar
def cark(teeth=24, spokes=6, lite=False):
    """Birim yarıçaplı dişli (bölüm dairesi R = 1), ekseni Y."""
    start(view=(0.35, -1.0, 0.3), dist=2.6)
    m = Mesh()
    m.gear(1.0, teeth, th=0.24, spokes=spokes, back=not lite, lite=lite, rim=0.15 if teeth > 14 else 0.2, hub=0.2 if teeth > 14 else 0.26)
    o = m.obj('cark')

    def fn(p, n, s):
        r = math.hypot(p.x, p.z)
        k = 0.8 + 0.2 * smooth(0.5, 1.0, r) + 0.0
        q = smooth(0.1, 0.6, fbm(p, 1.6) + 0.1)
        return mixc((k, k, k), (0.42 * k, 0.70 * k, 0.62 * k), 0.4 * q)
    tint(o, fn)
    done(o, 3000, ao_dist=0.35, strength=0.7, ground=None)


def _hand(m, L, w, spade, tail):
    """+Z'ye uzanan, delikli halkalı işlemeli ibre (XZ düzleminde, ön -Y)."""
    def slab(pts, slot='murekkep', t=0.022, y=0.0):
        A = [m.v((x, y - t, z)) for x, z in pts]
        B = [m.v((x * 1.0, y + t, z)) for x, z in pts]
        m.f(A, slot)
        m.f(list(reversed(B)), slot)
        m.bridge(B, A, slot)
    slab([(-w, -tail), (w, -tail), (w * 0.7, L * 0.62), (-w * 0.7, L * 0.62)])
    r = spade
    zc = L * 0.66
    n = 14
    for k in range(n):                                  # halka
        a, b = TAU * k / n, TAU * (k + 1) / n
        q = [(r * math.cos(a) * i, zc + r * math.sin(a) * i) for i in (0.62, 1.0)] + [(r * math.cos(b) * i, zc + r * math.sin(b) * i) for i in (1.0, 0.62)]
        slab(q)
    slab([(-r * 0.62, zc + r * 0.75), (r * 0.62, zc + r * 0.75), (w * 0.7, L * 0.86), (0, L), (-w * 0.7, L * 0.86)])
    slab([(-w * 2.4, -tail - w * 2), (w * 2.4, -tail - w * 2), (w * 1.6, -tail + w), (-w * 1.6, -tail + w)])
    m.push(at((0, -0.02, 0)))
    m.lathe((0, 0, 0), [(w * 2.6, 0), (w * 2.6, 0.03), (w * 1.6, 0.05), (w * 0.8, 0.055)], 12, 'pirinc')
    m.pop()


def ibre(kind):
    """Birim kadran (R = 1) için akrep / yelkovan; pivot orijin, +Z'yi (12) gösterir."""
    start(view=(0.2, -1.0, 0.2), dist=2.4)
    m = Mesh()
    if kind == 'akrep':
        _hand(m, 0.56, 0.032, 0.085, 0.12)
    else:
        _hand(m, 0.88, 0.022, 0.06, 0.2)
    done(m.obj('ibre'), 500, ao_dist=0.05, strength=0.4, ground=None)


# ----------------------------------------------------------------------------- ray üstü köprü
KA, KB, KZ = 10.3, 8.6, 6.0                     # kemer iç elipsi: yarı en, yükseklik, üzengi
KD = 2.5                                         # yarı derinlik
KOPRU_CARK = (13.1, 11.7, 2.25)                  # x, z, R — alın duvarındaki çark
KOPRU_KADRAN = (0.0, 20.35, 2.05)                # x, z, R
KULE_X, KULE_R = 18.0, 2.9


def _ell(x, e=0.0):
    """Kemer eğrisinin x'teki yüksekliği (e: kalınlık payı)."""
    a, b = KA + e, KB + e
    return KZ + b * math.sqrt(max(0.0, 1 - (x / a) ** 2)) if abs(x) < a else -9.0


def kopru():
    """Dişli köprü: iki merdiven kulesi arasında elips kemer, alın duvarında dönen çarklar, ortada iki yüzlü saat."""
    start(view=(0.35, -1.0, 0.12), dist=2.1)
    rnd = random.Random(5)
    m = Mesh()
    top = 16.6
    X = KULE_X - 1.6
    gx, gz, gr = KOPRU_CARK
    for side in (-1, 1):                                       # ön ve arka alın duvarı
        m.push(Matrix.Identity(4) if side < 0 else Matrix.Rotation(PI, 4, 'Z'))
        n = 40
        for i in range(n):                                     # derz arkası
            x0, x1 = -X + 2 * X * i / n, -X + 2 * X * (i + 1) / n
            z0, z1 = (_ell(x, 0.5) if abs(x) < KA else -1.6 for x in (x0, x1))
            m.poly([(x0, -KD, z0), (x1, -KD, z1), (x1, -KD, top), (x0, -KD, top)], 'tas_koyu', tone=0.7)

        def cut(u0, u1, v0, v1):
            x0, x1 = u0 - X, u1 - X
            zc = (v0 + v1) / 2
            for cx in (-gx, gx):                               # çark yuvası
                r = gr * 1.28
                if abs(zc - gz) < r:
                    w = math.sqrt(r * r - (zc - gz) ** 2) - 0.12
                    if x0 > cx - w and x1 < cx + w:
                        return True
                    if x0 < cx - w < x1:
                        x1 = cx - w if (cx - w) - x0 > 0.3 else x0
                    elif x0 < cx + w < x1:
                        x0 = cx + w if x1 - (cx + w) > 0.3 else x1
            e = 1.15
            if v0 < KZ + KB + e:                               # kemer boşluğu
                a, b = KA + e, KB + e
                w = a if v0 < KZ else a * math.sqrt(max(0.0, 1 - ((v0 - KZ) / b) ** 2))
                w -= 0.1 if v0 > KZ else 0.0
                if v0 < KZ:
                    w = KA
                if x0 > -w and x1 < w:
                    return True
                if x0 < -w < x1:
                    x1 = -w
                elif x0 < w < x1:
                    x0 = w
            if x1 - x0 < 0.2:
                return True
            return (x0 + X, x1 + X)
        m.masonry(lambda u, v, d: (u - X, -KD - d, v), 2 * X, top - 0.05, rnd, course=0.8, stone=1.5, depth=0.12, skip=cut, backing=False, accent='tas_acik')
        for cx in (-gx, gx):                                   # çark yuvası: taş bilezik + karanlık taban
            m.push(at((cx, -KD, gz)))
            m.f([m.v((gr * 1.2 * math.cos(TAU * k / 24), gr * 1.2 * math.sin(TAU * k / 24), 0.03)) for k in range(24)], 'tas_koyu', tone=0.35)
            ns = 14
            for k in range(ns):
                m.tone = rnd.uniform(0.82, 1.0)
                a0, a1 = TAU * k / ns + 0.012, TAU * (k + 1) / ns - 0.012
                r0, r1, zz = gr * 1.15, gr * 1.36, 0.5
                q = [[(r * math.cos(a), r * math.sin(a), z) for a in (a0, (a0 + a1) / 2, a1)] for r, z in ((r0, 0.0), (r0, zz - 0.06), (r0 + 0.06, zz), (r1 - 0.06, zz), (r1, zz - 0.06), (r1, 0.0))]
                vv = [[m.v(p) for p in row] for row in q]
                for A, B in zip(vv, vv[1:]):
                    for i in range(2):
                        m.f((A[i], B[i], B[i + 1], A[i + 1]), 'tas_acik')
            m.tone = 1.0
            # çark mili yatağı
            m.lathe((0, 0, 0), [(0.5, 0.03), (0.5, 0.12), (0.3, 0.14)], 12, 'demir')
            m.pop()
        # silme, konsollar, korkuluk
        m.box((0, -KD - 0.18, top + 0.2), (2 * X, 0.75, 0.4), 'tas_acik', b=0.09)
        nc = 22
        for i in range(nc):
            x = -X + 1.2 + (2 * X - 2.4) * i / (nc - 1)
            m.tone = rnd.uniform(0.8, 1.0)
            m.box((x, -KD - 0.2, top - 0.26), (0.42, 0.55, 0.52), 'tas_acik', b=0.08)
        m.tone = 1.0
        for sx in (-1, 1):
            x = 3.9
            while x < X - 1.0:
                w = 1.7
                m.tone = rnd.uniform(0.84, 1.0)
                m.box((sx * (x + w / 2), -KD - 0.05, top + 0.85), (w - 0.06, 0.42, 0.95), 'tas', b=0.05)
                m.box((sx * (x + w / 2), -KD - 0.05, top + 1.42), (w + 0.0, 0.62, 0.2), 'tas_acik', b=0.05)
                x += w
            m.tone = 1.0
            lantern(m, (sx * 7.3, -KD - 0.05, top + 1.52), 1.7)
        m.pop()
    m.mark('alın')
    # kemer taşları: tam derinlikte takozlar, ortada kilit taşı
    nv = 25
    for i in range(nv):
        a0, a1 = PI * i / nv + 0.004, PI * (i + 1) / nv - 0.004
        key = i == nv // 2
        t = 1.75 if key else 1.18 + 0.12 * (i % 2)
        d = KD + (0.5 if key else 0.26 + 0.05 * (i % 2))
        m.tone = rnd.uniform(0.82, 1.0)
        c = 0.07

        def E(a, e, y):
            return V(((KA + e) * math.cos(a), y, KZ + (KB + e) * math.sin(a)))
        da = c / KA
        F = [E(a0 + da, c, -d), E(a0 + da, t - c, -d), E(a1 - da, t - c, -d), E(a1 - da, c, -d)]
        G = [E(a0, 0, -d + c), E(a0, t, -d + c), E(a1, t, -d + c), E(a1, 0, -d + c)]
        G2 = [V((p.x, -p.y, p.z)) for p in G]
        F2 = [V((p.x, -p.y, p.z)) for p in F]
        f, g, g2, f2 = ([m.v(p) for p in R] for R in (F, G, G2, F2))
        m.f(f, 'tas_acik')
        for k in range(4):
            j = (k + 1) % 4
            m.f((g[k], g[j], f[j], f[k]), 'tas_acik')
            m.f((g2[j], g2[k], f2[k], f2[j]), 'tas_acik')
            m.f((g2[k], g2[j], g[j], g[k]), 'tas_acik')
        m.f(list(reversed(f2)), 'tas_acik')
    m.tone = 1.0
    for i in range(24):                                          # kemer karnının derz arkası (taş aralarından gök görünmesin)
        q = [(( KA + 0.12) * math.cos(PI * k / 24), KZ + (KB + 0.12) * math.sin(PI * k / 24)) for k in (i, i + 1)]
        m.poly([(q[0][0], -KD, q[0][1]), (q[1][0], -KD, q[1][1]), (q[1][0], KD, q[1][1]), (q[0][0], KD, q[0][1])], 'tas_koyu', tone=0.8)
    # iç yan yüzler (ray tarafı) ve üzengi silmesi
    for sx in (-1, 1):
        m.push(Matrix.Rotation(PI / 2 if sx < 0 else -PI / 2, 4, 'Z'))
        m.masonry(lambda u, v, d: (u - KD, KA - d, v - 1.2), 2 * KD, KZ + 1.0, rnd, course=0.72, stone=1.3, nu=2)
        m.pop()
        m.box((sx * (KA + 0.28), 0, KZ - 0.2), (1.0, 2 * KD + 0.9, 0.42), 'tas_acik', b=0.09)
        m.box((sx * 13.0, 0, 0.1), (6.2, 2 * KD + 1.0, 1.5), 'tas_koyu', b=0.18)
    # yol tablası (yukarıdan görünür) ve yaprak birikintisi
    m.poly([(-X, -KD, top + 0.38), (X, -KD, top + 0.38), (X, KD, top + 0.38), (-X, KD, top + 0.38)], 'tas_koyu')
    m.mark('kemer')
    # saat alınlığı
    cz, cr = KOPRU_KADRAN[1], KOPRU_KADRAN[2]
    w = 3.5
    z0, z1 = top + 0.4, cz + 1.7
    for sy in (-1, 1):
        m.push(Matrix.Identity(4) if sy < 0 else Matrix.Rotation(PI, 4, 'Z'))
        m.masonry(lambda u, v, d: (u - w, -KD * 0.72 - d, z0 + v), 2 * w, z1 - z0, rnd, course=0.62, stone=1.1, nu=2,
                  skip=lambda u0, u1, v0, v1: math.hypot((u0 + u1) / 2 - w, z0 + (v0 + v1) / 2 - cz) < cr * 0.95)
        m.push(at((0, -KD * 0.72 - 0.16, cz)))
        dial(m, cr, sides=40)
        m.pop()
        for s in (-1, 1):                                       # kıvrımlı omuzlar
            pts = [(s * (w + 0.1 + 1.5 * (1 - t) ** 2.0), 0, z0 + 3.1 * t) for t in [i / 6 for i in range(7)]]
            m.tube([V((x, -KD * 0.72 + 0.35, z)) for x, _, z in pts], [0.36, 0.33, 0.30, 0.27, 0.25, 0.24, 0.3], 'tas_acik', sides=8)
        m.pop()
    for sx in (-1, 1):
        m.push(Matrix.Rotation(PI / 2 * sx, 4, 'Z'))
        m.masonry(lambda u, v, d: (u - KD * 0.72, -w - d, z0 + v), KD * 1.44, z1 - z0, rnd, course=0.62, stone=1.1, nu=2)
        m.pop()
    m.box((0, 0, z1 + 0.18), (2 * w + 0.9, KD * 1.44 + 1.0, 0.42), 'tas_acik', b=0.1)
    # dik arduvaz çatı (dört yüzlü) + bakır alem
    e, dz, rz = w + 0.55, KD * 0.72 + 0.6, 3.5
    ridge = 1.5
    zr = z1 + 0.36

    def rf(u, v, d):
        t = v / rz
        c = 0.12 * math.sin(PI * t)
        return ((u / e - 1) * (e + (ridge - e) * t), -dz * (1 - t) - d + c, zr + v)

    def rs(u, v, d):
        t = v / rz
        c = 0.12 * math.sin(PI * t)
        return (e + (ridge - e) * t + d - c, (-dz + u) * (1 - t), zr + v)
    for k in range(2):
        m.push(Matrix.Rotation(PI * k, 4, 'Z'))
        roof(m, rf, 2 * e, rz, rnd, 8, 9, 'arduvaz')
        roof(m, rs, 2 * dz, rz, rnd, 8, 4, 'arduvaz')
        m.pop()
    m.tube([(-ridge - 0.1, 0, zr + rz), (ridge + 0.1, 0, zr + rz)], 0.12, 'bakir', sides=6)
    for sx in (-1, 1):
        m.lathe((sx * ridge, 0, zr + rz), [(0.16, 0), (0.2, 0.15), (0.08, 0.3), (0.05, 0.9), (0.14, 1.0), (0.1, 1.15), (0.0, 1.5)], 8, 'bakir')
    m.mark('saat')
    # merdiven kuleleri
    for sx in (-1, 1):
        cx = sx * KULE_X
        H = 19.4

        def wall(u, v, d, cx=cx):
            a = u / KULE_R - PI / 2
            r = KULE_R + d + 0.35 * math.exp(-v / 1.2)
            return (cx + r * math.cos(a), r * math.sin(a), v - 0.8)
        W = TAU * KULE_R

        def open_(u0, u1, v0, v1, sx=sx):                      # köprü tarafı gömülü
            a = ((u0 + u1) / 2 / KULE_R - PI / 2)
            if math.cos(a) * -sx > 0.8 and v1 < 17:
                return True
            return None
        m.masonry(wall, W, H, rnd, course=0.88, stone=1.6, nu=18, skip=open_, accent='tas_acik')
        for zz, rr in ((H - 0.8, 0.35), (8.9, 0.16)):
            m.lathe((cx, 0, zz), [(KULE_R + 0.02, -0.3), (KULE_R + rr, 0.0), (KULE_R + rr, 0.28), (KULE_R, 0.4)], 20, 'tas_acik', sm=False, cap_top=False)
        for zz, da in ((3.6, 0.15), (6.6, -0.3), (12.2, 0.2), (15.4, -0.15)):
            for back in (0, PI):
                a = -PI / 2 + da * sx + back + sx * 0.25 * (1 if back == 0 else -1)
                m.push(at((cx + (KULE_R + 0.06) * math.cos(a), (KULE_R + 0.06) * math.sin(a), zz), yaw=a + PI / 2))
                window(m, 0.62, 1.5, bars=1)
                m.pop()
        hc, rc = 7.6, KULE_R + 0.75

        def cone(u, v, d, cx=cx):
            t = v / hc
            r = rc * (1 - t) ** 0.92 + 0.03 + d * 0.8
            a = u / rc
            return (cx + r * math.cos(a), r * math.sin(a), H - 0.45 + v)
        roof(m, cone, TAU * rc, hc, rnd, 9, 14, 'arduvaz')
        m.lathe((cx, 0, H - 0.45 + hc - 0.5), [(0.3, 0), (0.2, 0.4), (0.07, 0.6), (0.05, 1.5), (0.17, 1.62), (0.17, 1.8), (0.0, 2.3)], 8, 'bakir')
        ivy(m, wall, [(W * 0.94 if sx > 0 else W * 0.06, 0.4, 13.0, 1.5), (W * 0.45, 0.4, 9.0, 1.3)], rnd, n=100, size=0.46)
        heap(m, (cx + sx * 1.0, -3.9, 0.0), 2.2, 1.3, 0.55, rnd, n=60)
        heap(m, (sx * 12.3, 3.6, 0.0), 1.9, 1.1, 0.45, rnd, n=40)
    m.mark('kuleler')
    # alın duvarından sarkan sarmaşık
    ivy(m, lambda u, v, d: (u, -KD - 0.15 - d, v), [(9.2, 16.2, 13.2, 1.0), (-4.6, 16.4, 15.0, 1.3), (-15.0, 0.3, 8.0, 0.9)], rnd, n=70, size=0.38)
    o = m.obj('kopru')
    weather(o, moss=0.6, moss_h=3.5)

    def check(co):
        bad = [c for c in co if abs(c.x) < 8.5 and c.z < 10.4]
        print('[model] koridor ihlali:', len(bad))
        assert not bad
    done(o, 26000, ao_dist=1.6, strength=0.75, check=check)


# ----------------------------------------------------------------------------- saat kulesi
KULE_KADRAN = (3.62, 19.6, 2.25)                 # yüz uzaklığı, z, R
KULE_CARK = ((-0.75, 8.3, 1.5), (1.38, 8.94, 0.75))   # x, z, R — ön yüzdeki açık çark yuvası


def _sides(m, fn):
    for k in range(4):
        m.push(Matrix.Rotation(PI / 2 * k, 4, 'Z'))
        fn(k)
        m.pop()


def kule():
    """≈36 m saat kulesi: eğimli taş gövde, ışıklı pencereler, ön yüzde açık çark yuvası, dört cepheli saat katı,
    kemerli çan katı ve dik arduvaz külah."""
    start(view=(0.55, -1.0, 0.1), dist=2.3)
    rnd = random.Random(9)
    m = Mesh()
    B, T, H = 3.75, 3.1, 16.0

    def hw(z):
        return B + (T - B) * min(1.0, max(0.0, z) / H) + 0.5 * math.exp(-max(z, 0) / 0.9)

    def side(k):
        W = 2 * B

        def wall(u, v, d):
            z = v - 0.8
            return ((u / W * 2 - 1) * hw(z), -hw(z) - d, z)

        def hole(u0, u1, v0, v1):
            x, z = ((u0 + u1) / 2 - B), (v0 + v1) / 2 - 0.8
            if k == 0 and math.hypot(x - 0.1, z - 8.5) < 2.55:
                return True
            if k == 0 and abs(x) < 1.15 and z < 3.4:
                return True
            return None
        if k == 2:
            m.masonry(wall, W, H + 0.8, rnd, course=1.0, stone=1.9, nu=2)
        else:
            m.masonry(wall, W, H + 0.8, rnd, course=0.7, stone=1.25, nu=2, skip=hole, accent='tas_acik')
        # konsollu saat katı
        for i in range(6):
            x = -2.9 + 5.8 * i / 5
            m.box((x, -T - 0.22, H - 0.25), (0.5, 0.75, 0.75), 'tas_acik', b=0.1)
        m.masonry(lambda u, v, d: (u - 3.55, -3.55 - d, H + 0.5 + v), 7.1, 6.4, rnd, course=0.64, stone=1.15, nu=2,
                  skip=lambda u0, u1, v0, v1: math.hypot((u0 + u1) / 2 - 3.55, H + 0.5 + (v0 + v1) / 2 - KULE_KADRAN[1]) < 2.35)
        if k != 2:
            m.push(at((0, -KULE_KADRAN[0], KULE_KADRAN[1])))
            dial(m, KULE_KADRAN[2], sides=40)
            m.pop()
        # çan katı: her yüzde ikiz kemer
        z0, z1 = H + 7.3, H + 12.4
        for x in (-2.95, 0, 2.95):
            m.box((x, -2.95, (z0 + z1) / 2 - 0.6), (0.8 if x else 0.55, 0.8 if x else 0.55, z1 - z0 - 1.2), 'tas', b=0.08)
            m.box((x, -2.95, z1 - 1.55), (1.0 if x else 0.8, 1.0 if x else 0.8, 0.3), 'tas_acik', b=0.06)
        for cx in (-1.47, 1.47):
            n = 8
            r = 1.12
            zc = z1 - 1.4
            arc = [(cx + r * math.cos(PI * i / n), zc + r * math.sin(PI * i / n)) for i in range(n + 1)]
            for i in range(n):
                (xa, za), (xb, zb) = arc[i], arc[i + 1]
                m.poly([(xb, -3.3, zb), (xa, -3.3, za), (xa, -3.3, z1), (xb, -3.3, z1)], 'tas', tone=0.92)
                m.poly([(xa, -3.3, za), (xb, -3.3, zb), (xb, -2.6, zb), (xa, -2.6, za)], 'tas_acik', tone=0.9)
        m.poly([(-0.35, -3.3, z1 - 1.4), (0.35, -3.3, z1 - 1.4), (0.35, -3.3, z1), (-0.35, -3.3, z1)], 'tas')
        for s in (-1, 1):
            m.poly([(s * 2.95 - 0.36, -3.3, z1 - 1.4), (s * 2.95 + 0.36, -3.3, z1 - 1.4), (s * 2.95 + 0.36, -3.3, z1), (s * 2.95 - 0.36, -3.3, z1)], 'tas')
        # korkuluk
        m.box((0, -3.1, z0 + 0.75), (5.4, 0.18, 0.14), 'tas_acik')
        for i in range(9):
            m.box((-2.4 + 0.6 * i, -3.1, z0 + 0.35), (0.16, 0.16, 0.7), 'tas_acik')
        # külah yüzü: saçakta hafif açılan dik eğri
        e, hr = 4.1, 12.5

        def rf(u, v, d):
            t = v / hr
            w = e * ((1 - t) ** 1.0) * (1 - 0.22 * math.sin(PI * min(1, t * 1.15)) * (1 - t)) + 0.05
            return ((u / (2 * e) * 2 - 1) * w, -w - d * 0.9, z1 + 0.45 + v)
        roof(m, rf, 2 * e, hr, rnd, 15, 7, 'arduvaz')
        # çatı penceresi
        if k != 2:
            m.push(at((0, -3.15, z1 + 1.7)))
            window(m, 0.75, 1.3, bars=2, frame='ahsap', depth=0.35)
            m.pop()
            for s in (-1, 1):
                m.poly([(0, -3.75, z1 + 3.75), (s * 0.85, -3.75, z1 + 2.85), (s * 0.85, -2.0, z1 + 2.85), (0, -1.9, z1 + 3.75)][::s], 'bakir')
        for zz, dx in ((5.0, 0.0), (12.6, 0.0)) if k != 0 else ((12.6, 0.0),):
            m.push(at((dx, -hw(zz) - 0.05, zz)))
            window(m, 0.9, 1.9)
            m.pop()
    _sides(m, side)
    m.mark('gövde')
    for sx in (-1, 1):                                          # köşe taşları
        for sy in (-1, 1):
            z = -0.6
            k = 0
            while z < H:
                h = min(0.78, H - z)
                w = hw(z + h / 2)
                a, b = (0.95, 0.6) if k % 2 else (0.6, 0.95)
                m.tone = rnd.uniform(0.84, 1.0)
                m.box((sx * (w + 0.13 - a / 2), sy * (w + 0.13 - b / 2), z + h / 2), (a, b, h - 0.05), 'tas_acik', b=0.05)
                z += h
                k += 1
    m.tone = 1.0
    for z, r, h in ((H + 0.28, 3.85, 0.45), (H + 7.05, 3.95, 0.5), (H + 12.6, 4.05, 0.45)):
        m.box((0, 0, z), (2 * r, 2 * r, h), 'tas_acik', b=0.12)
    # çan ve kirişi
    zb = H + 9.4
    m.box((0, 0, zb + 1.75), (5.6, 0.35, 0.4), 'ahsap_koyu')
    m.lathe((0, 0, zb), [(1.25, 0.0), (1.2, 0.12), (0.95, 0.5), (0.8, 1.0), (0.7, 1.35), (0.35, 1.6), (0.12, 1.65)], 18, 'pirinc')
    m.ball((0, 0, zb), 0.22, 'demir')
    # alem: rüzgâr oku
    zt = H + 12.4 + 0.45 + 12.5
    m.lathe((0, 0, zt - 0.4), [(0.32, 0), (0.26, 0.5), (0.09, 0.8), (0.07, 1.8), (0.24, 2.0), (0.24, 2.3), (0.06, 2.5), (0.05, 4.0), (0.0, 4.2)], 8, 'bakir')
    m.box((0.2, 0, zt + 2.7), (2.4, 0.08, 0.12), 'bakir')
    m.poly([(1.4, -0.03, zt + 2.35), (2.1, -0.03, zt + 2.7), (1.4, -0.03, zt + 3.05)], 'bakir')
    m.poly([(1.4, 0.03, zt + 3.05), (2.1, 0.03, zt + 2.7), (1.4, 0.03, zt + 2.35)], 'bakir')
    # ön yüz: kapı ve çark yuvası
    m.push(at((0, -hw(0.2) - 0.02, 0.15)))
    door(m, 1.7, 3.0)
    m.pop()
    for i in range(3):
        m.box((0, -hw(0) - 0.55 - 0.45 * i, 0.05 - 0.17 * i), (2.6 + 0.4 * i, 0.9, 0.36), 'tas_acik', b=0.05)
    w = hw(8.4)
    m.push(at((0.1, -w + 0.02, 8.5), pitch=-0.04))
    m.f([m.v((2.4 * math.cos(TAU * k / 28), 2.4 * math.sin(TAU * k / 28), 0.02)) for k in range(28)], 'tas_koyu', tone=0.35)
    for k in range(18):
        a0, a1 = TAU * k / 18 + 0.01, TAU * (k + 1) / 18 - 0.01
        m.tone = rnd.uniform(0.84, 1.0)
        r0, r1, zz = 2.3, 2.85, 0.42
        vv = [[m.v((r * math.cos(a), r * math.sin(a), z)) for a in (a0, a1)] for r, z in ((r0, 0), (r0, zz - 0.06), (r0 + 0.07, zz), (r1 - 0.07, zz), (r1, zz - 0.06), (r1, 0))]
        for A, C in zip(vv, vv[1:]):
            m.f((A[0], C[0], C[1], A[1]), 'tas_acik')
    m.tone = 1.0
    m.pop()
    lantern(m, (1.75, -hw(2.4) - 0.45, 2.7), 1.5)
    lantern(m, (-1.75, -hw(2.4) - 0.45, 2.7), 1.5)
    for s in (-1, 1):
        m.tube([(s * 1.75, -hw(2.4) + 0.1, 2.6), (s * 1.75, -hw(2.4) - 0.45, 2.7)], 0.05, 'demir', sides=4)
    # taban: kademeli taş set, yosunlu kayalar, yapraklar
    m.box((0, 0, -0.55), (11.0, 11.0, 1.0), 'tas_koyu', b=0.25)
    ivy(m, lambda u, v, d: (u, -hw(v) - d, v), [(-2.9, 0.2, 13.0, 1.1), (2.9, 0.2, 7.0, 1.0)], rnd, n=170, size=0.42)
    ivy(m, lambda u, v, d: (hw(v) + d, u, v), [(-1.8, 0.2, 15.0, 1.5)], rnd, n=150, size=0.42)
    ivy(m, lambda u, v, d: (-hw(v) - d, u, v), [(-1.0, 0.2, 9.0, 1.5)], rnd, n=120, size=0.42)
    heap(m, (3.9, -4.6, 0), 2.0, 1.2, 0.6, rnd, n=80)
    heap(m, (-4.6, -3.6, 0), 1.6, 1.6, 0.5, rnd, n=60)
    m.mark('taban')
    o = m.obj('kule')
    weather(o, moss=0.65, moss_h=4.0)
    done(o, 24000, ao_dist=1.6, strength=0.75)


# ----------------------------------------------------------------------------- su değirmeni
DEG_CARK = (3.1, -4.75, 3.35, 3.4)              # x, y, z, R


def degirmen_cark():
    """Kepçeli su çarkı, R = 3.4, ekseni Y, merkez orijin."""
    start(view=(0.7, -1.0, 0.25), dist=2.4)
    m = Mesh()
    R, n = 3.4, 20
    for y in (-0.55, 0.55):
        for k in range(n):
            a0, a1 = TAU * k / n, TAU * (k + 1) / n
            for r0, r1 in ((R * 0.80, R * 0.93),):
                q = [(r0, a0), (r1, a0), (r1, a1), (r0, a1)]
                A = [m.v((r * math.cos(a), y - 0.06, r * math.sin(a))) for r, a in q]
                C = [m.v((r * math.cos(a), y + 0.06, r * math.sin(a))) for r, a in q]
                m.tone = 0.85 + 0.15 * (k % 2)
                m.f(A, 'ahsap')
                m.f(list(reversed(C)), 'ahsap')
                m.f((A[1], C[1], C[2], A[2]), 'ahsap')
                m.f((A[3], C[3], C[0], A[0]), 'ahsap')
        m.tone = 1.0
        for k in range(8):
            a = TAU * k / 8 + 0.1
            d = V((math.cos(a), 0, math.sin(a)))
            m.push(Matrix.Translation(d * R * 0.43 + V((0, y, 0))) @ Matrix.Rotation(-a, 4, 'Y'))
            m.box((0, 0, 0), (R * 0.82, 0.13, 0.2), 'ahsap_koyu')
            m.pop()
    for k in range(n):                                          # kepçeler: dışa açılan eğik tahta + dip
        a = TAU * k / n + 0.02
        for r0, r1, da0, da1 in ((R * 0.80, R * 1.0, 0.0, 0.16),):
            p = [(r0 * math.cos(a + da0), r0 * math.sin(a + da0)), (r1 * math.cos(a + da1), r1 * math.sin(a + da1))]
            t = 0.03
            q = [m.v((x, y, z)) for (x, z), y in ((p[0], -0.6), (p[1], -0.6), (p[1], 0.6), (p[0], 0.6))]
            m.f(q, 'ahsap', tone=0.8)
            m.f([m.v(v.co + V((-math.sin(a), 0, math.cos(a))) * t) for v in reversed(q)], 'ahsap', tone=0.95)
    m.push(at((0, 0, 0)))
    m.lathe((0, 0, -1.6), [(0.24, 0), (0.24, 0.9), (0.42, 0.92), (0.42, 2.3), (0.24, 2.32), (0.24, 2.6), (0.12, 2.65)], 12, 'ahsap_koyu', sm=False)
    m.lathe((0, 0, 0.72), [(0.46, 0), (0.46, 0.1), (0.3, 0.12)], 12, 'demir', sm=False)
    m.pop()
    o = m.obj('cark')

    def wet(p, n, s):
        r = math.hypot(p.x, p.z)
        k = 1 - 0.35 * smooth(2.4, 3.3, r)
        q = 0.4 * smooth(0.0, 0.5, fbm(p, 0.9)) * smooth(2.0, 3.0, r)
        return mixc((k, k, k), (0.5 * k, 0.8 * k, 0.4 * k), q)
    tint(o, wet)
    done(o, 1800, ao_dist=0.6, strength=0.6, ground=None)


def degirmen():
    """Su değirmeni: taş alt kat, ahşap iskeletli üst kat, kiremit çatı, su oluğu ve gölet (su ayrı modeldir)."""
    start(view=(0.4, -1.0, 0.28), dist=2.3)
    rnd = random.Random(12)
    m = Mesh()
    X, Y, Z1, Z2 = 4.6, 3.4, 4.0, 7.2
    # taş alt kat
    for k, (W, D) in enumerate(((X, Y), (Y, X), (X, Y), (Y, X))):
        m.push(Matrix.Rotation(PI / 2 * k, 4, 'Z'))

        def hole(u0, u1, v0, v1, k=k, W=W):
            x, z = (u0 + u1) / 2 - W, (v0 + v1) / 2 - 1
            return True if k == 0 and abs(x + 2.6) < 0.95 and z < 2.7 else None
        m.masonry(lambda u, v, d, W=W, D=D: (u - W, -D - d, v - 1.0), 2 * W, Z1 + 1.0, rnd, course=0.55, stone=0.95, depth=0.16, nu=2,
                  skip=hole, slot='tas', accent='tas_koyu', tones=(0.7, 1.0))
        m.pop()
    for sx in (-1, 1):
        for sy in (-1, 1):
            quoins(m, sx * X, sy * Y, -0.6, Z1, rnd, s=0.5, h=0.62, out=0.18, sx=sx, sy=sy)
    # üst kat: sıva + kirişler
    ov = 0.3
    ux, uy = X + ov, Y + ov
    m.box((0, 0, Z1 + 0.02), (2 * ux + 0.24, 2 * uy + 0.24, 0.34), 'ahsap_koyu', b=0.04)
    for k, (W, D) in enumerate(((ux, uy), (uy, ux), (ux, uy), (uy, ux))):
        m.push(Matrix.Rotation(PI / 2 * k, 4, 'Z'))
        n = 6 if W > 4 else 4
        for i in range(n):                                      # sıva panoları (kirişlerin arasında; köşeleri gölgede kalmasın)
            xa, xb = -W + 2 * W * i / n + 0.12, -W + 2 * W * (i + 1) / n - 0.12
            for za, zc in ((Z1 + 0.18, Z1 + 1.26), (Z1 + 1.44, Z2 - 0.24)):
                m.tone = rnd.uniform(0.88, 1.0)
                xm, zm = (xa + xb) / 2, (za + zc) / 2
                g = [[m.v((x, -D, z)) for x in (xa, xm, xb)] for z in (za, zm, zc)]
                for r in range(2):
                    for q in range(2):
                        m.f((g[r][q], g[r][q + 1], g[r + 1][q + 1], g[r + 1][q]), 'siva')
        m.tone = 1.0
        for i in range(n + 1):
            x = -W + 2 * W * i / n
            m.box((x, -D - 0.03, (Z1 + Z2) / 2), (0.24, 0.16, Z2 - Z1), 'ahsap', b=0.0)
        m.box((0, -D - 0.03, Z2 - 0.12), (2 * W, 0.18, 0.26), 'ahsap')
        m.box((0, -D - 0.02, Z1 + 1.35), (2 * W, 0.12, 0.18), 'ahsap')
        for i in (0, n - 1):                                    # payanda çaprazlar
            x0, x1 = -W + 2 * W * i / n, -W + 2 * W * (i + 1) / n
            a, b = V((x0, -D - 0.05, Z1 + 0.2)), V((x1, -D - 0.05, Z2 - 0.2))
            if i:
                a.x, b.x = x1, x0
            m.tube([a, b], 0.13, 'ahsap', sides=4, sm=False)
        for i in range(n):
            if i in (1, n - 2) and k != 2 and n > 4 or (n == 4 and i in (1, 2)):
                m.push(at((-W + 2 * W * (i + 0.5) / n, -D - 0.01, Z1 + 1.5)))
                window(m, min(1.0, 2 * W / n - 0.45), 1.2, frame='ahsap_koyu', arch=False, depth=0.14)
                m.pop()
        m.pop()
    m.mark('duvarlar')
    # beşik çatı (mahya X boyunca), saçaklı
    e, rx, hr = uy + 0.75, ux + 0.7, 4.4
    sl = math.hypot(e, hr)

    def rf(u, v, d):
        t = v / sl
        sag = -0.16 * math.sin(PI * u / (2 * rx))
        return (-rx + u, -e * (1 - t) - d * hr / sl, Z2 - 0.25 + hr * t + d * e / sl + sag * t)
    for k in range(2):
        m.push(Matrix.Rotation(PI * k, 4, 'Z'))
        roof(m, rf, 2 * rx, sl, rnd, 11, 15, 'kiremit', th=0.12, tones=(0.66, 1.0))
        m.pop()
        s = 1 if k else -1                                      # alınlık üçgeni ve saçak tahtaları
        q = [(s * ux, -uy * s * -1, Z2), (s * ux, uy * s * -1, Z2), (s * ux, 0, Z2 + hr - 0.62)]
        m.poly(q if s > 0 else q, 'ahsap')
        m.poly([q[1], q[0], q[2]], 'ahsap')
        for i in range(9):
            y = -uy + 2 * uy * (i + 0.5) / 9
            hh = (1 - abs(y) / uy) * (hr - 0.62)
            m.box((s * (ux + 0.03), y, Z2 + hh / 2), (0.05, 0.05, hh), 'ahsap_koyu')
        for sy in (-1, 1):
            m.tube([(s * (rx - 0.02), sy * e, Z2 - 0.32), (s * (rx - 0.02), 0, Z2 + hr - 0.32)], 0.15, 'ahsap_koyu', sides=4, sm=False)
        m.push(at((s * (ux + 0.02), 0, Z2 + 0.7), yaw=s * PI / 2))
        window(m, 0.9, 1.3, frame='ahsap_koyu', depth=0.16)
        m.pop()
    m.tube([(-rx - 0.05, 0, Z2 + hr - 0.18), (0, 0, Z2 + hr - 0.32), (rx + 0.05, 0, Z2 + hr - 0.18)], 0.17, 'kiremit', sides=6)
    # baca
    m.box((-2.9, 1.3, Z2 + 3.6), (1.1, 1.1, 5.2), 'tas', b=0.1)
    m.box((-2.9, 1.3, Z2 + 6.25), (1.4, 1.4, 0.3), 'tas_acik', b=0.06)
    for dx in (-0.25, 0.25):
        m.lathe((-2.9 + dx, 1.3, Z2 + 6.4), [(0.2, 0), (0.17, 0.5), (0.2, 0.55)], 8, 'kiremit')
    m.push(at((-2.6, -Y - 0.02, 0.0)))
    door(m, 1.4, 2.4)
    m.pop()
    lantern(m, (-1.35, -Y - 0.45, 2.25), 1.3)
    m.tube([(-1.35, -Y, 2.2), (-1.35, -Y - 0.45, 2.25)], 0.04, 'demir', sides=4)
    # duvardaki küçük saat
    m.push(at((-2.45, -uy - 0.1, Z1 + 2.3)))
    m.pop()
    m.mark('çatı')
    # çark yatağı: iki taş ayak ve su yatağı duvarı
    cx, cy, cz, R = DEG_CARK
    for y in (cy - 1.35,):
        for k in range(6):                                       # yukarı daralan taş ayak
            m.tone = rnd.uniform(0.62, 0.8)
            m.box((cx, y, -0.4 + 0.62 * k), (1.7 - 0.13 * k, 0.8 - 0.03 * k, 0.6), 'tas', b=0.07)
        m.tone = 1.0
        m.box((cx, y, cz - 0.02), (0.8, 0.8, 0.3), 'ahsap_koyu', b=0.05)
    # gölet kıyısı taşları (ön ve yan)
    for i in range(30):
        a = PI * 1.02 + (PI * 0.96) * i / 29
        p = V((cx + 0.6 + 7.2 * math.cos(a), -3.6 + 5.4 * math.sin(a), 0.05))
        r = rnd.uniform(0.45, 0.8)
        m.tone = rnd.uniform(0.75, 1.0)
        m.ball(p, r, 'kaya', sub=1, sc=(1.1, 0.9, 0.62), amp=0.2, seed=i, sm=False)
    m.tone = 1.0
    # oluk: sağdan gelir, çarkın tepesine döker
    zt = cz + R + 0.35
    x1 = cx + 9.5
    for y in (cy - 0.62, cy + 0.62):
        m.box(((cx + x1) / 2 + 0.1, y, zt + 0.28), (x1 - cx, 0.1, 0.6), 'ahsap')
    m.box(((cx + x1) / 2 + 0.1, cy, zt + 0.02), (x1 - cx, 1.3, 0.1), 'ahsap_koyu')
    for x in (cx + 3.6, cx + 6.4, x1 - 0.3):
        for y in (cy - 0.75, cy + 0.75):
            m.tube([(x, y * 1.0 + (0.25 if y > cy else -0.25), -1.0), (x, y, zt + 0.7)], 0.12, 'ahsap_koyu', sides=5)
        m.box((x, cy, zt - 0.16), (0.22, 2.0, 0.24), 'ahsap_koyu')
        m.tube([(x, cy - 0.95, 1.0), (x, cy + 0.8, zt - 0.6)], 0.08, 'ahsap_koyu', sides=4)
    # oluğun geldiği taş su kulesi
    m.push(Matrix.Translation(V((x1 + 1.2, cy, 0))))
    for k in range(4):
        m.push(Matrix.Rotation(PI / 2 * k, 4, 'Z'))
        m.masonry(lambda u, v, d: ((u - 1.35) * (1.12 - 0.12 * v / (zt + 1.6)), -1.35 * (1.12 - 0.12 * v / (zt + 1.6)) - d, v - 1), 2.7, zt + 1.6, rnd, course=0.6, stone=1.0, nu=1)
        m.pop()
    m.box((0, 0, zt + 0.72), (3.1, 3.1, 0.3), 'tas_acik', b=0.06)
    ivy(m, lambda u, v, d: (u, -1.55 - d, v), [(-0.3, 0.2, 7.4, 1.1)], rnd, n=170, size=0.38)
    ivy(m, lambda u, v, d: (1.55 + d, u, v), [(0.2, 0.2, 6.0, 1.0)], rnd, n=110, size=0.38)
    for i, (dx, dz) in enumerate(((1.75, zt - 0.1), (2.45, zt - 0.75), (2.5, zt + 0.12))):      # yıkılmış su kemerinin başlangıcı
        m.box((dx, 0, dz), (0.95, 2.2, 0.62), 'tas', rot=(0, 0.5 - 0.5 * (i == 2), 0), b=0.06)
    m.pop()
    # yapraklar, sazlar, sarmaşık
    ivy(m, lambda u, v, d: (u, -Y - 0.1 - d, v), [(-4.2, 0.2, 5.6, 0.9), (0.0, 0.2, 3.6, 0.8)], rnd, n=110, size=0.36)
    ivy(m, lambda u, v, d: (-X - 0.1 - d, u, v), [(0.5, 0.2, 6.8, 1.6)], rnd, n=130, size=0.36)
    heap(m, (-5.6, -3.4, 0), 1.8, 1.4, 0.55, rnd, n=70)
    heap(m, (5.4, 3.0, 0), 1.6, 1.6, 0.5, rnd, n=40)
    ivy(m, lambda u, v, d: rf(u, v, 0.1 + d * 0.3), [(1.2, 0.2, 2.6, 1.0), (7.4, 1.6, 3.4, 0.8)], rnd, n=36, size=0.34, slots=('yaprak_altin', 'yaprak_turuncu'))
    tufts(m, [(cx + 0.6 + 6.9 * math.cos(a), -3.6 + 5.0 * math.sin(a), 0.1) for a in (3.6, 3.9, 4.2, 5.4, 5.7, 5.9)], rnd, h=1.4, n=9)
    m.mark('çevre')
    o = m.obj('degirmen')
    weather(o, moss=0.6, moss_h=2.2, slots=('tas', 'tas_koyu', 'tas_acik', 'kaya', 'siva', 'kiremit'))
    done(o, 22000, ao_dist=1.2, strength=0.75)


# ----------------------------------------------------------------------------- çark harabesi
CARKLAR = ((-2.2, 3.4, 4.6), (4.1, 6.28, 2.3))   # x, z, R (dönen çift; y = -1.6 ve -1.6)


def carklar():
    """Eski saat makinesinin harabesi: iki kırık taş ayak arasında dönen dev çarklar, çevrede toprağa gömülü dişliler."""
    start(view=(0.4, -1.0, 0.25), dist=2.3)
    rnd = random.Random(31)
    m = Mesh()
    # yıkık cephe: iki yüzü örülü duvar, içinde çarkların göründüğü geniş kemer; tepe soldan sağa yıkılmış
    X, D, OX, OZ, OA, OB = 9.6, 0.75, 0.3, 2.6, 7.3, 6.9

    def lim(x):
        return 11.4 - 0.10 * (x + 2.5) ** 2 * (0.45 if x < -2.5 else 0.62) + 1.3 * noise.noise(V((x * 0.55, 3.3, 0))) + 0.5 * noise.noise(V((x * 1.9, 8.1, 0)))
    for side in (0, 1):
        m.push(Matrix.Translation(V((0, 0.6, 0))) @ Matrix.Rotation(PI * side, 4, 'Z'))
        sg = -1 if side else 1

        def cut(u0, u1, v0, v1, sg=sg):
            x0, x1, z = u0 - X, u1 - X, (v0 + v1) / 2 - 1.0
            if z + 0.35 > lim(sg * (x0 + x1) / 2):
                return True
            ox, a, b = sg * OX, OA + 0.95, OB + 0.95
            if z < OZ + b:
                w = a * math.sqrt(max(0.0, 1 - (max(0.0, z - OZ) / b) ** 2)) - 0.08
                if x0 > ox - w and x1 < ox + w:
                    return True
                if x0 < ox - w < x1:
                    x1 = ox - w
                elif x0 < ox + w < x1:
                    x0 = ox + w
            return (x0 + X, x1 + X) if x1 - x0 > 0.2 else True
        m.masonry(lambda u, v, d: (u - X, -D - d, v - 1.0), 2 * X, 13.0, rnd, course=0.68, stone=1.25, skip=cut, backing=False, depth=0.16, accent='tas_acik')
        n = 44
        for i in range(n):                                       # derz arkası (kırık tepeyi izler)
            xs = [-X + 2 * X * k / n for k in (i, i + 1)]
            q = [((x - sg * OX) / (OA + 0.4)) for x in xs]
            lo = [OZ + (OB + 0.4) * math.sqrt(1 - t * t) if abs(t) < 1 else -1.0 for t in q]
            hi = [max(l + 0.02, lim(sg * x) - 0.25) for x, l in zip(xs, lo)]
            m.poly([(xs[0], -D, lo[0]), (xs[1], -D, lo[1]), (xs[1], -D, hi[1]), (xs[0], -D, hi[0])], 'tas_koyu', tone=0.7)
            if side == 0:                                        # moloz dolgu tepe
                m.poly([(xs[0], -D, hi[0]), (xs[1], -D, hi[1]), (xs[1], D, hi[1]), (xs[0], D, hi[0])], 'tas_koyu', tone=0.9)
        m.pop()
    for s in (-1, 1):                                            # duvar uçları
        m.push(Matrix.Translation(V((0, 0.6, 0))) @ Matrix.Rotation(s * PI / 2, 4, 'Z'))
        h = lim(s * X)
        m.masonry(lambda u, v, d: (u - D, -X - d, v - 1.0), 2 * D, h + 0.8, rnd, course=0.68, stone=1.2, nu=1)
        m.pop()
    nv = 23
    for i in range(nv):                                          # kemer taşları
        a0, a1 = PI * i / nv + 0.006, PI * (i + 1) / nv - 0.006
        t, d, c = 0.95 + 0.14 * (i % 2), D + 0.24 + 0.06 * (i % 2), 0.06
        m.tone = rnd.uniform(0.82, 1.0)

        def E(a, e, yy):
            return V((OX + (OA + e) * math.cos(a), 0.6 + yy, OZ + (OB + e) * math.sin(a)))
        F = [E(a0 + c / OA, c, -d), E(a0 + c / OA, t - c, -d), E(a1 - c / OA, t - c, -d), E(a1 - c / OA, c, -d)]
        G = [E(a0, 0, -d + c), E(a0, t, -d + c), E(a1, t, -d + c), E(a1, 0, -d + c)]
        f, g = [m.v(p) for p in F], [m.v(p) for p in G]
        g2, f2 = ([m.v(V((p.x, 1.2 - p.y, p.z))) for p in R] for R in (G, F))
        m.f(f, 'tas_acik')
        m.f(list(reversed(f2)), 'tas_acik')
        for k in range(4):
            q = (k + 1) % 4
            m.f((g[k], g[q], f[q], f[k]), 'tas_acik')
            m.f((g2[q], g2[k], f2[k], f2[q]), 'tas_acik')
            m.f((g2[k], g2[q], g[q], g[k]), 'tas_acik')
    m.tone = 1.0
    for s in (-1, 1):                                            # üzengiler ve temel
        x = OX + s * (OA + 0.45)
        z = -0.6
        while z < OZ - 0.05:
            h = min(0.7, OZ - z)
            m.tone = rnd.uniform(0.82, 1.0)
            m.box((x, 0.6, z + h / 2), (1.0, 2 * D + 0.5, h - 0.05), 'tas_acik', b=0.06)
            z += h
    m.tone = 1.0
    m.box((-8.9, 0.6, -0.35), (3.4, 3.0, 1.1), 'tas_koyu', b=0.2)
    m.box((9.0, 0.6, -0.35), (3.0, 3.0, 1.1), 'tas_koyu', b=0.2)
    # makine iskeleti: kemerin içinde ahşap kiriş ve dikmeler, mil yatakları
    m.box((OX, 0.55, 3.4), (2 * OA - 0.1, 0.6, 0.7), 'ahsap_koyu', b=0.06)
    m.box((4.1, 0.55, 3.0), (0.6, 0.55, 9.0), 'ahsap_koyu', b=0.06)
    m.box((-2.2, 0.55, 1.2), (0.6, 0.55, 5.0), 'ahsap_koyu', b=0.06)
    for x, z, R in CARKLAR:
        m.push(at((x, 0.25, z)))
        m.lathe((0, 0, 0), [(R * 0.2, 0), (R * 0.2, 0.25), (R * 0.1, 0.3), (R * 0.1, 2.2)], 16, 'pirinc_koyu', sm=False)
        m.pop()
    m.mark('ayaklar')
    # toprağa gömülü, eğik duran dişliler (durmuş zaman)
    for (x, y, z), R, n, sp, yaw, tilt, roll in (((-10.6, -3.0, 0.7), 2.9, 20, 5, 0.5, 0.28, 0.2), ((10.8, -2.4, 0.3), 2.3, 16, 5, -0.6, -0.35, 0.5), ((2.4, -5.0, 0.16), 1.5, 14, 5, 0.3, -1.36, 0.0)):
        m.push(Matrix.Translation(V((x, y, z))) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Rotation(roll, 4, 'Y'))
        m.gear(R, n, th=0.2 * R, spokes=sp, slot='pirinc', lite=R < 2)
        m.pop()
    # düşmüş taşlar, toprak tümsek, yaprak
    for i in range(16):
        a = rnd.uniform(0, TAU)
        r = rnd.uniform(3.8, 8.0)
        p = V((r * 1.15 * math.cos(a), r * 0.6 * math.sin(a) - 0.6, 0.12))
        m.tone = rnd.uniform(0.75, 1.0)
        m.box(p, (rnd.uniform(0.7, 1.4), rnd.uniform(0.6, 0.9), rnd.uniform(0.5, 0.75)), 'tas', rot=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0, 3)), b=0.08)
    m.tone = 1.0
    for x, y, rx, ry, h in ((-10.7, -2.9, 3.4, 1.9, 0.75), (10.8, -2.3, 2.7, 1.6, 0.6), (-2.2, -1.9, 4.2, 1.5, 0.5)):
        m.ball((x, y, -0.15), 1.0, 'toprak', sub=3, sc=(rx, ry, h), amp=0.12, seed=int(x), zmin=-0.5)
        heap(m, (x + rx * 0.45, y - ry * 0.35, 0.1), rx * 0.5, ry * 0.5, h * 0.7, rnd, n=70)
        tufts(m, [(x + rx * 0.8 * math.cos(a), y + ry * 0.8 * math.sin(a), 0.1) for a in (0.4, 2.2, 3.3, 4.2, 5.2)], rnd, h=0.7)
    ivy(m, lambda u, v, d: (u, -0.65 - d, v), [(-8.9, 0.2, 7.6, 0.8), (8.6, 0.2, 3.4, 0.8)], rnd, n=130, size=0.4)
    m.mark('çevre')
    o = m.obj('carklar')
    weather(o, moss=0.7, moss_h=3.0)
    done(o, 18000, ao_dist=1.3, strength=0.75)


# ----------------------------------------------------------------------------- gömülü cep saati
SAAT = dict(p=(0.0, 0.0, 3.3), pitch=0.38, roll=0.24, R=4.6)      # kasa merkezi, geriye yatış, dönüş, kadran R
SAAT_CARK = ((-0.42, -0.42, 0.24), (-0.42 + 0.36 * math.cos(0.5), -0.42 + 0.36 * math.sin(0.5), 0.12))   # kadran birimiyle x, y, R


def saat():
    """Toprağa yarı gömülü dev cep saati: açık kapak, kurma tacı ve halka, zinciri otların arasına uzanır;
    kadranda içi görünen çark penceresi."""
    start(view=(0.45, -1.0, 0.32), dist=2.3)
    rnd = random.Random(44)
    m = Mesh()
    R = SAAT['R']
    m.push(Matrix.Translation(V(SAAT['p'])) @ Matrix.Rotation(PI / 2 - SAAT['pitch'], 4, 'X') @ Matrix.Rotation(SAAT['roll'], 4, 'Z'))
    # kasa: yastık profil + tırtıllı kenar
    m.lathe((0, 0, 0), [(R * 0.5, -R * 0.36), (R * 0.95, -R * 0.30), (R * 1.16, -R * 0.17), (R * 1.24, -R * 0.02), (R * 1.23, R * 0.03)], 56, 'pirinc', cap_top=False)
    for k in range(56):
        a = TAU * (k + 0.5) / 56
        m.push(Matrix.Rotation(a, 4, 'Z'))
        m.box((R * 1.235, 0, -R * 0.09), (R * 0.03, R * 0.075, R * 0.09), 'pirinc')
        m.pop()
    m.push(Matrix.Translation(V((0, 0, 0.0))))
    dial(m, R, sides=56, num=0.21)
    m.pop()
    # çark penceresi
    px, py = -0.36 * R, -0.36 * R
    pr = 0.37 * R
    m.lathe((px, py, 0.063 * R), [(pr * 1.12, 0), (pr * 1.12, 0.03 * R), (pr, 0.04 * R), (pr * 0.97, 0.005 * R)], 32, 'pirinc', cap_top=False)
    m.tone = 0.3
    m.f([m.v((px + pr * math.cos(TAU * k / 32), py + pr * math.sin(TAU * k / 32), 0.066 * R)) for k in range(32)], 'pirinc_koyu')
    m.tone = 1.0
    # taç, boyun, halka
    m.push(Matrix.Rotation(-PI / 2, 4, 'X'))
    m.lathe((0, 0, R * 1.18), [(R * 0.12, 0), (R * 0.10, R * 0.08), (R * 0.17, R * 0.10), (R * 0.19, R * 0.14), (R * 0.19, R * 0.26), (R * 0.15, R * 0.31), (R * 0.05, R * 0.33)], 20, 'pirinc',
            fn=lambda a, i: 1 + (0.05 * math.cos(10 * a) if i in (3, 4) else 0))
    m.pop()
    hp = [(R * 0.33 * math.sin(t), R * 1.42 + R * 0.34 * (1 - math.cos(t)) * 0.62, 0) for t in [-2.35 + 4.7 * i / 22 for i in range(23)]]
    hp = [(x, R * 1.36 + R * 0.36 + R * 0.36 * -math.cos(-2.35 + 4.7 * i / 22 + PI) * 1.0, 0) for i, (x, y, z) in enumerate(hp)]
    m.tube(hp, R * 0.045, 'pirinc', sides=8)
    # açık kapak: soldaki menteşede, oymalı ışınlı iç yüz
    m.push(Matrix.Translation(V((-R * 1.23, 0, R * 0.05))) @ Matrix.Rotation(math.radians(62), 4, 'Y') @ Matrix.Translation(V((-R * 1.2, 0, 0))))
    m.lathe((0, 0, 0), [(R * 0.4, -R * 0.12), (R * 0.95, -R * 0.07), (R * 1.18, 0.0), (R * 1.18, R * 0.05), (R * 1.1, R * 0.06), (R * 1.06, R * 0.0), (R * 0.8, -R * 0.03), (R * 0.3, -R * 0.05)], 48, 'pirinc', cap_bot=True)
    # kapağın dış yüzü: iç içe kabartma halkalar ve yelpaze oyma
    m.push(Matrix.Rotation(PI, 4, 'X'))
    for r, z in ((0.30, 0.125), (0.88, 0.085)):
        m.lathe((0, 0, 0), [(R * (r + 0.035), R * (z - 0.03)), (R * (r + 0.02), R * (z + 0.012)), (R * (r - 0.02), R * (z + 0.014)), (R * (r - 0.035), R * (z - 0.02))], 48, 'pirinc', cap_top=False)
    m.lathe((0, 0, 0), [(R * 0.2, R * 0.115), (R * 0.12, R * 0.15), (0.001, R * 0.16)], 24, 'pirinc', cap_top=False)
    for k in range(16):
        a = TAU * k / 16
        d, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        m.poly([d * R * 0.37 + V((0, 0, R * 0.127)), d * R * 0.66 - s * R * 0.055 + V((0, 0, R * 0.106)), d * R * 0.82 + V((0, 0, R * 0.094)), d * R * 0.66 + s * R * 0.055 + V((0, 0, R * 0.106))], 'pirinc_koyu')
    m.pop()
    for k in range(24):
        a = TAU * k / 24
        d, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        z = V((0, 0, -R * 0.022))
        m.poly([d * R * 0.4 + z, d * R * 0.62 - s * R * 0.03 + z, d * R * (0.95 if k % 2 else 0.8) + z + V((0, 0, R * 0.014)), d * R * 0.62 + s * R * 0.03 + z], 'pirinc_koyu')
    m.pop()
    for y in (-0.22, 0, 0.22):
        m.tube([(-R * 1.25, (y - 0.09) * R, R * 0.04), (-R * 1.25, (y + 0.09) * R, R * 0.04)], R * 0.05, 'pirinc_koyu', sides=8)
    ring_top = m.T @ V((0, R * 2.0, 0))
    m.pop()
    m.mark('saat')
    # zincir: halkadan yere iner, otların arasında kıvrılır, son baklalar toprağa girer
    P = [ring_top, ring_top + V((1.0, -0.2, -2.2)), ring_top + V((2.0, -0.9, -5.4)), V((5.6, -1.6, 0.35)), V((7.2, -3.2, 0.22)), V((8.4, -5.4, 0.2)), V((7.4, -7.4, 0.15)), V((5.4, -8.2, -0.1)), V((3.9, -8.4, -0.7))]
    P[2].z = max(P[2].z, 1.4)

    def cr(t):
        i = min(int(t), len(P) - 2)
        f = t - i
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        return (b * 2 + (c - a) * f + (a * 2 - b * 5 + c * 4 - d) * f * f + (b * 3 - a - c * 3 + d) * f ** 3) / 2
    s = [cr((len(P) - 1) * i / 600) for i in range(601)]
    link, acc, last, k = 0.78, 0.0, s[0], 0
    for a, b in zip(s, s[1:]):
        acc += (b - a).length
        if acc >= link:
            acc = 0
            t = (b - last).normalized()
            up = V((0, 0, 1)) if abs(t.z) < 0.9 else V((1, 0, 0))
            e1 = t.cross(up).normalized()
            e2 = t.cross(e1)
            w = e1 if k % 2 else (e2 * 0.8 + e1 * 0.6).normalized()
            c = (b + last) / 2
            pts = [c + t * 0.52 * math.cos(q) + w * 0.27 * math.sin(q) for q in [TAU * i / 10 for i in range(10)]]
            m.tube(pts + [pts[0], pts[1]], 0.085, 'pirinc', sides=6, caps=False)
            last = b
            k += 1
    m.mark('zincir')
    # toprak yarığı, tümsek, yaprak, ot, mantar taşı
    m.ball((0.2, 0.5, -0.3), 1.0, 'toprak', sub=4, sc=(6.6, 3.4, 1.35), amp=0.1, seed=3, zmin=-0.6)
    m.ball((-3.9, -2.0, -0.2), 1.0, 'toprak', sub=3, sc=(2.8, 1.9, 0.9), amp=0.14, seed=5, zmin=-0.5)
    heap(m, (2.9, -2.1, 0.1), 2.2, 1.2, 0.8, rnd, n=100)
    heap(m, (-3.4, -3.3, 0.0), 1.9, 1.1, 0.7, rnd, n=80)
    heap(m, (-0.4, -3.0, 0.0), 1.4, 0.8, 0.45, rnd, n=50)
    for i in range(9):
        a = rnd.uniform(3.3, 6.1)
        m.tone = rnd.uniform(0.75, 1.0)
        m.ball((6.8 * math.cos(a), 4.2 * math.sin(a), 0.05), rnd.uniform(0.4, 0.8), 'kaya', sub=1, sc=(1.1, 1, 0.7), amp=0.2, seed=i, sm=False)
    m.tone = 1.0
    tufts(m, [(6.2 * math.cos(a), 3.6 * math.sin(a) - 0.4, 0.2) for a in (3.3, 3.7, 4.1, 4.9, 5.3, 5.8, 6.1, 0.4, 2.7)], rnd, h=0.95, n=9)
    o = m.obj('saat')
    weather(o, moss=0.5, moss_h=1.5)
    done(o, 18000, ao_dist=1.3, strength=0.72)


# ----------------------------------------------------------------------------- güneş saati meydanı
def meydan():
    """Güneş saati meydanı: basamaklı taş daire, bronz saat iğnesi, on iki saat taşı, arkada yarım sütun halkası."""
    start(view=(0.4, -1.0, 0.4), dist=2.3)
    rnd = random.Random(61)
    m = Mesh()
    for r, z0, z1 in ((9.2, -1.2, 0.22), (8.5, 0.2, 0.52)):
        m.lathe((0, 0, 0), [(r, z0), (r, z1 - 0.07), (r - 0.07, z1), (r - 1.0, z1)], 40, 'tas_acik' if r < 9 else 'tas', sm=False, cap_top=False)
    zf = 0.52
    m.lathe((0, 0, 0), [(8.4, zf - 0.05), (0.5, zf - 0.05)], 40, 'tas_koyu', cap_top=True)
    for r0, r1, n in ((1.3, 2.7, 10), (2.8, 4.3, 16), (4.4, 5.7, 24), (6.9, 8.4, 36)):     # radyal döşeme
        off = rnd.uniform(0, 1)
        for k in range(n):
            a0, a1 = TAU * (k + off) / n + 0.03 / r0, TAU * (k + 1 + off) / n - 0.03 / r0
            z = zf + rnd.uniform(-0.01, 0.045)
            m.tone = rnd.uniform(0.7, 1.0)
            am = (a0 + a1) / 2
            q = [(r0, a0), (r1, a0), (r1, am), (r1, a1), (r0, a1), (r0, am)]
            A = [m.v((r * math.cos(a), r * math.sin(a), z)) for r, a in q]
            C = [m.v((r * math.cos(a), r * math.sin(a), zf - 0.05)) for r, a in q]
            m.f(A, 'tas' if (k * 7 + n) % 5 else 'tas_acik')
            m.bridge(C, A, 'tas')
    m.tone = 1.0
    # pirinç saat halkası ve ışınlar
    m.lathe((0, 0, 0), [(6.8, zf - 0.04), (6.8, zf + 0.06), (5.8, zf + 0.06), (5.8, zf - 0.04)], 60, 'pirinc', sm=False, cap_top=False)
    m.push(Matrix.Translation(V((0, 0, zf + 0.075))))
    for i, txt in enumerate(ROMAN):
        m.push(Matrix.Rotation(-TAU * i / 12, 4, 'Z') @ Matrix.Translation(V((0, 6.3, 0))))
        h, k = 0.72, 0.42
        adv = {'I': 0.36, 'V': 0.72, 'X': 0.72}
        x = -sum(adv[c] for c in txt) * k / 2
        for c in txt:
            cx = x + adv[c] * k / 2
            for (xa, ya, xb, yb) in {'I': [(0, -.5, 0, .5)], 'V': [(-.25, .5, 0, -.5), (0, -.5, .25, .5)], 'X': [(-.25, .5, .25, -.5), (-.25, -.5, .25, .5)]}[c]:
                _stroke(m, (cx + xa * k, ya * h), (cx + xb * k, yb * h), 0.09, 0.0, 'murekkep')
            x += adv[c] * k
        m.pop()
    m.pop()
    # bronz iğne (gnomon): taş kaidede, kafes işlemeli üçgen yelken
    m.lathe((0, 0, 0), [(1.25, zf - 0.05), (1.25, zf + 0.3), (1.1, zf + 0.4), (0.95, zf + 0.45), (0.95, zf + 0.75), (1.05, zf + 0.85), (0.9, zf + 0.95)], 16, 'tas_acik', sm=False)
    z0 = zf + 0.9
    A, C, D = V((0, -2.9, z0)), V((0, 1.5, z0)), V((0, 1.7, z0 + 5.6))
    m.box((0, -0.7, z0 - 0.02), (0.55, 4.6, 0.3), 'pirinc_koyu', b=0.05)
    for a, b, r in ((A, D, 0.17), (C, D, 0.15)):
        m.tube([a, a.lerp(b, 0.5) + V((0, 0.0, 0)), b], [r, r, r * 0.8], 'pirinc', sides=8)
    for t in (0.22, 0.42, 0.62, 0.8):                           # iç içe yaylar
        p, q = A.lerp(D, t), C.lerp(D, t)
        m.tube([p, (p + q) / 2 + V((0, 0.1, 0.5 * (1 - t))), q], 0.07, 'pirinc', sides=6)
    c0 = (A + C + D) / 3 + V((0, 0.25, 0.1))
    pts = [c0 + V((0, 0.8 * math.cos(TAU * k / 20), 0.8 * math.sin(TAU * k / 20))) for k in range(21)]
    m.tube(pts, 0.09, 'pirinc', sides=6, caps=False)
    for k in range(8):
        a = TAU * k / 8
        m.tube([c0, c0 + V((0, 0.8 * math.cos(a), 0.8 * math.sin(a)))], 0.045, 'pirinc', sides=4)
    m.ball(D + V((0, 0, 0.25)), 0.32, 'pirinc', sub=2)
    m.mark('saat')
    # arkada yarım daire sütunlar + başlık kirişi; ikisi kırık
    ns = 9
    for i in range(ns):
        a = PI * (0.02 + 0.96 * i / (ns - 1))
        x, y = 8.0 * math.cos(a), 8.0 * math.sin(a)
        h = [2.1, 5.4, 5.4, 5.4, 5.4, 5.4, 5.4, 3.4, 1.4][i]
        m.push(place((x, y, zf), a - PI / 2))
        m.box((0, 0, 0.18), (1.15, 1.15, 0.36), 'tas_acik', b=0.06)
        prof = [(0.5, 0.36), (0.5, 0.5), (0.4, 0.62), (0.4, h * 0.5), (0.35, h - 0.3)]
        if h > 5:
            prof += [(0.35, h - 0.28), (0.44, h - 0.2), (0.5, h - 0.02)]
        m.tone = rnd.uniform(0.88, 1.0)
        m.lathe((0, 0, 0), prof, 14, 'tas_acik', fn=lambda a, i: 1 + (0.05 * math.cos(7 * a) if 1 < i < 5 else 0))
        if h > 5:
            m.box((0, 0, h + 0.1), (1.15, 1.15, 0.24), 'tas_acik', b=0.05)
        m.tone = 1.0
        m.pop()
    for i in range(1, 6):                                       # kiriş taşları
        a0, a1 = (PI * (0.02 + 0.96 * j / (ns - 1)) for j in (i, i + 1))
        r0, r1 = 7.5, 8.5
        for z, h, o in ((zf + 5.62, 0.55, 0.0), (zf + 6.19, 0.3, 0.16)):
            m.tone = rnd.uniform(0.86, 1.0)
            q = [(r0 - o, a0 + 0.004), (r1 + o, a0 + 0.004), (r1 + o, (a0 + a1) / 2), (r1 + o, a1 - 0.004), (r0 - o, a1 - 0.004), (r0 - o, (a0 + a1) / 2)]
            lo = [m.v((r * math.cos(a), r * math.sin(a), z)) for r, a in q]
            hi = [m.v((r * math.cos(a), r * math.sin(a), z + h)) for r, a in q]
            m.f(list(reversed(lo)), 'tas_acik')
            m.f(hi, 'tas_acik')
            m.bridge(lo, hi, 'tas_acik')
    m.tone = 1.0
    # devrilmiş sütun parçası
    m.push(Matrix.Translation(V((-6.6, 2.4, zf + 0.38))) @ Matrix.Rotation(0.6, 4, 'Z') @ Matrix.Rotation(PI / 2, 4, 'X'))
    m.lathe((0, 0, -1.1), [(0.4, 0), (0.36, 2.2)], 14, 'tas_acik', cap_bot=True, fn=lambda a, i: 1 + 0.05 * math.cos(7 * a))
    m.pop()
    for a, y in ((-0.62, 0), (-2.52, 0)):                       # fenerler ve oturma taşları
        x, yy = 7.6 * math.cos(a), 7.6 * math.sin(a)
        lantern(m, (x, yy, zf), 1.7, post=2.6)
        m.push(place((x * 0.97 + 1.7 * (1 if x < 0 else -1), yy * 1.06, zf), a + PI / 2))
        m.box((0, 0, 0.5), (2.2, 0.7, 0.18), 'tas_acik', b=0.05)
        for s in (-0.75, 0.75):
            m.box((s, 0, 0.2), (0.3, 0.55, 0.44), 'tas', b=0.04)
        m.pop()
    heap(m, (5.0, 5.4, zf), 1.7, 1.2, 0.55, rnd, n=70)
    heap(m, (-3.4, 6.4, zf), 1.9, 0.9, 0.5, rnd, n=60)
    heap(m, (-7.4, -6.0, 0), 1.8, 1.4, 0.5, rnd, n=60)
    for _ in range(90):                                          # döşemeye serpilmiş yapraklar
        a, r = rnd.uniform(0, TAU), rnd.uniform(1.4, 9.0)
        m.leaf((r * math.cos(a), r * math.sin(a), (zf if r < 8.4 else 0.25) + 0.09), V((rnd.uniform(-.3, .3), rnd.uniform(-.3, .3), 1)), V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)),
               rnd.uniform(0.25, 0.42), rnd.choice(('yaprak_kizil', 'yaprak_turuncu', 'yaprak_altin')), rnd.uniform(0.8, 1.0), fold=0.1)

    def col(i):
        a = PI * (0.02 + 0.96 * i / (ns - 1))
        return lambda u, v, d: (8.0 * math.cos(a) + (0.42 + d) * math.cos(u), 8.0 * math.sin(a) + (0.42 + d) * math.sin(u), zf + v)
    for i in (2, 5):
        ivy(m, col(i), [(4.7, 0.3, 5.6, 1.6)], rnd, n=80, size=0.34)
    tufts(m, [(9.4 * math.cos(a), 9.4 * math.sin(a), 0.0) for a in (3.4, 3.9, 4.3, 4.9, 5.2, 5.6, 6.0)], rnd, h=0.8)
    m.mark('çevre')
    o = m.obj('meydan')
    weather(o, moss=0.6, moss_h=0.9)
    done(o, 16000, ao_dist=1.0, strength=0.75)

"""Gökkuşağı Tüneli yapıları: cam kemer, sivri kemer, dev mercek, prizma dikitler (models/gok_*.py sarmalayıcıları)."""
import math
import random

import bmesh

from gok_ortak import M, V, block, done, gem, loft, make, slab, spectrum, start, weather
from dtmodel import tint


def arc_path(R, a0, a1, cx=0.0, cz=0.0):
    """Yay parçası: u → (merkez noktası, dışa yön)."""
    def f(u):
        a = a0 + (a1 - a0) * u
        n = V((math.cos(a), 0, math.sin(a)))
        return V((cx, 0, cz)) + n * R, n
    return f


def ring_block(bm, path, w, d, mi=0, n=2):
    """Yay üstünde dikdörtgen kesitli taş/metal parça."""
    q = ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))
    rings = []
    for i in range(n + 1):
        c, nn = path(i / n)
        rings.append([c + nn * a * w + V((0, 1, 0)) * b * d for a, b in q])
    loft(bm, rings, mi)


def plinth(bm, x, w, d, top, mi=0):
    """Basamaklı ayak kaidesi; altı zeminin içine iner."""
    block(bm, (x, 0, -1.6), (w * 1.5, d * 1.42, 1.95), mi)
    block(bm, (x, 0, 0.36), (w * 1.3, d * 1.24, 0.5), mi, 0.05)
    block(bm, (x, 0, 0.87), (w * 1.12, d * 1.1, top - 0.87), mi, 0.05)


def _facet(bm, A, B, even, mi=0):
    """İki halka arasını üçgen fasetlerle örer (ikinci halka yarım adım kaymış)."""
    n = len(A)
    for k in range(n):
        j = (k + 1) % n
        for t in (((A[k], A[j], B[k]), (A[j], B[j], B[k])) if even else ((A[k], A[j], B[j]), (A[k], B[j], B[k]))):
            bm.faces.new(t).material_index = mi


def drop_gem(bm, c, r, up, down, sides=8, mi=0):
    """Damla kesim asma cam (briolet): üst taç, kuşak, uzun alt külah."""
    prof = ((up, 0.10), (up * 0.62, 0.58), (up * 0.12, 0.98), (-down * 0.12, 1.0), (-down * 0.55, 0.62), (-down, 0.05))
    vs = []
    for i, (z, k) in enumerate(prof):
        o = math.pi / sides * (i % 2)
        vs.append([bm.verts.new((c[0] + r * k * math.cos(o + 2 * math.pi * j / sides), c[1] + r * k * math.sin(o + 2 * math.pi * j / sides), c[2] + z)) for j in range(sides)])
    for i, (A, B) in enumerate(zip(vs, vs[1:])):
        _facet(bm, A, B, i % 2 == 0, mi)
    bm.faces.new(vs[0]).material_index = mi
    bm.faces.new(list(reversed(vs[-1]))).material_index = mi


def glass_tint(o, fn):
    """Cama konuma göre çok hafif tayf boyası."""
    tint(o, lambda p, n, s: spectrum(fn(p)))


# ----------------------------------------------------------------------------- cam kemer
def kemer():
    """Yarım daire: taş ayaklar + 8 kesme cam taş, pirinç bilezikler, tepede damla kilit camı."""
    start((0.45, -1.0, 0.1), 2.3)
    R, W, D = 14.4, 2.3, 3.1          # merkez yarıçapı, radyal kalınlık, derinlik → iç açıklık ≈13.2 m
    st, br, gl = bmesh.new(), bmesh.new(), bmesh.new()
    aS = math.radians(31)
    for s in (0, 1):
        A = (lambda a: math.pi - a) if s else (lambda a: a)
        plinth(st, -R if s else R, W, D, 1.7)
        a0 = math.asin(1.6 / R)
        n = 4
        for i in range(n):            # kama taşlar
            b0, b1 = a0 + (aS - a0) * i / n, a0 + (aS - a0) * (i + 1) / n
            ring_block(st, arc_path(R, A(b0 + 0.002), A(b1 - 0.002)), W * (1 - 0.025 * i), D * (1 - 0.03 * i))
        ring_block(st, arc_path(R, A(aS), A(aS + 0.028)), W * 1.2, D * 1.14, n=1)
        ring_block(st, arc_path(R, A(aS + 0.028), A(aS + 0.052)), W * 1.36, D * 1.26, n=1)
    g0, g1 = aS + 0.056, math.pi - aS - 0.056
    n = 9
    step = (g1 - g0) / n
    for i in range(n):
        b0, b1 = g0 + step * i, g0 + step * (i + 1)
        k = 1 - abs(i - 4) / 4
        if i != 4:
            gem(gl, arc_path(R, b0 + 0.007, b1 - 0.007), W * (0.96 - 0.1 * k), D * 0.86)
        if i:
            pa = arc_path(R, b0 - 0.012, b0 + 0.012)      # camın kesitini izleyen bilezik
            gem(br, pa, W * 0.86, D * 0.8, crown=((0, 0.78), (0.25, 0.84), (0.75, 0.84), (1, 0.78)))
    # kilit: iki yan taş, üstlerinde silmeli taç taşı; ortada damla cam
    c = math.pi / 2
    for a in (-1, 1):
        ring_block(st, arc_path(R + 0.05, c + a * (step / 2 - 0.014), c + a * (step / 2 - 0.05)), W * 1.12, D * 0.98, n=1)
    h = step / 2 - 0.006
    ring_block(st, arc_path(R + W * 0.56 + 0.2, c - h, c + h), 0.42, D * 1.02, n=4)
    ring_block(st, arc_path(R + W * 0.56 + 0.56, c - h * 1.14, c + h * 1.14), 0.3, D * 1.16, n=4)
    ring_block(st, arc_path(R + W * 0.56 + 0.98, c - h * 0.42, c + h * 0.42), 0.52, D * 0.6, n=2)
    drop_gem(gl, (0, 0, R - 0.1), 1.3, 1.6, 2.9)
    o = make('tas', st, [M('tas')], bevel=0.07, seg=1)
    make('pirinc', br, [M('pirinc', 0.35, 0.8)], bevel=0.03, seg=1)
    g = make('cam', gl, [M('cam')])
    weather(o)
    glass_tint(g, lambda p: 1 - math.atan2(max(p.z, 0), p.x) / math.pi)
    done(5000)


# ----------------------------------------------------------------------------- sivri kemer
def sivri():
    """Yüksek sivri taş kemer: silmeli ince kaburga, iç kenarına dizilmiş kesme cam baklavalar, tepede alem."""
    start((0.45, -1.0, 0.1), 2.3)
    C, R = 6.4, 20.6                  # yay merkezleri ±C; ayak |x| = R - C = 14.2
    apex = math.sqrt(R * R - C * C)   # ≈19.6
    aT = math.acos(C / R)
    st, br, gl = bmesh.new(), bmesh.new(), bmesh.new()
    for s in (1, -1):
        def path(R1, a0, a1, s=s):
            def f(u):
                a = a0 + (a1 - a0) * u
                n = V((s * math.cos(a), 0, math.sin(a)))
                return V((-s * C, 0, 0)) + n * R1, n
            return f
        plinth(st, s * (R - C + 0.1), 1.9, 2.7, 2.1)
        a0 = math.asin(2.0 / R)
        n = 9
        for i in range(n):            # ana kaburga: kama taşlar
            b0, b1 = a0 + (aT - a0) * i / n, a0 + (aT - a0) * (i + 1) / n
            t = i / n
            ring_block(st, path(R, b0 + 0.0012, b1 - 0.0012 if i < n - 1 else b1 + 0.012), 1.35 - 0.3 * t, 2.1 - 0.35 * t)
        ring_block(st, path(R + 0.86, a0, aT + 0.034), 0.34, 1.1, n=14)          # dış silme
        ring_block(br, path(R - 0.82, a0 + 0.02, aT - 0.06), 0.12, 0.7, n=14)    # pirinç iç silme
        m = 11
        g0, g1 = a0 + 0.05, aT - 0.1
        for i in range(m):            # iç kenarda baklava camlar
            b = g0 + (g1 - g0) * (i + 0.5) / m
            h = (g1 - g0) / m * 0.47
            gem(gl, path(R - 1.38, b - h, b + h), 0.98, 0.98, crown=((0, 0.06), (0.3, 0.72), (0.5, 1.0), (0.7, 0.72), (1, 0.06)))
        # payanda: dışta eğik taş
        slab(st, [(s * (R - C + 0.9), -1.5), (s * (R - C + 3.4), -1.5), (s * (R - C + 3.1), 1.5), (s * (R - C + 0.75), 7.2), (s * (R - C + 0.1), 7.2)], -0.62, 0.62)
    block(st, (0, 0, apex + 0.55), (1.9, 1.9, 0.5), 0, 0.12)
    block(st, (0, 0, apex + 1.05), (1.35, 1.35, 0.35), 0, 0.2)
    drop_gem(gl, (0, 0, apex + 2.7), 0.95, 2.5, 1.4, sides=6)
    drop_gem(gl, (0, 0, apex - 2.75), 1.15, 1.65, 2.6)
    o = make('tas', st, [M('tas')], bevel=0.055, seg=1)
    make('pirinc', br, [M('pirinc', 0.35, 0.8)])
    g = make('cam', gl, [M('cam')])
    weather(o)
    glass_tint(g, lambda p: min(1, max(0, 0.5 - p.x / 27)))
    done(6500)


# ----------------------------------------------------------------------------- dev mercek
def mercek():
    """Taş beşiğe oturmuş 11 m'lik fasetli mercek; pirinç çember, basamaklı kaide."""
    start((0.55, -1.0, 0.2), 2.4)
    R, cz = 5.4, 7.3
    st, br, gl = bmesh.new(), bmesh.new(), bmesh.new()
    n = 24
    for side in (-1, 1):
        rings = []
        for i, (r, y) in enumerate(((0.24, 1.42), (0.5, 1.12), (0.76, 0.66), (1.0, 0.2))):
            o = math.pi / n * (i % 2)
            rings.append([gl.verts.new((R * r * math.cos(o + 2 * math.pi * k / n), side * y, cz + R * r * math.sin(o + 2 * math.pi * k / n))) for k in range(n)])
        gl.faces.new(rings[0])
        for i, (A, B) in enumerate(zip(rings, rings[1:])):
            _facet(gl, A, B, i % 2 == 0)
    # pirinç çember (kapalı halka) ve perçin kelepçeler
    f = arc_path(R + 0.16, 0, 2 * math.pi, cz=cz)
    q = ((-0.2, -0.42), (0.18, -0.5), (0.34, 0.0), (0.18, 0.5), (-0.2, 0.42))
    vs = []
    for i in range(48):
        c, nn = f(i / 48)
        vs.append([br.verts.new(c + nn * a + V((0, b, 0))) for a, b in q])
    for i in range(48):
        A, B = vs[i], vs[(i + 1) % 48]
        for k in range(5):
            br.faces.new((A[k], A[(k + 1) % 5], B[(k + 1) % 5], B[k]))
    for i in range(12):
        a = 2 * math.pi * (i + 0.5) / 12
        ring_block(br, arc_path(R + 0.2, a - 0.035, a + 0.035, cz=cz), 0.62, 1.28, n=1)
    # beşik: merceği alttan saran iki çift hilal taş kol
    m = 12
    for y in (-1.15, 1.15):
        out, inn = [], []
        for i in range(-m, m + 1):
            a = -math.pi / 2 + 1.46 * i / m
            t = abs(i) / m
            ro = R + 0.9 + 2.2 * (1 - t) ** 1.2
            out.append((ro * math.cos(a), cz + ro * math.sin(a)))
            inn.append(((R + 0.62) * math.cos(a), cz + (R + 0.62) * math.sin(a)))
        loft(st, [[V((x0, y - 0.5, z0)), V((x1, y - 0.5, z1)), V((x1, y + 0.5, z1)), V((x0, y + 0.5, z0))] for (x0, z0), (x1, z1) in zip(inn, out)])
        for s in (-1, 1):
            a = -math.pi / 2 + s * 1.46
            block(st, ((R + 0.78) * math.cos(a), y, cz + (R + 0.78) * math.sin(a) - 0.1), (0.95, 1.2, 0.55), 0, 0.15)
    block(st, (0, 0, -1.4), (13.5, 7.2, 1.75))
    block(st, (0, 0, 0.36), (11.6, 5.7, 0.42))
    block(st, (0, 0, 0.79), (9.0, 4.4, 0.6), 0, 0.03)
    o = make('tas', st, [M('tas')], bevel=0.07)
    make('pirinc', br, [M('pirinc', 0.35, 0.8)])
    g = make('cam', gl, [M('cam')])
    weather(o)
    glass_tint(g, lambda p: min(1, math.hypot(p.x, p.z - cz) / R))
    done(7000)


# ----------------------------------------------------------------------------- prizma dikitler
def dikit():
    """Basamaklı taş sekide üç dev kesme cam dikit; pirinç bilezikli, farklı boy ve dönüşte."""
    start((0.6, -1.0, 0.15), 2.3)
    st, br, gl = bmesh.new(), bmesh.new(), bmesh.new()
    rnd = random.Random(4)

    def ngon(r, k, z, rot, cx=0.0, cy=0.0):
        return [V((cx + r * math.cos(rot + 2 * math.pi * i / k), cy + r * math.sin(rot + 2 * math.pi * i / k), z)) for i in range(k)]

    for r0, r1, z0, z1 in ((8.2, 8.2, -1.5, 0.35), (6.7, 6.6, 0.36, 0.85), (5.2, 5.0, 0.86, 1.35)):
        loft(st, [ngon(r0, 12, z0, 0.1), ngon(r1, 12, z1, 0.1)])
    for cx, cy, r, h, rot in ((-0.7, 0.7, 1.75, 19.5, 0.35), (2.5, -0.9, 1.2, 12.6, 1.1), (-2.7, -1.6, 0.95, 8.2, 2.0)):
        z0 = 1.36
        loft(st, [ngon(r * 1.5, 6, z0, rot, cx, cy), ngon(r * 1.42, 6, z0 + 0.7, rot, cx, cy)])
        loft(st, [ngon(r * 1.24, 6, z0 + 0.71, rot, cx, cy), ngon(r * 1.2, 6, z0 + 1.15, rot, cx, cy)])
        z1 = z0 + 1.1

        def sec(rr, z, ch=0.2):       # altıgen kesit, ayrıtları pahlı
            p = ngon(rr, 6, z, rot, cx, cy)
            out = []
            for i in range(6):
                out += [p[i].lerp(p[i - 1], ch * 0.5), p[i].lerp(p[(i + 1) % 6], ch * 0.5)]
            return out
        body = [sec(r, z1), sec(r * 0.93, z1 + (h - z1) * 0.45), sec(r * 0.82, z1 + (h - z1) * 0.84)]
        tip = V((cx + r * 0.16, cy - r * 0.1, h))
        base = body[-1]
        for k, dz in ((0.42, -(h - z1) * 0.055), (0.05, 0)):
            body.append([V((tip.x + (p.x - cx) * k, tip.y + (p.y - cy) * k, h + dz)) for p in base])
        loft(gl, body)
        for t in (0.3, 0.45):
            z = z1 + (h - z1) * t
            k = (1 - 0.156 * t) * r * 1.05
            loft(br, [ngon(k, 6, z, rot, cx, cy), ngon(k * 1.05, 6, z + 0.09, rot, cx, cy), ngon(k, 6, z + 0.18, rot, cx, cy)])
    for i in range(6):                # sekiden dökülmüş taşlar
        a = i * 1.05 + 0.3
        rr = 8.9 + rnd.random() * 1.2
        s = 0.5 + rnd.random() * 0.8
        x, y = rr * math.cos(a), rr * math.sin(a)
        loft(st, [ngon(s, 5, -0.6, a, x, y), ngon(s * 0.9, 5, s * 0.35, a, x, y), ngon(s * 0.5, 5, s * 0.6, a, x, y)])
    o = make('tas', st, [M('tas')], bevel=0.07)
    make('pirinc', br, [M('pirinc', 0.35, 0.8)])
    g = make('cam', gl, [M('cam')])
    weather(o, 3.0)
    glass_tint(g, lambda p: 1 - min(1, max(0, p.z / 20)))
    done(4000)

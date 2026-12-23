"""Zaman Vadisi ağaçları: akçaağaç (iki silüet, yakın/orta/uzak) ve huş öbeği (yakın/uzak).

Yaprak kütlesi top değil: gerçek dal iskeletinin uçlarına oturan yassı kümeler; her küme koyu bir çekirdek ve
üstünde tek tek katlanmış yapraklardan kabuktur. Yaprakların gölgelendirme normali kümeden dışarı bakar (yumuşak hacim).
Uzak sürümler aynı iskeletten daha az ve daha iri yaprakla üretilir (decimate yaprağı bozar).
"""
from zaman_ortak import *  # noqa: F401,F403
from zaman_ortak import V, TAU, Mesh, done, fbm, mixc, smooth, start, tint
import math
import random
from mathutils import noise


def _bark(o, white=False):
    def fn(p, n, slot):
        if slot == 'kabuk':
            k = 0.78 + 0.22 * noise.noise(V((p.x * 6, p.y * 6, p.z * 0.9)))
            m = smooth(0.1, 0.6, fbm(p, 0.7) + 0.7 * (1 - smooth(0, 1.8, p.z)))
            return mixc((k, k, k), (0.62, 0.78, 0.36), 0.55 * m)
        if slot == 'hus_kabuk':
            band = noise.noise(V((p.x * 2.2, p.y * 2.2, p.z * 7.5))) + 0.35 * noise.noise(V((p.x * 5, p.y * 5, p.z * 2.1)))
            d = smooth(0.18, 0.34, band)
            low = 1 - smooth(0.0, 1.3, p.z)
            return mixc((1.0, 0.98, 0.95), (0.12, 0.10, 0.09), min(1.0, max(d, low * 0.8)))
        return 1.0
    tint(o, fn)


def _canopy(m, clumps, rnd, n_leaf, size, mix, core_sub=1, inside=0.86, core=0.74):
    """clumps: [(merkez, r, (sx, sy, sz))]. mix: (kızıl, turuncu, altın) ağırlık kayması."""
    zmin = min(c.z - r * s[2] for c, r, s in clumps)
    zmax = max(c.z + r * s[2] for c, r, s in clumps)
    area = [r * r * (s[0] + s[2]) for c, r, s in clumps]
    tot = sum(area)
    mid = sum((c for c, _, _ in clumps), V()) / len(clumps)

    def hue(p, j=0.0):
        t = (p.z - zmin) / (zmax - zmin) * 0.75 + 0.8 * noise.noise(p * 0.33) + j + mix
        return 'yaprak_kizil' if t < 0.33 else 'yaprak_turuncu' if t < 0.72 else 'yaprak_altin'
    if core:                                                # taç içi: aynı renkte ama gölgeli, seyrek yerde boşluk görünmez
        m.tone = (0.56, 0.44, 0.38)
        for i, (c, r, s) in enumerate(clumps):
            m.ball(c, r * core, None, sub=core_sub, sc=s, amp=0.25, seed=i + 3, slot_fn=lambda n, q: hue(q))
        m.tone = 1.0
    for i, (c, r, s) in enumerate(clumps):
        n = int(n_leaf * area[i] / tot)
        k = 0
        for _ in range(n * 3):
            if k >= n:
                break
            z = rnd.uniform(-0.75, 1.0) if rnd.random() < 0.72 or s[2] > 1 else rnd.uniform(0.62, 1.0)   # yassı kümede üst yüz geniştir
            a = rnd.uniform(0, TAU)
            q = math.sqrt(1 - z * z)
            d = V((q * math.cos(a), q * math.sin(a), z))
            rr = r * (1 + 0.28 * noise.noise(d * 1.9 + V((i * 3.1, 0, 0)))) * rnd.uniform(0.84, 1.06)
            p = c + V((d.x * s[0], d.y * s[1], d.z * s[2])) * rr
            if any(j != i and ((p - c2).x / (r2 * s2[0])) ** 2 + ((p - c2).y / (r2 * s2[1])) ** 2 + ((p - c2).z / (r2 * s2[2])) ** 2 < inside ** 2
                   for j, (c2, r2, s2) in enumerate(clumps)):
                continue
            k += 1
            out = V((d.x / s[0], d.y / s[1], d.z / s[2])).normalized()
            shade = (out * 0.7 + (p - mid).normalized() * 0.4 + V((0, 0, 0.15))).normalized()
            jit = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * 0.75
            nn = (out + jit).normalized()
            down = V((out.x * 0.6, out.y * 0.6, -0.75)) + jit * 0.5
            slot = hue(p, rnd.uniform(-0.3, 0.3))
            tone = rnd.uniform(0.74, 1.0) * (0.72 + 0.28 * smooth(-0.6, 0.5, d.z))
            m.leaf(p, nn, down, size * rnd.uniform(0.75, 1.25), slot, tone, shade_n=shade)


def _limb(m, a, b, r0, r1, rnd, n=4, sides=6, bow=0.5):
    side = (V(b) - V(a)).cross(V((0, 0, 1)))
    side = side.normalized() if side.length > 1e-3 else V((1, 0, 0))
    pts = curve_pts(a, b, bow=side * rnd.uniform(-bow, bow) + V((0, 0, rnd.uniform(0.1, 0.5) * bow)), n=n)
    m.tube(pts, [r0 + (r1 - r0) * i / n for i in range(n + 1)], 'kabuk', sides=sides, caps=False)
    return pts


def akcaagac(kind='a', lod=0, seed=7):
    """a: geniş, yayvan taç (≈11 m). b: yüksek, katmanlı taç (≈14 m)."""
    start(view=(0.5, -1.0, 0.12), dist=2.3)
    rnd = random.Random(seed + (0 if kind == 'a' else 50))
    m = Mesh()
    sd = (12, 8, 5)[lod]
    if kind == 'a':
        H, r0 = 3.6, 0.62
        limbs = [(0.2, 3.4, 5.6), (1.5, 3.7, 6.6), (2.7, 3.3, 5.3), (3.8, 3.9, 6.4), (5.1, 3.5, 5.8), (0.9, 1.0, 8.6), (4.2, 1.3, 9.0)]
        flat, rad = 0.58, 1.75
    else:
        H, r0 = 4.4, 0.58
        limbs = [(0.0, 2.8, 6.2), (1.9, 3.0, 7.2), (3.7, 2.9, 6.6), (5.2, 2.5, 8.4), (0.9, 2.2, 9.6), (3.0, 1.9, 10.6), (2.0, 0.5, 12.4)]
        flat, rad = 0.62, 1.6
    lean = V((0.35, 0.2, 0))
    trunk = [V((0, 0, -0.9)), V((0, 0, 0)), V((0.02, 0, 0.45)), V((0.08, 0.02, 1.2)), V((0.2, 0.1, 2.3)), V((0, 0, H)) + lean]
    m.tube(trunk, [r0 * 2.0, r0 * 1.75, r0 * 1.25, r0, r0 * 0.88, r0 * 0.8], 'kabuk', sides=sd, caps=False,
           fn=lambda i, a, p: 1 + (0.22 * math.cos(5 * a + 0.7) * math.exp(-max(p.z, 0) / 0.7)) + 0.05 * math.sin(3 * a + p.z * 2.1))
    if lod == 0:                                            # yüzey kökleri
        for k in range(5):
            a = TAU * k / 5 - 0.14 + rnd.uniform(-0.15, 0.15)
            d = V((math.cos(a), math.sin(a), 0))
            m.tube(curve_pts(d * 0.6 + V((0, 0, 0.42)), d * rnd.uniform(1.8, 2.5) + V((0, 0, -0.35)), bow=(0, 0, 0.12), n=4),
                   [0.3, 0.25, 0.2, 0.15, 0.1], 'kabuk', sides=6, caps=False)
    top = trunk[-1]
    clumps = []
    for i, (a, R, z) in enumerate(limbs):
        a += rnd.uniform(-0.2, 0.2)
        d = V((math.cos(a), math.sin(a), 0))
        tip = d * R + V((0, 0, z)) + lean
        st = top - V((0, 0, rnd.uniform(0.0, 0.9)))
        pts = _limb(m, st, tip, r0 * 0.5, 0.1, rnd, n=(5, 3, 2)[lod], sides=(7, 5, 3)[lod], bow=0.6)
        s = rad * rnd.uniform(0.95, 1.2) * (0.88 if z > 9 else 1.0)
        clumps.append((tip + V((0, 0, 0.25)), s, (1.2, 1.2, flat)))
        # yan dal: kümeyi yelpaze gibi açar
        for sgn in ((-1, 1) if R > 1.6 else (1,)):
            e = V((-d.y, d.x, 0)) * sgn
            b = pts[len(pts) // 2 + (1 if len(pts) > 3 else 0)]
            t2 = b + d * rnd.uniform(0.3, 1.1) + e * rnd.uniform(1.3, 2.0) + V((0, 0, rnd.uniform(0.5, 1.5)))
            if lod < 2:
                _limb(m, b, t2, r0 * 0.24, 0.05, rnd, n=3, sides=(5, 4)[lod], bow=0.3)
            clumps.append((t2, rad * rnd.uniform(0.66, 0.86), (1.15, 1.15, flat)))
    if lod == 2:
        clumps = [c for i, c in enumerate(clumps) if i % 3 != 2]
        clumps = [(c, r * 1.15, s) for c, r, s in clumps]
    nl, sz = ((2450, 0.53), (1450, 0.70), (430, 1.2))[lod]
    _canopy(m, clumps, rnd, nl, sz, 0.02 if kind == 'a' else 0.12, core_sub=(2, 1, 1)[lod], core=(0.62, 0.62, 0.64)[lod])
    m.mark('akcaagac')
    o = m.obj('akcaagac')
    _bark(o)
    done(o, 9500, ao_dist=1.6, strength=0.62)


def hus(lod=0, seed=21):
    """Üç gövdeli huş öbeği (≈12 m): beyaz kabuk, koyu yarıklar, sarkan ince dallarda altın yapraklar."""
    start(view=(0.5, -1.0, 0.1), dist=2.3)
    rnd = random.Random(seed)
    m = Mesh()
    clumps = []
    stems = [((0.0, 0.0), 12.0, (0.5, 0.2)), ((0.75, 0.35), 10.2, (1.7, -0.5)), ((-0.6, 0.4), 9.0, (-1.6, 0.7))]
    for si, ((x, y), H, (lx, ly)) in enumerate(stems):
        n = (10, 5, 3)[lod]
        pts = [V((x + lx * (i / n) ** 1.6, y + ly * (i / n) ** 1.6, -0.6 + (H + 0.6) * i / n)) for i in range(n + 1)]
        m.tube(pts, [0.21 * (1 - 0.85 * i / n) + (0.09 if i == 0 else 0) for i in range(n + 1)], 'hus_kabuk', sides=(9, 6, 4)[lod], caps=False)
        for _ in range((26, 12, 0)[lod]):                     # kabuktaki yatay koyu yarıklar
            t = rnd.uniform(0.0, 1.0) ** 1.3 * 0.72 + 0.06
            c = pts[0].lerp(pts[-1], t)
            c.x, c.y = x + lx * t ** 1.6, y + ly * t ** 1.6
            rr = 0.21 * (1 - 0.85 * t) + 0.012
            a, w, h = rnd.uniform(0, TAU), rnd.uniform(0.35, 0.95), rnd.uniform(0.02, 0.06) * (1.0, 1.5, 1)[lod]
            row = [[m.v(c + V((math.cos(a + w * u) * rr, math.sin(a + w * u) * rr, h * (1 - abs(u)) * s))) for u in (-1, 0, 1)] for s in (-1, 1)]
            for k in range(2):
                m.f((row[0][k], row[0][k + 1], row[1][k + 1], row[1][k]), 'murekkep')
        nb = (9, 7, 4)[lod]
        for b in range(nb):
            t = 0.36 + 0.6 * b / (nb - 1)
            q = pts[0].lerp(pts[-1], t)
            q.x, q.y = x + lx * t ** 1.6, y + ly * t ** 1.6
            a = b * 2.4 + si * 1.3 + rnd.uniform(-0.3, 0.3)
            d = V((math.cos(a), math.sin(a), 0))
            L = (2.2 - 1.5 * abs(t - 0.45)) * rnd.uniform(0.8, 1.1)
            tip = q + d * L + V((0, 0, 0.6 * L))
            if lod < 2:
                m.tube([q, q + d * L * 0.5 + V((0, 0, L * 0.45)), tip], [0.06, 0.04, 0.02], 'kabuk', sides=4, caps=False)
            r = (1.05 - 0.45 * t) * rnd.uniform(0.9, 1.15) * (1.0, 1.05, 1.35)[lod]
            clumps.append((tip - V((0, 0, 0.35)), r, (0.85, 0.85, 1.2)))
        clumps.append((pts[-1] + V((0, 0, -0.1)), 0.6 * (1, 1.05, 1.5)[lod], (0.8, 0.8, 1.35)))
    nl, sz = ((1350, 0.40), (620, 0.58), (230, 1.0))[lod]
    _canopy(m, clumps, rnd, nl, sz, 0.62, core_sub=1, inside=0.7, core=(0, 0, 0.6)[lod])
    m.mark('hus')
    o = m.obj('hus')
    _bark(o)
    done(o, 6500, ao_dist=1.2, strength=0.5)


def cali(seed=33):
    """Alçak kızıl çalı öbeği (≈1,6 m): birbirine sokulan yaprak kümeleri, aralarından çıkan ince dallar."""
    start(view=(0.5, -1.0, 0.35), dist=2.3)
    rnd = random.Random(seed)
    m = Mesh()
    clumps = [(V((0, 0, 0.62)), 0.78, (1.15, 1.05, 0.95)), (V((0.95, 0.25, 0.42)), 0.58, (1.1, 1.1, 0.9)), (V((-0.85, 0.4, 0.45)), 0.6, (1.1, 1.0, 0.95)),
              (V((-0.3, -0.75, 0.32)), 0.46, (1.2, 1.0, 0.85))]
    _canopy(m, clumps, rnd, 150, 0.34, 0.0, core_sub=1, core=0.8)
    for k in range(6):
        a = TAU * k / 6 + rnd.uniform(-0.3, 0.3)
        d = V((math.cos(a), math.sin(a), 0))
        b = d * 0.4 + V((0, 0, 0.6))
        t = b + d * rnd.uniform(0.3, 0.6) + V((0, 0, rnd.uniform(0.7, 1.0)))
        m.tube([b, t], [0.025, 0.012], 'kabuk', sides=3, caps=False)
        m.leaf(t, d + V((0, 0, 0.4)), V((d.x, d.y, -0.4)), 0.26, 'yaprak_turuncu', 0.95)
        m.leaf(b.lerp(t, 0.6), V((-d.y, d.x, 0.5)), V((d.y, -d.x, -0.2)), 0.24, 'yaprak_kizil', 0.95)
    m.mark('cali')
    done(m.obj('cali'), 520, ao_dist=0.5, strength=0.55)

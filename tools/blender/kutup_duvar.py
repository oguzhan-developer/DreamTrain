"""Salon duvarının 15 m'lik modülleri: iki katlı kitaplık (raf_a, raf_b), pencere, geçit ve bunların sade uzak halleri.
Hepsinde asma kat (z = 7.7…8), korkuluk, kornişler ve kenar ayakları aynı hizadadır: yan yana dizilince kesintisiz duvar olur.
"""
import math

from kutup_ortak import (EMISSIVE, GILT, PI, TAU, UP, Kit, LEATHER, Shelf, V, Matrix, capital, cmul, done, fluted_pilaster,
                         random, smooth, start)

W = 7.5          # yarım modül
PW = 0.62        # kenar ayağının yarım genişliği (komşu modülle birleşip tam ayak olur)
G0, G1 = 7.62, 8.0   # asma kat döşemesi
TOP = 16.0
DEP = 1.25


def plinth(k, x0, x1, lod=0):
    k.molding(x0, x1, [(-0.16, -0.95), (-0.16, 0.5), (-0.1, 0.58), (-0.1, 0.66), (0.0, 0.74), (0.12, 0.8)], 'ceviz', 0.8)
    if lod:
        return
    k.molding(x0, x1, [(-0.17, 0.5), (-0.2, 0.52), (-0.2, 0.57), (-0.12, 0.6)], 'yaldiz', ends='')
    n = max(1, round((x1 - x0) / 1.55))
    for i in range(n):                            # kabartma pano
        a, b = x0 + (x1 - x0) * i / n + 0.14, x0 + (x1 - x0) * (i + 1) / n - 0.14
        panel(k, a, b, -0.62, 0.36, -0.16)


def panel(k, a, b, z0, z1, y, mat='ceviz', d=0.05, m=0.12):
    """Çerçeveli kabartma pano (y düzleminden öne d kadar)."""
    k.group += 1
    o = [(a, y, z0), (b, y, z0), (b, y, z1), (a, y, z1)]
    p = [(a + m * 0.4, y - d, z0 + m * 0.4), (b - m * 0.4, y - d, z0 + m * 0.4), (b - m * 0.4, y - d, z1 - m * 0.4), (a + m * 0.4, y - d, z1 - m * 0.4)]
    q = [(a + m, y - d * 0.2, z0 + m), (b - m, y - d * 0.2, z0 + m), (b - m, y - d * 0.2, z1 - m), (a + m, y - d * 0.2, z1 - m)]
    for A, B, c in ((o, p, 0.95), (p, q, 0.6)):
        for i in range(4):
            j = (i + 1) % 4
            k.face([A[i], A[j], B[j], B[i]], mat, c, out=(0, -1, 0))
    k.face(q, mat, 0.82, out=(0, -1, 0))


def cornice(k, x0, x1, lod=0):
    """Üst saçak: yaldız ince silme, dişler, çıkıntılı taç."""
    k.molding(x0, x1, [(0.05, 14.55), (-0.08, 14.6), (-0.08, 14.72), (0.0, 14.76)], 'yaldiz')
    k.molding(x0, x1, [(0.0, 14.76), (0.0, 15.3)], 'ceviz', 0.9)
    k.molding(x0, x1, [(0.0, 15.3), (-0.12, 15.34), (-0.12, 15.5), (-0.4, 15.62), (-0.52, 15.66), (-0.52, 15.84), (-0.6, 15.94), (-0.6, TOP), (DEP, TOP)], 'ceviz')
    k.molding(x0, x1, [(-0.525, 15.68), (-0.56, 15.72), (-0.56, 15.78), (-0.525, 15.82)], 'yaldiz', ends='')
    if lod:
        return
    n = round((x1 - x0) / 0.5)
    for i in range(n):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        k.box(x - 0.13, x + 0.13, -0.34, -0.1, 15.36, 15.6, 'ceviz', 0.95, 'flrd')


def garland(k, xa, xb, z, y, sag=0.22):
    """Frizde yaldız çelenk."""
    n = 6
    pts = [(xa + (xb - xa) * i / n, y, z - sag * 4 * (i / n) * (1 - i / n)) for i in range(n + 1)]
    k.tube(pts, [0.03, 0.05, 0.065, 0.075, 0.065, 0.05, 0.03], 'yaldiz', 0.95, sides=5)


def console(k, x, z1, d=1.3, h=1.0, w=0.24, mat='ceviz'):
    """Asma katı taşıyan S kıvrımlı konsol."""
    prof = [(0.0, z1 - h), (-0.10, z1 - h * 0.98), (-0.2, z1 - h * 0.86), (-0.2, z1 - h * 0.7), (-0.3, z1 - h * 0.5), (-0.62, z1 - h * 0.34),
            (-d * 0.8, z1 - h * 0.3), (-d, z1 - h * 0.18), (-d, z1)]
    k.group += 1
    for (ya, za), (yb, zb) in zip(prof, prof[1:]):
        k.face([(x - w / 2, ya, za), (x + w / 2, ya, za), (x + w / 2, yb, zb), (x - w / 2, yb, zb)], mat, 1.0, out=(0, -(zb - za) - 0.01, (yb - ya) - 0.01))
    for sx in (-1, 1):
        k.group += 1
        for (ya, za), (yb, zb) in zip(prof, prof[1:]):
            k.face([(x + sx * w / 2, ya, za), (x + sx * w / 2, yb, zb), (x + sx * w / 2, yb, z1), (x + sx * w / 2, ya, z1)], mat, 0.85, out=(sx, 0, 0))
    k.lathe((x - w / 2 - 0.02, -d + 0.13, z1 - h * 0.17), [(0.13, 0), (0.13, w + 0.04)], 'yaldiz', 0.9, sides=8, cap0=True, cap1=True, rot=Matrix.Rotation(PI / 2, 3, 'Y'))


def gallery(k, x0, x1, lod=0, y=-1.45):
    """Asma kat: silmeli döşeme, alt pano, konsollar, dövme demir korkuluk."""
    k.molding(x0, x1, [(0.3, G0 - 0.02), (y + 0.22, G0 - 0.02), (y + 0.16, G0 + 0.06), (y, G0 + 0.14), (y, G1 - 0.06), (y - 0.05, G1 - 0.05), (y - 0.05, G1), (0.4, G1)],
              lambda i: 'yaldiz' if i == 4 else 'ceviz')
    zt = G1 + 1.12
    if lod:
        k.box(x0, x1, y + 0.02, y + 0.1, zt - 0.08, zt, 'demir', faces='ft')
        k.box(x0, x1, y + 0.03, y + 0.08, G1 + 0.1, G1 + 0.15, 'demir', faces='f')
        n = round((x1 - x0) / 0.75)
        for i in range(n):
            x = x0 + (i + 0.5) * (x1 - x0) / n
            k.box(x - 0.04, x + 0.04, y + 0.04, y + 0.08, G1, zt, 'demir', faces='f')
        return
    k.tube([(x0, y + 0.06, zt), (x1, y + 0.06, zt)], 0.055, 'yaldiz', sides=6)
    k.box(x0, x1, y + 0.04, y + 0.08, zt - 0.16, zt - 0.12, 'demir', faces='fbd')
    k.box(x0, x1, y + 0.04, y + 0.08, G1 + 0.1, G1 + 0.14, 'demir', faces='fbt')
    n = round((x1 - x0) / 1.5)
    s = (x1 - x0) / n
    yc = y + 0.06
    for i in range(n):
        a = x0 + i * s
        k.box(a + s / 2 - 0.035, a + s / 2 + 0.035, yc - 0.035, yc + 0.035, G1, zt, 'demir', faces='fblr')
        k.lathe((a + s / 2, yc, zt), [(0.05, 0.02), (0.085, 0.1), (0.05, 0.19), (0.0, 0.21)], 'yaldiz', sides=6)
        for q in (0.125, 0.375, 0.625, 0.875):
            xx = a + s * q
            k.box(xx - 0.016, xx + 0.016, yc - 0.016, yc + 0.016, G1 + 0.14, zt - 0.16, 'demir', faces='fblr')
        for q, r in ((0.25, 0.15), (0.75, 0.15)):   # çember motifleri
            k.ring((a + s * q, yc, G1 + 0.62), r, 0.018, 'demir', seg=10, sides=3)
            k.lathe((a + s * q, yc + 0.03, G1 + 0.62), [(0.0, 0.0), (0.05, 0.01), (0.04, 0.05), (0, 0.06)], 'yaldiz', sides=6, rot=Matrix.Rotation(PI / 2, 3, 'X'))


def edge_pilasters(k, lod=0):
    for a, b, out in ((-W, -W + PW, 'r'), (W - PW, W, 'l')):
        side = 'lr'
        k.box(a, b, -0.3, DEP, -0.95, 0.9, 'ceviz', 0.85, 'flrt')
        k.molding(a, b, [(-0.3, 0.9), (-0.3, 0.98), (-0.2, 1.08)], 'yaldiz', ends='')
        fluted_pilaster(k, a, b, -0.18, DEP, 0.98, 6.75, sides=side, flutes=2, lod=lod)
        k.box(a, b, -0.18, DEP, 6.75, 7.62, 'ceviz', faces='lr')
        capital(k, a, b, -0.18, 6.75, 0.86, lod=lod)
        fluted_pilaster(k, a, b, -0.12, DEP, 8.0, 13.7, sides=side, flutes=2, lod=lod)
        k.box(a, b, -0.12, DEP, 13.7, 14.6, 'ceviz', faces='lr')
        capital(k, a, b, -0.12, 13.7, 0.86, lod=lod)


def case(k, xs, z0, z1, rows, seed, lod=0, tier=0, skip=()):
    """xs: göz sınırları; z0..z1 arası rows sıra raf. Raf ağzı y=0.1, kitap arkası y=0.95. skip: boş bırakılan (göz, sıra)."""
    sh = Shelf(k, seed)
    H = (z1 - z0) / rows
    U = 0.13
    k.face([(xs[0], 0.96, z0), (xs[-1], 0.96, z0), (xs[-1], 0.96, z1), (xs[0], 0.96, z1)], 'ceviz_koyu', 0.7, out=(0, -1, 0))
    k.face([(xs[0], 0.0, z1), (xs[-1], 0.0, z1), (xs[-1], 0.97, z1), (xs[0], 0.97, z1)], 'ceviz_koyu', 0.6, out=(0, 0, -1))   # tavan tahtası
    for i, x in enumerate(xs):
        if 0 < i < len(xs) - 1:
            if lod:
                k.box(x - U, x + U, 0.0, 0.95, z0, z1, 'ceviz', faces='flr')
            else:
                fluted_pilaster(k, x - U, x + U, 0.0, 0.95, z0, z1, flutes=1)
                k.box(x - U - 0.03, x + U + 0.03, -0.06, 0.1, z1 - 0.5, z1 - 0.38, 'yaldiz', faces='flrtd')
    for s in range(len(xs) - 1):
        a = xs[s] + (U if s else 0)
        b = xs[s + 1] - (U if s < len(xs) - 2 else 0)
        for r in range(rows):
            z = z0 + r * H
            if (s, r) in skip:
                continue
            if r or tier == 0:
                if lod:
                    k.face([(a, 0.1, z - 0.08), (b, 0.1, z - 0.08), (b, 0.1, z), (a, 0.1, z)], 'ceviz', 1.0, out=(0, -1, 0))
                else:
                    k.box(a, b, 0.08, 0.95, z - 0.09, z, 'ceviz', faces='ftd')
            low = z < 5.2
            sh.row(a, b, z, H - 0.09, detail=0 if lod else 2 if tier == 0 and z < 6.2 else 1, top=low and not lod, wide=1.0 if tier == 0 else 1.18)
        if not lod:   # göz tepesinde basık kemerli alınlık
            n = 8
            cx, hw = (a + b) / 2, (b - a) / 2
            k.group += 1
            for i in range(n):
                u0, u1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n
                f = lambda u: z1 - 0.12 - 0.36 * (1 - math.sqrt(max(0, 1 - u * u * 0.96)))
                k.face([(cx + u0 * hw, 0.03, f(u0)), (cx + u1 * hw, 0.03, f(u1)), (cx + u1 * hw, 0.03, z1 + 0.02), (cx + u0 * hw, 0.03, z1 + 0.02)], 'ceviz', 1.0, out=(0, -1, 0))
                k.face([(cx + u0 * hw, 0.03, f(u0)), (cx + u1 * hw, 0.03, f(u1)), (cx + u1 * hw, 0.2, f(u1)), (cx + u0 * hw, 0.2, f(u0))], 'yaldiz', 0.9, out=(0, 0, -1))
            k.lathe((cx, 0.04, z1 - 0.2), [(0.2, 0.0), (0.19, 0.06), (0.1, 0.09), (0.06, 0.14), (0, 0.16)], 'yaldiz', sides=10, rot=Matrix.Rotation(PI / 2, 3, 'X'))


def frame_common(k, lod):
    edge_pilasters(k, lod)
    gallery(k, -W, W, lod)
    cornice(k, -W, W, lod)


def mid_entab(k, x0, x1, lod=0):
    """Alt kitaplığın üst silmesi (asma katın altı)."""
    k.molding(x0, x1, [(0.03, 7.1), (0.03, 7.3), (-0.07, 7.36), (-0.07, 7.62)], 'ceviz')
    k.molding(x0, x1, [(0.03, 7.24), (-0.04, 7.27), (-0.04, 7.32), (0.0, 7.36)], 'yaldiz', ends='')
    k.box(x0, x1, 0.02, 1.0, 7.98, 8.06, 'ceviz', faces='f')


def raf(variant='a', lod=0):
    start(dist=2.2)
    k = Kit()
    e = W - PW
    xs = [-e, -e / 3, e / 3, e]
    frame_common(k, lod)
    k.mark('cerceve')
    plinth(k, -e, e, lod)
    skip = {(1, 0), (1, 1)} if variant == 'b' else ()
    case(k, xs, 0.8, 7.1, 6, 11 if variant == 'a' else 29, lod, 0, skip)
    k.mark('alt kitaplar')
    mid_entab(k, -e, e, lod)
    case(k, xs, 8.06, 14.55, 6, 47 if variant == 'a' else 71, lod, 1)
    k.mark('ust kitaplar')
    if not lod:
        for x in (xs[1], xs[2]):
            console(k, x, G0)
        for i in range(3):
            c = (xs[i] + xs[i + 1]) / 2
            garland(k, c - 1.6, c, 15.2, -0.05)
            garland(k, c, c + 1.6, 15.2, -0.05)
    if variant == 'b':
        drawers(k, xs[1] + 0.13, xs[2] - 0.13, lod)
        clock_face(k, (0, -0.42, 11.9), 1.55, lod)
        ladder(k, (xs[2] + xs[3]) / 2 + 0.4, lod)
    done(k, 'raf', 16000 if not lod else 3200, ao_dist=1.1)


def drawers(k, x0, x1, lod):
    """Kart çekmeceleri: orta gözün alt iki sırası."""
    z0, z1 = 0.8, 2.82
    k.box(x0, x1, 0.02, 0.95, z0, z1, 'ceviz', faces='ft')
    if lod:
        return
    nx, nz = 6, 4
    for i in range(nx):
        for j in range(nz):
            a = x0 + 0.08 + (x1 - x0 - 0.16) * i / nx
            b = x0 + 0.08 + (x1 - x0 - 0.16) * (i + 1) / nx
            c = z0 + 0.06 + (z1 - z0 - 0.1) * j / nz
            d = z0 + 0.06 + (z1 - z0 - 0.1) * (j + 1) / nz
            yy = -0.03 if (i * 7 + j * 5) % 11 else -0.3       # biri açık kalmış
            k.box(a + 0.03, b - 0.03, yy, 0.03, c + 0.03, d - 0.03, 'mese', 0.62 + 0.12 * ((i * 3 + j) % 3), 'flrtd')
            k.lathe(((a + b) / 2, yy, (c + d) / 2 - 0.02), [(0.045, 0), (0.05, 0.03), (0.0, 0.05)], 'yaldiz', sides=6, rot=Matrix.Rotation(PI / 2, 3, 'X'))


def hand(k, c, ang, ln, w, y):
    """Akrep/yelkovan: yaprak uçlu ibre; ang saat yönünde, tepe 0."""
    d, s = V((math.sin(ang), 0, math.cos(ang))), V((math.cos(ang), 0, -math.sin(ang)))
    c = V(c) + V((0, y, 0))
    k.group += 1
    k.face([c - s * w * 0.5 - d * ln * 0.18, c + s * w * 0.5 - d * ln * 0.18, c + s * w * 0.35 + d * ln * 0.6, c - s * w * 0.35 + d * ln * 0.6], 'demir', 0.8, out=(0, -1, 0))
    k.face([c - s * w * 1.3 + d * ln * 0.66, c + d * ln * 0.55, c + s * w * 1.3 + d * ln * 0.66, c + d * ln], 'demir', 0.8, out=(0, -1, 0))


FROZEN = (10 + 8 / 60) / 12 * TAU, 8 / 60 * TAU      # bütün saatler 10.08'de durmuş


def clock_face(k, c, R, lod=0, slot='kagit'):
    """Duvar saati: kademeli yaldız çerçeve, ışınlı taç, yazısız kadran (dakika çubukları)."""
    c = V(c)
    rx = Matrix.Rotation(PI / 2, 3, 'X')
    sd = 14 if lod else 32
    k.lathe(c + V((0, 0.42, 0)), [(R * 1.22, 0), (R * 1.22, 0.2), (R * 1.12, 0.3), (R * 1.02, 0.34)], 'ceviz', sides=sd, rot=rx)
    k.lathe(c + V((0, 0.42, 0)), [(R * 1.03, 0.32), (R * 1.0, 0.42), (R * 0.94, 0.42), (R * 0.9, 0.34)], 'yaldiz', sides=sd, rot=rx)
    k.lathe(c + V((0, 0.42, 0)), [(R * 0.92, 0.335), (R * 0.55, 0.345), (0.0, 0.345)], slot, lambda p: 1.0 if slot in EMISSIVE else 0.78 + 0.22 * smooth(R, R * 0.4, (p - c).length), sides=sd, rot=rx)
    y = 0.42 - 0.36
    hand(k, c, FROZEN[0], R * 0.52, R * 0.075, y - 0.02)
    hand(k, c, FROZEN[1], R * 0.8, R * 0.05, y - 0.04)
    if lod:
        return
    k.lathe(c + V((0, y - 0.02, 0)), [(R * 0.08, 0), (R * 0.07, 0.05), (0, 0.06)], 'yaldiz', sides=8, rot=rx)
    for i in range(12):
        a = TAU * i / 12
        d, s = V((math.sin(a), 0, math.cos(a))), V((math.cos(a), 0, -math.sin(a)))
        w = R * (0.05 if i % 3 == 0 else 0.028)
        r0, r1 = R * (0.68 if i % 3 == 0 else 0.74), R * 0.86
        q = c + V((0, y + 0.005, 0))
        k.face([q + d * r0 - s * w, q + d * r0 + s * w, q + d * r1 + s * w, q + d * r1 - s * w], 'ceviz_koyu', 0.7, out=(0, -1, 0))
        # çerçevede ışınlar
        for da, ln in ((0, 1.62), (TAU / 24, 1.42)):
            a2 = a + da
            d2, s2 = V((math.sin(a2), 0, math.cos(a2))), V((math.cos(a2), 0, -math.sin(a2)))
            b = c + V((0, 0.3, 0))
            k.face([b + d2 * R * 1.15 - s2 * R * 0.1, b + d2 * R * 1.15 + V((0, -0.1, 0)), b + d2 * R * ln], 'yaldiz', 0.8, out=(0, -1, 0))
            k.face([b + d2 * R * 1.15 + V((0, -0.1, 0)), b + d2 * R * 1.15 + s2 * R * 0.1, b + d2 * R * ln], 'yaldiz', 1.0, out=(0, -1, 0))


def ladder(k, x, lod):
    """Pirinç raya asılı tekerlekli merdiven."""
    top, foot = V((x, -0.32, 6.9)), V((x, -1.55, 0.12))
    hw = 0.38
    k.tube([(x - 3.0 if not lod else x - 2.4, -0.22, 6.95), (W - PW, -0.22, 6.95)], 0.05, 'yaldiz', sides=4 if lod else 6)
    for s in (-1, 1):
        a, b = foot + V((s * (hw + 0.06), 0, 0)), top + V((s * hw, 0, 0.35))
        k.tube([a, b], 0.055, 'mese', 1.0, sides=4, cap1=True, phase=PI / 4)
        if not lod:
            k.lathe(a + V((-0.04, 0, -0.02)), [(0.13, 0), (0.13, 0.08)], 'demir', sides=10, cap0=True, cap1=True, rot=Matrix.Rotation(PI / 2, 3, 'Y'))
            k.tube([top + V((s * hw, 0, 0.1)), (x + s * hw, -0.36, 7.08), (x + s * hw, -0.22, 7.06), (x + s * hw, -0.14, 6.94)], 0.03, 'yaldiz', sides=4)
    if lod:
        return
    n = 15
    for i in range(1, n):
        p = foot.lerp(top, i / n)
        k.box(x - hw - 0.03, x + hw + 0.03, p.y - 0.09, p.y + 0.09, p.z - 0.022, p.z + 0.022, 'mese', 0.95, 'fbtd')


# ----------------------------------------------------------------------------- pencere modülü
WX, WZ0, WZ1 = 2.7, 1.7, 10.9       # pencere yarım genişliği, denizlik, kemer başlangıcı


def _arch(hw, z0, zs, n=10):
    """Kemerli açıklığın çevresi (sol dipten sağ dibe)."""
    return [(-hw, z0)] + [(-hw * math.cos(PI * i / n), zs + hw * math.sin(PI * i / n)) for i in range(n + 1)] + [(hw, z0)]


def wall_with_arch(k, x0, x1, z0, z1, hw, zb, zs, y, mat, n=10, col=1.0):
    """Ortasında kemerli açıklık olan düz duvar yüzeyi."""
    f = (0, -1, 0)
    k.group += 1
    m = 1 if n < 8 else 6
    zz = [z0 + (zs - z0) * i / m for i in range(m + 1)]
    for za, zb0 in zip(zz, zz[1:]):
        for a, b in ((x0, -hw), (hw, x1)):
            c = (a + b) / 2
            for u, v in ((a, c), (c, b)) if m > 1 else ((a, b),):
                k.face([(u, y, za), (v, y, za), (v, y, zb0), (u, y, zb0)], mat, col, out=f)
    if zb > z0:
        k.face([(-hw, y, z0), (hw, y, z0), (hw, y, zb), (-hw, y, zb)], mat, col, out=f)
    P = [(-hw * math.cos(PI * i / n), zs + hw * math.sin(PI * i / n)) for i in range(n + 1)]
    for (xa, za), (xb, zb2) in zip(P, P[1:]):
        k.face([(xa, y, za), (xb, y, zb2), (xb, y, z1), (xa, y, z1)], mat, col, out=f)
    k.face([(x0, y, zs), (-hw, y, zs), (-hw, y, z1), (x0, y, z1)], mat, col, out=f)
    k.face([(hw, y, zs), (x1, y, zs), (x1, y, z1), (hw, y, z1)], mat, col, out=f)


def arch_band(k, hw, z0, zs, prof, mat, col=1.0, n=10):
    """Açıklığın çevresinde dönen silme. prof: [(dışa, y)…]."""
    k.group += 1
    rows = []
    legs = [z0] if n < 8 else [z0 + (zs - z0) * i / 4 for i in range(4)]
    for d, y in prof:
        rows.append([(-(hw + d), y, z) for z in legs] + [(-(hw + d) * math.cos(PI * i / n), y, zs + (hw + d) * math.sin(PI * i / n)) for i in range(n + 1)] + [((hw + d), y, z) for z in legs[::-1]])
    mf = mat if callable(mat) else (lambda i: mat)
    for i in range(len(prof) - 1):
        (da, ya), (db, yb) = prof[i], prof[i + 1]
        for j in range(len(rows[0]) - 1):
            q = [V(rows[i][j]), V(rows[i][j + 1]), V(rows[i + 1][j + 1]), V(rows[i + 1][j])]
            m = sum(q, V()) / 4
            rad = V((m.x, 0, max(0, m.z - zs))).normalized()
            nrm = V((0, -(db - da), 0)) + rad * (yb - ya)     # soldan sağa: dışa açılan yüz öne bakar
            k.face(q, mf(i), col, out=nrm if nrm.length > 1e-6 else (0, -1, 0))


def pencere(lod=0):
    start(dist=2.2)
    k = Kit()
    e = W - PW
    n = 6 if lod else 14
    frame_common(k, lod)
    sx = 3.75                               # pencere bölümü ile yan kitaplık sınırı
    for a, b, seed in ((-e, -sx, 5), (sx, e, 6)):
        plinth(k, a, b, lod)
        case(k, [a, b], 0.8, 7.1, 6, seed, lod, 0)
        mid_entab(k, a, b, lod)
        case(k, [a, b], 8.06, 14.55, 6, seed + 40, lod, 1)
        q = -sx if a < 0 else sx              # pencere tarafındaki dikme
        k.box(q - 0.12, q + 0.12, -0.08, 1.0, 0.8, 14.6, 'ceviz', faces='flr')
    # taş söve ve derin pencere boşluğu
    wall_with_arch(k, -sx, sx, -0.95, 14.6, WX, WZ0, WZ1, -0.02, 'tas', n, 0.95)
    arch_band(k, WX, WZ0, WZ1, [(0.0, 1.1), (0.0, -0.02)], 'tas', 0.9, n)
    arch_band(k, WX, WZ0, WZ1, [(0.05, -0.02), (0.1, -0.12), (0.3, -0.12), (0.36, -0.06), (0.42, -0.06), (0.46, -0.02)] if not lod else [(0.05, -0.02), (0.1, -0.12), (0.4, -0.1), (0.46, -0.02)],
              lambda i: 'yaldiz' if i in (3, 4) and not lod else 'tas', 1.0, n)
    k.box(-WX - 0.5, WX + 0.5, -0.3, 1.1, WZ0 - 0.2, WZ0, 'tas', faces='flrtd')
    # cam: ufka doğru açılan gün ışığı (alt koyu, üst parlak)
    P = [(-WX * math.cos(PI * i / n), WZ1 + WX * math.sin(PI * i / n)) for i in range(n + 1)]
    lum = lambda p: 0.62 + 0.38 * smooth(1.5, 11.0, p.z) * (1 - 0.25 * abs(p.x) / WX)
    k.group += 1
    yg = 1.08
    for z0, z1 in ((WZ0, 5.0), (5.0, 8.0), (8.0, WZ1)):
        k.face([(-WX, yg, z0), (WX, yg, z0), (WX, yg, z1), (-WX, yg, z1)], 'cam', lum, out=(0, -1, 0))
    for (xa, za), (xb, zb) in zip(P, P[1:]):
        k.face([(xa, yg, za), (xb, yg, zb), (0, yg, WZ1)], 'cam', lum, out=(0, -1, 0))
    # kayıtlar
    bar = lambda x0, x1, z0, z1, w=0: k.box(x0, x1, yg - 0.14, yg, z0, z1, 'demir', faces='flrtd' if not lod else 'f')
    for x in (-WX / 3, WX / 3):
        bar(x - 0.07, x + 0.07, WZ0, WZ1 + (0 if lod else 2.4))
    for z in ((4.0, 8.6, WZ1) if lod else (2.85, 4.0, 5.15, 6.3, 7.45, 8.6, 9.75, WZ1)):
        t = 0.09 if z == WZ1 or z == 6.3 else 0.035
        bar(-WX, WX, z - t, z + t)
    if not lod:
        for x in (-WX * 2 / 3, 0, WX * 2 / 3):
            bar(x - 0.03, x + 0.03, WZ0, WZ1)
        k.ring((0, yg - 0.08, WZ1 + 0.02), WX * 0.55, 0.07, 'demir', seg=12, sides=4, a0=0, a1=PI)
        for a in (PI / 6, PI / 3, PI / 2, PI * 2 / 3, PI * 5 / 6):
            d = V((math.cos(a), 0, math.sin(a)))
            k.tube([V((0, yg - 0.07, WZ1)) + d * WX * 0.55, V((0, yg - 0.07, WZ1)) + d * WX], 0.04, 'demir', sides=4)
        # kilit taşı ve kıvrımlar
        k.loft([[(-0.3, -0.05, WZ1 + WX - 0.1), (0.3, -0.05, WZ1 + WX - 0.1), (0.3, -0.3, WZ1 + WX - 0.05), (-0.3, -0.3, WZ1 + WX - 0.05)],
                [(-0.42, -0.05, WZ1 + WX + 0.75), (0.42, -0.05, WZ1 + WX + 0.75), (0.42, -0.42, WZ1 + WX + 0.8), (-0.42, -0.42, WZ1 + WX + 0.8)]], 'yaldiz')
        for s in (-1, 1):
            console(k, s * (sx + 0.1), G0)
            # kadife perde: toplanmış kıvrımlı kumaş
            curtain(k, s)
        # pencere nişinde minderli oturak
        k.box(-WX, WX, 0.0, 1.05, WZ0, WZ0 + 0.18, 'kadife', faces='ft')
    k.mark('pencere')
    done(k, 'pencere', 15000 if not lod else 2600, ao_dist=1.1, strength=0.62)


def curtain(k, s):
    n, m = 14, 7
    g = []
    for j in range(m + 1):
        t = j / m
        z = 12.6 - t * 10.2
        tie = math.exp(-((z - 5.4) / 1.5) ** 2)
        wd = 1.35 * (1 - 0.62 * tie) * (1 - 0.18 * smooth(9, 12.6, z))
        row = []
        for i in range(n + 1):
            u = i / n
            fold = math.sin(u * PI * 7 + 0.4 * math.sin(z)) * (0.13 - 0.05 * tie)
            row.append((s * (WX + 0.42 - u * wd), -0.3 + fold, z))
        g.append(row)
    k.sheet(g, 'kadife', lambda j, i: 0.62 + 0.38 * (0.5 + 0.5 * math.sin(i / n * PI * 7 + 0.4 * math.sin(12.6 - j / m * 10.2) + PI)), out=(0, -1, 0))
    k.tube([(s * (WX + 0.5), -0.1, 5.4), (s * (WX + 0.2), -0.5, 5.3), (s * (WX - 0.12), -0.45, 5.45)], 0.06, 'yaldiz', sides=5)
    k.tube([(s * (WX + 0.6), -0.32, 12.7), (s * (WX - 1.0), -0.32, 12.7)], 0.06, 'yaldiz', sides=5, cap0=True, cap1=True)


# ----------------------------------------------------------------------------- geçit modülü
def gecit(lod=0):
    """Yan salona açılan büyük kemer: asma kat açıklığın önünden köprü gibi geçer."""
    start(dist=2.2)
    k = Kit()
    e = W - PW
    n = 7 if lod else 18
    hw, zs = 4.6, 8.9
    edge_pilasters(k, lod)
    gallery(k, -W, W, lod)
    cornice(k, -W, W, lod)
    wall_with_arch(k, -e, e, -0.95, 14.6, hw, -0.95, zs, 0.0, 'tas', n, 0.92)
    arch_band(k, hw, -0.95, zs, [(0.0, DEP + 0.6), (0.0, 0.0)], 'ceviz', 0.85, n)
    arch_band(k, hw, 0.9, zs, [(0.0, 0.0), (0.06, -0.14), (0.34, -0.14), (0.42, -0.07), (0.5, -0.07), (0.56, 0.0)] if not lod else [(0.0, 0.0), (0.06, -0.14), (0.5, -0.1), (0.56, 0.0)],
              lambda i: 'yaldiz' if i in (3, 4) and not lod else 'ceviz', 1.0, n)
    # alt köprü yüzü (arkadan ışık gelir: döşeme kalınlığı görünür)
    k.box(-hw, hw, 0.3, DEP, G0, G1, 'ceviz', faces='td')
    if not lod:
        for s in (-1, 1):
            plinthx = sorted((s * (hw + 0.0), s * e))
            k.molding(plinthx[0], plinthx[1], [(-0.2, -0.95), (-0.2, 0.7), (-0.1, 0.86), (0, 0.9)], 'mermer_koyu')
            console(k, s * (hw + 0.45), G0)
            # köşeliklerde yaldız madalyon
            k.lathe((s * (e - 1.0), 0.0, 13.2), [(0.62, 0.0), (0.62, 0.07), (0.5, 0.12), (0.46, 0.06), (0.0, 0.05)], lambda i, q: 'yaldiz' if i < 3 else 'mermer', sides=20, rot=Matrix.Rotation(PI / 2, 3, 'X'))
        k.loft([[(-0.4, 0, zs + hw - 0.15), (0.4, 0, zs + hw - 0.15), (0.4, -0.3, zs + hw - 0.1), (-0.4, -0.3, zs + hw - 0.1)],
                [(-0.55, 0, 14.55), (0.55, 0, 14.55), (0.55, -0.45, 14.6), (-0.55, -0.45, 14.6)]], 'yaldiz')
    done(k, 'gecit', 7000 if not lod else 1400, ao_dist=1.4, strength=0.45)

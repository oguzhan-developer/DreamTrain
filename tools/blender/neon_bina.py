"""Neon Şehir binaları: cadde sırası (apartman, tuğla han, çarşı kulesi, ofis, mağaza, lokanta) ve arka sıra kuleleri
(cam kule, konut kulesi, blok). models/neon_*.py sarmalayıcıları. Ön yüz y = 0, gövde +Y; x ortalı; kaldırım z = 0."""
import math

from mathutils import Matrix, Vector, noise

from neon_ortak import (Kit, NEON, Rz, T, TAU, V, ac, antenna, awning, balcony, done, even, facade, frames, hvac, icon, opening, outline,
                        parapet, pipe, rail, shop, sign_face, sign_h, sign_v, start, tank)


def skirt(k, W, D, m='beton_koyu', y0=0.0, z=0.0):
    """Zemine giren etek: eğimli yolda boşluk kalmaz."""
    k.box(-W / 2 - 0.05, W / 2 + 0.05, y0 - 0.05, y0 + D, -1.2, z + 0.18, m, 0.75, skip='bd')


def plain(k, fr, w, z0, z1, m, col=0.9):
    k.push(fr)
    k.quad(0, w, z0, z1, m, col)
    k.pop()


# ============================================================================= 1) sıvalı apartman, altı dükkân
def apartman(low=False):
    start()
    k = Kit(11, low)
    W, D, G, FH, N = 15.0, 12.0, 4.3, 3.05, 7
    top = G + FH * N
    skirt(k, W, D)
    F = frames(W, D)
    k.push(F[0][0])
    shop(k, 0.0, 6.2, G, 'karo', 'tente_kirmizi', None, 'neon_kehribar', 'kutu', 'sag')
    # apartman girişi
    k.quad(6.2, 6.7, 0, G, 'karo', 0.9)
    k.quad(8.1, 8.6, 0, G, 'karo', 0.9)
    k.quad(6.7, 8.1, 2.75, G, 'karo', 0.9)
    opening(k, 6.7, 8.1, 0.0, 2.75, 0.7, 'p_dukkan', 'karo', 0.7, None, 2, 0.5)
    k.box(6.5, 8.3, -0.9, 0, 2.85, 2.98, 'beton', 1.0, skip='b')
    k.quad(7.1, 7.7, 2.835, 2.845, 'isik', 1.0, -0.45)
    k.box(7.15, 7.65, -0.55, -0.4, 2.78, 2.85, 'isik', 1.0, skip='t')
    shop(k, 8.6, 15.0, G, 'karo', None, None, 'neon_turkuaz', 'tup', 'sol')
    k.mark('zemin')
    k.box(-0.08, W + 0.08, -0.16, 0, G - 0.02, G + 0.2, 'beton', 0.95, skip='b')
    # üst katlar: iki balkon aksı, ortada merdiven penceresi
    bays = [(0.7, 2.0), (2.5, 5.0), (6.9, 8.1), (10.0, 12.5), (13.0, 14.3)]
    for f in range(N):
        z = G + f * FH
        k.quad(0, W, z, z + 0.12, 'siva')
        k.quad(0, W, z + 2.45, z + FH, 'siva')
        e = [0] + [q for b in bays for q in b] + [W]
        for i in range(6):
            k.quad(e[2 * i], e[2 * i + 1], z + 0.12, z + 2.45, 'siva')
        for i, (a, b) in enumerate(bays):
            if i in (1, 3):                          # balkon kapısı: iki kanat
                opening(k, a, b, z + 0.12, z + 2.45, 0.22, 'p_ev', 'siva', 0.8, None, 1)
            else:
                k.quad(a, b, z + 0.12, z + 1.0, 'siva')
                opening(k, a, b, z + 1.0, z + 2.45, 0.2, 'p_ev', 'siva', 0.85, 'beton')
        st = ('duz', 'demir', 'duz', 'cam', 'duz', 'demir', 'duz')
        balcony(k, 0.35, 5.35, z, 1.2, st[f], 'siva')
        balcony(k, 9.65, 14.65, z, 1.2, st[(f + 3) % 7], 'siva')
        if f % 2 == 0:
            ac(k, 7.5, z + 0.12)
    for x in (6.0, 9.1):
        pipe(k, x, G + 0.2, top)
    # yan yüze taşan tabela
    sign_v(k, 0.35, G + 0.7, G + 7.4, 1.15, 'neon_mercan', 'kutu', 1.35)
    sign_v(k, W - 0.35, G + 0.9, G + 5.2, 0.95, 'neon_turkuaz', 'tup', 1.35)
    k.pop()
    k.mark('on')
    for s in (1, 3):
        k.push(F[s][0])
        k.quad(0, D, 0, G, 'siva', 0.85)
        facade(k, D, G, FH, N, [(2.2, 3.3), (6.8, 8.6)], 1.0, 2.35, 'siva', 'p_ev', 0.16, 0.92, 'beton', skip={(0, 1), (0, 4), (1, 2), (1, 5)})
        pipe(k, 5.0, 0.2, top)
        pipe(k, 5.35, 0.2, top - 6, r=0.04)
        for f in range(N):
            if (f + s) % 2:
                ac(k, 9.6, G + f * FH + 0.5)
        k.pop()
    plain(k, F[2][0], W, 0, top, 'siva', 0.8)
    k.mark('yan')
    parapet(k, W, D, top, 0.95, m='siva')
    k.box(1.5, 6.0, 4.5, 9.0, top, top + 2.7, 'siva', 0.9, skip='d')
    k.box(1.3, 6.2, 4.3, 9.2, top + 2.7, top + 2.9, 'beton', 0.95)
    k.push(T(2.2, 4.5, top))
    k.pane(0, 0.9, 0.1, 2.05, 'p_dukkan', -0.02, 0.4)
    k.pop()
    tank(k, 3.0, 6.6, top + 2.9, 1.1, 1.8, 'metal')
    tank(k, -5.2, 7.5, top, 0.9, 1.5, 'kumas_mavi', 1.1)
    tank(k, -2.8, 8.2, top, 0.9, 1.5, 'kumas_mavi', 1.1)
    hvac(k, -4.5, 3.2, top)
    antenna(k, 5.4, 8.4, top + 2.9, 4.5)
    antenna(k, -6.6, 1.2, top + 0.9, 3.4, 4)
    k.mark('cati')
    done(k, 'apartman', 9000)


# ============================================================================= 2) tuğla han, yangın merdivenli
def tugla(low=False):
    start()
    k = Kit(23, low)
    W, D, G, FH, N = 13.0, 12.0, 4.7, 3.45, 5
    top = G + FH * N
    skirt(k, W, D, 'tas')
    F = frames(W, D)
    k.push(F[0][0])
    shop(k, 0.0, 8.6, G - 0.2, 'tas', 'tente_yesil', 'kumas', 'neon_beyaz', 'kutu', 'orta')
    shop(k, 8.6, 13.0, G - 0.2, 'tas', None, None, 'neon_mercan', 'tup', 'sol')
    k.box(-0.12, W + 0.12, -0.3, 0, G - 0.25, G - 0.02, 'tas', 1.0, skip='b', ch=0.06)
    k.quad(0, W, G - 0.02, G, 'tugla')
    bays = even(W, 4, 1.45, 0.95)
    facade(k, W, G, FH, N, bays, 0.85, 2.75, 'tugla', 'p_ev', 0.28, 1.0, 'tas')
    for f in range(N):                               # taş söve ve kilit taşı
        z = G + f * FH
        for a, b in bays:
            k.box(a - 0.14, b + 0.14, -0.07, 0, z + 2.75, z + 3.03, 'tas', 0.95, skip='b')
            m = (a + b) / 2
            if low:
                continue
            k.box(m - 0.12, m + 0.12, -0.11, -0.05, z + 2.73, z + 3.1, 'tas', 1.0, skip='b')
        if f in (1, 3):
            k.box(0, W, -0.06, 0, z + FH - 0.14, z + FH, 'tas', 0.9, skip='b')
    for x in (0.0, W - 0.5):                         # köşe plasterleri
        k.box(x, x + 0.5, -0.09, 0, G, top, 'tugla', 0.9, skip='bd')
    # korniş
    k.box(-0.15, W + 0.15, -0.28, 0, top, top + 0.22, 'tas', 0.95, skip='b')
    k.box(-0.35, W + 0.35, -0.6, 0, top + 0.42, top + 0.72, 'tas', 1.0, skip='b', ch=0.08)
    k.quad(0, W, top + 0.2, top + 0.45, 'tas', 0.7, -0.1)
    n = 14
    for i in range(0 if low else n):
        x = (i + 0.5) * W / n
        k.box(x - 0.11, x + 0.11, -0.48, 0, top + 0.2, top + 0.43, 'tas', 0.9, skip='bt')
    k.mark('on')
    # yangın merdiveni: 2.–3. aks önünde sahanlıklar ve çapraz kollar
    x0, x1 = bays[1][0] - 0.35, bays[2][1] + 0.35
    d = 1.15
    for f in range(N):
        z = G + f * FH + 0.6
        k.box(x0, x1, -d, -0.05, z - 0.07, z, 'metal_koyu', 0.9)
        rail(k, [(x0, -0.05, z), (x0, -d, z), (x1, -d, z), (x1, -0.05, z)], 0.95, 0.42, 'metal_koyu', 0.014, 0.024)
        for x in (x0 + 0.05, x1 - 0.05):
            k.tube([(x, -d + 0.05, z - 0.07), (x, 0, z - 0.9)], 0.03, 'metal_koyu')
        if f < N - 1:
            s = 1 if f % 2 else -1
            a, b = ((x0 + 0.5, x1 - 0.7) if s > 0 else (x1 - 0.5, x0 + 0.7))
            for y in (-d + 0.12, -d + 0.68):
                k.tube([(a, y, z), (b, y, z + FH)], 0.032, 'metal_koyu')
            k.tube([(a, -d + 0.12, z + 0.85), (b, -d + 0.12, z + FH + 0.85)], 0.02, 'metal_koyu', 1, 3)
            for i in range(0 if low else 1, 0 if low else 10):
                t = i / 10
                x, zz = a + (b - a) * t, z + FH * t
                k.box(x - 0.12, x + 0.12, -d + 0.12, -d + 0.68, zz - 0.015, zz + 0.015, 'metal_koyu', skip='lr')
    k.tube([(x0 + 0.5, -d + 0.15, G + 0.55), (x0 + 0.5, -d + 0.15, 2.9)], 0.025, 'metal_koyu')
    k.tube([(x0 + 0.95, -d + 0.15, G + 0.55), (x0 + 0.95, -d + 0.15, 2.9)], 0.025, 'metal_koyu')
    for i in range(0 if low else 6):
        k.tube([(x0 + 0.5, -d + 0.15, 3.0 + i * 0.4), (x0 + 0.95, -d + 0.15, 3.0 + i * 0.4)], 0.016, 'metal_koyu', 1, 3)
    k.mark('merdiven')
    ac(k, bays[0][0] + 0.7, G + FH + 0.12)
    ac(k, bays[3][0] + 0.7, G + FH * 3 + 0.12)
    ac(k, bays[0][0] + 0.7, G + FH * 4 + 0.12)
    sign_v(k, W - 0.3, G + 0.6, G + 8.6, 1.25, 'neon_kehribar', 'tup', 0.4)
    sign_v(k, 0.3, G + 0.6, G + 4.8, 0.95, 'neon_beyaz', 'kutu', 0.4)
    k.pop()
    for s in (1, 3):
        k.push(F[s][0])
        k.quad(0, D, 0, G, 'tugla', 0.85)
        facade(k, D, G, FH, N, [(1.6, 2.9), (5.2, 6.5), (8.8, 10.1)], 0.9, 2.65, 'tugla', 'p_ev', 0.2, 0.92, 'tas', skip={(1, 0), (0, 2), (2, 3), (1, 4)})
        k.quad(0, D, top, top + 0.72, 'tugla', 0.9)
        pipe(k, 4.0, 0.2, top, r=0.07)
        ac(k, 7.4, G + 4.2)
        ac(k, 7.4, G + 11.0)
        k.pop()
    plain(k, F[2][0], W, 0, top + 0.72, 'tugla', 0.8)
    parapet(k, W, D, top + 0.1, 0.62, 0.3, 'tugla', 'tas')
    # ahşap su deposu
    x, y, z, r, L = -2.6, 7.0, top + 0.1, 1.5, 2.3
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box(x + sx - 0.09, x + sx + 0.09, y + sy - 0.09, y + sy + 0.09, z, z + L, 'metal_koyu', skip='td')
        k.tube([(x + sx, y - 1, z + 0.2), (x + sx, y + 1, z + L - 0.1)], 0.035, 'metal_koyu')
        k.tube([(x - 1, y + sx, z + 0.2), (x + 1, y + sx, z + L - 0.1)], 0.035, 'metal_koyu')
    k.box(x - 1.4, x + 1.4, y - 1.4, y + 1.4, z + L, z + L + 0.14, 'ahsap', 0.7)
    n = 18
    k.group += 1
    for i in range(n):                               # tahta tahta gövde
        a, b = TAU * i / n, TAU * (i + 1) / n
        c = k.r.uniform(0.68, 1.0)
        zb, zt = z + L + 0.14, z + L + 2.7
        k.face([(x + r * math.cos(a), y + r * math.sin(a), zb), (x + r * math.cos(b), y + r * math.sin(b), zb),
                (x + r * 0.95 * math.cos(b), y + r * 0.95 * math.sin(b), zt), (x + r * 0.95 * math.cos(a), y + r * 0.95 * math.sin(a), zt)], 'ahsap', c)
    for h in () if low else (0.35, 1.0, 1.7, 2.4):
        rr = r * (1 - 0.02 * h) + 0.03
        k.lathe((x, y, z + L + 0.14 + h), [(rr - 0.02, -0.03), (rr, -0.03), (rr, 0.03), (rr - 0.02, 0.03)], 'metal_koyu', 1, n)
    k.lathe((x, y, z + L + 2.7), [(r * 1.08, 0), (r * 1.08, 0.08), (0.05, 1.15)], 'kiremit', 1.0, n)
    k.box(2.0, 5.2, 5.5, 9.5, z, z + 2.6, 'tugla', 0.85, skip='d')
    k.box(1.85, 5.35, 5.35, 9.65, z + 2.6, z + 2.78, 'tas', 0.9)
    k.push(T(2.6, 5.5, z))
    k.pane(0, 0.95, 0.1, 2.1, 'p_dukkan', -0.02, 0.6)
    k.pop()
    hvac(k, 3.6, 2.8, z, 2.4, 1.5)
    antenna(k, 4.8, 9.0, z + 2.7, 4.0)
    k.mark('cati')
    done(k, 'tugla', 9000)


# ============================================================================= 3) dar çarşı kulesi: her katta ayrı işletme
def carsi(low=False):
    start()
    k = Kit(37, low)
    W, D, G, FH, N = 11.0, 11.0, 4.4, 3.5, 8
    top = G + FH * N
    skirt(k, W, D)
    F = frames(W, D)
    sx = 3.0                                         # solda merdiven kulesi
    k.push(F[0][0])
    shop(k, sx, W, G, 'karo', 'tente_sari', None, 'neon_mercan', 'kutu', 'sol')
    k.quad(0, 0.5, 0, G, 'beton', 0.95)
    k.quad(2.4, sx, 0, G, 'beton', 0.95)
    k.quad(0.5, 2.4, 3.2, G, 'beton', 0.95)
    opening(k, 0.5, 2.4, 0, 3.2, 1.0, 'p_dukkan', 'beton', 0.7, None, 1, 0.85)
    k.box(0.9, 2.0, 0.3, 0.42, 3.05, 3.16, 'isik_soguk')
    for f in range(N):
        z = G + f * FH
        # merdiven kulesi: camlı düşey şerit
        k.quad(0, 0.55, z, z + FH, 'beton', 0.95)
        k.quad(2.35, sx, z, z + FH, 'beton', 0.95)
        k.quad(0.55, 2.35, z, z + 0.45, 'beton', 0.95)
        opening(k, 0.55, 2.35, z + 0.45, z + FH, 0.25, 'p_ofis', 'beton', 0.8, None, 1, 0.9)
        k.tube([(0.55, 0.12, z + 0.6), (2.35, 0.12, z + 2.4)], 0.05, 'metal_koyu')
        # işletme katı: geniş cam, altta kat ışığı bandı
        k.quad(sx, W, z, z + 0.75, 'karo')
        k.quad(sx, W, z + 2.95, z + FH, 'karo')
        k.quad(sx, sx + 0.4, z + 0.75, z + 2.95, 'karo')
        k.quad(W - 0.4, W, z + 0.75, z + 2.95, 'karo')
        fid = k.rw.uniform(0.02, 0.98)
        opening(k, sx + 0.4, W - 0.4, z + 0.75, z + 2.95, 0.25, 'p_dukkan' if f in (0, 1, 3, 5) else 'p_ofis', 'karo', 0.8, 'metal_koyu', 3, fid)
        for i in (1, 2):
            x = sx + 0.4 + i * (W - sx - 0.8) / 3
            k.box(x - 0.05, x + 0.05, 0.12, 0.25, z + 0.75, z + 2.95, 'cerceve', skip='btd')
        k.box(sx - 0.05, W + 0.05, -0.12, 0, z - 0.06, z + 0.1, 'metal', 0.95, skip='b')
        if f in (1, 4, 6):
            sign_h(k, sx + 0.6, W - 1.4, z + 0.16, z + 0.68, NEON[(f * 2 + 1) % 5], 'kutu' if f != 4 else 'tup', 0.14)
        elif f in (2, 5):
            ac(k, sx + 1.4, z + 0.1)
            ac(k, sx + 2.6, z + 0.1)
    # iki köşede üst üste tabela kulesi
    z = G + 0.35
    for i, h in enumerate((2.6, 3.4, 2.4, 4.2, 3.0, 2.4)):
        sign_v(k, sx - 0.18, z, z + h, 1.35, NEON[(i * 3 + 1) % 5], 'kutu' if i % 3 else 'tup', 0.3)
        z += h + 0.18
    z = G + 1.4
    for i, h in enumerate((4.6, 2.6, 3.4)):
        sign_v(k, W - 0.16, z, z + h, 1.0, NEON[(i * 2 + 2) % 5], 'tup' if i == 0 else 'kutu', 0.3)
        z += h + 1.0
    k.pop()
    k.mark('on')
    for s in (1, 3):
        k.push(F[s][0])
        k.quad(0, D, 0, G, 'beton', 0.85)
        facade(k, D, G, FH, N, [(1.2, 2.4), (6.0, 7.6)], 1.1, 2.6, 'beton', 'p_ofis', 0.16, 0.9, None, skip={(0, 0), (1, 3), (0, 5), (1, 6)})
        for x, r in ((4.0, 0.09), (4.35, 0.05), (4.6, 0.05)):
            pipe(k, x, 0.2, top, r=r)
        k.box(8.6, 9.3, -0.5, 0, 3.0, top - 1.5, 'metal', 0.75, skip='b')   # havalandırma kanalı
        k.box(8.5, 9.4, -0.6, 0, top - 1.5, top - 0.7, 'metal', 0.8, skip='b')
        for f in range(1, N, 2):
            ac(k, 5.2, G + f * FH + 0.4)
        k.pop()
    plain(k, F[2][0], W, 0, top, 'beton', 0.8)
    parapet(k, W, D, top, 1.0)
    x = -W / 2
    k.box(x + 0.1, x + 3.0, 0.1, 4.5, top, top + 3.1, 'beton', 0.9, skip='d')
    k.box(x - 0.05, x + 3.15, -0.05, 4.65, top + 3.1, top + 3.3, 'beton', 1.0)
    tank(k, x + 1.5, 2.4, top + 3.3, 0.95, 1.5)
    hvac(k, 1.8, 7.5, top, 3.4, 1.6)
    hvac(k, 1.8, 5.0, top, 3.4, 1.6)
    # çatı reklam panosu: çelik iskelet + yazısız desenli yüz
    k.push(T(-1.6, 1.2, top + 1.7))
    for q in (0.3, 3.0, 5.7):
        k.box(q - 0.06, q + 0.06, 0.1, 0.22, -1.7, 3.2, 'metal_koyu', skip='d')
        k.tube([(q, 0.2, 2.6), (q, 1.9, -1.7)], 0.05, 'metal_koyu')
    k.box(0, 6.0, 0, 0.12, 0, 3.3, 'metal_koyu', 0.9)
    sign_face(k, 6.0, 3.3, 'neon_mor', 'tup', 0.37)
    k.pop()
    antenna(k, x + 2.6, 4.0, top + 3.3, 4.5)
    k.mark('cati')
    done(k, 'carsi', 9000)


# ============================================================================= 4) cam ofis bloğu
def ofis():
    start()
    k = Kit(41)
    W, D, G, FH, N = 19.0, 13.0, 6.6, 3.8, 9
    top = G + FH * N
    skirt(k, W, D, 'tas')
    F = frames(W, D)
    k.push(F[0][0])
    # lobi: geri çekik yüksek cam, taş kolonlar
    n = 5
    k.quad(0, W, G - 1.2, G, 'tas')
    k.flat(0, W, 0, 1.6, G - 1.2, 'tas', 0.6, up=False)
    for i in range(n):
        k.pane(i * W / n, (i + 1) * W / n, 0.1, G - 1.2, 'p_dukkan', 1.6, 0.78)
        k.box((i + 0.5) * W / n - 0.6, (i + 0.5) * W / n + 0.6, 0.7, 0.9, G - 1.26, G - 1.21, 'isik')
    for i in range(n + 1):
        x = min(max(i * W / n, 0.35), W - 0.35)
        k.box(x - 0.35, x + 0.35, 0.0, 0.7, 0, G - 1.2, 'tas', 0.95, skip='td')
        k.box(x - 0.42, x + 0.42, -0.07, 0.77, 0, 0.35, 'tas', 0.8, skip='d')
    k.flat(0, W, 0, 1.6, 0.05, 'tas', 0.8)
    k.box(5.6, 13.4, -1.7, 0.0, G - 1.75, G - 1.5, 'metal_koyu', 1.0)
    k.box(5.7, 13.3, -1.72, -1.68, G - 1.66, G - 1.6, 'isik_soguk', 1.0, skip='b')
    k.push(T(6.2, -0.16, G - 1.05))
    k.box(0, 6.6, 0, 0.16, 0, 0.9, 'metal_koyu', 0.8, skip='b')
    icon(k, 1.0, 0.45, 0.36, 'neon_beyaz', 1, 'ok')
    icon(k, 3.3, 0.45, 0.36, 'neon_beyaz', 1, 'halka')
    icon(k, 5.6, 0.45, 0.36, 'neon_beyaz', 1, 'ok')
    k.pop()
    k.pop()
    k.mark('lobi')
    # giydirme cephe: kat kuşağı + cam; düşey alüminyum kanatlar
    for s, nb in ((0, 7), (1, 5), (3, 5)):
        fr, w = F[s]
        k.push(fr)
        if s:
            k.quad(0, w, 0, G, 'tas', 0.85)
        for f in range(N):
            z = G + f * FH
            k.quad(0, w, z, z + 0.75, 'cam', 1.6)
            k.box(0, w, -0.1, 0, z - 0.09, z + 0.09, 'metal', 0.9, skip='blr')
            fid = k.rw.uniform(0.02, 0.98)
            for i in range(nb):
                k.pane(i * w / nb, (i + 1) * w / nb, z + 0.75, z + FH, 'p_ofis', 0.0, fid if k.rw.random() < 0.7 else None)
        for i in range(nb + 1):
            x = i * w / nb
            dd = 0.42 if s == 0 else 0.22
            k.box(x - 0.05, x + 0.05, -dd, 0, G, top + 1.1, 'metal', 1.0, skip='bd')
        k.quad(0, w, top, top + 1.1, 'metal', 0.8)
        k.pop()
    plain(k, F[2][0], W, 0, top + 1.1, 'beton', 0.8)
    k.mark('cephe')
    # yeşil teras köşesi ve çatı
    parapet(k, W, D, top + 0.2, 0.9, 0.3, 'metal', 'metal')
    z = top + 0.2
    k.box(-6.5, 6.5, 4.0, 10.5, z, z + 3.4, 'metal', 0.8, skip='d')
    for i in range(9):
        q = z + 0.35 + i * 0.34
        k.box(-6.56, 6.56, 3.94, 10.5, q, q + 0.1, 'metal_koyu', 0.8, skip='b')
    hvac(k, -3.5, 7.0, z + 3.4, 4.2, 2.6, 1.3)
    hvac(k, 3.5, 7.0, z + 3.4, 4.2, 2.6, 1.3)
    k.tube([(7.5, 9, z), (7.5, 9, z + 9)], [0.09, 0.04], 'metal', 1, 5)
    k.lathe((7.5, 9, z + 9), [(0.12, 0), (0.16, 0.12), (0.12, 0.26)], 'uyari', 1, 6)
    k.mark('cati')
    done(k, 'ofis', 6000, dirt=0.12)


# ============================================================================= 5) büyük mağaza: yuvarlak köşeler, dev ekran
def magaza():
    start()
    k = Kit(53)
    W, D, G, R, top = 21.0, 13.0, 5.4, 3.4, 24.0
    skirt(k, W - 0.6, D, 'tas', 0.4)

    def outline_pts(off=0.0, seg=5, yb=D):
        """Önden bakınca soldan sağa: sol yan → yuvarlak köşe → ön → köşe → sağ yan."""
        p = [(-W / 2 - off, yb)]
        for i in range(seg + 1):
            a = math.pi + (math.pi / 2) * i / seg
            p.append((-W / 2 + R + (R + off) * math.cos(a), R + (R + off) * math.sin(a)))
        for i in range(seg + 1):
            a = -math.pi / 2 + (math.pi / 2) * i / seg
            p.append((W / 2 - R + (R + off) * math.cos(a), R + (R + off) * math.sin(a)))
        p.append((W / 2 + off, yb))
        return p

    def band(z0, z1, off, m, col=1.0, lid=True):
        p = outline_pts(off)
        k.group += 1
        for a, b in zip(p, p[1:]):
            k.face([(*a, z0), (*b, z0), (*b, z1), (*a, z1)], m, col)
        if lid and off > 0:
            q = outline_pts(0)
            for i in range(len(p) - 1):
                k.face([(*p[i], z1), (*p[i + 1], z1), (*q[i + 1], z1), (*q[i], z1)], m, col)
                k.face([(*q[i], z0), (*q[i + 1], z0), (*p[i + 1], z0), (*p[i], z0)], m, col * 0.6)
    # vitrin katı
    p = outline_pts(-0.35)
    L = [0.0]
    for a, b in zip(p, p[1:]):
        L.append(L[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    for i, (a, b) in enumerate(zip(p, p[1:])):
        n = max(1, round((L[i + 1] - L[i]) / 3.6))
        for j in range(n):
            s, e = [tuple(a[q] + (b[q] - a[q]) * t for q in (0, 1)) for t in (j / n, (j + 1) / n)]
            u0, u1 = (L[i] + (L[i + 1] - L[i]) * j / n) / 3.6, (L[i] + (L[i + 1] - L[i]) * (j + 1) / n) / 3.6
            iid = 0.1 + 0.8 * ((int(u0 + 0.01) * 0.37) % 1)
            f0, f1 = (0.0, 1.0) if n > 1 or i in (0, len(p) - 2) else (u0 % 1, min(1.0, u0 % 1 + (u1 - u0)))
            k.group += 1
            k.face([(*s, 0.4), (*e, 0.4), (*e, G - 1.1), (*s, G - 1.1)], 'p_dukkan', [(iid, f0, 0), (iid, f1, 0), (iid, f1, 1), (iid, f0, 1)])
            k.box(s[0] - 0.05, s[0] + 0.05, s[1] - 0.08, s[1] + 0.05, 0, G - 1.1, 'cerceve', skip='td')
    band(0, 0.4, 0.0, 'tas', 0.8)
    band(G - 1.1, G, 0.0, 'tas', 0.95)
    band(G - 1.3, G - 1.02, 1.5, 'metal_koyu', 1.0)
    pp = outline_pts(1.52)
    for a, b in list(zip(pp, pp[1:]))[1:-1]:
        k.group += 1
        k.face([(*a, G - 1.2), (*b, G - 1.2), (*b, G - 1.12), (*a, G - 1.12)], 'isik', 1.0)
    k.mark('vitrin')
    # gövde: yatay taş kuşaklar, köşelerde cam merdiven
    nf = 5
    fh = (top - G) / nf
    q = outline_pts(0)
    for f in range(nf):
        z = G + f * fh
        for i, (a, b) in enumerate(zip(q, q[1:])):
            corner = 1 <= i <= 5 or 7 <= i <= 11
            k.group += 1
            if corner:
                k.face([(*a, z), (*b, z), (*b, z + 0.5), (*a, z + 0.5)], 'tas', 0.95)
                t = (i - 1) % 6 / 5
                k.face([(*a, z + 0.5), (*b, z + 0.5), (*b, z + fh), (*a, z + fh)], 'p_ofis', [(0.93, t, 0), (0.93, t + 0.2, 0), (0.93, t + 0.2, 1), (0.93, t, 1)])
            else:
                k.face([(*a, z), (*b, z), (*b, z + fh), (*a, z + fh)], 'tas', 0.95)
        band(z - 0.12, z + 0.12, 0.14, 'tas', 1.0)
    # düşey lamalar (ön cephe, ekran dışında)
    k.push(T(-W / 2 + R, 0))
    w = W - 2 * R
    ex0, ex1, ez0, ez1 = 1.2, w - 1.2, G + 3.4, top - 2.2
    for i in range(29):
        x = i * w / 28
        in_e = ex0 - 0.2 < x < ex1 + 0.2
        for a, b in ([(G + 0.15, ez0 - 0.4), (ez1 + 0.4, top - 0.15)] if in_e else [(G + 0.15, top - 0.15)]):
            k.box(x - 0.06, x + 0.06, -0.28, 0, a, b, 'metal', 0.95, skip='b')
    k.box(ex0 - 0.25, ex1 + 0.25, -0.5, 0, ez0 - 0.25, ez1 + 0.25, 'cerceve', 1.0, skip='b')
    k.pane(ex0, ex1, ez0, ez1, 'p_ekran', -0.52, 0.5)
    k.pop()
    # yanlarda dar ekran + dikey tabela (trenden görünen yüz)
    for sx in (-1, 1):
        k.push(T(sx * (W / 2), R + 1.0) @ Rz(90 * sx) if sx > 0 else T(-W / 2, D - 1.2) @ Rz(-90))
        w2 = D - R - 2.2
        k.box(0.4, w2 - 0.2, -0.35, 0, G + 3.0, top - 3.0, 'cerceve', 1.0, skip='b')
        k.pane(0.6, w2 - 0.4, G + 3.2, top - 3.2, 'p_ekran', -0.37, 0.25)
        k.pop()
    k.mark('govde')
    plain(k, frames(W, D)[2][0], W, 0, top, 'beton', 0.8)
    band(top - 0.12, top + 1.0, 0.1, 'tas', 1.0)
    # çatı: bahçe pavyonu + tesisat
    k.group += 1
    k.face([(*a, top + 0.3) for a in q], 'beton_koyu', 0.7)
    k.box(-5, 5, 3.5, 9.5, top + 0.3, top + 3.6, 'tas', 0.85, skip='d')
    k.push(T(-5, 3.5, top + 0.3))
    for i in range(5):
        k.pane(0.4 + i * 1.88, 2.1 + i * 1.88, 0.4, 2.7, 'p_dukkan', -0.02, 0.65)
    k.pop()
    k.box(-5.8, 5.8, 2.4, 10, top + 3.6, top + 3.85, 'metal_koyu', 1.0)
    for i in range(7):
        a = -8.5 + i * 2.8
        if abs(a) < 9.2:
            k.blob((a, 1.9 + 0.3 * (i % 2), top + 1.25), 0.8 + 0.2 * (i % 3), 'yaprak', 1, 1, 0.3, 0.8)
    hvac(k, 7.4, 8.5, top + 0.3, 3.2, 2.0, 1.4)
    hvac(k, -7.4, 8.5, top + 0.3, 3.2, 2.0, 1.4)
    k.mark('cati')
    done(k, 'magaza', 6000, dirt=0.14)


# ============================================================================= 6) iki katlı ahşap lokanta, kiremit çatılı
def lokanta():
    start()
    k = Kit(67)
    W, D, G, H2 = 9.6, 9.0, 3.5, 3.0
    skirt(k, W, D, 'tas')

    def roof_skirt(w0, w1, y0, y1, z0, z1, tiles, m='kiremit'):
        """Öne eğimli kiremit saçak: oluklu yüzey, mahya ve alın tahtası."""
        n = tiles
        for i in range(n):
            a, b = w0 + (w1 - w0) * i / n, w0 + (w1 - w0) * (i + 1) / n
            c = (a + b) / 2
            k.group += 1
            h = 0.075
            for p, q2, ca, cb in ((a, c, 0.62, 1.0), (c, b, 1.0, 0.62)):
                ha, hb = (0, h) if p == a else (h, 0)
                k.face([(p, y0, z0 + ha), (q2, y0, z0 + hb), (q2, y1, z1 + hb), (p, y1, z1 + ha)], m, [ca, cb, cb, ca])
            k.face([(a, y0, z0 - 0.05), (b, y0, z0 - 0.05), (b, y0, z0), (c, y0, z0 + h), (a, y0, z0)], m, 0.75)
        k.group += 1
        k.face([(w0, y1, z1 - 0.1), (w1, y1, z1 - 0.1), (w1, y0, z0 - 0.06), (w0, y0, z0 - 0.06)], 'ahsap', 0.6)
    F = frames(W, D)
    k.push(F[0][0])
    # zemin kat: ahşap kafes, sürgülü kapılar, kumaş perde (noren)
    k.box(0, W, -0.02, 0.3, 0, 0.5, 'tas', 0.8, skip='bd')
    cells = [(0.25, 2.45), (2.55, 4.75), (4.85, 7.05), (7.15, 9.35)]
    for i, (a, b) in enumerate(cells):
        z0 = 0.5 if i in (0, 3) else 0.08
        k.pane(a, b, z0, G - 0.75, 'p_dukkan', 0.18, 0.31 + i * 0.13)
        n = 7 if i in (0, 3) else 3
        for j in range(n + 1):
            x = a + (b - a) * j / n
            k.box(x - 0.025, x + 0.025, 0.08, 0.17, z0, G - 0.75, 'ahsap', 0.85, skip='btd')
        for z in ((1.3, 2.05) if i in (0, 3) else (0.9, 2.1)):
            k.box(a, b, 0.09, 0.17, z, z + 0.05, 'ahsap', 0.85, skip='blr')
    for x in (0.12, 2.5, 4.8, 7.1, W - 0.12):
        k.box(x - 0.12, x + 0.12, -0.08, 0.2, 0, G, 'ahsap', 1.0, skip='bd')
    k.box(0, W, -0.1, 0.2, G - 0.75, G - 0.5, 'ahsap', 0.95, skip='b')
    k.quad(0, W, G - 0.5, G + 0.6, 'siva', 0.9)
    for i in range(5):                               # noren
        a = 2.7 + i * 0.86
        k.group += 1
        for s in (1, -1):
            pt = [(a, -0.16 - 0.03 * (i % 2), 1.75), (a + 0.8, -0.16 + 0.03 * (i % 2), 1.75), (a + 0.8, -0.14, G - 0.7), (a, -0.14, G - 0.7)]
            k.face(pt if s > 0 else pt[::-1], 'kumas_mavi', [0.8, 0.8, 1, 1])
        icon(k, a + 0.4, 2.25, 0.24, 'kumas', 1, 'dalga' if i % 2 else 'daire', y=-0.2)
    # ön saçak ve fenerler
    roof_skirt(-0.5, W + 0.5, -1.45, 0.05, G - 0.25, G + 0.6, 30)
    for i in range(6):
        x, z = 0.75 + i * 1.62, G - 0.42
        k.tube([(x, -1.2, z + 0.2), (x, -1.2, z)], 0.012, 'metal_koyu', 1, 3)
        k.lathe((x, -1.2, z - 0.62), [(0.1, 0), (0.24, 0.1), (0.29, 0.3), (0.24, 0.52), (0.1, 0.62)], 'neon_mercan' if i % 3 else 'isik', lambda p: 0.55 + 0.3 * math.sin((p.z) * 40), 9)
        for zz in (z - 0.66, z - 0.02):
            k.lathe((x, -1.2, zz), [(0.12, 0), (0.12, 0.06)], 'cerceve', 1, 7, cap0=True)
    k.mark('zemin')
    # üst kat: sürekli ahşap balkon, kâğıt pencere
    z = G + 0.6
    k.quad(0, W, z, z + 0.3, 'ahsap', 0.8)
    for i in range(4):
        a, b = 0.35 + i * 2.27, 0.35 + i * 2.27 + 2.1
        k.pane(a, b, z + 0.3, z + 2.3, 'p_ev', 0.12)
        for j in range(5):
            x = a + (b - a) * j / 4
            k.box(x - 0.022, x + 0.022, 0.03, 0.11, z + 0.3, z + 2.3, 'ahsap', 0.8, skip='btd')
        k.box(a, b, 0.03, 0.11, z + 1.25, z + 1.3, 'ahsap', 0.8, skip='blr')
    for i in range(5):
        x = min(max(0.27 + i * 2.27, 0.12), W - 0.12)
        k.box(x - 0.1, x + 0.1, -0.05, 0.14, z, z + H2 - 0.4, 'ahsap', 0.95, skip='bd')
    k.quad(0, W, z + 2.3, z + H2, 'siva', 0.9)
    rail(k, [(0.05, -0.55, z + 0.1), (W - 0.05, -0.55, z + 0.1)], 0.8, 0.3, 'ahsap', 0.022, 0.045)
    k.box(0, W, -0.6, 0, z + 0.02, z + 0.12, 'ahsap', 0.85, skip='b')
    sign_v(k, 0.25, z + 0.2, z + 3.4, 0.8, 'neon_kehribar', 'kutu', 0.7)
    k.pop()
    zt = z + H2
    for s in (1, 3):
        k.push(F[s][0])
        k.quad(0, D, 0, zt, 'siva', 0.85)
        for zz in (G + 0.05, zt - 0.2):
            k.box(0, D, -0.05, 0, zz, zz + 0.2, 'ahsap', 0.8, skip='b')
        for x in (0.12, D / 2, D - 0.12):
            k.box(x - 0.11, x + 0.11, -0.05, 0, 0, zt, 'ahsap', 0.8, skip='bd')
        opening(k, 1.5, 3.2, z + 0.9, z + 2.1, 0.02, 'p_ev', 'ahsap', 0.8, 'ahsap')
        ac(k, 6.6, 1.2)
        k.pop()
    plain(k, F[2][0], W, 0, zt, 'siva', 0.8)
    # beşik çatı (mahya x boyunca)
    e, yr, hr = 0.75, D / 2, 2.3
    zr = zt + hr
    roof_skirt(-W / 2 - e, W / 2 + e, -1.0, yr, zt - 0.25, zr, 32)
    k.push(T(0, D) @ Rz(180))
    roof_skirt(-W / 2 - e, W / 2 + e, -0.8, yr, zt - 0.2, zr, 24)
    k.pop()
    for sx in (-1, 1):
        x = sx * W / 2
        t = [(x, 0, zt - 0.05), (x, D, zt - 0.05), (x, yr, zr - 0.15)]
        k.group += 1
        k.face(t if sx > 0 else t[::-1], 'siva', 0.85)
    k.box(-W / 2 - e - 0.05, W / 2 + e + 0.05, yr - 0.16, yr + 0.16, zr - 0.05, zr + 0.25, 'kiremit', 1.0, ch=0.08)
    for sx in (-1, 1):
        k.box(sx * (W / 2 + e) - 0.14, sx * (W / 2 + e) + 0.14, yr - 0.22, yr + 0.22, zr - 0.1, zr + 0.55, 'kiremit', 0.9, ch=0.1)
    k.mark('cati')
    done(k, 'lokanta', 5000, ao=1.2, view=(0.7, -1.0, 0.3))


# ============================================================================= arka sıra
def kule_cam():
    """Yüksek cam kule: köşeleri kesik plan, yukarı doğru daralan üç kademe, ışıklı taç."""
    start()
    k = Kit(71)
    tiers = [(24.0, 0.0, 12), (20.0, 50.4, 9), (15.0, 88.2, 6)]
    fh = 4.2
    cut = 3.2
    k.box(-13, 13, 0, 26, -1.5, 5.0, 'tas', 0.8, skip='bd')
    for w, z0, n in tiers:
        h = w / 2
        c = 13.0
        p = [(-h + cut, c - h), (h - cut, c - h), (h, c - h + cut), (h, c + h - cut), (h - cut, c + h), (-h + cut, c + h), (-h, c + h - cut), (-h, c - h + cut)]
        for f in range(n):
            z = z0 + f * fh
            for i in range(8):
                a, b = p[i], p[(i + 1) % 8]
                if i == 4:                           # arka yüz sade
                    k.group += 1
                    k.face([(*a, z), (*b, z), (*b, z + fh), (*a, z + fh)], 'cam', 1.4)
                    continue
                nb = 1 if i % 2 else 5
                k.group += 1
                k.face([(*a, z), (*b, z), (*b, z + 0.9), (*a, z + 0.9)], 'cam', 1.9)
                fid = k.rw.uniform(0.02, 0.98)
                for j in range(nb):
                    s, e = [tuple(a[q] + (b[q] - a[q]) * t for q in (0, 1)) for t in (j / nb, (j + 1) / nb)]
                    iid = fid if k.rw.random() < 0.65 else k.rw.uniform(0.02, 0.98)
                    k.group += 1
                    k.face([(*s, z + 0.9), (*e, z + 0.9), (*e, z + fh), (*s, z + fh)], 'p_ofis', [(iid, 0, 0), (iid, 1, 0), (iid, 1, 1), (iid, 0, 1)])
        zt = z0 + n * fh
        for i, (x, y) in enumerate(p):               # köşe kaburgaları
            if 3 < i < 6:
                continue
            k.tube([(x, y, z0), (x, y, zt + 1.4)], 0.22, 'krom', 0.9, 4)
        k.loft([[(x, y, zt) for x, y in p], [(x, y, zt + 1.2) for x, y in p]], 'metal', 0.9, False, True)
        q = [(x * 1.004, c + (y - c) * 1.004) for x, y in p]
        k.loft([[(x, y, zt + 0.75) for x, y in q], [(x, y, zt + 1.0) for x, y in q]], 'isik_soguk', 0.55, False, False)
    zt = tiers[-1][1] + tiers[-1][2] * fh + 1.2
    k.lathe((0, 13, zt), [(3.6, 0), (3.0, 5), (1.1, 8), (0.5, 9), (0.32, 22)], 'metal', 0.9, 8)
    k.lathe((0, 13, zt + 22), [(0.5, 0), (0.6, 0.5), (0.4, 1.0)], 'uyari', 1, 6)
    done(k, 'kule_cam', 2600, ao=6, dirt=0.08, view=(0.8, -1, 0.1), dist=2.5)


def kule_konut():
    """Konut kulesi: kaydırılmış iki kütle, balkon şeritleri, çatı su deposu kulesi."""
    start()
    k = Kit(83)
    fh = 3.2
    k.box(-12, 12, 0, 18, -1.5, 5.2, 'beton', 0.8, skip='bd')
    k.push(T(-11.4, 0))
    for i in range(6):
        k.pane(0.4 + i * 3.8, 3.8 + i * 3.8, 0.6, 4.2, 'p_dukkan', -0.05, 0.2 + i * 0.13)
    k.pop()
    for x, y, w, d, n, wall in ((-5.6, 2.0, 11.0, 15.0, 22, 'siva'), (5.9, 4.0, 11.4, 13.0, 17, 'beton')):
        F = frames(w, d, x, y)
        z0 = 5.2
        top = z0 + n * fh
        for s in (0, 1, 3):
            fr, L = F[s]
            k.push(fr)
            nb = 3
            for f in range(n):
                z = z0 + f * fh
                if s == 0:
                    k.quad(0, L, z, z + 0.3, wall, 0.95)
                    for i in range(nb):
                        a, b = L * (i + 0.12) / nb, L * (i + 0.88) / nb
                        k.pane(a, b, z + 0.3, z + 2.7, 'p_ev', 0.02)
                        k.quad(L * i / nb, a, z + 0.3, z + fh, wall, 0.9)
                        k.quad(b, L * (i + 1) / nb, z + 0.3, z + fh, wall, 0.9)
                        k.quad(a, b, z + 2.7, z + fh, wall, 0.9)
                    k.box(0.2, L - 0.2, -1.3, 0, z - 0.05, z + (0.95 if (f + int(x)) % 3 else 0.15), wall, 1.0, skip='b')
                else:
                    k.quad(0, L, z, z + 1.0, wall, 0.9)
                    k.quad(0, L, z + 2.4, z + fh, wall, 0.9)
                    e = [0, 0.18, 0.32, 0.62, 0.76, 1]
                    for i in range(0, 6, 2):
                        k.quad(L * e[i], L * e[i + 1], z + 1.0, z + 2.4, wall, 0.9)
                    for i in (1, 3):
                        k.pane(L * e[i], L * e[i + 1], z + 1.0, z + 2.4, 'p_ev', 0.05)
            k.pop()
        plain(k, F[2][0], w, z0, top, wall, 0.8)
        k.box(x - w / 2, x + w / 2, y, y + d, top, top + 1.1, wall, 0.95, skip='d')
        k.box(x - 2.6, x + 2.6, y + 4, y + 9, top + 1.1, top + 5.4, wall, 0.9, skip='d')
        k.lathe((x, y + 6.5, top + 5.4), [(1.9, 0), (1.9, 2.2), (0.3, 2.9)], 'metal', 0.9, 10)
        k.box(x + 3, x + 4.6, y + 9, y + 11, top + 1.1, top + 2.4, 'metal', 0.8, skip='d')
        k.lathe((x + 2.2, y + 4.4, top + 5.4), [(0.3, 0), (0.35, 0.35), (0.2, 0.7)], 'uyari', 1, 6)
    done(k, 'kule_konut', 3600, ao=3, view=(0.8, -1, 0.12), dist=2.5)


def blok():
    """Arka sıra dolgu bloğu: sade iş hanı, iki kademe."""
    start()
    k = Kit(97)
    fh = 3.6
    for x, y, w, d, n, wall, kind in ((-4.5, 0.0, 15.0, 14.0, 11, 'beton', 'p_ofis'), (7.0, 1.5, 10.0, 12.0, 8, 'tugla', 'p_ev')):
        F = frames(w, d, x, y)
        k.push(T(0, 0, -1.5))
        k.pop()
        for s in (0, 1, 3):
            fr, L = F[s]
            k.push(fr)
            nb = 4 if s == 0 else 3
            k.quad(0, L, -1.5, 0.6, 'beton_koyu', 0.8)
            for f in range(n):
                z = 0.6 + f * fh
                k.quad(0, L, z, z + 1.0, wall, 0.95)
                k.quad(0, L, z + 2.8, z + fh, wall, 0.95)
                for i in range(nb):
                    a, b = L * (i + 0.16) / nb, L * (i + 0.84) / nb
                    k.quad(L * i / nb, a, z + 1.0, z + 2.8, wall, 0.95)
                    k.quad(b, L * (i + 1) / nb, z + 1.0, z + 2.8, wall, 0.95)
                    k.pane(a, b, z + 1.0, z + 2.8, 'p_dukkan' if f == 0 and s == 0 else kind, 0.08)
            k.pop()
        top = 0.6 + n * fh
        plain(k, F[2][0], w, 0, top, wall, 0.8)
        k.box(x - w / 2 - 0.15, x + w / 2 + 0.15, y - 0.15, y + d, top, top + 1.0, wall, 1.0, skip='d')
        k.box(x - 2.2, x + 1.6, y + 4, y + 8, top + 1.0, top + 4.0, wall, 0.9, skip='d')
        k.lathe((x + 3.4, y + 6, top + 1.0), [(1.2, 0.6), (1.2, 2.6), (0.2, 3.1)], 'metal', 0.9, 9, cap0=True)
        k.box(x - 6 if w > 12 else x - 3.5, x - 3.4 if w > 12 else x - 2.6, y + 3, y + 6, top + 1.0, top + 2.4, 'metal', 0.8, skip='d')
    done(k, 'blok', 1700, ao=2.5, view=(0.8, -1, 0.15), dist=2.4)

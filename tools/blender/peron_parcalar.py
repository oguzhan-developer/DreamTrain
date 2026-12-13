"""Peron ve istasyon modelleri (StopSystem.js) — three.js koordinatlarıyla (bkz. dtcommon.T).

Peron modelleri SAĞ peron çerçevesindedir: x = perona iç kenardan (tren tarafı, x=0) arkaya doğru 0..4.2, y mutlak (peron üstü 0.9).
Sol peron için kodda Y ekseninde pi döndürülür (negatif ölçek yok); bu yüzden z'de simetrik modeller tek parça, simetrik olmayanlar (uç) iki yönde üretilir.
Parçalar uzun tekrarlar için segmenttir (4 m kenar, 2 m duvar+parmaklık, 8 m çatı); kodda döngüyle dizilir.
Renkler yuva adıyla (tugla, harc, tas ...) koddan verilir; buradaki renkler yalnızca önizleme içindir.
"""
import math

import bmesh
import bpy

import dtcommon
from dtcommon import G, add, box3, cylv, cylz, cylx, join_all, mat, reset, finish, tube3, lathe_v, torusz, sphere3, xy_extrude3, T, _obj_from_bm, low_bevels  # noqa: F401

H = 0.9   # peron üst yüzeyi
W = 4.2   # peron genişliği


def begin():
    reset()
    G.clear()


def end(prefix, budget, bevel_segments=1):
    low_bevels(bevel_segments)
    join_all(prefix)
    finish(budget=budget, lods=False)


def bxe(m, x0, x1, y0, y1, z0, z1, bevel=0.0, rot=(0, 0, 0)):
    """Uç değerleriyle kutu (three koordinatları)."""
    return box3('k', (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m, bevel=bevel, rot=rot)


def quad3(m, a, b, c, d):
    """Tek yüzlü dörtgen (three koordinatları, normal (b-a)x(c-b) yönünde)."""
    bm = bmesh.new()
    vs = [bm.verts.new(T(*p)) for p in (a, b, c, d)]
    bm.faces.new(vs)
    return add(m, _obj_from_bm('q', bm, m, False, recalc=False))


def zy_extrude3(m, poly, x0, x1, smooth=False):
    """(z, y) çokgenini x0..x1 arasında kalınlaştırır."""
    bm = bmesh.new()
    a = [bm.verts.new(T(x0, y, z)) for (z, y) in poly]
    b = [bm.verts.new(T(x1, y, z)) for (z, y) in poly]
    n = len(poly)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return add(m, _obj_from_bm('zy', bm, m, smooth))


def xz_prism3(m, poly, y0, y1, smooth=False):
    """(x, z) çokgenini y0..y1 arasında kalınlaştırır."""
    bm = bmesh.new()
    a = [bm.verts.new(T(x, y0, z)) for (x, z) in poly]
    b = [bm.verts.new(T(x, y1, z)) for (x, z) in poly]
    n = len(poly)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return add(m, _obj_from_bm('xz', bm, m, smooth))


# ------------------------------------------------------------------ peron gövdesi
def peron_kenar():
    """4 m'lik peron gövdesi dilimi (z -2..2): tuğla kaplamalı gövde (harç çekirdeği üstünde çıkıntılı sıra + kaymalı dikey derz),
    pahlı kenar taşı, derzli döşeme levhaları, sarı emniyet çizgisi."""
    begin()
    tugla = mat('tugla', '#9a5444', rough=0.9)
    harc = mat('harc', '#c9b7a2', rough=1.0)
    tas = mat('tas', '#d8cfc0', rough=0.85)
    kenar = mat('tas_kenar', '#eee6d8', rough=0.8)
    sari = mat('sari', '#f2c94c', rough=0.7)
    bxe(harc, 0.03, W - 0.03, -0.12, H - 0.12, -2, 2)
    bxe(tugla, W - 0.036, W - 0.03, -0.12, H - 0.12, -2, 2)  # arka yüz düz tuğla
    n = 5
    pitch = (H - 0.12 + 0.12) / n
    for c in range(n):
        y0 = -0.12 + pitch * c + 0.012
        y1 = y0 + pitch - 0.024
        bxe(tugla, 0.014, 0.045, y0, y1, -2, 2)
        zs = [(-1.5 + 0.5 * k) for k in range(7)] if c % 2 == 0 else [(-1.75 + 0.5 * k) for k in range(8)]
        for z in zs:
            quad3(harc, (0.012, y0, z - 0.006), (0.012, y0, z + 0.006), (0.012, y1, z + 0.006), (0.012, y1, z - 0.006))
    # kenar taşı ve levhalar (üst yüzey tam H)
    bxe(kenar, 0.0, 0.34, H - 0.12, H, -2, 2, bevel=0.012)
    w = (W - 0.354 - 0.024) / 3
    g = 0.006
    for i in range(3):
        x0 = 0.354 + i * (w + 0.012)
        cuts = [(-2, 0), (0, 2)] if i != 1 else [(-2, -1), (-1, 1), (1, 2)]
        for (a, b) in cuts:
            bxe(tas, x0, x0 + w, H - 0.12, H, a + g, b - g)
    bxe(sari, 0.55, 0.69, H - 0.003, H + 0.009, -2, 2)
    end('peron_', 700)


def _korkuluk_direk(x, z, m, top):
    """Yuvarlak korkuluk direği (8 kenar, kaide halkası, küre başlık)."""
    lathe_v('direk', [(0.0, H), (0.035, H), (0.035, H + 0.03), (0.022, H + 0.06), (0.02, top - 0.06), (0.03, top - 0.04),
                      (0.03, top - 0.02), (0.0, top)], (x, 0, z), m, sides=8)


def peron_uc(e):
    """Peron ucu (e=+1: +z ucu; orijin z=L/2): eğimli taş rampa, tuğla dayanak bloğu, yuvarlak direkli korkuluk."""
    begin()
    tugla = mat('tugla', '#9a5444', rough=0.9)
    harc = mat('harc', '#c9b7a2', rough=1.0)
    tas = mat('tas', '#d8cfc0', rough=0.85)
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    # rampa: 4.2 x 0.12 x 3.4, x ekseni etrafında e*0.27 rad
    rot = (math.degrees(e * 0.27), 0, 0)
    box3('rampa', (W, 0.12, 3.4), (W / 2, H / 2 - 0.25, e * 1.6), tas, bevel=0.012, rot=rot)
    for sx in (0.04, W - 0.04):  # yan kenar taşları
        box3('kenarlik', (0.08, 0.05, 3.4), (sx, H / 2 - 0.25 + 0.085, e * 1.6), tas, bevel=0.01, rot=rot)
    # dayanak bloğu: tuğla sıraları
    bxe(harc, 0.03, W - 0.03, 0.0, H - 0.5, e * 0.0, e * 2.0) if e > 0 else bxe(harc, 0.03, W - 0.03, 0.0, H - 0.5, -2.0, 0.0)
    zf = e * 2.0
    for c in range(2):
        y0 = 0.012 + 0.2 * c
        bxe(tugla, 0.014, W - 0.014, y0, y0 + 0.176, min(0, zf) + 0.012, max(0, zf) - 0.012)
    # korkuluk: direkler x = 0.9, 1.4 ... 4.1; üst ve orta ray
    zr = e * -0.1
    x = 0.9
    while x < W:
        _korkuluk_direk(x, zr, demir, H + 1.0)
        x += 0.5
    cylx('ust_ray', 0.026, W - 0.9, (0.9 + (W - 0.9) / 2, H + 1.0, zr), demir, sides=8)
    cylx('orta_ray', 0.02, W - 0.9, (0.9 + (W - 0.9) / 2, H + 0.55, zr), demir, sides=8)
    end('peron_', 1300)


# ------------------------------------------------------------------ arka duvar + parmaklık
def peron_duvar():
    """2 m'lik arka sınır dilimi (z -1..1): tuğla duvar (çıkıntılı sıralar), pahlı taş başlık, dökme demir parmaklık
    (8 kare kesitli mızraklı çubuk, iki ray, ortada yuvarlak direk). Duvar ekseni x = 4.1."""
    begin()
    tugla = mat('tugla', '#9a5444', rough=0.9)
    harc = mat('harc', '#c9b7a2', rough=1.0)
    bas = mat('tas_bas', '#eee6d8', rough=0.8)
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    xb = W - 0.1
    bxe(harc, xb - 0.1, xb + 0.1, H, H + 0.6, -1, 1)
    for c in range(2):
        y0 = H + 0.012 + 0.3 * c
        for (a, b) in ((xb - 0.11, xb - 0.07), (xb + 0.07, xb + 0.11)):
            bxe(tugla, a, b, y0, y0 + 0.276, -1, 1)
    bxe(bas, xb - 0.15, xb + 0.15, H + 0.6, H + 0.66, -1, 1)
    bxe(demir, xb - 0.025, xb + 0.025, H + 1.475, H + 1.525, -1, 1)
    bxe(demir, xb - 0.02, xb + 0.02, H + 0.93, H + 0.97, -1, 1)
    for k in range(8):
        z = -0.875 + 0.25 * k
        lathe_v('mizrak', [(0.0175, H + 0.66), (0.0175, H + 1.5), (0.034, H + 1.54), (0.0, H + 1.65)], (xb, 0, z), demir, sides=4, cap=False)
    lathe_v('direk', [(0.04, H + 0.66), (0.04, H + 0.7), (0.026, H + 0.74), (0.026, H + 1.5),
                      (0.036, H + 1.56), (0.0, H + 1.62)], (xb, 0, 0), demir, sides=6, cap=False)
    end('peron_', 340)


# ------------------------------------------------------------------ kanopi
def peron_sutun():
    """Kanopi sütunu (orijin: sütun ekseni x=3.5, z=0; y mutlak): kaide, halkalı gövde, başlık, konsol kolu ve volüt."""
    begin()
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    demir2 = mat('demir2', '#46506a', metal=0.6, rough=0.5)
    altin = mat('altin', '#d9a441', metal=0.8, rough=0.35)
    cx = W - 0.7
    box3('plint', (0.42, 0.16, 0.42), (cx, H + 0.08, 0), demir2, bevel=0.015)
    lathe_v('kaide', [(0.2, H + 0.16), (0.2, H + 0.19), (0.16, H + 0.23), (0.15, H + 0.29), (0.118, H + 0.33), (0.105, H + 0.4)], (cx, 0, 0), demir, sides=8)
    lathe_v('govde', [(0.105, H + 0.4), (0.108, 1.6), (0.102, 3.0), (0.092, 4.1), (0.09, 4.5)], (cx, 0, 0), demir, sides=10, cap=False)
    for y in (1.45, 4.35):
        lathe_v('halka', [(0.1, y - 0.035), (0.124, y - 0.02), (0.124, y + 0.02), (0.1, y + 0.035)], (cx, 0, 0), altin, sides=8, cap=False)
    lathe_v('baslik', [(0.09, 4.5), (0.15, 4.53), (0.21, 4.58), (0.22, 4.64), (0.19, 4.68)], (cx, 0, 0), demir2, sides=8)
    box3('abaküs', (0.42, 0.06, 0.42), (cx, 4.71, 0), demir2, bevel=0.012)
    # konsol kolu: trene doğru (x azalır) 2.6 m kiriş + kavisli destek + volüt halkası; arkaya kısa dayanak
    box3('kiris', (2.6, 0.08, 0.08), (cx - 1.6, 4.68, 0), demir)
    pts = []
    for i in range(7):
        a = math.pi / 2 * i / 6
        pts.append((cx - 0.14 - 1.5 * math.sin(a), 4.05 + 0.6 * (1 - math.cos(a)) * 1.0, 0))
    tube3('destek', pts, 0.026, demir, sides=6)
    torusz('voluet', 0.2, 0.022, (cx - 0.7, 4.38, 0), demir, major=12, minor=4)
    box3('arka', (0.7, 0.07, 0.07), (cx + 0.35, 4.6, 0), demir, rot=(0, 0, 28.6))
    end('peron_', 700)


def peron_cati():
    """8 m'lik çatı dilimi (z -4..4): eğik (6.9°) bindirme kaplama, dikme derzler, olukla saçak, krem alt tavan + kirişler,
    saçak tahtası, altın şerit, dişli dantel. Orijin x=0 iç kenar; roof merkezi x=1.9, y=4.95."""
    begin()
    cati = mat('cati', '#6a4a7a', rough=0.7)
    catid = mat('cati_koyu', '#4e3660', rough=0.7)
    krem = mat('krem', '#f0e2c4', rough=0.8)
    altin = mat('altin', '#d9a441', metal=0.8, rough=0.35)
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    th = 0.12
    deg = math.degrees(th)
    rcx, rcy = W / 2 - 0.2, 4.95
    rw = W + 0.9

    def on(ox, oy):  # çatı düzlemine göre ofset -> dünya (merkez etrafında th döner)
        return (rcx + ox * math.cos(th) - oy * math.sin(th), rcy + ox * math.sin(th) + oy * math.cos(th))

    x, y = on(0, 0)
    box3('kaplama', (rw, 0.1, 8), (x, y, 0), cati, bevel=0.012, rot=(0, 0, deg))
    for i in range(9):
        ox = -rw / 2 + 0.3 + i * ((rw - 0.6) / 8)
        x, y = on(ox, 0.07)
        box3('derz', (0.05, 0.05, 8), (x, y, 0), catid, rot=(0, 0, deg))
    x, y = on(-rw / 2 + 0.02, -0.07)
    tube3('oluk', [(x, y, -4), (x, y, 4)], 0.055, demir, sides=8)
    x, y = on(0, -0.1)
    box3('tavan', (rw - 0.2, 0.04, 8), (x, y - 0.0, 0), krem, rot=(0, 0, deg))
    for z in (-3, -1, 1, 3):
        x, y = on(0, -0.18)
        box3('kiris_c', (rw - 0.3, 0.1, 0.1), (x, y, z), krem, rot=(0, 0, deg))
    box3('sacak', (0.12, 0.35, 8), (-0.25, 4.75, 0), krem, bevel=0.012)
    box3('sacak_serit', (0.03, 0.04, 8), (-0.32, 4.9, 0), altin)
    poly = []
    for k in range(20):
        z0 = -4 + 0.4 * k
        poly += [(z0, 4.6), (z0 + 0.2, 4.46)]
    poly += [(4, 4.6), (4, 4.65), (-4, 4.65)]
    zy_extrude3(krem, poly, -0.30, -0.20)
    end('peron_', 480)


def peron_fener_direk():
    """Fener direği (orijin: eksen, y mutlak): kaideli, flütlü, altın halkalı gövde; köşe direkli fener kafesi, şapka ve ucu. Işık kısmı PlatformDecor'da."""
    begin()
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    demir2 = mat('demir2', '#46506a', metal=0.6, rough=0.5)
    altin = mat('altin', '#d9a441', metal=0.8, rough=0.35)
    lathe_v('kaide', [(0.15, H), (0.15, H + 0.05), (0.12, H + 0.09), (0.12, H + 0.22), (0.085, H + 0.27), (0.06, H + 0.33)], (0, 0, 0), demir2, sides=8)
    lathe_v('govde', [(0.052, H + 0.33), (0.045, 2.0), (0.038, 3.3)], (0, 0, 0), demir, sides=8, cap=False)
    lathe_v('halka', [(0.042, 1.965), (0.062, 1.985), (0.062, 2.015), (0.042, 2.035)], (0, 0, 0), altin, sides=8, cap=False)
    lathe_v('yaka', [(0.04, 3.2), (0.07, 3.22), (0.07, 3.27), (0.05, 3.3)], (0, 0, 0), demir2, sides=8, cap=False)
    lathe_v('taban', [(0.0, 3.28), (0.2, 3.28), (0.21, 3.3), (0.2, 3.33), (0.17, 3.35), (0.0, 3.35)], (0, 0, 0), demir, sides=8)
    for ax in (-0.13, 0.13):
        for az in (-0.13, 0.13):
            box3('kose', (0.03, 0.46, 0.03), (ax, 3.58, az), demir)
    lathe_v('sapka', [(0.24, 3.8), (0.24, 3.83), (0.2, 3.86), (0.13, 3.93), (0.06, 4.0), (0.035, 4.04)], (0, 0, 0), demir, sides=8)
    lathe_v('uc', [(0.0, 4.03), (0.035, 4.04), (0.042, 4.07), (0.03, 4.1), (0.0, 4.115)], (0, 0, 0), altin, sides=8)
    end('peron_', 500)


# ------------------------------------------------------------------ asma saat, tabela çerçevesi, askı
def peron_saat():
    """Çift yüzlü asma saat (orijin: kadran merkezi): askı çubuğu, gövde, iki pirinç çerçeve, kadran, çentikler, akrep/yelkovan."""
    begin()
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    altin = mat('altin', '#d9a441', metal=0.8, rough=0.35)
    kadran = mat('kadran', '#faf4e4', rough=0.6)
    ibre = mat('ibre', '#1a1a1a', rough=0.5)
    cylv('as', 0.014, 0.8, (0, 0.65, 0), demir, sides=6)
    lathe_v('as_baslik', [(0.0, 1.0), (0.05, 1.0), (0.05, 1.03), (0.02, 1.06), (0.0, 1.06)], (0, 0, 0), altin, sides=8)
    lathe_v('as_alt', [(0.03, 0.3), (0.03, 0.36), (0.0, 0.42)], (0, 0, 0), altin, sides=8)
    cylz('govde', 0.35, 0.18, (0, 0, 0), demir, sides=28)
    for f in (-1, 1):
        torusz('cerceve', 0.335, 0.03, (0, 0, f * 0.09), altin, major=24, minor=5)
        cylz('kadran', 0.3, 0.012, (0, 0, f * 0.092), kadran, sides=28)
        for i in range(12):
            a = i / 12 * math.pi * 2
            box3('centik', (0.015, 0.07 if i % 3 == 0 else 0.04, 0.005), (math.sin(a) * 0.25, math.cos(a) * 0.25, f * 0.1), ibre, rot=(0, 0, -math.degrees(a)))
        box3('akrep', (0.025, 0.16, 0.005), (f * 0.05, 0.05, f * 0.104), ibre, rot=(0, 0, f * -math.degrees(0.8)))
        box3('yelkovan', (0.018, 0.22, 0.005), (f * -0.03, 0.1, f * 0.106), ibre, rot=(0, 0, f * math.degrees(0.3)))
        cylz('mil', 0.02, 0.012, (0, 0, f * 0.11), altin, sides=8)
    end('peron_', 1400)


def peron_tabela_cercevesi():
    """Tabela çerçevesi (orijin: tabela merkezi; z boyunca 4.36 m, y +-0.36): pahlı pirinç çıtalar, kenar dikmeleri, köşe gülleri, tepe ucu."""
    begin()
    altin = mat('altin', '#d9a441', metal=0.8, rough=0.35)
    for sy in (-1, 1):
        box3('yatay', (0.09, 0.07, 4.36), (0, sy * 0.36, 0), altin, bevel=0.012)
        box3('kenarlik', (0.05, 0.035, 4.2), (0, sy * 0.3, 0), altin, bevel=0.006)
    for sz in (-1, 1):
        box3('dikey', (0.09, 0.79, 0.08), (0, 0, sz * 2.14), altin, bevel=0.012)
        box3('dikey_ic', (0.05, 0.62, 0.035), (0, 0, sz * 2.085), altin, bevel=0.006)
        lathe_v('uc', [(0.0, 0.395), (0.035, 0.395), (0.04, 0.42), (0.055, 0.45), (0.04, 0.48), (0.0, 0.5)], (0, 0, sz * 2.14), altin, sides=8)
        for sy in (-1, 1):
            sphere3('gul', 0.04, (0.04, sy * 0.36, sz * 2.14), altin, segs=8, rings=5)
    end('peron_', 750)


def peron_asi():
    """Tabela askısı (orijin: alt göz; 0.55 m yukarı): çubuk, alt halka, tavan flanşı."""
    begin()
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    altin = mat('altin', '#d9a441', metal=0.8, rough=0.35)
    cylv('cubuk', 0.014, 0.5, (0, 0.28, 0), demir, sides=6)
    torusz('goz', 0.032, 0.009, (0, 0.03, 0), altin, major=10, minor=4)
    lathe_v('flans', [(0.05, 0.5), (0.05, 0.53), (0.03, 0.56), (0.0, 0.56)], (0, 0, 0), altin, sides=8)
    end('peron_', 200)


# ------------------------------------------------------------------ kedi, çiçek, kabartma
def peron_kedi_govde():
    """Bankta kıvrılmış uyuyan kedi (gövde+baş; yüz +x'e bakar, orijin yere oturduğu nokta). 'govde' yuvası tüy rengi."""
    begin()
    g = mat('govde', '#d8913a', rough=0.95)
    acik = mat('acik', '#f2e2c8', rough=0.95)
    koyu = mat('goz', '#2a2a2a', rough=0.6)
    pembe = mat('burun', '#d98a8a', rough=0.7)
    sphere3('govde', 0.25, (0, 0.12, 0), g, scale=(1, 0.52, 0.68), segs=16, rings=10)
    sphere3('kalca', 0.12, (-0.1, 0.1, 0.0), g, scale=(1, 0.9, 1), segs=12, rings=8)
    sphere3('karin', 0.15, (0.02, 0.06, 0.12), acik, scale=(1, 0.4, 0.67), segs=12, rings=6)
    sphere3('bas', 0.1, (0.22, 0.17, 0.1), g, segs=14, rings=10)
    sphere3('burun_bolgesi', 0.05, (0.3, 0.145, 0.1), acik, scale=(1, 0.8, 1.1), segs=8, rings=6)
    sphere3('burun', 0.014, (0.345, 0.155, 0.1), pembe, segs=6, rings=4)
    for dz in (-0.045, 0.045):
        box3('goz', (0.006, 0.01, 0.035), (0.305, 0.188, 0.1 + dz), koyu)
    for dz in (-0.07, 0.07):
        cylv('kulak', 0.04, 0.09, (0.25, 0.3, 0.1 + dz), g, sides=4, r2=0.004)
    for dz in (0.03, 0.18):
        sphere3('pati', 0.05, (0.2, 0.025, dz), acik, scale=(1.3, 0.55, 0.9), segs=8, rings=5)
    end('peron_', 1150)


def peron_kedi_kuyruk():
    """Kedi kuyruğu (orijin: dönme ekseni, -x'e uzanır, ucu yukarı kıvrık)."""
    begin()
    g = mat('govde', '#d8913a', rough=0.95)
    pts = [(0, 0, 0), (-0.07, 0.003, 0.005), (-0.14, 0.012, 0.0), (-0.2, 0.03, -0.01), (-0.245, 0.06, -0.01), (-0.265, 0.1, 0.0), (-0.262, 0.14, 0.0)]
    tube3('kuyruk', pts, 0.035, g, sides=6)
    sphere3('uc', 0.036, (-0.262, 0.145, 0.0), g, segs=8, rings=5)
    end('peron_', 220)


def peron_cicek():
    """Küçük çiçek (çap ~1, orijin merkez): beş taç yaprağı ve göbek. Renkler beyaz/gölge çarpanı: örnek rengi (biyom paleti) ile çarpılır."""
    begin()
    tac = mat('tac', '#ffffff', rough=0.8)
    gobek = mat('gobek', '#e0d8b8', rough=0.8)
    for i in range(5):
        a = i / 5 * math.pi * 2
        sphere3('yaprak', 0.2, (math.cos(a) * 0.3, 0.0, math.sin(a) * 0.3), tac, scale=(1, 0.55, 1), segs=6, rings=4)
    sphere3('gobek', 0.14, (0, 0.04, 0), gobek, segs=6, rings=4)
    end('peron_', 220)


def peron_kabartma():
    """Kabartmalı uyarı noktası (çap 1, yükseklik 1, orijin tabanın ortası değil geometrik merkez): 5 yüzlü yuvarlak tepe. Rengi örnek verir."""
    begin()
    m = mat('nokta', '#ffffff', rough=0.6)
    lathe_v('nokta', [(0.5, -0.5), (0.3, 0.3), (0.0, 0.5)], (0, 0, 0), m, sides=5, cap=False)
    end('peron_', 30, bevel_segments=1)


# ------------------------------------------------------------------ bekleme salonu (kademeli yükseltme; orijin: kulübe merkezi x,z; y mutlak, zemin = H)
def _salon_mats():
    return dict(
        ahsap=mat('ahsap', '#4a2e1a', rough=0.85), bank=mat('bank', '#6a4428', rough=0.85), cati=mat('cati', '#2a4a7a', rough=0.7),
        altin=mat('altin', '#d9a441', metal=0.8, rough=0.35), demir=mat('demir', '#2e3440', metal=0.6, rough=0.5))


def peron_salon_1():
    """Salon 1: dört ahşap direk, pirinç kenarlı çatı, perona bakan ahşap bank (tahta oturak, sırtlık, dökme demir yanlıklar)."""
    begin()
    k = _salon_mats()
    for dz in (-1.6, 1.6):
        for dx in (-0.6, 0.6):
            box3('direk', (0.12, 2.2, 0.12), (dx, H + 1.1, dz), k['ahsap'], bevel=0.012)
            box3('ayak', (0.18, 0.08, 0.18), (dx, H + 0.04, dz), k['demir'], bevel=0.01)
    box3('cati', (1.7, 0.14, 3.8), (0, H + 2.3, 0), k['cati'], bevel=0.02)
    box3('cati_ust', (1.2, 0.08, 3.4), (0, H + 2.4, 0), k['cati'], bevel=0.015)
    box3('kenar', (1.8, 0.04, 3.9), (0, H + 2.37, 0), k['altin'], bevel=0.008)
    _bank(k, 0.5, 1)
    end('peron_', 1400)


def _bank(k, bx, dirx, sirt=True):
    """Bank: üç oturak tahtası, iki yanlık, (sırtlık). Orijin yere oturan merkez."""
    for i in range(3):
        box3('oturak', (0.125, 0.05, 2.6), (bx + (i - 1) * 0.13, H + 0.45, 0), k['bank'], bevel=0.006)
    for dz in (-1.2, 1.2):
        box3('yanlik', (0.36, 0.05, 0.06), (bx, H + 0.4, dz), k['demir'])
        for dx in (-0.15, 0.15):
            box3('bacak', (0.05, 0.4, 0.05), (bx + dx, H + 0.2, dz), k['demir'])
    if sirt:
        for i in range(3):
            box3('sirt', (0.06, 0.15, 2.6), (bx + dirx * 0.2, H + 0.62 + i * 0.17, 0), k['bank'], bevel=0.006)
        for dz in (-1.2, 1.2):
            box3('sirt_destek', (0.05, 0.6, 0.06), (bx + dirx * 0.2, H + 0.8, dz), k['demir'])


def _fener(k, z):
    cylv('zincir', 0.008, 0.25, (0, H + 2.15, z), k['demir'], sides=4)
    lathe_v('fener', [(0.0, H + 1.82), (0.05, H + 1.82), (0.07, H + 1.9), (0.07, H + 2.0), (0.04, H + 2.04), (0.0, H + 2.06)], (0, 0, z), k['altin'], sides=8)


def peron_salon_2():
    """Salon 2 (+1. seviye eki): ikinci bank (karşıya bakan) ve pirinç asma fener."""
    begin()
    k = _salon_mats()
    _bank(k, -0.5, -1, sirt=False)
    _fener(k, 1.7)
    end('peron_', 700)


def peron_salon_3():
    """Salon 3 (+1. seviye eki): arka cam duvar (çıta ve pervazlı üç cam), iki saksı bitkisi."""
    begin()
    k = _salon_mats()
    cam = mat('cam', '#9fc4e8', rough=0.1)
    saksi = mat('saksi', '#8a4a2a', rough=0.9)
    yesil = mat('yesil', '#4f9a5a', rough=0.9)
    cicek = mat('cicek', '#f2a7c3', rough=0.8)
    for i in range(3):
        z = -1.0 + i * 1.0
        box3('cam', (0.04, 1.1, 0.94), (0.62, H + 1.45 - 0.45, z), cam)
    box3('pervaz_ust', (0.07, 0.05, 3.2), (0.62, H + 2.02 - 0.45, 0), k['altin'], bevel=0.008)
    box3('pervaz_alt', (0.07, 0.05, 3.2), (0.62, H + 0.88 - 0.45, 0), k['altin'], bevel=0.008)
    for z in (-1.5, -0.5, 0.5, 1.5):
        box3('cita', (0.06, 1.1, 0.04), (0.62, H + 1.0, z), k['altin'])
    for dz in (-1.75, 1.75):
        lathe_v('saksi', [(0.0, H), (0.1, H), (0.14, H + 0.34), (0.15, H + 0.36), (0.15, H + 0.4), (0.12, H + 0.4), (0.0, H + 0.34)], (-0.6, 0, dz), saksi, sides=10)
        sphere3('calı', 0.22, (-0.6, H + 0.6, dz), yesil, segs=10, rings=7)
        sphere3('calı2', 0.14, (-0.7, H + 0.52, dz + 0.08), yesil, segs=8, rings=5)
        sphere3('cicek', 0.07, (-0.55, H + 0.78, dz + 0.06), cicek, segs=8, rings=5)
    end('peron_', 1200)


def peron_salon_4():
    """Salon 4 (+1. seviye eki): perona bakan alınlık ve pirinç levha, çatı topuzu, ikinci fener, bordo minderler."""
    begin()
    k = _salon_mats()
    minder = mat('minder', '#b0384a', rough=0.9)
    box3('alinlik', (0.06, 0.4, 2.2), (-0.85, H + 2.55 - 0.05, 0), k['cati'], bevel=0.01)
    box3('levha', (0.02, 0.3, 2.0), (-0.88, H + 2.5, 0), k['altin'], bevel=0.005)
    lathe_v('topuz', [(0.0, H + 2.47), (0.09, H + 2.47), (0.1, H + 2.53), (0.07, H + 2.6), (0.12, H + 2.66), (0.08, H + 2.74), (0.0, H + 2.78)], (0, 0, 0), k['altin'], sides=10)
    _fener(k, -1.7)
    for bxx in (0.5, -0.5):
        box3('minder', (0.36, 0.05, 2.5), (bxx, H + 0.495, 0), minder, bevel=0.012)
    end('peron_', 1000)


# ------------------------------------------------------------------ gazete büfesi tentesi
def istasyon_tente():
    """Çizgili büfe tentesi (orijin: tentenin ortası, 0.45 rad eğimli; 12 şerit 0.68 m): kumaş şeritleri, sivri dilimli volan, demir kenar çubukları."""
    begin()
    kirmizi = mat('kirmizi', '#c83a4a', rough=0.9)
    krem = mat('krem', '#f0e2c4', rough=0.9)
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    th = 0.45
    deg = math.degrees(th)
    for i in range(12):
        m = kirmizi if i % 2 == 0 else krem
        zc = (i - 5.5) * 0.68
        box3('serit', (1.2, 0.04, 0.68 - 0.004), (0, 0, zc), m, rot=(0, 0, deg))
        # volan: alçak (x azalan) kenardan aşağı sarkan dilimli şerit
        ex, ey = -0.6 * math.cos(th), -0.6 * math.sin(th)
        z0 = zc - 0.338
        zy_extrude3(m, [(z0, ey + 0.01), (z0 + 0.676, ey + 0.01), (z0 + 0.676, ey - 0.03), (z0 + 0.6, ey - 0.1), (z0 + 0.34, ey - 0.15), (z0 + 0.08, ey - 0.1), (z0, ey - 0.03)], ex - 0.03, ex - 0.005)
    for sx in (-0.6, 0.6):
        ex, ey = sx * math.cos(th), sx * math.sin(th)
        tube3('kenar_cubuk', [(ex, ey - 0.03, -4.08), (ex, ey - 0.03, 4.08)], 0.016, demir, sides=6)
        for sz in (-4.08, 4.08):
            sphere3('top', 0.03, (ex, ey - 0.03, sz), demir, segs=8, rings=5)
    end('istasyon_', 800)


# ------------------------------------------------------------------ istasyon binası (orijin: bina merkezi x, z=0; cephe +x'te x=2.6; y mutlak)
def _kes(a, b, engeller):
    """[a, b] aralığından engel aralıklarını çıkarır."""
    out = [(a, b)]
    for (e0, e1) in engeller:
        nxt = []
        for (s0, s1) in out:
            if e1 <= s0 or e0 >= s1:
                nxt.append((s0, s1))
                continue
            if e0 > s0:
                nxt.append((s0, e0))
            if e1 < s1:
                nxt.append((e1, s1))
        out = nxt
    return [(s0, s1) for (s0, s1) in out if s1 - s0 > 0.05]


def _yuz(bm, vs):
    out = []
    for v in vs:
        if not out or out[-1] is not v:
            out.append(v)
    if len(out) > 1 and out[0] is out[-1]:
        out.pop()
    if len(out) >= 3:
        bm.faces.new(out)


def _kirma_cati(m, a, b, h, y0, n, lip=0.025, e=0.03):
    """Kırma çatı (taban ±a x ±b, yükseklik h, mahya z ekseninde ±(b-a)): n sıra bindirmeli kiremit kuşağı, alt yüzü kapalı."""
    bm = bmesh.new()
    cache = {}

    def V(x, y, z):
        key = (round(x, 5), round(y, 5), round(z, 5))
        if key not in cache:
            cache[key] = bm.verts.new(T(x, y, z))
        return cache[key]

    def ring(t, ex, dy):
        hx, hz = max(a * (1 - t), 0.0), b - a * t
        hx2 = hx + ex if hx > 1e-6 else hx
        return [V(-hx2, y0 + h * t + dy, -(hz + ex)), V(hx2, y0 + h * t + dy, -(hz + ex)), V(hx2, y0 + h * t + dy, hz + ex), V(-hx2, y0 + h * t + dy, hz + ex)]

    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        S0 = ring(t0, e, 0.0)
        T1 = ring(t1, 0.0, 0.0)
        L0 = ring(t0, e, -lip)
        for k in range(4):
            j = (k + 1) % 4
            _yuz(bm, [S0[k], T1[k], T1[j], S0[j]] if False else [S0[j], S0[k], T1[k], T1[j]])
            _yuz(bm, [L0[j], L0[k], S0[k], S0[j]])
    base = ring(0.0, e, -lip)
    _yuz(bm, [base[0], base[1], base[2], base[3]])
    return add(m, _obj_from_bm('cati', bm, m, False))


def istasyon_bina():
    """İstasyon binası: temel + taş döşeme, harç çekirdekli tuğla cephe (çıkıntılı sıralar; pencere/kapı/gişe çevresi boşaltılır),
    köşe taşları, korniş ve konsollar, gişe açıklığı (ölçüler StopSystem.G ile aynı) ve altın çerçevesi, dört pencere (kasa, cam, çıta,
    denizlik, lento, jaluzili panjur), kemerli çift kanat kapı, BİLET levhası, kiremit kuşaklı kırma çatı, mahya, baca."""
    begin()
    tugla = mat('tugla', '#9a5444', rough=0.9)
    harc = mat('harc', '#c9b7a2', rough=1.0)
    tas = mat('tas', '#d8cfc0', rough=0.85)
    krem = mat('krem', '#f0e2c4', rough=0.8)
    yesil = mat('yesil', '#3f7a4a', rough=0.8)
    cam = mat('cam', '#2a3a5a', rough=0.1)
    ahsap = mat('ahsap', '#8a5a3a', rough=0.85)
    ahsap_k = mat('ahsap_koyu', '#5e3a22', rough=0.85)
    altin = mat('altin', '#d9a441', metal=0.8, rough=0.35)
    cati = mat('cati_koyu', '#4e3660', rough=0.7)
    demir = mat('demir', '#2e3440', metal=0.6, rough=0.5)
    F = 2.6  # cephe
    # temel, taş döşeme, kaide
    bxe(tugla, -2.8, 2.8, -0.1, H - 0.12, -10.3, 10.3)
    bxe(tas, -2.8, 2.8, H - 0.12, H, -10.3, 10.3, bevel=0.012)
    bxe(tugla, -2.6, 2.0, H, H + 3.2, -10, 10)
    # ön duvar: gişe açıklığı çevresinde parçalı (ölçüler G ile aynı)
    g0, g1, gy0, gy1 = -6.1, -5.2, H + 1.1, H + 2.1
    for (z0, z1, y0, y1) in ((-10, g0, H, H + 3.2), (g1, 10, H, H + 3.2), (g0, g1, H, gy0), (g0, g1, gy1, H + 3.2)):
        bxe(harc, 2.0, F, y0, y1, z0, z1)
    bxe(tas, -2.65, 2.65, H, H + 0.4, -10.05, 10.05, bevel=0.01)
    bxe(krem, -2.7, 2.7, H + 3.14, H + 3.36, -10.1, 10.1, bevel=0.015)
    for z in range(-9, 10, 2):
        bxe(krem, F - 0.05, F + 0.14, H + 2.98, H + 3.14, z - 0.1, z + 0.1)  # konsol
    # köşe taşları (dönüşümlü uzun/kısa)
    for sx in (-1, 1):
        for sz in (-1, 1):
            for i in range(9):
                y0 = H + 0.4 + i * 0.31
                lx, lz = (0.45, 0.2) if i % 2 == 0 else (0.2, 0.45)
                cx = sx * (2.65 - lx / 2)
                cz = sz * (10.05 - lz / 2)
                bxe(tas, cx - lx / 2, cx + lx / 2, y0, y0 + 0.28, cz - lz / 2, cz + lz / 2)
    # ön cephe tuğla sıraları: kapı, pencere ve gişe açıklığı boşaltılır
    wins = (-7.5, -3.8, 3.8, 7.5)
    c = 0
    y = H + 0.45
    while y + 0.2 < H + 3.12:
        yb = y + 0.2
        eng = [(-1.1, 1.1)]
        for wz in wins:
            if yb > H + 0.82 and y < H + 2.9:
                eng.append((wz - 1.0, wz + 1.0))  # kasa + panjurlar
        if yb > gy0 - 0.1 and y < gy1 + 0.1:
            eng.append((g0 - 0.12, g1 + 0.12))
        eng.sort()
        for (a, b) in _kes(-9.6, 9.6, eng):
            bxe(tugla, F, F + 0.014, y + 0.015, yb - 0.015, a, b)
        y += 0.2
        c += 1
    # gişe açıklığı çerçevesi (açıklığın içine girmez)
    for (x0, x1, y0, y1, z0, z1) in ((F, F + 0.05, gy1, gy1 + 0.1, g0 - 0.1, g1 + 0.1), (F, F + 0.05, gy0 - 0.1, gy0, g0 - 0.1, g1 + 0.1),
                                     (F, F + 0.05, gy0, gy1, g0 - 0.1, g0), (F, F + 0.05, gy0, gy1, g1, g1 + 0.1)):
        bxe(altin, x0, x1, y0, y1, z0, z1, bevel=0.006)
    bxe(tas, F, F + 0.2, gy0 - 0.16, gy0 - 0.1, g0 - 0.16, g1 + 0.16, bevel=0.008)  # tezgâh pervazı
    # pencereler
    for wz in wins:
        yc = H + 1.75
        for (z0, z1, y0, y1) in ((wz - 0.65, wz + 0.65, yc + 0.75, yc + 0.85), (wz - 0.65, wz + 0.65, yc - 0.85, yc - 0.75),
                                 (wz - 0.65, wz - 0.55, yc - 0.85, yc + 0.85), (wz + 0.55, wz + 0.65, yc - 0.85, yc + 0.85)):
            bxe(krem, F, F + 0.1, y0, y1, z0, z1, bevel=0.008)
        bxe(cam, F, F + 0.05, yc - 0.75, yc + 0.75, wz - 0.55, wz + 0.55)
        bxe(krem, F, F + 0.075, yc - 0.75, yc + 0.75, wz - 0.015, wz + 0.015)
        bxe(krem, F, F + 0.075, yc + 0.18, yc + 0.22, wz - 0.55, wz + 0.55)
        bxe(krem, F, F + 0.075, yc - 0.22, yc - 0.18, wz - 0.55, wz + 0.55)
        bxe(tas, F, F + 0.19, yc - 0.92, yc - 0.85, wz - 0.725, wz + 0.725, bevel=0.01)  # denizlik
        bxe(tas, F, F + 0.1, yc + 0.85, yc + 1.03, wz - 0.8, wz + 0.8, bevel=0.01)  # lento
        bxe(tas, F, F + 0.13, yc + 0.85, yc + 1.12, wz - 0.12, wz + 0.12, bevel=0.01)  # kilit taşı
        for sz in (-1, 1):  # panjur: panel, çerçeve çıtaları, eğik jaluzi çıtaları
            zc = wz + sz * 0.8
            bxe(yesil, F, F + 0.025, yc - 0.8, yc + 0.8, zc - 0.14, zc + 0.14)
            for sy in (-1, 1):
                bxe(yesil, F, F + 0.05, yc + sy * 0.76 - 0.04, yc + sy * 0.76 + 0.04, zc - 0.14, zc + 0.14)
            for k in range(6):
                yy = yc - 0.55 + k * 0.22
                box3('jaluzi', (0.02, 0.06, 0.22), (F + 0.04, yy, zc), yesil, rot=(0, 0, 35))
    # kemerli çift kanat kapı
    cy = H + 1.95
    r0, r1 = 0.8, 0.92
    for sz in (-1, 1):
        bxe(krem, F, F + 0.1, H, cy, sz * 0.8 if sz > 0 else -0.92, 0.92 if sz > 0 else -0.8, bevel=0.008)
    arc_o = [(r1 * math.cos(math.pi * i / 12), cy + r1 * math.sin(math.pi * i / 12)) for i in range(13)]
    arc_i = [(r0 * math.cos(math.pi * (12 - i) / 12), cy + r0 * math.sin(math.pi * (12 - i) / 12)) for i in range(13)]
    zy_extrude3(krem, arc_o + arc_i, F, F + 0.1)
    bxe(tas, F, F + 0.13, cy + r1 - 0.02, cy + r1 + 0.15, -0.12, 0.12, bevel=0.01)
    bxe(ahsap_k, F, F + 0.04, H, cy, -0.8, 0.8)
    zy_extrude3(cam, [(r0 * math.cos(math.pi * i / 12), cy + r0 * math.sin(math.pi * i / 12)) for i in range(13)], F, F + 0.03)
    for ang in (45, 90, 135):
        box3('yelpaze', (0.05, 0.78, 0.025), (F + 0.025, cy + 0.39 * math.sin(math.radians(ang)), 0.39 * math.cos(math.radians(ang))), krem, rot=(ang - 90, 0, 0))
    bxe(krem, F, F + 0.055, cy - 0.01, cy + 0.01, -0.8, 0.8)
    bxe(ahsap, F, F + 0.07, H, cy, -0.015, 0.015)
    for sz in (-1, 1):
        for (y0, y1) in ((H + 0.12, H + 0.95), (H + 1.05, cy - 0.12)):
            bxe(ahsap, F, F + 0.06, y0, y1, sz * 0.12 if sz > 0 else -0.7, 0.7 if sz > 0 else -0.12, bevel=0.006)
        sphere3('tokmak', 0.04, (F + 0.09, H + 1.15, sz * 0.2), altin, segs=8, rings=5)
    # BİLET levhası
    bxe(ahsap_k, F, F + 0.06, H + 2.92, H + 3.18, -0.8, 0.8, bevel=0.008)
    bxe(altin, F + 0.06, F + 0.066, H + 2.95, H + 3.15, -0.76, 0.76)
    _yazi('BİLET', altin, (F + 0.066, H + 3.05, 0), 0.15, 0.012)
    # çatı: kiremit kuşaklı kırma çatı, saçak tahtası, mahya, kalçalıklar
    ry = H + 3.35
    _kirma_cati(cati, 3.0, 10.6, 1.9, ry, 12)
    for (x0, x1, z0, z1) in ((-3.03, 3.03, -10.66, -10.62), (-3.03, 3.03, 10.62, 10.66), (-3.03, -2.99, -10.66, 10.66), (2.99, 3.03, -10.66, 10.66)):
        bxe(krem, x0, x1, ry - 0.07, ry - 0.0, z0, z1)
    tube3('mahya', [(0, ry + 1.93, -7.7), (0, ry + 1.93, 7.7)], 0.07, altin, sides=8)
    for sx in (-1, 1):
        for sz in (-1, 1):
            tube3('kalca', [(sx * 3.0, ry + 0.03, sz * 10.6), (0, ry + 1.93, sz * 7.6)], 0.04, altin, sides=6)
    for sz in (-1, 1):
        sphere3('mahya_topu', 0.1, (0, ry + 1.95, sz * 7.7), altin, segs=8, rings=5)
    # baca (x=-1, z=5): tuğla gövde, taş şeritler, konsollu başlık, iki lüle
    cx, cz = -1.0, 5.0
    bxe(tugla, cx - 0.3, cx + 0.3, H + 4.2, H + 5.7, cz - 0.3, cz + 0.3)
    for yy in (H + 4.55, H + 5.0):
        bxe(tas, cx - 0.33, cx + 0.33, yy, yy + 0.06, cz - 0.33, cz + 0.33)
    bxe(tas, cx - 0.36, cx + 0.36, H + 5.62, H + 5.74, cz - 0.36, cz + 0.36)
    bxe(tas, cx - 0.4, cx + 0.4, H + 5.74, H + 5.86, cz - 0.4, cz + 0.4, bevel=0.01)
    for dz in (-0.14, 0.14):
        lathe_v('lule', [(0.1, H + 5.86), (0.1, H + 6.05), (0.12, H + 6.1), (0.12, H + 6.16), (0.08, H + 6.16)], (cx, 0, cz + dz), tugla, sides=8)
    end('istasyon_', 9000)


def _yazi(text, m, p, size, depth):
    """Cepheye (+x'e bakan) kabartma yazı. Yazı tipi/İ eksikse BILET'e düşer."""
    cu = bpy.data.curves.new('yazi', 'FONT')
    cu.body = text
    cu.size = size
    cu.extrude = depth / 2
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    o = bpy.data.objects.new('yazi', cu)
    bpy.context.collection.objects.link(o)
    # yazı: Blender XY düzleminde (x sağa, y yukarı) -> cephe düzlemine (three z, y): X ekseni etrafında 90, sonra Z'de 90
    o.rotation_euler = (math.radians(90), 0, math.radians(90))
    o.location = T(*p)
    bpy.context.view_layer.objects.active = o
    dtmodel_select(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    o.data.materials.clear()
    o.data.materials.append(m)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.ops.object.shade_flat()
    add(m, o)
    return o


def dtmodel_select(o):
    import dtmodel
    dtmodel._select(o)


# ------------------------------------------------------------------ yüzen ada kayaları
def _blob(m, p, radius, scale, seed, jitter=0.22, subdiv=2, name='kaya'):
    """Kenarları rastgele oynatılmış yüzlü kaya topu (three koordinatlı konum/ölçek, ölçek (x, y, z))."""
    import random
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    for v in bm.verts:
        f = 1 + (rnd.random() - 0.5) * 2 * jitter
        v.co = (v.co.x * f * scale[0], v.co.y * f * scale[2], v.co.z * f * scale[1])  # Blender (x, y, z) <- three (x, z, y)
        v.co = (v.co.x + p[0], v.co.y - p[2], v.co.z + p[1])
    return add(m, _obj_from_bm(name, bm, m, False))


def _kaya_parca(seed):
    begin()
    kaya = mat('kaya', '#7a6a5a', rough=1.0)
    _blob(kaya, (0, 0, 0), 0.5, (1, 1, 1), seed, jitter=0.2)
    end('peron_', 120)


def peron_kaya_a():
    _kaya_parca(11)


def peron_kaya_b():
    _kaya_parca(23)


def peron_kaya_c():
    _kaya_parca(37)


def peron_sarkit():
    """Sarkıt: ucu yukarı bakan düzensiz 7 kenarlı koni (taban r 0.5 y -0.5; kodda ters çevrilir); birim kutuya sığar."""
    import random
    begin()
    kaya = mat('kaya', '#7a6a5a', rough=1.0)
    rnd = random.Random(5)
    bm = bmesh.new()
    rings = []
    for (r, y) in ((0.5, -0.5), (0.46, -0.2), (0.34, 0.05), (0.2, 0.28)):
        ring = []
        for i in range(7):
            a = 2 * math.pi * (i + (rnd.random() - 0.5) * 0.25) / 7
            rr = r * (1 + (rnd.random() - 0.5) * 0.35)
            ring.append(bm.verts.new(T(rr * math.cos(a), y + (rnd.random() - 0.5) * 0.04, rr * math.sin(a))))
        rings.append(ring)
    tip = bm.verts.new(T(0.02, 0.5, 0.0))
    for k in range(3):
        for i in range(7):
            j = (i + 1) % 7
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    for i in range(7):
        j = (i + 1) % 7
        bm.faces.new((rings[3][i], rings[3][j], tip))
    bm.faces.new(list(reversed(rings[0])))
    add(kaya, _obj_from_bm('sarkit', bm, kaya, False))
    end('peron_', 80)


def peron_yosun():
    """Yosun kümesi (çap 1 civarı, birim kutuda); yassı, düzensiz topaklar."""
    begin()
    y = mat('yosun', '#5f8a4a', rough=1.0)
    _blob(y, (0, 0, 0), 0.5, (1, 0.8, 1), 3, jitter=0.18)
    _blob(y, (0.18, -0.06, 0.12), 0.3, (1, 0.8, 1), 9, jitter=0.18, subdiv=1)
    end('peron_', 130)


def peron_kok():
    """Sarkan kök/sarmaşık (y -0.5..0.5, üstte kalın, uca doğru ince, hafif kıvrık), 5 kenar."""
    begin()
    k = mat('kok', '#4e6a3a', rough=1.0)
    bm = bmesh.new()
    rings = []
    for (r, y, off) in ((0.5, 0.5, 0.0), (0.4, 0.15, 0.06), (0.28, -0.2, 0.0), (0.16, -0.5, -0.07)):
        rings.append([bm.verts.new(T(off + r * math.cos(2 * math.pi * i / 5), y, r * math.sin(2 * math.pi * i / 5))) for i in range(5)])
    for q in range(3):
        for i in range(5):
            j = (i + 1) % 5
            bm.faces.new((rings[q][i], rings[q][j], rings[q + 1][j], rings[q + 1][i]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[3])))
    add(k, _obj_from_bm('kok', bm, k, False))
    end('peron_', 60)


def peron_kaya_parca():
    """Süzülen kaya parçası (çap ~1): kaya gövde, üstte yosun, altta sivrilen sarkıt, sarkan kök uçları."""
    begin()
    kaya = mat('kaya', '#7a6a5a', rough=1.0)
    kaya2 = mat('kaya2', '#6a5a4c', rough=1.0)
    yosun = mat('yosun', '#5f8a4a', rough=1.0)
    kok = mat('kok', '#4e6a3a', rough=1.0)
    _blob(kaya, (0, 0, 0), 0.5, (1, 0.8, 1), 14, jitter=0.2, subdiv=3)
    _blob(yosun, (0, 0.34, 0), 0.4, (1, 0.3, 1), 6, jitter=0.15, subdiv=2)
    # alt sarkıt (ters koni, düzensiz)
    import random
    rnd = random.Random(8)
    bm = bmesh.new()
    rings = []
    for (r, y) in ((0.36, -0.25), (0.28, -0.45), (0.16, -0.7), (0.07, -0.92)):
        rings.append([bm.verts.new(T(r * (1 + (rnd.random() - 0.5) * 0.3) * math.cos(2 * math.pi * i / 6), y, r * math.sin(2 * math.pi * i / 6))) for i in range(6)])
    tip = bm.verts.new(T(0.0, -1.05, 0.0))
    for q in range(3):
        for i in range(6):
            j = (i + 1) % 6
            bm.faces.new((rings[q][i], rings[q][j], rings[q + 1][j], rings[q + 1][i]))
    for i in range(6):
        bm.faces.new((rings[3][j := (i + 1) % 6], rings[3][i], tip))
    add(kaya2, _obj_from_bm('sarkit', bm, kaya2, False))
    for (x, z, h) in ((0.3, 0.1, 0.5), (-0.25, -0.2, 0.7), (0.05, 0.3, 0.4)):
        tube3('kok', [(x, 0.0, z), (x + 0.02, -h * 0.5, z), (x - 0.02, -h, z + 0.02)], 0.012, kok, sides=4)
    end('peron_', 1000)

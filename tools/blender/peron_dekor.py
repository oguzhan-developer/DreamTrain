"""Peron dekoru modelleri (PlatformDecor.js) -- three.js koordinatlarıyla (bkz. dtcommon.T).

Sağ peron (s=+1, x>0) çerçevesinde kurulur: raya bakan yüz -x'tir, arka/duvar +x. Sol peron için kodda Y ekseninde π döndürülür.
Orijin: genellikle parçanın yerdeki (y=0) merkezi; uzun profil parçaları (kuşak, kaide, oluk, lambri) z'de -0.5..0.5 (1 m)
uzanır ve kodda boyuna ölçeklenir. Renk yuvaları (materyal adları) oyunda palet rengiyle boyanabilir.
"""
import math

import bmesh
from mathutils import Vector

import dtcommon
import dtmodel
from dtcommon import G, add, box3, cylv, cylx, cylz, join_all, lathe_v, mat, reset, finish, rivets3, sphere3, torusv, torusz, tube3, xy_extrude3, T  # noqa: F401

PI = math.pi
INK, INK2, GOLD = '#2e3440', '#46506a', '#d9a441'


def begin():
    reset()
    G.clear()


def end(prefix, budget, bev=1):
    dtcommon.low_bevels(bev)
    join_all(prefix)
    finish(budget=budget, lods=False)


def torusx(name, R, r, p, m, major=24, minor=6):
    """Ekseni three x boyunca olan halka."""
    return add(m, dtmodel.torus(name, R=R, r=r, loc=T(*p), rot=(0, 90, 0), material=m, major=major, minor=minor))


def prism3(name, poly, x0, x1, m, smooth=False):
    """three (z, y) düzlemindeki çokgeni x0..x1 arasında kalınlaştırır."""
    bm = bmesh.new()
    a = [bm.verts.new(T(x0, y, z)) for (z, y) in poly]
    b = [bm.verts.new(T(x1, y, z)) for (z, y) in poly]
    n = len(poly)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return add(m, dtcommon._obj_from_bm(name, bm, m, smooth))


def blade(name, base, yaw, pitch, length, width, droop, m, segs=3, thick=0.3):
    """Kapalı, ince mercek kesitli yaprak: base three konumu, yaw (xz düzleminde yön), pitch (yataydan yukarı, rad), droop (uçta sarkma)."""
    bm = bmesh.new()
    ch, sh = math.cos(yaw), math.sin(yaw)
    side = Vector((-sh, 0, ch))
    pos = Vector(base)
    rings = []
    for k in range(segs + 1):
        t = k / segs
        ang = pitch - droop * t
        tang = Vector((math.cos(ang) * ch, math.sin(ang), math.cos(ang) * sh))
        up = side.cross(tang).normalized()
        w = max(0.004, width * 0.5 * math.sin(PI * (0.14 + 0.86 * t)))
        pts = [pos + side * w, pos + up * w * thick, pos - side * w, pos - up * w * thick]
        rings.append([bm.verts.new(T(*q)) for q in pts])
        pos = pos + tang * (length / segs)
    for k in range(segs):
        a, b = rings[k], rings[k + 1]
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return add(m, dtcommon._obj_from_bm(name, bm, m, True))


def spiral(cx, cy, z, r0, r1, a0, turns, n, sgn=1):
    pts = []
    for i in range(n + 1):
        t = i / n
        a = a0 + sgn * turns * 2 * PI * t
        r = r0 + (r1 - r0) * t
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return pts


def ring_pts(n, fn):
    return [fn(2 * PI * i / n) for i in range(n)]


# ======================================================================= MOBİLYA
def bank():
    """Dökme demir kıvrımlı ahşap bank. Orijin: oturak merkezi, yerde. Sırt +x, oturak üstü y=0.4675, boy 1.85 (z)."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    a1 = mat('ahsap', '#8a5a3a', rough=0.8)
    a2 = mat('ahsap2', '#96623f', rough=0.8)
    for i in range(5):
        box3('citta', (0.085, 0.035, 1.85), (-0.2 + i * 0.1, 0.45, 0), a1 if i % 2 else a2, bevel=0.008)
    for y in (0.7, 0.84, 0.98):
        box3('sirt', (0.03, 0.1, 1.85), (0.2 + (y - 0.7) * 0.12, y, 0), a1, bevel=0.008, rot=(0, 0, -6.9))
    items = []
    for e in (-0.85, 0.85):
        # arka bacak (sırt dikmesi) ve ön bacak: gövde bilezikli, ayak pabuçlu
        lathe_v('arka_bacak', [(0.04, 0.0), (0.04, 0.014), (0.026, 0.035), (0.022, 0.06), (0.022, 0.93), (0.03, 0.95), (0.03, 0.975), (0.018, 0.995), (0.0, 1.015)], (0.2, 0, e), demir, sides=8)
        lathe_v('on_bacak', [(0.04, 0.0), (0.04, 0.014), (0.026, 0.035), (0.021, 0.06), (0.021, 0.38), (0.028, 0.395), (0.028, 0.42), (0.0, 0.43)], (-0.2, 0, e), demir, sides=8)
        box3('oturak_rayi', (0.46, 0.03, 0.035), (0, 0.405, e), demir)
        # oturağın altındaki U kıvrımı
        tube3('u_kivrim', [(0.2 * math.cos(PI + PI * k / 8), 0.28 + 0.15 * math.sin(PI + PI * k / 8), e) for k in range(9)], 0.016, demir, sides=5)
        # ayak volütleri
        tube3('voluta_on', spiral(-0.27, 0.078, e, 0.07, 0.014, 0.0, 1.1, 7, 1), 0.012, demir, sides=4)
        # kolçak: arka bacaktan öne uzanıp sarkan kıvrım
        tube3('kolcak', [(0.2, 0.64, e), (0.0, 0.655, e), (-0.2, 0.655, e), (-0.265, 0.64, e), (-0.29, 0.595, e), (-0.265, 0.56, e), (-0.235, 0.575, e)], 0.015, demir, sides=5)
        tube3('kolcak_dikme', [(-0.2, 0.41, e), (-0.2, 0.655, e)], 0.013, demir, sides=5)
        sphere3('kolcak_topuz', 0.03, (-0.255, 0.668, e), altin, segs=6, rings=4)
        for i in range(5):
            items.append(((-0.2 + i * 0.1, 0.4675, e), (0, 1, 0)))
    rivets3('civata', items, demir, r=0.013, h=0.01, n=4)
    end('bank_', 2200, bev=1)


def vazo():
    """Taş vazo: bilezikli torna gövde, toprak, taşan yapraklar ve sarmaşık. Orijin: taban merkezi; yükseklik 0.62, ağız çapı 0.64."""
    begin()
    tas = mat('tas', '#cfc4b0', rough=0.85)
    toprak = mat('toprak', '#3a2a1e', rough=1.0)
    yaprak = mat('yaprak', '#3f7a4a', rough=0.7)
    sarmasik = mat('sarmasik', '#3f8a4a', rough=0.7)
    prof = [(0, 0), (0.19, 0), (0.205, 0.02), (0.175, 0.05), (0.14, 0.085), (0.16, 0.22), (0.25, 0.4), (0.3, 0.56), (0.318, 0.6), (0.3, 0.62), (0.27, 0.62), (0.255, 0.56), (0, 0.55)]
    lathe_v('vazo', prof, (0, 0, 0), tas, sides=12)
    torusv('kusak', 0.236, 0.012, (0, 0.35, 0), tas, major=12, minor=4)
    cylv('toprak', 0.255, 0.04, (0, 0.565, 0), toprak, sides=10)
    for i in range(6):
        a = i / 6 * 2 * PI
        blade('yaprak', (math.cos(a) * 0.08, 0.58, math.sin(a) * 0.08), a, 1.0, 0.42 + (i % 2) * 0.05, 0.075, 1.15, yaprak, segs=2)
    for i in range(3):
        a = i / 3 * 2 * PI + 0.4
        ca, sa = math.cos(a), math.sin(a)
        low = 0.18 - (i % 2) * 0.05
        pts = [(ca * r, y, sa * r) for (r, y) in ((0.322, 0.605), (0.305, 0.5), (0.272, 0.4), (0.235, 0.32), (0.2, 0.25), (0.18, low))]
        tube3('sarmasik', pts[::2] + [pts[-1]], 0.006, sarmasik, sides=4)
        for (r, y, d) in ((0.28, 0.43, 0.5),):
            blade('sarmasik_yaprak', (ca * r, y, sa * r), (a + d * 0.5), -0.5, 0.1, 0.06, -0.3, sarmasik, segs=2)
    end('vazo_', 1100)


def cop():
    """Kapaklı demir çöp kovası. Orijin: taban merkezi; yükseklik 0.86 (topuz dahil), çap 0.36."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.5)
    demir2 = mat('demir2', INK2, metal=0.6, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    lathe_v('govde', [(0, 0), (0.15, 0), (0.18, 0.04), (0.18, 0.7), (0.185, 0.72), (0, 0.72)], (0, 0, 0), demir, sides=10)
    lathe_v('kapak', [(0.2, 0.71), (0.2, 0.735), (0.12, 0.8), (0.04, 0.84), (0, 0.845)], (0, 0, 0), demir2, sides=10)
    for y in (0.15, 0.6):
        torusv('bant', 0.183, 0.014, (0, y, 0), altin, major=12, minor=3)
    sphere3('topuz', 0.032, (0, 0.865, 0), altin, segs=6, rings=4)
    for sz in (-1, 1):
        tube3('kulp', [(0, 0.5, sz * 0.185), (0, 0.5, sz * 0.235), (0, 0.4, sz * 0.245), (0, 0.33, sz * 0.19)], 0.01, altin, sides=4)
    end('cop_', 700)


def bagaj():
    """Bagaj arabası: ahşap platform, demir çatı, telli tekerlekler, valizler, şapka kutusu ve kuş kafesi.
    Orijin: platform merkezi (yerde); platform 0.9 x 1.6, üstü y=0.43; ön (çekme) ucu -z."""
    begin()
    ahsap = mat('ahsap', '#8a5a3a', rough=0.8)
    demir = mat('demir', INK, metal=0.6, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    deri1 = mat('deri1', '#7a4a2a', rough=0.7)
    deri2 = mat('deri2', '#2a4a7a', rough=0.7)
    kemer = mat('kemer', '#5a3a20', rough=0.7)
    kutu = mat('kutu', '#e8a0b8', rough=0.8)
    kus = mat('kus', '#ffd23a', rough=0.8)
    gaga = mat('gaga', '#e88a2a', rough=0.8)
    for i in range(6):
        box3('tahta', (0.142, 0.06, 1.6), (-0.4 + i * 0.16, 0.4, 0), ahsap)
    for sx in (-0.38, 0.38):
        box3('kiris', (0.05, 0.06, 1.5), (sx, 0.34, 0), demir, bevel=0.005)
    box3('orta_kiris', (0.06, 0.06, 1.3), (0, 0.28, 0), demir)
    for dz in (-0.6, 0.6):
        cylx('aks', 0.02, 1.05, (0, 0.18, dz), demir, sides=8)
        box3('aks_bagi', (0.8, 0.05, 0.06), (0, 0.3, dz), demir)
        for sx in (-1, 1):
            x = sx * 0.5
            torusx('jant', 0.16, 0.014, (x, 0.18, dz), demir, major=16, minor=4)
            cylx('hav', 0.05, 0.06, (sx * 0.53, 0.18, dz), altin, sides=8)
            for k in range(4):
                a = k / 4 * 180
                box3('tel', (0.012, 0.3, 0.012), (x, 0.18, dz), demir, rot=(a, 0, 0))
    # ön korkuluk (çekme ucu)
    for sx in (-0.42, 0.42):
        tube3('on_dikme', [(sx, 0.43, -0.85), (sx, 1.0, -0.85)], 0.016, demir, sides=5)
    tube3('on_ust', [(-0.42, 1.0, -0.85), (0.42, 1.0, -0.85)], 0.016, demir, sides=5)
    for x in (-0.21, 0, 0.21):
        tube3('on_cubuk', [(x, 0.43, -0.85), (x, 1.0, -0.85)], 0.009, demir, sides=4)
    tube3('on_orta', [(-0.42, 0.72, -0.85), (0.42, 0.72, -0.85)], 0.012, demir, sides=4)
    # valizler
    box3('valiz1', (0.55, 0.32, 0.7), (-0.1, 0.62, -0.2), deri1, bevel=0.025)
    box3('valiz1_kemer', (0.57, 0.335, 0.05), (-0.1, 0.62, 0.0), kemer, bevel=0.005)
    box3('valiz1_kemer2', (0.57, 0.335, 0.05), (-0.1, 0.62, -0.4), kemer, bevel=0.005)
    for dz in (-0.03, 0.03):
        box3('valiz1_kilit', (0.04, 0.04, 0.025), (0.19, 0.7, -0.2 + dz), altin)
    tube3('valiz1_sap', [(-0.1, 0.78, -0.3), (-0.1, 0.83, -0.3), (-0.1, 0.83, -0.1), (-0.1, 0.78, -0.1)], 0.012, kemer, sides=5)
    box3('valiz2', (0.45, 0.24, 0.5), (0.05, 0.9, -0.25), deri2, bevel=0.02)
    box3('valiz2_kose', (0.47, 0.03, 0.52), (0.05, 0.78, -0.25), altin)
    tube3('valiz2_sap', [(0.05, 1.02, -0.35), (0.05, 1.06, -0.35), (0.05, 1.06, -0.15), (0.05, 1.02, -0.15)], 0.01, kemer, sides=5)
    # şapka kutusu
    lathe_v('sapka_kutusu', [(0, 0.44), (0.2, 0.44), (0.2, 0.68), (0.215, 0.68), (0.215, 0.72), (0, 0.72)], (0, 0, 0.45), kutu, sides=12)
    torusv('sapka_serit', 0.202, 0.012, (0, 0.58, 0.45), kemer, major=12, minor=3)
    # kuş kafesi (kutunun üstünde)
    cx, cz = 0.1, 0.4
    cylv('kafes_taban', 0.15, 0.025, (cx, 0.735, cz), altin, sides=12)
    for i in range(8):
        a = i / 8 * 2 * PI
        cylv('kafes_tel', 0.006, 0.42, (cx + math.cos(a) * 0.14, 0.955, cz + math.sin(a) * 0.14), altin, sides=4)
    torusv('kafes_halka', 0.14, 0.008, (cx, 1.16, cz), altin, major=12, minor=3)
    lathe_v('kafes_kubbe', [(0.17, 1.16), (0.12, 1.22), (0.05, 1.28), (0.012, 1.31), (0, 1.32)], (cx, 0, cz), altin, sides=12)
    tube3('kafes_tutacak', [(cx - 0.04, 1.31, cz), (cx, 1.36, cz), (cx + 0.04, 1.31, cz)], 0.008, altin, sides=4)
    cylz('tunek', 0.006, 0.26, (cx, 0.88, cz), altin, sides=4)
    sphere3('kus', 0.05, (cx, 0.92, cz), kus, scale=(1, 0.9, 1.25), segs=8, rings=5)
    sphere3('kus_bas', 0.032, (cx, 0.97, cz + 0.06), kus, segs=8, rings=4)
    cylz('gaga', 0.008, 0.03, (cx, 0.97, cz + 0.105), gaga, sides=4, r2=0.001)
    end('bagaj_', 2800)


def sefer():
    """Sefer tablosu gövdesi: iki demir direk, ahşap çerçeveli pano, pirinç taç. Orijin: pano merkezi x, yerde, z merkez.
    Pano yüzü -x'te (raya dönük): kod dokulu düzlemi x=-0.052'ye koyar; çerçeve -0.065'e kadar çıkar (düzlem 13 mm içeride)."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    ahsap = mat('ahsap_koyu', '#5e3a22', rough=0.8)
    arka = mat('arka', '#2a2520', rough=0.9)
    for dz in (-0.55, 0.55):
        lathe_v('direk', [(0.05, 0.0), (0.05, 0.05), (0.035, 0.07), (0.03, 0.1), (0.03, 1.7), (0.04, 1.73), (0.04, 1.78), (0.028, 1.8), (0.0, 1.82)], (0, 0, dz), demir, sides=8)
        box3('kaide', (0.13, 0.05, 0.13), (0, 0.025, dz), demir, bevel=0.008)
    box3('arka', (0.07, 0.78, 1.06), (0.005, 1.42, 0), arka)
    # çerçeve: 1.2 x 0.86, açıklık 1.04 x 0.72
    box3('cerceve_ust', (0.105, 0.07, 1.2), (-0.0125, 1.815, 0), ahsap, bevel=0.01)
    box3('cerceve_alt', (0.105, 0.07, 1.2), (-0.0125, 1.035, 0), ahsap, bevel=0.01)
    for dz in (-0.56, 0.56):
        box3('cerceve_yan', (0.105, 0.86, 0.08), (-0.0125, 1.42, dz), ahsap, bevel=0.01)
    # pirinç taç şeridi ve alev uçlar
    box3('tac', (0.04, 0.08, 1.24), (-0.03, 1.9, 0), altin, bevel=0.01)
    for dz in (-0.5, 0.5):
        sphere3('tac_top', 0.035, (0, 1.96, dz), altin, segs=6, rings=4)
    # açıklık pirinç pervazı (dokulu düzlemin -0.052 gerisinde, çerçevenin içinde)
    box3('pervaz_ust', (0.014, 0.012, 1.06), (-0.056, 1.78, 0), altin)
    box3('pervaz_alt', (0.014, 0.012, 1.06), (-0.056, 1.06, 0), altin)
    for dz in (-0.526, 0.526):
        box3('pervaz_yan', (0.014, 0.72, 0.012), (-0.056, 1.42, dz), altin)
    items = [((-0.065, y, z), (-1, 0, 0)) for y in (1.035, 1.815) for z in (-0.52, 0, 0.52)]
    rivets3('civi', items, altin, r=0.016, h=0.01, n=4)
    end('sefer_', 1000)


def posta():
    """Kırmızı kubbeli posta kutusu. Orijin: taban merkezi; yükseklik ~1.2, çap 0.4; posta yuvası -x'te (raya dönük)."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.5)
    kirmizi = mat('kirmizi', '#c42a2a', rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    siyah = mat('siyah', '#1a1214', rough=0.9)
    box3('kaide', (0.4, 0.1, 0.4), (0, 0.05, 0), demir, bevel=0.012)
    lathe_v('govde', [(0, 0.1), (0.19, 0.1), (0.2, 0.14), (0.19, 0.17), (0.19, 0.95), (0.205, 1.0)], (0, 0, 0), kirmizi, sides=12)
    lathe_v('kubbe', [(0.205, 1.0), (0.17, 1.08), (0.1, 1.15), (0.0, 1.18)], (0, 0, 0), kirmizi, sides=12)
    sphere3('topuz', 0.028, (0, 1.2, 0), altin, segs=6, rings=4)
    for y in (0.35, 0.95):
        torusv('bant', 0.197 if y < 0.5 else 0.2, 0.014, (0, y, 0), altin, major=12, minor=3)
    box3('yuva', (0.025, 0.05, 0.22), (-0.195, 0.8, 0), siyah)
    box3('yuva_cerceve', (0.018, 0.075, 0.26), (-0.19, 0.8, 0), altin)
    box3('yuva_kapak', (0.03, 0.02, 0.26), (-0.21, 0.845, 0), altin, bevel=0.006, rot=(0, 0, -12))
    cylx('arma', 0.065, 0.014, (-0.2, 0.55, 0), altin, sides=12)
    cylx('arma_ic', 0.045, 0.02, (-0.205, 0.55, 0), kirmizi, sides=12)
    box3('plaka', (0.012, 0.1, 0.18), (-0.197, 0.4, 0), altin)
    end('posta_', 1000)


def pinar():
    """Taş su pınarı: arkada oymalı duvar, çanak havuz, pirinç musluk (rakorlu ağız; el çarkı ve akıntı ayrı model).
    Orijin: havuz ekseninin x'i = 0 (kodda fx-0.1), duvar +x'te. Yükseklik 1.7."""
    begin()
    tas = mat('tas', '#cfc4b0', rough=0.85)
    tas2 = mat('tas2', '#c4baa8', rough=0.85)
    su = mat('su', '#6aa8d0', rough=0.15)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    # duvar (havuz merkezine göre +0.22: duvar x merkezi fx+0.12 = havuz+0.22)
    wx = 0.22
    box3('duvar', (0.16, 1.6, 0.6), (wx, 0.8, 0), tas, bevel=0.01)
    box3('duvar_baslik', (0.24, 0.08, 0.7), (wx, 1.64, 0), tas2, bevel=0.012)
    box3('duvar_silme', (0.2, 0.04, 0.64), (wx, 1.58, 0), tas2, bevel=0.006)
    box3('duvar_taban', (0.22, 0.1, 0.66), (wx, 0.05, 0), tas2, bevel=0.01)
    for y in (0.45, 0.8, 1.15):  # derzler
        box3('derz', (0.005, 0.012, 0.6), (wx - 0.083, y, 0), tas2)
    cylx('madalyon', 0.1, 0.02, (wx - 0.09, 1.35, 0), altin, sides=12)
    cylx('madalyon_ic', 0.07, 0.026, (wx - 0.095, 1.35, 0), tas2, sides=12)
    # havuz: ayak + çanak
    lathe_v('ayak', [(0.0, 0.0), (0.13, 0.0), (0.13, 0.04), (0.09, 0.07), (0.085, 0.38), (0.13, 0.42), (0, 0.42)], (0, 0, 0), tas, sides=10)
    lathe_v('canak', [(0.0, 0.4), (0.12, 0.4), (0.28, 0.46), (0.3, 0.5), (0.3, 0.56), (0.275, 0.56), (0.262, 0.53), (0.0, 0.53)], (0, 0, 0), tas, sides=12)
    cylv('su', 0.26, 0.012, (0, 0.54, 0), su, sides=12)
    # musluk: duvardan çıkıp aşağı bükülür
    tube3('musluk', [(wx - 0.08, 1.12, 0), (wx - 0.2, 1.12, 0), (wx - 0.26, 1.1, 0), (wx - 0.28, 1.05, 0)], 0.022, altin, sides=6)
    cylx('muslukbasi', 0.04, 0.05, (wx - 0.09, 1.12, 0), altin, sides=8)
    # vana mili yuvası (el çarkı ayrı model: pinar_vana, kod döndürür) ve musluk ağzındaki rakor dişi (su borusu buraya takılır)
    cylv('vana_yuva', 0.02, 0.05, (wx - 0.15, 1.15, 0), altin, sides=10)
    cylv('musluk_rakor', 0.03, 0.035, (wx - 0.28, 1.04, 0), altin, sides=12)
    torusv('rakor_bilezik', 0.031, 0.005, (wx - 0.28, 1.025, 0), altin, major=14, minor=5)
    end('pinar_', 1400)


def pinar_vana():
    """Pınar musluğunun el çarkı (açınca/kapayınca kod y ekseninde döndürür). Orijin: çarkın mili üzerinde, mil yuvasının tepesi
    (pınar yerelinde (0.07, 1.175, 0)). Beklenen bbox: x/z ±0.06, y 0..0.05."""
    begin()
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    kirmizi = mat('kirmizi', '#b8372c', rough=0.45, metal=0.2)
    cylv('mil', 0.008, 0.035, (0, 0.0175, 0), altin, sides=10)
    torusv('cark', 0.05, 0.007, (0, 0.035, 0), kirmizi, major=28, minor=8)
    for k in range(4):
        a = k * PI / 4
        box3('kol', (0.1, 0.008, 0.01), (0, 0.035, 0), kirmizi, rot=(0, math.degrees(a), 0))
    sphere3('gobek', 0.014, (0, 0.04, 0), altin, segs=10, rings=6)
    end('pv_', 800)


def pinar_akinti():
    """Musluktan havuza akan su (vana açık ve boru takılı değilken görünür). Orijin: musluk ağzı (pınar yerelinde (-0.06, 1.02, 0)),
    su aşağı (-y) 0.47 m akar; altta havuz yüzeyinde halka dalga. Beklenen bbox: x/z ±0.05, y -0.48..0."""
    begin()
    su = mat('su', '#9fd2ee', rough=0.08, metal=0.1)
    lathe_v('akinti', [(0.0, 0.0), (0.016, 0.0), (0.012, -0.12), (0.01, -0.3), (0.011, -0.47), (0.0, -0.47)], (0, 0, 0), su, sides=10)
    torusv('dalga', 0.035, 0.006, (0, -0.465, 0), su, major=16, minor=4)
    torusv('dalga2', 0.065, 0.004, (0, -0.468, 0), su, major=20, minor=4)
    end('pa_', 500)


def tarti():
    """Eski moda kadranlı yolcu tartısı. Orijin: taban merkezi; kadran -x'e (raya) bakar, merkezi y=1.3, x=-0.06."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.5)
    demir2 = mat('demir2', INK2, metal=0.6, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    kadran = mat('kadran', '#faf4e4', rough=0.6)
    isaret = mat('isaret', '#1a1a1a', rough=0.7)
    kirmizi = mat('kirmizi', '#c42a2a', rough=0.5)
    lathe_v('taban', [(0, 0), (0.25, 0), (0.25, 0.06), (0.22, 0.09), (0.0, 0.09)], (0, 0, 0), demir2, sides=12)
    lathe_v('basamak', [(0.0, 0.09), (0.21, 0.09), (0.21, 0.13), (0.0, 0.13)], (0, 0, 0), demir, sides=12)
    lathe_v('sutun', [(0.1, 0.13), (0.075, 0.17), (0.065, 0.25), (0.085, 0.28), (0.065, 0.31), (0.065, 1.1), (0.09, 1.14), (0.09, 1.2), (0.07, 1.22), (0.0, 1.22)], (0, 0, 0), demir, sides=8)
    cylx('kadran_govde', 0.215, 0.1, (-0.0, 1.3, 0), demir2, sides=16)
    torusx('kadran_halka', 0.22, 0.032, (-0.055, 1.3, 0), altin, major=16, minor=4)
    cylx('kadran_yuz', 0.2, 0.014, (-0.058, 1.3, 0), kadran, sides=16)
    for i in range(12):
        a = i / 12 * 2 * PI
        big = i % 3 == 0
        box3('tik', (0.006, 0.04 if big else 0.022, 0.012), (-0.068, 1.3 + math.cos(a) * 0.17, math.sin(a) * 0.17), isaret, rot=(-a / PI * 180, 0, 0))
    box3('ibre', (0.006, 0.15, 0.014), (-0.07, 1.36, 0.02), kirmizi, rot=(23, 0, 0))
    cylx('ibre_pim', 0.014, 0.012, (-0.072, 1.3, 0), altin, sides=6)
    lathe_v('kubbe', [(0.15, 1.5), (0.12, 1.57), (0.05, 1.63), (0.0, 1.65)], (0, 0, 0), demir, sides=10)
    box3('boyun', (0.2, 0.1, 0.2), (0, 1.5, 0), demir2, bevel=0.01)
    end('tarti_', 1000)


# ======================================================================= PERON YÜZÜ, ZEMİN, KENAR
def plaka():
    """Zemin plakası 0.628 x 0.776 (x,z); tabanı y=0, üstü 0.006; kenarları pahlı. Kodda ölçeklenir."""
    begin()
    tas = mat('tas', '#ffffff', rough=0.95)
    w, d = 0.314, 0.388
    c = 0.007
    bm = bmesh.new()
    outer = [bm.verts.new(T(sx * w, 0.0, sz * d)) for (sx, sz) in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    inner = [bm.verts.new(T(sx * (w - c), 0.006, sz * (d - c))) for (sx, sz) in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bm.faces.new(list(reversed(inner)))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((outer[i], outer[j], inner[j], inner[i]))
    add(tas, dtcommon._obj_from_bm('plaka', bm, tas, False))
    end('plaka_', 20, bev=1)


def kenartasi():
    """Kenar taşı: raya bakan yuvarlak burunlu blok, z'de 1 m (kodda ölçeklenir). Orijin: peron kenarı x=0, yüzey y=0 (H)."""
    begin()
    tas = mat('tas', '#ffffff', rough=0.9)
    r = 0.035
    y0, y1 = -0.0675, 0.0075
    poly = [(0.47, y0), (r, y0)]
    for k in range(1, 3):  # burun: alt çeyrek yuvarlak -> sol -> üst çeyrek
        a = PI * 1.5 - (PI * k / 4)
        poly.append((r + r * math.cos(a), y0 + r + r * math.sin(a)))
    poly.append((0.0, y1 - r))
    for k in range(1, 4):
        a = PI - (PI / 2) * k / 3
        poly.append((r + r * math.cos(a), y1 - r + r * math.sin(a)))
    poly.append((0.47, y1))
    xy_extrude3('kenartasi', poly, -0.49, 0.49, tas)
    end('kenartasi_', 80)


def kusak():
    """Peron yüzü taş kuşağı (silme): z'de 1 m, kodda L ile ölçeklenir. Orijin: peron kenarı x=0, y=0 kuşağın dibi."""
    begin()
    tas = mat('tas', '#ffffff', rough=0.85)
    xy_extrude3('kusak', [(0.07, 0.0), (0.014, 0.0), (0.0, 0.014), (0.0, 0.05), (0.01, 0.062), (0.026, 0.068), (0.026, 0.078), (0.0, 0.09), (0.07, 0.09)], -0.5, 0.5, tas)
    end('kusak_', 60)


def kaide():
    """Peron yüzü alt kaidesi: z'de 1 m. Orijin: peron kenarı x=0, y=0 zemin."""
    begin()
    tas = mat('tas', '#ffffff', rough=0.9)
    xy_extrude3('kaide', [(0.07, 0.0), (0.0, 0.0), (0.0, 0.1), (0.014, 0.112), (0.014, 0.124), (0.0, 0.14), (0.07, 0.14)], -0.5, 0.5, tas)
    end('kaide_', 60)


def havalandirma():
    """Kemerli havalandırma deliği: taş kemer taşları, söve, koyu boşluk ve panjur çıtaları. Orijin: peron kenarı x=0, zemin y=0, delik ekseni z=0."""
    begin()
    tas = mat('tas', '#eee6d8', rough=0.85)
    koyu = mat('koyu', '#1c1418', rough=0.95)
    panjur = mat('panjur', INK2, metal=0.3, rough=0.6)
    R0, R1, cy = 0.25, 0.33, 0.5
    n = 6
    for i in range(n):
        a0, a1 = PI * i / n, PI * (i + 1) / n - 0.012
        poly = [(R0 * math.cos(a0), cy + R0 * math.sin(a0)), (R1 * math.cos(a0), cy + R1 * math.sin(a0)), (R1 * math.cos(a1), cy + R1 * math.sin(a1)), (R0 * math.cos(a1), cy + R0 * math.sin(a1))]
        prism3('kemer_tasi', poly, 0.0, 0.05, tas)
    for sz in (-1, 1):
        prism3('soveler', [(sz * R0, 0.1), (sz * R1, 0.1), (sz * R1, cy), (sz * R0, cy)] if sz > 0 else [(-R0, 0.1), (-R0, cy), (-R1, cy), (-R1, 0.1)], 0.0, 0.05, tas)
    box3('esik', (0.06, 0.03, 0.7), (0.03, 0.115, 0), tas)
    # boşluk: dikdörtgen + yarım daire
    pts = [(-R0, 0.1), (R0, 0.1), (R0, cy)] + [(R0 * math.cos(PI * k / 8), cy + R0 * math.sin(PI * k / 8)) for k in range(1, 8, 2)] + [(-R0, cy)]
    prism3('bosluk', pts, 0.0, 0.016, koyu)
    for i in range(3):
        box3('panjur', (0.03, 0.02, 0.5), (0.03, 0.2 + i * 0.15, 0), panjur, rot=(0, 0, -25))
    end('havalandirma_', 260)


# ======================================================================= KANOPİ
def kolon_sus():
    """Sütun süsü (sütun ekseni x=0,z=0): kaide kalıbı, başlık yaprakları, halka, sivri uç ve S kıvrımlı konsol. S kıvrım -x'e (perondan içeri) uzanır."""
    begin()
    demir2 = mat('demir2', INK2, metal=0.6, rough=0.45)
    demir = mat('demir', INK, metal=0.6, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    petek = mat('petek', '#e8b44a', metal=0.7, rough=0.4)
    lathe_v('kalip', [(0.1, 1.29), (0.15, 1.29), (0.14, 1.34), (0.1, 1.35)], (0, 0, 0), demir2, sides=8)
    lathe_v('kalip_altin', [(0.1, 1.35), (0.135, 1.37), (0.12, 1.42), (0.1, 1.42)], (0, 0, 0), altin, sides=8)
    for i in range(4):
        a = i * PI / 2
        blade('yaprak', (math.cos(a) * 0.08, 4.46, math.sin(a) * 0.08), a, 0.2, 0.24, 0.11, 0.9, petek, segs=1)
    torusv('halka', 0.19, 0.038, (0, 4.5, 0), altin, major=8, minor=3)
    lathe_v('sivri', [(0.06, 4.65), (0.075, 4.72), (0.03, 4.8), (0, 4.84)], (0, 0, 0), altin, sides=6)
    # S kıvrım: alt yarım daire (merkez -1.0) + üst yarım daire (merkez -0.5), uçlarda volüt
    s = []
    for k in range(0, 7):
        a = PI + PI * k / 6
        s.append((-1.0 + 0.25 * math.cos(a), 4.3 + 0.25 * math.sin(a), 0))
    for k in range(1, 7):
        a = PI - PI * k / 6
        s.append((-0.5 + 0.25 * math.cos(a), 4.3 + 0.25 * math.sin(a), 0))
    tube3('s_kivrim', s, 0.03, demir, sides=5)
    tube3('s_bag', [(-0.25, 4.3, 0), (-0.1, 4.3, 0)], 0.025, demir, sides=4)
    sphere3('s_uc', 0.04, (-1.26, 4.3, 0), altin, segs=6, rings=3)
    end('kolon_sus_', 400)


def sepet():
    """Asma çiçek sepeti: zincir, pirinç halka, bakır kaplı sepet, sarkık yapraklar. Orijin: sepet ekseni, y=0 yer; zincir 4.28'e çıkar (çiçekler kodda y=3.98)."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.5)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    kap = mat('kap', '#6a4a34', rough=0.8)
    yaprak = mat('yaprak', '#3f7a4a', rough=0.7)
    tube3('zincir', [(0, 3.35, 0), (0, 4.28, 0)], 0.008, demir, sides=4)
    torusv('halka', 0.025, 0.006, (0, 4.25, 0), altin, major=8, minor=3)
    lathe_v('sepet', [(0, 3.56), (0.1, 3.58), (0.2, 3.68), (0.26, 3.9), (0.235, 3.9), (0.15, 3.68), (0, 3.64)], (0, 0, 0), kap, sides=10)
    torusv('agiz', 0.25, 0.014, (0, 3.9, 0), altin, major=10, minor=3)
    for i in range(4):
        a = i / 4 * 2 * PI
        blade('yaprak', (math.cos(a) * 0.15, 3.66, math.sin(a) * 0.15), a, -1.0, 0.36 + (i % 3) * 0.06, 0.08, -0.15, yaprak, segs=2)
    end('sepet_', 450)


def lambri():
    """Tavan lambri çıtası: z'de 1 m (kodda ölçeklenir), 0.22 genişlik, 0.02 kalınlık, kenarlarda V oluklu."""
    begin()
    a = mat('ahsap', '#ffffff', rough=0.85)
    xy_extrude3('lambri', [(-0.11, -0.01), (0.11, -0.01), (0.11, 0.01), (0.1, 0.01), (0.094, 0.003), (0.088, 0.01), (-0.088, 0.01), (-0.094, 0.003), (-0.1, 0.01), (-0.11, 0.01)], -0.5, 0.5, a)
    end('lambri_', 60)


def oluk():
    """Yağmur oluğu: z'de 1 m (kodda ölçeklenir); açık üstlü yarım boru, yuvarlak dudak. Orijin: halka merkezi."""
    begin()
    m = mat('demir2', INK2, metal=0.6, rough=0.5)
    R0, R1 = 0.055, 0.07
    pts = []
    for k in range(0, 11):
        a = math.radians(-15 + 210 * k / 10)
        pts.append((R1 * math.cos(a + PI), R1 * math.sin(a + PI)))
    # dış yarım daire (alttan), sonra iç
    outer = [(R1 * math.cos(math.radians(-20 - 140 * k / 8)), R1 * math.sin(math.radians(-20 - 140 * k / 8))) for k in range(9)]
    outer = [(R1 * math.cos(math.radians(a)), R1 * math.sin(math.radians(a))) for a in range(-20, 201, 20)]
    inner = [(R0 * math.cos(math.radians(a)), R0 * math.sin(math.radians(a))) for a in range(200, -21, -20)]
    xy_extrude3('oluk', outer + inner, -0.5, 0.5, m)
    end('oluk_', 80)


def inis():
    """İniş borusu: y=0..4.65, kelepçeler ve alt dirsek. Orijin: boru ekseni, yer."""
    begin()
    m = mat('demir2', INK2, metal=0.6, rough=0.5)
    k = mat('demir', INK, metal=0.6, rough=0.5)
    lathe_v('boru', [(0.0, 0.16), (0.04, 0.16), (0.04, 4.6), (0.0, 4.6)], (0, 0, 0), m, sides=6)
    lathe_v('dirsek', [(0.0, 0.0), (0.06, 0.0), (0.04, 0.16), (0.0, 0.16)], (0, 0, 0), m, sides=6)
    lathe_v('agiz', [(0.0, 4.5), (0.07, 4.5), (0.06, 4.62), (0.0, 4.62)], (0, 0, 0), m, sides=6)
    for y in (0.8, 2.4, 3.9):
        lathe_v('kelepce', [(0.042, y), (0.052, y), (0.052, y + 0.035), (0.042, y + 0.035)], (0, 0, 0), k, sides=6, cap=False)
    end('inis_', 300)


def asma_fener():
    """Zincirli sarkıt fener gövdesi (ampul ayrı: dekor_ampul). Orijin: fener ekseni; ampul merkezi y=3.8; zincir 4.85'e çıkar."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.5)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    tube3('zincir', [(0, 4.05, 0), (0, 4.85, 0)], 0.008, demir, sides=4)
    lathe_v('sapka', [(0.17, 3.9), (0.1, 4.0), (0.03, 4.08), (0.0, 4.1)], (0, 0, 0), demir, sides=6)
    lathe_v('taban', [(0.0, 3.58), (0.09, 3.62), (0.13, 3.68), (0.13, 3.7), (0.0, 3.7)], (0, 0, 0), demir, sides=6)
    for i in range(4):
        a = i / 4 * 2 * PI + PI / 4
        tube3('cubuk', [(math.cos(a) * 0.13, 3.68, math.sin(a) * 0.13), (math.cos(a) * 0.15, 3.9, math.sin(a) * 0.15)], 0.007, altin, sides=4)
    end('asma_fener_', 350)


def ampul():
    """Parlayan ampul: çapı 1 birim (kodda çapa göre ölçeklenir); orijin merkez."""
    begin()
    m = mat('isik', '#ffd890', rough=0.5)
    sphere3('ampul', 0.5, (0, 0, 0), m, segs=8, rings=4)
    end('ampul_', 200)


# ======================================================================= CAM BÖLME, SİNYAL
def cam_bolme():
    """Peron ucu cam bölme çerçevesi: 3.1 genişlik (x), 3.6 yükseklik, 4 bölme. Orijin: tabanın ortası (yerde)."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    W = 3.1
    for i in range(5):
        x = -W / 2 + W * i / 4
        box3('dikme', (0.05, 3.6, 0.05), (x, 1.8, 0), demir)
        box3('ayak', (0.09, 0.05, 0.09), (x, 0.025, 0), demir)
    for y in (0.12, 1.1, 3.55):
        box3('kayit', (W, 0.05, 0.05), (0, y, 0), demir)
    box3('taban_panel', (W, 0.1, 0.06), (0, 0.05, 0), demir)
    box3('tac', (W + 0.04, 0.03, 0.08), (0, 3.62, 0), altin, bevel=0.008)
    end('cam_bolme_', 900)


def cam():
    """Cam bölme camları (yarı saydam dizi): 4 tablo, orijin cam bölmesiyle aynı."""
    begin()
    m = mat('cam', '#bfd8e8', rough=0.1)
    W = 3.1
    for i in range(4):
        x = -W / 2 + W * (i + 0.5) / 4
        box3('cam', ((W / 4) - 0.06, 3.3, 0.012), (x, 1.9, 0), m)
    end('cam_', 300)


def sinyal():
    """Peron sinyal direği (e=+1: lambalar +z'ye bakar): beton kaide, konik direk, kafa, siperlikli lens yuvaları, kablo borusu.
    Orijin: direk ekseni, yer. Lens merkezleri y=3.4 (kırmızı) ve y=3.02 (yeşil), z=+0.17."""
    begin()
    demir = mat('demir', INK, metal=0.6, rough=0.45)
    demir2 = mat('demir2', INK2, metal=0.6, rough=0.45)
    beton = mat('beton', '#8a8780', rough=0.95)
    box3('kaide', (0.26, 0.12, 0.26), (0, 0.06, 0), beton, bevel=0.01)
    cylv('flans', 0.1, 0.02, (0, 0.13, 0), demir2, sides=12)
    for k in range(2):
        a = k * PI + PI / 4
        cylv('somun', 0.015, 0.02, (math.cos(a) * 0.075, 0.15, math.sin(a) * 0.075), demir, sides=6)
    lathe_v('direk', [(0.0, 0.14), (0.065, 0.14), (0.06, 0.4), (0.045, 3.3), (0.0, 3.3)], (0, 0, 0), demir, sides=10)
    for y in (0.5, 3.1):
        torusv('bilezik', 0.058 - (y * 0.004), 0.009, (0, y, 0), demir2, major=10, minor=3)
    box3('kafa', (0.3, 0.72, 0.28), (0, 3.2, 0), demir, bevel=0.012)
    box3('kafa_tavan', (0.34, 0.05, 0.32), (0, 3.62, 0), demir2, bevel=0.01)
    for y in (3.4, 3.02):
        cylz('yuva', 0.13, 0.05, (0, y, 0.15), demir2, sides=12)
        # siperlik: lensin üstünde öne uzanan yarım kabuk
        box3('siperlik', (0.3, 0.012, 0.15), (0, y + 0.14, 0.22), demir, rot=(-12, 0, 0))
        for sx in (-1, 1):
            box3('siperlik_yan', (0.012, 0.1, 0.14), (sx * 0.145, y + 0.1, 0.21), demir, rot=(0, 0, 0))
    tube3('kablo', [(0.05, 0.25, -0.02), (0.05, 2.7, -0.05), (0.0, 2.84, -0.08)], 0.008, demir2, sides=4)
    box3('kutu', (0.08, 0.2, 0.06), (0, 1.2, -0.07), demir2, bevel=0.006)
    end('sinyal_', 1600)


def sinyal_lens():
    """Sinyal lens küresi (parlayan, düz renk): çap 0.26, derinlik 0.16; orijin lens merkezi; +z öne."""
    begin()
    m = mat('isik', '#ff3a2a', rough=0.5)
    sphere3('lens', 0.13, (0, 0, 0), m, scale=(1, 1, 0.615), segs=8, rings=4)
    end('lens_', 200)


def hale():
    """Sinyal ışık halesi (katkılı): çapı 1 birim; kodda 0.75 ile ölçeklenir."""
    begin()
    m = mat('isik', '#ff4a30', rough=0.5)
    sphere3('hale', 0.5, (0, 0, 0), m, segs=8, rings=4)
    end('hale_', 120)


# ======================================================================= İSTASYON BİNASI (sol peron, duvar yüzü x=face, +x'e bakar)
def drape(name, z0, z1, y0, y1, x, amp, folds, th, m):
    """Kıvrımlı perde levhası: z0..z1 arası, y0..y1 yüksekliğinde, x'te folds kıvrımlı kalın levha."""
    nz = folds * 4
    bm = bmesh.new()
    fr, bk = [], []
    for i in range(nz + 1):
        t = i / nz
        z = z0 + (z1 - z0) * t
        off = amp * math.sin(t * folds * 2 * PI)
        fr.append([bm.verts.new(T(x + off + th, y, z)) for y in (y0, y1)])
        bk.append([bm.verts.new(T(x + off, y, z)) for y in (y0, y1)])
    for i in range(nz):
        bm.faces.new((fr[i][0], fr[i + 1][0], fr[i + 1][1], fr[i][1]))
        bm.faces.new((bk[i][0], bk[i][1], bk[i + 1][1], bk[i + 1][0]))
        bm.faces.new((fr[i][0], bk[i][0], bk[i + 1][0], fr[i + 1][0]))
        bm.faces.new((fr[i][1], fr[i + 1][1], bk[i + 1][1], bk[i][1]))
    bm.faces.new((fr[0][0], fr[0][1], bk[0][1], bk[0][0]))
    bm.faces.new((fr[-1][0], bk[-1][0], bk[-1][1], fr[-1][1]))
    return add(m, dtcommon._obj_from_bm(name, bm, m, True))


def pencere_isik():
    """İçten ışıklı pencere camı (glow dizisi) ve koyu çıta çerçevesi: 1.1 (z) x 1.5 (y); orijin: cam merkezi (x=0: duvar yüzünden 0.073 önde)."""
    begin()
    isik = mat('isik', '#ffd070', rough=0.5)
    kayit = mat('kayit', '#2a2018', rough=0.8)
    box3('cam', (0.006, 1.5, 1.1), (0, 0, 0), isik)
    box3('kayit_d', (0.012, 1.5, 0.03), (0.003, 0, 0), kayit)
    for y in (-0.25, 0.25):
        box3('kayit_y', (0.012, 0.03, 1.1), (0.003, y, 0), kayit)
    end('pencere_isik_', 120)


def perde():
    """Pencere perdesi: iki kıvrımlı kanat, bordo perde başlığı, pirinç korniş. Orijin: pencere merkezi (x=0 duvar yüzünden 0.1 önde, y=0 pencere ortası)."""
    begin()
    perde_m = mat('perde', '#e8dcc0', rough=0.9)
    bas = mat('perde_ust', '#b04a5a', rough=0.85)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    for e in (-1, 1):
        a, b = sorted((e * 0.12, e * 0.56))
        drape('kanat', a, b, -0.7, 0.72, 0.0, 0.016, 3, 0.02, perde_m)
    box3('baslik', (0.045, 0.14, 1.15), (0.0, 0.72, 0), bas, bevel=0.01)
    cylz('kornis', 0.01, 1.22, (0.01, 0.8, 0), altin, sides=8)
    end('perde_', 600)


def vitray():
    """Yarım ay vitray: 7 renkli dilim (glow dizisi, kendi renkleriyle) + kurşun çıtalar. Orijin: yarım dairenin merkezi (x=0 duvar yüzünden 0.103 önde); yarıçap 0.79, yukarı doğru."""
    begin()
    cols = ['#e86a5a', '#f0a84a', '#f2d65a', '#7ac47a', '#5ab4d8', '#7a7ad8', '#b86ad0']
    kursun = mat('kursun', '#2a2a30', rough=0.6)
    R = 0.79
    for i, c in enumerate(cols):
        m = mat('dilim%d' % i, c, rough=0.4)
        a0, a1 = PI * i / 7 + 0.012, PI * (i + 1) / 7 - 0.012
        # içi (kutup yelpazesi) ve dış halka iki parça: kurşun halka arasında
        for (r0, r1) in ((0.04, R - 0.035),):
            n = 4
            # z = r cos(theta), y = r sin(theta): theta 0 -> +z
            poly = [(r0 * math.cos(a0), r0 * math.sin(a0)), (r1 * math.cos(a0), r1 * math.sin(a0))]
            poly += [(r1 * math.cos(a0 + (a1 - a0) * k / n), r1 * math.sin(a0 + (a1 - a0) * k / n)) for k in range(1, n + 1)]
            poly += [(r0 * math.cos(a1), r0 * math.sin(a1))]
            poly += [(r0 * math.cos(a1 - (a1 - a0) * k / n), r0 * math.sin(a1 - (a1 - a0) * k / n)) for k in range(1, n)]
            prism3('dilim', poly, -0.005, 0.005, m)
    for i in range(8):
        a = PI * i / 7
        # radyal çıta: orijinden dışa; z-y düzleminde -a kadar döndürülmüş kutu
        tube3('cita', [(0.0, 0.0, 0.0), (0.0, math.sin(a) * R, math.cos(a) * R)], 0.007, kursun, sides=4)
    for ro in (0.44, R):
        pts = [(0.0, ro * math.sin(PI * k / 14), ro * math.cos(PI * k / 14)) for k in range(15)]
        tube3('halka', pts, 0.009 if ro < 0.5 else 0.014, kursun, sides=4)
    tube3('taban', [(0.0, 0.0, -R), (0.0, 0.0, R)], 0.014, kursun, sides=4)
    end('vitray_', 900)


def gise():
    """Gişe penceresi çerçevesi: pervaz yanları ve üstü, tezgâh (denizlik), parmaklık, başlık tahtası. Orijin: açıklık merkezi (x=0 duvar yüzü, y=0 H seviyesi, z=0).
    Açıklık 1.1 (z), pervaz y=1.05..2.2; dokulu 'GİŞE' levhası kodda x=+0.125, y=2.28."""
    begin()
    krem = mat('krem', '#f0e2c4', rough=0.8)
    demir = mat('demir', INK, metal=0.6, rough=0.45)
    ahsap = mat('ahsap_koyu', '#5e3a22', rough=0.8)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    for e in (-1, 1):
        box3('yan', (0.07, 1.1, 0.1), (0.03, 1.6, e * 0.5), krem, bevel=0.01)
    box3('ust', (0.07, 0.1, 1.1), (0.03, 2.15, 0), krem, bevel=0.01)
    box3('tezgah', (0.8, 0.05, 1.1), (-0.22, 1.11, 0), krem, bevel=0.01)
    box3('tezgah_on', (0.04, 0.09, 1.14), (0.18, 1.09, 0), altin, bevel=0.008)
    for i in range(4):
        cylv('parmak', 0.008, 0.34, (0.02, 1.93, -0.33 + i * 0.22), demir, sides=6)
    box3('parmak_ust', (0.02, 0.02, 0.8), (0.02, 2.1, 0), demir)
    box3('baslik', (0.05, 0.3, 1.0), (0.1, 2.28, 0), ahsap, bevel=0.01)
    box3('baslik_pervaz', (0.07, 0.04, 1.1), (0.095, 2.46, 0), ahsap, bevel=0.008)
    end('gise_', 700)


def gise_isik():
    """Gişenin içindeki sıcak ışıklı arka duvar (glow): 0.9 (z) x 1.0 (y) x 0.01 (x); orijin merkez."""
    begin()
    m = mat('isik', '#d8a050', rough=0.6)
    box3('isik', (0.01, 1.0, 0.9), (0, 0, 0), m)
    end('gise_isik_', 20)


def saat():
    """Duvar saati: pirinç halka, kadran, işaretler ve kollar. Orijin: kadran merkezi (x=0 duvar yüzünden 0.11 önde), kadran +x'e bakar."""
    begin()
    kadran = mat('kadran', '#faf4e4', rough=0.6)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    isaret = mat('isaret', '#1a1a1a', rough=0.7)
    cylx('yuz', 0.38, 0.04, (0, 0, 0), kadran, sides=24)
    torusx('halka', 0.4, 0.045, (0.01, 0, 0), altin, major=24, minor=5)
    for i in range(12):
        a = i / 12 * 2 * PI
        box3('tik', (0.012, 0.08 if i % 3 == 0 else 0.045, 0.018), (0.025, math.cos(a) * 0.3, math.sin(a) * 0.3), isaret, rot=(-a / PI * 180, 0, 0))
    box3('akrep', (0.012, 0.2, 0.022), (0.035, 0.07, 0.04), isaret, rot=(-40, 0, 0))
    box3('yelkovan', (0.012, 0.27, 0.014), (0.04, 0.07, -0.02), isaret, rot=(17, 0, 0))
    cylx('pim', 0.02, 0.016, (0.045, 0, 0), altin, sides=6)
    end('saat_', 500)


def yuva():
    """Kırlangıç yuvası: çamur kâse, kıvrık kenar ve koyu giriş deliği. Orijin: duvar yüzü (x=0), +x'e çıkıntı 0.13."""
    begin()
    camur = mat('camur', '#6a4a34', rough=1.0)
    delik = mat('delik', '#1a1210', rough=1.0)
    sphere3('yuva', 0.5, (0, 0, 0), camur, scale=(0.26, 0.44, 0.52), segs=8, rings=5)
    torusx('kenar', 0.07, 0.02, (0.118, 0.0, 0.0), camur, major=8, minor=3)
    cylx('delik', 0.05, 0.02, (0.13, 0.01, 0), delik, sides=6)
    end('yuva_', 200)


# ======================================================================= BÜFE (sağ peron, duvar yüzü x=face)
def tente():
    """Tente saçağı: yarım daire dilim (R 0.36, z'de 0.72), 0.04 kalınlık, altın saçak ve püskül. Orijin: üst kenar merkezi."""
    begin()
    m = mat('tente', '#c83a4a', rough=0.9)
    altin = mat('altin', GOLD, metal=0.6, rough=0.5)
    R = 0.36
    poly = [(-R, 0.0), (R, 0.0)] + [(R * math.cos(PI * k / 6), -R * math.sin(PI * k / 6)) for k in range(1, 6)]
    prism3('tente', poly, -0.02, 0.02, m)
    pts = [(R * math.cos(PI * k / 6), -R * math.sin(PI * k / 6)) for k in range(0, 7)]
    tube3('sacak', [(-0.03, y, z) for (z, y) in pts], 0.008, altin, sides=4)
    sphere3('puskul', 0.02, (-0.03, -R - 0.02, 0), altin, segs=5, rings=3)
    end('tente_', 200)


def gazete():
    """Gazete destesi: 5 sayfa, ip bağı. Orijin: taban merkezi (rafın üstü), boy 0.28 (x) x 0.38 (z)."""
    begin()
    a = mat('kagit1', '#f4ecd8', rough=0.95)
    b = mat('kagit2', '#e8e0cc', rough=0.95)
    ip = mat('ip', '#c83a4a', rough=0.9)
    for i in range(5):
        box3('sayfa', (0.28, 0.026, 0.38), ((i % 2) * 0.004, 0.015 + i * 0.03, (i % 2) * 0.01), b if i % 2 else a)
    box3('ip', (0.29, 0.012, 0.05), (0, 0.03 + 5 * 0.015 + 0.002, 0), ip)
    box3('ip_yan', (0.014, 0.17, 0.05), (0.143, 0.075, 0), ip)
    end('gazete_', 400)


def kavanoz():
    """Şeker kavanozu: cam gövde, pirinç boyun halkası, üstüne taşan şekerler. Orijin: taban merkezi; yükseklik 0.22 (şekerler 0.28'e kadar)."""
    begin()
    cam_m = mat('kavanoz', '#cfe4ee', rough=0.2)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    cols = ['#ff6a8a', '#ffd23a', '#6ad28a', '#ff9a3a']
    lathe_v('govde', [(0, 0), (0.07, 0), (0.085, 0.02), (0.085, 0.17), (0.07, 0.215), (0, 0.215)], (0, 0, 0), cam_m, sides=10)
    torusv('boyun', 0.072, 0.013, (0, 0.215, 0), altin, major=10, minor=3)
    for j in range(4):
        m = mat('seker%d' % (j % 4), cols[j % 4], rough=0.4)
        a = j / 4 * 2 * PI
        sphere3('seker', 0.03, (math.cos(a) * 0.035, 0.235 + (j % 2) * 0.025, math.sin(a) * 0.035), m, segs=6, rings=3)
    end('kavanoz_', 450)


def semaver():
    """Semaver: bakır torna gövde, musluk, kulplar, baca ve kubbe. Orijin: taban merkezi; yükseklik ~0.95; musluk -x'te (perona doğru)."""
    begin()
    bakir = mat('bakir', '#c8803e', metal=0.8, rough=0.4)
    bakir2 = mat('bakir2', '#b8703a', metal=0.8, rough=0.45)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    koyu = mat('kulp', '#4a2a1a', rough=0.8)
    lathe_v('govde', [(0, 0), (0.17, 0), (0.12, 0.06), (0.1, 0.1), (0.17, 0.22), (0.18, 0.3), (0.17, 0.4), (0.13, 0.48), (0.08, 0.52), (0.08, 0.6), (0.1, 0.62), (0, 0.64)], (0, 0, 0), bakir, sides=12)
    lathe_v('baca', [(0.0, 0.6), (0.05, 0.62), (0.05, 0.84), (0.1, 0.9), (0.0, 0.96)], (0, 0, 0), bakir2, sides=10)
    torusv('kusak', 0.18, 0.012, (0, 0.3, 0), bakir2, major=12, minor=3)
    tube3('musluk', [(-0.17, 0.28, 0), (-0.23, 0.28, 0), (-0.26, 0.25, 0)], 0.016, altin, sides=6)
    sphere3('musluk_kol', 0.022, (-0.2, 0.34, 0), altin, segs=6, rings=4)
    for e in (-1, 1):
        tube3('kulp', [(0, 0.46, e * 0.14), (0, 0.5, e * 0.22), (0, 0.4, e * 0.26), (0, 0.3, e * 0.2)], 0.012, koyu, sides=5)
    end('semaver_', 650)


def tabela():
    """Kapı yanı tabela tahtası: 0.5 (x) x 2.0 (y) x 0.08 (z) koyu tahta, pirinç şerit. Orijin: yerde, ortalı."""
    begin()
    koyu = mat('koyu', '#2a1a10', rough=0.8)
    altin = mat('altin', GOLD, metal=0.8, rough=0.35)
    box3('tahta', (0.5, 2.0, 0.08), (0, 1.0, 0), koyu, bevel=0.012)
    for y in (0.1, 1.9):
        box3('serit', (0.52, 0.03, 0.09), (0, y, 0), altin, bevel=0.004)
    end('tabela_', 250)


ALL = [bank, vazo, cop, bagaj, sefer, posta, pinar, tarti, plaka, kenartasi, kusak, kaide, havalandirma, kolon_sus, sepet, lambri, oluk,
       inis, asma_fener, ampul, cam_bolme, cam, sinyal, sinyal_lens, hale, pencere_isik, perde, vitray, gise, gise_isik, saat, yuva,
       tente, gazete, kavanoz, semaver, tabela]

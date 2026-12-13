"""Makinist kabini kontrol parçaları: makas kolları, gaz kolu, durak şalteri parçaları, göstergeler, sinyal panosu.
Hepsi three.js koordinatlarında yazılmıştır (bkz. kabin_yardim.py). Hareketli parçaların orijini dönme eksenindedir."""
from kabin_yardim import *


# ------------------------------------------------------------------ makas kolu (3 adet; kod yönüne göre renklendirir)
def makas_kolu_govde():
    # Orijin: kolun taban merkezi (taban gövdesi y -0.04..0.04, üstü eğik panele oturur). Yer: x/z 0.3 x 0.3.
    # Oyundaki konum: eğik panelin üstü, ölçek 0.7. Beklenen bbox: x ±0.15, y -0.04..0.09, z ±0.15.
    M = begin()
    box_(M.demir, 'taban', (0.30, 0.08, 0.30), (0, 0, 0), bevel=0.012)
    box_(M.pirinc, 'plaka_yan', (0.105, 0.012, 0.26), (-0.0775, 0.046, 0), bevel=0.003)
    box_(M.pirinc, 'plaka_yan', (0.105, 0.012, 0.26), (0.0775, 0.046, 0), bevel=0.003)
    for sz in (-1, 1):
        box_(M.pirinc, 'plaka_uc', (0.05, 0.012, 0.075), (0, 0.046, sz * 0.1125), bevel=0.003)
    box_(M.demir, 'yuva_taban', (0.05, 0.004, 0.19), (0, 0.042, 0), seg=1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cylv('vida', 0.011, 0.006, (sx * 0.1, 0.055, sz * 0.1), M.pirinc, sides=14)
            box_(M.demir, 'vida_yarik', (0.018, 0.0016, 0.004), (sx * 0.1, 0.0585, sz * 0.1), rot=(0, 30 + 60 * sx * sz, 0))
        box_(M.pirinc, 'yan_cheek', (0.022, 0.06, 0.07), (sx * 0.06, 0.07, 0), bevel=0.004)
    cylx('mafsal', 0.026, 0.14, (0, 0.062, 0), M.pirinc, sides=24)
    for z in (-0.08, 0.0, 0.08):
        box_(M.pirinc, 'centik', (0.07, 0.008, 0.01), (0, 0.054, z * 1.0), bevel=0.002)
    # taban kenarında ince pirinç pah şeridi
    for sx in (-1, 1):
        box_(M.pirinc, 'kenar_serit', (0.008, 0.02, 0.28), (sx * 0.146, 0.0, 0), bevel=0.002)
    done(3500, 'mk_')


def makas_kolu_sap():
    # Orijin: kolun dönme noktası (taban merkezi); sap +y'ye 0.58 m. Eksen: x etrafında döner (rotation.x).
    # Beklenen bbox: x ±0.03, y -0.005..0.58, z ±0.03.
    M = begin()
    prof = [(0.0, -0.005), (0.03, -0.005), (0.03, 0.022), (0.022, 0.034), (0.017, 0.06)]
    y = 0.08
    while y < 0.5:
        prof += [(0.017, y), (0.0205, y + 0.004), (0.0205, y + 0.01), (0.017, y + 0.014)]
        y += 0.03
    prof += [(0.017, 0.5), (0.026, 0.508), (0.026, 0.522), (0.017, 0.53), (0.013, 0.56), (0.0, 0.58)]
    lathe_v('sap', prof, (0, 0, 0), M.pirinc, sides=28)
    done(3500, 'ms_')


def makas_kolu_topuz():
    # Orijin: topuzun merkezi. Beyaz 'topuz_renk' yuvası kodda yöne göre boyanır. Beklenen bbox: x/z ±0.1, y -0.115..0.1.
    M = begin()
    topuz = mat('topuz_renk', '#ffffff', rough=0.3, metal=0.1)
    sphere3('topuz', 0.1, (0, 0, 0), topuz, segs=32, rings=16)
    cylv('boyun', 0.034, 0.03, (0, -0.1, 0), M.pirinc, sides=20)
    lathe_v('boyun_halka', [(0.034, -0.118), (0.04, -0.112), (0.04, -0.104), (0.034, -0.098)], (0, 0, 0), M.pirinc, sides=20)
    done(1500, 'mt_')


# ------------------------------------------------------------------ gaz kolu
THR_A = [0.55, 0.18, -0.19, -0.56]


def gaz_kolu_govde():
    # Orijin: gaz kolu grubunun orijini (eğik panel üstü, kolun dönme noktası). Kademe düğmeleri x -0.06..0.36, z 0.14.
    # Beklenen bbox: x -0.14..0.44, y 0..0.075, z -0.31..0.22.
    M = begin()
    box_(M.demir, 'plaka', (0.20, 0.03, 0.62), (0, 0.015, 0), bevel=0.006)
    for sx in (-1, 1):
        box_(M.pirinc, 'ray', (0.012, 0.014, 0.50), (sx * 0.022, 0.037, 0), bevel=0.003)
        box_(M.pirinc, 'yan_cheek', (0.02, 0.065, 0.10), (sx * 0.06, 0.055, 0), bevel=0.004)
        for sz in (-1, 1):
            cylv('vida', 0.009, 0.008, (sx * 0.075, 0.034, sz * 0.27), M.pirinc, sides=12)
    for sz in (-1, 1):
        box_(M.pirinc, 'uc_dayanak', (0.06, 0.022, 0.02), (0, 0.04, sz * 0.265), bevel=0.003)
    cylx('mafsal', 0.02, 0.10, (0, 0.03, 0), M.pirinc, sides=20)
    import math as _m
    for a in THR_A:
        box_(M.pirinc, 'kademe_cizgi', (0.07, 0.006, 0.01), (0, 0.032, 0.56 * _m.sin(a)), bevel=0.0015, seg=1)
    # kademe düğmelerinin oturduğu koyu şerit
    box_(M.demir, 'serit', (0.58, 0.04, 0.16), (0.15, 0.04, 0.14), bevel=0.007)
    for i in range(4):
        cylv('yuva_halka', 0.072, 0.006, (-0.06 + i * 0.14, 0.061, 0.14), M.pirinc, sides=28)
    for sx in (-1, 1):
        box_(M.pirinc, 'serit_kenar', (0.58, 0.008, 0.008), (0.15, 0.062, 0.14 + sx * 0.076), bevel=0.0015, seg=1)
    done(4500, 'gk_')


def gaz_kolu_sap():
    # Orijin: dönme noktası (gaz kolu grubunun orijini); sap +y'ye 0.56, mavi top 0.58'de. x ekseni etrafında döner.
    # Beklenen bbox: x/z ±0.09, y -0.03..0.67.
    M = begin()
    top = mat('isik_mavi', '#3d7aff', rough=0.25, emit='#3d7aff', emit_strength=1.4)
    prof = [(0.0, -0.03), (0.032, -0.03), (0.032, 0.0), (0.024, 0.02), (0.02, 0.05)]
    y = 0.1
    while y < 0.48:
        prof += [(0.02, y), (0.024, y + 0.004), (0.024, y + 0.012), (0.02, y + 0.016)]
        y += 0.05
    prof += [(0.02, 0.5), (0.03, 0.51), (0.03, 0.53), (0.02, 0.54), (0.016, 0.58)]
    lathe_v('sap', prof, (0, 0, 0), M.pirinc, sides=28)
    sphere3('top', 0.09, (0, 0.58, 0), top, segs=32, rings=16)
    done(3500, 'gs_')


def gaz_kolu_dugme():
    # Orijin: düğmenin merkezi (0.12 x 0.05 x 0.12). Tek yuva 'dugme_renk': kodda kademeye göre boyanır.
    # Beklenen bbox: x/z ±0.06, y ±0.025.
    M = begin()
    d = mat('dugme_renk', '#ffffff', rough=0.5)
    box_(d, 'alt', (0.12, 0.034, 0.12), (0, -0.008, 0), bevel=0.008)
    box_(d, 'ust', (0.09, 0.016, 0.09), (0, 0.017, 0), bevel=0.006)
    done(900, 'gd_')


# ------------------------------------------------------------------ durak şalteri parçaları
def durak_salteri_kol():
    # Orijin: kolun dönme noktası (pedestal üst kapağının üstü, y=0.94). x ekseni etrafında döner. Sap +y'ye 0.6.
    # Beklenen bbox: x/z ±0.065, y -0.01..0.60.
    M = begin()
    top = mat('turkuaz_top', '#18b8c8', rough=0.3, metal=0.3)
    cylv('kol_govde', 0.025, 0.5, (0, 0.25, 0), M.gri, sides=24)
    cylv('taban_halka', 0.042, 0.05, (0, 0.06, 0), M.pirinc, sides=28, bevel=0.004)
    cylv('taban_halka2', 0.034, 0.02, (0, 0.1, 0), M.pirinc, sides=28)
    for y in (0.2, 0.3, 0.4):
        lathe_v('tutamak_halka', [(0.025, y), (0.031, y + 0.004), (0.031, y + 0.012), (0.025, y + 0.016)], (0, 0, 0), M.gri, sides=20)
    lathe_v('top_yuva', [(0.04, 0.49), (0.046, 0.495), (0.046, 0.508), (0.03, 0.516)], (0, 0, 0), M.pirinc, sides=24)
    sphere3('top', 0.06, (0, 0.55, 0), top, segs=32, rings=16)
    done(2500, 'ds_')


def durak_salteri_simge():
    # Orijin: pedestalın orijini (zemin merkezi, ön yüz +z). Ön panelde (z 0.16..0.17) ışıklı peron simgesi + iki lamba bileziği.
    # Pano çerçevesi y 0.43..0.77; simge y 0.58..0.72, lambalar y 0.47. Beklenen bbox: x ±0.1, y 0.455..0.725, z 0.158..0.17.
    M = begin()
    isik = mat('isik_turkuaz', '#18b8c8', rough=0.3, emit='#18b8c8', emit_strength=2.2)
    xy_extrude3('cati', [(-0.10, 0.70), (0.10, 0.70), (0.085, 0.725), (-0.085, 0.725)], 0.160, 0.170, isik)
    for sx in (-1, 1):
        box_(isik, 'direk', (0.014, 0.1, 0.01), (sx * 0.07, 0.645, 0.165), bevel=0.002, seg=1)
    box_(isik, 'peron', (0.2, 0.02, 0.01), (0, 0.585, 0.165), bevel=0.003, seg=1)
    box_(isik, 'sarkik', (0.012, 0.05, 0.01), (0, 0.66, 0.165), seg=1)
    for sx in (-1, 1):
        torusz('lamba_halka', 0.029, 0.004, (sx * 0.05, 0.47, 0.162), M.pirinc, major=28, minor=8)
    done(1500, 'dsi_')


def durak_salteri_lamba():
    # Orijin: lamba merkezi; tek yuva 'lamba_renk' kodda boyanır (yeşil/kırmızı). r=0.022. Beklenen bbox: ±0.022.
    M = begin()
    lamba = mat('lamba_renk', '#ffffff', rough=0.25)
    sphere3('lamba', 0.022, (0, 0, 0), lamba, segs=20, rings=10)
    done(600, 'dsl_')


# ------------------------------------------------------------------ göstergeler
def _gosterge(face_hex, red_arc, face_name):
    M = begin()
    face = mat(face_name, face_hex, rough=0.6)
    cizgi = mat('kadran_cizgi', '#1a1a1a', rough=0.6)
    kirmizi = mat('kadran_kirmizi', '#d82a2a', rough=0.5)
    torusz('cerceve', 0.16, 0.025, (0, 0, 0), M.pirinc, major=56, minor=16)
    cylz('arka', 0.16, 0.05, (0, 0, -0.03), M.demir, sides=40)
    cylz('boru', 0.022, 0.07, (0, 0, -0.085), M.pirinc, sides=16)
    cylz('yuz', 0.152, 0.006, (0, 0, -0.001), face, sides=56)
    # 270 derecelik skala: v=0 -> 135 derece (sol alt), v=1 -> -135 derece (sağ alt), ibre ile aynı
    if red_arc:
        a0, a1 = 45.0, 135.0   # +x'ten ölçülü: üstte ±45 derece
        pts = arc_pts(0, 0, 0.14, a0, a1, 14) + arc_pts(0, 0, 0.10, a1, a0, 14)
        xy_extrude3('kirmizi_yay', pts, 0.002, 0.0045, kirmizi)
    for i in range(21):
        v = i / 20
        th = 135 - 270 * v
        major = i % 5 == 0
        ln = 0.03 if major else 0.018
        rr = 0.133 - ln / 2
        p = (-rr * math.sin(math.radians(th)), rr * math.cos(math.radians(th)), 0.0058)
        box_(cizgi, 'cizgi', (0.0065 if major else 0.0035, ln, 0.0016), p, rot=(0, 0, th), seg=1)
    cylz('merkez', 0.016, 0.012, (0, 0, 0.002), M.pirinc, sides=20)
    done(4500, 'g_')


def gosterge_basinc():
    # Orijin: kadran merkezi, yüz +z'ye bakar; yarıçap 0.16 (+bilezik 0.185). Kırmızı yay üstte ±45 derece.
    # Beklenen bbox: x/y ±0.185, z -0.12..0.025.
    _gosterge('#f8f0dc', True, 'kadran_krem')


def gosterge_su():
    # Orijin: kadran merkezi, yüz +z; mavi kadran, kırmızı yay yok. Beklenen bbox: x/y ±0.185, z -0.12..0.025.
    _gosterge('#cfe6f2', False, 'kadran_mavi')


def gosterge_ibre():
    # Orijin: ibrenin dönme merkezi (kadran merkezi), +y'ye 0.125, kuyruk -0.03. z ekseni etrafında döner. Ön yüz z=0.01.
    # Beklenen bbox: x ±0.014, y -0.03..0.125, z 0.004..0.016.
    M = begin()
    ibre = mat('ibre_siyah', '#1a1a1a', rough=0.4)
    pts = [(-0.006, -0.03), (0.006, -0.03), (0.0055, -0.005), (0.0016, 0.125), (-0.0016, 0.125), (-0.0055, -0.005)]
    xy_extrude3('ibre', pts, 0.005, 0.0095, ibre)
    cylz('goz', 0.016, 0.006, (0, 0, 0.0115), M.pirinc, sides=20)
    done(800, 'gi_')


def gosterge_ayagi():
    # Orijin: taban merkezi (oyunda x=-0.95, zemin+1.0, z=kabin_on+0.9). Pirinç direk + koyu taban; tepede pirinç yuva.
    # Beklenen bbox: x/z ±0.06, y 0..0.34.
    M = begin()
    cylv('taban', 0.06, 0.04, (0, 0.02, 0), M.demir, sides=32, bevel=0.005)
    lathe_v('taban_boyun', [(0.04, 0.04), (0.05, 0.045), (0.05, 0.055), (0.028, 0.07)], (0, 0, 0), M.pirinc, sides=24)
    cylv('direk', 0.02, 0.27, (0, 0.175, 0), M.pirinc, sides=20)
    lathe_v('ust_yuva', [(0.026, 0.29), (0.036, 0.296), (0.036, 0.322), (0.02, 0.334)], (0, 0, 0), M.pirinc, sides=24)
    lathe_v('halka', [(0.02, 0.15), (0.027, 0.155), (0.027, 0.165), (0.02, 0.17)], (0, 0, 0), M.pirinc, sides=20)
    done(2500, 'ga_')


# ------------------------------------------------------------------ sinyal panosu çerçevesi
def sinyal_panosu():
    # Orijin: panonun merkezi. Çerçeve dışı 1.24 x 0.66; iç açıklık 1.15 x 0.575, arkalık yüzü z=0.028, yazı düzlemi (kodda) z=0.03.
    # Beklenen bbox: x ±0.62, y -0.33..0.35 (üst halka), z -0.04..0.036.
    M = begin()
    box_(M.demir, 'arkalik', (1.24, 0.66, 0.02), (0, 0, 0.018 - 0.01 - 0.0), bevel=0.003)
    box_(M.demir, 'arka_levha', (1.15, 0.575, 0.03), (0, 0, 0.013), seg=1)
    box_(M.pirinc, 'ust', (1.24, 0.0425, 0.06), (0, 0.33 - 0.02125, 0.006), bevel=0.006)
    box_(M.pirinc, 'alt', (1.24, 0.0425, 0.06), (0, -0.33 + 0.02125, 0.006), bevel=0.006)
    for sx in (-1, 1):
        box_(M.pirinc, 'yan', (0.045, 0.575, 0.06), (sx * (0.62 - 0.0225), 0, 0.006), bevel=0.006)
        for sy in (-1, 1):
            cylz('percin', 0.011, 0.008, (sx * 0.597, sy * 0.307, 0.038), M.pirinc, sides=14)
        box_(M.pirinc, 'tutucu', (0.05, 0.04, 0.03), (sx * 0.45, 0.345, -0.01), bevel=0.004)
    for sx in (-1, 0, 1):
        cylz('percin_ust', 0.008, 0.006, (sx * 0.3, 0.3095, 0.037), M.pirinc, sides=10)
        cylz('percin_alt', 0.008, 0.006, (sx * 0.3, -0.3095, 0.037), M.pirinc, sides=10)
    # iç ince pah çizgisi
    box_(M.pirinc, 'ic_ust', (1.15, 0.006, 0.01), (0, 0.2875, 0.033), seg=1)
    box_(M.pirinc, 'ic_alt', (1.15, 0.006, 0.01), (0, -0.2875, 0.033), seg=1)
    done(5000, 'sp_')

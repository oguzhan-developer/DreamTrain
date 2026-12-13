"""Kabin halısı, kazan dairesi parçaları (kömür yığını, ateş kutusu kapağı + ışığı, su seviye çubuğu). three koordinatları."""
from kabin_yardim import *


def kabin_hali():
    # Orijin: halının zemin ortası (oyunda x=-0.1, zemin, z=kabin_on+2.3). Boy z: 3.1 (+saçak), en x: 1.5.
    # Beklenen bbox: x ±0.75, y 0..0.034, z ±1.60.
    M = begin()
    krem = mat('krem', '#f4e6c4', rough=0.7)
    kirmizi = mat('hali_kirmizi', '#8a2a3a', rough=0.9)
    koyu = mat('hali_bordo', '#5e1a28', rough=0.9)
    box_(krem, 'kenar', (1.5, 0.012, 3.1), (0, 0.006, 0), bevel=0.003, seg=1)
    box_(kirmizi, 'zemin', (1.38, 0.010, 2.98), (0, 0.017, 0), bevel=0.003, seg=1)
    # pirinç şerit çerçeve (0.9 x 2.5 dış, 0.84 x 2.44 iç)
    for sz in (-1, 1):
        box_(M.pirinc, 'serit_z', (0.9, 0.006, 0.03), (0, 0.025, sz * 1.235), seg=1)
    for sx in (-1, 1):
        box_(M.pirinc, 'serit_x', (0.03, 0.006, 2.44), (sx * 0.435, 0.025, 0), seg=1)
    box_(koyu, 'ic_zemin', (0.84, 0.010, 2.44), (0, 0.025, 0), bevel=0.002, seg=1)
    # orta madalyon: elmas + iç elmas + merkez
    xz_extrude3('madalyon', [(0, -0.9), (0.34, 0), (0, 0.9), (-0.34, 0)], 0.030, 0.0335, krem)
    xz_extrude3('madalyon_ic', [(0, -0.72), (0.26, 0), (0, 0.72), (-0.26, 0)], 0.0335, 0.037, kirmizi)
    xz_extrude3('madalyon_cekirdek', [(0, -0.28), (0.12, 0), (0, 0.28), (-0.12, 0)], 0.037, 0.0395, M.pirinc)
    for sz in (-1, 1):
        for k in range(3):
            xz_extrude3('uc_elmas', [(0, sz * (0.95 + 0.16 * k) - 0.05), (0.06, sz * (0.95 + 0.16 * k)), (0, sz * (0.95 + 0.16 * k) + 0.05), (-0.06, sz * (0.95 + 0.16 * k))], 0.030, 0.034, krem)
    # kenar boyunca küçük pirinç elmaslar
    for i in range(14):
        z = -1.4 + i * (2.8 / 13)
        for sx in (-1, 1):
            xz_extrude3('kenar_elmas', [(sx * 0.715, z - 0.04), (sx * 0.715 + 0.025, z), (sx * 0.715, z + 0.04), (sx * 0.715 - 0.025, z)], 0.0215, 0.0235, M.pirinc)
    # saçaklar
    for sz in (-1, 1):
        for i in range(37):
            x = -0.72 + i * (1.44 / 36)
            cylz('sacak', 0.0035, 0.05, (x, 0.004, sz * 1.575), krem, sides=5)
    done(5000, 'hali_')


def komur_yigini():
    # Orijin: yığının taban merkezi (kömürlük üst kenar seviyesi). setFuel ölçeklendirir (y 0.3..1.2, x/z 0.55..1).
    # Beklenen bbox: x ±0.30, y -0.03..0.27, z ±0.32.
    M = begin()
    k1 = mat('komur', '#1a1a1e', rough=0.55, metal=0.15)
    k2 = mat('komur_acik', '#34343c', rough=0.5, metal=0.25)
    rng = random.Random(11)
    n = 0
    for ix in range(-2, 3):
        for iz in range(-2, 3):
            x = ix * 0.115 + rng.uniform(-0.03, 0.03)
            z = iz * 0.125 + rng.uniform(-0.03, 0.03)
            d = (x / 0.32) ** 2 + (z / 0.34) ** 2
            if d > 1.1:
                continue
            h = 0.19 * max(0.0, 1 - d)
            r = rng.uniform(0.065, 0.095)
            blob('kömür', (x, -0.01 + h + rng.uniform(0, 0.025), z), r, k2 if n % 4 == 3 else k1, seed=n, squash=(1, 0.8, 1))
            n += 1
    for i in range(7):
        a = i * 0.9
        blob('kömür_ust', (0.07 * math.cos(a), 0.2 + 0.01 * i % 0.03, 0.07 * math.sin(a)), 0.07, k1 if i % 2 else k2, seed=40 + i, squash=(1, 0.8, 1))
    done(3000, 'ky_')


def ates_kapagi():
    # Orijin: menteşe ekseninin orta noktası (y ekseni, kapağın sol kenarı); kapak +x'e 0.5 m, y ±0.21, kalınlık z -0.03..0.03,
    # tutamak +z'ye. Kod: pivot grubunun rotation.y'si açar. Beklenen bbox: x -0.03..0.5, y -0.23..0.23, z -0.03..0.105.
    M = begin()
    celik = mat('celik', '#3a3a44', metal=0.6, rough=0.45)
    plate = [(0.0, -0.21), (0.5, -0.21), (0.5, 0.10)] + [(0.25 + 0.25 * math.cos(math.radians(a)), 0.10 + 0.11 * math.sin(math.radians(a))) for a in range(0, 181, 15)][1:] + [(0.0, 0.10)]
    xy_extrude3('plaka', plate, -0.03, 0.02, celik)
    inset = [(0.035, -0.175), (0.465, -0.175), (0.465, 0.095)] + [(0.25 + 0.215 * math.cos(math.radians(a)), 0.095 + 0.085 * math.sin(math.radians(a))) for a in range(0, 181, 15)][1:] + [(0.035, 0.095)]
    xy_extrude3('ic_levha', inset, 0.02, 0.032, celik)
    cylz('damper', 0.075, 0.012, (0.25, 0.04, 0.038), M.demir, sides=36)
    torusz('damper_halka', 0.075, 0.007, (0.25, 0.04, 0.044), M.pirinc, major=40, minor=8)
    for dy in (-0.045, 0.0, 0.045):
        box_(M.pirinc, 'havalik', (0.11, 0.012, 0.01), (0.25, 0.04 + dy * 0.0 - 0.15 + (dy + 0.045) * 0.9 * 0, 0.036), seg=1)
    for sx in (-1, 1):
        box_(M.pirinc, 'tutamak_ayak', (0.022, 0.022, 0.05), (0.41, sx * 0.06 - 0.06, 0.06), bevel=0.003)
    box_(M.pirinc, 'tutamak', (0.03, 0.15, 0.03), (0.41, -0.06, 0.09), bevel=0.01)
    rv = []
    for i in range(9):
        a = i / 8
        rv.append(((0.03 + 0.44 * a, -0.2, 0.02), (0, 0, 1)))
    for sy in (-0.12, 0.0, 0.1):
        for sx in (0.03, 0.47):
            rv.append(((sx, sy, 0.02), (0, 0, 1)))
    rivets3('percin', rv, M.pirinc, r=0.012, h=0.01, n=8)
    for sy in (-1, 1):
        cylv('mentese', 0.028, 0.08, (0.0, sy * 0.14, 0.0), M.demir, sides=20, bevel=0.003)
        box_(M.demir, 'mentese_kayis', (0.2, 0.06, 0.02), (0.1, sy * 0.14, 0.03), bevel=0.004)
        cylv('mentese_pim', 0.012, 0.11, (0.0, sy * 0.14, 0.0), M.pirinc, sides=12)
    done(4500, 'ak_')


def ates_isigi():
    # Orijin: ateş kutusu ağzının merkezi (kapağın arkasında, kod ölçeklendirir 0.4..1.0). Ön yüz +z, derinlik 0..0.03.
    # Beklenen bbox: x ±0.21, y -0.16..0.16, z 0..0.03.
    M = begin()
    a1 = mat('isik_ates', '#ff7a2a', rough=0.4, emit='#ff7a2a', emit_strength=3.0)
    a2 = mat('isik_ates_sari', '#ffc850', rough=0.4, emit='#ffc850', emit_strength=3.5)
    komur = mat('komur', '#1a1a1e', rough=0.55, metal=0.15)
    box_(a1, 'zemin', (0.42, 0.32, 0.006), (0, 0, 0.003), seg=1)

    def flame(m, cx, w, h, z0, z1, lean=0.0):
        y0 = -0.12
        pts = [(cx - w / 2, y0), (cx - w * 0.42 + lean * 0.3, y0 + h * 0.35), (cx - w * 0.22 + lean * 0.6, y0 + h * 0.68),
               (cx + lean, y0 + h), (cx + w * 0.16 + lean * 0.7, y0 + h * 0.62), (cx + w * 0.4 + lean * 0.3, y0 + h * 0.32), (cx + w / 2, y0)]
        xy_extrude3('alev', pts, z0, z1, m)

    for cx, w, h, ln in ((-0.14, 0.11, 0.2, -0.02), (-0.06, 0.13, 0.27, 0.02), (0.03, 0.12, 0.3, -0.015), (0.11, 0.11, 0.22, 0.02), (0.17, 0.07, 0.15, -0.01)):
        flame(a2, cx, w * 0.62, h * 0.62, 0.008, 0.016, ln)
        flame(a1, cx, w, h, 0.006, 0.01, ln)
    for i in range(9):
        blob('kor', (-0.18 + i * 0.045, -0.135, 0.022), 0.03, komur, seed=i, squash=(1, 0.6, 0.8))
    done(2000, 'ai_')


def su_seviye():
    # Orijin: seviye çubuğunun alt orta noktası (oyunda cam yuvasında x=-0.29, y=0.13); çubuk +y'ye 0.5. Kod scale.y ile doldurur.
    # Beklenen bbox: x ±0.006, y 0..0.5, z ±0.03.
    M = begin()
    su = mat('su_mavi', '#4aa8e0', rough=0.2, emit='#1a4a70', emit_strength=1.2)
    box_(su, 'su', (0.012, 0.5, 0.06), (0, 0.25, 0), bevel=0.003, seg=1)
    done(300, 'sv_')

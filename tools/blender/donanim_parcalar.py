"""Ortak donanım: kürek, bidon, levye, bilet koçanı, yangın söndürücü + standı, imdat ipi, maske kolisi, ilk yardım, stand modelleri.
three.js koordinatlarıyla yazılmıştır. Elde taşınan sürümler de aynı modellerdir."""
from kabin_yardim import *


def kurek():
    # Orijin: sapın tutamağa yakın bölgesi (oyundaki eski kürek orijini): sap z -0.51..0.11, D tutamak z 0.13..0.175, kepçe z -0.62..-0.925
    # (sap +z, ağız -z, kepçe yüzü +y). Beklenen bbox: x ±0.13, y -0.04..0.06, z -0.93..0.18.
    M = begin()
    sap = mat('kurek_sap', '#9a6a3a', rough=0.65)
    celik = mat('kurek_celik', '#a4a8b2', metal=0.7, rough=0.4)
    parlak = mat('kurek_kenar', '#d0d4dc', metal=0.8, rough=0.3)
    cylz('sap', 0.016, 0.62, (0, 0, -0.2), sap, sides=20)
    cylx('capraz', 0.012, 0.092, (0, 0, 0.13), sap, sides=14)
    tube3('d_tutamak', [(0.045 * math.cos(math.radians(a)), 0, 0.13 + 0.045 * math.sin(math.radians(a))) for a in range(0, 181, 15)], 0.012, sap, sides=10)
    lathe_z('bilezik', [(0.021, 0.0), (0.024, 0.004), (0.024, 0.026), (0.021, 0.03)], (0, 0, 0.115), parlak, sides=24, cap=True)
    lathe_z('boyun', [(0.0, 0.0), (0.02, 0.0), (0.021, 0.08), (0.03, 0.125), (0.05, 0.16), (0.0, 0.16)], (0, 0, -0.46), celik, sides=24)

    def sm(t):
        t = max(0.0, min(1.0, t))
        return t * t * (3 - 2 * t)
    rows = []
    zs = [-0.62 - i * 0.305 / 13 for i in range(14)]
    for z in zs:
        s = -z - 0.62
        hw = 0.05 + 0.07 * sm(s / 0.11)
        y0 = -0.03 + 0.032 * (1 - sm(s / 0.07)) - 0.012 * sm((s - 0.22) / 0.085)
        row = []
        for j in range(13):
            u = (j - 6) / 6
            row.append((u * hw, y0 + 0.058 * abs(u) ** 3 * sm(s / 0.05 + 0.2), z))
        rows.append(row)
    surface('kepce', rows, celik, thick=0.005)
    for sx in (-1, 1):
        tube3('kenar', [(r[0 if sx < 0 else 12][0], r[0 if sx < 0 else 12][1] + 0.002, r[0][2]) for r in rows], 0.0045, parlak, sides=6)
        sphere3('percin', 0.008, (sx * 0.03, 0.0, -0.645), parlak, segs=10, rings=5)
    tube3('on_kenar', [r for r in rows[-1]], 0.0045, parlak, sides=6)
    done(4500, 'ku_')


def kurek_komur():
    # Orijin: kürek ile aynı (üstüne eklenir). Kepçedeki kömür yığını + kor. Beklenen bbox: x ±0.1, y -0.03..0.06, z -0.9..-0.64.
    M = begin()
    k1 = mat('komur', '#1a1a1e', rough=0.55, metal=0.15)
    k2 = mat('komur_acik', '#34343c', rough=0.5, metal=0.25)
    kor = mat('isik_kor', '#ff7a2a', rough=0.5, emit='#ff7a2a', emit_strength=2.4)
    rng = random.Random(5)
    for i in range(20):
        x = rng.uniform(-0.085, 0.085)
        z = rng.uniform(-0.86, -0.66)
        mound = 0.035 * (1 - abs(x) / 0.12) * (1 - abs(z + 0.76) / 0.14)
        blob('kömür', (x, 0.0 + rng.uniform(0, 0.02) + mound, z), rng.uniform(0.026, 0.038), k2 if i % 3 == 0 else k1, seed=i)
    for i in range(4):
        blob('kor', (rng.uniform(-0.05, 0.05), 0.045 + rng.uniform(0, 0.012), rng.uniform(-0.82, -0.7)), rng.uniform(0.011, 0.016), kor, seed=70 + i, jitter=0.15)
    done(2500, 'kk_')


def bidon():
    # Orijin: tabanın ortası, yükseklik 0.3 (tel kulp tepe 0.44). Ağzı açık, içi boş (su ayrı model). Etiket +z'de.
    # Beklenen bbox: x ±0.153, y 0..0.446, z ±0.14.
    M = begin()
    kirmizi = mat('bidon_kirmizi', '#b8372c', metal=0.3, rough=0.45)
    celik = mat('kurek_celik', '#a4a8b2', metal=0.7, rough=0.4)
    mavi = mat('etiket_mavi', '#4aa8e0', rough=0.4)
    H, RT, RB = 0.3, 0.14, 0.115
    lathe_v('govde', [(0.0, 0.0), (RB - 0.006, 0.0), (RB, 0.006), (RT, H), (RT - 0.005, H), (RB - 0.005, 0.012), (0.0, 0.012)], (0, 0, 0), kirmizi, sides=40, cap=False)
    torusv('agiz_halka', RT - 0.002, 0.0085, (0, H, 0), celik, major=40, minor=10)
    torusv('taban_halka', RB + 0.001, 0.006, (0, 0.007, 0), celik, major=40, minor=8)
    rm = RB + (RT - RB) * 0.5 + 0.002
    torusv('orta_bilezik', rm, 0.006, (0, H * 0.5, 0), celik, major=40, minor=8)
    tube3('tel_kulp', [(RT * math.cos(math.radians(a)), H + RT * math.sin(math.radians(a)), 0) for a in range(0, 181, 10)], 0.006, celik, sides=8)
    for sx in (-1, 1):
        sphere3('kulak', 0.013, (sx * RT, H, 0), celik, segs=14, rings=8)
    box_(M.pirinc, 'etiket_cerceve', (0.1, 0.09, 0.012), (0, H * 0.5, rm - 0.001), bevel=0.003)
    box_(mavi, 'etiket', (0.082, 0.07, 0.004), (0, H * 0.5, rm + 0.0055), bevel=0.001, seg=1)
    for sx in (-1, 1):
        for sy in (-1, 1):
            sphere3('percin', 0.0045, (sx * 0.044, H * 0.5 + sy * 0.037, rm + 0.0075), M.pirinc, segs=8, rings=4)
    done(4000, 'bd_')


def bidon_su():
    # Orijin: su diskinin merkezi (kod setFill ile y konumu ve xz ölçeğini ayarlar). r=0.128, kalınlık 0.004.
    M = begin()
    su = mat('su_saydam', '#4aa8e0', rough=0.15, emit='#1a4a70', emit_strength=1.0, alpha=0.92)
    cylv('su', 0.128, 0.004, (0, 0, 0), su, sides=40, bevel=0.0008)
    done(300, 'bs_')


def levye():
    # Orijin: çubuğun orta noktası; çubuk y ekseninde -0.38..0.36, kıvrık çatal ucu +y/+x tarafında, yassı uç -y'de.
    # Beklenen bbox: x -0.03..0.17, y -0.46..0.44, z ±0.03.
    M = begin()
    boya = mat('levye_kirmizi', '#b82a2a', metal=0.4, rough=0.45)
    celik = mat('levye_celik', '#3a3a40', metal=0.6, rough=0.45)
    cylv('govde', 0.015, 0.7, (0, -0.01, 0), boya, sides=24)
    for y in (-0.3, 0.28):
        lathe_v('bilezik', [(0.015, y - 0.015), (0.0195, y - 0.011), (0.0195, y + 0.011), (0.015, y + 0.015)], (0, 0, 0), celik, sides=20)
    # yassı uç: kama
    xy_extrude3('yassi_uc', [(-0.015, -0.36), (0.015, -0.36), (0.024, -0.455), (-0.002, -0.47), (-0.012, -0.45)], -0.0085, 0.0085, celik)
    # üst: kaz boynu kıvrımı ve çatal
    cx, cy, r = 0.07, 0.35, 0.07
    pts = [(0, 0.34, 0)] + [(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a)), 0) for a in range(180, -50, -15)]
    tube3('kivrim', pts, 0.015, boya, sides=16)
    ex, ey = pts[-1][0], pts[-1][1]
    for dz in (-0.011, 0.011):
        box_(celik, 'catal', (0.014, 0.07, 0.012), (ex + 0.004, ey - 0.03, dz), bevel=0.002, rot=(0, 0, 25))
    sphere3('boyun_birlesim', 0.016, (0, 0.345, 0), boya, segs=12, rings=6)
    done(3000, 'lv_')


def bilet_kocani():
    # Orijin: kâğıt destesinin merkezi (y 0.075); üstte tel spiral (y 0.18), ön yüz +z, kalem sağda. Beklenen bbox: x -0.08..0.11, y -0.03..0.19, z ±0.0165.
    M = begin()
    kagit = mat('kagit_krem', '#f4ecd8', rough=0.85)
    kirmizi = mat('bilet_kirmizi', '#c8322e', rough=0.6)
    cizgi = mat('cizgi_gri', '#9a8a70', rough=0.8)
    mukavva = mat('mukavva', '#8a6a44', rough=0.8)
    gumus = mat('gumus', '#c8ccd4', metal=0.8, rough=0.3)
    mavi = mat('kalem_mavi', '#2a4a8a', rough=0.4)
    kahve = mat('kalem_ucu', '#3a2a1a', rough=0.6)
    box_(kagit, 'deste', (0.15, 0.2, 0.025), (0, 0.075, 0), bevel=0.002, seg=1)
    box_(mukavva, 'arka', (0.154, 0.206, 0.005), (0, 0.075, -0.015), bevel=0.0015, seg=1)
    box_(kirmizi, 'baslik', (0.152, 0.03, 0.028), (0, 0.165, 0.002), bevel=0.002, seg=1)
    for y in (0.03, 0.06, 0.09, 0.12):
        box_(cizgi, 'satir', (0.11, 0.004, 0.0015), (0, y, 0.0132), seg=1)
    for k in range(4):
        box_(cizgi, 'kenar_olugu', (0.0015, 0.19, 0.0016), (-0.0752, 0.075, -0.004 + k * 0.0045), seg=1)
    for x in (-0.05, -0.025, 0, 0.025, 0.05):
        torusx('spiral', 0.008, 0.0015, (x, 0.18, 0), gumus, major=14, minor=5)
    cyl('kalem', r=0.006, h=0.17, loc=T(0.09, 0.08, 0.012), rot=(0, -11.46, 0), sides=12, material=mavi)
    cyl('kalem_ucu', r=0.006, h=0.02, r2=0.001, loc=T(0.105, -0.01, 0.012), rot=(0, -191.46, 0), sides=12, material=kahve)
    box_(gumus, 'kalem_klips', (0.004, 0.05, 0.003), (0.081, 0.14, 0.019), rot=(0, 0, 11.46), seg=1)
    done(2500, 'bk_')


def sondurucu():
    # Orijin: taban ortası, +y yukarı, hortum ağzı -z yönünde (uç noktası z=-0.3225; kod tip nesnesini (0,0.45,-0.325)'e koyar).
    # Beklenen bbox: x ±0.078, y 0..0.61, z -0.3225..0.11.
    M = begin()
    kirmizi = mat('sond_kirmizi', '#c8161e', metal=0.3, rough=0.4)
    siyah = mat('sond_siyah', '#18181c', metal=0.4, rough=0.5)
    celik = mat('sond_celik', '#b8bcc4', metal=0.7, rough=0.35)
    etiket = mat('sond_etiket', '#f2eee4', rough=0.7)
    beyaz = mat('sond_beyaz', '#f8f6f0', rough=0.6)
    yesil = mat('sond_yesil', '#38a838', rough=0.5)
    altin = mat('sond_altin', '#e8c050', metal=0.8, rough=0.3)
    prof = [(0.0, 0.025), (0.075, 0.025), (0.075, 0.445)] + [(0.075 * math.cos(math.radians(t)), 0.445 + 0.0563 * math.sin(math.radians(t))) for t in range(12, 91, 13)]
    lathe_v('govde', prof, (0, 0, 0), kirmizi, sides=48, cap=False)
    lathe_v('taban', [(0.0, 0.0), (0.078, 0.0), (0.079, 0.003), (0.079, 0.022), (0.075, 0.027), (0.0, 0.027)], (0, 0, 0), siyah, sides=48, cap=False)
    lathe_v('etiket_bant', [(0.0752, 0.185), (0.0766, 0.19), (0.0766, 0.31), (0.0752, 0.315)], (0, 0, 0), etiket, sides=48, cap=False)
    xy_extrude3('alev', flame_pts(0, 0.245, 0.05, 0.06), -0.0760, -0.0782, kirmizi)
    box_(kirmizi, 'serit', (0.07, 0.012, 0.0022), (0, 0.295, -0.0772), seg=1)
    box_(kirmizi, 'serit_arka', (0.07, 0.012, 0.0022), (0, 0.25, 0.0772), seg=1)
    lathe_v('boyun', [(0.03, 0.47), (0.024, 0.482), (0.02, 0.5), (0.02, 0.52), (0.03, 0.525), (0.0, 0.525)], (0, 0, 0), celik, sides=24)
    box_(siyah, 'vana', (0.05, 0.04, 0.09), (0, 0.535, 0.005), bevel=0.008)
    box_(celik, 'tasima_sapi', (0.028, 0.012, 0.15), (0, 0.565, 0.035), bevel=0.003, rot=(7, 0, 0))
    box_(siyah, 'tetik', (0.03, 0.012, 0.14), (0, 0.595, 0.03), bevel=0.003, rot=(-16, 0, 0))
    torusx('pim_halka', 0.014, 0.003, (0.032, 0.548, 0.02), altin, major=20, minor=6)
    cylx('manometre', 0.019, 0.012, (0.03, 0.53, -0.012), celik, sides=24)
    cylx('manometre_yuz', 0.0155, 0.002, (0.037, 0.53, -0.012), beyaz, sides=24)
    torusx('manometre_halka', 0.018, 0.0028, (0.0375, 0.53, -0.012), celik, major=24, minor=6)
    box_(yesil, 'ibre', (0.0014, 0.014, 0.003), (0.0392, 0.5345, -0.0105), rot=(0, 0, 0), seg=1)
    hose = catmull([(0, 0.535, -0.04), (0, 0.522, -0.1), (0, 0.47, -0.16), (0, 0.45, -0.225)], per=8)
    tube3('hortum', hose, 0.011, siyah, sides=12)
    cylz('rakor', 0.014, 0.03, (0, 0.45, -0.235), celik, sides=18)
    lathe_z('huni', [(0.0125, 0.0), (0.0265, 0.0725), (0.0235, 0.0725), (0.0095, 0.0)], (0, 0.45, -0.25), siyah, sides=24, cap=False)
    done(5500, 'sd_')


def sondurucu_standi():
    # Orijin: söndürücü taban ortası (stand yereli); duvar plakası z=-0.1 (arkada), +z koridora. Kod 1.15 ölçekler.
    # Beklenen bbox: x ±0.085, y 0..0.845, z -0.112..0.085.
    M = begin()
    kirmizi = mat('tabela_kirmizi', '#d82a2a', rough=0.5)
    beyaz = mat('tabela_beyaz', '#ffffff', rough=0.5)
    box_(M.demir, 'plaka', (0.17, 0.62, 0.02), (0, 0.34, -0.1), bevel=0.004)
    for sy in (0.13, 0.55):
        cylz('plaka_vida', 0.009, 0.006, (0, sy, -0.087), M.pirinc, sides=12)
    torusv('kelepce', 0.081, 0.009, (0, 0.36, 0), M.demir, major=40, minor=8)
    box_(M.demir, 'kelepce_blok', (0.03, 0.03, 0.03), (0, 0.36, -0.085), bevel=0.004)
    box_(M.demir, 'kelepce_kulak', (0.05, 0.012, 0.03), (0, 0.36, -0.07), bevel=0.003)
    cylz('kelepce_cıvata', 0.007, 0.012, (0, 0.36, -0.065), M.pirinc, sides=10)
    lathe_v('kap', [(0.0, 0.005), (0.07, 0.005), (0.085, 0.055), (0.0805, 0.055), (0.067, 0.012), (0.0, 0.012)], (0, 0, 0), M.demir, sides=32, cap=False)
    box_(M.demir, 'taban_plaka', (0.1, 0.01, 0.1), (0, 0.005, -0.05), bevel=0.002)
    box_(kirmizi, 'tabela', (0.15, 0.12, 0.004), (0, 0.78, -0.088), bevel=0.0015, seg=1)
    xy_extrude3('alev', flame_pts(0, 0.78, 0.07, 0.085), -0.0858, -0.0822, beyaz)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cylz('tabela_ayak', 0.0055, 0.016, (sx * 0.068, 0.78 + sy * 0.05, -0.098), M.pirinc, sides=8)
    done(3500, 'st_')


def imdat_ipi():
    # Orijin: ipin tavan bağlantı noktası (tavanın 0.05 altı; oyunda y=zemin+H-0.05). İp -y'ye 1.15 m (H=3.2 için), top en altta.
    # Beklenen bbox: x ±0.06, y -1.262..0.05, z ±0.06.
    M = begin()
    ip = mat('ip_krem', '#d8c090', rough=0.9)
    kirmizi = mat('ip_kirmizi', '#d82a2a', rough=0.4)
    L = 1.15
    lathe_v('flans', [(0.0, 0.05), (0.055, 0.05), (0.055, 0.04), (0.03, 0.036), (0.0, 0.036)], (0, 0, 0), M.pirinc, sides=28, cap=False)
    lathe_v('goz_boyun', [(0.018, 0.036), (0.014, 0.01), (0.012, 0.0)], (0, 0, 0), M.pirinc, sides=14)
    n = 120
    for ph in (0, math.pi):
        pts = []
        for i in range(n + 1):
            t = i / n
            a = ph + t * L / 0.055 * 2 * math.pi
            pts.append((0.0065 * math.cos(a), -t * L, 0.0065 * math.sin(a)))
        tube3('ip', pts, 0.0072, ip, sides=4)
    lathe_v('somun', [(0.019, -L + 0.03), (0.024, -L + 0.025), (0.024, -L), (0.017, -L - 0.006)], (0, 0, 0), M.pirinc, sides=20)
    lathe_v('top', [(0.012, -L - 0.004), (0.03, -L - 0.012), (0.05, -L - 0.03), (0.06, -L - 0.055), (0.05, -L - 0.08), (0.03, -L - 0.098), (0.0, -L - 0.112)], (0, 0, 0), kirmizi, sides=28)
    done(4000, 'ip_')


def maske_kolisi():
    # Orijin: kolinin taban ortası; x 0.5, z 0.62 (boy), yükseklik 0.34 (üst kenar); iç taban 0.30. Duvara bakan yan -x.
    # Beklenen bbox: x ±0.255, y 0..0.35, z ±0.33.
    M = begin()
    serit = mat('maske_serit', '#2f9bb5', rough=0.6)
    ip = mat('ip_krem', '#d8c090', rough=0.9)
    acik = mat('ahsap_acik', '#6a4428', rough=0.6)
    W, D, H = 0.5, 0.62, 0.34
    box_(M.ahsap, 'taban', (W, 0.03, D), (0, 0.015, 0), bevel=0.003)
    box_(M.ahsap, 'ic_taban', (W - 0.04, 0.02, D - 0.04), (0, 0.29, 0), seg=1)
    for k in range(3):
        y = 0.035 + k * 0.1
        for sx in (-1, 1):
            box_(acik if k % 2 else M.ahsap, 'yan_tahta', (0.02, 0.095, D), (sx * (W / 2 - 0.01), y + 0.0475, 0), bevel=0.003)
        for sz in (-1, 1):
            box_(acik if k % 2 == 0 else M.ahsap, 'uc_tahta', (W - 0.04, 0.095, 0.02), (0, y + 0.0475, sz * (D / 2 - 0.01)), bevel=0.003)
    for sx in (-1, 1):
        for sz in (-1, 1):
            box_(M.ahsap, 'kose_dikme', (0.04, H, 0.04), (sx * (W / 2 - 0.02), H / 2, sz * (D / 2 - 0.02)), bevel=0.004)
            box_(M.pirinc, 'kose_bagi', (0.052, 0.012, 0.052), (sx * (W / 2 - 0.02), H + 0.002, sz * (D / 2 - 0.02)), bevel=0.003)
        box_(serit, 'yan_serit', (0.004, 0.12, 0.34), (sx * (W / 2 + 0.002), 0.18, 0), seg=1)
    for sz in (-1, 1):
        box_(M.pirinc, 'ust_serit', (W, 0.012, 0.03), (0, H + 0.002, sz * (D / 2 - 0.015)), bevel=0.003)
        tube3('tutacak', [(-0.07, 0.24, sz * (D / 2 + 0.004)), (-0.06, 0.27, sz * (D / 2 + 0.03)), (0.06, 0.27, sz * (D / 2 + 0.03)), (0.07, 0.24, sz * (D / 2 + 0.004))], 0.009, ip, sides=6)
    for z in (-0.18, 0.0, 0.18):
        box_(M.pirinc, 'bant', (W + 0.01, 0.02, 0.012), (0, 0.17, z), seg=1)
    done(4500, 'mk_')


def maske_destesi():
    # Orijin: kolinin taban ortası (kolinin üstünde, iç taban 0.30'dan başlar). 4 kat maske paketi, her kat 20 derece döndürülmüş.
    # Beklenen bbox: x ±0.27, y 0.31..0.44, z ±0.28.
    M = begin()
    acik = mat('maske_acik', '#dff3ff', rough=0.8)
    bant = mat('maske_bant', '#2a6a8a', rough=0.6)
    kat = mat('maske_cizgi', '#bcd8ea', rough=0.8)
    for i in range(4):
        y = 0.3225 + i * 0.03
        ang = i * 20.0
        box_(acik, 'maske', (0.4, 0.025, 0.5), (0, y, 0), bevel=0.004, rot=(0, ang, 0))
        for dz in (-0.12, 0.0, 0.12):
            px, pz = rot_xz(0, dz, ang)
            box_(kat, 'kat_izi', (0.39, 0.003, 0.006), (px, y + 0.0128, pz), rot=(0, ang, 0), seg=1)
        px, pz = rot_xz(0, 0.0, ang)
        box_(bant, 'bant', (0.44, 0.006, 0.08), (px, y + 0.0135, pz), bevel=0.001, rot=(0, ang, 0), seg=1)
    done(2500, 'md_')


def adisyon_standi():
    # Orijin: standın taban ortası (stand yereli; +z koridor, duvar -z). Oyunda y=zemin+1.2, sağ duvarda -90 derece döndürülür.
    # Beklenen bbox: x ±0.13, y -0.1..0.22, z -0.13..0.11.
    M = begin()
    acik = mat('ahsap_acik', '#6a4428', rough=0.6)
    box_(M.ahsap, 'taban', (0.26, 0.04, 0.2), (0, 0.02, 0), bevel=0.004)
    box_(acik, 'sirt', (0.24, 0.2, 0.025), (0, 0.11, -0.08), bevel=0.004, rot=(-14.3, 0, 0))
    box_(acik, 'dudak', (0.24, 0.06, 0.02), (0, 0.06, 0.085), bevel=0.004)
    box_(M.pirinc, 'etiket', (0.12, 0.02, 0.005), (0, 0.095, 0.097), bevel=0.001, seg=1)
    box_(M.ahsap, 'duvar_destek', (0.04, 0.14, 0.02), (0, -0.04, -0.06), bevel=0.003, rot=(40, 0, 0))
    for sx in (-1, 1):
        box_(M.ahsap, 'yan_kulak', (0.012, 0.05, 0.19), (sx * 0.125, 0.065, 0.0), bevel=0.003)
        cylz('vida', 0.006, 0.006, (sx * 0.08, 0.07, 0.0965), M.pirinc, sides=8)
    done(2500, 'as_')


def ilkyardim_panosu():
    # Orijin: standın yereli; pano yüzü +x (koridora), duvar -x'te (x=-0.025). Oyunda sol duvarda (-HW+0.01, zemin+1.45).
    # Beklenen bbox: x -0.025..0.1, y -0.215..0.37, z ±0.29.
    M = begin()
    yesil = mat('pano_yesil', '#1f7a4a', rough=0.6)
    beyaz = mat('kutu_beyaz', '#f4f0e8', rough=0.6)
    box_(yesil, 'pano', (0.02, 0.5, 0.58), (-0.015, 0, 0), bevel=0.004)
    box_(beyaz, 'arti_zemin', (0.01, 0.1, 0.1), (0.0, 0.31, 0), bevel=0.003)
    box_(yesil, 'arti_yatay', (0.004, 0.025, 0.07), (0.006, 0.31, 0), seg=1)
    box_(yesil, 'arti_dikey', (0.004, 0.07, 0.025), (0.006, 0.31, 0), seg=1)
    for sz in (-1, 1):
        box_(beyaz, 'kenar', (0.004, 0.5, 0.012), (-0.003, 0, sz * 0.284), seg=1)
        box_(M.gri, 'kanca', (0.08, 0.02, 0.02), (0.04, 0.2, sz * 0.12), bevel=0.004)
        box_(M.gri, 'kanca_uc', (0.02, 0.04, 0.02), (0.08, 0.21, sz * 0.12), bevel=0.004)
        box_(M.gri, 'raf_destek', (0.085, 0.015, 0.02), (0.045, -0.2, sz * 0.2), bevel=0.003, rot=(0, 0, 40))
        cylx('vida', 0.008, 0.006, (-0.002, 0.22, sz * 0.25), M.pirinc, sides=10)
        cylx('vida', 0.008, 0.006, (-0.002, -0.22, sz * 0.25), M.pirinc, sides=10)
    box_(M.gri, 'raf', (0.1, 0.02, 0.48), (0.05, -0.19, 0), bevel=0.003)
    box_(M.gri, 'raf_dudak', (0.012, 0.035, 0.48), (0.1, -0.177, 0), bevel=0.003)
    done(3000, 'ip_')


def ilkyardim_cantasi():
    # Orijin: çantanın merkezi; 0.12 (x) x 0.3 (y) x 0.42 (z), kırmızı haç +x yüzünde, tutamak üstte. Standda x yönü koridor.
    # Beklenen bbox: x -0.06..0.07, y -0.15..0.19, z ±0.21.
    M = begin()
    beyaz = mat('kutu_beyaz', '#f4f0e8', rough=0.6)
    kirmizi = mat('kutu_kirmizi', '#d82a2a', rough=0.5)
    gri = mat('kutu_gri', '#6a6a72', metal=0.4, rough=0.5)
    box_(beyaz, 'govde', (0.12, 0.3, 0.42), (0, 0, 0), bevel=0.014)
    box_(kirmizi, 'hac_yatay', (0.008, 0.07, 0.22), (0.063, 0, 0), bevel=0.0015, seg=1)
    box_(kirmizi, 'hac_dikey', (0.008, 0.2, 0.07), (0.063, 0, 0), bevel=0.0015, seg=1)
    box_(gri, 'sap_ayak', (0.04, 0.03, 0.03), (0, 0.158, -0.07), bevel=0.004)
    box_(gri, 'sap_ayak', (0.04, 0.03, 0.03), (0, 0.158, 0.07), bevel=0.004)
    box_(gri, 'sap', (0.04, 0.025, 0.17), (0, 0.18, 0), bevel=0.007)
    box_(gri, 'dikis', (0.124, 0.006, 0.424), (0, 0.095, 0), seg=1)
    for sz in (-1, 1):
        box_(M.pirinc, 'mandal', (0.012, 0.04, 0.03), (0.063, 0.095, sz * 0.15), bevel=0.003)
        box_(M.pirinc, 'mentese', (0.012, 0.04, 0.03), (-0.063, 0.095, sz * 0.12), bevel=0.003)
    done(2500, 'ic_')


def kurek_standi():
    # Orijin: standın yereli (-z duvar, duvar yüzeyi z=-0.22, zemin y=0). Duvar plakası z=-0.21, U kelepçe y~0.85, yer tepsisi z 0.2..0.6.
    # Kürek bu standa lean=-pi/2+0.55 ile yaslanır (kod). Beklenen bbox: x ±0.18, y 0..1.04, z -0.22..0.615.
    M = begin()
    ky, kz = 0.8526, -0.0261
    box_(M.demir, 'plaka', (0.24, 0.34, 0.02), (0, ky + 0.02, -0.21), bevel=0.004)
    for sx in (-1, 1):
        box_(M.pirinc, 'kelepce_kol', (0.022, 0.022, abs(kz + 0.21)), (sx * 0.055, ky - 0.02, (kz - 0.21) / 2), bevel=0.003)
        box_(M.pirinc, 'kelepce_dik', (0.022, 0.09, 0.022), (sx * 0.055, ky + 0.03, kz + 0.035), bevel=0.003)
        for sy in (-1, 1):
            cylz('plaka_vida', 0.01, 0.006, (sx * 0.09, ky + 0.02 + sy * 0.12, -0.197), M.pirinc, sides=12)
    box_(M.pirinc, 'kelepce_on', (0.132, 0.022, 0.022), (0, ky - 0.02, kz + 0.035), bevel=0.003)
    box_(M.demir, 'tepsi_taban', (0.36, 0.03, 0.4), (0, 0.015, 0.4), bevel=0.004)
    box_(M.demir, 'tepsi_arka', (0.36, 0.08, 0.025), (0, 0.05, 0.6), bevel=0.004)
    for sx in (-1, 1):
        box_(M.demir, 'tepsi_yan', (0.025, 0.06, 0.4), (sx * 0.18, 0.045, 0.4), bevel=0.004)
    box_(M.pirinc, 'tepsi_serit', (0.36, 0.012, 0.03), (0, 0.092, 0.6), bevel=0.002)
    done(3500, 'ks_')


def levye_standi():
    # Orijin: tahtanın merkezi (stand yereli; tahta yüzü -x'e, duvar +x'te). Tahta 0.03 x 0.42 x 0.95, kancalar z ±0.3.
    # Beklenen bbox: x -0.1..0.015, y -0.21..0.21, z ±0.475.
    M = begin()
    kirmizi = mat('tabela_kirmizi', '#d82a2a', rough=0.5)
    box_(M.ahsap, 'tahta', (0.03, 0.42, 0.95), (0, 0, 0), bevel=0.004)
    for sz in (-1, 1):
        box_(M.pirinc, 'kanca', (0.08, 0.03, 0.03), (-0.05, -0.02, sz * 0.3), bevel=0.004)
        box_(M.pirinc, 'kanca_uc', (0.02, 0.05, 0.03), (-0.09, 0.0, sz * 0.3), bevel=0.004)
        for sy in (-1, 1):
            cylx('vida', 0.01, 0.008, (-0.019, sy * 0.16, sz * 0.42), M.pirinc, sides=12)
    box_(kirmizi, 'etiket', (0.005, 0.06, 0.3), (-0.017, 0.16, 0), bevel=0.001, seg=1)
    box_(M.pirinc, 'cerceve_alt', (0.008, 0.008, 0.32), (-0.0185, 0.123, 0), seg=1)
    box_(M.pirinc, 'cerceve_ust', (0.008, 0.008, 0.32), (-0.0185, 0.197, 0), seg=1)
    done(2500, 'ls_')


def bidon_standi():
    # Orijin: standın yereli (-z duvar, duvar yüzeyi z=-0.22, zemin y=0). Raf y 0.8, bidon rafın üstünde (y 0.8375).
    # Beklenen bbox: x ±0.23, y 0..1.25, z -0.22..0.16.
    M = begin()
    mavi = mat('etiket_mavi', '#4aa8e0', rough=0.4)
    acik = mat('ahsap_acik', '#6a4428', rough=0.6)
    box_(M.ahsap, 'plaka', (0.46, 0.46, 0.02), (0, 1.02, -0.21), bevel=0.004)
    box_(acik, 'raf', (0.44, 0.035, 0.36), (0, 0.82, -0.03), bevel=0.004)
    box_(M.demir, 'on_kenar', (0.44, 0.03, 0.02), (0, 0.855, 0.15), bevel=0.003)
    for sx in (-1, 1):
        box_(M.demir, 'on_ayak', (0.035, 0.82, 0.035), (sx * 0.2, 0.41, 0.13), bevel=0.005)
        box_(M.demir, 'destek', (0.03, 0.34, 0.025), (sx * 0.2, 0.9, -0.09), bevel=0.004, rot=(-37, 0, 0))
        for sy in (-1, 1):
            cylz('plaka_vida', 0.011, 0.006, (sx * 0.19, 1.02 + sy * 0.19, -0.197), M.pirinc, sides=12)
    box_(M.pirinc, 'etiket', (0.14, 0.09, 0.004), (0, 1.12, -0.198), bevel=0.001, seg=1)
    box_(mavi, 'etiket_ic', (0.09, 0.06, 0.004), (0, 1.12, -0.194), seg=1)
    done(3000, 'bds_')

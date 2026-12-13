"""Peron kulübeleri: gazete büfesi (Kiosk.js), gişe parası (TicketBooth.js) ve zıplatıcı (JumpPad.js) modelleri.
three.js koordinatlarıyla (bkz. dtcommon.T).

Büfe modelleri (kiosk_govde / kiosk_cam / kiosk_isik) ORİJİNİ servis camı ekseninde taşır: x = 0 peron ön yüzü (face),
y = 0 peron üstü (H), z = 0 büfe merkezi (durak z = 18). Kod modelParts(..., {p: [face, H, 18]}) ile yerleştirir.
Palet yuvaları (brick, stone, cream, wood, woodD, gold) kodda StopSystem paletiyle boyanır; diğer yuvalar kendi rengini taşır.
Zıplatıcı modelleri orijini pedin merkezinde, peron yüzeyindedir (y = 0). Işık modeli (ziplatici_isik) ring/core/chev/beam
yuvalarını ayrı ayrı verir (kodda her biri kendi katkılı malzemesiyle çizilir).
"""
import math

import bmesh

import dtcommon
from dtcommon import G, add, box3, cylv, cylz, cylx, join_all, lathe_v, mat, reset, finish, sphere3, torusv, tube3, low_bevels, T  # noqa: F401
import dtmodel

PAL = {
    'brick': '#9a5444', 'stone': '#d8cfc0', 'cream': '#f0e2c4', 'wood': '#8a5a3a', 'woodD': '#5e3a22', 'gold': '#d9a441',
}


def _pal():
    M = {}
    for k, v in PAL.items():
        M[k] = mat(k, v, metal=0.6 if k == 'gold' else 0.0, rough=0.35 if k == 'gold' else 0.8)
    return M


def _m(M, name, color, **kw):
    if name not in M:
        M[name] = mat(name, color, **kw)
    return M[name]


def torusx(name, R, r, p, m, major=16, minor=6):
    """Halkası yz düzleminde (normali three x) torus."""
    return add(m, dtmodel.torus(name, R=R, r=r, loc=T(*p), rot=(0, 90, 0), material=m, major=major, minor=minor))


def _deg(rad):
    return rad * 180.0 / math.pi


# =========================================================================================== BÜFE GÖVDESİ
def kiosk_govde():
    reset()
    G.clear()
    M = _pal()
    for n, c in (('tahta', '#1d2622'), ('civi', '#b0a890'), ('hali', '#8a3a3a'), ('hali2', '#6a2a2a'), ('cuval', '#2b2b30'),
                 ('ip', '#5a4a3a'), ('yardim', '#f4f0e8'), ('kirmizi', '#d82a2a'), ('sondurucu', '#c83030'), ('siyah', '#222222'),
                 ('tepsi', '#b8b8c0'), ('bardak', '#f4ecd8'), ('bat_a', '#c8503a'), ('bat_b', '#3a6ac8'), ('bat_c', '#e8c060'),
                 ('maske', '#7fb6c8'), ('beyaz', '#ffffff'), ('fener_g', '#2a2a2a'), ('bakir', '#b8733a')):
        _m(M, n, c, metal=0.5 if n in ('bakir', 'tepsi', 'sondurucu') else 0.0, rough=0.5)

    def b(name, size, p, m, bv=0.0, rot=(0, 0, 0)):
        return box3(name, size, p, M[m], bevel=bv if bv >= 0.012 else 0.0, rot=rot)

    # ---- kabuk: temel, çatı, arka ve yan duvarlar
    b('temel', (2.8, 0.78, 9.4), (1.3, -0.51, 0), 'brick')
    b('temel_ust', (2.8, 0.12, 9.4), (1.3, -0.06, 0), 'stone')
    b('cati', (2.8, 0.2, 9.2), (1.3, 2.8, 0), 'cream', 0.02)
    b('arka', (0.1, 2.7, 9), (2.55, 1.35, 0), 'wood')
    for z in (-4.45, 4.45):
        b('yan', (2.6, 2.7, 0.1), (1.3, 1.35, z), 'wood')
    for z in (-3.4, -1.0, 1.0, 3.4):  # tavan kirişleri
        b('kiris', (2.5, 0.08, 0.1), (1.3, 2.66, z), 'woodD')
    b('korkuluk_arka', (0.02, 0.06, 9), (2.49, 1.0, 0), 'woodD')  # arka duvar silmesi
    # ---- ön duvar: alt şerit + kabartma paneller, alın, uç sütunlar
    b('on_alt', (0.1, 1.0, 9), (0.05, 0.5, 0), 'wood')
    for z in (-3.7, -2.3, 2.3, 3.7):
        b('panel', (0.03, 0.7, 1.2), (-0.015, 0.45, z), 'wood')
    b('on_alin', (0.1, 0.5, 9), (0.05, 2.45, 0), 'wood')
    b('alin_serit_ust', (0.14, 0.04, 9), (0.05, 2.68, 0), 'cream')
    b('alin_serit_alt', (0.14, 0.04, 9), (0.05, 2.22, 0), 'cream')
    for z in (-4.3, 4.3):
        b('sutun', (0.14, 1.2, 0.3), (0.05, 1.6, z), 'woodD', 0.012)
        b('sutun_baslik', (0.18, 0.06, 0.36), (0.05, 2.17, z), 'woodD', 0.01)
        b('sutun_taban', (0.18, 0.06, 0.36), (0.05, 1.03, z), 'woodD', 0.01)
    # cam bölmelerin çerçevesi ve çıtaları (camın kendisi kiosk_cam modelinde)
    for z0, z1 in ((-4.15, -0.9), (0.9, 4.15)):
        ln = z1 - z0
        mid = (z0 + z1) / 2
        b('citayatay', (0.03, 0.04, ln), (0.065, 1.6, mid), 'cream')
        b('cerceve_ust', (0.04, 0.05, ln), (0.065, 2.175, mid), 'cream')
        b('cerceve_alt', (0.04, 0.05, ln), (0.065, 1.025, mid), 'cream')
        for z in (z0, z1):
            b('cerceve_yan', (0.04, 1.2, 0.05), (0.065, 1.6, z), 'cream')
        n = round(ln / 1.1)
        for i in range(1, n):
            b('citadik', (0.03, 1.2, 0.04), (0.065, 1.6, z0 + ln * i / n), 'cream')
    # ---- servis camı: açık pencere, kenar rayları, yukarı kaldırılmış kayar kanat çerçevesi
    for z in (-0.83, 0.83):
        b('servis_ray', (0.08, 1.64, 0.1), (-0.02, 1.62, z), 'cream', 0.01)
    b('kanat_ust', (0.05, 0.05, 1.64), (-0.03, 2.55, 0), 'woodD', 0.008)
    b('kanat_alt', (0.05, 0.05, 1.64), (-0.03, 2.18, 0), 'woodD', 0.008)
    for z in (-0.81, 0.81):
        b('kanat_yan', (0.05, 0.37, 0.04), (-0.03, 2.365, z), 'woodD')
    # ---- servis tezgâhı: ahşap tabla, pirinç kenar, konsollar ve payandalar
    b('tezgah', (0.55, 0.07, 1.9), (-0.17, 1.03, 0), 'wood', 0.012)
    b('tezgah_on', (0.03, 0.08, 1.94), (-0.455, 1.03, 0), 'gold', 0.01)
    for z in (-0.95, 0.95):
        b('tezgah_yan', (0.57, 0.08, 0.03), (-0.17, 1.03, z), 'gold', 0.008)
    for z in (-0.6, 0.6):
        b('konsol', (0.4, 0.1, 0.08), (-0.22, 0.93, z), 'woodD', 0.008)
        b('payanda', (0.34, 0.05, 0.06), (-0.14, 0.72, z), 'woodD', 0.006, rot=(0, 0, 45))
    # ---- küçük raf (açıklığın sağı)
    b('raf_kucuk', (0.4, 0.08, 3.0), (-0.2, 0.95, 2.8), 'woodD', 0.01)
    # ---- fiyat tabelası çerçevesi: ahşap çerçeve, kara tahta arkalığı, iki vida, tebeşir oluğu
    zb, w, h, y = -2.2, 1.12, 1.4, 1.55
    b('tahta', (0.05, h, w), (-0.07, y, zb), 'tahta')
    b('tabela_ust', (0.07, 0.08, w + 0.16), (-0.06, y + h / 2 + 0.04, zb), 'woodD')
    b('tabela_alt', (0.07, 0.08, w + 0.16), (-0.06, y - h / 2 - 0.04, zb), 'woodD')
    for dz in (-w / 2 - 0.04, w / 2 + 0.04):
        b('tabela_yan', (0.07, h + 0.16, 0.08), (-0.06, y, zb + dz), 'woodD')
    for dz in (-0.4, 0.4):
        sphere3('vida', 0.0225, (-0.1, y + h / 2 - 0.1, zb + dz), M['civi'], segs=8, rings=5)
    b('tebesir_oluk', (0.1, 0.03, w - 0.1), (-0.12, y - h / 2 - 0.02, zb), 'woodD', 0.006)
    # ---- AÇIK tabelasının çerçevesi: arka levha + dört çıta + iki zincir
    b('acik_arka', (0.03, 0.32, 0.68), (-0.06, 1.75, 1.8), 'woodD', 0.006)
    b('acik_ust', (0.05, 0.03, 0.68), (-0.07, 1.75 + 0.145, 1.8), 'woodD')
    b('acik_alt', (0.05, 0.03, 0.68), (-0.07, 1.75 - 0.145, 1.8), 'woodD')
    for dz in (-0.325, 0.325):
        b('acik_yan', (0.05, 0.32, 0.03), (-0.07, 1.75, 1.8 + dz), 'woodD')
        cylv('zincir', 0.006, 0.29, (-0.07, 2.055, 1.8 + dz * 0.9), M['gold'], sides=6)
    # ---- iç mekân: halı (çerçeveli)
    b('hali', (1.4, 0.01, 2.8), (0.9, 0.006, 0), 'hali')
    b('hali_ic', (1.2, 0.004, 2.6), (0.9, 0.0125, 0), 'hali2')
    # ---- raflar
    sx = 2.3
    tops = [0.8, 1.4, 2.0]
    for yy in tops:
        b('raf', (0.4, 0.05, 7.8), (sx, yy, 0), 'woodD', 0.008)
        b('raf_dudak', (0.02, 0.07, 7.8), (sx - 0.2, yy + 0.01, 0), 'wood')
    for z in (-3.9, -1.9, 2.0, 3.9):
        b('raf_ayirici', (0.4, 2.4, 0.06), (sx, 1.4, z), 'woodD', 0.006)
    s1, s2, s3 = tops[0] + 0.025, tops[1] + 0.025, tops[2] + 0.025
    # alt raf: kömür çuvalları, tahtalar, ilk yardım kutusu, söndürücü, maske kolisi
    for z, hh in ((-3.3, 0.42), (-2.6, 0.34)):
        b('cuval', (0.34, hh, 0.5), (sx, s1 + hh / 2, z), 'cuval', 0.045)
        b('cuval_ip', (0.2, 0.06, 0.3), (sx, s1 + hh + 0.03, z), 'ip')
    for i in range(3):
        b('tahta_cubuk', (0.05, 0.66, 0.22), (sx, s1 + 0.33, -1.7 + i * 0.26), 'wood', 0.006, rot=(0, 0, _deg(0.1 - i * 0.1)))
    b('ilk_yardim', (0.3, 0.2, 0.36), (sx, s1 + 0.1, 0.4), 'yardim')
    b('hac_a', (0.01, 0.14, 0.04), (sx - 0.152, s1 + 0.1, 0.4), 'kirmizi')
    b('hac_b', (0.01, 0.04, 0.14), (sx - 0.152, s1 + 0.1, 0.4), 'kirmizi')
    # söndürücü: tornalı gövde, boyun, vana kolu
    lathe_v('sondurucu', [(0.0, s1), (0.08, s1), (0.085, s1 + 0.02), (0.085, s1 + 0.36), (0.03, s1 + 0.42), (0.03, s1 + 0.45), (0.0, s1 + 0.45)],
            (sx, 0, 1.4), M['sondurucu'], sides=14)
    b('vana', (0.1, 0.05, 0.05), (sx - 0.05, s1 + 0.465, 1.4), 'siyah', 0.008)
    tube3('hortum', [(sx - 0.095, s1 + 0.465, 1.4), (sx - 0.12, s1 + 0.33, 1.4), (sx - 0.092, s1 + 0.2, 1.4)], 0.009, M['siyah'], sides=6)
    b('maske', (0.4, 0.3, 0.5), (sx, s1 + 0.15, 2.7), 'maske')
    b('maske_serit', (0.01, 0.1, 0.34), (sx - 0.201, s1 + 0.15, 2.7), 'beyaz')
    # orta raf: gümüş tepsi (dudaklı), çay bardakları, katlı battaniyeler, bilet rulosu
    b('tepsi', (0.3, 0.02, 1.0), (sx, s2 + 0.01, -2.55), 'tepsi', 0.004)
    for dx in (-0.14, 0.14):
        b('tepsi_dudak', (0.02, 0.03, 1.0), (sx + dx, s2 + 0.025, -2.55), 'tepsi')
    for dz in (-0.49, 0.49):
        b('tepsi_dudak', (0.3, 0.03, 0.02), (sx, s2 + 0.025, -2.55 + dz), 'tepsi')
    for i in range(4):  # tulipli çay bardağı + tabak
        lathe_v('bardak', [(0.0, s2 + 0.02), (0.05, s2 + 0.02), (0.05, s2 + 0.026), (0.03, s2 + 0.03), (0.043, s2 + 0.1)],
                (sx, 0, -3.0 + i * 0.3), M['bardak'], sides=8)
    for z in (-0.8, -0.1):
        for k, (nm, yy) in enumerate((('bat_a', 0.045), ('bat_b', 0.135), ('bat_c', 0.225))):
            b('battaniye', (0.34, 0.09, 0.5), (sx, s2 + yy, z), nm)
    for i in range(3):  # bilet rulosu (z ekseninde yatık)
        cylz('rulo', 0.075, 0.28, (sx, s2 + 0.08, 2.0 + i * 0.3), M['bardak'], sides=12)
    # üst raf: gaz fenerleri (cam küre kiosk_isik modelinde): taban, kafes direkleri, kapak, kulp
    for z in (-2.0, 2.0):
        lathe_v('fener_taban', [(0.0, s3), (0.085, s3), (0.085, s3 + 0.012), (0.06, s3 + 0.04), (0.0, s3 + 0.04)], (sx, 0, z), M['fener_g'], sides=10)
        lathe_v('fener_kapak', [(0.0, s3 + 0.30), (0.09, s3 + 0.24), (0.075, s3 + 0.24)], (sx, 0, z), M['fener_g'], sides=10)
        torusx('fener_kulp', 0.07, 0.008, (sx, s3 + 0.30, z), M['fener_g'], major=10, minor=4)
    # yan masa ve bakır çaydanlık
    b('masa', (0.6, 0.7, 0.8), (1.2, 0.35, -3.5), 'woodD')
    tx, tz = 1.2, -3.5
    lathe_v('caydanlik', [(0.0, 0.7), (0.1, 0.7), (0.15, 0.76), (0.15, 0.88), (0.11, 0.98), (0.06, 1.0), (0.0, 1.0)], (tx, 0, tz), M['bakir'], sides=14)
    lathe_v('caydanlik_kapak', [(0.0, 1.0), (0.062, 1.0), (0.04, 1.025), (0.012, 1.04), (0.02, 1.055), (0.0, 1.065)], (tx, 0, tz), M['bakir'], sides=10)
    tube3('caydanlik_agiz', [(tx - 0.12, 0.8, tz), (tx - 0.2, 0.88, tz), (tx - 0.25, 0.99, tz)], 0.018, M['bakir'], sides=6)
    tube3('caydanlik_sap', [(tx + 0.13, 0.95, tz), (tx + 0.22, 0.93, tz), (tx + 0.21, 0.82, tz), (tx + 0.13, 0.78, tz)], 0.014, M['siyah'], sides=6)
    # tavan lambası tutucuları (ampul kiosk_isik modelinde)
    for z in (-2.2, 2.2):
        b('lamba_tavan', (0.3, 0.03, 0.3), (1.3, 2.69, z), 'woodD', 0.008)
        cylv('lamba_soket', 0.035, 0.06, (1.3, 2.645, z), M['woodD'], sides=8)
    dtmodel.PREVIEW_DIR_VEC = (-1.0, -0.9, 0.55)  # önizleme ön cepheden (peron tarafı)
    low_bevels(1)
    join_all('kiosk_')
    finish(name='kiosk_govde', budget=3000, lods=False)


# =========================================================================================== BÜFE CAMI
def kiosk_cam():
    reset()
    G.clear()
    cam = mat('cam', '#bfd8e8', rough=0.1)
    for z0, z1 in ((-4.15, -0.9), (0.9, 4.15)):
        box3('cam_bolme', (0.02, 1.2, z1 - z0), (0.05, 1.6, (z0 + z1) / 2), cam)
    box3('cam_kanat', (0.02, 0.34, 1.58), (-0.03, 2.36, 0), cam)
    join_all('kiosk_')
    finish(name='kiosk_cam', budget=100, lods=False)


# =========================================================================================== BÜFE IŞIKLARI
def kiosk_isik():
    reset()
    G.clear()
    fener = mat('fener', '#ffd36b', rough=0.3, emit='#ffd36b')
    lamba = mat('lamba', '#fff2c0', rough=0.3, emit='#fff2c0')
    s3 = 2.025
    for z in (-2.0, 2.0):  # fener camı: bombeli küre-silindir
        lathe_v('fener_cam', [(0.0, s3 + 0.04), (0.045, s3 + 0.045), (0.06, s3 + 0.1), (0.06, s3 + 0.16), (0.045, s3 + 0.22), (0.03, s3 + 0.24), (0.0, s3 + 0.24)],
                (2.3, 0, z), fener, sides=8)
    for z in (-2.2, 2.2):
        sphere3('lamba_ampul', 0.11, (1.3, 2.56, z), lamba, segs=10, rings=6)
    join_all('kiosk_')
    finish(name='kiosk_isik', budget=500, lods=False)


# =========================================================================================== GİŞE PARASI
def gise_para():
    """Madeni para: ø 0.15, kalınlık 0.018, ekseni y; kabartmalı kenar, çukur yüz, orta rozet. Orijin ortada."""
    reset()
    G.clear()
    altin = mat('para', '#f2c24a', metal=0.85, rough=0.3)
    h = 0.009
    lathe_v('para', [(0.0, -h), (0.066, -h), (0.075, -0.002), (0.075, 0.002), (0.066, h), (0.05, 0.0072), (0.0, 0.0072)], (0, 0, 0), altin, sides=20)
    join_all('gise_')
    finish(name='gise_para', budget=300, lods=False)


# =========================================================================================== ZIPLATICI
def ziplatici_govde():
    """Pedin sabit gövdesi: kademeli flanşlı taban, çelik plaka, pirinç halka ve 8 altıgen cıvata (y = 0 peron yüzeyi)."""
    reset()
    G.clear()
    base = mat('base', '#2e3440', metal=0.4, rough=0.6)
    rim = mat('rim', '#d9a441', metal=0.8, rough=0.3)
    plate = mat('plate', '#1f2b66', metal=0.2, rough=0.45)
    lathe_v('taban', [(0.0, 0.0), (0.69, 0.0), (0.69, 0.022), (0.65, 0.036), (0.65, 0.05), (0.575, 0.05)],
            (0, 0, 0), base, sides=36, cap=True)
    lathe_v('plaka', [(0.59, 0.045), (0.59, 0.049), (0.575, 0.052), (0.0, 0.052)], (0, 0, 0), plate, sides=36, cap=False)
    torusv('halka', 0.62, 0.035, (0, 0.055, 0), rim, major=36, minor=6)
    for i in range(6):
        a = (i + 0.5) / 6 * math.pi * 2
        cylv('civata', 0.017, 0.012, (math.cos(a) * 0.668, 0.0305 + 0.006, math.sin(a) * 0.668), rim, sides=6)
    join_all('ziplatici_')
    finish(name='ziplatici_govde', budget=1300, lods=False)


def ziplatici_isik():
    """Işıyan parçalar (kodda her biri kendi katkılı malzemesiyle): halka, çekirdek, ok, ışın (y = 0 tabanı)."""
    reset()
    G.clear()
    ring = mat('ring', '#9fe0ff', rough=0.5)
    core = mat('core', '#6fa8ff', rough=0.5)
    chev = mat('chev', '#ffd36b', rough=0.5)
    beam = mat('beam', '#9fd8ff', rough=0.5)
    lathe_v('halka', [(0.429, 0.0), (0.475, 0.006), (0.5225, 0.0)], (0, 0, 0), ring, sides=40, cap=False)
    lathe_v('cekirdek', [(0.0, 0.006), (0.363, 0.0)], (0, 0, 0), core, sides=32, cap=False)
    # ok: raylara (+x) bakan yatık "›"; üst yüzü +y
    pts = [(-0.07, -0.15), (0.03, -0.15), (0.13, 0.0), (0.03, 0.15), (-0.07, 0.15), (0.03, 0.0)]
    bm = bmesh.new()
    t = 0.006
    top = [bm.verts.new(T(x, t, z)) for (x, z) in pts]
    bot = [bm.verts.new(T(x, 0, z)) for (x, z) in pts]
    n = len(pts)
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    add(chev, dtcommon._obj_from_bm('ok', bm, chev, False))
    # ışın: açık, hafif konik boru (tabanda 0.5225, tepede 0.495), yükseklik 1.2
    lathe_v('isin', [(0.5225, 0.0), (0.495, 1.2)], (0, 0, 0), beam, sides=32, cap=False)
    join_all('ziplatici_')
    finish(name='ziplatici_isik', budget=700, lods=False)

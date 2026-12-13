"""Ray hattı modelleri (TrackManager'daki InstancedMesh'ler için) — three.js koordinatlarıyla (bkz. dtcommon.T).

Ray, travers ve yatak oyunda birim kutu gibi ölçeklenir: kod geometriyi gerçek ölçüsüne böler
(ray 0.12 x 0.2 x 1, travers 2.3 x 0.14 x 0.38, yatak 2.9 x 0.2 x 1), örnek matrisi gerçek ölçüyü geri verir.
Bu modellerde renkler GÖLGE çarpanıdır: oyunda biyom paletinin örnek rengiyle çarpılır (beyaz = tam palet rengi).
Hepsi merkezlidir (orijin = kutunun ortası). Ray ve yatak z ekseninde -0.5..0.5 (1 m) uzanır, oyunda boyuna ölçeklenir.
Sinyal direğinin orijini zemindedir; lamba küresi (kodda, r 0.42) orijinin 3.4 m üstündedir, ön yüz +z (gelen trene) bakar.
"""
import math

from dtcommon import G, add, box3, cylv, join_all, mat, reset, finish, rivets3, tube3, xy_extrude3  # noqa: F401


def _sym(half):
    """Sağ yarı profil (alttan üste, x >= 0) -> simetrik, saat yönü tersi kapalı çokgen."""
    right = list(half)
    left = [(-x, y) for (x, y) in reversed(half)]
    return right + left


def ray_profil():
    """Düz tabanlı (Vignole) ray: geniş taban, ince gövde, yuvarlatılmış mantar. Yükseklik 0.2 (y -0.1..0.1)."""
    reset()
    G.clear()
    bas = mat('ray_bas', '#ffffff', metal=0.9, rough=0.25)  # parlak yuvarlanma yüzeyi
    gov = mat('ray_govde', '#c4c4c4', metal=0.8, rough=0.45)  # gövde ve taban (koyu, paslı)
    # gövde + taban (mantarın altına kadar)
    xy_extrude3('ray_govde', _sym([
        (0.08, -0.1), (0.08, -0.088), (0.05, -0.078), (0.022, -0.066), (0.015, -0.05),
        (0.015, 0.03), (0.02, 0.042), (0.03, 0.048),
    ]), -0.5, 0.5, gov)
    # mantar: alt yüzü gövdenin üstüyle çakışmaz (gövde mantarın içinde biter)
    xy_extrude3('ray_bas', _sym([
        (0.026, 0.044), (0.04, 0.05), (0.044, 0.06), (0.044, 0.085), (0.04, 0.095), (0.03, 0.1),
    ]), -0.5, 0.5, bas)
    join_all('ray_')
    finish(budget=200, lods=False)


def _travers_govde(ahsap, uc):
    """Pahlı ahşap travers: 2.3 x 0.14 x 0.38, üst kenarlar pahlı; iki uçta koyu kesim yüzü (uç bandı)."""
    W, H, D = 2.3, 0.14, 0.38
    c = 0.025  # pah
    prof = [(-D / 2, -H / 2), (D / 2, -H / 2), (D / 2, H / 2 - c), (D / 2 - c, H / 2), (-D / 2 + c, H / 2), (-D / 2, H / 2 - c)]
    # profil three (z, y) düzleminde; x boyunca uzat (xy_extrude3 three z'de uzatır: koordinatları değiştirip kuruyoruz)
    import bmesh
    import dtcommon
    bm = bmesh.new()
    a = [bm.verts.new(dtcommon.T(-W / 2 + 0.03, y, z)) for (z, y) in prof]
    b = [bm.verts.new(dtcommon.T(W / 2 - 0.03, y, z)) for (z, y) in prof]
    n = len(prof)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    add(ahsap, dtcommon._obj_from_bm('travers', bm, ahsap, False))
    # uç bantları (3 cm, kesim yüzü koyu): gövdeyle aynı profil, uç kapaklı
    for s in (-1, 1):
        bm = bmesh.new()
        x0, x1 = s * (W / 2 - 0.03), s * W / 2
        a = [bm.verts.new(dtcommon.T(x0, y, z)) for (z, y) in prof]
        b = [bm.verts.new(dtcommon.T(x1, y, z)) for (z, y) in prof]
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(b if s > 0 else list(reversed(b)))
        add(uc, dtcommon._obj_from_bm('travers_uc', bm, uc, False))


def ray_travers():
    """Yakın travers: ahşap gövde, uç kesim bantları, ray altlarında çelik bağlantı plakaları ve 4'er kafalı çivi."""
    reset()
    G.clear()
    ahsap = mat('ahsap', '#ffffff', rough=0.9)
    uc = mat('uc', '#9a8f86', rough=0.95)
    celik = mat('plaka', '#5a5a5a', metal=0.7, rough=0.5)
    _travers_govde(ahsap, uc)
    top = 0.07
    items = []
    for s in (-1, 1):
        x = s * 0.75  # ray ekseni (GAUGE)
        # plaka: 0.28 x 0.0095 x 0.22 (üstü rayın tabanının 0.5 mm altında; ray tabanıyla aynı düzlemde değil)
        box3('plaka', (0.28, 0.0095, 0.22), (x, top + 0.00475, 0), celik)
        for dx in (-0.115, 0.115):
            for dz in (-0.065, 0.065):
                items.append(((x + dx, top + 0.0095, dz), (0, 1, 0)))
    rivets3('civi', items, celik, r=0.018, h=0.014, n=4)
    join_all('travers_')
    finish(budget=180, lods=False)


def ray_travers_uzak():
    """Uzak travers (sis içinde): yalnız pahlı gövde ve uç bantları."""
    reset()
    G.clear()
    _travers_govde(mat('ahsap', '#ffffff', rough=0.9), mat('uc', '#9a8f86', rough=0.95))
    join_all('travers_')
    finish(budget=60, lods=False)


def ray_yatak():
    """Balast yatağı kesiti: 2.9 genişlik, 0.2 yükseklik (y -0.1..0.1); düz taç, eğimli şevler, yuvarlak omuz."""
    reset()
    G.clear()
    tac = mat('tac', '#ffffff', rough=1.0)
    sev = mat('sev', '#a39a92', rough=1.0)
    # taç: üstte hafif kubbe, travers yatağı
    xy_extrude3('tac', [(-1.12, 0.0605), (1.12, 0.0605), (1.1, 0.085), (0.95, 0.1), (-0.95, 0.1), (-1.1, 0.085)], -0.5, 0.5, tac)
    # şevler: omuzdan tabana; tacın altında biter (aynı düzlemde yüz yok)
    xy_extrude3('sev', [(-1.45, -0.1), (1.45, -0.1), (1.38, -0.06), (1.12, 0.06), (-1.12, 0.06), (-1.38, -0.06)], -0.5, 0.5, sev)
    join_all('yatak_')
    finish(budget=80, lods=False)


def sinyal_diregi():
    """Makas sinyal direği: beton kaide, konik çelik direk, arka merdiven, bakım sahanlığı ve korkuluk,
    lamba arka plakası (kodun parlayan küresi önünde durur), siperlik ve numara levhası."""
    reset()
    G.clear()
    beton = mat('beton', '#8a8780', rough=0.95)
    direk = mat('direk', '#3a3a44', metal=0.6, rough=0.4)
    koyu = mat('koyu', '#141418', metal=0.2, rough=0.6)
    levha = mat('levha', '#e8e4d8', rough=0.7)
    serit = mat('serit', '#c8a028', metal=0.3, rough=0.5)
    LY = 3.4  # lamba merkezi
    pz = -0.62  # direk ekseni (lambanın arkasında)
    # kaide
    box3('kaide', (0.62, 0.3, 0.62), (0, 0.15, pz), beton, bevel=0.03)
    box3('kaide_ust', (0.42, 0.06, 0.42), (0, 0.33, pz), direk, bevel=0.01)
    for sx in (-1, 1):
        for sz in (-1, 1):
            cylv('somun', 0.025, 0.04, (sx * 0.15, 0.38, pz + sz * 0.15), direk, sides=6)
    # konik direk
    h = LY + 0.53 - 0.36
    cylv('direk', 0.11, h, (0, 0.36 + h / 2, pz), direk, sides=16, r2=0.08)
    cylv('tepe', 0.1, 0.06, (0, LY + 0.56, pz), direk, sides=16)
    # merdiven (direğin arkası)
    mz = pz - 0.2
    for sx in (-1, 1):
        tube3('mer_ray', [(sx * 0.17, 0.4, mz - 0.02), (sx * 0.17, LY - 0.55, mz - 0.02)], 0.016, direk, sides=6)
    y = 0.6
    while y < LY - 0.6:
        tube3('basamak', [(-0.17, y, mz - 0.02), (0.17, y, mz - 0.02)], 0.012, direk, sides=6)
        y += 0.3
    for yy in (0.9, 2.1):
        box3('mer_kol', (0.03, 0.03, 0.2), (0, yy, pz - 0.1), direk)
    # sahanlık ve korkuluk
    sy = LY - 0.85  # arka plakanın altında, arkasında
    box3('sahanlik', (0.9, 0.04, 0.35), (0, sy, pz - 0.125), direk)
    for sx in (-1, 1):
        box3('sah_kiris', (0.04, 0.1, 0.35), (sx * 0.43, sy - 0.07, pz - 0.125), direk)
        tube3('korkuluk', [(sx * 0.44, sy, pz - 0.3), (sx * 0.44, sy + 0.55, pz - 0.3), (sx * 0.44, sy + 0.55, pz + 0.02)], 0.014, direk)
        tube3('dikme', [(sx * 0.44, sy, pz + 0.02), (sx * 0.44, sy + 0.55, pz + 0.02)], 0.012, direk)
    tube3('korkuluk_arka', [(-0.44, sy + 0.55, pz - 0.3), (0.44, sy + 0.55, pz - 0.3)], 0.014, direk)
    # lamba kolu ve arka plaka (küre r 0.42 lamba merkezinde; plaka küreden 6 cm geride)
    box3('kol', (0.1, 0.1, 0.19), (0, LY, -0.565), direk)
    plate_z = -0.5
    import dtcommon
    dtcommon.cylz('arka_plaka', 0.66, 0.05, (0, LY, plate_z), koyu, sides=40)
    dtcommon.cylz('plaka_ceper', 0.7, 0.03, (0, LY, plate_z - 0.035), direk, sides=40)
    # beyaz-sarı kenar halkası (gece görünürlüğü)
    dtcommon.torusz('halka', 0.66, 0.02, (0, LY, plate_z + 0.028), serit, major=40, minor=6)
    # siperlik: lambanın üst yarısını saran yarım boru (plakadan öne 0.55 m)
    import bmesh
    bm = bmesh.new()
    R0, R1 = 0.5, 0.53
    N = 14
    ring = []
    for k in range(N + 1):
        a = math.pi * (0.08 + 0.84 * k / N)
        ring.append((math.cos(a), math.sin(a)))
    rows = []
    for (cz, rr) in ((plate_z + 0.03, R1), (plate_z + 0.03, R0), (0.06, R0), (0.06, R1)):
        rows.append([bm.verts.new(dtcommon.T(rr * c, LY + rr * s, cz)) for (c, s) in ring])
    for r in range(4):
        A, B = rows[r], rows[(r + 1) % 4]
        for k in range(N):
            bm.faces.new((A[k], A[k + 1], B[k + 1], B[k]))
    add(koyu, dtcommon._obj_from_bm('siperlik', bm, koyu, True))
    # numara levhası (direğin önünde)
    box3('levha', (0.26, 0.34, 0.02), (0, 2.2, pz + 0.105), levha, bevel=0.01)
    box3('levha_serit', (0.262, 0.05, 0.024), (0, 2.31, pz + 0.105), serit)
    box3('levha_serit2', (0.262, 0.05, 0.024), (0, 2.09, pz + 0.105), serit)
    join_all('sinyal_')
    finish(budget=4000, lods=False)

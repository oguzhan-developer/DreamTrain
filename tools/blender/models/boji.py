# İki dingilli yolcu bojisi (dış şasi çerçeveli). Orijin: ray üstü, boji merkezi. X = yanal, Y = vagon boyu, Z = yukarı.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
celik = mat('celik', '#3a3a44', metal=0.6, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
kaucuk = mat('kaucuk', '#1e1a1c', rough=0.9)
G = {demir: [], celik: [], pirinc: [], kaucuk: []}


def add(m, o):
    G[m].append(o)
    return o


GX = 0.75       # tekerlek iz orta çizgisi (ray açıklığı)
WB = 0.6        # dingil Y konumu (±)
RW = 0.45       # tekerlek yarıçapı (çap 0.9)
FX = 0.945      # dış çerçeve levha orta x
ZF0, ZF1 = 0.74, 0.84   # üst kiriş z

# ---------------------------------------------------------------- Tekerlekler (flanşlı, gövde diskli, göbekli)
WHEEL = [(0, -0.09), (0.115, -0.09), (0.14, -0.022), (0.33, -0.022), (0.355, -0.07), (0.455, -0.078),
         (0.478, -0.062), (0.447, -0.04), (0.443, 0.075), (0.36, 0.075), (0.33, 0.02), (0.14, 0.02),
         (0.115, 0.115), (0, 0.115)]
for sx in (-1, 1):
    for y in (-WB, WB):
        w = lathe('tekerlek', WHEEL, sides=24, material=celik, cap=False)
        w.rotation_euler = (0, math.radians(90 * sx), 0)
        w.location = (GX * sx, y, RW)
        add(celik, w)
        # göbek somun başı
        add(pirinc, cyl('gobek_kapak', r=0.05, h=0.012, loc=(sx * (GX + 0.118), y, RW), rot=(0, 90, 0), sides=12, material=pirinc))
for y in (-WB, WB):
    add(demir, cyl('dingil', r=0.06, h=2 * GX + 0.2, loc=(0, y, RW), rot=(0, 90, 0), sides=10, material=demir))

# ---------------------------------------------------------------- Dış çerçeve (dökme levha + dingil yuvaları)
riv = []
for sx in (-1, 1):
    x0, x1 = FX - 0.045, FX + 0.045
    xo = sx * FX
    xa, xb = sorted((sx * x0, sx * x1))
    # üst kiriş: uçlara doğru basamaklı, kemerli kenar
    top = [(-1.02, 0.66), (-0.92, ZF0), (-0.2, ZF0 - 0.02), (0.2, ZF0 - 0.02), (0.92, ZF0), (1.02, 0.66),
           (1.02, 0.80), (0.9, ZF1), (0.0, ZF1 + 0.03), (-0.9, ZF1), (-1.02, 0.80)]
    add(demir, yz_extrude('ust_kiris', top, xa, xb, demir))
    # alt balık karnı bağlantı levhası (dingil yuvalarının altını bağlar)
    belly = [(-0.755, 0.31), (-0.55, 0.27), (-0.2, 0.245), (0.2, 0.245), (0.55, 0.27), (0.755, 0.31),
             (0.755, 0.37), (0.4, 0.33), (-0.4, 0.33), (-0.755, 0.37)]
    add(demir, yz_extrude('alt_levha', belly, xa, xb, demir))
    for y in (-WB, WB):
        for sy in (-1, 1):
            # dingil yuvası kızağı (pedestal jaw)
            yc = y + sy * 0.145
            add(demir, box('kizak', size=(0.095, 0.034, ZF0 - 0.30), loc=(xo, yc, (0.30 + ZF0) / 2),
                           material=demir))
        # dingil kutusu + pirinç kapak
        add(demir, box('dingil_kutusu', size=(0.17, 0.25, 0.22), loc=(sx * 0.965, y, RW), material=demir, bevel=0.018))
        add(pirinc, cyl('kutu_kapak', r=0.075, h=0.028, loc=(sx * 1.06, y, RW), rot=(0, 90, 0), sides=14, material=pirinc))
        add(demir, cyl('kutu_baslik', r=0.085, h=0.02, loc=(sx * 1.04, y, RW), rot=(0, 90, 0), sides=12, material=demir))
        # sarmal yay (dingil kutusu üstü) + yay tablası
        add(celik, helix('yay', (xo, y), 0.57, ZF0 - 0.012, 0.043, 3.0, 6, 0.012, celik))
        add(demir, box('yay_tabla', size=(0.1, 0.1, 0.014), loc=(xo, y, 0.565), material=demir))
        add(demir, box('yay_tabla_ust', size=(0.1, 0.1, 0.014), loc=(xo, y, ZF0 - 0.007), material=demir))
    # üst kiriş perçinleri
    for yy in (-0.95, -0.75, -0.45, -0.2, 0.2, 0.45, 0.75, 0.95):
        riv.append(((sx * (FX + 0.045), yy, 0.79), (sx, 0, 0)))
add(pirinc, rivets('percin', riv, pirinc, r=0.011, h=0.008, n=5))

# ---------------------------------------------------------------- Çapraz kiriş (bolster) + salıncak askıları
add(demir, box('bolster', size=(2 * FX - 0.08, 0.22, 0.15), loc=(0, 0, 0.68), material=demir, bevel=0.012))
for sx in (-1, 1):
    add(demir, box('bolster_kama', size=(0.09, 0.30, 0.2), loc=(sx * 0.82, 0, 0.66), material=demir, bevel=0.01))
    add(celik, cyl('askı', r=0.016, h=0.22, loc=(sx * 0.62, 0, 0.56), sides=6, material=celik))

# ---------------------------------------------------------------- Fren: pabuç, askı kolu, fren kirişi
for sx in (-1, 1):
    for sy in (-1, 1):
        yw = sy * WB
        ang = 25
        dy = -sy * 0.50 * math.cos(math.radians(ang))
        dz = 0.50 * math.sin(math.radians(ang))
        sh = box('fren_pabuc', size=(0.15, 0.075, 0.2), loc=(sx * GX, yw + dy, RW + dz),
                 rot=(sy * ang * -1, 0, 0), material=kaucuk, bevel=0.01)
        add(kaucuk, sh)
        add(demir, box('pabuc_tutucu', size=(0.17, 0.03, 0.22), loc=(sx * GX, yw + dy * 1.09, RW + dz * 1.09),
                       rot=(sy * ang * -1, 0, 0), material=demir))
        # askı kolu: pabuçtan bolstere
        add(demir, tube_path('fren_kol', [(sx * GX, yw + dy * 1.1, RW + dz * 1.1 + 0.05),
                                          (sx * GX, sy * 0.13, 0.64)], r=0.013, sides=6, material=demir))
for sy in (-1, 1):
    add(demir, cyl('fren_kirisi', r=0.026, h=2 * GX, loc=(0, sy * 0.15, 0.66), rot=(0, 90, 0), sides=10, material=demir))

# ---------------------------------------------------------------- Önizleme
side_render([('yan', (3.2, -0.5, 0.8), (0.4, 0.0, 0.5), 38),
             ('ust', (2.6, -2.6, 2.0), (0.2, 0.0, 0.45), 40)],
            [((2.5, -3.0, 3.5), (0.0, 0.0, 0.5), 1500, 3.0), ((-2.0, 2.5, 2.5), (0, 0, 0.5), 500, 3.0),
             ((3.0, 1.0, 1.0), (0.5, 0, 0.5), 350, 2.0)])
set_bevel_segments(1)
join_groups(G, 'boji_')
finish(budget=5000)

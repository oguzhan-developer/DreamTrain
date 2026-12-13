# Posta tartı tezgâhı: çerçeveli panolu gövde, pirinç kenarlı tabla, pirinç terazi (iki kefe, zincir, ibre), mürekkep hokkası, kalem, mühür ve zarf destesi.
# Orijin: zemin merkezi; duvar +X; ön yüz -X; uzun eksen Y (1.5 m). Terazi y=+0.3, zarflar y=-0.4.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, math

dtmodel.PREVIEW_DIR_VEC = (-1.2, -1.1, 0.8)
reset()
koyu = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
krem = mat('krem', '#f4e6c4', rough=0.85)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
muhur = mat('muhur_kirmizi', '#c02a2a', rough=0.4)
yesil = mat('kece', '#3f5a3a', rough=0.9)

W, L = 0.6, 1.5
TOP = 0.80


def B(name, size, loc, m, bevel=0.004, seg=1, smooth=True, rot=(0, 0, 0)):
    o = box(name, size=size, loc=loc, rot=rot, material=m, bevel=bevel, smooth=smooth)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


# gövde: kaide, çerçeve, panolu kapaklar
B('kaide', (W - 0.04, L - 0.04, 0.09), (0, 0, 0.045), koyu, bevel=0.006)
B('govde', (W - 0.04, L - 0.04, TOP - 0.09), (0.0, 0, 0.09 + (TOP - 0.09) / 2), koyu, bevel=0.0, smooth=False)
XF = -W / 2 + 0.04 - 0.004
for sy in (-1, 1):
    B('cerceve_dikey', (0.016, 0.08, TOP - 0.09), (XF, sy * (L / 2 - 0.08), 0.09 + (TOP - 0.09) / 2), maun, bevel=0.004)
for z in (0.09 + 0.04, TOP - 0.04):
    B('cerceve_yatay', (0.016, L - 0.08, 0.08), (XF, 0, z), maun, bevel=0.004)
for k in range(4):
    y = -L / 2 + 0.24 + k * 0.34
    if k:
        B('cerceve_orta', (0.016, 0.04, TOP - 0.25), (XF, y - 0.17, 0.43), maun, bevel=0.004)
    B('pano', (0.012, 0.28, TOP - 0.29), (XF - 0.002, y, 0.43), maun, bevel=0.01, seg=2)
    B('pano_ic', (0.006, 0.2, TOP - 0.4), (XF - 0.01, y, 0.43), koyu, bevel=0.006)
    sphere('tokmak', r=0.016, loc=(XF - 0.02, y + 0.09, 0.43), material=pirinc, segs=10, rings=6)
    cyl('tokmak_sap', r=0.006, h=0.012, loc=(XF - 0.012, y + 0.09, 0.43), rot=(0, 90, 0), sides=8, material=pirinc, smooth=False)
# tabla + pirinç kenarlar + köşe başlıkları
B('tabla', (W + 0.06, L + 0.06, 0.05), (0, 0, TOP + 0.025), maun, bevel=0.014, seg=2)
B('tabla_burun', (0.008, L + 0.06, 0.02), (-(W + 0.06) / 2 - 0.002, 0, TOP + 0.025), pirinc, bevel=0, smooth=False)
for sy in (-1, 1):
    B('tabla_yan', (W + 0.06, 0.008, 0.02), (0, sy * (L + 0.06) / 2 + sy * 0.002, TOP + 0.025), pirinc, bevel=0, smooth=False)
B('kece', (W - 0.14, L - 0.2, 0.004), (0, 0, TOP + 0.052), yesil, bevel=0, smooth=False)
TT = TOP + 0.054

# pirinç terazi (y=+0.3)
TY = 0.30
lathe('terazi_taban', [(0.0, 0), (0.09, 0.0), (0.095, 0.012), (0.075, 0.025), (0.04, 0.04), (0.028, 0.06), (0.022, 0.09), (0.02, 0.3),
                       (0.03, 0.31), (0.03, 0.325), (0.0, 0.335)], loc=(0, TY, TT), sides=28, material=pirinc, cap=False)
sphere('terazi_topuz', r=0.022, loc=(0, TY, TT + 0.36), material=pirinc, segs=14, rings=8)
# yatay kiriş (Y boyunca) + kefe yatakları
BY = 0.22
box('kiris', size=(0.014, 2 * BY, 0.018), loc=(0, TY, TT + 0.31), material=pirinc, bevel=0.004)
for sy in (-1, 1):
    sphere('kiris_ucu', r=0.016, loc=(0, TY + sy * BY, TT + 0.31), material=pirinc, segs=10, rings=6)
    py = TY + sy * BY
    # zincirler
    for a in (0, 120, 240):
        ox = 0.085 * math.cos(math.radians(a))
        oy = 0.085 * math.sin(math.radians(a))
        tube_path('zincir', [(0, py, TT + 0.30), (ox, py + oy, TT + 0.065)], r=0.0025, material=pirinc, sides=4)
    # kefe
    lathe('kefe', [(0.0, 0.0), (0.06, 0.0), (0.095, 0.012), (0.1, 0.026), (0.095, 0.028), (0.085, 0.014), (0.0, 0.01)],
          loc=(0, py, TT + 0.05), sides=32, material=pirinc, cap=False)
# ibre + denge göstergesi
box('ibre', size=(0.004, 0.01, 0.14), loc=(-0.014, TY, TT + 0.2), material=demir, bevel=0, smooth=False)
cyl('gosterge', r=0.035, h=0.006, loc=(-0.022, TY, TT + 0.12), rot=(0, 90, 0), sides=24, material=krem, smooth=False)
torus('gosterge_halka', R=0.035, r=0.004, loc=(-0.025, TY, TT + 0.12), rot=(0, 90, 0), material=pirinc, major=24, minor=8)
# ağırlıklar (kefenin yanında, basamaklı)
for i, (r, h) in enumerate(((0.03, 0.05), (0.025, 0.042), (0.02, 0.034), (0.016, 0.028), (0.012, 0.022))):
    x = 0.14 - i * 0.0
    cyl('agirlik', r=r, h=h, loc=(0.16, TY - 0.36 + i * 0.07 + 0.2, TT + h / 2), sides=18, material=pirinc, bevel=0.002)
    sphere('agirlik_top', r=r * 0.35, loc=(0.16, TY - 0.36 + i * 0.07 + 0.2, TT + h + r * 0.2), material=pirinc, segs=8, rings=5)

# zarf destesi (y=-0.4): dağınık, hafif döndürülmüş + mühür
for i in range(6):
    box('zarf', size=(0.28, 0.2, 0.011), loc=(0.0, -0.4, TT + 0.0055 + i * 0.0115), rot=(0, 0, i * 11 - 20), material=krem, bevel=0.001, smooth=False)
box('zarf_ust', size=(0.28, 0.2, 0.004), loc=(0.0, -0.4, TT + 0.07), rot=(0, 0, 25), material=krem, bevel=0, smooth=False)
cyl('muhur', r=0.016, h=0.004, loc=(0.02, -0.4, TT + 0.074), sides=14, material=muhur, smooth=False)
# mürekkep hokkası + kalem + mühür kaşesi
cyl('hokka', r=0.04, h=0.05, loc=(0.2, -0.62, TT + 0.025), sides=20, material=demir, bevel=0.004)
cyl('hokka_boyun', r=0.022, h=0.014, loc=(0.2, -0.62, TT + 0.057), sides=16, material=pirinc, smooth=False)
cyl('kalem', r=0.005, h=0.2, loc=(0.2, -0.62, TT + 0.14), rot=(0, 18, 0), sides=8, material=krem, smooth=False)
cyl('kalem_uc', r=0.0055, h=0.03, loc=(0.2 - 0.035, -0.62, TT + 0.052 + 0.01), rot=(0, 18, 0), sides=8, material=pirinc, smooth=False)
cyl('kase_sap', r=0.014, h=0.08, loc=(-0.12, -0.66, TT + 0.065), sides=14, material=maun, bevel=0.003)
sphere('kase_top', r=0.022, loc=(-0.12, -0.66, TT + 0.115), material=maun, segs=12, rings=8)
box('kase_taban', size=(0.07, 0.05, 0.014), loc=(-0.12, -0.66, TT + 0.007), material=pirinc, bevel=0.003)

finish(budget=8000)

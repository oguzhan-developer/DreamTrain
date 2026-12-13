# Meşe varil: bombeli çıtalı gövde, perçinli demir çemberler, kapak, tıpa ve pirinç musluk. Orijin: zemin merkezi, boy 0.9 m, bel çapı ~0.62 m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, math

dtmodel.PREVIEW_DIR_VEC = (1.1, -1.2, 0.7)
reset()
mese = mat('varil', '#6a4428', rough=0.75)
mese_k = mat('varil_koyu', '#4a2e1a', rough=0.85)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)

HT = 0.9
RB, RE = 0.31, 0.255


def R(z):
    t = (z - HT / 2) / (HT / 2)
    return RE + (RB - RE) * (1 - t * t)


prof = [(0.0, 0.0), (RE - 0.03, 0.0), (RE - 0.025, 0.012)]
n = 14
for k in range(n + 1):
    z = 0.02 + (HT - 0.04) * k / n
    prof.append((R(z), z))
prof += [(RE - 0.025, HT - 0.012), (RE - 0.03, HT), (RE - 0.045, HT), (RE - 0.045, HT - 0.02), (0.0, HT - 0.02)]
g = lathe('govde', prof, sides=32, material=mese, cap=False)
# çıta aralıkları: 24 çıtanın birleşim yerleri çentik
for v in g.data.vertices:
    r = math.hypot(v.co.x, v.co.y)
    if r < 0.05:
        continue
    a = math.atan2(v.co.y, v.co.x)
    f = 1 - 0.006 * (1 - abs(math.sin(8 * a))) ** 6 * 3
    v.co.x *= f
    v.co.y *= f

# kapak (içe çukur): koyu disk + ayırma çizgileri
cyl('kapak', r=RE - 0.048, h=0.014, loc=(0, 0, HT - 0.02), sides=32, material=mese_k, smooth=False)
for dx in (-0.08, 0.08):
    box('kapak_cizgi', size=(0.006, 2 * (RE - 0.05) * 0.93, 0.004), loc=(dx, 0, HT - 0.011), material=mese, bevel=0, smooth=False)
# tıpa
cyl('tipa', r=0.03, h=0.016, loc=(-0.1, 0.0, HT - 0.005), sides=18, material=mese, bevel=0.003)
torus('tipa_halka', R=0.026, r=0.007, loc=(0.1, 0.0, HT - 0.008), material=demir, major=20, minor=8)

# demir çemberler: bel çemberleri iki uçta çiftli, ortada tek
for z in (0.07, 0.27, 0.45, 0.63, 0.82):
    rr = R(z)
    w = 0.026 if z in (0.27, 0.45, 0.63) else 0.018
    lathe('cember', [(rr + 0.003, z - w), (rr + 0.012, z - w * 0.7), (rr + 0.012, z + w * 0.7), (rr + 0.003, z + w)],
          sides=32, material=demir, cap=False)
    if z in (0.27, 0.63):
        for i in range(10):
            a = 2 * math.pi * i / 10
            cyl('percin', r=0.008, h=0.01, loc=((rr + 0.014) * math.cos(a), (rr + 0.014) * math.sin(a), z),
                rot=(0, 90, math.degrees(a)), sides=6, material=pirinc, smooth=False)
# musluk (+X yüzünde, alt kısım): pirinç gövde + kol
tx = R(0.2)
cyl('musluk_gövde', r=0.022, h=0.09, loc=(tx + 0.035, 0, 0.2), rot=(0, 90, 0), sides=14, material=pirinc)
sphere('musluk_top', r=0.03, loc=(tx + 0.08, 0, 0.2), material=pirinc, segs=12, rings=8)
cyl('musluk_kol', r=0.009, h=0.08, loc=(tx + 0.08, 0, 0.255), sides=10, material=pirinc)
box('musluk_sap', size=(0.01, 0.07, 0.014), loc=(tx + 0.08, 0, 0.295), material=pirinc, bevel=0.003)
cyl('musluk_plaka', r=0.04, h=0.008, loc=(tx + 0.002, 0, 0.2), rot=(0, 90, 0), sides=20, material=pirinc, smooth=False)

finish(budget=7000)

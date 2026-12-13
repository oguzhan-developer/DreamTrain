# Demir yük rafı: köşebent dikmeler, 4 sac raf, çapraz destek, raflarda sabit eşyalar (teneke, şişe, paket, küçük sandık, bidon). Orijin: zemin merkezi; duvar +X.
# 0.4 (X) x 1.2 (Y) x 2.0 (Z) m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, math, random

dtmodel.PREVIEW_DIR_VEC = (-1.2, -1.2, 0.7)
reset()
random.seed(11)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
sac = mat('demir_acik', '#4a4650', metal=0.6, rough=0.45)
teneke = mat('teneke', '#8a8f98', metal=0.6, rough=0.4)
kirmizi = mat('boya_kirmizi', '#a83228', rough=0.5)
sise = mat('sise', '#3f6a4a', rough=0.2)
kraft = mat('paket', '#b89868', rough=0.9)
tahta = mat('sandik', '#9a6a3a', rough=0.7)
ip = mat('ip', '#4a3220', rough=0.9)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)

W, L, HT = 0.4, 1.2, 2.0
LEVELS = (0.16, 0.66, 1.16, 1.66)


def B(name, size, loc, m, bevel=0.0, seg=1, rot=(0, 0, 0), smooth=True):
    o = box(name, size=size, loc=loc, rot=rot, material=m, bevel=bevel, smooth=smooth)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


# dikmeler: köşebent (iki dik plaka), 4 adet
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * (W / 2 - 0.02), sy * (L / 2 - 0.02)
        B('dikme_a', (0.04, 0.012, HT), (x, y, HT / 2), demir)
        B('dikme_b', (0.012, 0.04, HT), (x, y, HT / 2), demir)
        cyl('ayak', r=0.03, h=0.02, loc=(x, y, 0.01), sides=10, material=demir)
        for z in LEVELS:
            for dz in (0.0,):
                cyl('perçin', r=0.007, h=0.006, loc=(x + sx * 0.0, y + sy * 0.007 * 0, z + dz), rot=(0, 90, 0), sides=6, material=pirinc, smooth=False)
# raflar: sac zemin + ön/arka kenar dönüşü
for z in LEVELS:
    B('raf', (W, L, 0.015), (0, 0, z), sac, bevel=0.003)
    B('raf_on', (0.012, L, 0.045), (-W / 2 + 0.006, 0, z + 0.015), sac, bevel=0.002)
    B('raf_arka', (0.012, L, 0.06), (W / 2 - 0.006, 0, z + 0.025), sac, bevel=0.002)
    B('raf_alt', (W - 0.04, 0.03, 0.03), (0, 0, z - 0.02), demir, bevel=0.002)
# tavan çerçevesi
for sy in (-1, 1):
    B('ust_yatay', (W, 0.03, 0.03), (0, sy * (L / 2 - 0.015), HT - 0.015), demir, bevel=0.002)
for sx in (-1, 1):
    B('ust_boyuna', (0.03, L, 0.03), (sx * (W / 2 - 0.015), 0, HT - 0.015), demir, bevel=0.002)
# arka çapraz destek (X=+W/2 düzleminde, Y-Z çaprazları)
ang = math.degrees(math.atan2(HT - 0.3, L - 0.1))
ln = math.hypot(HT - 0.3, L - 0.1)
for s in (-1, 1):
    B('capraz', (0.008, ln, 0.03), (W / 2 - 0.004, 0, HT / 2), demir, rot=(s * ang, 0, 0))
cyl('capraz_vida', r=0.014, h=0.006, loc=(W / 2 - 0.004, 0, HT / 2), rot=(0, 90, 0), sides=10, material=pirinc, smooth=False)


# --- eşyalar (her biri 0.26 m'lik bir yuvaya sığar; base z = raf üstü)
def tin(x, y, z):
    h = random.uniform(0.14, 0.22)
    r = random.uniform(0.065, 0.09)
    cyl('teneke', r=r, h=h, loc=(x, y, z + h / 2), sides=12, material=teneke, bevel=0.003)
    cyl('teneke_bant', r=r + 0.002, h=0.05, loc=(x, y, z + h / 2), sides=12, material=kirmizi, smooth=False)
    cyl('teneke_kapak', r=r + 0.004, h=0.008, loc=(x, y, z + h), sides=12, material=teneke, smooth=False)


def bottle(x, y, z):
    h = random.uniform(0.2, 0.28)
    r = 0.045
    cyl('sise', r=r, h=h, loc=(x, y, z + h / 2), sides=10, material=sise, bevel=0.003)
    cyl('sise_boyun', r=0.019, h=0.1, loc=(x, y, z + h + 0.04), sides=10, material=sise)
    cyl('sise_tipa', r=0.017, h=0.02, loc=(x, y, z + h + 0.1), sides=10, material=tahta, smooth=False)
    cyl('etiket', r=r + 0.001, h=0.07, loc=(x, y, z + h * 0.45), sides=14, material=kraft, smooth=False)


def parcel(x, y, z):
    sx, sy, sz = random.uniform(0.2, 0.26), random.uniform(0.18, 0.24), random.uniform(0.12, 0.18)
    B('paket', (sx, sy, sz), (x, y, z + sz / 2), kraft, bevel=0.01, seg=2)
    B('paket_ip', (sx + 0.006, 0.008, sz + 0.006), (x, y, z + sz / 2), ip, bevel=0, smooth=False)
    B('paket_ip2', (0.008, sy + 0.006, sz + 0.006), (x, y, z + sz / 2), ip, bevel=0, smooth=False)
    sphere('paket_dugum', r=0.012, loc=(x, y, z + sz + 0.004), material=ip, segs=6, rings=4)


def crate(x, y, z):
    s = random.uniform(0.2, 0.25)
    h = random.uniform(0.18, 0.24)
    B('sandik', (s, s, h), (x, y, z + h / 2), tahta, bevel=0.008)
    for dz in (-h / 4, h / 4):
        B('sandik_cita', (s + 0.006, s + 0.006, 0.018), (x, y, z + h / 2 + dz), demir, bevel=0, smooth=False)


def jug(x, y, z):
    r = 0.075
    cyl('bidon', r=r, h=0.2, loc=(x, y, z + 0.1), sides=12, material=kirmizi, bevel=0.004)
    cyl('bidon_omuz', r=r, r2=0.03, h=0.07, loc=(x, y, z + 0.235), sides=12, material=kirmizi)
    cyl('bidon_agiz', r=0.028, h=0.04, loc=(x, y, z + 0.29), sides=14, material=teneke)
    cyl('bidon_kapak', r=0.032, h=0.014, loc=(x, y, z + 0.315), sides=14, material=demir, smooth=False)


ITEMS = (tin, bottle, parcel, crate, jug, tin, parcel)
SLOTS = (-0.45, -0.15, 0.15, 0.45)
for li, z in enumerate(LEVELS):
    zt = z + 0.0075
    for si, y in enumerate(SLOTS):
        if random.random() < 0.15:
            continue
        fn = random.choice(ITEMS)
        fn(random.uniform(-0.04, 0.04), y + random.uniform(-0.02, 0.02), zt)

finish(budget=9000)

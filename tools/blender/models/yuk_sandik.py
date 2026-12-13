# Perçinli ahşap yük sandığı: çıtalı yüzler, köşe direkleri, demir köşebentler ve perçinler, çapraz destek, stensil plaka. Orijin: zemin merkezi.
# 0.85 (X) x 0.9 (Y) x 0.7 (Z) m. Küçük sandık için oyunda ölçeklenir.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, math

dtmodel.PREVIEW_DIR_VEC = (1.1, -1.2, 0.8)
reset()
tahta = mat('sandik', '#9a6a3a', rough=0.7)
tahta_k = mat('sandik_koyu', '#6e4724', rough=0.8)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
krem = mat('krem', '#e8d9b4', rough=0.85)
kirmizi = mat('muhur_kirmizi', '#a83228', rough=0.6)

SX, SY, SZ = 0.85, 0.90, 0.70
P = 0.065   # köşe direği
T = 0.022   # çıta kalınlığı


def B(name, size, loc, m, bevel=0.004, seg=1, rot=(0, 0, 0), smooth=True):
    o = box(name, size=size, loc=loc, rot=rot, material=m, bevel=bevel, smooth=smooth)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


def rivet(loc, axis):
    rot = {'x': (0, 90, 0), 'y': (90, 0, 0), 'z': (0, 0, 0)}[axis]
    cyl('perçin', r=0.009, h=0.008, loc=loc, rot=rot, sides=6, material=demir, smooth=False)


# iç gövde (aralıklarda koyu görünür) ve alt kızak
B('govde', (SX - 0.04, SY - 0.04, SZ - 0.06), (0, 0, SZ / 2), tahta_k, bevel=0, smooth=False)
for sx in (-1, 1):
    B('kizak', (0.07, SY, 0.04), (sx * (SX / 2 - 0.2), 0, 0.02), tahta_k, bevel=0.004)
# köşe direkleri
for sx in (-1, 1):
    for sy in (-1, 1):
        B('direk', (P, P, SZ), (sx * (SX / 2 - P / 2), sy * (SY / 2 - P / 2), SZ / 2), tahta, bevel=0.005)

# yüz çıtaları: 5 sıra, her yüzde
n = 5
zs0, zs1 = 0.045, SZ - 0.045
sl_h = (zs1 - zs0) / n - 0.012
for k in range(n):
    z = zs0 + (k + 0.5) * (zs1 - zs0) / n
    for sx in (-1, 1):   # X yüzleri (Y boyunca uzanır)
        B('cita', (T, SY - 2 * P - 0.004, sl_h), (sx * (SX / 2 - T / 2), 0, z), tahta, bevel=0, smooth=False)
    for sy in (-1, 1):   # Y yüzleri (X boyunca uzanır)
        B('cita', (SX - 2 * P - 0.004, T, sl_h), (0, sy * (SY / 2 - T / 2), z), tahta, bevel=0, smooth=False)
# üst kapak tahtaları (6, aralıklı)
nt = 6
for k in range(nt):
    y = -SY / 2 + 0.045 + (k + 0.5) * (SY - 0.09) / nt
    B('kapak', (SX - 0.01, (SY - 0.09) / nt - 0.012, 0.024), (0, y, SZ + 0.002), tahta, bevel=0.004)
# kapak üstü çapraz destek (iki sıra yan tutucu çıta)
for sx in (-1, 1):
    B('kapak_destek', (0.07, SY - 0.02, 0.018), (sx * (SX / 2 - 0.12), 0, SZ + 0.025), tahta_k, bevel=0.004)

# çapraz destekler: iki X yüzünde
ang = math.degrees(math.atan2(SZ - 0.2, SY - 2 * P - 0.1))
ln = math.hypot(SZ - 0.2, SY - 2 * P - 0.1)
for sx in (-1, 1):
    B('capraz', (0.014, ln, 0.07), (sx * (SX / 2 + 0.005), 0, SZ / 2), tahta_k, bevel=0.003, rot=(ang, 0, 0))

# demir köşebentler: üst ve alt 4 köşede iki yüzü saran L plaka + perçin
for sz, zc in ((1, SZ - 0.09), (-1, 0.09)):
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (SX / 2), sy * (SY / 2)
            # X yüzünde plaka
            B('kose_x', (0.008, 0.19, 0.12), (cx + sx * 0.004, cy - sy * 0.095, zc), demir, bevel=0, smooth=False)
            # Y yüzünde plaka
            B('kose_y', (0.19, 0.008, 0.12), (cx - sx * 0.095, cy + sy * 0.004, zc), demir, bevel=0, smooth=False)
            rivet((cx + sx * 0.008, cy - sy * 0.15, zc), 'x')
            rivet((cx - sx * 0.15, cy + sy * 0.008, zc), 'y')

# stensil plaka (krem zemin, koyu işaret) iki Y yüzünde
for sy in (-1, 1):
    y = sy * (SY / 2 + 0.002)
    B('plaka', (0.3, 0.006, 0.16), (0, y, SZ / 2), krem, bevel=0.002, smooth=False)
    B('isaret_1', (0.2, 0.008, 0.024), (0, y + sy * 0.003, SZ / 2 + 0.03), demir, bevel=0, smooth=False)
    B('isaret_2', (0.2, 0.008, 0.012), (0, y + sy * 0.003, SZ / 2 - 0.02), demir, bevel=0, smooth=False)
    B('isaret_ok', (0.03, 0.008, 0.03), (0.11, y + sy * 0.003, SZ / 2 - 0.02), kirmizi, bevel=0, smooth=False, rot=(0, 45, 0))
    for dx in (-0.14, 0.14):
        rivet((dx, y + sy * 0.004, SZ / 2 + 0.07), 'y')

finish(budget=6500)

# VIP vagonu koridor halısı: bordo zemin, altın çift şerit, iç çerçeve, elmas madalyonlar, uçlarda altın saçak. 1.0 x 9.4 m, uzun eksen Y, zemin z=0.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel

dtmodel.PREVIEW_DIR_VEC = (0.35, -1.0, 1.2)
reset()
bordo = mat('hali_bordo', '#7a1426', rough=0.95)
koyu = mat('hali_koyu', '#4a0b18', rough=0.95)
altin = mat('altin', '#e8c060', metal=0.6, rough=0.4)
krem = mat('krem', '#f4e6c4', rough=0.9)

W, L = 1.0, 9.4
T = 0.012


def B(name, size, loc, m):
    return box(name, size=size, loc=loc, material=m, bevel=0, smooth=False)


B('zemin', (W, L, T), (0, 0, T / 2), bordo)
# dış altın bant + ince krem çizgi, iç koyu çerçeve
for sx in (-1, 1):
    B('altin_dis', (0.04, L, 0.004), (sx * 0.48, 0, T + 0.002), altin)
    B('krem_cizgi', (0.012, L - 0.04, 0.004), (sx * 0.43, 0, T + 0.002), krem)
    B('koyu_bant', (0.06, L - 0.08, 0.004), (sx * 0.38, 0, T + 0.002), koyu)
    B('altin_ic', (0.015, L - 0.12, 0.006), (sx * 0.34, 0, T + 0.003), altin)
for sy in (-1, 1):
    B('altin_uc', (W, 0.04, 0.004), (0, sy * (L / 2 - 0.02), T + 0.002), altin)
    B('koyu_uc', (W - 0.14, 0.05, 0.004), (0, sy * (L / 2 - 0.1), T + 0.002), koyu)
    B('altin_uc_ic', (W - 0.28, 0.015, 0.006), (0, sy * (L / 2 - 0.15), T + 0.003), altin)
# madalyonlar: iç içe elmaslar
n = 7
for k in range(n):
    y = -L / 2 + 0.9 + k * (L - 1.8) / (n - 1)
    box('elmas_dis', size=(0.34, 0.34, 0.005), loc=(0, y, T + 0.0025), rot=(0, 0, 45), material=altin, bevel=0, smooth=False)
    box('elmas_koyu', size=(0.28, 0.28, 0.006), loc=(0, y, T + 0.003), rot=(0, 0, 45), material=koyu, bevel=0, smooth=False)
    box('elmas_krem', size=(0.18, 0.18, 0.007), loc=(0, y, T + 0.0035), rot=(0, 0, 45), material=krem, bevel=0, smooth=False)
    box('elmas_ic', size=(0.12, 0.12, 0.008), loc=(0, y, T + 0.004), rot=(0, 0, 45), material=bordo, bevel=0, smooth=False)
    cyl('elmas_merkez', r=0.025, h=0.01, loc=(0, y, T + 0.005), sides=8, material=altin, smooth=False)
    if k < n - 1:
        ym = y + (L - 1.8) / (n - 1) / 2
        box('ara_elmas', size=(0.12, 0.12, 0.005), loc=(0, ym, T + 0.0025), rot=(0, 0, 45), material=altin, bevel=0, smooth=False)
# altın saçaklar (uçlarda)
for sy in (-1, 1):
    for i in range(21):
        cyl('sacak', r=0.009, h=0.07, loc=(-0.475 + i * 0.0475, sy * (L / 2 + 0.03), 0.012), rot=(90, 0, 0), sides=6, material=altin, smooth=False)

finish(budget=2500, lods=False)

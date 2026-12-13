# Kayıp eşya: altın cep saati: kapaklı kasa, krem mineli kadran, 12 çizgi, akrep-yelkovan, kurma kolu, halka, cam kubbe, açık kapak ve yere kıvrılan zincir.
# Orijin: yer üzerinde, saatin merkezi. Oyunda 1.3 ölçeklenir. Beklenen three.js bbox: x ±0.12, y 0..0.05, z -0.215..+0.09.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 16
LIM['major'] = 14
LIM['sph'] = (10, 5)
M['altin'] = mat('altin', '#e0b040', metal=0.9, rough=0.25)
M['kadran'] = mat('kadran', '#faf4e4', rough=0.4)
M['cizgi'] = mat('cizgi', '#1a1a1a', rough=0.5)
M['akrep'] = mat('akrep', '#c83a3a', rough=0.4)
M['cam_s'] = mat('cam_s', '#e8f4f8', rough=0.03, alpha=0.2)
prev((0, 0.015, -0.06), 0.3)
tlathe('altin', 'kasa', [(0.0, 0.0), (0.05, 0.0), (0.0525, 0.004), (0.0525, 0.016), (0.05, 0.02), (0.044, 0.02), (0.044, 0.018), (0.0, 0.018)], sides=36)
ttor('altin', 'cerceve', (0, 0.018, 0), 0.05, 0.005, major=36, minor=8)
tlathe('kadran', 'kadran', [(0.0, 0.0178), (0.044, 0.0178), (0.044, 0.0195), (0.0, 0.0195)], sides=32)
for i in range(12):
    a = i / 12 * math.pi * 2
    tbox('cizgi', 'rakam', (math.sin(a) * 0.036, 0.0203, math.cos(a) * 0.036), (0.003, 0.001, 0.006 if i % 3 else 0.011), r=(0, a, 0))
tbox('cizgi', 'akrep', (0.008, 0.0212, -0.008), (0.004, 0.0012, 0.024), r=(0, math.pi / 4, 0), bevel=0.0004, segs=1)
tbox('cizgi', 'yelkovan', (-0.012, 0.0222, 0.004), (0.003, 0.0012, 0.034), r=(0, -1.25, 0))
tcyl('akrep', 'ibre_merkez', (0, 0.0232, 0), 0.008, 0.002, sides=12)
tcyl('cam_s', 'cam', (0, 0.0201, 0), 0.088, 0.002, sides=16)
# kurma kolu, halka, açık kapak
tcyl('altin', 'kurma', (0, 0.009, -0.058), 0.012, 0.014, r=(math.pi / 2, 0, 0), sides=12)
ttor('altin', 'halka', (0, 0.008, -0.078), 0.016, 0.003, rot=(0, 0, 0), major=20, minor=6)
tcyl('altin', 'kapak', (0, 0.03, 0.06), 0.1, 0.006, r=(-1.1, 0, 0), sides=32)
tcyl('kadran', 'kapak_ic', (0, 0.0305, 0.0592), 0.09, 0.002, r=(-1.1, 0, 0), sides=28)
tcyl('altin', 'kapak_mentese', (0, 0.012, 0.048), 0.014, 0.03, r=(0, 0, math.pi / 2), sides=8)
# zincir: kıvrılan halkalar
for i in range(8):
    t = i / 7
    ttor('altin', 'zincir', (math.sin(t * 4) * 0.05 + t * 0.06, 0.003, -0.09 - t * 0.11 - 0.0), 0.007, 0.0018, rot=(0, 0, (i % 2) * math.pi / 2) if False else ((0, i * 0.9, 0) if i % 2 else (math.pi / 2, i * 0.9, 0)), major=10, minor=3)
tbox('altin', 'T_kilit', (0.08, 0.004, -0.205), (0.03, 0.006, 0.008), bevel=0.002, segs=1)
fin(1200)

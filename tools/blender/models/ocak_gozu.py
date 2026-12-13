# Ocak gözü: tezgâh deliğine oturan dökme demir plaka, spiral/halka ısıtıcı bobin ('kor' materyali ısıyla parlar: kodda emissive), orta kapak.
# Orijin: ocağın merkezi, plaka y=-0.01..+0.01 (oyunda F+0.95). Beklenen three.js bbox: x ±0.245, y -0.01..+0.012, z ±0.245.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['kor'] = mat('kor', '#2a1410', rough=0.55)
prev((0, 0, 0), 0.5)
tlathe('demir', 'plaka', [(0.0, -0.01), (0.244, -0.01), (0.248, -0.006), (0.248, 0.004), (0.24, 0.008), (0.0, 0.008)], sides=56)
# kenar halkası ve ısıtıcı bobin halkaları (düz: tava tabanı 0.955'te)
tlathe('celik', 'kenar_halka', [(0.2, 0.0079), (0.2, 0.0095), (0.232, 0.0095), (0.232, 0.0079)], sides=56, cap=False)
for rr in (0.045, 0.085, 0.125, 0.165, 0.2):
    tlathe('kor', 'bobin', [(rr - 0.0105, 0.0079), (rr - 0.0105, 0.0098), (rr - 0.007, 0.0108), (rr + 0.007, 0.0108), (rr + 0.0105, 0.0098), (rr + 0.0105, 0.0079)], sides=56, cap=False)
tlathe('kor', 'orta', [(0.0, 0.0079), (0.03, 0.0079), (0.032, 0.0098), (0.0, 0.0108)], sides=40)
# bobin bağlantı kolları
for a in (0.4, 2.1, 3.9, 5.3):
    tbox('kor', 'baglanti', (math.cos(a) * 0.12, 0.0095, math.sin(a) * 0.12), (0.17, 0.003, 0.012), r=(0, -a, 0))
# plaka yüzeyinde dört vidalı tırnak
for k in range(4):
    a = k * math.pi / 2 + 0.78
    tcyl('celik', 'vida', (math.cos(a) * 0.238, 0.0092, math.sin(a) * 0.238), 0.014, 0.003, sides=10)
fin(900)

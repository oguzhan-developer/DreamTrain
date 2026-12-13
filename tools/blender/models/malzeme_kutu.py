# Kiler malzemesi: karton/teneke kutu, kapak şeridi, ön etiket. 'govde' = kutu (malzeme rengi, kodla boyanır), 'koyu' = kapak.
# Orijin: kutunun taban merkezi (y=0), etiket +Z. Beklenen three.js bbox: x ±0.083, y 0..0.136, z ±0.058.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['govde'] = mat('govde', '#c8a060', rough=0.7)
M['koyu'] = mat('koyu', '#6e5530', rough=0.7)
prev((0, 0.07, 0), 0.19)
tbox('govde', 'govde', (0, 0.055, 0), (0.16, 0.11, 0.11), bevel=0.004, segs=2)
tbox('koyu', 'kapak', (0, 0.1255, 0), (0.1665, 0.022, 0.1165), bevel=0.004, segs=2)
tbox('koyu', 'taban_serit', (0, 0.006, 0), (0.1625, 0.012, 0.1125), bevel=0.002, segs=1)
tbox('krem', 'etiket', (0, 0.06, 0.0562), (0.09, 0.06, 0.004), bevel=0.0015, segs=1)
for k in range(3):
    tbox('koyu', 'etiket_cizgi', (0, 0.075 - k * 0.016, 0.0586), (0.06 - k * 0.012, 0.004, 0.002))
tbox('pirinc', 'ust_mandal', (0, 0.1135, 0.0585), (0.03, 0.02, 0.006), bevel=0.002, segs=1)
for sx in (-1, 1):
    tbox('koyu', 'yan_kabartma', (sx * 0.0805, 0.06, 0), (0.002, 0.07, 0.08))
fin(500)

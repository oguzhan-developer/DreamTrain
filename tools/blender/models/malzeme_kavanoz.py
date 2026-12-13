# Kiler malzemesi: cam kavanoz (içindeki ürün 'govde' renginde: kodla malzemeye göre boyanır), kâğıt etiket, pirinç vidalı kapak.
# Orijin: kavanozun taban merkezi (y=0). Beklenen three.js bbox: x ±0.066, y 0..0.18, z ±0.066.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 14
M['govde'] = mat('govde', '#c8506a', rough=0.5)
M['koyu'] = mat('koyu', '#7a2e3c', rough=0.5)
M['kavanoz_cam'] = mat('kavanoz_cam', '#dff0f4', rough=0.05, alpha=0.3)
prev((0, 0.09, 0), 0.2)
tlathe('kavanoz_cam', 'cam', [(0.0, 0.0), (0.054, 0.0), (0.06, 0.006), (0.06, 0.13), (0.054, 0.142), (0.044, 0.15), (0.044, 0.158), (0.038, 0.158), (0.038, 0.15),
                              (0.0, 0.15)][0:9] + [(0.0, 0.15)], sides=20)
tlathe('govde', 'icerik', [(0.0, 0.004), (0.05, 0.004), (0.0555, 0.01), (0.0555, 0.118), (0.045, 0.13), (0.0, 0.13)], sides=20)
tlathe('krem', 'etiket', [(0.0603, 0.045), (0.0613, 0.045), (0.0613, 0.098), (0.0603, 0.098)], sides=20, cap=False)
tlathe('koyu', 'etiket_cizgi', [(0.0613, 0.058), (0.0618, 0.058), (0.0618, 0.062), (0.0613, 0.062)], sides=20, cap=False)
tlathe('koyu', 'etiket_cizgi', [(0.0613, 0.08), (0.0618, 0.08), (0.0618, 0.084), (0.0613, 0.084)], sides=20, cap=False)
tlathe('pirinc', 'kapak', [(0.0, 0.15), (0.0655, 0.15), (0.0655, 0.1635), (0.0, 0.1635)], sides=24)
tlathe('pirinc', 'kapak_ust', [(0.0, 0.1635), (0.056, 0.1635), (0.058, 0.165), (0.0, 0.1655)], sides=24)
for k in range(12):
    a = k * math.pi / 6
    tbox('pirinc', 'kapak_diş', (math.cos(a) * 0.0662, 0.1568, math.sin(a) * 0.0662), (0.003, 0.012, 0.004), r=(0, -a, 0))
fin(700)

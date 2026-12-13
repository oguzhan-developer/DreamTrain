# Kiler malzemesi: cam şişe (içindeki sıvı 'govde' renginde: kodla boyanır), kâğıt etiket, mantar tıpa. 
# Orijin: şişenin taban merkezi (y=0). Beklenen three.js bbox: x ±0.047, y 0..0.30, z ±0.047.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 14
M['govde'] = mat('govde', '#58a848', rough=0.3)
M['koyu'] = mat('koyu', '#2c5424', rough=0.3)
M['sise_cam'] = mat('sise_cam', '#d6ecd8', rough=0.05, alpha=0.3)
M['mantar'] = mat('mantar', '#8a5a30', rough=0.95)
prev((0, 0.15, 0), 0.32)
tlathe('sise_cam', 'cam', [(0.0, 0.0), (0.04, 0.0), (0.045, 0.006), (0.045, 0.16), (0.04, 0.195), (0.026, 0.222), (0.0205, 0.236), (0.0205, 0.27), (0.024, 0.274), (0.024, 0.282),
                           (0.0, 0.282)], sides=20)
tlathe('govde', 'icerik', [(0.0, 0.004), (0.037, 0.004), (0.0415, 0.01), (0.0415, 0.15), (0.037, 0.185), (0.024, 0.212), (0.0, 0.212)], sides=20)
tlathe('krem', 'etiket', [(0.0455, 0.06), (0.0465, 0.06), (0.0465, 0.125), (0.0455, 0.125)], sides=20, cap=False)
tlathe('koyu', 'etiket_serit', [(0.0465, 0.085), (0.047, 0.085), (0.047, 0.1), (0.0465, 0.1)], sides=20, cap=False)
tlathe('mantar', 'tipa', [(0.0, 0.268), (0.0195, 0.268), (0.0225, 0.275), (0.0225, 0.3), (0.0, 0.3)], sides=16)
tlathe('pirinc', 'tipa_halka', [(0.0245, 0.262), (0.0255, 0.262), (0.0255, 0.272), (0.0245, 0.272)], sides=16, cap=False)
fin(600)

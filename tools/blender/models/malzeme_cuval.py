# Kiler malzemesi: bez çuval, ağzı iple bağlı, kıvrımlı. 'govde' = bez (malzeme rengi, kodla boyanır), 'koyu' = ip/ağız kıvrımı.
# Orijin: çuvalın taban merkezi (y=0). Beklenen three.js bbox: x ±0.09, y 0..0.24, z ±0.075.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 14
M['govde'] = mat('govde', '#d8b878', rough=0.95)
M['koyu'] = mat('koyu', '#7a5a2c', rough=0.95)
prev((0, 0.12, 0), 0.27)
tlathe('govde', 'govde', [(0.0, 0.0), (0.06, 0.0), (0.085, 0.02), (0.092, 0.07), (0.08, 0.12), (0.05, 0.16), (0.032, 0.18), (0.04, 0.2), (0.05, 0.235), (0.03, 0.222), (0.0, 0.225)], sides=20)
# ağız kıvrımı (dışa dönük bez yaka) ve bağ
tlathe('govde', 'yaka', [(0.036, 0.19), (0.052, 0.218), (0.062, 0.24), (0.05, 0.236), (0.03, 0.208)], sides=16, cap=False)
tlathe('koyu', 'ip', [(0.0365, 0.172), (0.0395, 0.172), (0.0395, 0.184), (0.0365, 0.184)], sides=14, cap=False)
tlathe('koyu', 'ip_dugum', [(0.0, 0.18), (0.0415, 0.18), (0.0415, 0.188), (0.0, 0.188)], sides=14, cap=False)
# bez kıvrımları: dikey dikiş ve kabartılar
for k in range(5):
    a = k * 1.25 + 0.3
    tbox('koyu', 'dikis', (math.cos(a) * 0.083, 0.07, math.sin(a) * 0.083), (0.003, 0.11, 0.006), r=(0, -a, 0))
tbox('koyu', 'ip_uc_a', (0.05, 0.178, 0.0), (0.03, 0.004, 0.004), r=(0, 0.4, -0.5))
tbox('koyu', 'ip_uc_b', (0.05, 0.168, 0.01), (0.03, 0.004, 0.004), r=(0, -0.3, 0.6))
fin(700)

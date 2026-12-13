# Kayıp eşya: fötr şapka: hafif kıvrık kenar, ortası çökük tepe, kadife kurdele bant, fiyonk ve küçük tüy. Yerde durur (taban y=0).
# Orijin: şapkanın kenar merkezi. Beklenen three.js bbox: x ±0.17, y 0..0.15, z ±0.17.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 14
M['fotr'] = mat('fotr', '#3a3440', rough=0.95)
M['fotr_koyu'] = mat('fotr_koyu', '#2a2430', rough=0.95)
M['bant'] = mat('bant', '#8a2a3a', rough=0.7)
M['tuy'] = mat('tuy', '#e8c070', rough=0.8)
prev((0, 0.07, 0), 0.36)
# kenar: hafif yukarı kıvrık
tlathe('fotr', 'kenar', [(0.09, 0.0), (0.16, 0.0), (0.172, 0.008), (0.174, 0.02), (0.168, 0.022), (0.166, 0.012), (0.158, 0.007), (0.09, 0.007)], sides=40, cap=False)
# tepe: yan duvar + çökük dome
tlathe('fotr', 'tepe', [(0.1, 0.0), (0.097, 0.05), (0.09, 0.1), (0.082, 0.128), (0.07, 0.14), (0.045, 0.133), (0.0, 0.128)], sides=32)
# çökük çizgisi (uzunlamasına oluk): iki yükselen yan sırt
for z in (-0.045, 0.045):
    tsph('fotr', 'tepe_sirt', (0, 0.134, z), (0.14, 0.03, 0.05), segs=12, rings=6)
tbox('fotr_koyu', 'cokuk', (0, 0.131, 0), (0.022, 0.01, 0.1), r=(0, 0, 0))
# kurdele bant + fiyonk
tlathe('bant', 'bant', [(0.0975, 0.018), (0.1015, 0.018), (0.1005, 0.052), (0.0965, 0.052)], sides=36, cap=False)
tbox('bant', 'fiyonk_a', (0.1, 0.035, 0.03), (0.016, 0.035, 0.034), r=(0, 0.3, 0), bevel=0.004, segs=1)
tbox('bant', 'fiyonk_b', (0.103, 0.03, 0.05), (0.01, 0.03, 0.03), r=(0, 0.7, 0.2), bevel=0.003, segs=1)
tsph('bant', 'fiyonk_dugum', (0.104, 0.036, 0.034), 0.02, segs=10, rings=6)
# tüy
tsph('tuy', 'tuy', (0.108, 0.08, 0.025), (0.012, 0.12, 0.025), r=(0, 0, -0.5), segs=10, rings=6)
tbox('ahsap', 'tuy_ana', (0.108, 0.08, 0.025), (0.002, 0.115, 0.002), r=(0, 0, -0.5))
fin(1000)

# Kayıp eşya: deri kaplı defter: sayfa bloğu, kapak, sırt, lastik bant, kurdele ayraç, monogram etiketi ve yanında kurşun kalem. Yerde durur (taban y=0).
# Orijin: yer üzerinde, defterin merkezi; kalem x=+0.12. Beklenen three.js bbox: x -0.075..+0.135, y 0..0.04, z -0.105..+0.14.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['kapak_deri'] = mat('kapak_deri', '#6a3a2a', rough=0.6)
M['sayfa'] = mat('sayfa', '#f4ecd4', rough=0.9)
M['sayfa_cizgi'] = mat('sayfa_cizgi', '#d8ccb0', rough=0.9)
M['kurdele'] = mat('kurdele', '#c83a4a', rough=0.7)
M['kalem'] = mat('kalem', '#f0c040', rough=0.5)
M['kalem_uc'] = mat('kalem_uc', '#e8c8a0', rough=0.7)
M['kursun'] = mat('kursun', '#2a2a2a', rough=0.5)
M['silgi'] = mat('silgi', '#e88a9a', rough=0.8)
prev((0.02, 0.015, 0.02), 0.32)
tbox('kapak_deri', 'alt_kapak', (0, 0.004, 0), (0.15, 0.006, 0.21), bevel=0.002, segs=1)
tbox('sayfa', 'sayfalar', (0.003, 0.016, 0), (0.142, 0.018, 0.2), bevel=0.001, segs=1)
for y in (0.01, 0.015, 0.02):
    tbox('sayfa_cizgi', 'sayfa_cizgisi', (0.0745, y, 0), (0.001, 0.001, 0.198))
tbox('kapak_deri', 'ust_kapak', (0, 0.028, 0), (0.15, 0.006, 0.21), bevel=0.002, segs=1)
tcyl('kapak_deri', 'sirt', (-0.075, 0.016, 0), 0.03, 0.21, r=(math.pi / 2, 0, 0), sides=14)
tbox('kursun', 'lastik', (0.05, 0.016, 0), (0.008, 0.032, 0.212), bevel=0.001, segs=1)
tbox('kurdele', 'ayrac', (0.02, 0.012, 0.115), (0.008, 0.002, 0.05), r=(0.2, 0, 0))
tbox('pirinc', 'monogram', (-0.02, 0.0315, -0.06), (0.05, 0.001, 0.03), bevel=0.0005, segs=1)
tbox('kapak_deri', 'monogram_harf', (-0.02, 0.0322, -0.06), (0.02, 0.001, 0.004))
tbox('kapak_deri', 'monogram_harf', (-0.02, 0.0322, -0.06), (0.004, 0.001, 0.02))
# kurşun kalem
tcyl('kalem', 'kalem', (0.12, 0.006, 0.0), 0.012, 0.16, r=(math.pi / 2, 0, 0.1), sides=6)
tcyl('kalem_uc', 'kalem_sivri', (0.112, 0.006, -0.09), 0.012, 0.022, r=(-math.pi / 2, 0, 0), d2=0.004, sides=6)
tcyl('kursun', 'kursun', (0.111, 0.006, -0.099), 0.004, 0.006, r=(-math.pi / 2, 0, 0), d2=0.001, sides=6)
tcyl('gumus', 'kalem_halka', (0.128, 0.006, 0.083), 0.013, 0.012, r=(math.pi / 2, 0, 0.1), sides=8)
tcyl('silgi', 'silgi', (0.129, 0.006, 0.094), 0.012, 0.012, r=(math.pi / 2, 0, 0.1), sides=8)
fin(900)

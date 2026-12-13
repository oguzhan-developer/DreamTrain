# Yemekli vagon tavası: dökme demir, hafif konik kenar, çelik ağız kenarı, ahşap saplı uzun sap (+x), asma deliği, boşaltma ağzı.
# Orijin: tavanın dip merkezi, y=0 tabanı. Sap +X yönünde. Beklenen three.js bbox: x -0.165..+0.385, y 0..0.056, z ±0.165.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['dokum'] = mat('dokum', '#2c2c32', metal=0.55, rough=0.5)
M['dokum_ic'] = mat('dokum_ic', '#121216', metal=0.4, rough=0.45)
prev((0.1, 0.03, 0), 0.55)
# dış kabuk + iç yüzey (tek profil: ince duvarlı kase)
tlathe('dokum', 'govde', [(0.0, 0.0), (0.12, 0.0), (0.138, 0.004), (0.153, 0.02), (0.16, 0.046), (0.156, 0.048), (0.15, 0.027), (0.135, 0.013), (0.0, 0.006)], sides=48, cap=False)
# iç taban: parlak kullanım izi (ince disk)
tcyl('dokum_ic', 'ic_taban', (0, 0.0068, 0), 0.236, 0.002, sides=48, d2=0.24)
tlathe('celik', 'agiz', [(0.1555, 0.0455), (0.1625, 0.0455), (0.1645, 0.05), (0.1625, 0.0545), (0.1555, 0.0545), (0.1535, 0.05)], sides=48, cap=False)
# boşaltma ağzı (iki köşe) ve tutma yeri
tbox('celik', 'agiz_dudak', (0.0, 0.05, 0.164), (0.05, 0.006, 0.012), bevel=0.002, segs=1)
# sap: demir boyun + ahşap tutacak
tbox('dokum', 'sap_boyun', (0.2, 0.04, 0), (0.1, 0.014, 0.034), bevel=0.004, segs=2)
tbox('dokum', 'sap_baglanti', (0.158, 0.038, 0), (0.03, 0.02, 0.05), bevel=0.004, segs=2)
tbox('ahsap', 'sap', (0.31, 0.04, 0), (0.15, 0.03, 0.045), bevel=0.009, segs=3)
tcyl('pirinc', 'sap_halka', (0.248, 0.04, 0), 0.036, 0.008, r=(0, 0, math.pi / 2), sides=16)
tcyl('demir', 'asma_deligi', (0.372, 0.04, 0), 0.016, 0.032, sides=16)
for x in (0.263, 0.283):
    tcyl('celik', 'perçin', (x, 0.056, 0), 0.01, 0.004, sides=8)
fin(1200)

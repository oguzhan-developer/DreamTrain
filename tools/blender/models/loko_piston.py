# Lokomotif piston kolu: parlak çelik çubuk, arka uçta kızaklı bağlantı bloğu (crosshead), ön uçta piston başı. Uzunluk 2.2 (z).
# ORİJİN: çubuğun orta noktası. Ön ucu (three -z) silindir içine girer. three bbox: x ±0.06, y ±0.08, z ±1.1
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel
from dtcommon import *

dtmodel.PREVIEW_DIR_VEC = (1.4, -0.8, 0.5)
reset()
celik = mat('celik', '#d8d8e0', metal=0.95, rough=0.2)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
cylz('cubuk', 0.04, 2.0, (0, 0, -0.05), celik, sides=20)
cylz('piston_basi', 0.07, 0.08, (0, 0, -1.06), celik, sides=24, bevel=0.006)
box3('crosshead', (0.1, 0.14, 0.22), (0, 0, 0.99), celik, bevel=0.01)
box3('crosshead_pirinc', (0.106, 0.04, 0.16), (0, 0, 0.99), pirinc, bevel=0.005)
cylx('crosshead_pim', 0.025, 0.12, (0, 0, 0.99), celik, sides=12)
cylz('halka', 0.05, 0.03, (0, 0, 0.55), pirinc, sides=20)
low_bevels(1)
join_all('piston_')
finish(budget=1500, lods=False)

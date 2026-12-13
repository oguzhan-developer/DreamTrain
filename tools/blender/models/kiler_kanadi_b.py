# Malzeme dolabının kanadı (menteşeden three -z'ye): 0.5 x 1.84 m, kalınlık 0.03, iki panelli. Orijin: menteşe ekseni, yükseklik ortası.
# Oyunda pivot KX+0.36, F+0.95, cupZ+0.5; dir=-1. Beklenen three.js bbox: x -0.011..+0.054, y ±0.92, z -0.50..0.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from kanat import *

init()
prev((0.0, 0, -0.25), 2.0)
kanat(-1, 0.5, 1.84, paneller=2)
fin(1100)

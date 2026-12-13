# Ocak altı dolabının kanadı (menteşeden three -z'ye uzanan): 0.62 x 0.78 m, kalınlık 0.03. Orijin: menteşe ekseni, yükseklik ortası.
# Oyunda kanat pivotu KX+0.355, F+0.47, stoveZ+0.63; dir=-1. Beklenen three.js bbox: x -0.011..+0.054, y ±0.39, z -0.62..0.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from kanat import *

init()
prev((0.0, 0, -0.31), 0.9)
kanat(-1, 0.62, 0.78)
fin(800)

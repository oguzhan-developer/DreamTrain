# Klasik demiryolu feneri — boru hattının deneme modeli (~42 cm).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *

reset()
demir = mat('demir', '#2b2f36', metal=0.7, rough=0.45)
pirinc = mat('pirinc', '#c9a227', metal=0.9, rough=0.3)
cam = mat('cam', '#ffd9a0', rough=0.1, emit='#ffb347', emit_strength=4.0)

# Taban: kademeli pirinç ayak
lathe('taban', [(0.0, 0.0), (0.105, 0.0), (0.11, 0.008), (0.11, 0.022), (0.098, 0.03),
                (0.092, 0.05), (0.1, 0.058), (0.1, 0.066), (0.0, 0.066)], material=pirinc)

# Cam fanus: hafif bombeli
lathe('fanus', [(0.0, 0.066), (0.07, 0.066), (0.082, 0.1), (0.088, 0.16), (0.082, 0.22),
                (0.07, 0.258), (0.0, 0.258)], material=cam)

# Koruma çubukları ve halkaları
bar = cyl('cubuk', r=0.007, h=0.2, loc=(0.096, 0, 0.162), sides=16, material=demir)
array_around(bar, 6)
for z in (0.1, 0.22):
    torus('halka', R=0.094, r=0.006, loc=(0, 0, z), material=demir)

# Üst kapak: kubbe + baca
lathe('kapak', [(0.0, 0.258), (0.1, 0.258), (0.102, 0.268), (0.085, 0.29), (0.055, 0.315),
                (0.035, 0.325), (0.0, 0.325)], material=demir)
cyl('baca', r=0.026, h=0.05, loc=(0, 0, 0.35), material=demir, bevel=0.003)
lathe('baca_sapka', [(0.0, 0.372), (0.048, 0.372), (0.05, 0.378), (0.03, 0.392), (0.0, 0.395)],
      material=pirinc)

# Taşıma kulpu
torus('kulp', R=0.06, r=0.007, loc=(0, 0, 0.45), rot=(90, 0, 0), material=pirinc)

finish(budget=10000)

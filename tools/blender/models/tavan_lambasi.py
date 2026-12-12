# Art deco vagon tavan lambası (~0.3 m yüksek, 0.36 m çap). Orijin: tavana tutturma noktası, aşağı = -Z.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
koyu = mat('pirinc_koyu', '#7a5a22', metal=0.85, rough=0.4)
cam = mat('lamba_cam', '#ffe6b0', rough=0.15, emit='#ffd890', emit_strength=2.0)

# Tavan rozeti: kademeli disk (yukarıdan aşağı)
lathe('rozet', [(0.0, 0.0), (0.09, 0.0), (0.09, -0.006), (0.075, -0.012), (0.078, -0.018),
                (0.062, -0.024), (0.064, -0.03), (0.04, -0.036), (0.0, -0.036)], material=pirinc, sides=24)
torus('rozet_halka', R=0.083, r=0.005, loc=(0, 0, -0.008), material=koyu, major=32, minor=4)

# Süslü bağlantı: boncuklu kısa boru
lathe('baglanti', [(0.0, -0.036), (0.014, -0.036), (0.014, -0.045), (0.024, -0.05), (0.024, -0.056),
                   (0.012, -0.062), (0.012, -0.07), (0.022, -0.076), (0.022, -0.082), (0.0, -0.082)],
      material=pirinc, sides=24)

# Abajur boyunluğu (pirinç çan başlığı)
lathe('boyunluk', [(0.0, -0.075), (0.05, -0.075), (0.056, -0.082), (0.06, -0.09), (0.052, -0.096),
                   (0.046, -0.1), (0.0, -0.1)], material=pirinc, sides=24)

# Buzlu cam çan
lathe('abajur', [(0.044, -0.098), (0.062, -0.106), (0.095, -0.125), (0.13, -0.15), (0.156, -0.18),
                 (0.17, -0.205), (0.17, -0.225), (0.155, -0.245), (0.12, -0.262), (0.07, -0.272),
                 (0.03, -0.275), (0.0, -0.275)], material=cam, sides=36)

# Cam kenarında pirinç bantlar
torus('bant_ust', R=0.1, r=0.006, loc=(0, 0, -0.132), material=pirinc, major=32, minor=4)
torus('bant_orta', R=0.172, r=0.007, loc=(0, 0, -0.215), material=pirinc, major=32, minor=4)
torus('bant_alt', R=0.095, r=0.006, loc=(0, 0, -0.267), material=pirinc, major=24, minor=4)

# Art deco yaprak süsler: abajurun omzunda 8 adet
for i in range(8):
    y = sphere('yaprak', r=1.0, loc=(0, 0, 0), material=pirinc, segs=6, rings=4, scale=(0.008, 0.012, 0.034))
    y.matrix_world = (Matrix.Rotation(2 * math.pi * i / 8, 4, 'Z') @ Matrix.Translation((0.158, 0, -0.178))
                      @ Matrix.Rotation(math.radians(-42), 4, 'Y'))

# Alt pirinç uç: kademeli kapak + topuz
lathe('alt_kapak', [(0.0, -0.272), (0.04, -0.272), (0.04, -0.278), (0.028, -0.283), (0.012, -0.286),
                    (0.0, -0.286)], material=pirinc, sides=24)
sphere('topuz', r=0.016, loc=(0, 0, -0.298), material=pirinc, segs=14, rings=8, scale=(1, 1, 1.15))
torus('topuz_halka', R=0.016, r=0.004, loc=(0, 0, -0.285), material=koyu, major=16, minor=6)

finish(budget=3500)

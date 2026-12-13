# Çatı donanımı: torpido havalandırıcı (taban plakası, dingiller, pirinç bantlar) + iki yanında lamba kapağı kubbeleri.
# Orijin: çatı üst yüzeyinde, donanımın merkezi. Vagon boyu Blender Y.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
celik = mat('celik', '#3a3a44', metal=0.6, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
G = {demir: [], celik: [], pirinc: []}


def add(m, o):
    G[m].append(o)
    return o


ZC = 0.27   # torpido eksen yüksekliği
# torpido gövde (Y ekseni boyunca) — uçlara doğru sivrilen, ortası şişkin
prof = [(0.0, -0.50), (0.05, -0.475), (0.115, -0.40), (0.16, -0.28), (0.18, -0.12), (0.18, 0.12), (0.16, 0.28),
        (0.115, 0.40), (0.05, 0.475), (0.0, 0.50)]
body = lathe('torpido', prof, sides=20, material=celik, cap=False)
body.rotation_euler = (math.radians(90), 0, 0)
body.location = (0, 0, ZC)
add(celik, body)
# uçlarda pirinç ağız halkaları ve ortada iki bant
for y in (-0.40, 0.40):
    add(pirinc, torus('agiz_halka', R=0.117, r=0.012, loc=(0, y, ZC), rot=(90, 0, 0), material=pirinc, major=20, minor=4))
for y in (-0.15, 0.15):
    add(pirinc, torus('bant', R=0.18, r=0.011, loc=(0, y, ZC), rot=(90, 0, 0), material=pirinc, major=20, minor=4))
add(pirinc, sphere('uc_topuz', r=0.022, loc=(0, 0.515, ZC), segs=8, rings=4, material=pirinc))
# taban plakası + iki boyun + tutucu kayışlar
add(demir, box('taban', size=(0.56, 1.08, 0.04), loc=(0, 0, 0.02), material=demir, bevel=0.01))
for y in (-0.26, 0.26):
    add(demir, cyl('boyun', r=0.075, h=0.12, loc=(0, y, 0.10), sides=12, material=demir))
    add(demir, cyl('boyun_flans', r=0.105, h=0.025, loc=(0, y, 0.052), sides=14, material=demir))
# taban perçinleri
riv = [((sx * 0.24, sy * 0.48, 0.04), (0, 0, 1)) for sx in (-1, 1) for sy in (-1, 0, 1)]
add(pirinc, rivets('percin', riv, pirinc, r=0.014, h=0.01, n=5))

# lamba kapakları: kubbe + pirinç yaka (önde ve arkada birer tane)
dome = [(0.145, 0.0), (0.145, 0.03), (0.125, 0.06), (0.09, 0.1), (0.045, 0.125), (0.0, 0.133)]
for sy in (-1, 1):
    d = lathe('lamba_kapak', dome, loc=(0, sy * 0.83, 0.0), sides=18, material=demir, cap=False)
    add(demir, d)
    add(pirinc, torus('kapak_yaka', R=0.146, r=0.012, loc=(0, sy * 0.83, 0.026), material=pirinc, major=18, minor=4))
    add(pirinc, sphere('kapak_top', r=0.016, loc=(0, sy * 0.83, 0.135), segs=8, rings=4, material=pirinc))
    add(demir, box('kapak_taban', size=(0.34, 0.34, 0.018), loc=(0, sy * 0.83, 0.009), material=demir, bevel=0.006))

side_render([('on', (1.6, -1.9, 1.1), (0.0, 0.1, 0.25), 38),
             ('yan', (2.6, -0.5, 0.6), (0.0, 0.1, 0.22), 40)],
            [((2.5, -3.0, 3.5), (0.0, 0.0, 0.2), 1500, 3.0), ((-2.0, 2.5, 2.5), (0, 0, 0.2), 500, 3.0),
             ((3.0, 1.0, 1.0), (0.5, 0, 0.2), 300, 2.0)])
set_bevel_segments(1)
join_groups(G, 'cati_')
finish(budget=1500)

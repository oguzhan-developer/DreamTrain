# Kayıp eşya: katlanmış lacivert şemsiye, yerde yatıyor: ekose şeritli kumaş, cırt kayışı, metal uç, pirinç bilezik, J kıvrımlı ahşap baston sap.
# Orijin: yer üzerinde; boy X ekseni boyunca, ucu +X (0.345), sap -X (-0.35). Beklenen three.js bbox: x -0.40..+0.36, y 0..0.14, z ±0.05.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
LIM['sides'] = 14
M['lacivert'] = mat('lacivert', '#2a3a6a', rough=0.8)
M['lacivert_koyu'] = mat('lacivert_koyu', '#1e2a50', rough=0.85)
M['ekose'] = mat('ekose', '#c89a3a', rough=0.8)
M['sap_ahsap'] = mat('sap_ahsap', '#6a3a1a', rough=0.5)
prev((-0.02, 0.05, 0), 0.8)
TIP = 0.345
Yc = 0.05


def along(o, z0):
    """Dikey (Z) torna nesnesini X ekseninde yatırır: yerel z=0 ucu x=TIP'te, yerel z artınca -X."""
    o.rotation_euler = (0, -math.pi / 2, 0)
    o.location = P(TIP - z0, Yc, 0)
    return o

# kumaş: dipte sivri, ortada şişkin, ağızda kayış
along(tlathe('lacivert', 'kumas', [(0.0, 0.085), (0.008, 0.1), (0.03, 0.17), (0.044, 0.28), (0.046, 0.38), (0.04, 0.46), (0.024, 0.5), (0.008, 0.52), (0.0, 0.52)], sides=16), 0)
for k in range(8):
    a = k * math.pi / 4
    pts = [(TIP - 0.1 - t * 0.38, Yc + math.sin(a) * (0.02 + 0.026 * math.sin(t * math.pi) ** 0.6 + 0.001), math.cos(a) * (0.02 + 0.026 * math.sin(t * math.pi) ** 0.6 + 0.001)) for t in [k2 / 10 for k2 in range(11)]]
    ttube('lacivert_koyu', 'kivrim', pts, r=0.0025, sides=4)
for t in (0.18, 0.26, 0.34):
    along(tlathe('ekose', 'serit', [(0.032, t), (0.049, t), (0.049, t + 0.014), (0.032, t + 0.014)], sides=16, cap=False), 0)
along(tlathe('lacivert_koyu', 'kayis', [(0.044, 0.33), (0.0485, 0.33), (0.0485, 0.37), (0.044, 0.37)], sides=16, cap=False), 0)
tcyl('gumus', 'citcit', (TIP - 0.35, Yc, 0.0485), 0.016, 0.006, r=(math.pi / 2, 0, 0), sides=10)
# metal uç + çubuk + bilezik + sap
along(tlathe('gumus', 'uc', [(0.0, 0.0), (0.009, 0.012), (0.007, 0.03), (0.0055, 0.09), (0.0, 0.09)], sides=10), 0.0)
tcyl('gumus', 'govde_cubugu', (TIP - 0.5 - 0.04, Yc, 0), 0.01, 0.1, r=(0, 0, math.pi / 2), sides=10)
tcyl('pirinc', 'bilezik', (TIP - 0.585, Yc, 0), 0.026, 0.02, r=(0, 0, math.pi / 2), sides=16)
tcyl('sap_ahsap', 'sap', (TIP - 0.64, Yc, 0), 0.024, 0.1, r=(0, 0, math.pi / 2), sides=14)
pts = [(TIP - 0.69 - 0.035 * math.sin(a), Yc + 0.035 * (1 - math.cos(a)) + 0.0, 0.0) for a in [k * math.pi * 0.85 / 10 for k in range(11)]]
ttube('sap_ahsap', 'sap_kivrim', pts, r=0.0115, sides=8)
fin(1500)

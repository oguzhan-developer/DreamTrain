# Körük yan kapısı tek kanadı (camlı bordo kapı, pirinç ayak koruması, tutamak). Cam düzlemi kodda.
# Orijin: menteşe hattı (x=0, Blender y=0), zemin üst yüzü (oyunda y=F). Kanat Blender -Y yönünde (three +Z) 0.54 m uzanır;
# kanat kalınlığı x ±0.0225, yükseklik 0.05..2.15. Cam açıklığı yükseklik 0.85..1.98, yatayda 0.08..0.46 (cam düzlemi kodda).
# Beklenen three.js bbox (F'ye konunca): x ±0.03, y 0.05+F .. 2.15+F, z 0 .. 0.54.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
bordo = mat('bordo', '#5a2420', rough=0.55)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ahsap = mat('ahsap', '#3a241c', rough=0.7)
W = 0.54
T = 0.0225
Y0, Y1, G0, G1 = 0.05, 2.15, 0.85, 1.98
G = {bordo: [], pirinc: [], ahsap: []}


def add(m, o):
    G[m].append(o)
    return o


def b(m, y0, y1, h0, h1, x=T, bevel=0.004):
    # y: Blender y aralığı (kanat -Y'ye uzanır: three z = -y)
    return add(m, box('p', size=(2 * x, abs(y1 - y0), h1 - h0), loc=(0, (y0 + y1) / 2, (h0 + h1) / 2), material=m, bevel=bevel, smooth=False))


# gövde: alt panel + üst panel, cam çevresi çerçeve (Blender -Y yönünde)
b(bordo, -W, 0, Y0, G0)
b(bordo, -W, 0, G1, Y1)
b(bordo, -0.08, 0, G0, G1)
b(bordo, -W, -W + 0.08, G0, G1)
# alt panelde kabartma çerçeve
for yy in (-0.12, -W + 0.12):
    pass
add(ahsap, box('pano_alt', size=(0.012 + 2 * T + 0.004, W - 0.2, 0.55), loc=(0, -W / 2, 0.45), material=ahsap, bevel=0.004, smooth=False))
add(ahsap, box('pano_ust', size=(2 * T + 0.016, W - 0.2, 0.12), loc=(0, -W / 2, 2.05), material=ahsap, bevel=0.004, smooth=False))
# cam çevresi pirinç çıta (iki yüzde)
for sx in (-1, 1):
    add(pirinc, box('cam_cita_alt', size=(0.012, W - 0.1, 0.03), loc=(sx * (T + 0.002), -W / 2, G0 + 0.015), material=pirinc, bevel=0.003, smooth=False))
    add(pirinc, box('cam_cita_ust', size=(0.012, W - 0.1, 0.03), loc=(sx * (T + 0.002), -W / 2, G1 - 0.015), material=pirinc, bevel=0.003, smooth=False))
# ayak koruması ve menteşeler
add(pirinc, box('ayak', size=(2 * T + 0.02, W, 0.10), loc=(0, -W / 2, Y0 + 0.05), material=pirinc, bevel=0.005, smooth=False))
for h in (0.35, 1.1, 1.85):
    add(pirinc, cyl('mentese', r=0.022, h=0.12, loc=(0, 0.0, h), sides=14, material=pirinc))
# tutamak (iç/dış): kapı ucunda dikey pirinç kulp
for sx in (-1, 1):
    add(pirinc, box('kulp_taban', size=(0.03, 0.05, 0.3), loc=(sx * (T + 0.012), -W + 0.06, 1.1), material=pirinc, bevel=0.004, smooth=False))
    add(pirinc, cyl('kulp', r=0.011, h=0.28, loc=(sx * (T + 0.03), -W + 0.06, 1.1), sides=10, material=pirinc))
join_groups({bordo: G[bordo], pirinc: G[pirinc], ahsap: G[ahsap]}, 'kanat_')
finish(budget=1500, lods=False)

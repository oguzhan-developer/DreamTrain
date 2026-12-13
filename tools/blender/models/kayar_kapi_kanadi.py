# Vagonlar arası kayar kapının tek kanadı (sağ kanat; sol kanat oyunda y ekseninde 180° çevrilir). Cam düzlemi kodda.
# Orijin: kanadın kapı ortasındaki kenarı (x=0), kanat ekseni (Blender y=0), zemin üst yüzü (oyunda y=F). Kanat x 0..0.55 uzanır.
# Kalınlık Blender y ±0.025 (three z ±0.025), yükseklik 0..2.15; cam açıklığı yükseklik 0.85..2.0, yatayda 0.08..0.47.
# Beklenen three.js bbox (F'ye konunca): x 0..0.55, y F .. F+2.15, z ±0.035.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
bordo = mat('bordo', '#5a2420', rough=0.55)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ahsap = mat('ahsap', '#3a241c', rough=0.7)
DH = 0.55
G0, G1, TOP = 0.85, 2.0, 2.15
T = 0.025
G = {bordo: [], pirinc: [], ahsap: []}


def add(m, o):
    G[m].append(o)
    return o


def b(m, x0, x1, h0, h1, t=T, bevel=0.004):
    return add(m, box('p', size=(x1 - x0, 2 * t, h1 - h0), loc=((x0 + x1) / 2, 0, (h0 + h1) / 2), material=m, bevel=bevel, smooth=False))


b(bordo, 0, DH, 0.0, G0)
b(bordo, 0, DH, G1, TOP)
b(bordo, 0, 0.08, G0, G1)
b(bordo, DH - 0.08, DH, G0, G1)
# kabartma pano (alt) ve üst pano, iki yüzde
for sy in (-1, 1):
    add(ahsap, box('pano_alt', size=(DH - 0.2, 0.012, 0.5), loc=(DH / 2, sy * (T + 0.003), 0.5), material=ahsap, bevel=0.004, smooth=False))
    add(ahsap, box('pano_ust', size=(DH - 0.2, 0.012, 0.08), loc=(DH / 2, sy * (T + 0.003), 2.075), material=ahsap, bevel=0.003, smooth=False))
    # cam çevresi pirinç çıta
    add(pirinc, box('cita_alt', size=(DH - 0.12, 0.012, 0.03), loc=(DH / 2, sy * (T + 0.004), G0 + 0.015), material=pirinc, bevel=0.003, smooth=False))
    add(pirinc, box('cita_ust', size=(DH - 0.12, 0.012, 0.03), loc=(DH / 2, sy * (T + 0.004), G1 - 0.015), material=pirinc, bevel=0.003, smooth=False))
    add(pirinc, box('kulp_taban', size=(0.05, 0.03, 0.3), loc=(0.06, sy * (T + 0.012), 0.65), material=pirinc, bevel=0.004, smooth=False))
    add(pirinc, cyl('kulp', r=0.011, h=0.28, loc=(0.06, sy * (T + 0.03), 0.65), sides=10, material=pirinc))
# ayak koruması ve üst ray ağzı
add(pirinc, box('ayak', size=(DH, 2 * T + 0.02, 0.1), loc=(DH / 2, 0, 0.06), material=pirinc, bevel=0.005, smooth=False))
add(pirinc, box('ust_sac', size=(DH, 2 * T + 0.02, 0.04), loc=(DH / 2, 0, TOP - 0.02), material=pirinc, bevel=0.004, smooth=False))
join_groups({bordo: G[bordo], pirinc: G[pirinc], ahsap: G[ahsap]}, 'kanat_')
finish(budget=1500, lods=False)

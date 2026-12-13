# Teleskop sehpası: ahşap üç ayak, pirinç manşonlar, döner kafa ve iki kollu çatal. Orijin: zemin, ayakların merkezi.
# Teleskop mili Z=1.2 yüksekliğinde, Blender X ekseni boyunca (çatal kolları ±Y'de).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel
dtmodel.PREVIEW_DIR_VEC = (1.0, -1.2, 0.5)

reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)

HUB = 1.02
SPREAD = 0.36

def leg(a, name='ayak'):
    top = Vector((math.cos(a) * 0.045, math.sin(a) * 0.045, HUB))
    bot = Vector((math.cos(a) * SPREAD, math.sin(a) * SPREAD, 0.0))
    d = bot - top
    mid = (top + bot) / 2
    q = Vector((0, 0, 1)).rotation_difference(d)
    eul = q.to_euler()
    L = d.length
    # üst ahşap parça (kalın), alt uzatma (ince)
    for (t0, t1, r0, r1, m) in ((0.0, 0.55, 0.024, 0.021, ahsap), (0.55, 1.0, 0.019, 0.014, maun)):
        p = top + d * ((t0 + t1) / 2)
        o = cyl(name, r=r0, r2=r1, h=L * (t1 - t0), loc=p, sides=14, material=m)
        o.rotation_euler = eul
    # manşonlar
    for t in (0.55, 0.97):
        p = top + d * t
        o = cyl('mansonu', r=0.027 if t < 0.9 else 0.017, h=0.03, loc=p, sides=14, material=pirinc)
        o.rotation_euler = eul
    # sivri uç
    o = cyl('uc', r=0.014, r2=0.004, h=0.04, loc=bot + Vector((0, 0, 0.0)) + (-d.normalized()) * -0.0, sides=8, material=demir)
    o.rotation_euler = eul

for i in range(3):
    leg(math.radians(90 + 120 * i))

# kafa: ahşap taç + pirinç yatay disk + döner gövde + çatal
lathe('kafa', [(0.0, HUB - 0.05), (0.07, HUB - 0.05), (0.075, HUB - 0.035), (0.06, HUB - 0.02), (0.045, HUB - 0.01),
               (0.045, HUB + 0.02), (0.0, HUB + 0.02)], sides=24, material=ahsap)
lathe('disk', [(0.0, HUB + 0.02), (0.08, HUB + 0.02), (0.082, HUB + 0.032), (0.07, HUB + 0.04), (0.0, HUB + 0.04)], sides=28, material=pirinc)
lathe('sutun', [(0.0, HUB + 0.04), (0.034, HUB + 0.04), (0.03, HUB + 0.06), (0.026, HUB + 0.10), (0.032, HUB + 0.13), (0.0, HUB + 0.13)], sides=20, material=pirinc)
# çatal: iki kol, her biri yassı plaka + yuvarlak başlık (mil Z=1.2'de)
for sy in (-1, 1):
    box('catal', size=(0.05, 0.016, 0.11), loc=(0, sy * 0.108, 1.145), material=pirinc, bevel=0.005)
    cyl('catal_baslik', r=0.032, h=0.018, loc=(0, sy * 0.108, 1.2), rot=(90, 0, 0), sides=18, material=pirinc)
    cyl('catal_cap', r=0.016, h=0.008, loc=(0, sy * 0.119, 1.2), rot=(90, 0, 0), sides=12, material=demir, smooth=False)
box('catal_kopru', size=(0.05, 0.234, 0.022), loc=(0, 0, HUB + 0.14), material=pirinc, bevel=0.006)
# vida kelepçesi (kafanın yanında) ve boyunduruk
for sx in (1,):
    cyl('kelepce_mil', r=0.007, h=0.07, loc=(0.075, 0, HUB + 0.0), rot=(0, 90, 0), sides=8, material=pirinc)
    sphere('kelepce_top', r=0.017, loc=(0.115, 0, HUB), material=maun, segs=12, rings=8)
finish(budget=2500)

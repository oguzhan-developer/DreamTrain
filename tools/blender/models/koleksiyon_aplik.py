# Duvar aplik lambası: pirinç oval arka plaka, kıvrık kol, kadeh ve sıcak ışıklı gövde. Orijin: duvar yüzü (X=0), duvar +X, lamba -X'e çıkar; yükseklik Z=0 lamba merkezi.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel
dtmodel.PREVIEW_DIR_VEC = (-1.0, -1.0, 0.4)
reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
isik_m = mat('isik', '#ffe2a8', rough=0.4, emit='#ffd48a', emit_strength=4)
krem = mat('krem', '#f4e6c4', rough=0.8)

def x_axis(o):
    """Z eksenli lathe parçasını -X yönüne yatırır, konumu da döndürür."""
    l = o.location.copy()
    o.location = (-l.z, l.y, l.x) if False else (l.x, l.y, l.z)
    return o

# arka plaka: oval (elips ölçekli disk) + çerçeve
bp = cyl('plaka', r=0.065, h=0.014, loc=(-0.007, 0, 0), rot=(0, 90, 0), sides=32, material=pirinc, bevel=0.003)
bp.scale = (1, 0.7, 1.55); dtmodel._select(bp); bpy.ops.object.transform_apply(scale=True)
cyl('rozet', r=0.03, h=0.012, loc=(-0.018, 0, -0.03), rot=(0, 90, 0), sides=20, material=pirinc)
# kıvrık kol (S): tube_path
arm = [(-0.02, 0, 0.0), (-0.07, 0, 0.0), (-0.12, 0, 0.012), (-0.17, 0, 0.04), (-0.19, 0, 0.075)]
tube_path('kol', arm, r=0.008, material=pirinc, sides=8)
sphere('kol_top', r=0.014, loc=(-0.07, 0, 0.0), material=pirinc, segs=10, rings=6)
# kadeh (yukarı bakan çanak) + ışıklı küre abajur
ex, ey, ez = arm[-1]
lathe('kadeh', [(0.0, ez - 0.01), (0.018, ez - 0.01), (0.012, ez + 0.01), (0.03, ez + 0.03), (0.045, ez + 0.05), (0.0, ez + 0.05)],
      loc=(ex, 0, 0), sides=24, material=pirinc, cap=False)
lathe('isik_govde', [(0.0, ez + 0.02), (0.032, ez + 0.03), (0.04, ez + 0.07), (0.034, ez + 0.115), (0.016, ez + 0.14), (0.0, ez + 0.145)],
      loc=(ex, 0, 0), sides=24, material=isik_m)
lathe('baslik', [(0.016, ez + 0.138), (0.022, ez + 0.145), (0.012, ez + 0.155), (0.0, ez + 0.155)], loc=(ex, 0, 0), sides=16, material=pirinc)
# aşağı sarkan kadeh pirinç damlası
sphere('damla', r=0.012, loc=(ex, 0, ez - 0.02), material=pirinc, segs=10, rings=6)
finish(budget=2000)

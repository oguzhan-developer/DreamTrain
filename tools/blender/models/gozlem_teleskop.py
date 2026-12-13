# Pirinç teleskop (oyundaki etkileşimli tüp). Orijin: tüpün ortası; göz merceği Blender -Y (three +Z), objektif Blender +Y (three -Z).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel
dtmodel.PREVIEW_DIR_VEC = (1.0, 1.1, 0.5)

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
bakir = mat('bakir', '#b5702e', metal=0.75, rough=0.4)
deri = mat('deri', '#4a2e1a', rough=0.7)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.3)

def along_y(o):
    """Z eksenli parçayı Y eksenine yatırır (z -> +y)."""
    l = o.location.copy()
    o.location = (l.x, l.z, -l.y)
    o.rotation_euler = (math.radians(-90), 0, 0)
    dtmodel._select(o)
    bpy.ops.object.transform_apply(rotation=True)
    return o

# ana gövde (z: -0.50 göz ucu ... +0.45 objektif)
along_y(lathe('tup', [(0.0, -0.50), (0.016, -0.50), (0.024, -0.48), (0.036, -0.45), (0.038, -0.40), (0.044, -0.38),
                      (0.044, -0.12), (0.05, -0.10), (0.05, 0.10), (0.056, 0.12), (0.056, 0.26), (0.07, 0.34),
                      (0.075, 0.45), (0.067, 0.45), (0.067, 0.40), (0.0, 0.40)], sides=28, material=pirinc))
# derili sargı (orta tüp) ve pirinç halkalar
along_y(lathe('deri_sargi', [(0.0, -0.08), (0.0515, -0.08), (0.0525, 0.10), (0.0515, 0.10), (0.0, 0.10)], sides=28, material=deri, cap=False))
for z in (-0.12, -0.09, 0.10, 0.12, 0.27, 0.43, -0.39, -0.43):
    r = 0.07 if z > 0.4 else (0.058 if z > 0.2 else (0.052 if z > 0 else 0.045))
    along_y(cyl('halka', r=r + 0.004, h=0.014, loc=(0, 0, z), sides=28, material=pirinc, smooth=False))
# objektif camı yuvası: koyu mercek
along_y(lathe('mercek', [(0.0, 0.40), (0.066, 0.40), (0.066, 0.41), (0.05, 0.428), (0.0, 0.436)], sides=28, material=demir))
# göz merceği: kauçuk göz kabı
along_y(lathe('goz_kabi', [(0.0, -0.545), (0.022, -0.545), (0.03, -0.53), (0.034, -0.5), (0.0, -0.5)], sides=20, material=deri))
# odak topuzu (yan) ve vida
along_y(cyl('odak_mil', r=0.007, h=0.1, loc=(0.0, 0.0, -0.25), rot=(0, 90, 0), sides=10, material=pirinc))
for sx in (-1, 1):
    along_y(cyl('odak_topuz', r=0.028, h=0.022, loc=(sx * 0.06, 0.0, -0.25), rot=(0, 90, 0), sides=16, material=pirinc))
# arayıcı dürbün (üstte)
along_y(lathe('arayici', [(0.0, -0.22), (0.014, -0.22), (0.018, -0.20), (0.018, 0.12), (0.028, 0.15), (0.028, 0.20), (0.0, 0.20)],
              loc=(0, -0.085, 0), sides=14, material=bakir))
for z in (-0.12, 0.08):
    box('kopru', size=(0.012, 0.012, 0.04), loc=(0, z, 0.062), material=pirinc, bevel=0.002)
# yükseklik ekseni: kelepçe + mil (çatalın içinden geçer)
cyl('mil', r=0.012, h=0.19, loc=(0, 0, 0), rot=(0, 90, 0), sides=14, material=pirinc)
for sy in (-1, 1):
    cyl('mil_basi', r=0.022, h=0.012, loc=(sy * 0.095, 0, 0), rot=(0, 90, 0), sides=14, material=pirinc, smooth=False)
finish(budget=3000)

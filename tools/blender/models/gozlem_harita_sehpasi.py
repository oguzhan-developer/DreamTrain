# Eğimli harita sehpası: kemerli ahşap ayaklar, eğik krem harita yüzeyi (pusula gülü, enlem çizgileri), pirinç çerçeve ve kalem oluğu, pusula.
# Orijin: zemin merkezi; harita yüzeyi uzun kenarı Blender Y boyunca (three Z), yüksek kenarı +X.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (-1.0, -1.1, 0.8)

reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
krem = mat('krem', '#f4e6c4', rough=0.85)
mavi = mat('harita_mavi', '#5d7fa0', rough=0.9)
bordo = mat('kadife', '#8a2a3a', rough=0.85)

W, D = 0.9, 0.62        # uzun kenar (Y), eğim yönü (X)
TILT = math.radians(18)
ZH = 0.95               # merkezin yüksekliği

def tilt_pt(u, v, h=0.0):
    """Yüzey koordinatı (u: Y boyunca, v: X boyunca) -> dünya. Yüksek kenar +X."""
    c, s = math.cos(TILT), math.sin(TILT)
    return (v * c - h * s, u, ZH + v * s + h * c)

# gövde: yüzey plakası (kenar pahlı), tabla altı çerçeve
def slab(name, w, d, th, material, bevel, off=0.0):
    o = box(name, size=(d, w, th), loc=(0, 0, 0), material=material, bevel=bevel)
    o.rotation_euler = (0, -TILT, 0)
    dtmodel._select(o)
    bpy.ops.object.transform_apply(rotation=True)
    o.location = tilt_pt(0, 0, off)
    return o

slab('tabla', W + 0.1, D + 0.1, 0.05, maun, 0.012)
slab('harita', W, D, 0.006, krem, 0.0, off=0.03)
slab('harita_alt', W - 0.02, 0.012, 0.007, mavi, 0.0, off=0.032)
# pirinç çerçeve: dört kenar (tube_path ile ince yuvarlak çubuk)
cp = [(-W / 2 - 0.045, -D / 2 - 0.045), (W / 2 + 0.045, -D / 2 - 0.045), (W / 2 + 0.045, D / 2 + 0.045), (-W / 2 - 0.045, D / 2 + 0.045)]
tube_path('cerceve', [tilt_pt(u, v, 0.03) for (u, v) in cp], r=0.007, material=pirinc, closed=True, sides=8)
# harita çizgileri: enlem/boylam çıtaları (ince pirinç değil, mavi)
for k in range(-2, 3):
    tube_path('enlem', [tilt_pt(-W / 2 + 0.03, k * 0.11, 0.0345), tilt_pt(W / 2 - 0.03, k * 0.11, 0.0345)], r=0.0014, material=mavi, sides=4)
for k in range(-3, 4):
    tube_path('boylam', [tilt_pt(k * 0.12, -D / 2 + 0.03, 0.0345), tilt_pt(k * 0.12, D / 2 - 0.03, 0.0345)], r=0.0014, material=mavi, sides=4)
# pusula gülü: üç halka + 8 uçlu yıldız
cx, cy, cz = tilt_pt(0.18, 0.0, 0.034)
for r, rr in ((0.1, 0.0035), (0.075, 0.002)):
    pts = [tilt_pt(0.18 + r * math.cos(2 * math.pi * i / 40), r * math.sin(2 * math.pi * i / 40), 0.0348) for i in range(40)]
    tube_path('pusula_halka', pts, r=rr, material=pirinc if r > 0.08 else mavi, closed=True, sides=6)
for i in range(8):
    a = math.pi / 4 * i
    rl = 0.11 if i % 2 == 0 else 0.07
    p0 = tilt_pt(0.18 + 0.012 * math.cos(a + 0.4), 0.012 * math.sin(a + 0.4), 0.035)
    p1 = tilt_pt(0.18 + rl * math.cos(a), rl * math.sin(a), 0.035)
    p2 = tilt_pt(0.18 + 0.012 * math.cos(a - 0.4), 0.012 * math.sin(a - 0.4), 0.035)
    tube_path('yildiz', [p0, p1, p2], r=0.003, material=bordo if i % 2 == 0 else mavi, sides=4)
# alt kenarda kalem oluğu + pirinç ray (alçak kenar -X)
cyl_l = tilt_pt(0, -D / 2 - 0.06, 0.02)
o = box('kalem_olugu', size=(0.03, W + 0.1, 0.03), loc=(0, 0, 0), material=ahsap, bevel=0.008)
o.rotation_euler = (0, -TILT, 0); dtmodel._select(o); bpy.ops.object.transform_apply(rotation=True); o.location = tilt_pt(0, -D / 2 - 0.065, 0.02)
for i, y in enumerate((-0.25, -0.15, 0.1, 0.22)):
    p = tilt_pt(y, -D / 2 - 0.065, 0.04)
    c = cyl('kalem', r=0.006, h=0.13, loc=p, rot=(90, 0, 0), sides=8, material=pirinc if i % 2 else bordo)
    c.rotation_euler = (math.radians(90), 0, 0)
# pusula (küçük pirinç kapaklı) tablanın köşesinde
pc = tilt_pt(-0.31, 0.18, 0.045)
lathe('pusula', [(0.0, 0.0), (0.04, 0.0), (0.042, 0.01), (0.036, 0.02), (0.0, 0.022)], loc=pc, sides=20, material=pirinc)
lathe('pusula_kadran', [(0.0, 0.0215), (0.032, 0.0205), (0.032, 0.0225), (0.0, 0.0225)], loc=pc, sides=20, material=krem, smooth=False)

# bacaklar: ön (alçak, -X) ve arka (yüksek, +X) çiftleri, alt kasnak, pirinç ayak başlıkları
for sy in (-1, 1):
    for sx, top in ((-1, 0.80), (1, 1.0)):
        x = sx * 0.25
        lathe('bacak', [(0.0, 0.0), (0.028, 0.0), (0.034, 0.03), (0.026, 0.05), (0.03, 0.12), (0.034, 0.34), (0.026, 0.38), (0.03, 0.45), (0.034, 0.6),
                        (0.03, 0.68), (0.036, 0.72), (0.026, 0.76), (0.0, top)], loc=(x, sy * 0.36, 0.0), sides=14, material=ahsap)
        cyl('bacak_pirinc', r=0.037, h=0.012, loc=(x, sy * 0.36, 0.045), sides=14, material=pirinc, smooth=False)
for sx in (-1, 1):
    box('alt_cita', size=(0.04, 0.72, 0.045), loc=(sx * 0.25, 0, 0.24), material=ahsap, bevel=0.01)
box('orta_cita', size=(0.5, 0.04, 0.045), loc=(0, 0.36, 0.24), material=ahsap, bevel=0.01)
box('orta_cita', size=(0.5, 0.04, 0.045), loc=(0, -0.36, 0.24), material=ahsap, bevel=0.01)
finish(budget=4500)

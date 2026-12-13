# Lokomotif tekerleği: orijin göbek merkezi, X ekseni dingil, krank pimi +Z (three +Y). Materyaller: wheel (demir), trim.
# Bu betikte koordinatlar doğrudan Blender'dadır (X dingil, Z yukarı).
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import math, dtmodel, dtcommon
from dtcommon import *
from dtmodel import extrude_poly

R, SPOKES, MAJ = 0.82, 10, 36
dtmodel.PREVIEW_DIR_VEC = (1.6, -0.6, 0.5)
reset()
wheel = mat('wheel', '#3a3640', metal=0.7, rough=0.4)
trim = mat('trim', '#e8c76a', metal=0.9, rough=0.25)

add(wheel, torus('bandaj', R=R * 0.94, r=0.1, loc=(0, 0, 0), rot=(0, 90, 0), material=wheel, major=MAJ, minor=5))
add(trim, torus('jant', R=R * 0.96, r=0.05, loc=(0.1, 0, 0), rot=(0, 90, 0), material=trim, major=MAJ, minor=5))
add(wheel, cyl('web', r=R * 0.88, h=0.05, loc=(-0.06, 0, 0), rot=(0, 90, 0), sides=MAJ, material=wheel))
add(wheel, cyl('gobek', r=R * 0.22, h=0.3, loc=(0.02, 0, 0), rot=(0, 90, 0), sides=16, material=wheel, bevel=0.01))
add(trim, cyl('gobek_kapak', r=R * 0.13, h=0.34, loc=(0.02, 0, 0), rot=(0, 90, 0), sides=12, material=trim))
for i in range(SPOKES):
    ar = 2 * math.pi * i / SPOKES
    add(wheel, box('kol', size=(0.07, 0.1, R * 0.74), loc=(0.04, -math.sin(ar) * R * 0.5, math.cos(ar) * R * 0.5),
                   rot=(math.degrees(ar), 0, 0), material=wheel))
poly = []
for k in range(9):
    t = math.radians(-50 + 100 * k / 8)
    poly.append((R * 0.85 * math.cos(t), R * 0.85 * math.sin(t)))
for k in range(8, -1, -1):
    t = math.radians(-50 + 100 * k / 8)
    poly.append((R * 0.28 * math.cos(t), R * 0.28 * math.sin(t)))
cw = extrude_poly('karsi_agirlik', poly, 0.0, 0.1, material=wheel)
cw.rotation_euler = (0, math.radians(90), 0)   # yerel x -> -Z, yerel z -> +X
cw.location = (0.04, 0, 0)
add(wheel, cw)
add(trim, cyl('pim', r=0.08, h=0.22, loc=(0.2, 0, R * 0.5), rot=(0, 90, 0), sides=12, material=trim, bevel=0.008))
add(trim, torus('pim_bilezik', R=0.1, r=0.025, loc=(0.18, 0, R * 0.5), rot=(0, 90, 0), material=trim, major=12, minor=4))
low_bevels(1)
join_all('tekerlek_')
finish(budget=2000)

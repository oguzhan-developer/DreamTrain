# Dış pencere çerçevesi (1.6 m x 1.5 m açıklık). Orijin: açıklığın merkezi, dış kaplama yüzeyinde; dışarı = +X (oyunda yan duvarın dışı).
# Sağ yan için Y ekseni etrafında 180° çevrilir. Kabindeki 1.8 m'lik pencere için oyunda z ölçeği 1.125 uygulanır.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
celik = mat('celik', '#3a3a44', metal=0.6, rough=0.45)

A, B = 0.80, 0.75   # açıklık yarı genişlik / yarı yükseklik


def ring(name, path_a, path_b, prof, material, per_corner=3, r=0.07):
    """prof: [(u, v)] u = açıklıktan dışa uzaklık, v = x yüksekliği (dışa)."""
    pts = rrect_path(path_a, path_b, r, per_corner)
    rings = []
    for (y, z, ny, nz) in pts:
        rings.append([(v, y + ny * u, z + nz * u) for (u, v) in prof])
    return sweep_loop(name, rings, material)


# iç lüle (kaplama kenarını gizler) + pirinç dudak
lip = [(0.0, -0.05), (0.0, 0.034), (0.012, 0.042), (0.038, 0.042), (0.05, 0.03), (0.05, -0.05)]
ring('pervaz', A, B, lip, pirinc, per_corner=3, r=0.06)
# koyu dış çerçeve (iki kademeli)
frame = [(0.05, 0.0), (0.05, 0.026), (0.062, 0.034), (0.092, 0.034), (0.104, 0.02), (0.104, 0.0)]
ring('cerceve', A, B, frame, demir, per_corner=3, r=0.06)
# denizlik (alt) ve yağmurluk saçak (üst)
yb = 0.95
xz_extrude('denizlik', [(-0.01, -0.80), (0.13, -0.835), (0.14, -0.87), (0.14, -0.885), (-0.01, -0.885)], -yb, yb, demir)
xz_extrude('sacak', [(-0.01, 0.84), (0.14, 0.855), (0.145, 0.885), (0.03, 0.915), (-0.01, 0.915)], -yb, yb, demir)
# saçak desteği (iki ucunda küçük pirinç konsol) ve denizlik alt damlalığı
for sy in (-1, 1):
    xz_extrude('konsol', [(0.0, 0.84), (0.13, 0.855), (0.0, 0.75)], sy * 0.84 - 0.018, sy * 0.84 + 0.018, pirinc)
    xz_extrude('konsol', [(0.0, -0.885), (0.13, -0.87), (0.0, -0.80)], sy * 0.84 - 0.018, sy * 0.84 + 0.018, pirinc)
# perçinler (dış çerçeve üstünde)
rv = []
for y in (-0.6, -0.3, 0.0, 0.3, 0.6):
    rv.append(((0.036, y, 0.84 - 0.0), (1, 0, 0)))
    rv.append(((0.036, y, -0.84 + 0.0), (1, 0, 0)))
rv += [((0.036, sy * 0.85, sz * 0.4), (1, 0, 0)) for sy in (-1, 1) for sz in (-1, 0, 1)]
rivets('percin', rv, pirinc, r=0.014, h=0.01, n=5)
# pirinç: sadece 'pervaz', 'konsol', 'percin'; kalan demir/celik. Materyaller nesne başına atanmış durumda.
objs = {m: [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] == m]
        for m in (pirinc, demir)}

side_render([('on', (1.8, -2.6, 0.4), (0.0, 0.0, 0.0), 36),
             ('yan', (3.0, -0.6, 0.5), (0.0, 0.0, 0.0), 40)],
            [((3.0, -3.0, 3.5), (0.0, 0.0, 0.0), 1400, 3.0), ((-2.0, 2.5, 2.5), (0, 0, 0), 500, 3.0),
             ((3.0, 1.5, 0.5), (0, 0, 0), 300, 2.0)])
set_bevel_segments(1)
join_groups(objs, 'pencere_')
finish(budget=600)

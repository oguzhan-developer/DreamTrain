# Elde taşınan sandviç: tabak üstünde iki üçgen dilim (ekmek, marul, peynir, domates), kürdan. Eski koordinat: tabak y=-0.07.
# Orijin: eldeki duruş noktası. Beklenen three.js bbox: x ±0.10, y -0.0765..-0.002, z ±0.10.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['domates'] = mat('domates', '#d83a2a', rough=0.35)
prev((0, -0.045, 0), 0.22)
tlathe('krem', 'tabak', [(0.0, -0.0765), (0.05, -0.0765), (0.088, -0.0725), (0.1, -0.065), (0.098, -0.0635), (0.088, -0.0655), (0.05, -0.069), (0.0, -0.069)], sides=32)
tlathe('pirinc', 'tabak_yaldiz', [(0.098, -0.0635), (0.1, -0.065), (0.1005, -0.0648), (0.0985, -0.063)], sides=32, cap=False)
def dilim(cx, cz, rot, k):
    # üçgen prizma dilim: alt ekmek, marul, peynir, domates, üst ekmek (üçgen tabanlı, ucu dışa)
    tri = [(-0.05, -0.03), (0.05, -0.03), (0.0, 0.055)]
    def lay(mn, nm, y0, y1, ins=0.0, bevel=0):
        pts = []
        for (x, z) in tri:
            l = math.hypot(x, z) or 1
            pts.append((x - x * ins / l, z - z * ins / l))
        c, s = math.cos(rot), math.sin(rot)
        pp = [(cx + x * c - z * s, -(cz + x * s + z * c)) for (x, z) in pts]
        # Blender XY (x, -z) çokgeni; dönüşü saat yönü tersine çevir
        o = extrude_poly(nm, [(x, y) for (x, y) in pp], y0, y1, material=M[mn], bevel=bevel)
        add(o)
    base = -0.0695
    lay('ekmek', 'ekmek_alt', base, base + 0.016, 0.0, 0.004)
    lay('marul', 'marul', base + 0.016, base + 0.021, -0.006, 0.0)
    lay('peynir', 'peynir', base + 0.021, base + 0.027, 0.004, 0.0)
    lay('domates', 'domates', base + 0.027, base + 0.031, 0.008, 0.0)
    lay('ekmek', 'ekmek_ust', base + 0.031, base + 0.047, 0.0, 0.004)
dilim(0.0, 0.035, 0.0, 0)
dilim(0.0, -0.035, 3.14159, 1)
# kürdan
tcyl('ahsap', 'kurdan', (0.0, -0.0385, 0.07), 0.003, 0.09, r=(0.0, 0, 0.12), sides=6)
tsph('kirmizi' if 'kirmizi' in M else 'kadife', 'kurdan_uc', (0.008, -0.0, 0.07), 0.012, segs=8, rings=4)
fin(1000)

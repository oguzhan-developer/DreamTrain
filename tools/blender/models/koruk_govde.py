# Vagonlar arası körük gövdesi: akordeon kıvrımlı üst kubbe, alt önlük, kıvrımlı köşe dikmeleri, pirinç bilezikler, tavan ve zemin plakası.
# Orijin: iki vagon arası boşluğun orta noktası, ray üstü. Boşluk 1.3 m (Blender Y ±0.65). Yan kapı kanatları kodla ayrı eklenir.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from vagon_yardim import *

reset()
kaucuk = mat('kaucuk', '#1e1a1c', rough=0.9)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
celik = mat('celik', '#3a3a44', metal=0.6, rough=0.45)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
G = {kaucuk: [], demir: [], celik: [], pirinc: []}


def add(m, o):
    G[m].append(o)
    return o


F = 1.05
GP = 1.3
HALF = GP / 2
DH = 0.55
SX = DH + 0.04   # dikme x
PZ = HALF - 0.06  # dikme y (Blender)

# ---------------------------------------------------------------- Üst akordeon kubbesi (7 kıvrım, kalın kabuk)
N = 7
ys = []
for i in range(N):
    ys += [-HALF + 0.03 + (GP - 0.06) * (i + 0.0) / N, -HALF + 0.03 + (GP - 0.06) * (i + 0.5) / N]
ys.append(HALF - 0.03)


def arc(rx, rz, zc, n=7):
    out = []
    for k in range(n):
        t = math.radians(-100 + 200 * k / (n - 1))  # soldan sağa, tepeden geçer (0° = üst)
        out.append((rx * math.sin(t), zc + rz * math.cos(t)))
    return out


rings = []
for idx, y in enumerate(ys):
    fold = 0.05 if idx % 2 == 0 else 0.0
    outer = arc(0.64 + fold, 0.30 + fold, F + 2.16)
    inner = arc(0.61 + fold, 0.27 + fold, F + 2.16)
    ring = [(x, y, z) for x, z in outer] + [(x, y, z) for x, z in reversed(inner)]
    rings.append(ring)
add(kaucuk, sweep('kubbe', rings, kaucuk, smooth=False, closed=True))
# kubbe uçlarında pirinç çerçeve halkaları (vagon yüzüne yaslanan)
for sy in (-1, 1):
    pts = arc(0.66, 0.32, F + 2.16, 9)
    add(pirinc, tube_path('kubbe_cerceve', [(x, sy * (HALF - 0.012), z) for x, z in pts], r=0.016, sides=6, material=pirinc))

# ---------------------------------------------------------------- Alt önlük (zeminin altında kıvrımlı kauçuk, tamponları kapatmaz)
rings = []
for idx, y in enumerate(ys):
    fold = 0.04 if idx % 2 == 0 else 0.0
    ring = [(-0.68 - fold, y, F - 0.03), (-0.62 - fold, y, F - 0.17 - fold), (0.62 + fold, y, F - 0.17 - fold),
            (0.68 + fold, y, F - 0.03), (0.66 + fold, y, F - 0.02), (0.60, y, F - 0.14), (-0.60, y, F - 0.14), (-0.66 - fold, y, F - 0.02)]
    rings.append(ring)
add(kaucuk, sweep('onluk', rings, kaucuk, smooth=False, closed=True))

# ---------------------------------------------------------------- Tavan ve zemin plakaları
add(kaucuk, box('tavan', size=(2 * DH + 0.16, GP + 0.1, 0.08), loc=(0, 0, F + 2.22), material=kaucuk, bevel=0.008))
add(demir, box('zemin', size=(2 * DH + 0.16, GP + 0.1, 0.08), loc=(0, 0, F - 0.06), material=demir, bevel=0.008))
for k in range(-5, 6):
    add(celik, box('zemin_cita', size=(2 * DH + 0.04, 0.025, 0.01), loc=(0, k * 0.11, F - 0.016), material=celik))

# ---------------------------------------------------------------- Köşe dikmeleri: dikey akordeon (sekizgen kesit, kıvrımlı) + pirinç bilezik
HEIGHT0, HEIGHT1 = F - 0.0, F + 2.2
M = 8
for sx in (-1, 1):
    for sy in (-1, 1):
        cx, cy = sx * SX, sy * PZ
        rings = []
        for i in range(2 * M + 1):
            z = HEIGHT0 + 0.04 + (HEIGHT1 - HEIGHT0 - 0.08) * i / (2 * M)
            r = 0.05 if i % 2 == 0 else 0.036
            ring = [(cx + r * math.cos(math.radians(22.5 + 45 * s)), cy + r * math.sin(math.radians(22.5 + 45 * s)), z)
                    for s in range(8)]
            rings.append(ring)
        add(kaucuk, sweep('dikme', rings, kaucuk, smooth=False, closed=True))
        for z in (F + 0.03, F + 2.17):
            add(pirinc, cyl('dikme_bilezik', r=0.058, h=0.05, loc=(cx, cy, z), sides=12, material=pirinc))
    # üst/alt pirinç kuşaklar (iki dikmeyi birleştirir)
    add(pirinc, box('kusak_ust', size=(0.08, GP - 0.04, 0.04), loc=(sx * SX, 0, F + 2.18), material=pirinc, bevel=0.004))
    add(pirinc, box('kusak_alt', size=(0.08, GP - 0.04, 0.04), loc=(sx * SX, 0, F + 0.02), material=pirinc, bevel=0.004))

side_render([('yan', (3.4, -1.6, 1.9), (0.0, 0.0, 1.5), 34),
             ('ust', (1.0, -3.4, 3.6), (0.0, 0.0, 1.5), 36)],
            [((2.5, -3.0, 4.5), (0.0, 0.0, 1.5), 1800, 3.0), ((-2.0, 2.5, 3.5), (0, 0, 1.5), 700, 3.0),
             ((3.0, 1.0, 1.5), (0.5, 0, 1.5), 400, 2.0)])
set_bevel_segments(1)
join_groups(G, 'koruk_')
finish(budget=2500)

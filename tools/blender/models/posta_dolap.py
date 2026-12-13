# Posta vagonu ahşap ayırma dolabı: 10 sütun x 3 sıra mektup gözü (pigeonhole), pirinç etiket plakaları, mektuplar, mühürler, tezgâh tablası.
# Orijin: zemin merkezi; önü +X; uzun eksen Y (5.0 m). Yükseklik 0.9 m.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, random

dtmodel.PREVIEW_DIR_VEC = (1.2, -0.9, 0.7)
reset()
random.seed(7)
koyu = mat('ahsap', '#4a2e1a', rough=0.5)
maun = mat('maun', '#7a3f22', rough=0.45)
ic = mat('ahsap_ic', '#2e1c10', rough=0.7)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
krem = mat('krem', '#f4e6c4', rough=0.85)
zarf2 = mat('zarf_kahve', '#c9a872', rough=0.85)
zarf3 = mat('zarf_mavi', '#aebfcf', rough=0.85)
muhur = mat('muhur_kirmizi', '#c02a2a', rough=0.4)

L, D = 5.0, 0.5
N = 10
ZB, ZT = 0.10, 0.84       # göz bölgesi alt/üst
ROWS = 3


def B(name, size, loc, m, bevel=0.004, seg=1, smooth=True):
    o = box(name, size=size, loc=loc, material=m, bevel=bevel, smooth=smooth)
    if bevel:
        o.modifiers['bevel'].segments = seg
    return o


# kaide + gövde
B('kaide', (D - 0.04, L, ZB), (0, 0, ZB / 2), koyu, bevel=0.006)
B('kaide_pirinc', (0.006, L - 0.02, 0.012), (D / 2 - 0.02 + 0.004, 0, 0.075), pirinc, bevel=0, smooth=False)
B('arka_panel', (0.02, L, ZT - ZB), (-D / 2 + 0.01, 0, (ZT + ZB) / 2), ic, bevel=0)
for sy in (-1, 1):
    B('yan_panel', (D, 0.03, ZT - ZB + 0.04), (0, sy * (L / 2 - 0.015), (ZT + ZB) / 2), maun, bevel=0.006)
# yatay raflar (sıra arası) ve dikey bölmeler
levels = [ZB + (ZT - ZB) * k / ROWS for k in range(ROWS + 1)]
for k, z in enumerate(levels):
    B('raf', (D - 0.02, L - 0.04, 0.022), (0.0, 0, z), maun, bevel=0.004)
    if k:
        B('raf_pirinc', (0.004, L - 0.06, 0.006), (D / 2 - 0.006, 0, z - 0.016 + 0.0), pirinc, bevel=0, smooth=False)
col_w = (L - 0.06) / N
for i in range(1, N):
    y = -L / 2 + 0.03 + i * col_w
    B('bolme', (D - 0.03, 0.016, ZT - ZB - 0.02), (0.0, y, (ZT + ZB) / 2), maun, bevel=0.003)

# göz içleri: mektup destesi, mühür, pirinç etiket
for i in range(N):
    yc = -L / 2 + 0.03 + (i + 0.5) * col_w
    for r in range(ROWS):
        zb = levels[r] + 0.011
        zh = levels[r + 1] - levels[r] - 0.022
        # etiket plakası (rafın ön kenarında)
        B('etiket', (0.004, 0.09, 0.028), (D / 2 - 0.004 + 0.0, yc, levels[r] + 0.039), pirinc, bevel=0, smooth=False)
        roll = random.random()
        if roll < 0.7:
            n = random.randint(1, 3)
            for j in range(n):
                m = random.choice((krem, krem, zarf2, zarf3))
                th = random.uniform(0.012, 0.02)
                yy = yc + random.uniform(-0.12, 0.12)
                h = random.uniform(0.11, 0.17)
                B('mektup', (0.2, th, h), (0.03, yy, zb + h / 2), m, bevel=0, smooth=False)
                if random.random() < 0.35:
                    cyl('muhur', r=0.012, h=0.003, loc=(0.03 + 0.101, yy, zb + h * 0.55), rot=(0, 90, 0), sides=10, material=muhur, smooth=False)
        elif roll < 0.85:
            # yatık mektup yığını
            for j in range(random.randint(2, 4)):
                B('mektup_yatik', (0.2, 0.14, 0.012), (0.03, yc, zb + 0.006 + j * 0.013), random.choice((krem, zarf2)), bevel=0, smooth=False)

# tezgâh tablası + pirinç kenar + üst süpürgelik
B('tabla', (D + 0.1, L + 0.04, 0.04), (0.04, 0, 0.862), maun, bevel=0.012, seg=2)
B('tabla_burun', (0.008, L + 0.04, 0.018), (D / 2 + 0.09, 0, 0.862), pirinc, bevel=0, smooth=False)
for sy in (-1, 1):
    B('tabla_yan', (D + 0.1, 0.008, 0.018), (0.04, sy * (L / 2 + 0.02), 0.862), pirinc, bevel=0, smooth=False)

finish(budget=9000)

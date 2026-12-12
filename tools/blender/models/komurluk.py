# Kömürlük: ahşap kalaslı, dökme demir köşebentli açık kömür sandığı; +X yüzde pirinç tabela çerçevesi ve sürgülü kömür kapağı.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (1.1, -1.0, 0.8)  # önizleme +X (koridor) yüzünden baksın

reset()
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
ahsap1 = mat('ahsap', '#4a2e1a', rough=0.85)
ahsap2 = mat('ahsap_koyu', '#3b2314', rough=0.85)
gri = mat('gri_celik', '#8a8f99', metal=0.7, rough=0.4)

HX, HY, H = 0.4, 0.45, 0.8   # yarı ölçüler


def rivet(loc, r=0.0075, m=pirinc):
    return sphere('percin', r=r, loc=loc, material=m, segs=6, rings=3, scale=(1, 1, 0.8))


# ---- İç çekirdek + iç taban (Z 0.72)
box('cekirdek', size=(0.72, 0.82, 0.72), loc=(0, 0, 0.36), material=demir)
box('ic_taban', size=(0.72, 0.82, 0.01), loc=(0, 0, 0.715), material=demir, smooth=False)

# ---- Köşe dikmeleri (dökme demir)
for sx in (-1, 1):
    for sy in (-1, 1):
        box('dikme', size=(0.06, 0.06, H), loc=(sx * 0.37, sy * 0.42, H / 2), material=demir, bevel=0.006)

# ---- Kalaslar: her yüzde 4 sıra
rows = 4
rh = H / rows
for i in range(rows):
    z = rh * i + rh / 2
    m = ahsap1 if i % 2 == 0 else ahsap2
    m2 = ahsap2 if i % 2 == 0 else ahsap1
    for sx in (-1, 1):
        box('kalas_x', size=(0.04, 0.78, rh - 0.008), loc=(sx * 0.38, 0, z), material=m if sx > 0 else m2, bevel=0.004)
    for sy in (-1, 1):
        box('kalas_y', size=(0.68, 0.04, rh - 0.008), loc=(0, sy * 0.43, z), material=m2 if sy > 0 else m, bevel=0.004)

# ---- Köşe plakaları (alt ve üst, her iki yüzde) + perçin
for z in (0.09, 0.71):
    for sx in (-1, 1):
        for sy in (-1, 1):
            box('kose_x', size=(0.008, 0.13, 0.13), loc=(sx * 0.404, sy * 0.375, z), material=demir, bevel=0.004)
            box('kose_y', size=(0.13, 0.008, 0.13), loc=(sx * 0.335, sy * 0.454, z), material=demir, bevel=0.004)
            rivet((sx * 0.41, sy * 0.35, z + 0.04), 0.0075, pirinc)
            rivet((sx * 0.41, sy * 0.35, z - 0.04), 0.0075, pirinc)
            rivet((sx * 0.31, sy * 0.46, z), 0.0075, pirinc)

# ---- Dikey demir şeritler (-X ve ±Y yüzleri)
for sy in (-1, 1):
    for x in (-0.15, 0.15):
        box('serit', size=(0.045, 0.008, H - 0.04), loc=(x, sy * 0.454, H / 2), material=demir, bevel=0.003)
for y in (-0.2, 0.2):
    box('serit', size=(0.008, 0.045, H - 0.04), loc=(-0.404, y, H / 2), material=demir, bevel=0.003)
    for z in (0.2, 0.4, 0.6):
        rivet((-0.409, y, z), 0.007)

# ---- Üst kenar: pirinç çerçeve (Z 0.8..0.85) + köşe demir başlıkları
box('kenar_x', size=(0.06, 0.9, 0.05), loc=(0.37, 0, 0.825), material=pirinc, bevel=0.005)
box('kenar_x', size=(0.06, 0.9, 0.05), loc=(-0.37, 0, 0.825), material=pirinc, bevel=0.005)
box('kenar_y', size=(0.68, 0.06, 0.05), loc=(0, 0.42, 0.825), material=pirinc, bevel=0.005)
box('kenar_y', size=(0.68, 0.06, 0.05), loc=(0, -0.42, 0.825), material=pirinc, bevel=0.005)
for sx in (-1, 1):
    for sy in (-1, 1):
        box('kenar_bas', size=(0.075, 0.075, 0.062), loc=(sx * 0.3625, sy * 0.4125, 0.831), material=demir, bevel=0.007)
        rivet((sx * 0.3625, sy * 0.4125, 0.864), 0.009, pirinc)

# ---- +X yüzü: tabela çerçevesi (Z 0.52..0.70) ve kömür kapağı (Z 0.06..0.40)
fx = 0.4
tz0, tz1, tw = 0.52, 0.70, 0.56
tc = (tz0 + tz1) / 2
bx = 0.022
box('tabela_zemin', size=(0.006, tw - 0.03, tz1 - tz0 - 0.03), loc=(fx + 0.003, 0, tc), material=demir, smooth=False)
box('tabela_ust', size=(0.02, tw, bx), loc=(fx + 0.01, 0, tz1 - bx / 2), material=pirinc, bevel=0.004)
box('tabela_alt', size=(0.02, tw, bx), loc=(fx + 0.01, 0, tz0 + bx / 2), material=pirinc, bevel=0.004)
for sy in (-1, 1):
    box('tabela_yan', size=(0.02, bx, tz1 - tz0 - 2 * bx), loc=(fx + 0.01, sy * (tw / 2 - bx / 2), tc), material=pirinc, bevel=0.004)
    for z in (tz0 + bx / 2, tz1 - bx / 2):
        rivet((fx + 0.02, sy * (tw / 2 - bx / 2), z), 0.0065, demir)
# tabela içi: pirinç yazı çubukları (soyut etiket)
box('tabela_cizgi', size=(0.008, 0.36, 0.014), loc=(fx + 0.008, 0, tc + 0.025), material=pirinc, bevel=0.002)
box('tabela_cizgi', size=(0.008, 0.24, 0.01), loc=(fx + 0.008, 0, tc - 0.02), material=pirinc, bevel=0.002)

hz0, hz1, hw = 0.07, 0.40, 0.44
hc = (hz0 + hz1) / 2
# kapak oluğu (koyu çerçeve) ve sürgülü plaka
box('kapak_yuva', size=(0.012, hw + 0.06, hz1 - hz0 + 0.06), loc=(fx + 0.006, 0, hc), material=demir, bevel=0.004)
box('kapak_ray', size=(0.026, hw + 0.06, 0.022), loc=(fx + 0.013, 0, hz1 + 0.04), material=pirinc, bevel=0.004)
box('kapak_ray', size=(0.026, hw + 0.06, 0.022), loc=(fx + 0.013, 0, hz0 - 0.04), material=pirinc, bevel=0.004)
box('kapak_plaka', size=(0.014, hw - 0.04, hz1 - hz0 - 0.03), loc=(fx + 0.019, 0, hc + 0.0), material=gri, bevel=0.004)
for k in range(1, 4):
    box('kapak_kaburga', size=(0.006, 0.01, hz1 - hz0 - 0.07), loc=(fx + 0.028, -hw / 2 + 0.02 + k * (hw - 0.04) / 4, hc), material=demir, bevel=0.002)
# tutamak: iki ayak + yatay çubuk (pirinç)
for sy in (-1, 1):
    cyl('tutamak_ayak', r=0.008, h=0.04, loc=(fx + 0.04, sy * 0.1, hc), rot=(0, 90, 0), sides=8, material=pirinc)
cyl('tutamak', r=0.01, h=0.24, loc=(fx + 0.062, 0, hc), rot=(90, 0, 0), sides=10, material=pirinc)
for sy in (-1, 1):
    rivet((fx + 0.027, sy * 0.19, hz0 + 0.02), 0.007)
    rivet((fx + 0.027, sy * 0.19, hz1 - 0.02), 0.007)
# kilit çubuğu
box('kapak_mandal', size=(0.02, 0.05, 0.012), loc=(fx + 0.027, hw / 2 - 0.02, hz1 - 0.07), material=pirinc, bevel=0.003)

for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type == 'BEVEL':
            m.segments = 1

finish(budget=4000)

"""Yemekli vagon dolap kanadı (menteşe pivotlu) ortak kurucusu. Orijin: menteşe ekseni (dikey), yükseklik ortası.
dir=+1: kanat menteşeden three +z'ye (Blender -Y), dir=-1: -z'ye uzanır. Ön yüz +X (oda tarafı), kalınlık 0.03."""
from esya import *


def kanat(dir, w, h, paneller=1, tel=False):
    M['kanat_cerceve'] = mat('kanat_cerceve', '#6a4428', rough=0.55)
    M['kanat_ic'] = mat('kanat_ic', '#4a2e1a', rough=0.6)
    T = 0.03
    cz = dir * w / 2
    rail = 0.065
    # çerçeve: dört çıta (dış yüz +x)
    tbox('kanat_cerceve', 'ust_cita', (0, h / 2 - rail / 2, cz), (T, rail, w), bevel=0.004, segs=1)
    tbox('kanat_cerceve', 'alt_cita', (0, -h / 2 + rail / 2, cz), (T, rail, w), bevel=0.004, segs=1)
    tbox('kanat_cerceve', 'menteşe_cita', (0, 0, dir * rail / 2), (T, h - 2 * rail + 0.002, rail), bevel=0.004, segs=1)
    tbox('kanat_cerceve', 'uc_cita', (0, 0, dir * (w - rail / 2)), (T, h - 2 * rail + 0.002, rail), bevel=0.004, segs=1)
    # içe oturan paneller (çıtalardan 8 mm geride) ve çıta pahları
    ih = h - 2 * rail
    iw = w - 2 * rail
    n = paneller
    gap = 0.02
    ph = (ih - gap * (n - 1)) / n
    for k in range(n):
        y = h / 2 - rail - ph / 2 - k * (ph + gap)
        tbox('kanat_ic', 'panel', (0.004, y, cz), (0.016, ph, iw), bevel=0.003, segs=1)
        # yükseltilmiş iç çerçeve çıtası
        tbox('kanat_cerceve', 'panel_cita', (0.0135, y + ph / 2 - 0.01, cz), (0.004, 0.012, iw - 0.03))
        tbox('kanat_cerceve', 'panel_cita', (0.0135, y - ph / 2 + 0.01, cz), (0.004, 0.012, iw - 0.03))
        tbox('kanat_cerceve', 'panel_cita', (0.0135, y, dir * (rail + 0.015 + 0.006)), (0.004, ph - 0.02, 0.012))
        tbox('kanat_cerceve', 'panel_cita', (0.0135, y, dir * (w - rail - 0.015 - 0.006)), (0.004, ph - 0.02, 0.012))
    # menteşeler (pirinç silindir) — üç adet
    for yy in (h / 2 - 0.1, 0.0, -h / 2 + 0.1):
        tcyl('pirinc', 'mentese', (0.0, yy, 0.0), 0.022, 0.07, sides=16, bevel=0.002)
        tbox('pirinc', 'mentese_kanat', (0.017, yy, dir * 0.03), (0.004, 0.06, 0.05), bevel=0.0015, segs=1)
    # topuz: serbest uca yakın, orta yükseklik
    ky = 0.0 if h < 1.2 else -0.05
    tcyl('pirinc', 'topuz_taban', (0.02, ky, dir * (w - 0.075)), 0.032, 0.012, r=(0, 0, math.pi / 2), sides=20)
    tsph('pirinc', 'topuz', (0.036, ky, dir * (w - 0.075)), 0.036, segs=16, rings=8)
    tcyl('pirinc', 'anahtar_plaka', (0.0165, ky - 0.05, dir * (w - 0.075)), 0.02, 0.003, r=(0, 0, math.pi / 2), sides=12)

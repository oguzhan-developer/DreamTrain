"""Raf bavulları ortak kurucusu. Orijin: bavulun taban merkezi (y=0 zemin), boy X, derinlik Z, ön yüz +Z. 'govde', 'koyu', 'acik' materyalleri
oyunda bavul rengine göre kodla boyanır (koyu=gövde*0.6, acik=gövde'ye %25 beyaz); diğer renkler sabittir. Ölçü: 0.50 x 0.34 x 0.20 (+ tutacak)."""
from esya import *

W, H, D = 0.5, 0.34, 0.2


def mats():
    M['govde'] = mat('govde', '#7a4a2a', rough=0.6)
    M['koyu'] = mat('koyu', '#4a2c18', rough=0.65)
    M['acik'] = mat('acik', '#a8744a', rough=0.6)
    M['kayis'] = mat('kayis', '#3a2414', rough=0.7)
    M['siyah'] = mat('siyah', '#1a1a1e', rough=0.6)
    M['lastik'] = mat('lastik', '#1a1a1a', rough=0.8)
    M['gumus'] = mat('gumus', '#c8ccd4', metal=0.8, rough=0.3)
    M['alu'] = mat('alu', '#c8ccd4', metal=0.75, rough=0.35)
    M['alu_koyu'] = mat('alu_koyu', '#9aa0aa', metal=0.75, rough=0.4)
    M['kumas'] = mat('kumas', '#2a5a8a', rough=0.95)
    for i, c in enumerate(('#ffd36b', '#7ac8ff', '#ff8aa8', '#8ff0b4', '#f4ecd8')):
        M['etiket%d' % i] = mat('etiket%d' % i, c, rough=0.7)


def govde_kutu(col, w=W, h=H, d=D, y0=0.0, bevel=0.035):
    return tbox(col, 'govde', (0, y0 + h / 2, 0), (w, h, d), bevel=bevel, segs=3)


def sap(col, y, mount='pirinc', w=0.12, r=0.011):
    """Üst tutacak: iki bağlantı ve yay sap."""
    for x in (-w / 2, w / 2):
        tbox(mount, 'sap_baglanti', (x, y + 0.008, 0), (0.03, 0.018, 0.045), bevel=0.004, segs=1)
    tarc(col, 'sap', (0, y + 0.012, 0), w / 2, 0.045, r=r, sides=8)


def build(kind):
    init()
    mats()
    prev((0, H / 2, 0), 0.55)
    if kind == 'case':
        govde_kutu('govde')
        tbox('koyu', 'kapak_cizgisi', (0, H / 2, 0), (W + 0.004, 0.016, D + 0.004), bevel=0.003, segs=1)
        for y in (0.08, 0.26):
            tbox('acik', 'kabartma', (0, y, D / 2 + 0.002), (W - 0.08, 0.01, 0.005))
            tbox('acik', 'kabartma', (0, y, -D / 2 - 0.002), (W - 0.08, 0.01, 0.005))
        # seyahat etiketleri (bir kısmı eğik, biri yuvarlak damga)
        for i in range(5):
            x = -0.17 + i * 0.085
            y = 0.13 + (0.08 if i % 2 else 0.0)
            if i == 4:
                tcyl('etiket4', 'etiket', (x, y, D / 2 + 0.0035), 0.07, 0.004, r=(math.pi / 2, 0, 0), sides=20)
            else:
                tbox('etiket%d' % i, 'etiket', (x, y, D / 2 + 0.0035), (0.075, 0.055, 0.004), r=(0, 0, (i - 2) * 0.22), bevel=0.001, segs=1)
        for sx in (-1, 1):
            for y in (0.022, H - 0.022):
                tbox('gumus', 'kose', (sx * (W / 2 - 0.02), y, 0), (0.05, 0.045, D + 0.012), bevel=0.005, segs=2)
        for x in (-0.13, 0.13):
            tbox('gumus', 'kilit', (x, H - 0.03, D / 2 + 0.007), (0.05, 0.04, 0.012), bevel=0.004, segs=1)
            tbox('siyah', 'kilit_delik', (x, H - 0.03, D / 2 + 0.014), (0.012, 0.016, 0.003))
        sap('siyah', H, mount='gumus')
    elif kind == 'trolley':
        h = H - 0.04
        y0 = 0.04
        govde_kutu('govde', h=h, y0=y0, bevel=0.05)
        for z in (-1, 1):
            for i in range(-3, 4):
                tbox('koyu', 'oluk', (i * 0.06, y0 + h / 2, z * (D / 2 + 0.003)), (0.014, h - 0.07, 0.006), bevel=0.002, segs=1)
        tbox('siyah', 'fermuar', (0, y0 + h / 2, 0), (W + 0.006, 0.014, D + 0.006))
        for sx in (-1, 1):
            for sz in (-1, 1):
                x, z = sx * (W / 2 - 0.05), sz * (D / 2 - 0.035)
                tbox('siyah', 'tekerlek_ayak', (x, 0.04, z), (0.05, 0.022, 0.05), bevel=0.004, segs=1)
                tcyl('lastik', 'tekerlek', (x, 0.02, z), 0.04, 0.022, r=(math.pi / 2, 0, 0), sides=20)
                tcyl('gumus', 'tekerlek_aks', (x, 0.02, z), 0.014, 0.026, r=(math.pi / 2, 0, 0), sides=10)
        for x in (-0.08, 0.08):
            tcyl('alu_koyu', 'cekme_boru', (x, y0 + h + 0.012, -D / 2 + 0.04), 0.022, 0.025, sides=14)
        tbox('siyah', 'cekme_sap', (0, y0 + h + 0.032, -D / 2 + 0.04), (0.2, 0.025, 0.035), bevel=0.008, segs=2)
        tbox('siyah', 'yan_tutacak', (W / 2 + 0.006, y0 + h / 2, 0), (0.014, 0.025, 0.09), bevel=0.004, segs=1)
        sap('siyah', y0 + h, mount='siyah')
        tbox('gumus', 'sifreli_kilit', (0.15, y0 + h - 0.04, D / 2 + 0.008), (0.05, 0.03, 0.01), bevel=0.003, segs=1)
        for k in range(3):
            tcyl('acik', 'kilit_rakam', (0.135 + k * 0.015, y0 + h - 0.04, D / 2 + 0.0135), 0.008, 0.002, r=(math.pi / 2, 0, 0), sides=8)
    elif kind == 'fabric':
        govde_kutu('govde', bevel=0.05)
        tsph('govde', 'sisme', (0, H / 2, D / 2 - 0.02), (W - 0.06, H - 0.06, 0.07), segs=20, rings=10)
        tbox('koyu', 'on_cep', (0, H / 2 - 0.02, D / 2 + 0.018), (W - 0.14, H - 0.13, 0.014), bevel=0.01, segs=2)
        tbox('siyah', 'cep_fermuar', (0, H - 0.075, D / 2 + 0.027), (W - 0.16, 0.008, 0.004))
        for x in (-0.05, 0.05):
            tbox('gumus', 'fermuar_cekici', (x, H - 0.09, D / 2 + 0.031), (0.014, 0.03, 0.006), bevel=0.002, segs=1)
        for z in (-1, 1):
            tbox('siyah', 'biye', (0, H, z * (D / 2)), (W - 0.08, 0.012, 0.012))
            tbox('siyah', 'biye', (0, 0.0, z * (D / 2)), (W - 0.08, 0.012, 0.012))
        for x in (-0.08, 0.08):
            tbox('siyah', 'sap_ayak', (x, H + 0.01, 0), (0.025, 0.03, 0.05), bevel=0.004, segs=1)
        tbox('siyah', 'kumas_sap', (0, H + 0.028, 0), (0.185, 0.02, 0.05), bevel=0.008, segs=2)
        # isim etiketi: ince ipli deri kart
        ttube('acik', 'etiket_ip', [(0.1, H + 0.0, 0.0), (0.1, H - 0.01, 0.05), (0.1, H - 0.025, 0.065)], r=0.002, sides=4)
        tbox('kayis', 'etiket', (0.1, H - 0.05, 0.068), (0.06, 0.08, 0.006), r=(0.15, 0, 0.1), bevel=0.002, segs=1)
        tbox('etiket4', 'etiket_kagit', (0.1, H - 0.05, 0.0725), (0.045, 0.05, 0.002), r=(0.15, 0, 0.1))
        for x in (-0.18, 0.18):
            tcyl('lastik', 'ayak', (x, 0.0, 0), 0.035, 0.012, sides=12)
    elif kind == 'aluminium':
        govde_kutu('alu', bevel=0.035)
        for z in (-1, 1):
            for i in range(6):
                tcyl('alu_koyu', 'oluk', (0, 0.05 + i * 0.048, z * (D / 2 + 0.002)), 0.016, W - 0.1, r=(0, 0, math.pi / 2), sides=8)
        tbox('alu_koyu', 'kapak_cizgisi', (0, H / 2, 0), (W + 0.006, 0.02, D + 0.006), bevel=0.003, segs=1)
        for sx in (-1, 1):
            for y in (0.025, H - 0.025):
                tbox('siyah', 'kose_koruma', (sx * (W / 2 - 0.022), y, 0), (0.05, 0.05, D + 0.014), bevel=0.006, segs=2)
        for x in (-0.14, 0.14):
            tbox('siyah', 'kilit', (x, H / 2 + 0.01, D / 2 + 0.008), (0.05, 0.06, 0.012), bevel=0.004, segs=1)
            tbox('pirinc', 'kilit_plaka', (x, H / 2 + 0.01, D / 2 + 0.015), (0.02, 0.025, 0.004))
        sap('siyah', H, mount='siyah')
    else:  # leather
        govde_kutu('govde')
        tbox('koyu', 'kapak_dikisi', (0, H - 0.06, 0), (W + 0.004, 0.012, D + 0.004), bevel=0.002, segs=1)
        for z in (-1, 1):
            for y in (0.004, H - 0.004):
                tbox('koyu', 'biye', (0, y, z * (D / 2)), (W - 0.06, 0.01, 0.01))
        for x in (-0.13, 0.13):
            tbox('kayis', 'kayis', (x, H / 2, 0), (0.045, H + 0.006, D + 0.008), bevel=0.004, segs=1)
            tbox('pirinc', 'toka', (x, H - 0.1, D / 2 + 0.008), (0.055, 0.04, 0.008), bevel=0.003, segs=1)
            tbox('kayis', 'toka_dil', (x, H - 0.1, D / 2 + 0.013), (0.015, 0.028, 0.004))
            for k in range(3):
                tcyl('pirinc', 'kayis_perçin', (x, H - 0.17 - k * 0.03, D / 2 + 0.006), 0.01, 0.004, r=(math.pi / 2, 0, 0), sides=8)
        for sx in (-1, 1):
            for y in (0.015, H - 0.015):
                for sz in (-1, 1):
                    tbox('pirinc', 'kose', (sx * (W / 2 - 0.015), y, sz * (D / 2 - 0.012)), (0.04, 0.04, 0.035), bevel=0.005, segs=2)
        for x in (-0.05, 0.05):
            tbox('pirinc', 'kilit', (x, H - 0.045, D / 2 + 0.006), (0.035, 0.03, 0.008), bevel=0.003, segs=1)
        sap('kayis', H)
    fin(1500)

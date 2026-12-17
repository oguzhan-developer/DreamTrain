"""Çöl Mirajı biyomu ortak paleti ve yardımcıları (col_yapi.py, col_doga.py bunu kullanır).

Sanat yönü: kavurucu öğle güneşi altında kadim Mısır harabeleri. Rüzgârla aşınmış sıcak kumtaşı
(keskin değil, yuvarlanmış kenarlar, oyuk ve çatlaklar), yalnızca kuytularda kalmış soluk boya izleri
(firuze, aşı kırmızısı, lacivert), altın yalnız dikilitaş tepesinde ve güneş kurslarında.
Doğa: hilal kumullar (rüzgâr yüzü yumuşak, kayma yüzü dik), rüzgâr oyuğu kızıl kayalar, hurma ağaçlı vaha.

Birim metre, Blender Z yukarı. Oyunda (three) Blender -Y yönü +Z olur: "raya / kameraya bakan ön yüz"
Blender'da -Y'dir. Ray (tren yolu) Blender Y ekseni boyuncadır. Orijin zeminde; dipler kuma gömülsün diye
0'ın biraz altına iner.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from dtmodel import mat  # noqa: E402
from orman_parcalar import _obj, blob, curve_pts, fbm, lathe_bm, moss_paint, tube  # noqa: E402,F401

PAL = {
    'kum': '#e2b27a',
    'kum_koyu': '#c99560',
    'tas': '#d6b384',          # kumtaşı (ana)
    'tas_koyu': '#a98559',     # gölgede / eski bloklar
    'tas_acik': '#e8cda0',     # güneşle ağarmış yüzler
    'boya_firuze': '#4f8f87',
    'boya_kirmizi': '#9c4a32',
    'boya_lacivert': '#2e4c86',
    'altin': '#d9a640',
    'isik': '#ffb35a',         # tapınak içinden sızan ışık (emissive)
    'alev': '#ff8a2a',         # meşale (emissive)
    'su': '#2b7f86',
    'su_derin': '#1c5a66',
    'palmiye_govde': '#7a5a3c',
    'palmiye_yaprak': '#5f7f3a',
    'palmiye_kuru': '#a08a4e',
    'hurma': '#6a3e22',
    'cali': '#8a8a4a',
    'cadir': '#5a3226',
    'cadir_serit': '#d8c098',
    'kaya': '#b4683f',
    'kaya_koyu': '#7a4028',
}

EMISSIVE = {'isik', 'alev'}


def M(name, rough=0.9, metal=0.0):
    """Paletten materyal. Materyal adı = palet anahtarı (oyunda yuva adı olarak okunur)."""
    emit = PAL[name] if name in EMISSIVE else None
    return mat(name, PAL[name], metal=metal, rough=rough, emit=emit)


paint = moss_paint  # normal+gürültüye göre yüzleri ikinci materyale boyar (kum birikintisi, boya kalıntısı)

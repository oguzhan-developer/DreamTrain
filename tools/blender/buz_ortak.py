"""Kristal Buzul biyomu ortak paleti ve yardımcıları (buz_yapi.py, buz_doga.py bunu kullanır).

Sanat yönü: kutup alacakaranlığında yaşlı bir buzul. Rüzgârın oyduğu serak kuleleri ve buzdağları (kırılma yüzleri
geniş ve düz, üstleri yumuşak kar örtülü, yarık ve dipler derin mavi), donmuş şelaleler, kar yüklü ladinler.
Büyülü dokunuş yalnız ışıyan altıgen kristallerde ve uzaktaki donmuş kalenin pencerelerinde.

Birim metre, Blender Z yukarı. Oyunda Blender -Y yönü +Z olur: ön yüz Blender'da -Y'dir. Ray Blender Y ekseni
boyuncadır. Orijin zeminde; dipler kara gömülsün diye 0'ın altına iner.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from dtmodel import mat  # noqa: E402
from orman_parcalar import _obj, blob, curve_pts, fbm, lathe_bm, tube  # noqa: E402,F401

PAL = {
    'kar': '#eef4f8',          # kar örtüsü (yukarı bakan yüzler)
    'kar_golge': '#b9cfe0',    # gölgedeki / rüzgâr yüzündeki kar
    'buz_acik': '#a9d3e6',     # güneş gören kırılma yüzleri
    'buz': '#6fb0d0',          # ana buz
    'buz_derin': '#2f78a8',    # yarık, dip, alt oyuk
    'kaya': '#4a5563',         # donuk koyu kaya
    'kaya_acik': '#6c7885',
    'kabuk': '#43342c',        # ladin gövdesi
    'ladin': '#23443f',        # koyu, soğuk ladin
    'tas': '#8fa9bd',          # kale taşı (buz tutmuş)
    'cati': '#3f5f80',         # kale külahları
    'kristal': '#8fe4ff',      # ışıyan kristal gövdesi (emissive)
    'kristal_uc': '#e6fbff',   # ışıyan kristal ucu (emissive)
    'pencere': '#ffd9a0',      # kale pencere ışığı (emissive)
}

EMISSIVE = {'kristal', 'kristal_uc', 'pencere'}


def M(name, rough=0.6, metal=0.0):
    """Paletten materyal. Materyal adı = palet anahtarı (oyunda yuva adı olarak okunur)."""
    return mat(name, PAL[name], metal=metal, rough=rough, emit=PAL[name] if name in EMISSIVE else None)

"""Gece Okyanusu biyomu ortak paleti ve yardımcıları (deniz_yapi.py, deniz_ada.py, deniz_canli.py bunu kullanır).

Sanat yönü: ay ışığında sığ bir rüya denizi. Eski dünyanın kalıntıları suya yarı gömülü (kalyon, mermer tapınak, balina
iskeleti), üstlerini mercan ve yosun tutmuş. Soğuk mavi ay ışığına karşı sıcak fener ışıkları; suyun kendi ışığı
(mercan uçları, nilüferler, denizanaları) camgöbeği ve mor.

Birim metre, Blender Z yukarı; SU YÜZEYİ z = 0 (altı görünmez, dipler -1…-3'e iner). Oyunda Blender -Y yönü +Z olur:
ön yüz Blender'da -Y'dir. Ray Blender Y ekseni boyuncadır.
Renk zenginliği dokuyla değil: palet yuvası × tint() geçişi × bake_ao() gölgesi (bkz. dtmodel).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from dtmodel import bake_ao, finish, mat, reset, tint  # noqa: E402,F401
from mathutils import Vector, noise  # noqa: E402
from orman_parcalar import _obj, blob, curve_pts, fbm, lathe_bm, tube  # noqa: E402,F401

PAL = {
    # yapılar
    'ahsap': '#7a5a42',        # gemi kaplaması, iskele
    'ahsap_koyu': '#4a3528',   # postalar, güverte altı
    'yelken': '#cfc6b2',
    'halat': '#8f7a58',
    'mermer': '#c9d2d6',
    'mermer_koyu': '#8b9aa6',
    'kemik': '#d9d2bd',
    'siva': '#e4ded0',         # fener ve ev duvarları
    'kirmizi': '#a63f38',      # fener kuşağı, çatı, tekne
    'cati': '#3f4d63',         # arduvaz çatı
    'metal': '#5a6672',
    'altin': '#d9a94a',
    # doğa
    'kaya': '#56636f',
    'kaya_acik': '#7f8c96',
    'yosun': '#3f6b4a',
    'kum': '#b9a988',
    'mercan_pembe': '#e0647f',
    'mercan_turuncu': '#e08a4a',
    'mercan_mor': '#8a62c8',
    'mercan_krem': '#e6d3b0',
    'mercan_mavi': '#3f8fc0',
    'yaprak': '#2f7a62',       # nilüfer yaprağı
    'yaprak_alt': '#7a3f5f',   # nilüfer yaprağının kalkık kenarı / altı
    'tac': '#f0c6e0',          # nilüfer taç yaprağı
    'balina': '#33495e',
    'balina_karin': '#b8c6cf',
    'vatoz': '#2f4a78',
    'inci': '#f4f0e6',
    # ışıyanlar (oyunda 1'in üstüne çarpılır)
    'isik': '#ffcf87',         # pencere, gemi feneri, deniz feneri camı
    'biyo': '#5fe8ff',         # camgöbeği biyolüminesans
    'biyo_mor': '#b48aff',
    'biyo_pembe': '#ff8fd0',
}

EMISSIVE = ('isik', 'biyo', 'biyo_mor', 'biyo_pembe')


def M(name, rough=0.75, metal=0.0):
    """Paletten materyal. Materyal adı = palet anahtarı (oyunda yuva adı olarak okunur)."""
    return mat(name, PAL[name], metal=metal, rough=rough, emit=PAL[name] if name in EMISSIVE else None)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mixc(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def sea_tint(o, wet=0.9, algae=(0.45, 0.72, 0.55), grime=0.22, scale=0.5, slots=None):
    """Su çizgisi yıpranması: z < wet bandı koyu ve yeşile çalar, üstünde akıntı lekeleri ve düşük frekanslı renk
    oynaması olur. Işıyan yuvalara dokunmaz. slots verilirse yalnız o yuvalar."""
    def fn(p, n, slot):
        if slot in EMISSIVE or (slots and slot not in slots):
            return 1.0
        e = wet + 0.35 * fbm(p, 0.7)
        c = mixc(algae, (1.0, 1.0, 1.0), smooth(e - 0.5, e + 0.35, p.z))
        streak = noise.noise(Vector((p.x * scale * 2.2, p.y * scale * 2.2, p.z * scale * 0.35)))
        g = 1.0 - grime * max(0.0, streak + 0.25 * fbm(p, scale)) - 0.10 * max(0.0, fbm(p, scale * 0.35))
        return tuple(x * g for x in c)
    tint(o, fn)


def done(budget, lods=False, ao_dist=None, strength=0.8, ground=0.0):
    """finish + gölge pişirme (ışıyan yuvalar gölgelenmez)."""
    finish(budget=budget, lods=lods, ao=dict(dist=ao_dist, strength=strength, ground=ground, skip=EMISSIVE))

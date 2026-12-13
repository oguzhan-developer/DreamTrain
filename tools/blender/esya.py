"""Taşınan eşya / küçük nesne modelleri için yardımcılar (eski three.js kodundaki koordinatlarla çalışır).
Girdi koordinatları THREE eksenindedir: x = x, y = yukarı, z = ileri(+z). Blender: (x, -z, y).
Dönüşler THREE Euler XYZ sırasındadır ve otomatik çevrilir. Boyutlar tam ölçüdür (çap, kenar uzunluğu).
Model betikleri: `from esya import *; init(); ...; fin(budget)` — LOD üretilmez (küçük eşya)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yemek import *
from mathutils import Matrix as _Mx, Euler as _Eu


import yemek as _yemek

# Üçgen bütçesi için üst sınırlar (scriptler esya.LIM ile değiştirebilir)
LIM = {'sides': 28, 'sph': (12, 6), 'major': 24, 'minor': 6}


def init():
    _yemek.init()
    M['gumus'] = mat('gumus', '#c8ccd4', metal=0.8, rough=0.3)
    M['kirmizi'] = mat('kirmizi', '#d82a2a', rough=0.5)


def P(x, y, z):
    return (x, -z, y)


def _rm(rx, ry, rz):
    return _Mx.Rotation(rx, 4, 'X') @ _Mx.Rotation(ry, 4, 'Z') @ _Mx.Rotation(-rz, 4, 'Y')


def R3(rx=0, ry=0, rz=0):
    """THREE Euler (radyan) -> Blender derece (XYZ Euler)."""
    e = _rm(rx, ry, rz).to_euler('XYZ')
    return (math.degrees(e.x), math.degrees(e.y), math.degrees(e.z))


def _s3(s):
    return (s, s, s) if isinstance(s, (int, float)) else s


def tbox(mn, name, p, s, r=(0, 0, 0), bevel=0.0, segs=2):
    ob = box(name, size=(s[0], s[2], s[1]), loc=P(*p), rot=R3(*r), material=M[mn], bevel=bevel if bevel >= 0.005 else 0)
    if 'bevel' in ob.modifiers:
        ob.modifiers['bevel'].segments = min(segs, 2) if bevel >= 0.012 else 1
    return add(ob)


def tcyl(mn, name, p, d, h, r=(0, 0, 0), sides=24, d2=None, bevel=0.0):
    """d: taban çapı, d2: üst çap (koni), h: yükseklik (THREE y ekseni boyunca)."""
    ob = cyl(name, r=d / 2, h=h, loc=P(*p), rot=R3(*r), sides=min(sides, LIM['sides']), material=M[mn], bevel=bevel if bevel >= 0.005 else 0,
             r2=None if d2 is None else d2 / 2)
    return add(ob)


def tsph(mn, name, p, s, r=(0, 0, 0), segs=16, rings=8):
    """Elipsoid: s = çaplar (x, y, z)."""
    s = _s3(s)
    segs, rings = min(segs, LIM['sph'][0]), min(rings, LIM['sph'][1])
    o = sphere(name, r=0.5, loc=P(*p), material=M[mn], segs=segs, rings=rings, scale=(s[0], s[2], s[1]))
    o.rotation_euler = _Eu([math.radians(a) for a in R3(*r)], 'XYZ')
    return add(o)


def tlathe(mn, name, prof, p=(0, 0, 0), sides=32, cap=True, smooth=True):
    """Profil [(yarıçap, y), ...] alttan üste; THREE y ekseni etrafında."""
    return add(lathe(name, prof, loc=P(*p), sides=min(sides, LIM['sides']), material=M[mn], cap=cap, smooth=smooth))


def ttube(mn, name, pts, r=0.006, sides=6, closed=False):
    return add(tube_path(name, [P(*q) for q in pts], r=r, material=M[mn], closed=closed, sides=sides))


def tarc(mn, name, c, rx, ry, r=0.006, a0=0.0, a1=math.pi, z=0.0, n=14, sides=6):
    """XY düzleminde (THREE) yay boru; c=(cx, cy, cz)."""
    pts = [(c[0] + rx * math.cos(a0 + (a1 - a0) * k / n), c[1] + ry * math.sin(a0 + (a1 - a0) * k / n), c[2]) for k in range(n + 1)]
    return ttube(mn, name, pts, r=r, sides=sides)


def ttor(mn, name, p, R, r, rot=(0, 0, 0), major=32, minor=8):
    """Halka; varsayılan ekseni THREE y (yatay yatar)."""
    return add(torus(name, R=R, r=r, loc=P(*p), rot=R3(*rot), material=M[mn], major=min(major, LIM['major']), minor=min(minor, LIM['minor'])))


def prev(center, size, res=800):
    """Önizleme: THREE koordinatında merkez ve yaklaşık boyut."""
    c = P(*center)
    d = size * 1.6

    def at(a, b, e):
        return (c[0] + a * d, c[1] + b * d, c[2] + e * d)
    set_preview([(at(0.55, -0.8, 0.45), c, 50), (at(-0.7, 0.55, 0.5), c, 50)],
                [(at(0.8, -0.5, 0.9), c, 110 * d * d, 2 * d), (at(-0.9, -0.7, 0.4), c, 50 * d * d, 2 * d)], res=res)


def fin(budget=1500):
    done(model_name(), budget, lods=False)

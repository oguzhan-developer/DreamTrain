"""Kozmik Boşluk doğa modelleri: üç asteroit, kristal damarlı kaya (models/kozmik_*.py sarmalayıcıları).

Asteroit: yüksek çözünürlüklü küre → düz kırılma yüzleri (yarı uzaylar) + engebeler + kraterler (çanak, kalkık kenar,
saçılmış etek) → üçgen sayısı ayrıntının olduğu yerde kalacak biçimde sadeleştirme. Renk kraterlere göre işlenir.
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector, noise

from kozmik_ortak import Kit, M, V, crystal, cmul, done, fbm, mixc, smooth, start, tint


def _planes(r, n, lo, hi):
    """Kırılma düzlemleri: (yön, uzaklık)."""
    return [(V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(), r.uniform(lo, hi)) for _ in range(n)]


def _craters(r, big, small):
    out = []
    for sizes, tries in ((big, 60), (small, 400)):
        for rad in sizes:
            for _ in range(tries):
                d = V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized()
                if all((d - c).length > (rad + s) * 0.95 for c, s in out):
                    out.append((d, rad))
                    break
    return out


def _crater_h(d, craters):
    """Yükseklik katkısı ve (taban, kenar) maskesi."""
    h = floor = rim = 0.0
    for c, s in craters:
        q = (d - c).length / s
        if q > 1.9:
            continue
        dep = s * 0.42
        w = 0.05 * noise.noise(d * 6.0 + c * 5)
        q += w
        if q < 1:
            h += -dep * (1 - smooth(0.45, 1.0, q)) + dep * 0.36 * smooth(0.7, 1.0, q)
            floor = max(floor, 1 - smooth(0.55, 0.92, q))
        else:
            h += dep * 0.36 * (1 - smooth(1.0, 1.6, q)) 
        rim = max(rim, math.exp(-((q - 1.0) / 0.13) ** 2))
    return h, floor, rim


def _asteroid(name, seed, shape, planes, craters, tris, sub=6, rough=0.05, groove=None, scale=1.0, angle=55, soft=0.05):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    off = V((seed * 3.7, seed * 1.9, seed * 5.3))
    for v in bm.verts:
        d = v.co.normalized()
        base = shape(d)
        # düz kırıklar: yumuşak en küçük
        for n, dist in planes:
            c = d.dot(n)
            if c > 0.05:
                lim = dist / c
                if lim < base + 0.25:
                    k = soft
                    h = max(0.0, min(1.0, 0.5 + 0.5 * (lim - base) / k))
                    base = lim * (1 - h) + base * h - k * h * (1 - h)
        ridg = 1 - abs(noise.noise(d * 3.1 + off)) * 2
        base += rough * (fbm(d * 1.7 + off, 1.0, 2) * 1.5 + 0.3 * ridg)
        h, _, _ = _crater_h(d, craters)
        if groove:
            base += groove(d)
        v.co = d * (base + h) * scale
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(M('kaya'))
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = tris / len(me.polygons)
    bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    return o


def _paint(o, craters, warm=(0.96, 0.86, 0.77), cold=(0.44, 0.45, 0.58), seed=0, band=None):
    off = V((seed, seed * 2, 0))

    def fn(p, n, slot):
        if slot != 'kaya':
            return 1.0
        d = p.normalized()
        _, fl, rim = _crater_h(d, craters)
        t = smooth(-0.3, 0.35, fbm(d + off, 1.1))
        c = mixc(cold, warm, t)
        k = 0.66 + 0.26 * fbm(d + off, 2.6) + 0.12 * noise.noise(d * 11 + off)
        k *= 1 - 0.5 * fl                # krater tabanı koyu
        k += 0.42 * rim                   # taze kenar açık
        if band:                          # tabakalı taş: kırık yüzlerde açık-koyu şeritler
            s = p.dot(band[0]) * band[1] + 0.7 * noise.noise(p * 1.5 + off)
            k *= 0.72 + 0.28 * smooth(-0.35, 0.35, math.sin(s)) + 0.1 * math.sin(s * 2.7)
        return cmul(c, k)
    tint(o, fn)


def asteroit_a():
    """İri kraterli, hafif basık eski asteroit (yarıçap ≈ 1; oyunda ölçeklenir)."""
    start((0.6, -1.0, 0.35), 2.6, [((-1, 0.4, 0.2), 2.6), ((0.2, 1, -0.6), 2.6)])
    r = random.Random(11)
    cr = _craters(r, (0.62, 0.5, 0.42, 0.36), [0.27, 0.23, 0.2] + [0.15] * 7 + [0.1] * 12)
    o = _asteroid('asteroit_a', 11, lambda d: 1.0 / math.sqrt((d.x / 1.12) ** 2 + (d.y / 0.95) ** 2 + (d.z / 0.82) ** 2), _planes(r, 5, 0.82, 0.95), cr, 4600)
    _paint(o, cr, seed=1)
    done(5000, lods=True, ao_dist=0.5)


def asteroit_b():
    """Çift loblu (değen ikili) asteroit: iki kütle dar bir boyunda birleşir."""
    start((0.5, -1.0, 0.3), 2.5, [((-1, 0.4, 0.4), 2.5), ((0.2, 1, -0.5), 2.5)])
    r = random.Random(23)
    cr = _craters(r, (0.4, 0.34), [0.22] * 4 + [0.14] * 8 + [0.1] * 8)

    def hit(d, c, ax):
        """Merkezi c, yarı eksenleri ax olan elipsoidin orijinden d yönündeki dış yüzeyi."""
        e, f = V((d.x / ax[0], d.y / ax[1], d.z / ax[2])), V((c.x / ax[0], c.y / ax[1], c.z / ax[2]))
        A, B = e.dot(e), e.dot(f)
        q = B * B - A * (f.dot(f) - 1)
        return (B + math.sqrt(q)) / A if q > 0 else 0.0

    def shape(d):
        a = hit(d, V((-0.42, 0.0, 0.05)), (0.78, 0.66, 0.6))
        b = hit(d, V((0.62, 0.05, -0.12)), (0.64, 0.5, 0.56))
        k = 0.24
        h = max(0.0, min(1.0, 0.5 + 0.5 * (a - b) / k))
        return max(0.36, b * (1 - h) + a * h + k * h * (1 - h))
    o = _asteroid('asteroit_b', 23, shape, _planes(r, 6, 0.86, 1.1), cr, 4400)
    _paint(o, cr, seed=4)
    done(5000, lods=True, ao_dist=0.5)


def asteroit_c():
    """Köşeli kırık parça: büyük düz kırılma yüzleri, keskin ayrıtlar, tabaka şeritleri, az krater."""
    start((0.7, -1.0, 0.3), 2.5, [((-1, 0.4, 0.4), 2.5), ((0.2, 1, -0.5), 2.5)])
    r = random.Random(37)
    cr = _craters(r, (0.36,), [0.2] * 3 + [0.12] * 6)
    n = V((0.35, 0.25, 0.9)).normalized()

    o = _asteroid('asteroit_c', 37, lambda d: 1.0 / math.sqrt((d.x / 1.5) ** 2 + (d.y / 0.9) ** 2 + (d.z / 0.78) ** 2), _planes(r, 22, 0.5, 0.88), cr, 3000, rough=0.022,
                  angle=22, soft=0.012)
    _paint(o, cr, warm=(0.92, 0.80, 0.70), cold=(0.42, 0.44, 0.58), seed=8, band=(n, 13.0))
    done(5000, lods=True, ao_dist=0.5)


def damar():
    """Yarılmış kaya: derin yarığın içi kristal dolu, ışık içeriden sızar (yarıçap ≈ 1)."""
    start((0.35, -1.0, 0.35), 2.5, [((-1, 0.2, 0.3), 2.5), ((0.4, 1, 0.3), 2.5)])
    r = random.Random(53)
    cr = _craters(r, (0.34,), [0.2] * 3 + [0.12] * 6)
    pn = V((0.86, 0.12, -0.42)).normalized()                 # yarık düzlemi
    fwd = V((0.0, -1.0, 0.2)).normalized()                   # yarığın en geniş yeri
    cr = [c for c in cr if abs(c[0].dot(pn)) > 0.35]

    def crack(d):
        """0 (dış) … 1 (yarığın dibi)."""
        s = d.dot(pn) + 0.10 * noise.noise(d * 3.0) + 0.05 * noise.noise(d * 8.0)
        w = 0.36 * smooth(-0.75, 0.75, d.dot(fwd))
        return 1 - smooth(w * 0.35, w + 0.02, abs(s)) if w > 0.02 else 0.0
    o = _asteroid('damar', 53, lambda d: 1.0 / math.sqrt((d.x / 0.95) ** 2 + (d.y / 0.9) ** 2 + (d.z / 1.2) ** 2), _planes(r, 11, 0.68, 0.92), cr, 2600, rough=0.045,
                  groove=lambda d: -0.42 * crack(d) + 0.05 * smooth(0.02, 0.2, crack(d)) * (1 - smooth(0.2, 0.5, crack(d))))
    me = o.data
    me.materials.append(M('kristal'))
    me.materials.append(M('kristal_mor'))
    for p in me.polygons:
        if crack(V(p.center).normalized()) > 0.86:
            p.material_index = 1
    _paint(o, cr, warm=(0.80, 0.74, 0.76), cold=(0.44, 0.46, 0.60), seed=6)

    def glow(p, n, slot):
        c = crack(p.normalized())
        if slot == 'kaya':                                   # yarık ağzı içeriden aydınlanır
            return mixc((1, 1, 1), (0.55, 0.95, 1.0), smooth(0.2, 0.8, c))
        return 0.35 + 0.35 * noise.noise(p * 7)
    tint(o, glow)
    k = Kit()
    side = fwd.cross(pn).normalized()
    for i in range(17):
        a = -1.25 + 2.5 * i / 16 + r.uniform(-0.05, 0.05)
        d = (fwd * math.cos(a) + side * math.sin(a)).normalized()
        d = (d + pn * r.uniform(-0.12, 0.12)).normalized()
        tip = d + pn * r.uniform(-0.5, 0.5) + side * r.uniform(-0.2, 0.2)
        ln = (0.62 if i % 3 == 1 else 0.36) * (0.55 + 0.45 * math.cos(a * 0.9)) * r.uniform(0.85, 1.15)
        crystal(k, d * 0.42, tip, ln + 0.12, ln * 0.14 + 0.02, 'kristal_mor' if i % 4 == 0 else 'kristal', i)
    k.build('kristaller', angle=20)
    done(3600, lods=True, ao_dist=0.45)

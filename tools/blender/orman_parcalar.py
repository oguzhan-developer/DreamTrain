"""Zümrüt Orman biyomu modelleri (models/orman_*.py ince sarmalayıcılarıdır).

Sanat yönü: yaşlı, nemli, ılıman yağmur ormanı. Kızıl kabuklu dev sekoyalar (geniş payanda kökleri,
lifli kabuk sırtları, yosunlu dipler), koyu ladinler, kılıç eğreltileri, yosunlu kayalar ve devrik kütükler;
büyülü dokunuş yalnızca biyolüminesan mantarlarda. Renkler tek paletten gelir.

Birim metre, Blender Z yukarı (glTF'de Y yukarı olur). Orijin zemindedir; gövde/kök uçları dalgalı zemine
gömülsün diye 0'ın biraz altına iner. Oyunda forest/index.js modelParts ile tek geometriye birleştirir
ve InstancedMesh ile çoğaltır.
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector, noise

from dtmodel import finish, mat, reset

# ----------------------------------------------------------------------------- palet
PAL = {
    'kabuk': '#6a4130',        # sekoya kabuğu (kızıl kahve)
    'kabuk_koyu': '#3f2a20',   # ladin / kütük kabuğu
    'yosun': '#41592b',
    'yosun_koyu': '#5d6e3e',  # sakal yosunu (gri-yeşil)
    'yaprak': '#2f5a2c',       # sekoya ibreleri
    'yaprak_acik': '#46793a',
    'ladin': '#24432c',
    'ladin_acik': '#2f5636',
    'egrelti': '#3c7a30',
    'egrelti_acik': '#6aa645',
    'kaya': '#6b7065',
    'odun': '#a8805a',         # kesik yüz
    'raf_mantar': '#c9a77a',
    'mantar_sap': '#e9e3cf',
    'mantar_sapka': '#8ff0d2',
    'mantar_alt': '#d8fff0',
    'ucurum': '#5f6b60',
}


def M(name, rough=0.9, emit=None):
    return mat(name, PAL[name], rough=rough, emit=emit)


# ----------------------------------------------------------------------------- temel
def _obj(name, bm, mats, smooth=True, angle=50):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    for m in mats:
        o.data.materials.append(m)
    for p in me.polygons:
        p.use_smooth = smooth
    if smooth:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        try:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        except (AttributeError, RuntimeError):
            pass
    return o


def fbm(v, s=1.0, oct=3):
    return noise.fractal(Vector(v) * s, 0.6, 2.0, oct)


def _frames(pts):
    """Polyline boyunca paralel taşınan (teğet, n1, n2) çerçeveleri."""
    pts = [Vector(p) for p in pts]
    tans = []
    for i in range(len(pts)):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        tans.append((b - a).normalized())
    up = Vector((0, 0, 1)) if abs(tans[0].z) < 0.9 else Vector((1, 0, 0))
    n1 = tans[0].cross(up).normalized()
    out = []
    for t in tans:
        n1 = (n1 - t * n1.dot(t)).normalized()
        n2 = t.cross(n1).normalized()
        out.append((t, n1, n2))
    return pts, out


def tube(bm, pts, radii, sides=12, mi=0, rfn=None, cap_end=True, cap_start=False):
    """bm'ye polyline boyunca değişken yarıçaplı tüp ekler.
    rfn(i, a, p) -> yarıçap çarpanı (kabuk sırtı, payanda vb.). Dönen: halka listesi."""
    pts, fr = _frames(pts)
    rings = []
    for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr)):
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            r = radii[i] * (rfn(i, a, p) if rfn else 1.0)
            ring.append(bm.verts.new(p + (n1 * math.cos(a) + n2 * math.sin(a)) * r))
        rings.append(ring)
    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        for k in range(sides):
            j = (k + 1) % sides
            f = bm.faces.new((A[k], A[j], B[j], B[k]))
            f.material_index = mi
    if cap_end:
        c = bm.verts.new(pts[-1] + fr[-1][0] * radii[-1] * 0.3)
        for k in range(sides):
            j = (k + 1) % sides
            f = bm.faces.new((rings[-1][k], rings[-1][j], c))
            f.material_index = mi
    if cap_start:
        f = bm.faces.new(list(reversed(rings[0])))
        f.material_index = mi
    return rings


def blob(bm, c, r, sc=(1, 1, 1), sub=2, amp=0.25, freq=1.2, seed=0, mi=0, flat_bottom=None):
    """Gürültüyle bozulmuş ikosfer (yaprak kümesi, kaya)."""
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
    off = Vector((seed * 7.31, seed * 3.17, seed * 5.93))
    for v in tmp.verts:
        d = v.co.normalized()
        n = noise.fractal(d * freq + off, 0.55, 2.0, 3)
        rr = 1.0 + amp * n
        p = Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * rr
        if flat_bottom is not None and p.z < -flat_bottom * r * sc[2]:
            p.z = -flat_bottom * r * sc[2] + (p.z + flat_bottom * r * sc[2]) * 0.25
        v.co = p + Vector(c)
    vmap = {v: bm.verts.new(v.co) for v in tmp.verts}
    for f in tmp.faces:
        nf = bm.faces.new([vmap[v] for v in f.verts])
        nf.material_index = mi
    tmp.free()


def lathe_bm(bm, profile, center=(0, 0, 0), sides=16, mi=0, bend=(0, 0), rim_fn=None, cap_top=True):
    """Profil döndürme (r, z). bend: z'ye göre karesel x/y kayması. rim_fn(k, a, ri) -> r çarpanı."""
    cx, cy, cz = center
    rings = []
    zmax = max(z for _, z in profile) or 1
    for ri, (r, z) in enumerate(profile):
        ring = []
        bx = bend[0] * (z / zmax) ** 2
        by = bend[1] * (z / zmax) ** 2
        for k in range(sides):
            a = 2 * math.pi * k / sides
            rr = r * (rim_fn(k, a, ri) if rim_fn else 1.0)
            ring.append(bm.verts.new((cx + bx + rr * math.cos(a), cy + by + rr * math.sin(a), cz + z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        A, B = rings[i], rings[i + 1]
        for k in range(sides):
            j = (k + 1) % sides
            f = bm.faces.new((A[k], A[j], B[j], B[k]))
            f.material_index = mi
    if cap_top and profile[-1][0] > 1e-4:
        f = bm.faces.new(rings[-1])
        f.material_index = mi
    return rings


def moss_paint(o, moss_index, up=0.45, zmax=None, nscale=0.35, bias=0.0, base_index=0):
    """Yukarı bakan (ve isteğe göre alçak) yüzleri gürültüyle yosun materyaline boyar."""
    for p in o.data.polygons:
        if p.material_index != base_index:
            continue
        c = p.center
        if zmax is not None and c.z > zmax:
            continue
        n = noise.noise(Vector(c) * nscale)
        if p.normal.z + n * 0.5 + bias > up:
            p.material_index = moss_index


def curve_pts(a, b, bow=(0, 0, 0), n=8, droop=0.0):
    """a→b arası hafif kavisli noktalar."""
    a, b = Vector(a), Vector(b)
    out = []
    for i in range(n + 1):
        t = i / n
        p = a.lerp(b, t) + Vector(bow) * math.sin(math.pi * t) - Vector((0, 0, droop)) * t * t
        out.append(p)
    return out


# ----------------------------------------------------------------------------- dev sekoya
def dev_agac(seed=3):
    """≈36 m dev sekoya: payandalı geniş dip, lifli kabuk, yosunlu taban, dallar ve katmanlı taç."""
    reset()
    rnd = random.Random(seed)
    m_kab, m_yos, m_yap, m_yap2 = M('kabuk'), M('yosun'), M('yaprak', 0.85), M('yaprak_acik', 0.85)
    bm = bmesh.new()
    H = 33.0
    # gövde: tabanda payandalar, yukarıda incelen ve hafif kıvrılan eksen
    zs = [-0.8, 0.0, 0.5, 1.1, 1.8, 2.7, 3.8, 5.2, 7.0, 9.2, 11.8, 14.6, 17.6, 20.8, 24.0, 27.2, 30.2, H]
    pts = [(0.35 * math.sin(z * 0.11 + 1.0), 0.25 * math.sin(z * 0.08), z) for z in zs]

    def radius(z):
        base = 1.45 - 0.95 * (max(z, 0.0) / H) ** 0.9
        flare = 1.35 * math.exp(-max(z, 0) / 1.7)
        return max(0.18, base + flare)

    radii = [radius(z) for z in zs]

    def rfn(i, a, p):
        z = p.z
        lobes = max(0.0, math.cos(5 * a + 0.6)) ** 2 * 0.55 * math.exp(-max(z, 0) / 2.3)
        ridge = 0.045 * math.sin(14 * a + z * 0.35) + 0.04 * noise.noise(Vector((a * 2.0, z * 0.3, 1.7)))
        return 1.0 + lobes + ridge

    tube(bm, pts, radii, sides=22, mi=0, rfn=rfn)
    # yüzey kökleri: payanda yönlerinde dışarı ve aşağı
    for k in range(5):
        a = 2 * math.pi * k / 5 + 0.6 / 5 * -1 + rnd.uniform(-0.15, 0.15)
        d = Vector((math.cos(a), math.sin(a), 0))
        L = rnd.uniform(2.6, 3.6)
        p0 = d * 1.6 + Vector((0, 0, 1.1))
        p1 = d * (1.6 + L) + Vector((0, 0, -0.7))
        rp = curve_pts(p0, p1, bow=(0, 0, 0.2), n=6)
        tube(bm, rp, [0.75 - 0.07 * i for i in range(7)], sides=9, mi=0,
             rfn=lambda i, a2, p: 1.0 + 0.06 * math.sin(5 * a2))
    # dallar (taç bölgesi): kısa, yukarı kalkık; uçlarında yuvarlak ibre kümeleri
    branch_tips = []
    for k in range(9):
        z0 = 14.5 + k * 1.9 + rnd.uniform(-0.4, 0.4)
        a = k * 2.39996 + rnd.uniform(-0.2, 0.2)
        d = Vector((math.cos(a), math.sin(a), 0))
        L = 4.3 - k * 0.22 + rnd.uniform(-0.4, 0.4)
        base = Vector((0.35 * math.sin(z0 * 0.11 + 1.0), 0.25 * math.sin(z0 * 0.08), z0))
        tip = base + d * L + Vector((0, 0, L * 0.45))
        bp = curve_pts(base, tip, bow=(0, 0, 0.4), n=4)
        tube(bm, bp, [0.36 - 0.26 * i / 4 for i in range(5)], sides=7, mi=0)
        branch_tips.append(tip)
    for i, tip in enumerate(branch_tips):
        s = 2.7 - i * 0.12
        blob(bm, tip + Vector((0, 0, 0.2)), s, sc=(1.2, 1.2, 0.78), sub=3, amp=0.3, freq=1.5, seed=seed * 10 + i,
             mi=2 if i % 3 else 3, flat_bottom=0.6)
    # gövdeyi saran taç çekirdeği: yukarı doğru küçülen kümeler → sütun biçimli taç
    for i, z in enumerate([17.5, 20.5, 23.5, 26.5, 29.3, 32.0, 34.4]):
        s = 3.1 - i * 0.26
        blob(bm, (0.3 * math.sin(i * 2.1), 0.3 * math.cos(i * 1.7), z), s, sc=(1.1, 1.1, 0.85), sub=3, amp=0.28,
             freq=1.6, seed=seed * 20 + i, mi=3 if i % 2 else 2, flat_bottom=0.5)
    o = _obj('agac', bm, [m_kab, m_yos, m_yap, m_yap2], angle=60)
    moss_paint(o, 1, up=0.42, zmax=4.2, nscale=0.22)
    moss_paint(o, 1, up=0.75, nscale=0.4)  # dalların üstü
    finish(budget=7200)


# ----------------------------------------------------------------------------- ladin
def ladin(seed=5):
    """≈15 m koyu ladin: ince gövde, her halkada sarkık uçlu yassı dal salkımları (kenarları tırtıklı)."""
    reset()
    rnd = random.Random(seed)
    m_kab, m_lad, m_lad2 = M('kabuk_koyu'), M('ladin', 0.85), M('ladin_acik', 0.85)
    bm = bmesh.new()
    H = 15.5
    tube(bm, [(0, 0, -0.5), (0, 0, 2), (0.05, 0, 8), (0, 0.05, H)], [0.36, 0.3, 0.18, 0.04], sides=9, mi=0)
    whorls = 11
    for w in range(whorls):
        f = w / (whorls - 1)
        z0 = 2.3 + f * (H - 3.4)
        R = 3.3 * (1 - f) ** 1.05 + 0.45
        nb = 6 if f < 0.75 else 5
        for b in range(nb):
            yaw = 2 * math.pi * b / nb + w * 2.39996 + rnd.uniform(-0.2, 0.2)
            d = Vector((math.cos(yaw), math.sin(yaw), 0))
            sd = Vector((-math.sin(yaw), math.cos(yaw), 0))
            L = R * rnd.uniform(0.85, 1.08)
            segs = 5
            prev = None
            for s in range(segs + 1):
                t = s / segs
                p = Vector((0, 0, z0)) + d * (L * t + 0.08) + Vector((0, 0, -0.42 * L * t ** 1.6 + 0.12 * L * t ** 3))
                width = 0.42 * L * math.sin(math.pi * (0.12 + 0.82 * t)) * (1.0 if s % 2 == 0 else 0.7)
                c = bm.verts.new(p + Vector((0, 0, 0.12 * width)))
                lft = bm.verts.new(p - sd * width - Vector((0, 0, 0.1 * width)))
                rgt = bm.verts.new(p + sd * width - Vector((0, 0, 0.1 * width)))
                if prev:
                    mi = 1 if (t < 0.7 or w % 3) else 2
                    f1 = bm.faces.new((prev[1], prev[0], c, lft))
                    f2 = bm.faces.new((prev[0], prev[2], rgt, c))
                    f1.material_index = f2.material_index = mi
                prev = (c, lft, rgt)
    # tepe sürgünü
    lathe_bm(bm, [(0.35, H - 1.6), (0.18, H - 0.6), (0.01, H + 0.4)], sides=6, mi=2, cap_top=False)
    _obj('ladin', bm, [m_kab, m_lad, m_lad2], angle=75)
    finish(budget=2200, lods=False)


# ----------------------------------------------------------------------------- yosunlu kemer
def kemer():
    """Rayın iki yanında (x = ±13) iki yaşlı ağaç; gövdeleri yukarıda içe kıvrılır, dalları ve tepeleri rayın
    üstünde birleşip yapraklı bir tünel çatısı yapar. Sakal yosunu saçakları sarkar.
    Koridor (|x| < 8.5) içinde her şey z ≥ 9.6 (oyunda zemin -0.4 → y ≥ 9.2)."""
    reset()
    rnd = random.Random(17)
    m_kab, m_yos, m_yap, m_yap2, m_sak = M('kabuk'), M('yosun'), M('yaprak', 0.85), M('yaprak_acik', 0.85), M('yosun_koyu')
    bm = bmesh.new()

    def bez(p0, p1, p2, n):
        out = []
        for i in range(n + 1):
            t = i / n
            out.append(Vector(p0) * (1 - t) ** 2 + Vector(p1) * 2 * t * (1 - t) + Vector(p2) * t * t)
        return out

    tips = []
    for side, y0 in ((-1, -0.6), (1, 0.7)):
        X = 13.0 * side
        pts = bez((X, y0, -1.0), (X, y0, 10.5), (side * 1.5, y0 * 0.4, 17.0), 20)
        radii = []
        for i, p in enumerate(pts):
            t = i / (len(pts) - 1)
            radii.append(max(0.28, 1.25 - 1.0 * t) + 1.1 * math.exp(-max(p.z, 0) / 1.6))

        def rfn(i, a, p):
            lobes = max(0.0, math.cos(5 * a + 0.6)) ** 2 * 0.5 * math.exp(-max(p.z, 0) / 2.0)
            return 1.0 + lobes + 0.045 * math.sin(14 * a + p.z * 0.35)

        tube(bm, pts, radii, sides=18, mi=0, rfn=rfn)
        tips.append(pts[-1])
        # yüzey kökleri: kısa, kalın, toprağa dalar
        for k in range(5):
            a = 2 * math.pi * k / 5 + 0.6 + rnd.uniform(-0.2, 0.2)
            d = Vector((math.cos(a), math.sin(a), 0))
            base = Vector((X, y0, 0.0))
            rp = curve_pts(base + d * 1.4 + Vector((0, 0, 1.0)), base + d * 3.8 + Vector((0, 0, -0.7)), bow=(0, 0, 0.2), n=5)
            tube(bm, rp, [0.7, 0.64, 0.57, 0.5, 0.43, 0.36], sides=9, mi=0)
        # ray boyunca (±y) uzanan iki yan dal: tünel çatısını genişletir
        for sy in (-1, 1):
            i0 = 14
            b0 = pts[i0]
            tip = b0 + Vector((-side * 2.0, sy * 4.2, 2.4))
            bp = curve_pts(b0, tip, bow=(0, 0, 0.5), n=5)
            tube(bm, bp, [0.42, 0.36, 0.3, 0.24, 0.18, 0.13], sides=8, mi=0)
            tips.append(tip)
    # yaprak örtüsü: kemerin tepesini ve yan dalları örten yassı kümeler
    clumps = [(-11.5, 0.0, 13.2, 2.6), (11.5, 0.3, 13.4, 2.6), (-7.5, -1.5, 16.5, 3.0), (7.5, 1.2, 16.6, 3.0),
              (-3.0, 0.8, 18.6, 3.3), (2.5, -0.9, 18.8, 3.3)]
    for t in tips[1:3] + tips[4:]:
        clumps.append((t.x, t.y, t.z + 0.6, 2.7))
    for i, (x, y, z, s) in enumerate(clumps):
        blob(bm, (x, y, z), s, sc=(1.25, 1.2, 0.55), sub=3, amp=0.3, freq=1.5, seed=40 + i, mi=2 if i % 3 else 3, flat_bottom=0.55)
    # sakal yosunu: dal altlarından sarkan ince şeritler
    for i in range(22):
        x = rnd.uniform(-10.5, 10.5)
        y = rnd.uniform(-2.5, 2.5)
        top = 15.5 - 0.035 * x * x + rnd.uniform(-0.4, 0.4)
        L = min(rnd.uniform(1.2, 3.2), top - 9.8)
        if L < 0.5:
            continue
        w = rnd.uniform(0.14, 0.26)
        prev = None
        for s in range(5):
            t = s / 4
            zz = top - L * t
            ww = w * (1 - 0.8 * t)
            sw = 0.1 * math.sin(t * 3 + i)
            a = bm.verts.new((x - ww / 2 + sw, y, zz))
            b = bm.verts.new((x + ww / 2 + sw, y + 0.04, zz))
            if prev:
                f = bm.faces.new((prev[0], prev[1], b, a))
                f.material_index = 4
            prev = (a, b)
    o = _obj('kemer', bm, [m_kab, m_yos, m_yap, m_yap2, m_sak], angle=60)
    moss_paint(o, 1, up=0.42, zmax=3.2, nscale=0.22)
    moss_paint(o, 1, up=0.8, nscale=0.5)
    finish(budget=7000, lods=False)


# ----------------------------------------------------------------------------- kılıç eğreltisi
def egrelti(seed=11):
    """Kılıç eğreltisi öbeği: vazo biçiminde kemerlenen 14 yaprak, her birinde karşılıklı yaprakçıklar."""
    reset()
    rnd = random.Random(seed)
    m_d, m_a, m_s = M('egrelti', 0.8), M('egrelti_acik', 0.8), M('kabuk_koyu')
    bm = bmesh.new()
    N = 12
    for k in range(N):
        yaw = 2 * math.pi * k / N + rnd.uniform(-0.2, 0.2)
        inner = k % 3 == 0
        L = rnd.uniform(1.0, 1.35) * (0.8 if inner else 1.0)
        el0 = rnd.uniform(1.15, 1.35) if inner else rnd.uniform(0.85, 1.1)   # yataydan yükselme açısı
        d = Vector((math.cos(yaw), math.sin(yaw), 0))
        sd = Vector((-math.sin(yaw), math.cos(yaw), 0))
        S = 10
        ds = L / S
        p = Vector((0, 0, 0.0))
        rach = [p.copy()]
        dirs = []
        for s in range(S):
            el = el0 - 1.5 * (s / S) ** 1.3
            v = d * math.cos(el) + Vector((0, 0, math.sin(el)))
            dirs.append(v)
            p = p + v * ds
            rach.append(p.copy())
        # sap (ince şerit)
        prev = None
        for s, q in enumerate(rach):
            w = 0.012 * (1 - s / S) + 0.004
            a = bm.verts.new(q - sd * w)
            b = bm.verts.new(q + sd * w)
            if prev:
                f = bm.faces.new((prev[0], prev[1], b, a))
                f.material_index = 2 if s < 3 else 0
            prev = (a, b)
        # yaprakçıklar
        for s in range(2, S):
            t = s / S
            base = rach[s]
            fwd = dirs[min(s, S - 1)]
            lp = 0.3 * L * math.sin(math.pi * (0.1 + 0.85 * t)) ** 0.7
            wp = 0.24 * lp
            for sgn in (-1, 1):
                out = (sd * sgn * 0.82 + fwd * 0.55 - Vector((0, 0, 0.12))).normalized()
                tipv = base + out * lp
                mid = base + out * lp * 0.45
                nrm = out.cross(fwd).normalized() * sgn
                lw = bm.verts.new(mid + fwd * wp * 0.6)
                rw = bm.verts.new(mid - fwd * wp * 0.4 + Vector((0, 0, -0.01)))
                b0 = bm.verts.new(base)
                tv = bm.verts.new(tipv)
                f = bm.faces.new((b0, lw, tv, rw))
                f.material_index = 0 if t < 0.55 else 1
    _obj('egrelti', bm, [m_d, m_a, m_s], smooth=True, angle=85)
    finish(budget=1400, lods=False)


# ----------------------------------------------------------------------------- parlayan mantarlar
def mantar(seed=21):
    """Biyolüminesan mantar öbeği: kavisli saplar, kenarı kıvrık şapkalar, parlak lamel altı."""
    reset()
    rnd = random.Random(seed)
    m_sap, m_sap_k, m_alt = M('mantar_sap', 0.6), M('mantar_sapka', 0.5), M('mantar_alt', 0.5)
    bm = bmesh.new()
    items = [(0.0, 0.0, 0.95, 0.42), (0.55, 0.28, 0.62, 0.28), (-0.45, 0.35, 0.5, 0.24),
             (0.2, -0.5, 0.4, 0.2), (-0.35, -0.3, 0.72, 0.31), (0.7, -0.25, 0.3, 0.15)]
    for i, (x, y, h, cr) in enumerate(items):
        bx = rnd.uniform(-0.12, 0.12) * h
        by = rnd.uniform(-0.12, 0.12) * h
        sr = cr * 0.24
        lathe_bm(bm, [(sr * 1.35, -0.15), (sr * 1.1, 0.0), (sr, h * 0.4), (sr * 0.85, h * 0.85), (sr * 0.8, h)],
                 center=(x, y, 0), sides=8, mi=0, bend=(bx, by), cap_top=False)
        cx, cy, cz = x + bx, y + by, h
        # şapka: yarım kubbe, kenar içe kıvrık
        prof = [(cr * 0.92, cz - cr * 0.12), (cr, cz - cr * 0.02), (cr * 0.94, cz + cr * 0.22),
                (cr * 0.72, cz + cr * 0.48), (cr * 0.4, cz + cr * 0.64), (0.001, cz + cr * 0.7)]
        lathe_bm(bm, prof, center=(cx, cy, 0), sides=13, mi=1,
                 rim_fn=lambda k, a, ri, i=i: 1.0 + 0.04 * math.sin(5 * a + i), cap_top=False)
        # alt yüz (lameller): kenardan sapa
        lathe_bm(bm, [(cr * 0.92, cz - cr * 0.12), (cr * 0.5, cz - cr * 0.02), (sr * 0.9, cz + cr * 0.06)],
                 center=(cx, cy, 0), sides=13, mi=2, cap_top=False)
    o = _obj('mantar', bm, [m_sap, m_sap_k, m_alt], angle=70)
    # alt yüzlerin normalleri aşağı baksın
    finish(budget=2200, lods=False)


# ----------------------------------------------------------------------------- devrik kütük
def kutuk(seed=31):
    """≈8 m devrik, yosunlu kütük: bir ucu testereyle kesik (yıllık halkalar), öbür ucu kırık; raf mantarları."""
    reset()
    rnd = random.Random(seed)
    m_kab, m_yos, m_odun, m_raf = M('kabuk_koyu'), M('yosun'), M('odun', 0.8), M('raf_mantar', 0.7)
    bm = bmesh.new()
    L = 8.0
    n = 24
    pts = [Vector((-L / 2 + L * i / n, 0.22 * math.sin(i / n * 3.2), 0.55 - 0.1 * i / n)) for i in range(n + 1)]
    radii = [0.78 - 0.22 * i / n for i in range(n + 1)]

    def rfn(i, a, p):
        r = 1.0 + 0.05 * math.sin(11 * a + i * 0.7) + 0.05 * noise.noise(Vector((a * 1.5, i * 0.4, 3.3)))
        if i == n:  # kırık uç
            r *= 0.55 + 0.45 * abs(math.sin(3 * a + 1.3))
        return r

    rings = tube(bm, pts, radii, sides=24, mi=0, rfn=rfn, cap_end=False)
    # kesik uç: içe doğru halkalı yüz (dış halka kabuk, iç odun)
    t0 = (pts[1] - pts[0]).normalized()
    c = bm.verts.new(pts[0] - t0 * 0.02)
    inner = []
    for v in rings[0]:
        inner.append(bm.verts.new(pts[0] + (v.co - pts[0]) * 0.88 - t0 * 0.02))
    for k in range(24):
        j = (k + 1) % 24
        f = bm.faces.new((rings[0][j], rings[0][k], inner[k], inner[j]))
        f.material_index = 0
        f = bm.faces.new((inner[j], inner[k], c))
        f.material_index = 2
    # kırık uç: kırık lifler — sivri dişler
    tip = pts[-1]
    tN = (pts[-1] - pts[-2]).normalized()
    for k in range(24):
        j = (k + 1) % 24
        sp = bm.verts.new(tip + (rings[-1][k].co - tip) * 0.4 + tN * (0.15 + 0.35 * abs(math.sin(k * 1.7))))
        f = bm.faces.new((rings[-1][k], rings[-1][j], sp))
        f.material_index = 2
    # yana uzanan kırık dal kütüğü
    tube(bm, curve_pts((1.2, 0.0, 0.9), (2.0, -1.1, 1.9), bow=(0, 0, 0.2), n=4), [0.2, 0.17, 0.14, 0.11, 0.08], sides=8, mi=0)
    # raf mantarları (yarım disk raflar)
    for k in range(5):
        x = rnd.uniform(-3.0, 2.5)
        a = rnd.choice([-1, 1]) * rnd.uniform(0.9, 1.6)
        rr = 0.7 - 0.02 * (x + 4)
        pos = Vector((x, math.sin(a) * rr, 0.5 + math.cos(a) * rr * 0.3))
        s = rnd.uniform(0.16, 0.28)
        out = Vector((0, math.copysign(1, math.sin(a)), 0))
        prev = None
        segs = 8
        for q in range(segs + 1):
            u = math.pi * q / segs
            e = pos + Vector((math.cos(u) * s * 1.3, 0, 0)) + out * (math.sin(u) * s)
            top = bm.verts.new(e + Vector((0, 0, 0.04)))
            bot = bm.verts.new(e - Vector((0, 0, 0.03)))
            if prev:
                f = bm.faces.new((prev[0], prev[1], bot, top))
                f.material_index = 3
                f = bm.faces.new((prev[0], top, bm.verts.new(pos + Vector((0, 0, 0.04)))))
                f.material_index = 3
            prev = (top, bot)
    o = _obj('kutuk', bm, [m_kab, m_yos, m_odun, m_raf], angle=60)
    moss_paint(o, 1, up=0.35, nscale=0.6, bias=0.1)
    finish(budget=2200, lods=False)


# ----------------------------------------------------------------------------- yosunlu kayalar
def kaya(seed=41):
    """Üç yosunlu iri kaya; üst yüzler kalın yosunlu."""
    reset()
    m_kaya, m_yos = M('kaya', 0.95), M('yosun')
    bm = bmesh.new()
    blob(bm, (0, 0, 0.55), 1.5, sc=(1.25, 1.0, 0.78), sub=4, amp=0.3, freq=0.9, seed=seed, mi=0, flat_bottom=0.35)
    blob(bm, (1.9, 0.9, 0.3), 0.85, sc=(1.1, 1.0, 0.7), sub=3, amp=0.3, freq=1.1, seed=seed + 1, mi=0, flat_bottom=0.3)
    blob(bm, (-1.5, -1.1, 0.2), 0.6, sc=(1.0, 1.2, 0.7), sub=3, amp=0.3, freq=1.2, seed=seed + 2, mi=0, flat_bottom=0.3)
    o = _obj('kaya', bm, [m_kaya, m_yos], angle=40)
    moss_paint(o, 1, up=0.5, nscale=0.35)
    finish(budget=2200, lods=False)


# ----------------------------------------------------------------------------- uzak uçurum
def ucurum(seed=51):
    """≈220 m genişliğinde, ≈130 m yüksek yosunlu uçurum duvarı; ortada şelale yarığı (x≈0).
    Raya bakan yüz -Y (oyunda +z… kod döndürür). Uzaktan görülür, düşük poligon."""
    reset()
    m_kaya, m_yos, m_yap = M('ucurum', 0.95), M('yosun'), M('yaprak', 0.9)
    bm = bmesh.new()
    W, NX, NZ = 230.0, 46, 22
    grid = []
    for j in range(NZ + 1):
        row = []
        v = j / NZ
        for i in range(NX + 1):
            u = i / NX
            x = (u - 0.5) * W
            top = 120 + 26 * fbm((x * 0.012, 0.3, 0.0), 1.0) + 16 * math.sin(u * 5.0)
            top -= 22 * math.exp(-(x / 14) ** 2)          # şelale yarığı
            top *= 1 - 0.55 * abs(u - 0.5) ** 2            # kenarlara doğru alçalır
            z = -12 + v * (top + 12)
            # yüz: katmanlı kaya sırtları, yarıkta içe çekik
            y = 7 * fbm((x * 0.025, z * 0.03, 1.0)) + 2.0 * math.sin(z * 0.09 + x * 0.03)
            y += 14 * math.exp(-(x / 16) ** 2)
            if j == NZ:
                y += 8                                    # tepe geriye kıvrılır
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for j in range(NZ):
        for i in range(NX):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            f.material_index = 0
    # tepe orman örtüsü: yassı ağaç kümeleri
    rnd = random.Random(seed)
    for k in range(16):
        x = (k / 15 - 0.5) * W * 0.92 + rnd.uniform(-5, 5)
        if abs(x) < 12:
            continue
        u = x / W + 0.5
        top = 120 + 26 * fbm((x * 0.012, 0.3, 0.0), 1.0) + 16 * math.sin(u * 5.0)
        top *= 1 - 0.55 * abs(u - 0.5) ** 2
        blob(bm, (x, 14, top + 4), 9 + rnd.uniform(0, 4), sc=(1.2, 1.0, 0.7), sub=2, amp=0.3, seed=seed + k, mi=2)
    o = _obj('ucurum', bm, [m_kaya, m_yos, m_yap], angle=45)
    moss_paint(o, 1, up=0.6, nscale=0.02)
    finish(budget=4000, lods=False)

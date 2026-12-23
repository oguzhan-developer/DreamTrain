"""Volkanik Cam Dünyası doğa modelleri: obsidyen kuleler, kaya, halat lav, kömür ağaç, gümüş kılıç otu, fumarol, kor kuşu;
uzakta yanardağ ve sırt (models/volkan_{obsidyen,cam,kaya,halat,agac,kilicotu,fumarol,kus,yanardag,sirt}.py)."""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, noise

from volkan_ortak import M, TAU, UP, V, Kit, ash_tint, boulder, done, fbm, mixc, smooth, start, tint


def nz(x, y, s=0.0, f=0.35):
    return noise.noise(V((x * f, y * f, s)))


# ----------------------------------------------------------------------------- obsidyen (konkoidal kırık)
def _shard(name, base, h, r, lean, seed, scoops=7, sides=6, sub=4):
    """Uca doğru sivrilen cam blok: dışbükey gövdeden büyük kürelerle istiridye kabuğu gibi kırıklar koparılır."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    rings = []
    a0 = rnd.uniform(0, TAU)
    ang = [a0 + TAU * (i + rnd.uniform(-0.22, 0.22)) / sides for i in range(sides)]
    rad = [rnd.uniform(0.75, 1.15) for _ in range(sides)]
    tip = rnd.uniform(0, TAU)
    for t, s in ((-0.12, 1.12), (0.35, 0.92), (0.72, 0.6)):
        rings.append([bm.verts.new((math.cos(a) * r * s * q, math.sin(a) * r * s * q * 0.8, h * t + rnd.uniform(-0.05, 0.05) * h * (t > 0))) for a, q in zip(ang, rad)])
    top = [bm.verts.new((math.cos(tip) * r * 0.28 * k, math.sin(tip) * r * 0.28 * k, h * z)) for k, z in ((1, 1.0), (-0.7, 0.93))]
    hull = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    bmesh.ops.delete(bm, geom=[g for g in hull['geom_interior'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(M('obsidyen'))
    cutters = []
    for i in range(scoops):
        t = 0.08 + 0.8 * (i + rnd.uniform(0.1, 0.9)) / scoops
        a = a0 + i * 2.39996 + rnd.uniform(-0.4, 0.4)
        R = r * rnd.uniform(1.3, 2.6)
        rr = r * (1.0 - 0.62 * t)
        d = V((math.cos(a), math.sin(a) * 0.8, rnd.uniform(0.0, 0.5))).normalized()
        c = V((0, 0, h * t)) + d * (rr * rnd.uniform(0.6, 0.78) + R)
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.0)
        strike = (-d + UP * rnd.uniform(0.35, 0.8)).normalized()    # darbe noktası: halkalar buradan yayılır
        for v in b.verts:
            n = v.co.normalized()
            w = math.acos(max(-1, min(1, n.dot(strike))))
            v.co = n * R * (1 - 0.014 * math.sin(w * 21.0) * smooth(0.1, 0.5, w))
            v.co.z *= 1.35
            v.co += c
        cm = bpy.data.meshes.new('kes')
        b.to_mesh(cm)
        b.free()
        co = bpy.data.objects.new('kes', cm)
        cm.materials.append(M('obsidyen'))
        bpy.context.collection.objects.link(co)
        cutters.append(co)
        m = o.modifiers.new('b', 'BOOLEAN')
        m.operation = 'DIFFERENCE'
        m.solver = 'EXACT'
        m.object = co
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=m.name)
    for c in cutters:
        bpy.data.objects.remove(c)
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(2.2), verts=bm.verts[:], edges=bm.edges[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.006 * r)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.transform(Matrix.Translation(V(base)) @ Matrix.Rotation(lean[0], 4, 'X') @ Matrix.Rotation(lean[1], 4, 'Y'))
    return o


def _join(objs, name, angle=24):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    return o


def glass_tint(o, scale=0.5):
    """Cam damarları: yer yer kızıl-kahve (demirli obsidyen) bantlar, uçlarda incelen açıklık."""
    def fn(p, n, slot):
        if slot != 'obsidyen':
            return 1.0
        q = p * scale
        band = noise.noise(V((q.x * 0.6, q.y * 0.6, q.z * 1.6 + 1.2 * noise.noise(q * 0.7))))
        k = smooth(0.12, 0.34, band)
        return mixc((0.68, 0.70, 0.78), (1.0, 0.42, 0.34), k * 0.75)
    tint(o, fn)


def _chips(k, n, rmin, rmax, seed, r=(0.25, 0.6)):
    rnd = random.Random(seed)
    for i in range(n):
        a = TAU * (i + rnd.uniform(-0.3, 0.3)) / n
        d = rnd.uniform(rmin, rmax)
        s = rnd.uniform(*r)
        boulder(k, (math.cos(a) * d, math.sin(a) * d * 0.8, s * 0.15), s, seed * 11 + i, 'obsidyen', sc=(1.3, 0.8, 0.75), cuts=7, col=rnd.uniform(0.7, 0.9), depth=0.62)


def obsidyen():
    """Yol kenarı obsidyen kule öbeği, ≈12 m."""
    start(view=(0.6, -1.0, 0.16), dist=2.2)
    ob = [
        _shard('a', (0, 0, 0), 12.2, 2.3, (0.03, 0.09), 5, scoops=9),
        _shard('b', (2.5, -0.9, 0), 7.6, 1.6, (0.14, 0.34), 8, scoops=6),
        _shard('c', (-2.2, -0.5, 0), 8.8, 1.7, (0.08, -0.24), 13, scoops=7),
        _shard('d', (0.7, -2.4, 0), 4.6, 1.25, (0.42, 0.1), 21, scoops=5),
        _shard('e', (-0.9, 2.0, 0), 6.6, 1.5, (-0.3, -0.06), 34, scoops=5),
    ]
    k = Kit()
    _chips(k, 11, 3.2, 5.0, 3)
    o = _join(ob + [k.build('kirik', angle=20)], 'obsidyen')
    glass_tint(o, 0.35)
    done(o, 5200, lods=True, ao_dist=1.8, strength=0.7)


def cam():
    """Yakın plan: alçak, jilet gibi obsidyen kırıkları, ≈2.4 m."""
    start(view=(0.6, -1.0, 0.3), dist=2.3)
    ob = [
        _shard('a', (0, 0, 0), 2.6, 0.62, (0.1, 0.2), 41, scoops=5, sub=3),
        _shard('b', (-0.65, -0.2, 0), 1.9, 0.5, (0.12, -0.42), 42, scoops=4, sub=3),
        _shard('c', (0.6, -0.45, 0), 1.35, 0.42, (0.5, 0.4), 43, scoops=3, sub=3),
        _shard('d', (0.15, 0.6, 0), 1.6, 0.45, (-0.5, 0.1), 44, scoops=3, sub=3),
    ]
    k = Kit()
    _chips(k, 7, 0.95, 1.5, 6, r=(0.12, 0.26))
    o = _join(ob + [k.build('kirik', angle=20)], 'cam')
    glass_tint(o, 1.3)
    done(o, 1500, ao_dist=0.5, strength=0.7)


# ----------------------------------------------------------------------------- kaya ve halat lav
def kaya():
    start(view=(0.6, -1.0, 0.35), dist=2.3)
    k = Kit()
    for i, (x, y, z, r, sc) in enumerate(((0, 0, 0.75, 1.9, (1.1, 0.95, 0.95)), (2.1, -0.8, 0.3, 1.1, (1, 1.1, 0.85)), (-1.7, -1.1, 0.25, 0.95, (1.2, 0.9, 0.8)),
                                          (-1.2, 1.3, 0.35, 1.15, (1, 1, 0.9)), (0.8, -1.9, 0.1, 0.55, (1, 1, 0.8)), (2.9, 0.7, 0.05, 0.45, (1, 1, 1)), (-2.9, -0.2, 0.05, 0.4, (1, 1, 1)))):
        boulder(k, (x, y, z), r * 1.25, 70 + i, sc=sc, cuts=11 if r > 0.8 else 8, depth=0.6)
    for x, y, yaw, L, r in ((1.0, 1.7, 0.5, 2.4, 0.42), (-2.2, 0.5, 2.0, 1.7, 0.36), (1.6, -1.9, -0.5, 1.5, 0.33)):     # kırık sütun parçaları
        d = V((math.cos(yaw), math.sin(yaw), 0.12)).normalized()
        c = V((x, y, r * 0.75))
        k.tube([c - d * L / 2, c - d * (L / 2 - 0.06), c + d * (L / 2 - 0.06), c + d * L / 2], [r * 0.86, r, r, r * 0.86], 'bazalt', 0.9, sides=6)
    o = k.build('kaya', angle=25)
    ash_tint(o, scale=0.5, amount=0.6, base=1.0)
    done(o, 1500, ao_dist=1.0, strength=0.85)


def halat():
    """Pahoehoe: üst üste binmiş, kıvrım kıvrım donmuş lav dilleri; önlerindeki yarıktan kor görünür."""
    start(view=(0.5, -1.0, 0.45), dist=2.2)
    k = Kit()

    def lobe(c, L, W, H, yaw, seed, folds=8, nu=9):
        """Tek dil: arkadan (+y) burna (-y); üstünde burna doğru kavislenen halat kıvrımları."""
        c = V(c)
        R = Matrix.Rotation(yaw, 3, 'Z')
        ns = folds * 4
        k.new_group()
        rows = []

        def half(t):       # yarı genişlik: arkada dar, burunda yuvarlak
            return W * min(1.0, (0.8 + 0.35 * t)) * (1 - 0.42 * max(0.0, (t - 0.55) / 0.45) ** 2.2) * (1 + 0.1 * noise.noise(V((t * 3, seed, 1))))
        for i in range(ns + 1):
            t = i / ns
            row = []
            for j in range(nu):
                u = -1 + 2 * j / (nu - 1)
                bow = 0.34 * W * (1 - u * u) * smooth(0, 0.3, t)          # ortası önde: yay biçimi
                y = L * (0.5 - t) - bow
                x = u * half(t) + 0.12 * W * math.sin(t * 2.6 + seed)
                dome = (1 - abs(u) ** 2.6) * (0.55 + 0.45 * smooth(0.15, 0.75, t)) * smooth(-0.04, 0.3, t) * (1 - smooth(0.9, 1.0, t) * 0.75)
                f = i % 4
                fold = (0.0, 0.8, 1.0, 0.55)[f] * max(0.0, 0.6 + 1.1 * noise.noise(V((t * 4, u * 1.1, seed * 3)))) * smooth(0.12, 0.35, t) * (1 - abs(u) ** 2.2) * (1 - smooth(0.93, 1, t))
                z = H * dome + 0.2 * H * fold - 0.12
                row.append((c + R @ V((x, y, z)), 0.62 + 0.38 * (0.0, 0.9, 1.0, 0.6)[f] if 0.12 < t < 0.95 else 0.85))
            rows.append(row)
        for i in range(ns):
            for j in range(nu - 1):
                A, B, C, D = rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]
                k.face([A[0], B[0], C[0], D[0]], 'bazalt', [A[1], B[1], C[1], D[1]], out=UP)
        # burun altındaki yarıktan görünen kor
        pts, rr = [], []
        for h, (p, _) in enumerate(rows[-1]):
            u = -1 + 2 * h / (nu - 1)
            if abs(u) < 0.95:
                pts.append(V((p.x, p.y, c.z + 0.05 + 0.02 * math.sin(h * 2.1 + seed))) + R @ V((0, 0.05, 0)))
                rr.append(0.015 + 0.075 * (1 - abs(u) ** 1.5) * (1 + 0.3 * math.sin(h * 2.7 + seed)))
        k.tube(pts, rr, 'kor', 1.0, sides=5)

    lobe((0.1, 0.7, 0), 3.6, 2.1, 0.8, 0.1, 1, folds=6, nu=9)
    lobe((-1.7, -0.3, 0), 2.6, 1.35, 0.55, -0.55, 2, folds=5)
    lobe((1.75, -0.5, 0), 2.7, 1.45, 0.62, 0.5, 3, folds=5)
    lobe((-0.1, -1.7, 0), 1.9, 1.1, 0.46, -0.08, 4, folds=4, nu=7)
    o = k.build('halat', angle=75)
    ash_tint(o, scale=0.7, amount=0.35, base=0.5)
    done(o, 2400, ao_dist=0.5, strength=0.8)


# ----------------------------------------------------------------------------- kömür ağaç
def agac(seed=4):
    start(view=(0.6, -1.0, 0.12), dist=2.2)
    rnd = random.Random(seed)
    k = Kit()

    def bark(i, h, p):
        return 1.0 + 0.13 * noise.noise(V((h * 1.7, p.z * 0.8, 3.0))) + (0.10 if h % 2 else -0.06)

    def col(p):
        return 0.65 + 0.35 * noise.noise(p * 2.3) + 0.2 * smooth(3, 9, p.z)

    def limb(p, d, L, r, lv, sides):
        n = 5 if lv == 0 else 4 if lv == 1 else 3
        pts, rr = [p], [r]
        q, dd = p.copy(), d.copy()
        for i in range(n):
            dd = (dd + V((rnd.uniform(-0.3, 0.3) if lv else rnd.uniform(-0.16, 0.16), rnd.uniform(-0.3, 0.3) if lv else rnd.uniform(-0.16, 0.16), 0.14 if lv else 0.1))).normalized()
            q = q + dd * L / n
            pts.append(q.copy())
            rr.append(r * (1 - 0.62 * (i + 1) / n))
        broken = lv > 0 and rnd.random() < 0.35
        if not broken:
            rr[-1] = r * 0.12
        k.tube(pts, rr, 'komur', col, sides=sides, rfn=bark if lv < 2 else None, cap0=False)
        if lv == 0:
            trunk.append((pts, rr))
        if broken:            # kırık uçta sönmemiş kor
            t = (pts[-1] - pts[-2]).normalized()
            k.tube([pts[-1] - t * 0.02, pts[-1] + t * 0.03], [rr[-1] * 0.7, rr[-1] * 0.45], 'kor', 0.9, sides=5)
        if lv >= 2:
            return
        m = (6, 4)[lv]
        for i in range(m):
            t = (0.42 + 0.58 * (i + 0.6) / m) if lv == 0 else 0.35 + 0.6 * (i + 0.5) / m
            f = t * n
            a = min(n - 1, int(f))
            b = pts[a].lerp(pts[a + 1], f - a)
            az = i * 2.4 + rnd.uniform(-0.5, 0.5) + lv
            ax = (pts[a + 1] - pts[a]).normalized()
            o1 = ax.orthogonal().normalized()
            o1.rotate(Matrix.Rotation(az, 3, ax))
            nd = (ax * 0.55 + o1 * 0.95 + UP * 0.22).normalized()
            limb(b, nd, L * (0.52 if lv == 0 else 0.6) * rnd.uniform(0.8, 1.15), rr[a] * 0.6, lv + 1, max(3, sides - 3))

    trunk = []
    limb(V((0, 0, -0.4)), V((0.12, 0.05, 1)), 7.6, 0.8, 0, 14)
    for i in range(6):          # kökler
        a = TAU * i / 6 + rnd.uniform(-0.3, 0.3)
        d = V((math.cos(a), math.sin(a), 0))
        L = rnd.uniform(1.3, 2.1)
        k.tube([d * 0.3 + UP * 1.1, d * 0.62 + UP * 0.42, d * (0.62 + L * 0.5) + UP * 0.1, d * (0.62 + L) + UP * -0.3], [0.4, 0.33, 0.2, 0.06], 'komur', col, sides=6, cap0=False)
    # gövdede ince kor yarıkları: yüzeyden hafif taşan iğ biçimli çizgiler
    for i, (a, z0, L) in enumerate(((-1.9, 0.5, 1.5), (-0.9, 1.0, 1.1), (0.7, 0.7, 1.3), (2.3, 0.5, 1.2), (3.6, 1.2, 0.9))):
        pts, rr = [], []
        for h in range(6):
            t = h / 5
            z = z0 + L * t
            tp, tr = trunk[0]
            seg_ = next(q for q in range(len(tp) - 1) if tp[q + 1].z >= z)
            f = (z - tp[seg_].z) / (tp[seg_ + 1].z - tp[seg_].z)
            c, rad = tp[seg_].lerp(tp[seg_ + 1], f), (tr[seg_] + (tr[seg_ + 1] - tr[seg_]) * f) * 0.97
            aa = a + 0.12 * math.sin(h * 1.9 + i)
            pts.append(c + V((math.cos(aa), math.sin(aa), 0)) * rad)
            rr.append(0.006 + 0.05 * math.sin(math.pi * t))
        k.tube(pts, rr, 'kor', 1.0, sides=4)
    o = k.build('agac', angle=50)
    ash_tint(o, scale=0.6, amount=0.4, slots=('komur',), base=0.6)
    done(o, 3200, lods=True, ao_dist=0.8, strength=0.6)


# ----------------------------------------------------------------------------- gümüş kılıç otu
def kilicotu():
    """Kül içinde yetişen gümüş yapraklı rozetler; biri şarap rengi çiçek sapı çıkarmış."""
    start(view=(0.6, -1.0, 0.45), dist=2.2)
    rnd = random.Random(7)
    k = Kit()

    def rosette(c, s, n=26):
        c = V(c)
        for i in range(n):
            a = i * 2.39996
            t = i / (n - 1)               # 0 dış → 1 iç
            el = 0.25 + 1.05 * t + rnd.uniform(-0.08, 0.08)
            L = s * (1.0 - 0.32 * t) * rnd.uniform(0.9, 1.08)
            d = V((math.cos(a), math.sin(a), 0))
            sd = V((-d.y, d.x, 0))
            g = []
            for u, w in ((0.0, 0.05), (0.35, 0.078), (0.75, 0.05), (1.0, 0.004)):
                e = el - 0.5 * u * (1 - t * 0.6)
                p = c + d * (L * u * math.cos(e)) + UP * (L * u * math.sin(e) + 0.05 * s)
                g.append([p - sd * w * s, p - UP * w * s * 0.35, p + sd * w * s])
            tone = rnd.uniform(0.78, 1.0)
            k.new_group()
            for q in range(3):
                for h in range(2):
                    k.face([g[q][h], g[q + 1][h], g[q + 1][h + 1], g[q][h + 1]], 'gumus' if q else 'gumus_koyu', tone * (0.8 + 0.2 * (q > 1)), out=UP)

    rosette((0, 0, 0), 1.0, 30)
    rosette((1.15, 0.55, 0), 0.62, 20)
    rosette((-0.85, 0.8, 0), 0.7, 22)
    k.tube([V((0, 0, 0.1)), V((0.03, 0.02, 0.8)), V((0.0, 0.06, 1.6)), V((-0.05, 0.08, 2.35))], [0.075, 0.07, 0.05, 0.02], 'gumus_koyu', 0.9, sides=6)
    for i in range(46):          # çiçek başakları sarmal dizilir
        t = i / 45
        z = 0.62 + 1.72 * t
        a = i * 2.39996
        r = 0.27 * (1 - 0.72 * t) * (0.7 + 0.3 * smooth(0, 0.2, t))
        c = V((-0.04 * t + math.cos(a) * r, 0.07 * t + math.sin(a) * r, z + 0.03))
        d = V((math.cos(a), math.sin(a), 0.35)).normalized()
        s = 0.078 * (1 - 0.45 * t)
        p1, p2 = d.orthogonal().normalized(), d.cross(d.orthogonal().normalized())
        ring = [c + (p1 * math.cos(TAU * h / 5) + p2 * math.sin(TAU * h / 5)) * s for h in range(5)]
        k.new_group()
        for h in range(5):
            k.face([ring[h], ring[(h + 1) % 5], c + d * s * 0.75], 'cicek', rnd.uniform(0.75, 1.0), out=d)
            k.face([ring[(h + 1) % 5], ring[h], c - d * s * 1.6], 'gumus_koyu', 0.8, out=-d + UP * 0.01)
    o = k.build('kilicotu', angle=30)
    done(o, 1500, ao_dist=0.35, strength=0.6)


# ----------------------------------------------------------------------------- fumarol
def fumarol():
    """Sıçrama konisi: damla damla yığılmış ağız, kükürt kabuğu, içinde kor. Ağız ≈ z 3.1."""
    start(view=(0.6, -1.0, 0.4), dist=2.2)
    rnd = random.Random(9)
    k = Kit()
    N = 30
    # sıçrayan damlaların üst üste yığdığı boğum boğum koni: her kat bir alttakinin üstüne taşar
    prof = [(3.5, -0.5), (3.0, 0.02), (2.45, 0.22)]
    for i in range(8):
        t = i / 7
        z, r = 0.32 + 2.55 * t, 2.05 - 1.2 * t ** 0.8
        prof += [(r * 1.05, z), (r * 0.93, z + 0.2)]
    prof += [(0.72, 3.2), (0.5, 3.1), (0.42, 2.6), (0.38, 2.1)]
    top = len(prof) - 3
    rings = []
    for i, (r, z) in enumerate(prof):
        ring = []
        for j in range(N):
            a = TAU * j / N
            q3 = V((math.cos(a) * 2.1, math.sin(a) * 2.1, z * 1.6))
            lump = 0.20 * noise.noise(q3) + 0.17 * noise.noise(q3 * 2.3)
            q = 1 + lump * (1.0 if 2 < i < top else 0.5)
            zz = z + (0.18 * noise.noise(q3 * 1.3 + V((5, 0, 0))) if 2 < i < top else 0) + (0.2 * noise.noise(V((math.cos(a) * 1.1 + 5, math.sin(a) * 1.1, 1))) if i >= top - 3 else 0)
            ring.append(V((math.cos(a) * r * q + 0.12 * z, math.sin(a) * r * q, zz)))
        rings.append(ring)

    def col(p):
        return 0.78 + 0.22 * noise.noise(p * 1.8)
    k.loft(rings, lambda i, h: 'kor' if i >= top + 1 else 'kukurt' if i >= 11 else 'bazalt', col, cap0=False, cap1=False)
    k.new_group()
    k.face([rings[-1][j] for j in range(N)], 'kor', 1.0, out=UP)
    for i in range(5):           # eteğe sıçramış lav topakları
        a = TAU * i / 5 + rnd.uniform(-0.3, 0.3)
        r = rnd.uniform(0.28, 0.55)
        boulder(k, (math.cos(a) * 3.0, math.sin(a) * 2.9, r * 0.2), r, 200 + i, sc=(1.1, 1.1, 0.7), cuts=8)
    o = k.build('fumarol', angle=48)
    ash_tint(o, scale=0.6, amount=0.3, base=1.0)

    def sulfur(p, n, slot):
        if slot != 'kukurt':
            return 1.0
        return mixc((0.10, 0.11, 0.29), (1, 0.84, 0.16), smooth(-0.15, 0.35, noise.noise(p * 1.9) * 0.7 + (p.z - 2.6) * 0.7))  # taban: bazalt rengi
    tint(o, sulfur)
    done(o, 3100, ao_dist=0.55, strength=0.95)


# ----------------------------------------------------------------------------- kor kuşu
def kus():
    """Kara tüylü yırtıcı; kanat ve kuyruk tüylerinin uçları kor. Baş -Y, kanatlar ±X açık (açıklık ≈ 4.4)."""
    start(view=(0.7, -1.0, 0.9), dist=2.0)
    k = Kit()
    body = [(-1.12, 0.03, 0.0), (-0.98, 0.1, 0.03), (-0.8, 0.15, 0.05), (-0.62, 0.135, 0.03), (-0.4, 0.2, 0.0), (-0.05, 0.25, -0.02), (0.35, 0.2, -0.01), (0.7, 0.1, 0.0), (0.9, 0.03, 0.0)]
    k.loft([[V((math.cos(TAU * j / 10) * r, y, z + math.sin(TAU * j / 10) * r * 0.85)) for j in range(10)] for y, r, z in body], 'tuy', lambda p: 0.75 + 0.25 * smooth(-0.2, 0.2, p.z))
    k.tube([V((0, -1.02, 0.03)), V((0, -1.2, 0.02)), V((0, -1.29, -0.05))], [0.07, 0.045, 0.006], 'tunc', 0.9, sides=6, cap0=False)
    for s in (-1, 1):
        k.box((s * 0.115, -0.9, 0.09), (0.03, 0.05, 0.035), 'kor', 1.0)

    def feather(root, d, L, w, tip='kor', n=UP):
        root, d = V(root), V(d).normalized()
        sd = d.cross(n).normalized()
        g = []
        for u, ww, dz in ((0, 0.45, 0), (0.45, 1.0, 0.03), (0.78, 0.85, 0.02), (1.0, 0.12, -0.04)):
            p = root + d * L * u + n * dz * L
            g.append((p - sd * w * ww, p + n * 0.012, p + sd * w * ww))
        k.new_group()
        for q in range(3):
            for h in range(2):
                k.face([g[q][h], g[q + 1][h], g[q + 1][h + 1], g[q][h + 1]], tip if q == 2 else 'tuy', (0.7, 0.9, 0.95)[q], out=n)
    for s in (-1, 1):
        # kol: omuz → bilek → el
        arm = [V((s * 0.15, -0.3, 0.04)), V((s * 0.75, -0.5, 0.16)), V((s * 1.35, -0.42, 0.14)), V((s * 1.75, -0.2, 0.1))]
        k.tube(arm, [0.11, 0.09, 0.06, 0.03], 'tuy', 0.9, sides=6)
        for i in range(6):       # el uçları (parmak tüyler)
            t = i / 5
            a = 0.12 + 1.15 * t
            feather(arm[3].lerp(arm[2], t * 0.8) + UP * 0.004 * i, (s * math.cos(a), math.sin(a), 0.05), 1.05 - 0.16 * t, 0.075)
        for i in range(8):       # kol uçları
            t = i / 7
            p = arm[2].lerp(arm[1], min(1, t * 2)) if t < 0.5 else arm[1].lerp(arm[0], (t - 0.5) * 2)
            feather(p + UP * 0.004 * i, (s * (0.35 - 0.3 * t), 1, 0), 0.92 - 0.16 * t, 0.115)
        for i in range(7):       # örtü tüyleri
            t = i / 6
            p = arm[2].lerp(arm[1], min(1, t * 2)) if t < 0.5 else arm[1].lerp(arm[0], (t - 0.5) * 2)
            feather(p + UP * 0.05, (s * (0.35 - 0.3 * t), 1, -0.06), 0.45, 0.11, tip='tuy')
    for i in range(7):           # kuyruk yelpazesi
        a = (i - 3) * 0.13
        feather((0.02 * (i - 3), 0.72, 0.01 - 0.008 * abs(i - 3)), (math.sin(a), math.cos(a), 0), 1.25 + 0.35 * (abs(i - 3) == 3), 0.085)
    o = k.build('kus', angle=40)
    done(o, 1300, ao_dist=0.2, strength=0.5, ground=None)


# ----------------------------------------------------------------------------- uzak: yanardağ ve sırt
def yanardag():
    """Kraterli, sel yarıklı yanardağ; yarıklardan inen lav kolları. Yükseklik ≈ 150, taban yarıçapı ≈ 190."""
    start(view=(0.2, -1.0, 0.12), dist=1.7)
    k = Kit()
    NA, HT, RC, RB = 96, 150.0, 21.0, 190.0

    def rim(a):
        return HT + 9 * noise.noise(V((math.cos(a) * 1.6, math.sin(a) * 1.6, 3))) - 24 * math.exp(-(((a + math.pi / 2 - 0.25 + math.pi) % TAU - math.pi) / 0.42) ** 2)

    def surf(a, t):       # t: 0 krater ağzı → 1 etek
        r = RC + (RB - RC) * t ** 1.25
        z = rim(a) * (1 - t) ** 1.55
        g = abs(noise.noise(V((math.cos(a) * 4.2, math.sin(a) * 4.2, 2 + t * 1.1)))) * 2 + 0.5 * abs(noise.noise(V((math.cos(a) * 9, math.sin(a) * 9, 5 + t * 2))))
        d = 17.0 * (g - 0.55) * math.sin(math.pi * min(1, t * 1.15)) ** 0.8 * (1 - 0.45 * t)
        return V((math.cos(a) * (r + d * 0.6), math.sin(a) * (r + d * 0.6), z + d * 0.55 - 6 * (t > 0.99)))
    ts = [0, 0.04, 0.09, 0.15, 0.22, 0.3, 0.39, 0.49, 0.6, 0.72, 0.85, 1.0]
    rings = [[surf(TAU * j / NA, t) for j in range(NA)] for t in ts]
    inner = [[V((math.cos(TAU * j / NA) * RC * s, math.sin(TAU * j / NA) * RC * s, rim(TAU * j / NA) - dz)) for j in range(NA)] for s, dz in ((0.86, 3), (0.6, 20))]
    k.new_group()

    def band(A, B, mat, fc, up=1):
        for j in range(NA):
            q = (j + 1) % NA
            a = TAU * (j + 0.5) / NA
            k.face([A[j], A[q], B[q], B[j]], mat, fc, out=(V((math.cos(a), math.sin(a), 0.6)) if up > 0 else V((-math.cos(a), -math.sin(a), 0.5))))
    for i in range(len(rings) - 1):
        band(rings[i], rings[i + 1], 'bazalt', lambda p: 0.72 + 0.28 * noise.noise(p * 0.05) + 0.12 * noise.noise(p * 0.21))
    band(rings[0], inner[0], 'bazalt', 0.8, -1)
    band(inner[0], inner[1], 'kor', 0.9, -1)
    k.new_group()
    k.face([p for p in inner[1]], 'lav', 1.0, out=UP)
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([p.copy() for p in k.co], [list(f) for f in k.faces])
    # lav kolları: en derin yarığı izler, aşağıda incelir ve soğur
    rnd = random.Random(6)
    for a0, t1, w0 in ((-math.pi / 2 + 0.23, 0.97, 7.5), (-math.pi / 2 - 0.55, 0.6, 3.6), (-math.pi / 2 + 1.0, 0.72, 4.2), (-math.pi + 0.35, 0.55, 3.4), (0.15, 0.66, 3.8), (1.5, 0.7, 4.0)):
        a = a0
        rows = []
        n = 44
        for i in range(n + 1):
            t = t1 * i / n
            best = min((surf(a + da, t).z + 60 * abs(da), da) for da in [x * 0.012 for x in range(-6, 7)])[1] if i > 2 else 0
            a += best * 0.7 + 0.016 * math.sin(i * 0.33 + a0 * 3)
            w = w0 * (1 - 0.72 * i / n) * (1 + 0.32 * math.sin(i * 0.55 + a0) + 0.12 * math.sin(i * 1.3))
            r = max(RC, math.hypot(*surf(a, t).xy))
            row = []
            for s in (-1, 0, 1):
                aa = a + s * w / r
                q = V((math.cos(aa) * (r + 0.6), math.sin(aa) * (r + 0.6), 0))
                z = max((tree.ray_cast(V((q.x * f, q.y * f, 400)), -UP)[0] or V()).z for f in (0.985, 1.0, 1.015))
                row.append(V((q.x, q.y, z + (1.6 if s == 0 else 0.7))))
            rows.append((row, max(0.38, 1.0 - 0.62 * i / n)))
        k.new_group()
        for i in range(n):
            (A, h0), (B, h1) = rows[i], rows[i + 1]
            for s in (0, 1):
                k.face([A[s], A[s + 1], B[s + 1], B[s]], 'lav', [h0 * (0.75 if s == 0 else 1), h0 * (1 if s == 0 else 0.75), h1 * (1 if s == 0 else 0.75), h1 * (0.75 if s == 0 else 1)],
                       out=V((math.cos(a), math.sin(a), 0.8)))
    o = k.build('yanardag', angle=28)
    done(o, 4400, ao_dist=28, strength=0.9, ground=None)


def sirt():
    """Uzak dağ sırtı: bıçak gibi zirveler ve yamaç kaburgaları, 420 m uzun."""
    start(view=(0.15, -1.0, 0.15), dist=1.6)
    k = Kit()
    NX, NY = 120, 16
    W, D = 420.0, 110.0
    rnd = random.Random(12)
    peaks = []
    for i in range(13):
        x = -185 + 370 * i / 12 + rnd.uniform(-12, 12)
        e = 1 - 0.55 * (abs(x) / 200) ** 2
        H = rnd.choice((44, 58, 72, 92)) * e * rnd.uniform(0.9, 1.1)
        peaks.append((x, rnd.uniform(-10, 14), H, H * rnd.uniform(0.62, 0.8) + 8))

    def h(x, y):
        best = -6.0
        for i, (px, py, H, R) in enumerate(peaks):
            dx, dy = x - px, (y - py) * 1.15
            d = math.hypot(dx, dy) / R
            if d >= 1.25:
                continue
            a = math.atan2(dy, dx)
            rib = 1 - 2 * abs(noise.noise(V((math.cos(a) * 2.1 + i * 7, math.sin(a) * 2.1, d * 0.8))))      # tepeden inen sırtlar
            best = max(best, H * (1 - d * (1.12 - 0.34 * rib)) ** 1.2 if d * (1.12 - 0.34 * rib) < 1 else -6)
        return best + 5 * noise.noise(V((x * 0.09, y * 0.09, 4))) * smooth(-6, 20, best) - 2
    g = [[V((x, y, h(x, y))) for y in (D * (-0.56 + 1.12 * j / NY) for j in range(NY + 1))] for x in (W * (-0.5 + i / NX) for i in range(NX + 1))]
    k.new_group()
    for i in range(NX):
        for j in range(NY):
            q = [g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]]
            if max(p.z for p in q) > -5.5:
                k.face([q[0], q[1], q[2]], 'bazalt', lambda p: 0.78 + 0.25 * noise.noise(p * 0.06), out=UP)
                k.face([q[0], q[2], q[3]], 'bazalt', lambda p: 0.78 + 0.25 * noise.noise(p * 0.06), out=UP)
    o = k.build('sirt', angle=22)
    done(o, 4000, ao_dist=18, strength=0.9, ground=None)

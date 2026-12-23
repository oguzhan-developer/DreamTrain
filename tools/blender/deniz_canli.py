"""Gece Okyanusu canlıları (models/deniz_{mercan_a,mercan_b,nilufer,anasi,balina,vatoz,balik}.py sarmalayıcıları).

Mercan bahçeleri, ay nilüferleri, dev denizanası, kambur balina, manta vatozu ve resif balığı.
Birim metre, Z yukarı, su yüzeyi z = 0; canlılar -Y'ye bakar. Renk zenginliği: her köşeye kurulum sırasında
verilen çarpan (dipten uca geçiş, damar, oluk) × palet yuvası × pişmiş gölge. Yalnız palet materyalleri kullanılır.
Oyun bu modelleri çift yüzlü çizer: yelpaze, taç yaprağı, yüzgeç gibi ince yüzeyler tek katmandır.
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

import dtmodel
from deniz_ortak import EMISSIVE, M, PAL, done, mixc, smooth
from dtmodel import hex_rgb, reset
from orman_parcalar import _frames, _obj

UP = Vector((0, 0, 1))
TAU = math.tau

# --------------------------------------------------------------------------- önizleme (yalnız bu modül)
# Işıyan yuvalarda renk geçişi önizlemede de görünsün; DENIZ_VIEW2 verilirse ikinci açıdan da çizilir.
_orig_shade, _orig_render = dtmodel._preview_shade, dtmodel.render_preview
_view2 = {'dir': (-1.0, -0.35, -0.45)}


def _shade_emit(on):
    _orig_shade(on)
    if on:
        for name, m in dtmodel._materials.items():
            if name in EMISSIVE:
                nt = m.node_tree
                b = nt.nodes.get('Principled BSDF')
                nt.links.new(nt.nodes['dt_mul'].outputs[0], b.inputs['Emission Color'])
                b.inputs['Emission Strength'].default_value = 0.9
    else:
        for name, m in dtmodel._materials.items():
            if name in EMISSIVE:
                m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value = 1.0


def _render2(path, *a, **k):
    only = os.environ.get('DENIZ_ONLY')
    if only:
        col = bpy.context.scene.collection
        hidden = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.name not in only.split(',')]
        cols = [(o, list(o.users_collection)) for o in hidden]
        for o, cs in cols:
            for c in cs:
                c.objects.unlink(o)
        _orig_render(os.path.join(os.environ['DENIZ_VIEW2'], 'only_' + os.path.basename(path)), *a, **k)
        for o, cs in cols:
            for c in cs:
                c.objects.link(o)
        for o in [o for o in bpy.context.scene.objects if o.type == 'LIGHT']:
            bpy.data.objects.remove(o)
    _orig_render(path, *a, **k)
    out = os.environ.get('DENIZ_VIEW2')
    if out:
        for o in [o for o in bpy.context.scene.objects if o.type == 'LIGHT']:
            bpy.data.objects.remove(o)
        keep = dtmodel.PREVIEW_DIR_VEC
        dtmodel.PREVIEW_DIR_VEC = _view2['dir']
        sun = bpy.data.objects.new('alt', bpy.data.lights.new('alt', 'SUN'))
        sun.data.energy = 2.0 if _view2['dir'][2] < 0 else 0.0
        sun.rotation_euler = (math.pi, 0.4, 0)                  # alttan aydınlatma
        bpy.context.scene.collection.objects.link(sun)
        water = None
        if _view2['dir'][2] > 0.4:                              # mercan/nilüfer: su çizgisiyle bak
            me = bpy.data.meshes.new('su')
            me.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
            wm = bpy.data.materials.new('su')
            wm.use_nodes = True
            wm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.01, 0.03, 0.08, 1)
            me.materials.append(wm)
            water = bpy.data.objects.new('su', me)
            bpy.context.scene.collection.objects.link(water)
        _orig_render(os.path.join(out, os.path.basename(path)), res=640, samples=24)
        if water:
            bpy.data.objects.remove(water)
        bpy.data.objects.remove(sun)
        dtmodel.PREVIEW_DIR_VEC = keep


dtmodel._preview_shade, dtmodel.render_preview = _shade_emit, _render2


def begin(view=(0.6, -1.0, 0.35), dist=2.2, view2=(-1.0, -0.35, -0.45)):
    reset()
    dtmodel.PREVIEW_DIR_VEC = view
    dtmodel.PREVIEW_DIST = float(os.environ.get('DENIZ_DIST') or dist)
    _view2['dir'] = view2


# --------------------------------------------------------------------------- köşe renkli ağ kurucu
def _c(c):
    if isinstance(c, dict):
        return {k: _c(x) for k, x in c.items()}
    return (c, c, c) if isinstance(c, (int, float)) else tuple(c)


class B:
    """bmesh + köşe başına renk çarpanı + yuva adıyla yüz."""

    def __init__(self):
        self.bm = bmesh.new()
        self.cols = []
        self.slots = []

    def v(self, p, c=1.0):
        self.cols.append(_c(c))
        return self.bm.verts.new(p)

    def mi(self, slot):
        if slot not in self.slots:
            self.slots.append(slot)
        return self.slots.index(slot)

    def f(self, verts, slot):
        uniq = []
        for v in verts:
            if v not in uniq:
                uniq.append(v)
        if len(uniq) < 3:
            return
        try:
            self.bm.faces.new(uniq).material_index = self.mi(slot)
        except ValueError:
            pass

    def grid(self, rows, slot, closed=False, flip=False, skip=None):
        """rows[i][j] köşeleri arasında dörtgenler. closed: j kapanır. slot: ad ya da fn(i, j)."""
        for i in range(len(rows) - 1):
            a, b = rows[i], rows[i + 1]
            n = len(a)
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                if skip and skip(i, j):
                    continue
                q = (a[j], a[k], b[k], b[j])
                self.f(q[::-1] if flip else q, slot(i, j) if callable(slot) else slot)

    def tube(self, pts, radii, sides, slot, col=1.0, rfn=None, tip=True, start=False):
        """col: fn(t, k) ya da sabit; slot: ad ya da fn(i)."""
        pts, fr = _frames(pts)
        n = len(pts) - 1
        cf = col if callable(col) else (lambda t, k: col)
        sf = slot if callable(slot) else (lambda i: slot)
        rings = []
        for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr)):
            ring = []
            for k in range(sides):
                a = TAU * k / sides
                r = radii[i] * (rfn(i, a) if rfn else 1.0)
                ring.append(self.v(p + (n1 * math.cos(a) + n2 * math.sin(a)) * r, cf(i / n, k)))
            rings.append(ring)
        for i in range(n):
            for k in range(sides):
                j = (k + 1) % sides
                self.f((rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]), sf(i))
        if tip:
            c = self.v(pts[-1] + fr[-1][0] * radii[-1] * 0.8, cf(1.0, 0))
            for k in range(sides):
                self.f((rings[-1][k], rings[-1][(k + 1) % sides], c), sf(n - 1))
        if start:
            self.f(list(reversed(rings[0])), sf(0))
        return rings

    def dome(self, c, n, r, h, sides, slot, col=1.0, top=1.0):
        """Yüzeye oturan küçük kubbe / diken (benek, göz, polip, midye)."""
        c, n = Vector(c), Vector(n).normalized()
        t1 = n.orthogonal().normalized()
        t2 = n.cross(t1)
        ring = [self.v(c + (t1 * math.cos(TAU * k / sides) + t2 * math.sin(TAU * k / sides)) * r, col)
                for k in range(sides)]
        tip = self.v(c + n * h, _c(col) if top is None else _c(top))
        for k in range(sides):
            self.f((ring[k], ring[(k + 1) % sides], tip), slot)

    def ico(self, c, r, slot, col=1.0, sub=1, sc=(1, 1, 1), disp=None):
        """(Gürültülü) ikosfer. col: fn(p, d) ya da sabit; disp(d) -> yarıçap çarpanı."""
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
        vm = {}
        for v in tmp.verts:
            d = v.co.normalized()
            k = disp(d) if disp else 1.0
            p = Vector(c) + Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * k
            vm[v] = self.v(p, col(p, d) if callable(col) else col)
        for f in tmp.faces:
            self.f([vm[v] for v in f.verts], slot)
        tmp.free()

    def bud(self, c, r, slot, col=1.0):
        """8 üçgenlik küçük polip."""
        c = Vector(c)
        x, y, z, X, Y, Z = [self.v(c + Vector(d) * r, col) for d in
                            ((1, 0, 0), (0, 1, 0), (0, 0, 1.2), (-1, 0, 0), (0, -1, 0), (0, 0, -0.7))]
        for f in ((x, y, z), (y, X, z), (X, Y, z), (Y, x, z), (y, x, Z), (X, y, Z), (Y, X, Z), (x, Y, Z)):
            self.f(f, slot)

    def obj(self, name, angle=85):
        mats = [M(s) for s in self.slots]
        o = _obj(name, self.bm, mats, angle=angle)
        a = dtmodel._shade_layer(o.data)
        for p in o.data.polygons:
            for li in p.loop_indices:
                col = self.cols[o.data.loops[li].vertex_index]
                if isinstance(col, dict):
                    col = col.get(self.slots[p.material_index], next(iter(col.values())))
                a.data[li].color = [*col, 1.0]
        o.data.calc_loop_triangles()
        print(f'[model]   parça {name}: {len(o.data.loop_triangles)}')
        return o


def lerp(a, b, t):
    return a + (b - a) * t


def interp(tab, x):
    """[(x, değer...)] tablosunda Catmull-Rom benzeri yumuşak aradeğer."""
    n = len(tab)
    if x <= tab[0][0]:
        return tab[0][1:]
    if x >= tab[-1][0]:
        return tab[-1][1:]
    i = next(i for i in range(n - 1) if tab[i][0] <= x <= tab[i + 1][0])
    x0, x1 = tab[i][0], tab[i + 1][0]
    h = x1 - x0
    t = (x - x0) / h
    out = []
    for k in range(1, len(tab[0])):
        def slope(j):
            a, b = max(0, j - 1), min(n - 1, j + 1)
            return (tab[b][k] - tab[a][k]) / (tab[b][0] - tab[a][0])
        y0, y1 = tab[i][k], tab[i + 1][k]
        m0, m1 = slope(i) * h, slope(i + 1) * h
        t2, t3 = t * t, t * t * t
        out.append((2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * m1)
    return tuple(out)


def bez(p0, p1, p2, n):
    p0, p1, p2 = Vector(p0), Vector(p1), Vector(p2)
    return [p0 * (1 - i / n) ** 2 + p1 * 2 * (i / n) * (1 - i / n) + p2 * (i / n) ** 2 for i in range(n + 1)]


def nz(p, s=1.0):
    return noise.noise(Vector(p) * s)


# =========================================================================== LOD kurulumu (mercan bahçeleri)
LV = 0                      # 0 yakın, 1 orta, 2 uzak: mercanlar decimate yerine her düzeyde yeniden kurulur
_lod_build = None
_orig_lod = dtmodel.make_lod


def S(a, b, c):
    return (a, b, c)[LV]


def _make_lod(sources, ratio, drop_small, model_diag):
    global LV
    if _lod_build is None:
        return _orig_lod(sources, ratio, drop_small, model_diag)
    LV = dtmodel.LOD_RATIOS.index(ratio) + 1
    for o in list(dtmodel._mesh_objs()):
        bpy.data.objects.remove(o)
    _lod_build()
    dtmodel.bake_ao(dist=0.7, strength=0.8, ground=0.0, skip=EMISSIVE)
    LV = 0


dtmodel.make_lod = _make_lod


def spline(ctrl, n):
    """Catmull-Rom: kontrol noktalarından geçen n parçalı yumuşak eğri."""
    c = [Vector(p) for p in ctrl]
    m = len(c) - 1
    out = []
    for i in range(n + 1):
        x = i / n * m
        k = min(int(x), m - 1)
        t = x - k
        p0, p1, p2, p3 = c[max(0, k - 1)], c[k], c[k + 1], c[min(m, k + 2)]
        out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                          + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t))
    return out


# =========================================================================== mercan ortakları
def rock(b, centre, r, sc, seed, sub):
    """Kırıklı, basamaklı resif kayası; renkle pembe/mor kabuk mercanı lekeleri."""
    off = Vector((seed * 3.7, seed * 1.9, seed * 5.3))
    c = Vector(centre)
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
    vm = {}
    for v in tmp.verts:
        d = v.co.normalized()
        crack = abs(noise.noise(d * 2.3 + off))
        k = 1.0 + 0.3 * noise.fractal(d * 1.5 + off, 0.55, 2.0, 3) + 0.2 * (min(crack, 0.35) - 0.2)
        k += 0.07 * noise.noise(d * 5.5 - off)
        p = c + Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * k
        step = 0.3
        q = p.z / step + 0.6 * noise.noise(d * 1.3 - off)
        fr = q - math.floor(q)
        p.z += (smooth(0.25, 0.75, fr) - fr) * step * 0.8                 # kırık basamaklar
        wet = smooth(-0.1, 0.55, p.z)
        g = 0.8 + 0.3 * nz(p, 2.1) - 0.25 * (1 - smooth(0.0, 0.12, crack))
        col = mixc((0.34, 0.52, 0.46), (1.0, 1.0, 1.0), wet)
        pink = smooth(0.08, 0.3, noise.noise(p * 1.25 + off) + 0.35 * noise.noise(p * 4.0))
        violet = smooth(0.15, 0.35, noise.noise(p * 1.6 - off) + 0.3 * noise.noise(p * 4.5))
        top = smooth(0.0, 0.3, p.z)
        col = mixc(col, (1.0, 0.5, 0.78), pink * top * 0.8)
        col = mixc(col, (0.72, 0.52, 1.0), violet * top * 0.75)
        vm[v] = b.v(p, tuple(max(0.0, min(1.0, x * g)) for x in col))
    for f in tmp.faces:
        vs = [vm[v] for v in f.verts]
        if not all(v.co.z < -0.27 for v in vs):
            b.f(vs, 'kaya')
    tmp.free()


def rocks(table):
    """table: (merkez, yarıçap, ölçek, tohum); ilki ana kaya."""
    b = B()
    for i, (c, r, sc, seed) in enumerate(table):
        rock(b, c, r, sc, seed, S(4, 3, 2) if i == 0 else S(3, 2, 1))
    b.obj('kaya', angle=S(66, 66, 80))
    bpy.context.view_layer.update()


def settle(x, y, z=0.3, lift=0.0):
    """(x, y) noktasını 'kaya' nesnesinin üstüne oturtur; (konum, normal)."""
    hit, loc, n, _ = bpy.data.objects['kaya'].ray_cast(Vector((x, y, 6.0)), Vector((0, 0, -1)))
    if not hit:
        return Vector((x, y, z)), UP.copy()
    return loc + n * lift, n.copy()


def barnacle(b, p, n, r):
    """Ağzı açık küçük midye konisi."""
    n = n.normalized()
    t1 = n.orthogonal().normalized()
    t2 = n.cross(t1)

    def ring(rr, h, col):
        return [b.v(p + (t1 * math.cos(TAU * k / 6) + t2 * math.sin(TAU * k / 6)) * rr + n * h, col) for k in range(6)]

    lo, hi = ring(r, -r * 0.2, 0.55), ring(r * 0.45, r * 0.75, 1.0)
    b.grid([lo, hi], 'kaya_acik', closed=True)
    hole = b.v(p + n * r * 0.35, 0.12)
    for k in range(6):
        b.f((hi[k], hi[(k + 1) % 6], hole), 'kaya_acik')


def barnacles(spots, seed):
    if LV:
        return
    rnd = random.Random(seed)
    b = B()
    for x, y, cnt in spots:
        for _ in range(cnt):
            p, n = settle(x + rnd.uniform(-0.2, 0.2), y + rnd.uniform(-0.16, 0.16))
            barnacle(b, p, n, rnd.uniform(0.035, 0.075))
    b.obj('midye', angle=50)


def bead_clusters(spots, slot, seed):
    """Karışık boyda yuvarlak boncuk polip öbekleri (kayaya oturur)."""
    if LV == 2:
        spots = spots[:3]
    rnd = random.Random(seed)
    b = B()
    for x, y, cnt in spots:
        for i in range(cnt if LV == 0 else 1):
            a, d = i * 2.4, 0.06 * math.sqrt(i) * 1.5
            r = rnd.uniform(0.032, 0.05) if i else rnd.uniform(0.065, 0.085)
            p, n = settle(x + math.cos(a) * d, y + math.sin(a) * d, lift=r * 0.55)
            if LV == 0:
                b.ico(p, r, slot, col=rnd.uniform(0.62, 1.0), sub=1)
            else:
                b.bud(p, r * 1.5, slot)
    b.obj('boncuk', angle=180)


# ---------------------------------------------------------------------------- geyik boynuzu
def staghorn(b, base, height, seed, trunks, slot='mercan_pembe', tips=None, knobs=True):
    """trunks: (azimut, eğiklik, boy oranı, kuşak). Her dal tek parça yumuşak eğri; yan dallar gövdenin içinden
    çıkar. Her dalın tohumu ayrı: LOD'da dal azaltmak kalanların biçimini değiştirmez."""
    z0, ztop = base[2], base[2] + height

    def colour(z, tipness):
        h = smooth(z0, ztop, z)
        v = 0.3 + 0.55 * h + 0.45 * tipness ** 2
        return (min(1, v), min(1, v * (0.74 + 0.2 * h + 0.16 * tipness ** 3)), min(1, v * (0.8 + 0.18 * h)))

    def branch(p, d, length, r, depth, sd, z_off=0.0):
        rnd = random.Random(sd)
        d = d.normalized()
        side = d.orthogonal().normalized()
        side.rotate(Matrix.Rotation(rnd.uniform(0, TAU), 3, d))
        bow = side * length * rnd.uniform(0.08, 0.16)
        ctrl = [p, p + d * length * 0.34 + bow * 0.8,
                p + (d * 0.82 + UP * 0.18).normalized() * length * 0.68 + bow * 0.7,
                p + (d * 0.62 + UP * 0.38).normalized() * length + bow * 0.15]
        n = S(7 if depth >= 2 else 5, 4 if depth >= 2 else 3, 3)
        pts = spline(ctrl, n)
        r_end = r * (0.62 if depth else 0.42)
        radii = [lerp(r, r_end, i / n) for i in range(n + 1)]
        sides = S(7 if depth >= 2 else 5, 4 if depth >= 2 else 3, 3)
        last = depth == 0

        def col(t, k):
            z = pts[min(n, int(t * n + 0.5))].z
            return colour(z, smooth(0.45, 1.0, t))

        b.tube(pts, radii, sides, slot, col=col, tip=True)
        tang = (pts[-1] - pts[-2]).normalized()
        if tips is not None:
            tips.append((pts[-1], tang, r_end))
        if knobs and LV == 0 and depth >= 1:
            for j in range(2 if depth >= 2 else 1):
                i = 1 + int((n - 2) * rnd.random())
                t_ = (pts[i + 1] - pts[i]).normalized()
                q = t_.orthogonal().normalized()
                q.rotate(Matrix.Rotation(rnd.uniform(0, TAU), 3, t_))
                nrm = (q + t_ * 0.7).normalized()
                b.dome(pts[i] + q * radii[i] * 0.75, nrm, radii[i] * 0.55, radii[i] * 1.15, 4, slot,
                       col=colour(pts[i].z, 0.0), top=colour(pts[i].z, 0.7))
        if depth == 0:
            return
        kids = {3: (0.3, 0.52, 0.76), 2: (0.36, 0.66), 1: (0.5,)}[depth]
        if LV == 2 and depth < 3:
            return
        if LV == 1 and depth == 1:
            return
        phase = rnd.uniform(0, TAU)
        for j, f in enumerate(kids):
            x = f * n
            i = min(n - 1, int(x))
            q0 = pts[i].lerp(pts[i + 1], x - i)
            t_ = (pts[i + 1] - pts[i]).normalized()
            q = t_.orthogonal().normalized()
            q.rotate(Matrix.Rotation(phase + j * 2.6, 3, t_))
            nd = (t_ * 0.5 + q * 0.9 + UP * 0.34).normalized()
            branch(q0, nd, length * (0.78 - 0.1 * f + rnd.uniform(-0.03, 0.05)), lerp(r, r_end, f) * 0.82,
                   depth - 1, sd * 7 + j + 1)

    for i, (az, lean, frac, depth) in enumerate(trunks):
        d = Vector((math.cos(az) * lean, math.sin(az) * lean, 1.0))
        branch(Vector(base) + Vector((math.cos(az), math.sin(az), 0)) * 0.1, d, height * frac, height * 0.047,
               depth, seed * 100 + i)


# ---------------------------------------------------------------------------- tabla mercanı
def table_stem(b, centre, radius, stem_base, slot='mercan_turuncu'):
    c, sb = Vector(centre), Vector(stem_base)
    n = S(5, 3, 1)
    pts = spline([sb, sb.lerp(c, 0.5) + Vector((0.12, -0.08, 0)), c - UP * radius * 0.16], n)
    b.tube(pts, [radius * lerp(0.24, 0.14, math.sin(math.pi * i / n)) + radius * 0.1 * (i / n) ** 3 for i in range(n + 1)],
           S(8, 5, 3), slot, col=lambda t, k: 0.28 + 0.24 * t, tip=False)


def table_coral(b, centre, radius, seed, tilt, sec, slot='mercan_turuncu'):
    """Dalgalı, ince loblu kenarlı tabla: büyüme halkaları renkte, üstünde küçük yumrular."""
    rnd = random.Random(seed)
    c = Vector(centre)
    ph = rnd.uniform(0, 6)
    sec = S(sec, 14, 9)
    fr = S([(0.28, 0.46), (0.54, 0.82), (0.76, 0.58), (0.9, 0.9), (1.0, 1.0)],
           [(0.45, 0.55), (0.78, 0.66), (1.0, 1.0)], [(1.0, 0.9)])

    def pt(a, f, dz=0.0):
        lobe = 1.0 + 0.1 * math.sin(2 * a + ph) + 0.055 * math.sin(3 * a + ph * 2)
        if LV == 0:
            lobe += 0.05 * (abs(math.sin(3.5 * a + ph)) - 0.6) * f ** 4
        rr = radius * f * lobe
        z = 0.11 * radius * f * f + 0.05 * radius * f * math.sin(3 * a + ph) + 0.02 * radius * math.sin(5 * a) * f ** 3
        z += (tilt[0] * math.cos(a) + tilt[1] * math.sin(a)) * rr
        return c + Vector((rr * math.cos(a), rr * math.sin(a), z + dz))

    def shade(a, v, f):
        v = v * (0.9 + 0.1 * math.sin(11 * a + ph) if f < 0.95 else 1.0)
        return (v, min(1, v * (0.76 + 0.34 * f ** 2)), v * (0.68 + 0.34 * f ** 2))

    rows = [[b.v(pt(TAU * k / sec, f), shade(TAU * k / sec, v, f)) for k in range(sec)] for f, v in fr]
    mid = b.v(c - UP * 0.015, (0.36, 0.28, 0.26))
    for k in range(sec):
        b.f((mid, rows[0][k], rows[0][(k + 1) % sec]), slot)
    b.grid(rows, slot, closed=True, flip=True)
    under = [b.v(pt(TAU * k / sec, 0.985, -radius * 0.055), (0.55, 0.4, 0.34)) for k in range(sec)]
    b.grid([rows[-1], under], slot, closed=True, flip=True)
    apex = b.v(c - UP * radius * 0.2, (0.2, 0.15, 0.18))
    for k in range(sec):
        b.f((apex, under[(k + 1) % sec], under[k]), slot)
    if LV == 0:
        for i in range(int(9 * radius)):
            a, f = i * 2.39996, 0.18 + 0.68 * math.sqrt((i + 0.5) / int(9 * radius))
            p = pt(a, f, -0.006)
            b.dome(p, UP, 0.038, 0.055, 4, slot, col=shade(a, 0.7, f), top=(1.0, 0.9, 0.78))


# ---------------------------------------------------------------------------- beyin mercanı
def brain_coral(b, centre, r, seed, nu, nv, squash=0.8, turn=0.5):
    """Kıvrımlı oyukları gerçek yer değiştirme olan kubbe: ağ sıraları sırayla sırt/oluk, sıralar birlikte
    menderes çizer ve yer yer çatallanır."""
    c = Vector(centre)
    off = Vector((seed * 2.3, seed * 4.1, seed * 1.3))
    rz = Matrix.Rotation(turn, 3, 'Z')
    rows = []
    for i in range(nv):
        row = []
        for k in range(nu):
            u = k / (nu - 1) * 2 - 1
            v0 = i / (nv - 1) * 2 - 1
            edge = 1 - max(abs(u), abs(v0)) ** 4
            v = v0 + (0.12 * math.sin(6.5 * u + 3.2 * v0 + seed) + 0.055 * math.sin(11 * u - 5 * v0)) * edge
            x, y = u * math.sqrt(max(0.0, 1 - v * v / 2)), v * math.sqrt(max(0.0, 1 - u * u / 2))
            rad, az = math.hypot(x, y), math.atan2(y, x)
            th = rad * math.pi * 0.6
            d = rz @ Vector((math.sin(th) * math.cos(az), math.sin(th) * math.sin(az), math.cos(th)))
            fork = noise.noise(Vector((u * 2.3, v0 * 0.9, 0.0)) + off) > 0.3
            g = 1.0 if (i % 2) != fork else 0.0
            if i in (0, nv - 1) or k in (0, nu - 1) or LV == 2:
                g = 0.6
            rr = r * (0.86 + 0.18 * g) * (1.0 + 0.09 * nz(d + off, 1.4))
            p = c + Vector((d.x * rr, d.y * rr, d.z * rr * squash))
            h = smooth(-0.4, 0.9, d.z)
            val = (0.28 + 0.72 * g) * (0.6 + 0.4 * h)
            row.append(b.v(p, (val, val * (0.68 + 0.32 * g), val * (0.62 + 0.38 * g))))
        rows.append(row)
    b.grid(rows, 'mercan_krem')


# ---------------------------------------------------------------------------- yelpaze
def sea_fan(b, base, width, height, yaw, seed, slot='mercan_mor'):
    """Yuvarlak dış hatlı, sık örgülü yelpaze: incelen kavisli damarlar + yumuşak yaylar."""
    base = Vector(base)
    ax = Vector((math.cos(yaw), math.sin(yaw), 0))
    nrm = Vector((-ax.y, ax.x, 0))
    root = height * 0.1
    sx = width / height

    def P(u, w):
        return base + ax * u + UP * w + nrm * (0.13 * math.sin(u * 2.4 + seed) * (w / height) + 0.1 * (u / width) ** 2)

    def col(u, w):
        h = smooth(0, 1, math.hypot(u / (width * 0.6), w / height))
        return (0.34 + 0.66 * h, 0.28 + 0.72 * h, 0.52 + 0.48 * h)

    def outline(a):
        return (height - root) * (1.0 - 0.17 * (a / 1.35) ** 2) + 0.03 * math.sin(7 * a + seed)

    def ribbon(pts, hw0, hw1):
        prev = None
        n = len(pts) - 1
        for i, (u, w) in enumerate(pts):
            u0, w0 = pts[max(0, i - 1)]
            u1, w1 = pts[min(n, i + 1)]
            t = Vector((u1 - u0, w1 - w0)).normalized()
            hw = lerp(hw0, hw1, i / n)
            a = b.v(P(u + t.y * hw, w - t.x * hw), col(u, w))
            c = b.v(P(u - t.y * hw, w + t.x * hw), col(u, w))
            if prev:
                b.f((prev[0], a, c, prev[1]), slot)
            prev = (a, c)

    def polar(a, rr):
        return (math.sin(a) * rr * sx, root + math.cos(a) * rr)

    # ışınsal damarlar: ana damarlar ve aralardan çatallananlar; her biri tek yumuşak eğri
    rnd = random.Random(seed)
    mains = S(7, 5, 4)
    for i in range(mains):
        a = -1.3 + 2.6 * i / (mains - 1)
        bend = rnd.uniform(-0.09, 0.09)
        n = S(6, 3, 2)
        pts = [(0.0, root)] + [polar(a * (0.55 + 0.45 * (j / n) ** 0.5) + bend * math.sin(math.pi * j / n),
                                     outline(a) * j / n) for j in range(1, n + 1)]
        ribbon(pts, 0.044, 0.007)
        if LV == 2:
            continue
        forks = [(0.28, 1), (0.34, -1), (0.62, 1), (0.66, -1)] if LV == 0 else [(0.4, 1), (0.45, -1)]
        for f, s in forks:
            a0 = a * (0.55 + 0.45 * f ** 0.5)
            a1 = max(-1.42, min(1.42, a + s * (0.17 if f < 0.5 else 0.11)))
            m = S(4 if f < 0.5 else 3, 2, 2)
            pts = [polar(lerp(a0, a1, (j / m) ** 0.65), lerp(f, 0.95 + rnd.uniform(-0.04, 0.03), j / m) * outline(a1))
                   for j in range(m + 1)]
            ribbon(pts, 0.018 if f < 0.5 else 0.013, 0.005)
    for f in S((0.32, 0.5, 0.67, 0.83), (0.5, 0.78), ()):
        m = S(22, 9, 0)
        pts = [polar(a, outline(a) * (f + 0.018 * math.sin(6 * a + f * 9)))
               for a in (-1.27 + 2.54 * k / m for k in range(m + 1))]
        ribbon(pts, 0.008, 0.008)
    b.tube([base - UP * 0.2, base + UP * root * 0.5, base + UP * root * 1.1], [0.11, 0.075, 0.035], S(7, 4, 3), slot,
           col=0.32, tip=False)


# ---------------------------------------------------------------------------- anemon
def anemone(b, o, size, cnt, seed, slot):
    """Kıvrılan, incelen dokunaçlar; uca doğru ışımaya geçer."""
    rnd = random.Random(seed)
    o = Vector(o)
    s = size
    b.tube([o - UP * 0.16 * s, o + UP * 0.02 * s, o + UP * 0.13 * s, o + UP * 0.19 * s],
           [0.15 * s, 0.11 * s, 0.15 * s, 0.09 * s], S(10, 6, 4), slot, col=lambda t, k: 0.28 + 0.36 * t, tip=True)
    cnt = S(cnt, 6, 5)
    n = S(5, 2, 1)
    for k in range(cnt):
        a = k * 2.39996 + rnd.uniform(-0.2, 0.2)
        inner = k % 3 == 0
        out = Vector((math.cos(a), math.sin(a), 0))
        sd = Vector((-out.y, out.x, 0)) * rnd.uniform(-0.2, 0.2)
        L = rnd.uniform(0.34, 0.48) * s * (0.8 if inner else 1.0)
        p0 = o + out * (0.05 if inner else 0.11) * s + UP * 0.17 * s
        up = 1.0 if inner else 0.7
        curl = rnd.uniform(0.0, 1.0)
        ctrl = [p0, p0 + (out * 0.42 + UP * up * 0.55) * L + sd * L * 0.6,
                p0 + (out * 0.8 + UP * up * 0.75) * L,
                p0 + (out * (1.05 - 0.2 * curl) + UP * (up * 0.72 - 0.3 * curl)) * L - sd * L * 0.8]
        pts = spline(ctrl, n)
        b.tube(pts, [lerp(0.033, 0.01, i / n) * s for i in range(n + 1)], 3,
               lambda i: 'biyo' if i >= n - 1 and LV == 0 else slot,
               col=lambda t, k2: (0.4 + 0.5 * t) if t < 0.55 else (0.5 + 0.5 * smooth(0.55, 1.0, t)), tip=True)


# =========================================================================== mercan A
_ROCKS_A = (((0.0, 0.25, -0.05), 1.0, (2.1, 1.75, 0.95), 2), ((-1.95, -0.35, -0.12), 0.72, (1.3, 1.2, 0.85), 5),
            ((1.95, -0.2, -0.15), 0.8, (1.25, 1.35, 0.85), 7), ((0.6, -1.55, -0.2), 0.65, (1.4, 1.0, 0.8), 9),
            ((-0.7, 1.65, -0.15), 0.75, (1.4, 1.0, 0.9), 11))


def _build_a():
    rocks(_ROCKS_A)
    barnacles(((-0.95, -1.3, 4), (2.2, -0.5, 4), (0.75, -1.85, 3), (-2.25, 0.0, 3)), 4)

    tips = []
    b = B()
    staghorn(b, (-0.15, 0.55, 0.72), 2.85, 4, ((2.9, 0.62, 0.49, 2), (0.2, 0.18, 0.62, 3), (0.9, 0.85, 0.43, 2)),
             tips=tips)
    staghorn(b, (1.85, -0.1, 0.4), 1.75, 12, ((3.6, 0.6, 0.5, 2), (0.6, 0.35, 0.58, 2), (5.2, 0.8, 0.45, 1)),
             tips=tips)
    b.obj('boynuz', angle=180)

    b = B()
    for pos, rad, seed, tilt, stem, sec in (
            ((-2.0, -0.45, 1.05), 0.98, 3, (0.06, -0.04), (-1.75, -0.3, 0.3), 30),
            ((-1.62, -0.2, 1.62), 0.62, 8, (0.14, 0.02), (-1.72, -0.28, 1.0), 26),
            ((1.05, 1.15, 1.6), 0.9, 15, (0.02, 0.1), (0.9, 0.9, 0.55), 28),
            ((1.5, 1.3, 2.18), 0.55, 21, (0.12, 0.06), (1.1, 1.15, 1.5), 22)):
        table_stem(b, pos, rad, stem)
        table_coral(b, pos, rad, seed, tilt, sec)
    b.obj('tabla', angle=S(65, 70, 180))

    b = B()
    brain_coral(b, (-0.55, -0.95, 0.62), 0.78, 3, *S((21, 16), (12, 9), (6, 5)), turn=0.6)
    brain_coral(b, (1.02, -0.98, 0.34), 0.56, 8, *S((14, 11), (9, 7), (5, 4)), turn=-0.7)
    b.obj('beyin', angle=180)

    b = B()
    sea_fan(b, (-1.35, 0.85, 0.55), 2.1, 2.15, 0.28, 6)
    sea_fan(b, (0.95, 0.35, 0.82), 1.65, 1.8, -0.55, 13)
    b.obj('yelpaze', angle=180)

    b = B()
    anemone(b, (0.28, -1.12, 0.78), 1.25, 16, 2, 'mercan_pembe')
    if LV < 2:
        anemone(b, (-1.38, -1.0, 0.5), 0.9, 14, 5, 'mercan_mor')
        anemone(b, (1.62, -0.88, 0.5), 0.88, 14, 9, 'mercan_turuncu')
    b.obj('anemon', angle=180)

    bead_clusters(((0.1, -1.85, 6), (-2.3, -0.9, 6), (2.35, -0.7, 6), (-0.9, -1.6, 5)), 'biyo_pembe', 31)
    if LV == 0:
        rnd = random.Random(5)
        b = B()
        for p, d, r in rnd.sample(tips, 7):
            b.ico(p + d * r * 0.7, max(0.026, r * 1.05), 'biyo_pembe', sub=1)
        b.obj('uc', angle=180)


def mercan_a():
    global _lod_build
    begin(view=(0.45, -1.0, 0.42), dist=2.5, view2=(-0.8, 0.9, 0.55))
    _build_a()
    _lod_build = _build_a
    done(10500, lods=True, ao_dist=0.7)
    _lod_build = None


# =========================================================================== mercan B
def sponge(b, base, height, r, lean, slot, seed):
    """Tüp sünger: kalın yuvarlak dudak, karanlık oyuk, alçak dikey kaburgalar, gözenek lekeleri."""
    base = Vector(base)
    rnd = random.Random(seed)
    ph = rnd.uniform(0, 6)
    sides = S(16 if height > 1.5 else 14, 7, 5)
    # (yarıçap çarpanı, yükseklik oranı, parlaklık)
    body = [(0.78, 0.0, 0.26), (0.9, 0.16, 0.42), (0.81, 0.4, 0.56), (0.93, 0.62, 0.68), (0.9, 0.84, 0.82)]
    lip = [(1.18, 0.945, 0.95), (1.27, 0.99, 1.0), (1.13, 1.025, 1.0), (0.87, 1.02, 0.66), (0.69, 0.95, 0.14),
           (0.56, 0.66, 0.01)]
    if height <= 1.5:
        body = [body[i] for i in (0, 1, 3)]
    prof = body + lip
    if LV == 1:
        prof = [prof[0], body[2], lip[1], lip[3], lip[5]]
    if LV == 2:
        prof = [prof[0], body[-1], lip[1], lip[4]]

    def axis(h):
        return base + Vector((lean[0], lean[1], 0)) * h * h + Vector((-lean[1], lean[0], 0)) * 0.22 * math.sin(math.pi * h * 1.3)

    rows = []
    for rm, h, v in prof:
        row = []
        for k in range(sides):
            a = TAU * k / sides
            outside = v > 0.24 and h < 0.93
            rib = (1.0 if k % 2 == 0 else -1.0) if (outside and LV == 0) else 0.0
            rr = r * rm * (1.0 + 0.035 * rib + (0.06 * math.sin(2 * a + ph + h * 5) if outside else 0.0))
            zl = 0.09 * r * math.sin(a * 2 + ph) if h > 0.9 else 0.0
            p = axis(h) + Vector((math.cos(a) * rr, math.sin(a) * rr, height * h + zl))
            vv = v * (0.86 + 0.14 * rib if rib else 1.0)
            if outside and noise.noise(p * 9.0) > 0.22:
                vv *= 0.55                                          # gözenek
            row.append(b.v(p, (vv, vv, min(1.0, vv * 1.04))))
        rows.append(row)
    b.grid(rows, slot, closed=True)
    bottom = b.v(axis(0.55) + UP * height * 0.5, 0.0)
    for k in range(sides):
        b.f((bottom, rows[-1][k], rows[-1][(k + 1) % sides]), slot)


def leaf_coral(b, centre, radius, seed, slot='mercan_pembe'):
    """Sarmal dizilmiş, geniş, fırfır kenarlı ve kenarı dışa kıvrık mercan levhaları."""
    c = Vector(centre)
    N = S(12, 10, 8)
    for i in range(N):
        f = i / (N - 1)                   # 0 iç, 1 dış
        rnd = random.Random(seed * 50 + i)
        a0 = i * 2.39996
        rad = radius * (0.14 + 0.56 * f ** 0.85)
        span = 3.3 - 1.1 * f
        h = radius * (0.8 - 0.57 * f + 0.07 * rnd.uniform(-1, 1))
        flare = radius * (0.08 + 0.46 * f)
        z0 = radius * (0.14 - 0.18 * f)
        nu, nv = S((11, 5), (6, 2), (4, 1))
        ph = rnd.uniform(0, 6)
        rows = []
        for j in range(nv + 1):
            t = j / nv
            row = []
            for k in range(nu + 1):
                u = k / nu - 0.5
                a = a0 + u * span * (0.5 + 0.5 * math.sin(t * 1.45))
                edge = max(0.0, math.cos(u * math.pi)) ** 0.25
                wave = math.sin(u * TAU * 2.0 + ph) * 0.14 * radius * t ** 1.6 if LV < 2 else 0.0
                curl = smooth(0.62, 1.0, t)
                rr = rad * (0.3 + 0.7 * t ** 0.55) + flare * t * t + wave + radius * 0.09 * curl
                z = z0 + h * math.sin(t * 1.35) / math.sin(1.35) * (0.62 + 0.38 * edge) - radius * 0.11 * curl ** 2 + wave * 0.65
                v = 0.24 + 0.55 * t ** 1.3 + 0.1 * math.sin(t * 13.0) + (0.08 if k % 2 else -0.04) * (1 - t)
                col = (v, v * (0.58 + 0.34 * t), v * (0.74 + 0.22 * t))
                if j == nv:
                    col = (1.0, 0.97, 1.0)
                row.append(b.v(c + Vector((math.cos(a) * rr, math.sin(a) * rr, z)), col))
            rows.append(row)
        b.grid(rows, slot, flip=True)


def clam(b, centre, size, yaw):
    """Dev istiridye: yumuşak oluklu iki kalın kabuk, kıvrımlı benekli manto, inci."""
    c = Vector(centre)
    R = Matrix.Rotation(yaw, 3, 'Z')
    hinge = Vector((0, size * 0.55, 0))
    nu, nv = S((30, 4), (12, 2), (8, 1))

    def pt(u, t, sign, lift, dz=0.0, shrink=1.0):
        a = u * 1.25
        flute = math.cos(u * math.pi * 5)
        rr = size * 1.12 * t * (1.0 + 0.085 * flute * t) * (1.0 - 0.12 * u * u) * shrink
        x, y = math.sin(a) * rr * 1.08, -math.cos(a) * rr
        z = sign * math.sin(math.pi * min(1.0, t * 0.84)) * 0.4 * size * (1 - 0.42 * u * u)
        z += 0.12 * size * flute * t ** 0.9 + dz
        ca, sa = math.cos(lift), math.sin(lift)
        y, z = y * ca + z * sa, z * ca - y * sa
        return c + R @ (hinge + Vector((x, y, z)))

    us = [k / nu * 2 - 1 for k in range(nu + 1)]
    for sign, lift, mul in ((-1, 0.12, 0.92), (1, 0.9, 1.0)):
        def colour(u, t, inside):
            rib = 0.5 + 0.5 * math.cos(u * math.pi * 5)
            if inside:
                v = (0.32 + 0.68 * t ** 1.5) * mul
                return (v, v * 0.95, v)
            v = (0.34 + 0.56 * t) * (0.66 + 0.34 * rib) * (1.0 + 0.12 * math.sin(t * 17)) * mul
            v = min(1.0, v)
            return (v, v * 0.92, v * (0.82 + 0.12 * t))

        outer = [[b.v(pt(u, max(j / nv, 0.04), sign, lift), colour(u, j / nv, False)) for u in us] for j in range(nv + 1)]
        b.grid(outer, 'mercan_krem', flip=sign > 0)
        if LV == 2:
            continue
        inner = [[b.v(pt(u, max(j / nv, 0.04), sign, lift, -sign * 0.085 * size, 0.975), colour(u, j / nv, True))
                  for u in us] for j in range(nv + 1)]
        b.grid(inner, 'mercan_krem', flip=sign < 0)
        b.grid([outer[-1], inner[-1]], 'mercan_krem', flip=sign > 0)
        if sign < 0:
            low_inner = inner
        else:                                               # arka yanlardaki boşluğu kapatan menteşe bağı
            for e in (0, nu):
                b.grid([[row[e] for row in low_inner[:nv // 2 + 1]], [row[e] for row in inner[:nv // 2 + 1]]],
                       'mercan_krem', flip=e == 0)
        # manto: kabuk dudağının içinden başlayan yumuşak kıvrımlar, koyu benekli
        rows = []
        for j, (t, lifted, base_v) in enumerate(((0.95, 0.075, 0.45), (0.9, 0.17, 1.0), (0.79, 0.2, 0.8),
                                                  (0.62, 0.1, 0.32))):
            row = []
            for u in us:
                fold = math.cos(u * math.pi * 5)
                tt = t * (1.0 + (0.022 * math.sin(u * math.pi * 10) if j in (1, 2) else 0.0))
                p = pt(u, tt, sign, lift, -sign * size * (lifted + (0.035 * fold if j in (1, 2) else 0.0)))
                v = base_v
                if j in (1, 2) and noise.noise(p * 8.5) > 0.12:
                    v *= 0.3
                row.append(b.v(p, v))
            rows.append(row)
        b.grid(rows if LV == 0 else [rows[0], rows[2]], 'biyo', flip=sign > 0)
    b.ico(c + R @ Vector((0, -size * 0.1, -size * 0.04)), size * 0.19, 'inci',
          col=lambda p, d: 0.62 + 0.38 * smooth(-0.6, 0.9, d.z - 0.3 * d.y), sub=S(3, 2, 1))


def whip_coral(b, base, d, length, seed, slot='mercan_turuncu'):
    """Tüy gibi kıvrılan kamçı mercanı: yumuşak orta sap + iki yanda ince kıllar."""
    base, d = Vector(base), Vector(d).normalized()
    out = Vector((d.x, d.y, 0))
    out = out.normalized() if out.length > 1e-3 else Vector((1, 0, 0))
    end = base + d * length
    n = S(12, 6, 2)
    pts = spline([base, base + UP * length * 0.45 + out * length * 0.08, base.lerp(end, 0.72) + UP * length * 0.24,
                  end, end + out * length * 0.1 - UP * length * 0.1], n)
    b.tube(pts, [0.05 * (1 - 0.8 * i / n) + 0.006 for i in range(n + 1)], S(5, 3, 3), slot,
           col=lambda t, k: 0.35 + 0.65 * t)
    if LV == 2:
        return
    sd = d.cross(UP)
    sd = sd.normalized() if sd.length > 1e-3 else Vector((0, 1, 0))
    m = S(14, 7, 0)
    for i in range(1, m + 1):
        t = i / (m + 1)
        x = t * n
        k = min(n - 1, int(x))
        p = pts[k].lerp(pts[k + 1], x - k)
        tang = (pts[k + 1] - pts[k]).normalized()
        L = 0.26 * math.sin(math.pi * (0.1 + 0.82 * t)) + 0.05
        v = 0.45 + 0.55 * t
        w = tang * S(0.017, 0.04, 0.0)
        for s in (-1, 1):
            tip = p + (sd * s * 0.85 + tang * 0.65).normalized() * L
            b.f((b.v(p - w, v * 0.75), b.v(p + w, v * 0.75), b.v(tip, (1.0, 0.95, 0.8))), slot)


def starfish(b, centre, r, yaw, slot='mercan_turuncu'):
    c = Vector(centre)
    nr = S(6, 3, 2)
    for i in range(5):
        a = yaw + TAU * i / 5
        d = Vector((math.cos(a), math.sin(a), 0))
        sd = Vector((-d.y, d.x, 0))
        rows = []
        for j in range(nr):
            t = j / (nr - 1)
            p = c + d * r * t + sd * 0.09 * r * math.sin(t * 3.1) - UP * 0.16 * r * t * t
            w = r * 0.23 * (1 - t) ** 0.8 + r * 0.045
            h = r * 0.2 * (1 - 0.75 * t)
            v = 1.0 - 0.35 * t
            rows.append([b.v(p + sd * w - UP * h * 0.3, v * 0.5), b.v(p + sd * w * 0.62 + UP * h * 0.68, v * 0.78),
                         b.v(p + UP * h * (1.0 + 0.22 * (j % 2)), (1.0, 0.95, 0.75)),
                         b.v(p - sd * w * 0.62 + UP * h * 0.68, v * 0.78), b.v(p - sd * w - UP * h * 0.3, v * 0.5)])
        b.grid(rows, slot)
        tipv = b.v(c + d * r * 1.05 - UP * 0.15 * r, 0.7)
        for k in range(4):
            b.f((rows[-1][k], rows[-1][k + 1], tipv), slot)


def nautilus(b, centre, size, yaw):
    """Logaritmik sarmal kabuk: büyüme çizgileri, sedefli ağız."""
    c = Vector(centre)
    R = Matrix.Rotation(yaw, 3, 'Z')
    n, sides = S((30, 10), (14, 6), (8, 4))
    rows, cen, radial, rad = [], None, None, 0
    for i in range(n + 1):
        t = i / n
        th = t * TAU * 2.1
        rad = size * math.exp(0.17 * (th - TAU * 2.1))
        cen = Vector((math.cos(th + 2.2) * rad * 0.66, 0, math.sin(th + 2.2) * rad * 0.66))
        radial = cen.normalized()
        row = []
        for k in range(sides):
            a = TAU * k / sides
            lip = 1.0 + 0.16 * smooth(0.9, 1.0, t)
            p = cen + (radial * math.cos(a) * 0.5 + Vector((0, 1, 0)) * math.sin(a) * 0.36) * rad * lip
            stripe = smooth(0.1, 0.6, math.sin(t * 62 + 1.6 * math.sin(a))) * smooth(-0.5, 0.3, math.cos(a))
            v = mixc((1.0, 0.97, 0.92), (0.85, 0.4, 0.3), stripe)
            row.append(b.v(c + R @ p, tuple(x * (0.55 + 0.45 * t) for x in v)))
        rows.append(row)
    b.grid(rows, 'mercan_krem', closed=True, flip=True)
    fwd = (rows[-1][0].co - rows[-2][0].co).normalized()
    centre_m = sum((v.co for v in rows[-1]), Vector()) / sides
    inner = [b.v(centre_m + (v.co - centre_m) * 0.74 - fwd * rad * 0.06, 0.85) for v in rows[-1]]
    b.grid([rows[-1], inner], 'inci', closed=True, flip=True)
    deep = b.v(centre_m - fwd * rad * 0.34, 0.12)
    for k in range(sides):
        b.f((inner[k], inner[(k + 1) % sides], deep), 'inci')


def kelp(b, base, height, width, yaw, seed):
    """Kıvrılan, kenarları yumuşak fırfırlı yosun şeridi."""
    rnd = random.Random(seed)
    base = Vector(base)
    ax = Vector((math.cos(yaw), math.sin(yaw), 0))
    ph = rnd.uniform(0, 6)
    n = S(10, 6, 3)
    rows = []
    for i in range(n + 1):
        t = i / n
        p = base + UP * height * t + ax * (0.22 * math.sin(t * 5 + ph) * t + 0.3 * t * t)
        tw = yaw + 1.57 + t * 2.2 + ph
        sd = Vector((math.cos(tw), math.sin(tw), 0))
        fn = sd.cross(UP)
        w = width * math.sin(math.pi * (0.1 + 0.88 * t)) ** 0.7
        ruf = 0.5 * w * math.sin(t * 17 + ph) * (LV == 0)
        v = 0.4 + 0.6 * t
        rows.append([b.v(p - sd * w + fn * ruf, v), b.v(p, v * 0.55), b.v(p + sd * w - fn * ruf * 0.8, v)])
    b.grid(rows, 'yosun')


_ROCKS_B = (((0.0, 0.3, -0.1), 1.0, (2.15, 1.7, 0.85), 14), ((-1.85, 0.0, -0.12), 0.8, (1.25, 1.2, 0.9), 17),
            ((1.85, -0.35, -0.2), 0.8, (1.3, 1.35, 0.8), 19), ((-0.35, -1.55, -0.2), 0.7, (1.5, 1.0, 0.75), 23),
            ((0.8, 1.6, -0.15), 0.7, (1.4, 1.0, 0.9), 29))
_SPONGES = ((-0.85, 0.75, 0.55, 3.65, 0.34, -0.3, 0.1, 'mercan_mavi'), (-1.4, 0.55, 0.5, 2.75, 0.29, -0.55, -0.1, 'mercan_mavi'),
            (-0.3, 1.05, 0.5, 2.8, 0.27, 0.15, 0.45, 'mercan_mavi'), (-1.15, 0.15, 0.55, 1.75, 0.26, -0.45, -0.35, 'mercan_mavi'),
            (-0.45, 0.35, 0.65, 2.0, 0.23, 0.1, -0.3, 'mercan_mavi'), (1.85, 0.25, 0.35, 2.45, 0.27, 0.3, 0.15, 'mercan_mor'),
            (2.25, -0.25, 0.25, 1.75, 0.23, 0.45, -0.1, 'mercan_mor'), (1.45, 0.7, 0.45, 1.85, 0.22, -0.05, 0.3, 'mercan_mor'),
            (2.1, 0.55, 0.3, 1.2, 0.18, 0.4, 0.25, 'mercan_mor'))


def _build_b():
    rocks(_ROCKS_B)
    barnacles(((-1.95, -0.7, 3), (1.9, -1.15, 3), (0.6, -1.55, 2)), 9)

    b = B()
    tops = []
    for i, (x, y, z, h, r, lx, ly, slot) in enumerate(_SPONGES):
        sponge(b, (x, y, z - 0.1), h, r, (lx, ly), slot, i + 3)
        tops.append((Vector((x + lx, y + ly, z + h - 0.1)), r))
    b.obj('sunger', angle=180)

    b = B()
    leaf_coral(b, (0.55, 0.15, 0.7), 1.3, 5)
    b.obj('levha', angle=180)

    b = B()
    clam(b, (-1.1, -1.25, 0.76), 0.95, -0.28)
    b.obj('istiridye', angle=S(75, 90, 180))

    b = B()
    for i, (x, y, z, dx, dy, L) in enumerate((
            (0.5, 1.45, 0.5, 0.15, 0.5, 2.7), (0.95, 1.25, 0.55, 0.55, 0.25, 2.4), (0.15, 1.35, 0.55, -0.25, 0.3, 2.2),
            (-2.05, 0.15, 0.55, -0.6, 0.05, 1.9), (-1.85, -0.25, 0.5, -0.65, -0.45, 1.45),
            (1.95, -0.6, 0.3, 0.65, -0.3, 1.35))):
        whip_coral(b, (x, y, z), (dx, dy, 1.0), L, i)
    b.obj('kamci', angle=180)

    b = B()
    if LV < 2:
        starfish(b, (0.35, -1.5, 0.5), 0.52, 0.5)
        starfish(b, (2.15, -0.95, 0.36), 0.3, 1.4, slot='mercan_pembe')
        b.obj('yildiz', angle=180)
    b = B()
    nautilus(b, (1.25, -1.12, 0.64), 0.52, 0.25)
    b.obj('kabuk', angle=180)

    b = B()
    for i, (x, y, h, w) in enumerate(((-1.95, 0.9, 2.5, 0.17), (-1.6, 1.2, 1.9, 0.14), (-2.3, 0.45, 1.5, 0.13),
                                       (1.35, 1.35, 2.3, 0.16), (1.75, 1.05, 1.6, 0.13), (-0.2, 1.75, 1.7, 0.14))):
        kelp(b, (x, y, 0.35), h, w, i * 1.7, i + 40)
    b.obj('yosun', angle=180)

    bead_clusters(((-0.1, -1.95, 4), (-2.25, -0.75, 4), (2.0, -1.3, 4), (0.85, -1.65, 3)), 'biyo_mor', 17)
    if LV == 0:
        b = B()
        for j, (p, r) in enumerate(tops):
            for k in range(1):
                a = j * 1.3 - 1.9
                b.ico(p + Vector((math.cos(a) * r * 1.22, math.sin(a) * r * 1.22, -0.03)), 0.045, 'biyo_mor', sub=1)
        b.obj('uc', angle=180)


def mercan_b():
    global _lod_build
    begin(view=(0.45, -1.0, 0.42), dist=2.5, view2=(-0.8, 0.9, 0.55))
    _build_b()
    _lod_build = _build_b
    done(10500, lods=True, ao_dist=0.7)
    _lod_build = None


# =========================================================================== nilüfer
def lily_pad(b, centre, r, notch_dir, seed, sec, over=()):
    """Hafif çanak yaprak: yumuşak dalgalı kalkık kenar, kapalı çentik, uca doğru eriyen çatallı damarlar."""
    c = Vector(centre)
    fr = [0.24, 0.65, 0.91, 1.0]
    half = 0.17
    rim_col = (1.0, 0.8, 0.95)

    def shade(f, p):
        v = (0.28 + 0.56 * f ** 1.3) * (0.9 + 0.2 * nz(p, 2.3))
        return (v * 0.9, min(1, v), v * 0.95)

    def surf(a, f):
        rr = r * f * (1.0 + 0.035 * math.sin(3 * a + seed) + 0.014 * math.sin(9 * a))
        x, y = c.x + math.cos(a) * rr, c.y + math.sin(a) * rr
        z = -0.03 * (1 - f * f) + 0.012 * math.sin(4 * a + seed) * f
        k = 1.0
        for ox, oy, orad in over:
            k = min(k, smooth(0.92, 1.3, math.hypot(x - ox, y - oy) / orad))
        rim = smooth(0.9, 1.0, f)
        z += rim * (0.125 + 0.035 * math.sin(5 * a + seed)) * k
        return Vector((x, y, c.z + z))

    angs = [notch_dir + half + (TAU - 2 * half) * k / sec for k in range(sec + 1)]
    rows = [[b.v(surf(a, f), rim_col if f == 1.0 else shade(f, surf(a, f))) for a in angs] for f in fr]
    hub = b.v(surf(angs[0], 0.0), (0.2, 0.32, 0.32))
    for k in range(sec):
        b.f((hub, rows[0][k], rows[0][k + 1]), 'yaprak')
    b.grid(rows, lambda i, j: 'yaprak_alt' if i == 2 else 'yaprak', flip=True)
    skirt, under = [], []
    for k, v in enumerate(rows[-1]):
        d = v.co - c
        skirt.append(b.v(c + Vector((d.x * 1.04, d.y * 1.04, d.z * 0.5)), 0.92))
        under.append(b.v(c + Vector((d.x * 0.98, d.y * 0.98, -0.07)), 0.45))
    b.grid([rows[-1], skirt, under], 'yaprak_alt', flip=True)
    # çentik yan duvarları
    for edge, flip in ((0, False), (sec, True)):
        top = [hub] + [row[edge] for row in rows]
        bot = [b.v((v.co.x, v.co.y, c.z - 0.07), (0.45, 0.45, 0.5)) for v in top]
        b.grid([top, bot], 'yaprak_alt', flip=flip)

    rnd = random.Random(seed)

    def vein(a0, a1, f0, f1, w0):
        prev = None
        for i in range(4):
            t = i / 3
            a, f = lerp(a0, a1, t), lerp(f0, f1, t)
            p = surf(a, f) + UP * (0.02 * (1 - 0.8 * t))
            sd = Vector((-math.sin(a), math.cos(a), 0)) * w0 * r * (1 - t)
            col = mixc((0.7, 0.92, 0.72), shade(f, p), t)
            if i < 3:
                cur = (b.v(p - sd, col), b.v(p + sd, col))
                if prev:
                    b.f((prev[0], cur[0], cur[1], prev[1]), 'yaprak')
                prev = cur
            else:
                b.f((prev[0], b.v(p, col), prev[1]), 'yaprak')

    nv = 9
    for k in range(nv):
        a = angs[0] + (angs[-1] - angs[0]) * (k + 0.5) / nv + rnd.uniform(-0.07, 0.07)
        vein(a, a + rnd.uniform(-0.05, 0.05), 0.02, 0.85, 0.022)
        if k % 2 == 0:
            vein(a, a + rnd.choice((-1, 1)) * 0.22, 0.42, 0.84, 0.011)


def lotus(b, centre, size, seed):
    rnd = random.Random(seed)
    c = Vector(centre)
    # (adet, taban yarıçapı, boy, eğim, genişlik)
    for li, (n, rb, L, elev, W) in enumerate(((8, 0.14, 0.8, 0.2, 0.19), (8, 0.11, 0.68, 0.62, 0.165),
                                               (6, 0.085, 0.53, 1.05, 0.14))):
        for k in range(n):
            a = TAU * k / n + li * 0.39 + rnd.uniform(-0.08, 0.08)
            d = Vector((math.cos(a), math.sin(a), 0))
            sd = Vector((-d.y, d.x, 0))
            el = elev + rnd.uniform(-0.07, 0.07)
            p = c + d * rb * size + UP * (0.045 + 0.028 * li) * size
            prev_t = 0.0
            rows = []
            for t, wf in ((0.0, 0.34), (0.3, 0.84), (0.62, 1.0), (0.87, 0.64), (1.0, 0.0)):
                e = el + ((prev_t + t) / 2 - 0.4) * 0.95
                p = p + (d * math.cos(e) + UP * math.sin(e)) * (L * size * (t - prev_t))
                prev_t = t
                w = W * size * wf
                nrm = -d * math.sin(e) + UP * math.cos(e)
                col = mixc((0.64, 0.12, 0.4), (1.0, 1.0, 1.0), smooth(0.08, 0.92, t))
                if li == 0:
                    col = tuple(x * 0.92 for x in col)
                if wf:
                    rows.append([b.v(p + sd * w * s + nrm * w * 0.6 * s * s,
                                     tuple(x * (0.84 if s == 0 else (1.0 if abs(s) < 1 else 0.94)) for x in col))
                                 for s in (-1.0, -0.55, 0.0, 0.55, 1.0)])
                else:
                    tip = b.v(p, (1.0, 0.93, 1.0))
            b.grid(rows, 'tac', flip=True)
            for i in range(4):
                b.f((rows[-1][i + 1], rows[-1][i], tip), 'tac')
    # orta yastık + ince ipçikler, yuvarlak başlı
    b.ico(c + UP * 0.13 * size, 0.085 * size, 'biyo_pembe',
          col=lambda p, d: 0.42 + 0.25 * max(0.0, d.z) + (0.2 if noise.noise(p * 30) > 0.1 else 0.0), sub=2, sc=(1, 1, 0.75))
    for k in range(26):
        a = k * 2.39996
        u = (k + 0.5) / 26
        d = Vector((math.cos(a), math.sin(a), 0))
        sd = Vector((-d.y, d.x, 0))
        p0 = c + d * (0.05 + 0.05 * u) * size + UP * 0.13 * size
        p1 = c + d * (0.07 + 0.19 * u) * size + UP * (0.36 - 0.1 * u + rnd.uniform(-0.025, 0.025)) * size
        mid = p0.lerp(p1, 0.5) + d * 0.045 * size
        prev = None
        for i, p in enumerate((p0, mid, p1)):
            w = sd * 0.0075 * size * (1 - 0.3 * i / 2)
            cur = (b.v(p - w, 0.45 + 0.2 * i), b.v(p + w, 0.45 + 0.2 * i))
            if prev:
                b.f((prev[0], prev[1], cur[1], cur[0]), 'biyo_pembe')
            prev = cur
        b.bud(p1, 0.02 * size, 'biyo_pembe')


def nilufer():
    begin(view=(0.35, -1.0, 0.85), dist=2.25, view2=(-0.5, -0.7, 0.6))
    big, right, front, back = (-1.05, 0.05, 1.5), (1.3, 0.65, 1.2), (0.95, -1.3, 0.95), (-0.35, 1.65, 0.7)
    b = B()
    lily_pad(b, (-1.05, 0.05, 0.08), 1.5, -2.2, 1, 40, over=(right, back))
    lily_pad(b, (1.3, 0.65, 0.12), 1.2, -0.5, 4, 36)
    lily_pad(b, (0.95, -1.3, 0.06), 0.95, -1.0, 7, 30, over=(right, big))
    lily_pad(b, (-0.35, 1.65, 0.14), 0.7, 2.0, 9, 24)
    b.obj('yaprak', angle=75)
    b = B()
    lotus(b, (-0.65, -0.3, 0.12), 1.15, 3)
    lotus(b, (1.45, 0.75, 0.16), 0.84, 8)
    b.obj('cicek', angle=180)
    # tomurcuk
    b = B()
    base = Vector((0.45, -0.05, -0.3))
    pts = spline([base, base + Vector((-0.08, -0.08, 0.5)), base + Vector((-0.02, -0.2, 0.95)),
                  base + Vector((0.18, -0.42, 1.18))], 10)
    b.tube(pts, [lerp(0.055, 0.04, i / 10) for i in range(11)], 7, 'yaprak', col=lambda t, k: 0.45 + 0.4 * t, tip=False)
    axis = (pts[-1] - pts[-2]).normalized().lerp(UP, 0.45).normalized()
    t1 = axis.orthogonal().normalized()
    t2 = axis.cross(t1)
    rows = []
    sides = 16
    prof = [(0.045, -0.02), (0.13, 0.05), (0.175, 0.14), (0.18, 0.23), (0.145, 0.33), (0.09, 0.42), (0.035, 0.485)]
    for i, (r, h) in enumerate(prof):
        row = []
        for k in range(sides):
            a = TAU * k / sides + i * 0.22
            rib = math.cos(a * 4 - i * 0.9)
            v = mixc((0.66, 0.22, 0.48), (1.0, 0.95, 1.0), i / (len(prof) - 1))
            row.append(b.v(pts[-1] + axis * h + (t1 * math.cos(a) + t2 * math.sin(a)) * r * (1.0 + 0.09 * rib),
                           tuple(x * (0.86 + 0.14 * rib) for x in v)))
        rows.append(row)
    b.grid(rows, 'tac', closed=True)
    tip = b.v(pts[-1] + axis * 0.52, 1.0)
    for k in range(sides):
        b.f((rows[-1][k], rows[-1][(k + 1) % sides], tip), 'tac')
    for i in range(4):
        a = TAU * i / 4 + 0.3
        d = t1 * math.cos(a) + t2 * math.sin(a)
        s = axis.cross(d)
        o = pts[-1]
        sp = [(0.05, -0.01, 0.045, 0.45), (0.17, 0.08, 0.085, 0.6), (0.2, 0.2, 0.08, 0.75), (0.16, 0.34, 0.045, 0.88)]
        rr = [[b.v(o + d * (rad - 0.012 * abs(j - 1)) + axis * h + s * w * (j - 1), v) for j in range(3)]
              for rad, h, w, v in sp]
        b.grid(rr, 'yaprak')
        end = b.v(o + d * 0.09 + axis * 0.45, 0.98)
        b.f((rr[-1][0], rr[-1][1], end), 'yaprak')
        b.f((rr[-1][1], rr[-1][2], end), 'yaprak')
    b.obj('gonca', angle=180)
    done(4200, lods=False, ao_dist=0.45)


# =========================================================================== dev denizanası
def anasi():
    begin(view=(0.45, -1.0, 0.12), dist=2.35, view2=(0.4, -0.7, -0.8))
    rnd = random.Random(5)
    N_LAP = 16
    SEC = N_LAP * 5
    b = B()
    # (yarıçap, z, parlaklık, fisto genliği)
    prof = [(0.55, 1.22, 0.28, 0), (0.94, 1.04, 0.34, 0), (1.22, 0.8, 0.42, 0), (1.43, 0.53, 0.55, 0),
            (1.56, 0.27, 0.72, 0.05), (1.64, 0.07, 1.0, 0.1), (1.58, -0.09, 1.0, 0.095), (1.43, -0.1, 0.6, 0.055)]
    rows = []
    for i, (r, z, v, s) in enumerate(prof):
        row = []
        for k in range(SEC):
            a = TAU * k / SEC
            lap = (0.5 - 0.5 * math.cos(a * N_LAP)) ** 0.55      # 0: lop arası, 1: yuvarlak lop
            rr = r * (1 + s * (lap - 0.65) * 0.9)
            zz = z - s * 1.4 * lap + s * 0.45 + 0.02 * math.sin(3 * a)
            vv = v
            if k % 5 == 0:
                vv = min(1.0, v + 0.42) if i > 0 else v + 0.2    # ışınsal kanallar
            elif k % 5 in (1, 4) and i >= 3:
                vv = min(1.0, v + 0.1)
            row.append(b.v((rr * math.cos(a), rr * math.sin(a), zz), vv))
        rows.append(row)
    top = b.v((0, 0, 1.3), 0.22)
    for k in range(SEC):
        b.f((top, rows[0][k], rows[0][(k + 1) % SEC]), 'biyo')
    b.grid(rows, lambda i, j: 'biyo_mor' if i >= 4 else 'biyo', closed=True, flip=True)
    b.obj('can', angle=180)

    b = B()                                             # iç zar
    inner = [(0.45, 0.98, 0.2), (0.78, 0.82, 0.25), (1.02, 0.58, 0.32), (1.16, 0.34, 0.45), (1.22, 0.14, 0.8)]
    rows = []
    for i, (r, z, v) in enumerate(inner):
        row = []
        for k in range(32):
            a = TAU * k / 32
            w = 1.0 + (0.07 if i >= 3 else 0.02) * math.cos(8 * a)
            row.append(b.v((r * w * math.cos(a), r * w * math.sin(a), z + 0.03 * math.cos(8 * a)),
                           min(1.0, v + (0.3 if k % 4 == 0 else 0.0))))
        rows.append(row)
    b.grid(rows, 'biyo_mor', closed=True, flip=True)
    c = b.v((0, 0, 1.02), 0.18)
    for k in range(32):
        b.f((c, rows[0][k], rows[0][(k + 1) % 32]), 'biyo_mor')
    b.obj('zar', angle=180)

    b = B()                                             # yonca biçimli dört organ
    for q in range(4):
        a = TAU * q / 4 + 0.35
        d = Vector((math.cos(a), math.sin(a), 0))
        sd = Vector((-d.y, d.x, 0))
        cen = d * 0.55
        pts = []
        for i in range(15):
            th = -math.pi * 0.83 + TAU * 0.83 * i / 14
            rr = 0.34 * (1 + 0.05 * math.sin(i * 1.0))
            p = cen + d * math.cos(th) * rr * 1.1 + sd * math.sin(th) * rr * 0.9
            p.z = 1.08 - 0.2 * (p.x * p.x + p.y * p.y)
            pts.append(p)
        b.tube(pts, [0.03 + 0.06 * math.sin(math.pi * (0.06 + 0.88 * i / 14)) for i in range(15)], 5, 'biyo_pembe',
               col=lambda t, k: 0.62 + 0.38 * math.sin(math.pi * t), start=True)
    b.obj('organ', angle=180)

    b = B()                                             # fırfırlı, burgulu ağız kolları
    for q in range(5):
        a0 = TAU * q / 5 + 0.2
        L = rnd.uniform(3.5, 4.5)
        ph = rnd.uniform(0, 6)
        slot = 'biyo_pembe' if q % 2 == 0 else 'biyo_mor'
        n = 22
        spine = []
        for i in range(n + 1):
            t = i / n
            rad = 0.2 + 0.55 * math.sin(math.pi * min(1, t * 0.9)) * (0.65 + 0.35 * math.sin(t * 6 + ph))
            spine.append(Vector((math.cos(a0) * rad + 0.13 * math.sin(t * 5 + ph),
                                 math.sin(a0) * rad + 0.13 * math.cos(t * 4 + ph), 0.75 - L * t)))
        rows = []
        for i in range(n + 1):
            t = i / n
            p = spine[i]
            tang = (spine[min(n, i + 1)] - spine[max(0, i - 1)]).normalized()
            tw = a0 + 1.57 + t * 3.4 + ph
            sd = Vector((math.cos(tw), math.sin(tw), 0))
            sd = (sd - tang * sd.dot(tang)).normalized()
            fn = tang.cross(sd).normalized()
            w = 0.34 * (1 - t) ** 0.65 * smooth(0.0, 0.18, t) + 0.02
            v = 1.0 - 0.6 * t ** 1.3
            row = []
            for s, ruf, wid, val in ((-1, 1.0, 1.0, 1.0), (-1, 0.55, 0.7, 0.62), (-1, 0.1, 0.36, 0.4), (0, 0.0, 0.0, 0.85),
                                     (1, 0.1, 0.36, 0.4), (1, 0.55, 0.7, 0.62), (1, 1.0, 1.0, 1.0)):
                wave = math.sin(i * 1.0 + ph + (2.2 if s > 0 else 0.0))
                wave2 = math.sin(i * 1.0 + ph + (2.2 if s > 0 else 0.0) + 1.57)
                row.append(b.v(p + sd * s * w * wid * (1 + 0.16 * ruf * wave2) + fn * w * 0.9 * ruf * wave, v * val))
            rows.append(row)
        b.grid(rows, slot)
    b.obj('kollar', angle=180)

    b = B()                                             # ince dokunaçlar
    NT = 20
    for q in range(NT):
        a = TAU * (q + 0.5) / NT + rnd.uniform(-0.08, 0.08)
        d = Vector((math.cos(a), math.sin(a), 0))
        sd = Vector((-d.y, d.x, 0))
        L = rnd.uniform(3.2, 5.0) if q % 3 else rnd.uniform(2.0, 2.9)
        ph = rnd.uniform(0, 6)
        freq = rnd.uniform(4.0, 5.6)
        pts = []
        for i in range(11):
            t = i / 10
            spread = 1.42 + 0.38 * math.sin(math.pi * t * 0.85) - 0.35 * t * t
            p = d * spread + sd * 0.25 * math.sin(t * freq + ph) * t + d * 0.12 * math.cos(t * freq * 0.8 + ph) * t
            p.z = -0.08 - L * t
            pts.append(p)
        b.tube(pts, [0.038 * (1 - 0.82 * i / 10) + 0.004 for i in range(11)], 3, 'biyo',
               col=lambda t, k: 0.95 - 0.68 * t ** 0.9, tip=False)
    b.obj('dokunac', angle=180)
    done(4600, lods=False, ao_dist=0.5, strength=0.5, ground=None)


# =========================================================================== kambur balina
_W = [  # s, yarı genişlik, sırt yüksekliği, karın derinliği
    (0.0, 0.1, 0.05, 0.12), (0.02, 0.5, 0.2, 0.42), (0.06, 0.82, 0.36, 0.78), (0.12, 1.08, 0.55, 1.08),
    (0.2, 1.3, 0.92, 1.38), (0.3, 1.46, 1.25, 1.55), (0.42, 1.4, 1.32, 1.46), (0.55, 1.14, 1.17, 1.17),
    (0.68, 0.74, 0.9, 0.82), (0.8, 0.4, 0.62, 0.52), (0.9, 0.19, 0.39, 0.31), (0.96, 0.14, 0.25, 0.21),
    (1.0, 0.11, 0.13, 0.12)]
Y0, YLEN = -7.5, 13.5


def _jaw(s):
    return math.pi * (0.64 - 0.2 * smooth(0.0, 0.2, s) - 0.14 * smooth(0.2, 0.27, s))


def _pleat(s, a):
    """0..1 oluk derinliği (1 = oluk dibi). a: karından (0) sırta (π) açı."""
    a = abs(a)
    fade = smooth(0.015, 0.08, s) * (1 - smooth(0.42, 0.55, s)) * (1 - smooth(0.34 * math.pi, 0.42 * math.pi, a))
    if fade <= 0:
        return 0.0
    u = (a / math.radians(14.4)) % 1.0
    return fade * max(0.0, 1.0 - abs(u - 0.5) * 3.2)


def _whale_pt(s, a, extra=0.0):
    """Gövde yüzeyi: s boy (0 burun), a açı (0 alt, ±π üst)."""
    w, ht, hb = interp(_W, s)
    ca, sa = math.cos(a), math.sin(a)
    h = hb if ca > 0 else ht
    ex = 0.88
    x = math.copysign(abs(sa) ** ex, sa) * w
    z = -math.copysign(abs(ca) ** ex, ca) * h
    z += -0.16 * (1 - smooth(0.0, 0.25, s))                       # baş hafif aşağı
    y = Y0 + YLEN * s
    d = Vector((x / max(w, 1e-3) ** 2, 0, (z) / max(h, 1e-3) ** 2))
    d = d.normalized() if d.length > 1e-6 else Vector((0, -1, 0))
    k = extra - 0.11 * _pleat(s, a)
    if s < 0.3:
        dj = (abs(a) - _jaw(s)) / 0.085
        k -= 0.09 * math.exp(-dj * dj) * (1 - smooth(0.24, 0.29, s))
        dl = (abs(a) - _jaw(s) + 0.2) / 0.16                      # alt çene dudağı kabarık
        k += 0.07 * math.exp(-dl * dl) * (1 - smooth(0.2, 0.28, s))
    # hava deliği tümseği ve sırt kamburu
    if ca < 0:
        top = smooth(0.6, 1.0, -ca)
        k += 0.14 * top * math.exp(-((s - 0.21) / 0.035) ** 2)
        k += 0.16 * smooth(0.9, 1.0, -ca) * math.exp(-((s - 0.665) / 0.035) ** 2)
    return Vector((x, y, z)) + d * k, d


def _belly_line(s):
    return math.pi * (0.4 - 0.1 * smooth(0.45, 0.75, s) - 0.14 * smooth(0.75, 1.0, s)) + 0.11 * nz((s * 17, 0.3, 0), 1.0)


def _ratio(a, b):
    ca, cb = hex_rgb(PAL[a]), hex_rgb(PAL[b])
    return tuple(min(1.0, ca[i] / cb[i]) for i in range(3))


def _wing(b, stations, slot_top, slot_bot, col_top, col_bot, nc=6):
    """Kanat/yüzgeç: stations = [(hücum noktası, kaçma noktası, kalınlık, üst yönü)]."""
    tops, bots = [], []
    for i, (le, te, th, up) in enumerate(stations):
        le, te, up = Vector(le), Vector(te), Vector(up)
        tr, br = [], []
        for j in range(nc + 1):
            c = j / nc
            p = le.lerp(te, c)
            h = th * (math.sin(math.pi * min(1.0, c ** 0.6)) if 0 < j < nc else 0.0)
            v = b.v(p + up * h * 0.6, col_top(i, j, p))
            tr.append(v)
            br.append(b.v(p - up * h * 0.4, col_bot(i, j, p)) if 0 < j < nc else v)
        tops.append(tr)
        bots.append(br)
    return tops, bots


def balina():
    begin(view=(1.0, -0.8, 0.28), dist=2.6, view2=(0.02, -0.05, 1.0) if os.environ.get('DENIZ_TOP') else (0.75, -0.7, -0.55))
    rnd = random.Random(7)
    belly_mix = _ratio('balina', 'balina_karin')
    b = B()
    half = [0.0]
    d = math.radians(4.8)
    for i in range(1, 16):
        half.append(d * i)                                  # 0..72°: oluklar için sık
    for deg in (79, 87, 97, 110, 124, 140, 158, 180):
        half.append(math.radians(deg))
    angs = half + [-a for a in reversed(half[1:-1])]
    NR = 42
    rows = []
    for i in range(NR + 1):
        s = i / NR
        row = []
        for a in angs:
            p, n = _whale_pt(s, a)
            aa = abs(a)
            bl = _belly_line(s)
            mott = 0.5 + 0.5 * nz(p, 1.7)
            edge = smooth(bl - 0.55, bl, aa)
            g = 1.0 - 0.62 * _pleat(s, a) - 0.2 * max(0.0, nz(p, 2.6))
            under = tuple(x * g for x in mixc((1, 1, 1), belly_mix, edge ** 1.2))
            top = smooth(0.45 * math.pi, 0.95 * math.pi, aa)
            g2 = 1.0 - 0.34 * top - 0.14 * (1 - mott) - 0.12 * max(0.0, nz(p, 0.7))
            over = (g2, g2, g2)
            if aa < bl + 0.3:                               # sınır: sırt yuvası karınla aynı koyulukta başlar
                over = tuple(x * (g + (1 - g) * smooth(bl, bl + 0.3, aa)) for x in over)
            if s < 0.29 and abs(aa - _jaw(s)) < 0.09:
                over = (0.3, 0.3, 0.34)
            col = {'balina': over, 'balina_karin': under}
            row.append(b.v(p, col))
        rows.append(row)
    n_ang = len(angs)

    def slot(i, j):
        s = (i + 0.5) / NR
        a = (abs(angs[j]) + abs(angs[(j + 1) % n_ang])) / 2
        return 'balina_karin' if a < _belly_line(s) else 'balina'

    b.grid(rows, slot, closed=True, flip=True)
    # burun kapağı
    nose = b.v(Vector((0, Y0 - 0.06, -0.16)), 0.75)
    for j in range(n_ang):
        b.f((nose, rows[0][j], rows[0][(j + 1) % n_ang]), 'balina')
    tail = b.v(Vector((0, Y0 + YLEN + 0.1, 0)), 0.6)
    for j in range(n_ang):
        b.f((tail, rows[-1][(j + 1) % n_ang], rows[-1][j]), 'balina')
    b.obj('govde', angle=48)

    # ---- yüzgeçler
    b = B()
    for side in (-1, 1):
        root, _ = _whale_pt(0.3, side * math.radians(62), extra=-0.22)
        n = 16
        st = []
        for i in range(n + 1):
            t = i / n
            p = root + Vector((side * (3.7 * t - 0.15 * t * t), 2.7 * t ** 1.35, -1.55 * t + 0.35 * t * t))
            chord = 1.2 * (1 - 0.35 * t) * math.sqrt(max(0.0, 1 - t ** 5)) * (0.78 + 0.34 * math.sin(math.pi * min(1, t * 1.2))) + 0.04
            bump = 0.14 * (i % 2) * smooth(0.12, 0.35, t) * (1 - smooth(0.88, 1.0, t))
            fwd = Vector((side * 0.3, -1.0, 0.1)).normalized()
            le = p + fwd * (chord * 0.45 + bump)
            te = p - fwd * chord * 0.55
            up = Vector((side * 0.34, 0.05, 0.94)).normalized()
            st.append((le, te, 0.3 * (1 - 0.82 * t) + 0.02, up))

        def ctop(i, j, p):
            t = i / n
            white = nz(p, 1.9) + 1.1 * t - 0.75 + (0.35 if j == 0 else 0)
            g = 0.62 + 0.38 * smooth(-0.1, 0.5, white)
            dark = g * 0.9
            return {'balina': (dark, dark, dark), 'balina_karin': (g * belly_mix[0] * 1.6, g * belly_mix[1] * 1.6, g * belly_mix[2] * 1.6) if white <= 0.45 else (g, g, g)}

        def cbot(i, j, p):
            g = 0.78 + 0.22 * nz(p, 2.2) - (0.16 if j % 2 else 0)
            return (g, g, g)

        tops, bots = _wing(b, st, 'balina', 'balina_karin', ctop, cbot)
        b.grid(tops, lambda i, j: 'balina_karin' if (i >= n - 4 and j < 2) else 'balina', flip=side > 0)
        b.grid(bots, 'balina_karin', flip=side < 0)
        # hücum kenarı midyeleri ve ışıltıları
        for i in range(3, n - 1, 2):
            le = Vector(st[i][0])
            for k in range(2):
                q = le + Vector((rnd.uniform(-0.05, 0.05), rnd.uniform(0.0, 0.1), rnd.uniform(-0.03, 0.05)))
                b.dome(q, (side * 0.3, -0.8, 0.5), rnd.uniform(0.045, 0.08), 0.07, 5, 'balina_karin', col=1.0, top=0.45)
        for i in range(2, n, 2):
            le, te, th, up = (Vector(st[i][0]), Vector(st[i][1]), st[i][2], Vector(st[i][3]))
            q = le.lerp(te, 0.55) + up * th * 0.58
            b.dome(q, up, 0.06 * (1 - 0.4 * i / n) + 0.015, 0.035, 6, 'biyo', col=0.75, top=1.0)

    # ---- kuyruk yüzgeci (yatay, çentikli, arkası testere dişli)
    FY = Y0 + YLEN - 0.55
    n = 11
    for side in (-1, 1):
        st = []
        for i in range(n + 1):
            t = i / n
            x = side * 2.7 * t
            yle = FY + 1.35 * t ** 1.5 + 0.05
            yte = FY + 1.45 + 0.7 * smooth(0.0, 0.55, t) * (1 - 0.0) - 0.22 * (1 - smooth(0.0, 0.12, t)) + 0.14 * t ** 3
            yte += (0.09 if i % 2 else -0.02) * smooth(0.08, 0.2, t) * (1 - smooth(0.85, 1.0, t))
            if i == n:
                yle = yte - 0.04
            z = 0.22 * t * t
            st.append(((x, yle, z), (x, yte, z), 0.3 * (1 - t) ** 1.3 + 0.015, (0, 0, 1)))

        def ctop(i, j, p):
            g = 0.66 - 0.12 * smooth(0, 1, j / 6) + 0.12 * nz(p, 2.0)
            return (g, g, g)

        def cbot(i, j, p):
            white = (j in (1, 2, 3, 4) and 1 <= i <= n - 3) and nz(p, 1.6) > -0.25
            return (0.95, 0.95, 0.95) if white else (belly_mix[0] * 1.4, belly_mix[1] * 1.4, belly_mix[2] * 1.4)

        tops, bots = _wing(b, st, 'balina', 'balina_karin', ctop, cbot)
        b.grid(tops, 'balina', flip=side > 0)
        b.grid(bots, 'balina_karin', flip=side < 0)
        for i in range(2, n, 2):
            le, te = Vector(st[i][0]), Vector(st[i][1])
            b.dome(le.lerp(te, 0.62) + UP * st[i][2] * 0.5, UP, 0.075 - 0.003 * i, 0.04, 6, 'biyo', col=0.75)

    # sırt yüzgeçciği
    st = []
    for i in range(5):
        t = i / 4
        base_p, _ = _whale_pt(0.67, math.pi, extra=-0.08)
        z = base_p.z + 0.46 * t
        st.append(((0, base_p.y - 0.55 + 0.85 * t ** 0.8, z), (0, base_p.y + 0.55 + 0.05 * t, z), 0.2 * (1 - t) + 0.015, (1, 0, 0)))
    tops, bots = _wing(b, st, 'balina', 'balina', lambda i, j, p: 0.6, lambda i, j, p: 0.6, nc=4)
    b.grid(tops, 'balina', flip=False)
    b.grid(bots, 'balina', flip=True)
    b.obj('yuzgec', angle=55)

    # ---- baş tümsekleri, midyeler, göz, takımyıldız benekler
    b = B()
    for s, a in ([(0.035, 180), (0.07, 180), (0.11, 180), (0.15, 180)] +
                 [(s, sg * d) for s, d in ((0.04, 142), (0.075, 130), (0.11, 147), (0.145, 133), (0.05, 112), (0.095, 105),
                                           (0.175, 150)) for sg in (-1, 1)] +
                 [(s, sg * d) for s, d in ((0.02, 70), (0.055, 68), (0.095, 66), (0.14, 63)) for sg in (-1, 1)]):
        p, nr = _whale_pt(s, math.radians(a), extra=-0.025)
        b.dome(p, nr, 0.17, 0.065, 6, 'balina', col=0.82, top=0.92)
    for s0, a0, cnt, spread in ((0.03, 25, 12, 0.02), (0.07, -40, 8, 0.015), (0.015, 100, 6, 0.01),
                                (0.3, -5, 7, 0.02), (0.86, 40, 5, 0.012)):
        for k in range(cnt):
            s = s0 + rnd.uniform(-spread, spread)
            a = math.radians(a0 + rnd.uniform(-14, 14))
            p, nr = _whale_pt(s, a, extra=-0.015)
            b.dome(p, nr, rnd.uniform(0.07, 0.13), rnd.uniform(0.025, 0.045), 5, 'balina_karin', col=0.62, top=0.85)
    for sg in (-1, 1):
        p, nr = _whale_pt(0.228, sg * math.radians(80), extra=-0.03)
        b.dome(p, nr, 0.19, 0.07, 8, 'balina', col=0.55, top=0.55)   # göz çerçevesi
        b.dome(p + nr * 0.03, nr, 0.115, 0.11, 8, 'balina', col=0.06, top=0.06)
        b.dome(p + nr * 0.13 + Vector((0, -0.04, 0.035)), nr, 0.026, 0.02, 4, 'biyo', col=1.0)
        # sırt boyunca takımyıldız
        for k in range(30):
            s = 0.2 + 0.72 * k / 29 + rnd.uniform(-0.012, 0.012)
            a = sg * math.radians(rnd.uniform(128, 137) + 16 * math.sin(k * 0.55))
            p, nr = _whale_pt(s, a, extra=0.004)
            big = k % 5 == 0
            sz = (0.095 if big else rnd.uniform(0.032, 0.055)) * (1 - 0.45 * smooth(0.65, 0.95, s))
            b.dome(p, nr, sz, 0.02, 6 if big else 4, 'biyo', col=0.8, top=1.0)
            if big:
                for j in range(3):
                    p2, n2 = _whale_pt(s + rnd.uniform(-0.02, 0.02), a + sg * math.radians(rnd.uniform(-16, 12)), extra=0.004)
                    b.dome(p2, n2, 0.025, 0.012, 4, 'biyo', col=0.7)
    b.obj('ayrinti', angle=60)
    done(6500, lods=False, ao_dist=1.2, ground=None)


# =========================================================================== manta vatozu
_VLE = [(0, -0.92), (0.12, -0.9), (0.22, -0.74), (0.4, -0.52), (0.6, -0.27), (0.82, 0.08), (1.0, 0.5)]
_VTE = [(0, 1.05), (0.12, 0.92), (0.22, 0.66), (0.4, 0.45), (0.6, 0.37), (0.82, 0.41), (1.0, 0.56)]
_VTH = [(0, 0.46), (0.1, 0.42), (0.2, 0.29), (0.35, 0.15), (0.6, 0.08), (0.85, 0.04), (1.0, 0.012)]


def vatoz():
    begin(view=(0.45, -0.75, 0.75), dist=2.3, view2=(0.4, -0.8, -0.7))
    b = B()
    U = [0, 0.06, 0.13, 0.21, 0.3, 0.41, 0.53, 0.66, 0.79, 0.9, 1.0]
    xs = [-u for u in reversed(U[1:])] + U
    NC = 10
    top_mix = _ratio('vatoz', 'balina_karin')
    tops, bots = [], []

    def station(u):
        le = interp(_VLE, u)[0]
        te = interp(_VTE, u)[0]
        th = max(0.012, interp(_VTH, u)[0])
        return le, te, th, 0.2 * u * u

    for x in xs:
        u = abs(x)
        le, te, th, zc = station(u)
        tr, br = [], []
        for j in range(NC + 1):
            c = j / NC
            y = lerp(le, te, c)
            h = th * math.sin(math.pi * c ** 0.62) if 0 < j < NC else 0.0
            p = Vector((2.5 * x, y, zc + h * 0.65))
            # sırt deseni: koyu zemin, omuzlarda açık hilal lekeleri ve dalgalı benekler
            sh = math.exp(-(((u - 0.24) / 0.13) ** 2 + ((c - 0.3 - 0.5 * max(0, u - 0.18)) / 0.16) ** 2))
            g = 0.42 + 0.58 * sh + 0.16 * max(0.0, nz(p, 2.4)) + 0.2 * smooth(0.6, 1.0, c) * (0.5 + 0.5 * math.sin(u * 30))
            if u < 0.05:
                g *= 0.75
            g = min(1.0, g)
            if 0 < j < NC:
                v = b.v(p, g)
            else:                                           # ortak kenar köşesi: yuvaya göre renk
                e = min(1.0, smooth(0.55, 0.95, u) + (0.8 if j == NC else 0.6))
                v = b.v(p, {'vatoz': g, 'balina_karin': mixc((1, 1, 1), top_mix, e)})
            tr.append(v)
            if 0 < j < NC:
                q = Vector((2.5 * x, y, zc - h * 0.4))
                edge = smooth(0.55, 0.95, u) + smooth(0.75, 1.0, c) * 0.8 + (0.6 if j == 1 else 0)
                col = mixc((1, 1, 1), top_mix, min(1.0, edge))
                if 0.3 < c < 0.7 and u < 0.3 and nz(q, 4.0) > 0.25:
                    col = tuple(k * 0.55 for k in col)
                br.append(b.v(q, col))
            else:
                br.append(v)
        tops.append(tr)
        bots.append(br)
    b.grid(tops, 'vatoz', flip=True)
    b.grid(bots, 'balina_karin', flip=False)
    b.obj('govde', angle=60)

    b = B()
    # ışıyan kenar çizgisi (hücum ve kaçma kenarı)
    for edge, wid in ((0, 0.05), (1, 0.03)):
        rows = []
        for x in xs:
            u = abs(x)
            le, te, th, zc = station(u)
            y = le if edge == 0 else te
            s = 1 if edge == 0 else -1
            w = wid * (1 - 0.55 * u)
            v = 1.0 - 0.3 * u
            rows.append([b.v((2.5 * x, y - s * 0.008, zc), v), b.v((2.5 * x, y + s * w, zc + 0.02 + th * 0.12), v * 0.7)])
        b.grid(rows, 'biyo', flip=edge == 0)

    def surf(x, c):
        u = abs(x)
        le, te, th, zc = station(u)
        h = th * math.sin(math.pi * c ** 0.62)
        return Vector((2.5 * x, lerp(le, te, c), zc + h * 0.65))

    rnd = random.Random(3)
    for sg in (-1, 1):
        # benekler: omuzdan kanat ucuna iki yay
        for i in range(9):
            u = 0.13 + 0.074 * i
            c = 0.56 + 0.08 * math.sin(i * 0.9)
            p = surf(sg * u, c)
            b.dome(p + UP * 0.004, UP, 0.062 * (1 - 0.06 * i), 0.02, 5, 'biyo', col=0.85, top=1.0)
            if i < 6:
                p = surf(sg * (u + 0.03), c + 0.16 + rnd.uniform(-0.04, 0.04))
                b.dome(p + UP * 0.004, UP, 0.028, 0.012, 4, 'biyo', col=0.7)
        for i in range(3):
            p = surf(sg * (0.07 + 0.035 * i), 0.24 + 0.07 * i)
            b.dome(p + UP * 0.004, UP, 0.035, 0.015, 4, 'biyo', col=0.9)
        # solungaç yarıkları (karında)
        for i in range(5):
            y = -0.45 + 0.13 * i
            def belly(x, yy):
                le, te, th, zc = station(abs(x) / 2.5)
                cc = max(0.02, min(0.98, (yy - le) / (te - le)))
                return Vector((x, yy, zc - th * math.sin(math.pi * cc ** 0.62) * 0.4 - 0.014))

            x0, x1 = sg * 0.12, sg * (0.36 - 0.012 * i)
            q = [b.v(belly(x0, y - 0.018), 0.12), b.v(belly(x1, y + 0.025), 0.12),
                 b.v(belly(x1, y + 0.065), 0.12), b.v(belly(x0, y + 0.022), 0.12)]
            b.f(q if sg < 0 else q[::-1], 'vatoz')
        # baş yüzgeçleri (kepçe): öne uzanıp içe kıvrılan yassı loblar
        rows = []
        for i in range(8):
            t = i / 7
            p = Vector((sg * (0.34 + 0.06 * math.sin(t * 2.5) - 0.17 * t * t), -0.84 - 0.62 * t, 0.02 - 0.1 * t * t))
            w = 0.13 * (1 - 0.62 * t ** 2)
            tw = 1.25 * t
            side = Vector((sg * math.cos(tw), 0, -math.sin(tw)))
            nrm = Vector((sg * math.sin(tw), 0, math.cos(tw)))
            rows.append([b.v(p - side * w, 0.55), b.v(p + nrm * w * 0.5, 0.45), b.v(p + side * w, 0.75)])
        b.grid(rows, 'vatoz', flip=sg > 0)
        tipv = b.v(rows[-1][1].co + Vector((-sg * 0.02, -0.1, -0.04)), 1.0)
        b.f((rows[-1][0], rows[-1][1], tipv), 'biyo')
        b.f((rows[-1][1], rows[-1][2], tipv), 'biyo')
        # gözler
        le, te, th, zc = station(0.155)
        e = Vector((sg * 0.43, le + 0.07, zc + 0.08))
        b.dome(e, (sg * 0.8, -0.45, 0.45), 0.085, 0.09, 7, 'vatoz', col=0.08, top=0.08)
        b.dome(e + Vector((sg * 0.065, -0.05, 0.055)), (sg * 0.8, -0.45, 0.45), 0.022, 0.015, 4, 'biyo', col=1.0)
    # sırt yüzgeçciği ve ince uzun kuyruk
    a, c_, d = b.v((0, 0.78, 0.1), 0.6), b.v((0, 1.08, 0.04), 0.6), b.v((0, 1.12, 0.24), 0.85)
    b.f((a, c_, d), 'vatoz')
    pts = [Vector((0.1 * math.sin(t / 10 * 3.0) * t / 10, 0.95 + 2.45 * t / 10, 0.02 + 0.08 * (t / 10) ** 2)) for t in range(11)]
    b.tube(pts, [0.085 * (1 - t / 10) ** 1.4 + 0.008 for t in range(11)], 5, 'vatoz', col=lambda t, k: 0.6 - 0.15 * t,
           tip=False)
    for i in (4, 6, 8, 10):
        b.dome(pts[i] + UP * 0.012, UP, 0.03, 0.022, 4, 'biyo', col=0.9)
    b.obj('ayrinti', angle=60)
    done(1500, lods=False, ao_dist=0.5, strength=0.6, ground=None)


# =========================================================================== resif balığı
def balik():
    begin(view=(1.0, -0.35, 0.15), dist=2.2, view2=(0.6, -0.8, 0.5))
    b = B()
    # (y, yarı yükseklik, yarı genişlik, z kayması, parlaklık)
    st = [(-0.43, 0.034, 0.019, -0.008, 1.0), (-0.36, 0.093, 0.045, 0.0, 1.0), (-0.25, 0.155, 0.065, 0.006, 0.9),
          (-0.11, 0.185, 0.07, 0.008, 0.3), (0.03, 0.16, 0.058, 0.004, 0.2), (0.15, 0.1, 0.038, 0.0, 0.4),
          (0.23, 0.045, 0.02, 0.0, 0.75)]
    rows = []
    for i, (y, h, w, z, v) in enumerate(st):
        row = []
        for k in range(10):
            a = TAU * k / 10
            vv = v * (1.0 if abs(math.cos(a)) < 0.8 else 0.75)
            if k in (2, 3, 7, 8) and i in (2, 4):
                vv = 1.0 if i == 2 else 0.8                     # yan şerit
            row.append(b.v((math.sin(a) * w, y, z - math.cos(a) * h), vv))
        rows.append(row)
    b.grid(rows, 'biyo', closed=True, flip=True)
    mouth = b.v((0, -0.455, -0.012), 0.8)
    for k in range(10):
        b.f((mouth, rows[0][k], rows[0][(k + 1) % 10]), 'biyo')

    end = b.v((0, 0.265, 0), 0.8)
    for k in range(10):
        b.f((end, rows[-1][(k + 1) % 10], rows[-1][k]), 'biyo')

    def fin(base, outer, flip=False):
        """Işınlı zar: dip koyu, uç parlak; uç kenarı dişli, ışınlar arası loş."""
        base, outer = [Vector(p) for p in base], [Vector(p) for p in outer]
        inner, mid, edge = [], [], []
        for i in range(2 * len(base) - 1):
            a, c = i // 2, (i + 1) // 2
            p0, p1 = base[a].lerp(base[c], 0.5), outer[a].lerp(outer[c], 0.5)
            ray = i % 2 == 0
            if not ray:
                p1 = p1.lerp(p0, 0.14)
            inner.append(b.v(p0, 0.28))
            mid.append(b.v(p0.lerp(p1, 0.55), 0.8 if ray else 0.4))
            edge.append(b.v(p1, 1.0 if ray else 0.7))
        b.grid([inner, mid, edge], 'biyo_mor', flip=flip)

    # sırt ve anal yüzgeç: akıcı, geriye savrulan
    fin([(0, -0.24, 0.15), (0, -0.13, 0.18), (0, -0.01, 0.168), (0, 0.09, 0.128), (0, 0.18, 0.07)],
        [(0, -0.2, 0.25), (0, -0.04, 0.34), (0, 0.13, 0.34), (0, 0.28, 0.28), (0, 0.36, 0.17)])
    fin([(0, -0.08, -0.172), (0, 0.04, -0.14), (0, 0.14, -0.092), (0, 0.2, -0.052)],
        [(0, -0.01, -0.27), (0, 0.14, -0.28), (0, 0.27, -0.22), (0, 0.32, -0.12)])
    # çatal kuyruk: sapa bitişik, uçları uzun
    fin([(0, 0.215, 0.042), (0, 0.235, 0.022), (0, 0.262, 0.0), (0, 0.235, -0.022), (0, 0.215, -0.042)],
        [(0, 0.5, 0.265), (0, 0.4, 0.11), (0, 0.33, 0.0), (0, 0.4, -0.11), (0, 0.5, -0.265)])
    for s in (-1, 1):
        # göğüs yüzgeci
        a, c = b.v((s * 0.063, -0.22, -0.035), 0.55), b.v((s * 0.066, -0.17, -0.075), 0.55)
        d, e = b.v((s * 0.14, -0.1, -0.015), 1.0), b.v((s * 0.15, -0.07, -0.085), 1.0)
        f = b.v((s * 0.115, -0.08, -0.14), 0.9)
        b.f((a, d, e, c), 'biyo_mor')
        b.f((c, e, f), 'biyo_mor')
        # karın ipliği
        g, h_, i_ = b.v((s * 0.03, -0.16, -0.17), 0.6), b.v((s * 0.03, -0.11, -0.175), 0.6), b.v((s * 0.05, 0.04, -0.28), 1.0)
        b.f((g, h_, i_), 'biyo_mor')
        # göz: açık halka + koyu bebek
        eye = Vector((s * 0.047, -0.325, 0.028))
        b.dome(eye, (s, -0.22, 0.05), 0.042, 0.012, 7, 'biyo', col=1.0, top=1.0)
        b.dome(eye + Vector((s * 0.007, -0.003, 0)), (s, -0.22, 0.05), 0.023, 0.018, 5, 'biyo', col=0.02, top=0.02)
    b.obj('balik', angle=70)
    done(260, lods=False, ao_dist=0.15, strength=0.5, ground=None)

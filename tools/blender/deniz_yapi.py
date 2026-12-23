"""Gece Okyanusu yapı modelleri: karaya oturmuş kalyon, balina iskeleti tüneli, yarı batık mermer tapınak
(models/deniz_{gemi,kemer,tapinak}.py sarmalayıcıları).

Tüm geometri `Kit` ile tek ağda toplanır: her yüz kendi materyal yuvasını ve köşe rengini (tahta tahta ton farkı,
damar, aşınma) taşır; kapalı katılar işaretli hacimle, tek yüzlü levhalar `out` yön ipucuyla dışa çevrilir.
Son geçiş: yukarı bakan yüzlerde yosun lekesi → sea_tint → bake_ao (done).
Ek önizleme açıları: DENIZ_OUT=<klasör> ortam değişkeni.
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

import dtmodel
from deniz_ortak import EMISSIVE, M, PAL, done, fbm, mixc, sea_tint, smooth
from dtmodel import _shade_layer, reset, tint
from orman_parcalar import _frames

V = Vector
UP = V((0, 0, 1))
TAU = math.pi * 2


# ----------------------------------------------------------------------------- önizleme (su düzlemi, arka yüz ayıklama)
def _cull(m):
    nt = m.node_tree
    if 'dz_cull' in nt.nodes:
        return
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    b = nt.nodes.get('Principled BSDF')
    if 'dt_shade' in nt.nodes and m.name in EMISSIVE:
        em = nt.nodes.new('ShaderNodeVectorMath')
        em.operation = 'MULTIPLY'
        em.inputs[1].default_value = b.inputs['Emission Color'].default_value[:3]
        nt.links.new(nt.nodes['dt_shade'].outputs['Color'], em.inputs[0])
        nt.links.new(em.outputs[0], b.inputs['Emission Color'])
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    mx.name = 'dz_cull'
    nt.links.new(geo.outputs['Backfacing'], mx.inputs[0])
    nt.links.new(b.outputs[0], mx.inputs[1])
    nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs['Surface'])


_render = dtmodel.render_preview


def _preview(path):
    objs = dtmodel._mesh_objs()
    pts = [o.matrix_world @ V(c) for o in objs for c in o.bound_box]
    mn, mx = V(map(min, *pts)), V(map(max, *pts))
    for o in objs:
        for m in o.data.materials:
            _cull(m)
    me = bpy.data.meshes.new('su')
    me.from_pydata([(mn.x, mn.y, 0), (mx.x, mn.y, 0), (mx.x, mx.y, 0), (mn.x, mx.y, 0)], [], [(0, 1, 2, 3)])
    wm = bpy.data.materials.new('su')
    wm.use_nodes = True
    b = wm.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.01, 0.04, 0.09, 1)
    b.inputs['Roughness'].default_value = 0.25
    me.materials.append(wm)
    w = bpy.data.objects.new('su', me)
    bpy.context.collection.objects.link(w)
    _render(path)
    extra = os.environ.get('DENIZ_OUT')
    if extra:
        keep = dtmodel.PREVIEW_DIR_VEC, dtmodel.PREVIEW_DIST
        for i, v in enumerate(EXTRA_VIEWS):
            dtmodel.PREVIEW_DIR_VEC, dtmodel.PREVIEW_DIST = v
            _render(os.path.join(extra, f'{os.path.splitext(os.path.basename(path))[0]}_{i}.png'))
        dtmodel.PREVIEW_DIR_VEC, dtmodel.PREVIEW_DIST = keep
    bpy.data.objects.remove(w)


EXTRA_VIEWS = [((-1.0, -0.55, 0.3), 2.2), ((0.4, 1.0, 0.35), 2.2)]
dtmodel.render_preview = _preview


def _start():
    reset()
    dtmodel.PREVIEW_DIR_VEC = (0.6, -1.0, 0.16)
    dtmodel.PREVIEW_DIST = 2.2


# ----------------------------------------------------------------------------- ağ toplayıcı
class Kit:
    def __init__(self):
        self.co, self.faces, self.mats, self.cols = [], [], [], []
        self.slots = []
        self.weld = {}
        self.group = 0
        self.mx = Matrix.Identity(4)

    def mark(self, name):
        n = sum(len(f) - 2 for f in self.faces)
        print(f'[model] bolum {name}: {n - getattr(self, "_marked", 0)}')
        self._marked = n

    def new_group(self):
        self.group += 1

    def _v(self, p):
        k = (self.group, round(p.x, 3), round(p.y, 3), round(p.z, 3))
        i = self.weld.get(k)
        if i is None:
            i = self.weld[k] = len(self.co)
            self.co.append(p)
        return i

    def face(self, pts, mat, col=1.0, out=None):
        """pts: yerel noktalar; col: sayı, (r,g,b), fn(p) ya da köşe başına liste. out: dış yön ipucu (yerel)."""
        if callable(col):
            cs = [col(p) for p in pts]
        elif isinstance(col, list):
            cs = col
        else:
            cs = [col] * len(pts)
        cs = [(c, c, c) if isinstance(c, (int, float)) else tuple(c) for c in cs]
        if out is not None:
            n = V()
            for i, a in enumerate(pts):
                b = pts[(i + 1) % len(pts)]
                n += V(((a.y - b.y) * (a.z + b.z), (a.z - b.z) * (a.x + b.x), (a.x - b.x) * (a.y + b.y)))
            if n.dot(out) < 0:
                pts, cs = pts[::-1], cs[::-1]
        ids, cc = [], []
        for p, c in zip(pts, cs):
            i = self._v(self.mx @ p)
            if i not in ids:
                ids.append(i)
                cc.append(c)
        if len(ids) < 3:
            return
        if mat not in self.slots:
            self.slots.append(mat)
        self.faces.append(ids)
        self.mats.append(self.slots.index(mat))
        self.cols.append(cc)

    def solid(self, start):
        """start indeksinden beri eklenen kapalı kabuk ters sarımlıysa çevirir."""
        vol = 0.0
        if len(self.faces) == start:
            return
        o = self.co[self.faces[start][0]]
        for f in self.faces[start:]:
            a = self.co[f[0]] - o
            for i in range(1, len(f) - 1):
                vol += a.dot((self.co[f[i]] - o).cross(self.co[f[i + 1]] - o))
        if vol < 0:
            for k in range(start, len(self.faces)):
                self.faces[k] = self.faces[k][::-1]
                self.cols[k] = self.cols[k][::-1]

    def loft(self, rings, mat, col=1.0, cap0=True, cap1=True, closed=True):
        """Halkalar arasında yüzey; mat fonksiyon olabilir mat(i, k)."""
        self.new_group()
        start = len(self.faces)
        n = len(rings[0])
        mf = mat if callable(mat) else (lambda i, k: mat)
        for i in range(len(rings) - 1):
            A, B = rings[i], rings[i + 1]
            for k in range(n if closed else n - 1):
                j = (k + 1) % n
                self.face([A[k], A[j], B[j], B[k]], mf(i, k), col)
        if cap0:
            self.face(list(rings[0])[::-1], mf(0, 0), col)
        if cap1:
            self.face(list(rings[-1]), mf(len(rings) - 2, 0), col)
        self.solid(start)

    def prism(self, lo, hi, mat, col=1.0):
        self.loft([lo, hi], mat, col)

    def box(self, c, size, mat, col=1.0, rot=None, ch=0.0):
        """Kutu; ch > 0 ise düşey kenarları pahlı."""
        c = V(c)
        sx, sy, sz = (s / 2 for s in size)
        if ch:
            poly = [(-sx + ch, -sy), (sx - ch, -sy), (sx, -sy + ch), (sx, sy - ch), (sx - ch, sy), (-sx + ch, sy),
                    (-sx, sy - ch), (-sx, -sy + ch)]
        else:
            poly = [(-sx, -sy), (sx, -sy), (sx, sy), (-sx, sy)]
        R = rot or Matrix.Identity(3)
        self.prism([c + R @ V((x, y, -sz)) for x, y in poly], [c + R @ V((x, y, sz)) for x, y in poly], mat, col)

    def tube(self, pts, radii, mat, col=1.0, sides=6, cap0=True, cap1=True, rfn=None, sq=1.0, phase=0.0):
        pts, fr = _frames(pts)
        if isinstance(radii, (int, float)):
            radii = [radii] * len(pts)
        rings = []
        for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr)):
            ring = []
            for k in range(sides):
                a = TAU * k / sides + phase
                r = radii[i] * (rfn(i, k, p) if rfn else 1.0)
                ring.append(p + (n1 * math.cos(a) + n2 * math.sin(a) * sq) * r)
            rings.append(ring)
        self.loft(rings, mat, col, cap0, cap1)
        return rings

    def lathe(self, c, profile, mat, col=1.0, sides=12, cap0=True, cap1=True, sc=(1, 1), rot=None):
        c = V(c)
        R = rot or Matrix.Identity(3)
        rings = [[c + R @ V((r * math.cos(TAU * k / sides) * sc[0], r * math.sin(TAU * k / sides) * sc[1], z))
                  for k in range(sides)] for r, z in profile]
        self.loft(rings, mat, col, cap0, cap1)

    def sheet(self, grid, mat, col=1.0, thick=0.0, out=None, holes=()):
        """grid[i][j] noktaları; thick > 0 ise arka yüz de örülür. col: fn(i, j)."""
        cf = col if callable(col) else (lambda i, j: col)
        ni, nj = len(grid), len(grid[0])
        nrm = []
        for i in range(ni):
            row = []
            for j in range(nj):
                a = grid[min(i + 1, ni - 1)][j] - grid[max(i - 1, 0)][j]
                b = grid[i][min(j + 1, nj - 1)] - grid[i][max(j - 1, 0)]
                n = a.cross(b)
                n = n.normalized() if n.length > 1e-9 else V((0, -1, 0))
                if out is not None and n.dot(out) < 0:
                    n = -n
                row.append(n)
            nrm.append(row)
        for side in (1, -1):
            if side == -1 and not thick:
                break
            self.new_group()
            g = [[grid[i][j] + nrm[i][j] * (thick * 0.5 * side if thick else 0) for j in range(nj)] for i in range(ni)]
            for i in range(ni - 1):
                for j in range(nj - 1):
                    if (i, j) in holes:
                        continue
                    ids = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                    hint = sum((nrm[a][b] for a, b in ids), V()) * side
                    self.face([g[a][b] for a, b in ids], mat, [cf(a, b) for a, b in ids], out=self._local_dir(hint))

    def _local_dir(self, d):
        return d

    def build(self, name, angle=42):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.co], [], self.faces)
        for s in self.slots:
            me.materials.append(M(s, 0.45 if s in ('altin', 'metal', 'mermer', 'mermer_koyu') else 0.8,
                                  0.6 if s == 'altin' else 0.0))
        assert len(me.polygons) == len(self.faces)
        for p, mi in zip(me.polygons, self.mats):
            p.material_index = mi
            p.use_smooth = True
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        a = _shade_layer(me)
        for p, cc in zip(me.polygons, self.cols):
            for li, c in zip(p.loop_indices, cc):
                a.data[li].color = (c[0], c[1], c[2], 1.0)
        return o


def _report(o):
    me = o.data
    me.calc_loop_triangles()
    mn = V(map(min, *[v.co for v in me.vertices]))
    mx = V(map(max, *[v.co for v in me.vertices]))
    print(f'[model] bilgi tris={len(me.loop_triangles)} slots={sorted(m.name for m in me.materials)} '
          f'x=({mn.x:.2f},{mx.x:.2f}) y=({mn.y:.2f},{mx.y:.2f}) z=({mn.z:.2f},{mx.z:.2f})')


def moss(o, amount=0.5, scale=0.35, zmax=99.0, tone=(0.55, 0.9, 0.6), slots=None):
    def fn(p, n, slot):
        if slot in EMISSIVE or (slots and slot not in slots) or p.z > zmax:
            return 1.0
        k = smooth(0.0, 0.35, fbm(p, scale) + amount - 0.5) * smooth(0.35, 0.85, n.z)
        return mixc((1, 1, 1), tone, k)
    tint(o, fn)


def jit(seed, lo=0.72, hi=1.0):
    r = random.Random(seed)
    v = r.uniform(lo, hi)
    w = r.uniform(-0.035, 0.035)
    return (min(1, v * (1 + w)), v, min(1, v * (1 - w)))


def cmul(c, k):
    return (c[0] * k, c[1] * k, c[2] * k)


# ----------------------------------------------------------------------------- ortak parçalar
def sag_pts(a, b, sag, n=8):
    a, b = V(a), V(b)
    return [a.lerp(b, i / n) - V((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]


def rope(k, a, b, sag=0.3, r=0.04, n=4, mat='halat', col=0.9, sides=3):
    k.tube(sag_pts(a, b, sag, n), r, mat, col, sides=sides, cap0=False, cap1=False)


def lantern(k, top, s=1.0):
    """top: askı noktası; gövde aşağı sarkar (yükseklik 0,95*s)."""
    t = V(top)
    k.lathe(t, [(0.05 * s, -0.04 * s), (0.11 * s, -0.12 * s), (0.34 * s, -0.27 * s), (0.36 * s, -0.31 * s)], 'metal', 0.75, sides=6)
    k.lathe(t, [(0.2 * s, -0.80 * s), (0.28 * s, -0.55 * s), (0.25 * s, -0.31 * s)], 'isik',
            lambda p: 1.0 if p.z < t.z - 0.4 * s else 0.75, sides=6, cap0=False, cap1=False)
    k.lathe(t, [(0.04 * s, -0.95 * s), (0.25 * s, -0.86 * s), (0.25 * s, -0.79 * s)], 'metal', 0.7, sides=6)
    for i in range(3):
        a = TAU * i / 3
        c = V((math.cos(a), math.sin(a), 0))
        k.tube([t + c * 0.22 * s + V((0, 0, -0.81 * s)), t + c * 0.31 * s + V((0, 0, -0.55 * s)),
                t + c * 0.28 * s + V((0, 0, -0.3 * s))], 0.022 * s, 'metal', 0.8, sides=3, cap0=False, cap1=False)


def coral(k, base, size, mat, seed, up=UP, depth=2):
    """Dallı mercan: uçları aydınlık, dibi koyu."""
    r = random.Random(seed)
    base, up = V(base), V(up).normalized()

    def branch(p, d, ln, rad, lv):
        side = d.orthogonal().normalized()
        side.rotate(Matrix.Rotation(r.uniform(0, TAU), 3, d))
        mid = p + d * ln * 0.5 + side * ln * 0.14
        end = p + d * ln + side * ln * 0.05 + UP * ln * 0.18
        k.tube([p, mid, end], [rad, rad * 0.78, rad * 0.55], mat,
               lambda q: 0.55 + 0.45 * min(1.0, (q - base).length / (size * 1.2)), sides=3, cap0=False)
        if lv > 0:
            for i in range(2):
                s2 = d.orthogonal().normalized()
                s2.rotate(Matrix.Rotation(r.uniform(0, TAU), 3, d))
                branch(p.lerp(end, 0.45 + 0.3 * i), (d * 0.7 + s2 * 0.75 + UP * 0.25).normalized(),
                       ln * 0.68, rad * 0.62, lv - 1)

    for i in range(3):
        d = (up + V((r.uniform(-0.8, 0.8), r.uniform(-0.8, 0.8), r.uniform(-0.2, 0.5)))).normalized()
        branch(base - up * 0.1, d, size * r.uniform(0.55, 0.85), size * 0.1, depth if i == 0 else depth - 1)


def fan(k, base, size, mat, seed, face=V((0, -1, 0))):
    """Deniz yelpazesi: dalgalı kenarlı, iki yüzlü yelpaze + damarlar."""
    r = random.Random(seed)
    base = V(base)
    side = V(face).cross(UP).normalized()
    fwd = side.cross(UP)
    n = 9
    grid = []
    lob = [r.uniform(0.78, 1.1) for _ in range(n)]
    for j, fr in enumerate((0.08, 0.55, 1.0)):
        row = []
        for i in range(n):
            a = -1.15 + 2.3 * i / (n - 1)
            ln = size * fr * (lob[i] if j == 2 else 1)
            row.append(base + side * math.sin(a) * ln + UP * math.cos(a) * ln + fwd * (0.12 * size * math.sin(a * 4 + seed) * fr))
        grid.append(row)
    k.sheet(grid, mat, lambda j, i: (0.45, 0.75, 1.0)[j] * (0.85 if i % 2 else 1.0), thick=0.03)
    for i in (2, 6):
        k.tube([base, grid[1][i], base.lerp(grid[2][i], 0.97)], [size * 0.05, size * 0.028, size * 0.012], mat, 0.95, sides=3)


def weed(k, top, length, seed, width=0.16, mat='yosun', drift=0.25):
    """Sarkan yosun şeridi (iki yüzlü, kıvrımlı)."""
    r = random.Random(seed)
    top = V(top)
    a = r.uniform(0, TAU)
    d = V((math.cos(a), math.sin(a), 0))
    s = d.cross(UP)
    n = 3
    g0, g1 = [], []
    for i in range(n + 1):
        t = i / n
        p = top - UP * length * t + d * drift * math.sin(t * 3.0 + a) * t + s * 0.12 * math.sin(t * 7 + seed)
        w = width * (1 - 0.75 * t) * (1 + 0.45 * math.sin(t * 11 + seed))
        tw = d * math.sin(t * 2.5) * 0.6 + s * math.cos(t * 2.5)
        g0.append(p - tw * w)
        g1.append(p + tw * w)
    base = jit(seed, 0.6, 1.0)
    k.sheet([g0, g1], mat, lambda i, j: cmul(base, 1.0 - 0.35 * j / n), thick=0.015)


def barnacle(k, p, n, r, seed):
    p, n = V(p), V(n).normalized()
    a = n.orthogonal().normalized()
    b = n.cross(a)
    base = [p + (a * math.cos(TAU * i / 5) + b * math.sin(TAU * i / 5)) * r for i in range(5)]
    top = [p + n * r * 0.8 + (a * math.cos(TAU * i / 5) + b * math.sin(TAU * i / 5)) * r * 0.4 for i in range(5)]
    k.new_group()
    c = jit(seed, 0.6, 0.95)
    for i in range(5):
        j = (i + 1) % 5
        k.face([base[i], base[j], top[j], top[i]], 'mercan_krem', c, out=(base[i] + base[j]) / 2 - p + n * 0.2)
    k.face([top[0], top[2], top[3]], 'mercan_krem', cmul(c, 0.4), out=n)
    k.face([top[0], top[1], top[2]], 'mercan_krem', cmul(c, 0.4), out=n)
    k.face([top[0], top[3], top[4]], 'mercan_krem', cmul(c, 0.4), out=n)


# ============================================================================= 1) KALYON
_HX = [-16.6, -15.8, -14.4, -12.4, -10.0, -7.4, -4.6, -1.6, 1.4, 4.4, 7.2, 9.8, 12.0, 13.6, 15.0]
_HB = [0.16, 0.95, 2.05, 3.2, 4.0, 4.45, 4.62, 4.65, 4.58, 4.4, 4.15, 3.85, 3.55, 3.28, 3.0]
_HK = [-0.6, -1.7, -2.4, -2.7, -2.8, -2.8, -2.8, -2.8, -2.8, -2.75, -2.6, -2.2, -1.6, -0.9, -0.2]
_HG = [5.5, 5.1, 4.6, 4.05, 3.7, 3.5, 3.4, 3.4, 3.48, 3.65, 3.9, 4.25, 4.65, 4.95, 5.25]
_SEC = [(0.02, 0.0), (0.4, 0.03), (0.68, 0.1), (0.87, 0.21), (0.97, 0.34), (1.0, 0.48), (0.99, 0.61), (0.945, 0.74),
        (0.885, 0.87), (0.85, 1.0)]
NSTR = 15


def _interp(x, xs, ys):
    if x <= xs[0]:
        return ys[0]
    for i in range(1, len(xs)):
        if x <= xs[i]:
            t = (x - xs[i - 1]) / (xs[i] - xs[i - 1])
            return ys[i - 1] + (ys[i] - ys[i - 1]) * t
    return ys[-1]


def hp(x, t, side, off=0.0):
    """Gövde yüzeyi noktası: x boyunca, t 0 (omurga) → 1 (küpeşte), side ±1; off dışa kayma."""
    B, K, G = _interp(x, _HX, _HB), _interp(x, _HX, _HK), _interp(x, _HX, _HG)
    zs = [z for _, z in _SEC]
    y = _interp(t, zs, [u for u, _ in _SEC]) * B
    fine = smooth(-8.0, -16.6, x)           # pruvada V kesit
    y = y * (1 - fine * 0.35 * (1 - t))
    z = K + (G - K) * t
    y += off * min(1.0, B / 1.0)
    return V((x, side * max(y, 0.04), z))


def t_of_z(x, z):
    K, G = _interp(x, _HX, _HK), _interp(x, _HX, _HG)
    return max(0.0, min(1.0, (z - K) / (G - K)))


def deck_z(x):
    return _interp(x, _HX, _HG) - 0.95


def _hull(k, hole):
    """Kaplama sıraları (bindirmeli), delik, borda içi, omurga."""
    ts = [(i / NSTR) for i in range(NSTR + 1)]
    for side in (-1, 1):
        k.new_group()
        for s in range(NSTR):
            ta, tb = ts[s], ts[s + 1]
            cut = hole.get(s) if side < 0 else None
            xs = [x for x in _HX if x not in (-15.8, -10.0, 9.8)]
            r = random.Random(s * 13 + side)
            butt = [_HX[i] for i in range(3 + r.randrange(3), len(_HX) - 2, 4)]
            bounds = sorted(set(xs + butt))
            if cut:
                bounds = sorted(set([x for x in bounds if x < cut[0] - 0.5 or x > cut[1] + 0.5] + list(cut)))
            tone = {}
            for x0, x1 in zip(bounds, bounds[1:]):
                if x1 - x0 < 0.02 or (cut and x0 >= cut[0] - 0.01 and x1 <= cut[1] + 0.01):
                    continue
                pid = sum(1 for b in butt if b <= (x0 + x1) / 2)
                if pid not in tone:
                    tone[pid] = jit(s * 101 + pid * 7 + side * 3, 0.62, 1.0)
                c = tone[pid]
                # kırık uçlar: alt ve üst köşe farklı x (kıymık)
                lo0 = hi0 = x0
                lo1 = hi1 = x1
                if cut and abs(x1 - cut[0]) < 0.01:
                    lo1 += r.uniform(-0.1, 0.55)
                    hi1 += r.uniform(-0.35, 0.3)
                if cut and abs(x0 - cut[1]) < 0.01:
                    lo0 += r.uniform(-0.55, 0.1)
                    hi0 += r.uniform(-0.3, 0.35)
                a, b = hp(lo0, ta, side, 0.085), hp(lo1, ta, side, 0.085)
                cc, d = hp(hi1, tb, side), hp(hi0, tb, side)
                out = V((0, side, -0.4 if ta < 0.2 else 0.05))
                k.face([a, b, cc, d], 'ahsap', [cmul(c, 0.8), cmul(c, 0.8), c, c], out=out)
                if s > 0:                                          # bindirme basamağı
                    k.face([hp(lo0, ta, side), hp(lo1, ta, side), b, a], 'ahsap_koyu', 0.7, out=V((0, side * 0.3, -1)))
    # borda içi (güverte üstü küpeşte duvarı) ve küpeşte tırabzanı
    for side in (-1, 1):
        k.new_group()
        for x0, x1 in zip(_HX[1:], _HX[2:]):
            if side < 0 and -3.0 < (x0 + x1) / 2 < 2.0:
                continue
            def inner(x, top):
                t = 1.0 if top else t_of_z(x, deck_z(x) - 0.05)
                return hp(x, t, side, -0.22)
            k.face([inner(x0, False), inner(x1, False), inner(x1, True), inner(x0, True)], 'ahsap_koyu',
                   jit(int(x0 * 10), 0.8, 1.0), out=V((0, -side, 0)))
        cap = [hp(x, 1.0, side, -0.08) + V((0, 0, 0.07)) for x in _HX]
        k.tube(cap, 0.17, 'ahsap_koyu', 1.0, sides=4, sq=0.8, phase=math.pi / 4)
        # borda kuşakları (iki kalın kuşak + yaldız şerit)
        for t, rad, mat in ((0.615, 0.17, 'ahsap_koyu'), (0.80, 0.15, 'ahsap_koyu'), (0.885, 0.07, 'altin')):
            pts = [hp(x, t, side, 0.09) for x in _HX]
            if side < 0 and int(t * NSTR) in hole:
                xa, xb = hole.get(int(t * NSTR), (99, 99))
                for part in ([p for p in pts if p.x < xa - 0.3] + [hp(xa + 0.25, t, side, 0.09)],
                             [hp(xb - 0.2, t, side, 0.09)] + [p for p in pts if p.x > xb + 0.3]):
                    k.tube(part, rad, mat, 0.9, sides=4, phase=math.pi / 4)
            else:
                k.tube(pts, rad, mat, 0.9, sides=4, phase=math.pi / 4)
    # ayna kıç (yatay tahtalar)
    x = _HX[-1]
    k.new_group()
    for s in range(NSTR):
        ta, tb = s / NSTR, (s + 1) / NSTR
        k.face([hp(x, ta, -1), hp(x, ta, 1), hp(x, tb, 1), hp(x, tb, -1)], 'ahsap', jit(s * 31, 0.65, 0.95), out=V((1, 0, 0)))
    # omurga ve pruva bodoslaması
    keel = [hp(x, 0.0, 1) * 1.0 for x in (13.6, 9.8, 4.4, -1.6, -7.4, -12.4, -14.4, -15.8)]
    for p in keel:
        p.y = 0
        p.z -= 0.1
    stem = keel + [V((-16.7, 0, -0.3)), V((-17.15, 0, 1.6)), V((-17.25, 0, 3.6)), V((-17.0, 0, 5.3)), V((-17.35, 0, 6.3)),
                   V((-17.95, 0, 6.55)), V((-18.25, 0, 6.15)), V((-17.95, 0, 5.9))]
    k.tube(stem, [0.25] * 8 + [0.3, 0.33, 0.34, 0.3, 0.24, 0.18, 0.14, 0.08], 'ahsap_koyu', 0.95, sides=6)


def _wreck_interior(k, hole):
    """Deliğin arkası: koyu iç kaplama, kıvrık postalar, kırık kemere ve sıcak ışık."""
    xa = min(a for a, _ in hole.values()) - 0.9
    xb = max(b for _, b in hole.values()) + 0.9
    k.new_group()
    nx, nt = 8, 7
    ts = [0.3 + 0.69 * j / nt for j in range(nt + 1)]
    for i in range(nx):
        x0, x1 = xa + (xb - xa) * i / nx, xa + (xb - xa) * (i + 1) / nx
        for j in range(nt):
            def q(x, t):
                p = hp(x, t, -1)
                p.y += 1.5
                return p

            def warm(x, t):
                d = math.hypot((x - 0.3) / 3.6, (t - 0.68) / 0.28)
                return mixc((0.3, 0.3, 0.3), (1.0, 0.8, 0.55), max(0, 1 - d))
            k.face([q(x0, ts[j]), q(x1, ts[j]), q(x1, ts[j + 1]), q(x0, ts[j + 1])], 'ahsap_koyu',
                   [warm(x0, ts[j]), warm(x1, ts[j]), warm(x1, ts[j + 1]), warm(x0, ts[j + 1])], out=V((0, -1, 0)))
    # postalar
    x = xa + 0.55
    n = 0
    while x < xb - 0.3:
        broken = n in (2, 4)
        tt = [0.38 + 0.6 * i / 7 for i in range(8)]
        parts = [tt] if not broken else [tt[:4], tt[5:]]
        for part in parts:
            k.tube([hp(x, t, -1, -0.3) for t in part], 0.16, 'ahsap_koyu', lambda p: (1.0, 0.85, 0.7), sides=4,
                   phase=math.pi / 4)
        x += 1.05
        n += 1
    # alt güverte kirişleri ve sandıklar
    for t, ln in ((0.66, 1.0), (0.86, 0.8)):
        a, b = hp(xa + 0.4, t, -1, -0.45), hp(xb - 0.4, t, -1, -0.45)
        k.tube([a, a.lerp(b, 0.5) - V((0, 0, 0.12)), a.lerp(b, ln)], 0.14, 'ahsap', 0.95, sides=4, phase=math.pi / 4)
    for i, (x, t, s) in enumerate(((-1.6, 0.67, 0.85), (-0.7, 0.67, 0.6), (1.8, 0.67, 0.75))):
        p = hp(x, t, -1, -1.0) + V((0, 0, s * 0.55))
        k.box(p, (s, s * 0.8, s), 'ahsap', jit(i + 70, 0.75, 1.0), rot=Matrix.Rotation(0.3 * i - 0.2, 3, 'Z'), ch=0.08)
    # içeride parıltı ve asılı fener
    for x, t, rx, rz in ((0.3, 0.74, 2.3, 0.95), (-2.3, 0.63, 1.1, 0.65)):
        c = hp(x, t, -1)
        c.y += 1.43
        k.new_group()
        for i in range(10):
            a0, a1 = TAU * i / 10, TAU * (i + 1) / 10
            k.face([c, c + V((math.cos(a0) * rx, 0, math.sin(a0) * rz)), c + V((math.cos(a1) * rx, 0, math.sin(a1) * rz))],
                   'isik', [(0.95, 0.75, 0.5), (0.16, 0.09, 0.05), (0.16, 0.09, 0.05)], out=V((0, -1, 0)))
    top = hp(0.6, 0.96, -1, -0.55)
    lantern(k, top, 0.9)
    # dışarı taşan kırık tahtalar
    r = random.Random(5)
    for s, (a, b) in sorted(hole.items()):
        for x, d in ((a, 1), (b, -1)):
            if r.random() < 0.55:
                t = (s + 0.3) / NSTR
                p = hp(x - d * 0.2, t, -1, 0.07)
                q = hp(x + d * r.uniform(0.5, 1.3), t + r.uniform(-0.04, 0.02), -1, r.uniform(0.15, 0.6))
                side = V((0, 0, 0.17))
                base = [p - side, p + side, p + side + V((0, 0.12, 0)), p - side + V((0, 0.12, 0))]
                tip = [q - side * 0.1, q + side * 0.1, q + side * 0.1 + V((0, 0.04, 0)), q - side * 0.1 + V((0, 0.04, 0))]
                k.prism(base, tip, 'ahsap', jit(s * 7 + d, 0.8, 1.0))


def _deck(k, x0, x1, zf, wf, seed, width=0.82, mat='ahsap', skip=()):
    """x boyunca güverte tahtaları. wf(x): yarı genişlik, zf(x): yükseklik."""
    n = max(2, int((x1 - x0) / 2.8))
    xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]
    W = max(wf(x) for x in xs)
    m = int(W / width) + 1
    k.new_group()
    for j in range(-m, m):
        for i, (a, b) in enumerate(zip(xs, xs[1:])):
            ya0, yb0 = j * width, (j + 1) * width - 0.03
            wa, wb = wf(a), wf(b)
            if ya0 >= max(wa, wb) or yb0 <= -max(wa, wb) or (j, i) in skip:
                continue

            def cl(y, w):
                return max(-w, min(w, y))
            pts = [V((a, cl(ya0, wa), zf(a))), V((b, cl(ya0, wb), zf(b))), V((b, cl(yb0, wb), zf(b))), V((a, cl(yb0, wa), zf(a)))]
            k.face(pts, mat, jit(seed + j * 17 + (i + j) // 3, 0.6, 1.0), out=UP)


def _railing(k, pts, h=0.95, step=0.7, broken=(), seed=0):
    """Korkuluk: torna parmaklıklar + küpeşte; broken aralıkları kırık."""
    acc, posts = 0.0, []
    for a, b in zip(pts, pts[1:]):
        ln = (b - a).length
        while acc <= ln:
            posts.append(a.lerp(b, acc / ln))
            acc += step
        acc -= ln
    r = random.Random(seed)
    for i, p in enumerate(posts):
        if i in broken:
            if r.random() < 0.6:
                k.tube([p, p + V((r.uniform(-0.2, 0.2), r.uniform(-0.2, 0.2), h * 0.4))], [0.09, 0.05], 'ahsap', 0.8, sides=4)
            continue
        k.lathe(p, [(0.07, 0), (0.13, h * 0.4), (0.06, h)], 'ahsap',
                jit(seed + i, 0.8, 1.0), sides=4, cap0=False, cap1=False)
    seg = []
    for i, p in enumerate(posts + [None]):
        if p is None or i in broken:
            if len(seg) > 1:
                k.tube(seg, 0.11, 'ahsap_koyu', 1.0, sides=4, sq=0.75, phase=math.pi / 4)
            seg = []
        else:
            seg.append(p + V((0, 0, h + 0.05)))


def _window(k, c, u, n, w, h, arch=True):
    """c merkez, u yatay yön, n dışa normal. Camı ışıklı, yaldız çerçeve ve kayıtlar."""
    c, u, n = V(c), V(u).normalized(), V(n).normalized()
    v = n.cross(u).normalized()
    if v.z < 0:
        v = -v
    outline = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h * 0.22)]
    if arch:
        outline += [(0, h / 2)]
    outline += [(-w / 2, h * 0.22)]
    pts = [c + u * a + v * b + n * 0.03 for a, b in outline]
    k.new_group()
    k.face(pts, 'isik', lambda p: 1.0 - 0.45 * max(0.0, min(1.0, (p - c).dot(v) / h + 0.35)), out=n)
    k.tube([p + n * 0.05 for p in pts] + [pts[0] + n * 0.05], 0.075, 'altin', 0.95, sides=4, cap0=False, cap1=False,
           phase=math.pi / 4)
    for a, b in (((0, -h / 2), (0, h / 2)), ((-w / 2, 0.0), (w / 2, 0.0))):
        k.tube([c + u * a[0] + v * a[1] + n * 0.07, c + u * b[0] + v * b[1] + n * 0.07], 0.032, 'ahsap_koyu', 1.0, sides=3,
               cap0=False, cap1=False)
    k.tube([c - u * (w * 0.62) - v * (h / 2 + 0.1) + n * 0.12, c + u * (w * 0.62) - v * (h / 2 + 0.1) + n * 0.12], 0.1,
           'altin', 0.8, sides=4, phase=math.pi / 4)


# kıç kalesi: x, yarı genişlik (alt, üst)
_CX = [6.6, 9.8, 12.6, 15.2, 16.0]


def castle_w(x, z):
    base = _interp(x, _HX, _HB) * 0.85 if x <= 15 else 3.0 * 0.85
    t = max(0.0, min(1.0, (z - _interp(x, _HX, _HG)) / 3.0))
    return base * (1 - 0.13 * t)


def castle_top(x):
    return _interp(x, _CX, [6.0, 6.35, 6.75, 7.35, 7.55])


def _castle(k):
    xs = [6.6, 8.2, 9.8, 11.4, 13.0, 14.6, 16.0]

    def bottom(x):
        return _interp(x, _HX, _HG) if x <= 15 else 5.25 + 0.55 * (x - 15)

    for side in (-1, 1):
        k.new_group()
        npl = 5
        for x0, x1 in zip(xs, xs[1:]):
            for j in range(npl):
                def p(x, f, off=0.0):
                    z = bottom(x) + (castle_top(x) - bottom(x)) * f
                    return V((x, side * (castle_w(x, z) + off), z))
                k.face([p(x0, j / npl, 0.05), p(x1, j / npl, 0.05), p(x1, (j + 1) / npl), p(x0, (j + 1) / npl)], 'ahsap',
                       jit(j * 19 + int(x0) + side, 0.62, 1.0), out=V((0, side, 0.1)))
        for f, rad, mat in ((0.06, 0.13, 'altin'), (0.98, 0.17, 'ahsap_koyu'), (0.88, 0.07, 'altin')):
            pts = []
            for x in xs:
                z = bottom(x) + (castle_top(x) - bottom(x)) * f
                pts.append(V((x, side * (castle_w(x, z) + 0.07), z)))
            k.tube(pts, rad, mat, 0.95, sides=4, phase=math.pi / 4)
        # yan pencereler (3)
        for x in (10.2, 12.2, 14.2):
            zb, zt = bottom(x), castle_top(x)
            z = zb + (zt - zb) * 0.48
            u = V((1, side * (castle_w(x + 0.5, z) - castle_w(x - 0.5, z)), (bottom(x + .5) - bottom(x - .5)) * 0.6))
            n = V((-u.y, u.x, 0)) * (1 if side > 0 else -1)
            _window(k, V((x, side * (castle_w(x, z) + 0.06), z)), u, n, 0.85, min(1.15, (zt - zb) * 0.68))
    # ön duvar (merdivenli, kapılı)
    x = 6.6
    zb, zt = deck_z(x), castle_top(x)
    k.new_group()
    for j in range(8):
        z0, z1 = zb + (zt - zb) * j / 8, zb + (zt - zb) * (j + 1) / 8
        w0, w1 = castle_w(x, z0), castle_w(x, z1)
        k.face([V((x, -w0, z0)), V((x, w0, z0)), V((x, w1, z1)), V((x, -w1, z1))], 'ahsap', jit(j * 41, 0.55, 0.85),
               out=V((-1, 0, 0)))
    _window(k, V((x - 0.05, -1.9, zb + 1.35)), V((0, 1, 0)), V((-1, 0, 0)), 0.7, 0.9)
    k.box(V((x - 0.08, 0, zb + 0.95)), (0.1, 1.2, 1.9), 'ahsap_koyu', 0.9)
    for dy in (-0.68, 0.68):
        k.box(V((x - 0.12, dy, zb + 1.0)), (0.14, 0.16, 2.05), 'altin', 0.8)
    k.box(V((x - 0.12, 0, zb + 2.05)), (0.16, 1.6, 0.16), 'altin', 0.9)
    # arka duvar: galeri (x=15.0..16.0 arası dışa yatık)
    zb, zt = 5.25, castle_top(16.0)

    def aft(f, y):
        return V((15.0 + 0.95 * f, y, zb + (zt - zb) * f))

    k.new_group()
    for j in range(6):
        f0, f1 = j / 6, (j + 1) / 6
        w0 = castle_w(15 + 0.95 * f0, zb + (zt - zb) * f0)
        w1 = castle_w(15 + 0.95 * f1, zb + (zt - zb) * f1)
        k.face([aft(f0, -w0), aft(f0, w0), aft(f1, w1), aft(f1, -w1)], 'ahsap', jit(j * 23, 0.6, 0.9), out=V((1, 0, -0.3)))
    nrm = V((zt - zb, 0, -0.95)).normalized()
    for i in range(5):
        _window(k, aft(0.5, (i - 2) * 0.96), V((0, 1, 0)), nrm, 0.66, 1.3)
    for f, rad, sag, mat in ((0.04, 0.17, 0.0, 'altin'), (0.15, 0.06, 0.0, 'altin'), (0.9, 0.12, -0.12, 'altin')):
        w = castle_w(15 + 0.95 * f, zb + (zt - zb) * f) + 0.08
        k.tube([aft(f, -w + 2 * w * i / 8) + nrm * 0.14 + V((0, 0, -sag * math.sin(math.pi * i / 8) * 2)) for i in range(9)],
               rad, mat, 0.9, sides=4, phase=math.pi / 4)
    for i in range(6):                                    # pencere arası yaldız sütunlar
        y = (i - 2.5) * 0.96
        k.tube([aft(0.17, y) + nrm * 0.1, aft(0.5, y) + nrm * 0.14, aft(0.86, y) + nrm * 0.1], [0.07, 0.1, 0.06], 'altin', 0.85,
               sides=5)
    for s in (-1, 1):                                     # köşe kıvrımları ve galeri altı konsollar
        for y, z, rr in ((2.55, 7.62, 0.42), (2.75, 5.2, 0.5)):
            c = aft((z - zb) / (zt - zb), s * y) + nrm * 0.2
            k.tube([c + V((0, s * math.cos(a) * r, math.sin(a) * r)) for a, r in
                    ((i * 1.1, rr * (1 - i / 9)) for i in range(7))], [0.1 - 0.009 * i for i in range(7)], 'altin', 0.95, sides=4)
        for y in (0.9, 2.2):
            k.tube([V((15.0, s * y, 3.7)), V((15.45, s * y, 4.25)), V((15.12, s * y, 5.15))], [0.08, 0.2, 0.17], 'ahsap_koyu', 1.0,
                   sides=5)
    # taç: orta kabartma
    top = aft(1.0, 0)
    for i in range(7):
        a = -1.2 + 0.4 * i
        k.tube([top + V((0.05, 0, 0.05)), top + V((0.1, math.sin(a) * 0.6, math.cos(a) * 0.5)),
                top + V((0.14, math.sin(a) * 1.05, math.cos(a) * 0.95))], [0.12, 0.09, 0.03], 'altin', 1.0, sides=4)
    # üst güverte ve korkuluk
    _deck(k, 6.6, 15.95, lambda x: castle_top(x) - 0.04, lambda x: castle_w(x, castle_top(x)) - 0.02, 900)
    for s in (-1, 1):
        _railing(k, [V((x, s * (castle_w(x, castle_top(x)) - 0.15), castle_top(x))) for x in (6.8, 9.8, 12.6, 15.7)], h=0.85,
                 step=1.02, broken=(3, 4) if s < 0 else (), seed=40 + s)
    w = castle_w(6.8, castle_top(6.8)) - 0.15
    _railing(k, [V((6.8, -w, castle_top(6.8))), V((6.8, w, castle_top(6.8)))], h=0.85, step=1.0, broken=(4,), seed=50)
    # büyük kıç feneri
    base = V((15.75, 0, castle_top(16) + 0.05))
    k.tube([base, base + V((0.35, 0, 0.9)), base + V((0.75, 0, 1.55)), base + V((1.05, 0, 1.5))], [0.11, 0.09, 0.07, 0.05],
           'metal', 0.9, sides=5)


def _wheel(k, c):
    """c: göbek; çark Y-Z düzleminde."""
    c = V(c)
    R = 0.72
    for rr, th in ((R, 0.075), (R * 0.45, 0.05)):
        k.tube([c + V((0, math.cos(TAU * i / 16) * rr, math.sin(TAU * i / 16) * rr)) for i in range(17)], th, 'ahsap', 1.0,
               sides=4, cap0=False, cap1=False)
    for i in range(8):
        a = TAU * i / 8 + 0.2
        d = V((0, math.cos(a), math.sin(a)))
        k.tube([c, c + d * R * 0.9, c + d * (R + 0.08), c + d * (R + 0.3)], [0.05, 0.035, 0.065, 0.035], 'ahsap', 0.9, sides=4)
    k.lathe(c, [(0.14, -0.13), (0.16, 0), (0.1, 0.16)], 'altin', 0.9, sides=8, rot=Matrix.Rotation(-math.pi / 2, 3, 'Y'))
    k.box(c + V((0.3, 0, -0.55)), (0.3, 0.35, 1.0), 'ahsap_koyu', 1.0, ch=0.07)


def _fittings(k):
    _deck(k, -10.4, 6.6, deck_z, lambda x: hp(x, t_of_z(x, deck_z(x)), 1, -0.2).y, 100)
    # baş kasarası
    fz = lambda x: deck_z(x) + 1.25
    fw = lambda x: _interp(x, _HX, _HB) * 0.84
    _deck(k, -15.4, -10.4, fz, fw, 500)
    k.new_group()
    x = -10.4
    for j in range(4):
        z0, z1 = deck_z(x) + 1.25 * j / 4, deck_z(x) + 1.25 * (j + 1) / 4
        k.face([V((x, -fw(x), z0)), V((x, fw(x), z0)), V((x, fw(x), z1)), V((x, -fw(x), z1))], 'ahsap', jit(j * 7, 0.6, 0.9),
               out=V((1, 0, 0)))
    for s in (-1, 1):
        k.new_group()
        for a, b in ((-15.4, -13.8), (-13.8, -12.2), (-12.2, -10.4)):
            k.face([V((a, s * fw(a), _interp(a, _HX, _HG) - 0.05)), V((b, s * fw(b), _interp(b, _HX, _HG) - 0.05)),
                    V((b, s * fw(b), fz(b))), V((a, s * fw(a), fz(a)))], 'ahsap', jit(int(a * 3) + s, 0.6, 0.9), out=V((0, s, 0)))
        _railing(k, [V((x, s * (fw(x) - 0.1), fz(x))) for x in (-15.0, -12.8, -10.5)], h=0.8, step=0.95,
                 broken=(2, 3) if s < 0 else (), seed=60 + s)
    _railing(k, [V((-10.5, -fw(-10.5) + 0.1, fz(-10.5))), V((-10.5, fw(-10.5) - 0.1, fz(-10.5)))], h=0.8, step=0.95,
             broken=(4,), seed=66)
    # ambar ağzı
    z = deck_z(-3.5)
    for y in (-1.15, 1.15):
        k.box(V((-3.5, y, z + 0.18)), (2.8, 0.22, 0.36), 'ahsap_koyu', 1.0, ch=0.05)
    for x in (-4.8, -2.2):
        k.box(V((x, 0, z + 0.18)), (0.22, 2.1, 0.36), 'ahsap_koyu', 1.0, ch=0.05)
    for i in range(5):
        k.box(V((-4.4 + i * 0.45, 0, z + 0.3)), (0.11, 2.15, 0.07), 'ahsap', 0.8)
    for i in range(2):
        k.box(V((-3.5, -0.35 + i * 0.7, z + 0.33)), (2.5, 0.1, 0.06), 'ahsap', 0.9)
    k.box(V((-3.5, 0, z + 0.03)), (2.55, 2.1, 0.04), 'ahsap_koyu', 0.25)
    # ırgat
    c = V((-6.8, 0, deck_z(-6.8)))
    k.lathe(c, [(0.62, 0), (0.56, 0.18), (0.34, 0.36), (0.3, 0.85), (0.46, 1.02), (0.5, 1.28), (0.3, 1.36)], 'ahsap', 0.9, sides=10)
    for i in range(6):
        a = TAU * i / 6 + 0.3
        k.tube([c + V((0, 0, 1.15)), c + V((math.cos(a) * 1.25, math.sin(a) * 1.25, 1.15))], [0.07, 0.05], 'ahsap_koyu', 1.0, sides=4)
    # fıçılar
    for i, (x, y) in enumerate(((3.6, -2.4), (4.4, -2.0), (5.5, 2.5), (-8.6, 2.2))):
        c = V((x, y, deck_z(x)))
        k.lathe(c, [(0.3, 0), (0.4, 0.28), (0.43, 0.5), (0.4, 0.72), (0.3, 1.0)], 'ahsap', jit(i + 5, 0.75, 1.0), sides=9)
        k.lathe(c, [(0.385, 0.16), (0.392, 0.24)], 'metal', 0.8, sides=9, cap0=False, cap1=False)
    # dümen çarkı (kıç kalesinde)
    _wheel(k, V((8.3, 0, castle_top(8.3) + 1.05)))
    # merdiven
    for s in (-1, 1):
        for i in range(6):
            t = i / 6
            k.box(V((5.0 + t * 1.55, s * 2.45, deck_z(5.5) + t * (castle_top(6.6) - deck_z(6.6)) + 0.12)), (0.3, 1.0, 0.09), 'ahsap',
                  jit(i, 0.75, 1.0))
        for dy in (-0.52, 0.52):
            k.tube([V((4.85, s * 2.45 + dy, deck_z(5))), V((6.6, s * 2.45 + dy, castle_top(6.6) + 0.1))], 0.09, 'ahsap_koyu', 1.0,
                   sides=4, phase=math.pi / 4)


def _spar(k, a, b, r0, r1, mat='ahsap', col=0.9, sides=8, n=4):
    a, b = V(a), V(b)
    k.tube([a.lerp(b, i / n) for i in range(n + 1)], [r0 + (r1 - r0) * i / n for i in range(n + 1)], mat,
           lambda p: cmul((1, 0.97, 0.92), 0.78 + 0.22 * noise.noise(p * 1.4) + 0.1), sides=sides)


def _yard(k, c, half, yaw, r=0.2, droop=0.0):
    c = V(c)
    d = V((math.sin(yaw), math.cos(yaw), 0))
    ends = [c - d * half + V((0, 0, -droop)), c + d * half + V((0, 0, droop))]
    k.tube([ends[0], c - d * half * 0.5 + V((0, 0, -droop * .5)), c, c + d * half * 0.5 + V((0, 0, droop * .5)), ends[1]],
           [r * 0.45, r * 0.8, r, r * 0.8, r * 0.45], 'ahsap_koyu', 1.0, sides=5)
    for t in (-0.12, 0.12):
        k.tube([c + d * t * 2 + V((0, 0, 0)), c + d * (t * 2 + 0.14)], r * 1.18, 'halat', 0.9, sides=6)
    return ends


def _sail(k, ya, yb, drop, billow, seed, nx=12, nz=9, tears=()):
    """ya, yb: seren uçları; drop: boy; billow: şişme vektörü. Yırtık alt kenar, delikler, düşey kırışıklar."""
    r = random.Random(seed)
    n = billow.normalized()
    ragged = []
    for i in range(nx + 1):
        base = 1.0 - r.uniform(0.0, 0.12) - (r.uniform(0.18, 0.45) if i % 5 == 2 or r.random() < 0.18 else 0)
        ragged.append(base)
    grid = []
    for i in range(nx + 1):
        u = i / nx
        col = []
        for j in range(nz + 1):
            v = j / nz
            d = v * ragged[i] * drop
            head = ya.lerp(yb, u)
            narrow = 1 - 0.06 * math.sin(math.pi * v)
            head = (ya + yb) / 2 + (head - (ya + yb) / 2) * narrow
            f = v * ragged[i]
            bul = math.sin(math.pi * (0.06 + 0.88 * u)) * math.sin(math.pi * min(1.0, f * 0.78 + 0.02))
            fold = 0.16 * math.sin(u * math.pi * 9 + seed) * smooth(0.0, 0.25, v) + 0.1 * math.sin(u * 17 + v * 7)
            sagz = -0.28 * math.sin(math.pi * ((u * 3) % 1.0)) * (1 - v) * 0.6 if j else -0.0
            col.append(head + V((0, 0, -d + (sagz if j == 1 else 0) - 0.18)) + billow * bul + n * fold)
        grid.append(col)
    holes = set(tears)

    def colr(i, j):
        s = 0.8 + 0.2 * noise.noise(V((i * 0.45, j * 0.45, seed)))
        s *= 1.0 - 0.25 * smooth(0.6, 1.0, j / nz)
        s *= 0.86 if i % 3 == 0 else 1.0                     # dikiş şeritleri
        return (s, s * 0.98, s * 0.93)
    k.sheet(grid, 'yelken', colr, thick=0.05, holes=holes)
    for i in range(nx + 1):                                  # yırtık uçlardan sarkan iplikler
        if ragged[i] < 0.7 and r.random() < 0.7:
            p = grid[i][nz]
            k.tube([p, p + V((0.1, 0, -0.5)), p + V((0.05, 0.05, -r.uniform(0.9, 1.6)))], [0.03, 0.02, 0.012], 'halat', 0.8, sides=3)
    for i in range(nx):                                      # seren bağları
        if i % 2 == 0:
            p = grid[i][0]
            q = ya.lerp(yb, i / nx)
            k.tube([p - V((0, 0, 0.05)), q + V((0, 0, 0.22))], 0.035, 'halat', 0.9, sides=3, cap0=False, cap1=False)
    return grid


def _shrouds(k, top, x, spread, z_off=0.0, n=3, skip=()):
    for s in (-1, 1):
        feet = []
        for i in range(n):
            xx = x + (i - (n - 1) / 2) * spread + 0.7
            feet.append(hp(xx, 1.0, s, 0.16) if xx < 6.6 else V((xx, s * (castle_w(xx, castle_top(xx)) + 0.05), castle_top(xx))))
        tops = [V(top) + V((0.12 * (i - 1), s * 0.3, 0)) for i in range(n)]
        for i in range(n):
            if (s, i) in skip:
                rope(k, tops[i], feet[i] + V((0, s * 1.4, -2.6)), sag=1.6, r=0.04, n=8)
                continue
            rope(k, tops[i], feet[i], sag=0.06, r=0.048, n=1, col=0.55)
            if s < 0:
                k.box(tops[i].lerp(feet[i], 0.955), (0.16, 0.13, 0.3), 'ahsap_koyu', 1.0)
        steps = int((V(top) - feet[1]).length / 1.3)
        for j in range(2, steps - 1):
            f = j / steps
            row = [feet[i].lerp(tops[i], f) for i in range(n) if (s, i) not in skip]
            if len(row) > 1:
                rr = random.Random(j * 7 + int(x) + s)
                if rr.random() < 0.1:
                    continue
                k.tube(row, 0.022, 'halat', 0.75, sides=3, cap0=False, cap1=False)


def _rigging(k):
    yaw = math.radians(52)
    d = V((math.sin(yaw), math.cos(yaw), 0))
    fwd = V((-math.cos(yaw), math.sin(yaw), 0))            # şişme yönü
    # --- ana direk: üçte ikiden kırık
    mx = 0.6
    base = V((mx, 0, deck_z(mx) - 0.3))
    brk = V((mx + 0.15, 0, 15.2))
    _spar(k, base, brk, 0.45, 0.3, sides=8, n=4)
    r = random.Random(3)
    for i in range(7):                                      # kıymıklar
        a = TAU * i / 7
        p = brk + V((math.cos(a) * 0.19, math.sin(a) * 0.19, -0.05))
        k.tube([p, p + V((math.cos(a) * 0.04, math.sin(a) * 0.04, r.uniform(0.35, 1.0)))], [0.12, 0.012], 'ahsap', 1.0, sides=3)
    for z in (6.0, 9.0, 12.5):
        k.lathe(V((mx + 0.08, 0, z)), [(0.41, -0.14), (0.43, 0), (0.41, 0.14)], 'metal', 0.7, sides=10, cap0=False, cap1=False)
    # devrik üst parça: halatlara takılı
    a, b = brk + V((-0.25, -0.35, -0.2)), brk + V((-5.4, -2.6, -6.6))
    _spar(k, a, b, 0.29, 0.16, sides=8, n=4)
    ye = _yard(k, a.lerp(b, 0.6), 2.6, math.radians(65), r=0.14, droop=1.1)
    for i in range(5):                                      # parçalanmış bez
        u = 0.12 + 0.19 * i
        p = ye[0].lerp(ye[1], u)
        ln = (1.5, 2.6, 1.0, 2.1, 1.3)[i]
        g = [[p, p + V((0.05, 0.1, -ln * 0.5)), p + V((0.25, 0.15, -ln))],
             [ye[0].lerp(ye[1], u + 0.15), ye[0].lerp(ye[1], u + 0.12) + V((0, 0, -ln * 0.55)),
              p + V((0.35, 0.2, -ln * 0.92))]]
        k.sheet(g, 'yelken', lambda i2, j2: (0.85 - 0.12 * j2, 0.83 - 0.12 * j2, 0.78 - 0.12 * j2), thick=0.04)
    for p in (a, a.lerp(b, 0.5), b):
        rope(k, brk + V((0, 0, -0.4)), p, sag=0.5, r=0.04)
    rope(k, b, V((-4.0, -3.9, deck_z(-4) + 1.0)), sag=0.9)
    # gözetleme sepeti
    cz = 11.6
    c = V((mx + 0.1, 0, cz))
    k.lathe(c, [(0.4, -0.55), (1.0, -0.05), (1.12, 0.05)], 'ahsap_koyu', 1.0, sides=12, cap1=True)
    for i in range(12):
        an = TAU * i / 12
        k.box(c + V((math.cos(an) * 1.08, math.sin(an) * 1.08, 0.55)), (0.09, 0.42, 0.95 if i != 8 else 0.45), 'ahsap',
              jit(i, 0.7, 1.0), rot=Matrix.Rotation(an, 3, 'Z'))
    k.tube([c + V((math.cos(TAU * i / 12) * 1.14, math.sin(TAU * i / 12) * 1.14, 1.0)) for i in range(8)], 0.08, 'ahsap_koyu', 1.0,
           sides=4, cap0=False, cap1=False)
    k.tube([c + V((math.cos(TAU * i / 12) * 1.13, math.sin(TAU * i / 12) * 1.13, 0.25)) for i in range(13)], 0.05, 'altin', 0.7,
           sides=3, cap0=False, cap1=False)
    # ana seren ve sarılı yelken
    mc = V((mx - 0.42, -0.15, 9.3))
    e = _yard(k, mc, 6.2, yaw, r=0.24, droop=0.35)
    pts = [e[0].lerp(e[1], 0.06 + 0.88 * i / 12) + V((0, 0, -0.34)) for i in range(13)]
    k.tube(pts, [0.2 + 0.16 * abs(math.sin(i * 1.5 + 0.4)) + 0.05 * math.sin(i * 3.1) for i in range(13)], 'yelken',
           lambda p: cmul((0.95, 0.92, 0.85), 0.8 + 0.2 * noise.noise(p * 2.2) + 0.08), sides=6)
    for i in (2, 4, 6, 8, 10):
        k.tube([pts[i] - d * 0.05 + V((0, 0, 0.12)), pts[i] + d * 0.05 + V((0, 0, 0.12))], 0.43, 'halat', 0.8, sides=8,
               cap0=False, cap1=False)
    # --- pruva direği + yırtık yelken
    fx = -9.4
    ftop = V((fx - 0.5, 0, 18.6))
    _spar(k, V((fx, 0, deck_z(fx))), ftop, 0.38, 0.11, sides=7, n=4)
    fc = V((fx - 0.62, -0.1, 12.9))
    e = _yard(k, fc, 5.0, yaw, r=0.2, droop=-0.2)
    g = _sail(k, e[0].lerp(e[1], 0.04) + fwd * 0.2, e[0].lerp(e[1], 0.96) + fwd * 0.2, 6.8, fwd * 1.6 + V((0, 0, 0.3)), 11,
              nx=10, nz=6, tears=((3, 4), (3, 5), (4, 4), (7, 2), (8, 3), (7, 3)))
    for i in (0, 10):
        rope(k, g[i][-1], hp(fx + (-1.0 if i == 0 else 4.0), 1.0, -1 if i == 0 else 1, 0.1), sag=0.25, r=0.03)
    e2 = _yard(k, V((fx - 0.62, 0, 16.6)), 3.0, yaw + 0.12, r=0.13, droop=0.25)
    k.tube([e2[0].lerp(e2[1], 0.08 + 0.84 * i / 8) + V((0, 0, -0.2)) for i in range(9)],
           [0.1 + 0.11 * abs(math.sin(i * 1.3)) for i in range(9)], 'yelken', 0.85, sides=6)
    # --- mizana + yırtık yelken
    zx = 10.6
    ztop = V((zx + 0.5, 0, 17.4))
    _spar(k, V((zx, 0, castle_top(zx) - 0.5)), ztop, 0.3, 0.1, sides=6, n=3)
    zc = V((zx - 0.15, -0.1, 14.3))
    e = _yard(k, zc, 3.7, yaw, r=0.16, droop=0.2)
    _sail(k, e[0].lerp(e[1], 0.04) + fwd * 0.18, e[0].lerp(e[1], 0.96) + fwd * 0.18, 5.0, fwd * 1.15, 29, nx=9, nz=6,
          tears=((5, 3), (5, 4), (2, 3), (6, 3)))
    # --- cıvadra
    bs0, bs1 = V((-14.6, 0, 4.9)), V((-23.0, 0, 8.6))
    _spar(k, bs0, bs1, 0.34, 0.11, sides=8, n=5)
    _yard(k, bs0.lerp(bs1, 0.72) + V((0, 0, -0.25)), 1.9, 0.25, r=0.09)
    # --- çarmıhlar ve ıstralyalar
    _shrouds(k, V((mx + 0.1, 0, 11.2)), mx, 1.25, skip=((-1, 2),))
    _shrouds(k, V((fx - 0.4, 0, 15.2)), fx, 1.0)
    _shrouds(k, V((zx + 0.35, 0, 13.4)), zx, 0.95)
    rope(k, ftop, bs1, sag=0.25, r=0.045, n=8)
    rope(k, V((fx - 0.4, 0, 15.0)), bs0.lerp(bs1, 0.6), sag=0.3, r=0.04, n=8)
    rope(k, brk + V((0, 0, -0.5)), V((fx - 0.3, 0, 10.0)), sag=0.8, r=0.045, n=8)
    rope(k, ftop, brk + V((0, 0, -0.3)), sag=2.2, r=0.04, n=10)
    rope(k, ztop, brk + V((0, 0, 0.0)), sag=1.5, r=0.04, n=10)
    rope(k, ztop, V((15.6, 0, castle_top(15.6) + 0.9)), sag=0.3, r=0.04, n=6)
    rope(k, bs1, V((-16.9, 0, 0.6)), sag=0.3, r=0.05)
    for ye_c, half in ((mc, 6.2), (fc, 5.0), (zc, 3.7)):
        for s in (-1, 1):
            rope(k, ye_c + d * half * s, V((ye_c.x + 0.45, 0, ye_c.z + 3.3)), sag=0.15, r=0.028, n=3)
    rope(k, ftop, ftop + V((0.2, -1.2, -4.5)), sag=-0.2, r=0.03)
    return fwd


def _figurehead(k):
    """Deniz kızı: pruva bodoslamasına yaslanan, geriye süzülen saçlı, yaldızlı kuyruklu."""
    path = [V((-16.55, 0, 2.0)), V((-17.05, 0, 2.55)), V((-17.55, 0, 3.0)), V((-17.75, 0, 3.55)), V((-17.8, 0, 4.0)),
            V((-17.95, 0, 4.4)), V((-18.2, 0, 4.85)), V((-18.25, 0, 5.1)), V((-18.3, 0, 5.28))]
    rad = [0.08, 0.2, 0.34, 0.42, 0.3, 0.36, 0.3, 0.14, 0.13]
    # kuyruk (pullu, yaldız) ve gövde (fildişi)
    k.tube(path[:5], rad[:5], 'altin', lambda p: 0.62 + 0.38 * abs(math.sin(p.z * 11)), sides=8, sq=0.85, cap1=False)
    k.tube(path[4:], rad[4:], 'siva', 0.95, sides=8, sq=1.15, cap0=False)
    head = V((-18.42, 0, 5.55))
    k.lathe(head, [(0.09, -0.3), (0.21, -0.18), (0.27, 0.02), (0.22, 0.21), (0.1, 0.3)], 'siva', 1.0, sides=8)
    k.lathe(V((-17.82, 0, 4.0)), [(0.34, -0.09), (0.36, 0.03), (0.31, 0.12)], 'altin', 1.0, sides=8, sc=(1, 1.1))
    for s in (-1, 1):
        k.tube([V((-18.12, s * 0.33, 4.83)), V((-17.85, s * 0.55, 4.3)), V((-17.3, s * 0.55, 4.05)), V((-16.85, s * 0.6, 4.1))],
               [0.13, 0.1, 0.08, 0.05], 'siva', 0.9, sides=5)
        # kuyruk yüzgeci: kıvrılarak bordaya uzanır
        g = [[V((-16.7, s * 0.1, 2.15)), V((-16.3, s * 0.75, 2.5)), V((-15.6, s * 1.25, 3.3))],
             [V((-16.55, s * 0.1, 1.85)), V((-15.8, s * 0.75, 1.75)), V((-14.9, s * 1.55, 2.1))]]
        k.sheet(g, 'altin', lambda i, j: 0.95 - 0.2 * j, thick=0.09)
    for i in range(9):                                       # saç telleri
        a = -1.35 + 2.7 * i / 8
        y, z = math.sin(a) * 0.22, math.cos(a) * 0.24
        k.tube([head + V((-0.08, y * 0.6, z * 0.9)), head + V((0.22, y * 1.35, z * 0.75)),
                head + V((0.65, y * 1.9, z * 0.2 - 0.3)), head + V((1.1, y * 1.6 + 0.1 * math.sin(i), z * 0.3 - 0.75)),
                head + V((1.45, y * 2.1, z * 0.2 - 0.72))], [0.08, 0.14, 0.11, 0.07, 0.015], 'altin',
               0.75 + 0.25 * (i % 2), sides=4, sq=0.6)
    # pruva yanaklarında yaldız kıvrımlar
    for s in (-1, 1):
        k.tube([hp(x, t, s, 0.14) for x, t in ((-16.2, 0.62), (-15.0, 0.71), (-13.6, 0.72), (-12.6, 0.69), (-12.3, 0.74),
                                                (-12.9, 0.76))], [0.13, 0.11, 0.09, 0.07, 0.055, 0.03], 'altin', 0.95, sides=4)


def _chain(k, pts, link=0.8, r=0.075):
    """pts boyunca zincir halkaları (ardışık halkalar 90° döner)."""
    path, acc = [], 0.0
    step = link * 0.78
    for a, b in zip(pts, pts[1:]):
        ln = (b - a).length
        while acc < ln:
            path.append((a.lerp(b, acc / ln), (b - a).normalized()))
            acc += step
        acc -= ln
    for i, (p, t) in enumerate(path):
        n1 = t.orthogonal().normalized()
        if i % 2:
            n1 = t.cross(n1)
        ring = [p + t * math.cos(TAU * j / 6) * link * 0.55 + n1 * math.sin(TAU * j / 6) * link * 0.33 for j in range(7)]
        k.tube(ring, r, 'metal', jit(i, 0.55, 0.9), sides=3, cap0=False, cap1=False)


def _anchor(k, top):
    """top: halka (dünya). Çapa Y-Z değil X-Z düzleminde, hafif eğik sarkar."""
    top = V(top)
    R = Matrix.Rotation(math.radians(-12), 3, 'Y')
    def P(x, y, z):
        return top + R @ V((x, y, z))
    k.tube([P(math.cos(TAU * i / 10) * 0.24, 0, math.sin(TAU * i / 10) * 0.24) for i in range(11)], 0.06, 'metal', 0.9, sides=4,
           cap0=False, cap1=False)
    k.tube([P(0, 0, -0.2), P(0, 0, -1.6), P(0, 0, -2.9)], [0.13, 0.15, 0.19], 'metal', 0.85, sides=6)
    k.tube([P(0, -1.1, -0.55), P(0, -0.3, -0.5), P(0, 0.3, -0.5), P(0, 1.1, -0.55)], [0.08, 0.15, 0.15, 0.08], 'ahsap_koyu', 1.0,
           sides=5)
    for y in (-0.45, 0.45):
        k.box(P(0, y, -0.51), (0.36, 0.1, 0.36), 'metal', 0.7, rot=R)
    for s in (-1, 1):
        arm = [P(0, 0, -2.9), P(s * 0.55, 0, -2.8), P(s * 1.0, 0, -2.45), P(s * 1.2, 0, -1.95)]
        k.tube(arm, [0.19, 0.16, 0.13, 0.08], 'metal', 0.85, sides=6)
        tip = P(s * 1.2, 0, -1.65)
        a, b, c = P(s * 1.48, 0, -2.22), P(s * 0.82, 0, -2.12), tip
        k.prism([a + V((0, -0.06, 0)), b + V((0, -0.06, 0)), c + V((0, -0.02, 0))],
                [a + V((0, 0.06, 0)), b + V((0, 0.06, 0)), c + V((0, 0.02, 0))], 'metal', 0.95)


def gemi():
    _start()
    EXTRA_VIEWS[:] = [((-0.85, -0.75, 0.28), 2.2), ((0.7, 0.9, 0.35), 2.2), ((0.05, -1.0, 0.1), 1.25)]
    k = Kit()
    # gövdenin duruşu: -Y'ye 14° yatık, pruva aşağı; bir bölümü su altında
    T = (Matrix.Translation((0, 0, 1.15)) @ Matrix.Rotation(math.radians(-3.5), 4, 'Y')
         @ Matrix.Rotation(math.radians(14), 4, 'X'))
    hole = {8: (-1.4, 1.2), 9: (-3.0, 2.4), 10: (-3.9, 3.2), 11: (-3.2, 4.1), 12: (-3.6, 3.0), 13: (-2.0, 2.1),
            14: (-0.6, 1.0)}
    k.mx = T
    _hull(k, hole)
    k.mark('govde')
    _wreck_interior(k, hole)
    k.mark('delik')
    _castle(k)
    k.mark('kic')
    _fittings(k)
    k.mark('guverte')
    _figurehead(k)
    k.mark('pruva')
    _rigging(k)
    k.mark('arma')

    # --- dünya uzayında: yerçekimine göre sarkanlar
    def W(p):
        return T @ V(p)
    k.mx = Matrix.Identity(4)
    # fenerler
    for p, ln, s in ((V((15.75 + 1.05, 0, castle_top(16) + 1.55)), 0.15, 1.35), (V((6.5, -3.2, castle_top(6.6) + 0.0)), 0.45, 1.0),
                     (V((-10.3, -3.0, deck_z(-10.3) + 1.15)), 0.2, 0.95), (V((16.05, -2.75, castle_top(16) - 0.55)), 0.4, 1.0),
                     (V((-3.9, -4.0, 9.0)), 1.6, 1.05)):
        a = W(p)
        if p.z < castle_top(16):                              # kirişten dışa uzanan kol
            k.tube([a + V((0, 0.5, 0.15)), a + V((0, -0.15, 0.28)), a + V((0, -0.3, 0.1))], 0.05, 'metal', 0.8, sides=4)
            a = a + V((0, -0.3, 0.1))
        k.tube([a, a - V((0, 0, ln))], 0.028, 'halat', 0.8, sides=3, cap0=False, cap1=False)
        lantern(k, a - V((0, 0, ln)), s)
    # çapa ve zinciri
    hawse = W(hp(-13.8, 0.72, -1, 0.1))
    k.tube([hawse + V((0, 0.2, 0)), hawse + V((0, -0.22, 0))], 0.3, 'metal', 0.7, sides=8)
    ring = V((hawse.x - 0.5, hawse.y - 1.0, 2.45))
    _chain(k, [hawse + V((0, -0.2, 0)), hawse.lerp(ring, 0.55) + V((-0.15, -0.35, -0.1)), ring + V((0, 0, 0.2))])
    _anchor(k, ring)

    k.mark('fener+capa')
    # --- su çizgisi: deniz kabukları, yosun, mercan
    def water_point(x, side, z=0.0):
        lo, hi = 0.0, 1.0
        for _ in range(24):
            m = (lo + hi) / 2
            if W(hp(x, m, side, 0.08)).z < z:
                lo = m
            else:
                hi = m
        p = W(hp(x, lo, side, 0.08))
        nrm = (T.to_3x3() @ V((0, side, -0.15))).normalized()
        return p, nrm
    r = random.Random(77)
    for i in range(16):
        side = -1 if i % 3 else 1
        cx = (-11.0, -6.5, -4.2, 4.6, 7.0, 11.5)[i % 6] + r.uniform(-1.3, 1.3)
        p, n = water_point(cx, side, r.uniform(0.0, 0.65))
        barnacle(k, p - n * 0.03, n, r.uniform(0.09, 0.19), i)
    for i in range(18):
        side = -1 if i % 4 else 1
        x = r.uniform(-14.5, 13.5)
        if side < 0 and -3.6 < x < 3.6:
            x += 7.4 if x > 0 else -7.4
        p, n = water_point(x, side, r.uniform(0.35, 1.3))
        weed(k, p + n * 0.1, p.z + r.uniform(0.25, 0.7), 200 + i, width=r.uniform(0.13, 0.24))
    for i in range(7):                                       # kopuk küpeşteden sarkan yosunlar
        x = r.uniform(-9, 15)
        p = W(hp(x, 1.0, -1, 0.25))
        weed(k, p, r.uniform(0.8, 2.2), 400 + i, width=0.1)
    cols = ('mercan_pembe', 'mercan_turuncu', 'mercan_mor', 'mercan_krem', 'mercan_mavi')
    for i, (x, side, s) in enumerate(((-12.2, -1, 1.2), (-8.4, -1, 1.5), (-7.4, -1, 0.9), (-3.6, -1, 1.0), (3.9, -1, 1.3),
                                      (9.2, -1, 1.5), (13.0, -1, 1.1), (6.0, 1, 1.3))):
        if i == 2:
            continue
        p, n = water_point(x, side, 0.0)
        coral(k, p + n * 0.2 - V((0, 0, 0.25)), s * 1.15, cols[i % 5], 900 + i, up=(n + UP * 1.2), depth=2 if s > 1.4 else 1)
        if i in (0, 6):
            fan(k, p + n * 0.6 + V((0.9, 0, -0.2)), s * 1.1, cols[(i + 2) % 5], 950 + i)
    # delik altında suya inen kırık kalaslar
    for i, (x, y, a) in enumerate(((-2.4, -6.3, 0.4), (1.2, -7.0, -0.7), (3.0, -5.9, 1.2), (-0.3, -5.8, 0.15))):
        k.box(V((x, y, 0.06 + 0.03 * i)), (2.6 - 0.3 * i, 0.42, 0.16), 'ahsap', jit(i + 30, 0.7, 0.95),
              rot=Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(0.09, 3, 'Y'), ch=0.07)
    k.mark('su cizgisi')
    o = k.build('gemi')
    moss(o, amount=0.46, scale=0.45, tone=(0.55, 0.88, 0.62), slots=('ahsap', 'ahsap_koyu'))
    sea_tint(o, wet=0.9)
    _report(o)
    done(15000, ao_dist=1.4)


# ============================================================================= 2) BALİNA İSKELETİ
def _bone(seed=0, base=(1.0, 0.99, 0.96)):
    """Gözenekli, damarlı kemik tonu; su yakınında yeşile çalar."""
    def fn(p):
        k = 0.82 + 0.22 * fbm(p, 0.6 + 0.01 * seed)
        if noise.noise(p * 2.3) > 0.22:
            k *= 0.72
        g = smooth(0.6, 7.0, p.z + 1.6 * fbm(p, 0.5))
        c = mixc((0.36, 0.58, 0.44), (1.0, 1.0, 1.0), g)
        stain = smooth(0.0, 0.4, fbm(p + V((9, 2, 4)), 0.33))
        c = mixc(c, (c[0] * 0.82, c[1] * 0.7, c[2] * 0.52), stain)
        return (min(1, base[0] * k * c[0]), min(1, base[1] * k * c[1]), min(1, base[2] * k * c[2]))
    return fn


def _spine_z(y):
    return 16.5 - 1.7 * ((y - 1.0) / 16.0) ** 2


def _vertebra(k, c, r, axis_rot, seed, spine=1.0, wings=True, sides=6):
    """c merkez; yerel +Y omurga ekseni, +Z diken."""
    R = axis_rot
    c = V(c)
    col = _bone(seed, (0.97, 0.96, 0.92))

    def P(x, y, z):
        return c + R @ V((x, y, z))
    L = r * 1.55
    rings = []
    for t, s in ((-0.5, 0.9), (-0.3, 0.76), (0.3, 0.76), (0.5, 0.9)):
        rings.append([P(math.cos(TAU * i / sides) * r * s, L * t, math.sin(TAU * i / sides) * r * s * 0.92) for i in range(sides)])
    k.loft(rings, 'kemik', col)
    if spine > 0:
        h = r * 2.5 * spine
        k.tube([P(0, -0.05, r * 0.6), P(0, L * 0.12, r * 0.6 + h * 0.5), P(0, L * 0.45, r * 0.6 + h)],
               [r * 0.42, r * 0.27, r * 0.17], 'kemik', col, sides=4, sq=2.0)
    if wings:
        for s in (-1, 1):
            k.tube([P(s * r * 0.6, 0, r * 0.15), P(s * r * 2.2, L * 0.12, r * 0.34)],
                   [r * 0.38, r * 0.17], 'kemik', col, sides=4, sq=1.9)


def _rib_path(y0, side, W, sweep, lean, n=15, stop=1.0):
    """Omurdan suya: dolgun omuzlu süperelips, ucu içe kıvrılıp suya dalar."""
    top = _spine_z(y0) - 0.25
    zb, ex = 2.2, 2.0 / 2.6
    pts = []
    for i in range(n + 1):
        t = i / n * stop
        if t <= 0.82:
            th = t / 0.82 * math.pi / 2
            x = 0.75 + (W - 0.75) * math.sin(th) ** ex
            z = zb + (top - zb) * max(0.0, math.cos(th)) ** ex
        else:
            u = (t - 0.82) / 0.18
            x = W - 1.3 * u * u
            z = zb - 4.0 * u
        y = y0 + sweep * t * t + lean * smooth(0.1, 0.9, t)
        w = smooth(0.12, 0.35, t)
        wob = V((0.3 * noise.noise(V((y0, t * 4.0, side * 3.0))), 0.35 * noise.noise(V((y0 + 9, t * 3.0, side))), 0)) * w
        pts.append(V((side * x, y, z)) + wob)
    return pts


def _rib_rad(n, stop=1.0, r=0.56):
    return [r * _interp(i / n * stop, [0, 0.14, 0.45, 0.8, 1.0], [1.2, 0.8, 1.05, 0.66, 0.3]) * (1 + 0.09 * math.sin(i * 2.3 + r * 40))
            for i in range(n + 1)]


def _polyp(k, p, r, mat, up=UP):
    p = V(p)
    k.lathe(p, [(0.0002, -r), (r, 0), (0.0002, r * 1.3)], mat, lambda q: 1.0 if q.z >= p.z else 0.7, sides=4,
            cap0=False, cap1=False)


def _skull(k):
    M3 = (Matrix.Translation((18.3, -14.2, 2.2)) @ Matrix.Rotation(math.radians(-11), 4, 'Z')
          @ Matrix.Rotation(math.radians(-36), 4, 'Y') @ Matrix.Rotation(math.radians(-10), 4, 'X')
          @ Matrix.Scale(1.35, 4))
    k.mx = M3
    col = _bone(3)
    raw = lambda p: col(M3 @ p)
    # kafatası + burun (rostrum): kesitli tek gövde. (y, yarı genişlik, tepe, alt)
    secs = [(1.7, 0.75, 0.75, -0.5), (1.2, 1.5, 1.5, -0.75), (0.2, 2.15, 1.8, -0.7), (-0.9, 2.5, 1.45, -0.55),
            (-1.9, 2.1, 1.05, -0.45), (-2.9, 1.6, 1.0, -0.4), (-4.2, 1.35, 0.8, -0.3), (-5.8, 1.08, 0.62, -0.24),
            (-7.4, 0.8, 0.47, -0.18), (-8.9, 0.48, 0.33, -0.12), (-10.0, 0.16, 0.18, -0.05)]
    rings = []
    for y, w, t, b in secs:
        half = [(0.0, t), (0.14, t * 0.93), (0.28, t * 0.55), (0.55, t * 0.66), (0.82, t * 0.42), (1.0, 0.0), (0.8, b * 0.75),
                (0.35, b)]
        ring = [V((x * w, y, z * (1.3 if z > 0 else 1.2))) for x, z in half] + [V((0, y, b))] + [
            V((-x * w, y, z * (1.3 if z > 0 else 1.2))) for x, z in reversed(half[1:])]
        rings.append(ring)
    k.loft(rings, 'kemik', raw)
    for s in (-1, 1):
        # göz çukuru: kalın kemer + koyu boşluk
        c = V((s * 2.3, -1.75, 0.35))
        loop = [c + V((s * 0.3 * math.sin(a), math.cos(a) * 0.82, math.sin(a) * 0.55)) for a in (TAU * i / 12 for i in range(13))]
        k.tube(loop, [0.14 + 0.3 * max(0, math.sin(TAU * i / 12)) for i in range(13)], 'kemik', raw, sides=5, cap0=False,
               cap1=False)
        # alin siperi: kafatasindan goz kemerine inen genis kanat
        k.tube([V((s * 0.8, -1.0, 1.55)), V((s * 1.7, -1.4, 1.25)), V((s * 2.55, -1.75, 0.82))], [0.34, 0.42, 0.2], 'kemik', raw,
               sides=5, sq=2.0)
        k.new_group()
        for i in range(12):
            k.face([c - V((s * 0.3, 0, 0)), loop[i].lerp(c, 0.2), loop[i + 1].lerp(c, 0.2)], 'kemik', 0.07, out=V((s, 0, 0)))
        # elmacık yayı
        k.tube([V((s * 2.3, -0.9, 0.45)), V((s * 2.5, 0.0, 0.2)), V((s * 1.9, 0.8, 0.1))], [0.33, 0.25, 0.3], 'kemik', raw,
               sides=6)
        # burun delikleri
        k.new_group()
        c = V((s * 0.55, -2.7, 0.0))
        ell = [V((c.x + math.cos(TAU * i / 8) * 0.24, c.y + math.sin(TAU * i / 8) * 0.62,
                  1.0 - abs(c.y + math.sin(TAU * i / 8) * 0.62 + 2.7) * 0.02 - 0.19)) for i in range(8)]
        k.tube(ell + [ell[0]], 0.09, 'kemik', raw, sides=4, cap0=False, cap1=False)
        k.new_group()
        k.face(ell, 'kemik', 0.1, out=UP)
        # artkafa lokması
        k.lathe(V((s * 0.55, 1.75, -0.1)), [(0.15, -0.45), (0.42, -0.15), (0.42, 0.18), (0.15, 0.45)], 'kemik', raw, sides=6,
                rot=Matrix.Rotation(math.pi / 2, 3, 'X'))
        # alt çene: dışa yaylanan uzun kemik
        jaw = [V((s * 2.25, -0.2, -0.45)), V((s * 2.75, -1.6, -1.05)), V((s * 2.85, -3.6, -1.45)), V((s * 2.45, -5.8, -1.6)),
               V((s * 1.7, -7.9, -1.45)), V((s * 0.8, -9.6, -1.05)), V((s * 0.12, -10.45, -0.7))]
        k.tube(jaw, [0.36, 0.5, 0.55, 0.5, 0.42, 0.32, 0.18], 'kemik', raw, sides=6, sq=0.7)
        k.tube([V((s * 2.3, -0.6, -0.55)), V((s * 2.45, -0.8, 0.25))], [0.3, 0.16], 'kemik', raw, sides=6)
        k.lathe(V((s * 2.25, -0.2, -0.45)), [(0.15, -0.5), (0.44, -0.12), (0.4, 0.2), (0.12, 0.45)], 'kemik', raw, sides=6)
        # dikiş çizgileri
        k.tube([V((s * 0.3, y, z + 0.03)) for y, z in ((0.2, 1.6), (-0.9, 1.3), (-2.0, 0.95))], 0.045, 'kemik', 0.45, sides=3)
    for i, (x, y, z, sz) in enumerate(((1.7, -0.4, 1.2, 0.9), (-1.2, -4.8, 0.55, 0.8), (0.2, -7.2, 0.5, 0.55))):
        coral(k, V((x, y, z)), sz, ('mercan_pembe', 'mercan_krem', 'mercan_mor')[i], 60 + i, depth=1)
    for i in range(8):
        r = random.Random(i + 800)
        s = -1 if i % 2 else 1
        p = M3 @ V((s * r.uniform(1.8, 2.7), r.uniform(-5.5, -0.5), r.uniform(-0.6, 0.3)))
        k.mx = Matrix.Identity(4)
        weed(k, p, r.uniform(0.6, 1.6), 810 + i)
        k.mx = M3
    k.mx = Matrix.Identity(4)


def _corridor_check(o, limit_x=9.0, limit_z=10.5):
    """Ray koridorunda (|x| < 9, z < 10,5) hiçbir üçgen parçası kalmamalı."""
    me = o.data
    me.calc_loop_triangles()

    def clip(poly, f):
        out = []
        for i, a in enumerate(poly):
            b = poly[(i + 1) % len(poly)]
            fa, fb = f(a), f(b)
            if fa > 0:
                out.append(a)
            if (fa > 0) != (fb > 0):
                out.append(a.lerp(b, fa / (fa - fb)))
        return out
    for t in me.loop_triangles:
        poly = [me.vertices[i].co.copy() for i in t.vertices]
        for f in (lambda p: limit_x - p.x, lambda p: p.x + limit_x, lambda p: limit_z - p.z):
            if poly:
                poly = clip(poly, f)
        if poly:
            raise RuntimeError(f'koridor ihlali: {tuple(round(v, 2) for v in poly[0])}')
    print('[model] koridor denetimi temiz')


def kemer():
    _start()
    EXTRA_VIEWS[:] = [((0.04, -1.0, -0.02), 1.7), ((-0.85, -0.6, 0.3), 2.2), ((0.8, -0.7, 0.2), 1.3)]
    dtmodel.PREVIEW_DIR_VEC = (0.6, -1.0, 0.1)
    k = Kit()
    rnd = random.Random(12)
    # --- omurga
    ys = []
    y = -15.6
    while y < 17.2:
        t = smooth(5.0, 17.0, y)
        r = 0.78 * (1 - 0.3 * t)
        ys.append((y, r))
        y += r * 1.85
    for i, (y, r) in enumerate(ys):
        dz = (_spine_z(y + 0.3) - _spine_z(y - 0.3)) / 0.6
        R = (Matrix.Rotation(math.atan(dz), 3, 'X') @ Matrix.Rotation(rnd.uniform(-0.1, 0.1), 3, 'Y')
             @ Matrix.Rotation(rnd.uniform(-0.05, 0.05), 3, 'Z'))
        _vertebra(k, (0, y, _spine_z(y)), r, R, i, spine=rnd.uniform(0.75, 1.05) * (1 - 0.35 * smooth(8, 17, y)))
    k.tube([V((0, y, _spine_z(y) - 0.05)) for y, _ in ys], 0.28, 'kemik', 0.4, sides=3)
    # --- kaburgalar: (y, genişlik sol, sağ)
    ribs = {}
    for i in range(9):
        y0 = -12.6 + 3.0 * i
        for side in (-1, 1):
            W = 13.5 - 1.7 * ((i - 3.5) / 4.5) ** 2 + rnd.uniform(-0.8, 0.5)
            stop = 1.0
            if (i, side) == (6, -1):
                stop = 0.5
            if (i, side) == (2, 1):
                stop = 0.6
            lean = 2.6 if (i, side) == (8, 1) else rnd.uniform(-0.7, 0.7)
            sweep = 1.3 + rnd.uniform(-0.8, 0.8)
            n = 11 if stop == 1.0 else 7
            path = _rib_path(y0, side, W, sweep, lean, n, stop)
            rad = _rib_rad(n, stop, 0.72 * (1 - 0.2 * ((i - 3.5) / 4.5) ** 2))
            if stop < 1:
                rad[-1] *= 0.9
            k.tube(path, rad, 'kemik', _bone(i * 2 + side, (1.0, 0.98, 0.94)), sides=5, sq=0.68, cap0=False, phase=0.3)
            if stop < 1:                                     # kırık uç kıymıkları
                t = (path[-1] - path[-2]).normalized()
                for j in range(3):
                    a = t.orthogonal().normalized()
                    a.rotate(Matrix.Rotation(TAU * j / 3, 3, t))
                    q = path[-1] + a * rad[-1] * 0.45
                    k.tube([q - t * 0.1, q + t * rnd.uniform(0.4, 1.0)], [rad[-1] * 0.42, 0.02], 'kemik', 0.85, sides=3)
            # kaburga başı yumrusu
            k.lathe(path[0], [(0.25, -0.45), (0.56, 0.0), (0.2, 0.45)], 'kemik', _bone(i, (0.95, 0.93, 0.88)), sides=5,
                    rot=Matrix.Rotation(math.pi / 2 * side, 3, 'Y'))
            ribs[(i, side)] = (path, rad)
    # suya düşmüş kaburga parçaları
    for i, (x, y, a) in enumerate(((-13.2, 7.0, 0.5), (12.6, -7.6, -0.6))):
        d = V((math.cos(a) * 0.5, math.sin(a), 0)).normalized()
        c = V((x, y, 0))
        k.tube([c - d * 2.6 + V((0, 0, -0.5)), c - d * 1.1 + V((0.2, 0, 0.35)), c + d * 0.8 + V((0.3, 0, 0.45)),
                c + d * 2.7 + V((0, 0, -0.3))], [0.45, 0.5, 0.42, 0.16], 'kemik', _bone(i + 40), sides=7, sq=0.75)
    # suya dökülen omurlar (+Y ucu)
    for i, (x, y, z, r, rx, ry, rz) in enumerate(((-10.9, 14.2, 0.35, 0.72, 0.3, 0.4, 0.7), (-11.6, 16.7, 0.1, 0.66, -0.5, 0.2, -0.3),
                                                  (-10.7, 19.0, 0.0, 0.58, 0.2, 1.1, 0.2), (10.9, 16.0, 0.25, 0.62, -0.2, -0.6, 1.3),
                                                  (11.4, 18.8, -0.05, 0.5, 0.5, 0.3, 0.4))):
        R = Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X')
        _vertebra(k, (x, y, z), r, R, 70 + i, spine=0.7, wings=abs(x) - r * 2.4 > 9.1)
    _skull(k)

    # --- örtü: mercan, yelpaze, yosun, ışıyan polipler
    cols = ('mercan_pembe', 'mercan_turuncu', 'mercan_mor', 'mercan_krem', 'mercan_mavi')

    def at(key, z):
        path, rad = ribs[key]
        for i in range(len(path) - 1):
            a, b = path[i], path[i + 1]
            if a.z >= z >= b.z:
                t = (a.z - z) / (a.z - b.z)
                return a.lerp(b, t), rad[i]
        return path[-1], rad[-1]
    n = 0
    for i in range(9):
        for side in (-1, 1):
            if (i, side) in ((6, -1), (2, 1)):
                continue
            out = V((side, 0, 0))
            if (i * 3 + (side > 0)) % 4 != 3:
                p, rr = at((i, side), rnd.uniform(0.2, 1.0))
                coral(k, p + out * rr * 0.5, rnd.uniform(1.7, 2.7), cols[n % 5], 100 + n, up=UP + out * 0.6,
                      depth=1)
                n += 1
            if (i + (side > 0)) % 3 == 0:
                p, rr = at((i, side), rnd.uniform(2.5, 5.5))
                fan(k, p + V((0, -rr * 0.5, 0)), rnd.uniform(2.1, 3.0), cols[(0, 2, 1)[n % 3]], 200 + n,
                    face=V((-side * 0.4, -1, 0)))
                coral(k, p - V((0, 0, 0.3)), 1.4, cols[(n + 1) % 5], 300 + n, up=out + UP * 0.4, depth=1)
                n += 1
    for j, (i, side) in enumerate(((0, -1), (0, 1), (2, -1), (4, -1), (5, 1), (8, -1))):
        p, rr = at((i, side), 0.1)
        coral(k, p + V((side * 0.3, -0.7, -0.2)), rnd.uniform(1.2, 1.8), cols[(0, 1, 2, 4)[j % 4]], 350 + j, depth=1)
    # sarkan yosunlar (yalnız koridor dışında ya da yüksekte)
    for j in range(22):
        key = (rnd.randrange(9), rnd.choice((-1, 1)))
        path, rad = ribs[key]
        idx = rnd.randrange(3, max(4, int(len(path) * 0.75)))
        p = path[idx] - V((0, 0, rad[idx] * 0.7))
        room = p.z - 10.9 if abs(p.x) < 10.2 else min(3.2, p.z - 0.3)
        if room > 0.5:
            weed(k, p, min(room, rnd.uniform(1.0, 3.6)), 500 + j, width=rnd.uniform(0.17, 0.3))
    # ışıyan polip dizileri
    for j, key in enumerate(((0, -1), (1, 1), (3, -1), (4, 1), (5, -1), (7, 1), (7, -1), (3, 1))):
        path, rad = ribs[key]
        mat = 'biyo' if j % 2 == 0 else 'biyo_mor'
        start = 2 + j % 3
        for q in range(10):
            f = start + q * 0.58
            i0 = int(f)
            if i0 >= len(path) - 3:
                break
            p = path[i0].lerp(path[i0 + 1], f - i0)
            off = V((0, -rad[i0] * 0.8, 0)).lerp(V((-key[1] * rad[i0], 0, 0)), (q % 3) * 0.3)
            _polyp(k, p + off, 0.15 + 0.11 * ((q * 7 + j) % 3) / 2, mat)
    # fenerler: omurgadan sarkar
    for i, (x, y, z, s) in enumerate(((0.0, -12.0, 13.0, 1.7), (-1.9, -6.3, 13.7, 1.45), (1.0, -1.8, 13.1, 2.1), (-0.9, 3.4, 14.0, 1.45),
                                      (1.8, 7.9, 12.9, 1.7), (0.0, 12.6, 13.1, 1.35))):
        top = V((x, y, z))
        hang = V((x * 0.5, y, _spine_z(y) - 0.5))
        rope(k, hang, top, sag=-0.12, r=0.035, n=3, col=0.8)
        k.tube([hang + V((0, 0, -0.18)), hang + V((0, 0, 0.25))], 0.17, 'halat', 0.8, sides=5)
        assert top.z - 0.95 * s >= 11.0, 'fener alçak'
        lantern(k, top, s)
    o = k.build('kemer')
    moss(o, amount=0.42, scale=0.4, tone=(0.55, 0.8, 0.6), slots=('kemik',), zmax=9.0)
    sea_tint(o, wet=1.1, algae=(0.4, 0.66, 0.5), grime=0.18)
    _corridor_check(o)
    _report(o)
    done(11000, ao_dist=1.6)


# ============================================================================= 3) BATIK TAPINAK
def _marble(seed=0, v=1.0):
    """Damarlı, akıntı izli mermer tonu."""
    def fn(p):
        warp = V((fbm(p, 0.8), fbm(p + V((5, 1, 3)), 0.8), fbm(p + V((2, 7, 4)), 0.8)))
        q = p + warp * 1.6
        vein = abs(noise.noise(q * 0.9 + V((seed * 3.1, 0, 0))))
        k = v * (0.92 + 0.1 * fbm(p, 1.7))
        if vein < 0.12:
            k *= 0.55 + vein * 3.7
        streak = max(0.0, noise.noise(V((p.x * 1.9, p.y * 1.9, p.z * 0.22))))
        k *= 1.0 - 0.45 * streak
        age = smooth(-0.05, 0.4, fbm(p + V((3, 8, 1)), 0.3))
        c = mixc((1.0, 0.99, 0.97), (0.78, 0.84, 0.74), age)
        low = 1.0 - smooth(0.6, 3.4, p.z)
        c = mixc(c, (c[0] * 0.74, c[1] * 0.86, c[2] * 0.8), low)
        return (min(1, k * c[0]), min(1, k * c[1]), min(1, k * c[2]))
    return fn


def _pol(r, a, z):
    return V((r * math.cos(a), r * math.sin(a), z))


def _block(k, a0, a1, r0, r1, z0, z1, mat, col, n=2, jag=0.0, seed=0, ch=0.06):
    """Halka dilimi (taş blok): pahlı üst kenar; jag > 0 ise uçlar kırık."""
    r = random.Random(seed)
    prof = [(r0, z0), (r1, z0), (r1, z1 - ch), (r1 - ch, z1), (r0, z1)] if ch > 0.02 else [(r0, z0), (r1, z0), (r1, z1), (r0, z1)]
    e0 = [r.uniform(-jag, jag) for _ in prof]
    e1 = [r.uniform(-jag, jag) for _ in prof]
    rings = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        rings.append([_pol(rr, a + (e0[j] if i == 0 else e1[j] if i == n else 0), z) for j, (rr, z) in enumerate(prof)])
    k.loft(rings, mat, col)


def _column(k, x, y, z, height, seed, broken=None, lean=None):
    """Yivli, entasisli sütun; broken: kırık yüksekliği. Başlık: akantus yapraklı."""
    r = random.Random(seed)
    c = V((x, y, z))
    T = lean or Matrix.Identity(3)

    def P(px, py, pz):
        return c + T @ V((px, py, pz))
    col = _marble(seed)
    # kaide
    k.lathe(c, [(0.86, 0.0), (0.82, 0.24), (0.57, 0.52)], 'mermer_koyu',
            col, sides=10, cap0=False, cap1=False, rot=T)
    sides = 20
    zb, zt = 0.5, height - 0.95
    levels = [0.0, 0.03, 0.42, 0.97, 1.0]
    end = broken or zt
    rings = []
    hs = [zb + (zt - zb) * f for f in levels if zb + (zt - zb) * f < end - 0.1] + [end]
    for li, h in enumerate(hs):
        f = (h - zb) / (zt - zb)
        R = 0.57 - 0.1 * f + 0.035 * math.sin(math.pi * f)
        ring = []
        for i in range(sides):
            a = TAU * i / sides
            flute = i % 2 == 1 and not (li == 0 or (li == len(hs) - 1 and not broken))
            rr = R * (0.885 if flute else 1.0)
            dz = 0.0
            if broken and li == len(hs) - 1:
                dz = 0.45 * noise.noise(V((math.cos(a) * 1.4, math.sin(a) * 1.4, seed))) + 0.25 * math.cos(a - seed)
            ring.append(P(math.cos(a) * rr, math.sin(a) * rr, h + dz))
        rings.append(ring)
    k.loft(rings, 'mermer', col, cap0=False, cap1=not broken)
    if broken:
        k.new_group()
        mid = P(0.05, -0.03, broken + 0.25)
        for i in range(sides):
            k.face([rings[-1][i], rings[-1][(i + 1) % sides], mid], 'mermer_koyu', _marble(seed, 0.85), out=T @ UP)
        return
    # başlık: boyunluk, çan, akantus, abaküs
    k.lathe(c, [(0.55, zt - 0.02), (0.48, zt + 0.1), (0.5, zt + 0.45), (0.72, zt + 0.74)], 'mermer', col,
            sides=8, cap0=False, cap1=False, rot=T)
    for row, (n, h, z0, r0, off) in enumerate(((8, 0.66, zt + 0.1, 0.51, 0.5),)):
        for i in range(n):
            a = TAU * (i + off) / n
            ca, sa = math.cos(a), math.sin(a)

            def L(rr, w, h_):
                return P(ca * rr - sa * w, sa * rr + ca * w, h_)
            g = [[L(r0, -0.18, z0), L(r0 + 0.08, -0.19, z0 + h * 0.66), L(r0 + 0.27, -0.05, z0 + h * 0.86)],
                 [L(r0 + 0.08, 0, z0), L(r0 + 0.2, 0, z0 + h * 0.8), L(r0 + 0.38, 0, z0 + h * 0.9)],
                 [L(r0, 0.18, z0), L(r0 + 0.08, 0.19, z0 + h * 0.66), L(r0 + 0.27, 0.05, z0 + h * 0.86)]]
            k.sheet(g, 'mermer', lambda i2, j2: 0.72 + 0.09 * j2 + (0.1 if i2 == 1 else 0), out=T @ V((ca, sa, 0.2)))
    R = T @ Matrix.Rotation(0.0, 3, 'Z')
    k.box(P(0, 0, zt + 0.84), (1.45, 1.45, 0.22), 'mermer_koyu', col, rot=Matrix.Rotation(math.atan2(y, x), 3, 'Z') if not lean else R,
          ch=0.12)


def _entab(k):
    """Sağlam sütunların üstünde kalan saçaklık yayı (36°..216°)."""
    a0, a1 = math.radians(29), math.radians(224)
    cuts = [29, 54, 90, 126, 162, 198, 224]
    for i, (s, e) in enumerate(zip(cuts, cuts[1:])):
        s, e = math.radians(s), math.radians(e) - 0.006
        jag = 0.02 if 0 < i < 5 else 0.0
        _block(k, s, e, 5.65, 6.75, 8.0, 8.42, 'mermer', _marble(i), n=2, seed=i, ch=0.0)
        _block(k, s, e, 5.72, 6.68, 8.42, 8.48, 'mermer_koyu', _marble(i + 3, 0.9), n=2, seed=i, ch=0.0)
        _block(k, s, e, 5.78, 6.62, 8.48, 8.92, 'mermer', _marble(i + 7), n=2, seed=i, ch=0.0)
    for i, (s, e) in enumerate(((31, 70), (70.6, 118), (118.6, 165), (165.6, 212))):
        _block(k, math.radians(s), math.radians(e), 5.5, 7.12, 9.1, 9.42, 'mermer', _marble(i + 11), n=4, jag=0.035, seed=i + 5,
               ch=0.1)
        _block(k, math.radians(s), math.radians(e), 5.66, 6.82, 8.92, 9.1, 'mermer_koyu', _marble(i + 13), n=4, jag=0.02,
               seed=i + 9, ch=0.0)
    # kırık uçlardaki düzensiz taş dişleri
    for a, d in ((a0, -1), (a1, 1)):
        for j, (rr, z, s) in enumerate(((6.0, 8.2, 0.5), (6.45, 8.6, 0.4), (5.9, 8.75, 0.3))):
            p = _pol(rr, a, z)
            k.tube([p, p + _pol(1, a + d * math.pi / 2, 0) * s], [0.26, 0.05], 'mermer_koyu', 0.8, sides=4)
    # diş sırası ve friz kabartmaları
    a = a0 + 0.03
    j = 0
    while a < a1 - 0.03:
        if j % 9 != 5:
            k.box(_pol(6.76, a, 8.98), (0.34, 0.2, 0.2), 'mermer', 0.95, rot=Matrix.Rotation(a, 3, 'Z'))
        a += 0.135
        j += 1


def _dome(k):
    """Kasetli kubbenin ayakta kalan bölümü; kenarları kırık."""
    ncol, nrow = 11, 6
    a0, a1 = math.radians(40), math.radians(208)
    R_in, R_out, zc = 6.05, 6.5, 9.4
    els = [math.radians(v) for v in (0, 9, 23, 37, 50, 62, 72)]
    r = random.Random(21)
    heights = [2, 4, 6, 5, 6, 6, 4, 6, 5, 3, 2]
    have = {(i, j) for i in range(ncol) for j in range(heights[i])}
    da = (a1 - a0) / ncol

    def P(R, a, e):
        return V((R * math.cos(e) * math.cos(a), R * math.cos(e) * math.sin(a), zc + R * math.sin(e) * 0.82))
    ragged = {}

    def corner(i, j):
        """Izgara köşesi: kırık sınırda oynatılır."""
        if (i, j) not in ragged:
            cells = [(i - 1, j - 1), (i, j - 1), (i - 1, j), (i, j)]
            edge = sum(c in have for c in cells) < 4 and j > 0
            ragged[(i, j)] = (r.uniform(-0.35, 0.35) * da, r.uniform(-0.07, 0.05)) if edge else (0.0, 0.0)
        du, dv = ragged[(i, j)]
        return a0 + da * i + du, els[j] + dv
    col_in, col_out = _marble(31, 0.95), _marble(32)
    for i, j in sorted(have):
        cs = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]
        am = sum(c[0] for c in cs) / 4
        em = sum(c[1] for c in cs) / 4
        inward = -P(1, am, em) + V((0, 0, zc))
        outer = [P(R_out, *c) for c in cs]
        inner = [P(R_in, *c) for c in cs]
        k.group = 5000
        k.face(outer, 'mermer', col_out, out=-inward)
        # kaset: çerçeve + iki kademeli çukur + yaldız rozet
        ins = [P(R_in, c[0] + (am - c[0]) * 0.26, c[1] + (em - c[1]) * 0.26) for c in cs]
        deep = [P(R_in + 0.26, c[0] + (am - c[0]) * 0.42, c[1] + (em - c[1]) * 0.42) for c in cs]
        k.group = 5001
        for q in range(4):
            s = (q + 1) % 4
            k.face([inner[q], inner[s], ins[s], ins[q]], 'mermer', col_in, out=inward)
        k.new_group()
        for q in range(4):
            s = (q + 1) % 4
            k.face([ins[q], ins[s], deep[s], deep[q]], 'mermer_koyu', 0.85, out=inward + (ins[q] + ins[s]) * -0.0 + (P(R_in, am, em) - (ins[q] + ins[s]) / 2) * 6)
        k.face(deep, 'mermer_koyu', 0.62, out=inward)
        c = P(R_in + 0.2, am, em)
        u = V((-math.sin(am), math.cos(am), 0)) * 0.17
        v = inward.normalized().cross(u).normalized() * 0.17
        tip = P(R_in + 0.06, am, em)
        dia = [c + u, c + v, c - u, c - v]
        k.new_group()
        for q in range(4) if (i + j) % 2 == 0 else ():
            k.face([dia[q], dia[(q + 1) % 4], tip], 'altin', 0.95, out=inward)
        # kırık kenar: kalınlık yüzleri
        for q, nb in enumerate(((i, j - 1), (i + 1, j), (i, j + 1), (i - 1, j))):
            if nb not in have and not (q == 0 and j == 0):
                s = (q + 1) % 4
                k.new_group()
                mid = (outer[q] + outer[s]) / 2
                k.face([inner[q], inner[s], outer[s], outer[q]], 'mermer_koyu', _marble(40, 0.85),
                       out=mid - (sum(outer, V()) / 4))
    # nervür silmeleri
    for i in range(1, ncol + 1, 2):
        top = max(heights[min(i, ncol - 1)], heights[max(i - 1, 0)])
        low = min(heights[min(i, ncol - 1)], heights[max(i - 1, 0)])
        pts = [P(R_out + 0.04, a0 + da * i, els[j]) for j in range(low + 1)]
        if len(pts) > 1:
            k.tube(pts, 0.11, 'mermer_koyu', 0.9, sides=3)
    k.tube([P(R_out + 0.08, a0 + (a1 - a0) * i / 24, 0.02) for i in range(13)], 0.17, 'mermer_koyu', _marble(41), sides=4)


def _statue(k):
    """Cüppeli deniz tanrıçası; sağ eliyle ışıyan inciyi kaldırır."""
    col = _marble(51, 1.0)
    # kaide
    k.lathe(V((0, 0, 0.9)), [(2.1, 0), (2.1, 0.25), (1.75, 0.4), (1.45, 0.55), (1.45, 1.35), (1.68, 1.55), (1.68, 1.75),
                             (1.2, 1.85)], 'mermer_koyu', _marble(52), sides=8, cap0=False)
    k.lathe(V((0, 0, 0.9)), [(1.47, 0.82), (1.54, 0.95), (1.47, 1.08)], 'altin', 0.8, sides=8, cap0=False, cap1=False)
    z0, S = 2.72, 1.12
    n = 22

    def ring(z, rx, ry, ox, oy, fold, nf, ph):
        out = []
        for i in range(n):
            a = TAU * i / n
            f = math.sin(a * nf + ph + z * 1.1) * fold + math.sin(a * 5 + z * 2.3) * fold * 0.5
            out.append(V((ox + math.cos(a) * rx * (1 + f), oy + math.sin(a) * ry * (1 + f), z0 + z * S)))
        return out

    def drape(i, kk):
        return 'mermer'
    #        z     rx    ry    ox     oy   kıvrım nf faz
    secs = [(-0.05, 0.98, 0.9, 0.0, 0.05, 0.17, 9, 0.0), (0.3, 0.76, 0.68, 0.02, 0.02, 0.16, 9, 0.3), (0.9, 0.56, 0.5, 0.05, 0.0, 0.14, 9, 0.6),
            (1.5, 0.49, 0.43, 0.08, -0.02, 0.11, 9, 1.0), (2.1, 0.52, 0.4, 0.09, 0.0, 0.07, 9, 1.3), (2.35, 0.43, 0.33, 0.06, 0.02, 0.05, 9, 1.5),
            (2.6, 0.32, 0.26, 0.02, 0.02, 0.03, 9, 1.7), (2.95, 0.42, 0.33, -0.01, -0.01, 0.03, 9, 2.0), (3.2, 0.46, 0.31, -0.02, 0.0, 0.02, 9, 2.0),
            (3.45, 0.52, 0.27, -0.02, 0.02, 0.0, 9, 0), (3.6, 0.36, 0.21, -0.02, 0.02, 0.0, 9, 0), (3.7, 0.15, 0.14, -0.02, 0.01, 0.0, 9, 0)]
    rings = [ring(*s) for s in secs]
    base = _marble(51, 1.0)
    # kıvrım diplerine koyuluk
    k.new_group()
    start = len(k.faces)
    for i in range(len(rings) - 1):
        for j in range(n):
            jj = (j + 1) % n
            pts = [rings[i][j], rings[i][jj], rings[i + 1][jj], rings[i + 1][j]]
            cs = []
            for p, (ri, idx) in zip(pts, ((i, j), (i, jj), (i + 1, jj), (i + 1, j))):
                s = secs[ri]
                a = TAU * idx / n
                f = math.sin(a * s[6] + s[7] + s[0] * 1.1)
                shade = 1.0 - 0.3 * max(0, -f) * min(1, s[5] * 8)
                cs.append(cmul(base(p), shade))
            k.face(pts, 'mermer', cs)
    k.solid(start)

    def Q(x, y, z):
        return V((x, y, z0 + z * S))
    # yaldız kemer ve yaka
    for z, rx, ry, ox, oy in ((2.6, 0.335, 0.275, 0.02, 0.02), (3.45, 0.535, 0.285, -0.02, 0.02)):
        k.tube([Q(ox + math.cos(TAU * i / 12) * rx, oy + math.sin(TAU * i / 12) * ry, z + (0.09 * min(0, math.sin(TAU * i / 12)) if z > 3 else 0))
                for i in range(13)], 0.045, 'altin', 0.95, sides=3, cap0=False, cap1=False)
    k.tube([Q(0.02, -0.28, 2.6), Q(0.12, -0.45, 1.9), Q(0.2, -0.52, 1.2)], [0.05, 0.035, 0.02], 'altin', 0.9, sides=4)
    # boyun, baş (hafif kalkık), saç, taç
    k.tube([Q(-0.02, 0.0, 3.62), Q(-0.0, -0.03, 3.95)], [0.12, 0.1], 'mermer', col, sides=8)
    head = Q(0.01, -0.05, 4.1)
    k.lathe(head, [(0.06, -0.27), (0.16, -0.18), (0.22, 0.0), (0.21, 0.13), (0.13, 0.24), (0.03, 0.28)], 'mermer', col, sides=10,
            sc=(0.95, 1.05))
    k.tube([head + V((0, -0.2, 0.07)), head + V((0, -0.29, -0.06))], [0.03, 0.04], 'mermer', col, sides=4)
    k.lathe(head + V((0, 0.19, 0.06)), [(0.08, -0.18), (0.21, -0.04), (0.19, 0.12), (0.06, 0.2)], 'mermer_koyu', _marble(53), sides=8)
    for i in range(7):
        a = -2.5 + 5.0 * i / 6
        x, y = math.sin(a) * 0.23, math.cos(a) * 0.21
        k.tube([head + V((x * 0.5, y * 0.4 - 0.1, 0.27)), head + V((x * 1.1, y + 0.02, 0.07)),
                head + V((x * 1.25 + 0.04 * math.sin(i), y * 1.15 + 0.05, -0.28)),
                head + V((x * 1.55, max(y, 0.05) * 1.5 + 0.12, -0.75 - 0.15 * (i % 3)))], [0.05, 0.085, 0.07, 0.015], 'mermer_koyu',
               _marble(54, 1.0), sides=3)
    k.tube([head + V((math.cos(TAU * i / 12) * 0.225, math.sin(TAU * i / 12) * 0.23, 0.13)) for i in range(13)], 0.028, 'altin', 1.0,
           sides=4, cap0=False, cap1=False)
    for i in range(5):
        a = -math.pi / 2 + (i - 2) * 0.42
        b = head + V((math.cos(a) * 0.22, math.sin(a) * 0.23, 0.13))
        k.tube([b, b + V((math.cos(a) * 0.05, math.sin(a) * 0.05, 0.3 - abs(i - 2) * 0.07))], [0.04, 0.008], 'altin', 1.0, sides=4)
    # sağ kol (izleyiciye göre sağ): inciyi kaldırır
    arm = [Q(0.42, 0.02, 3.42), Q(0.78, -0.08, 3.5), Q(0.98, -0.2, 3.8), Q(0.96, -0.3, 4.35), Q(0.92, -0.33, 4.68)]
    k.tube(arm, [0.17, 0.13, 0.11, 0.085, 0.06], 'mermer', col, sides=8)
    hand = Q(0.92, -0.33, 4.75)
    k.lathe(hand, [(0.05, -0.08), (0.12, 0.0), (0.17, 0.1)], 'mermer', col, sides=8, cap1=True)
    for i in range(5):
        a = TAU * i / 5
        k.tube([hand + _pol(0.13, a, 0.07), hand + _pol(0.23, a, 0.22), hand + _pol(0.19, a, 0.36)], [0.035, 0.028, 0.012], 'mermer',
               0.95, sides=4)
    pearl = hand + V((0, 0, 0.42))
    k.lathe(pearl, [(0.02, -0.32), (0.17, -0.27), (0.28, -0.15), (0.32, 0.0), (0.28, 0.15), (0.17, 0.27), (0.02, 0.32)], 'biyo', 1.0,
            sides=9)
    # sol kol: eteğini tutar
    k.tube([Q(-0.44, 0.02, 3.42), Q(-0.66, -0.05, 2.95), Q(-0.68, -0.22, 2.5), Q(-0.5, -0.45, 2.22)], [0.17, 0.12, 0.085, 0.055],
           'mermer', col, sides=8)
    # kol yenleri
    for a, b, rr in ((Q(0.42, 0.02, 3.45), Q(0.9, -0.14, 3.62), 0.2), (Q(-0.45, 0.02, 3.45), Q(-0.66, -0.05, 2.95), 0.2)):
        k.tube([a, a.lerp(b, 0.6) - V((0, 0, 0.1)), b - V((0, 0, 0.3))], [rr, rr * 1.15, 0.04], 'mermer', col, sides=8)
    # pelerin: omuzdan yere, rüzgârda açılan kıvrımlar
    g = []
    for i in range(11):
        u = i / 10 * 2 - 1
        row = []
        for j, (z, w, y) in enumerate(((3.5, 0.52, 0.26), (3.0, 0.62, 0.46), (2.3, 0.8, 0.6), (1.5, 0.98, 0.72), (0.7, 1.15, 0.9),
                                       (0.02, 1.35, 1.12))):
            fold = math.sin(u * 9 + j * 0.5) * 0.02 * j * 1.3
            row.append(Q(u * w - 0.12 * j * j / 25, y + fold - 0.22 * u * u, z + 0.05 * math.sin(u * 7) * (j == 5)))
        g.append(row)
    k.sheet(g, 'mermer_koyu', lambda i, j: min(1.0, 0.86 + 0.14 * math.sin((i / 10 * 2 - 1) * 9 + j * 0.5 + 1.2)), thick=0.05,
            out=V((0, 1, 0)))
    # sol omuzdan bele çapraz örtü
    k.tube([Q(-0.4, -0.2, 3.42), Q(-0.1, -0.36, 3.05), Q(0.22, -0.32, 2.65), Q(0.48, -0.1, 2.35), Q(0.5, 0.2, 2.2)],
           [0.09, 0.11, 0.12, 0.1, 0.06], 'mermer_koyu', _marble(55, 1.0), sides=4, sq=0.5)


def tapinak():
    _start()
    EXTRA_VIEWS[:] = [((-0.8, -0.8, 0.45), 2.2), ((0.0, -1.0, 0.12), 1.15), ((0.7, 0.85, 0.35), 2.2)]
    dtmodel.PREVIEW_DIR_VEC = (0.45, -1.0, 0.24)
    k = Kit()
    r = random.Random(4)
    # --- çatlak basamaklı kaide
    for level, (rin, rout, z0, z1, mat) in enumerate(((6.9, 8.6, -1.6, 0.14, 'mermer_koyu'), (6.4, 8.0, -0.2, 0.52, 'mermer'),
                                                      (0.0, 7.4, 0.3, 0.92, 'mermer'))):
        n = (13, 12, 12)[level]
        off = level * 0.23
        for i in range(n):
            a = TAU * i / n + off
            gap = r.uniform(0.004, 0.022)
            dz = r.uniform(-0.09, 0.04) - (0.3 if (level, i) in ((0, 9), (1, 8), (0, 2)) else 0)
            _block(k, a + gap, a + TAU / n - gap, max(rin, 0.05) if level < 2 else 4.55, rout + r.uniform(-0.08, 0.05), z0, z1 + dz, mat,
                   _marble(level * 20 + i), n=2, jag=0.01, seed=i + level * 30, ch=0.09)
    # iç döşeme: iki halka mermer karo
    for ring, (r0, r1, n) in enumerate(((0.05, 2.4, 8), (2.45, 4.52, 12))):
        for i in range(n):
            a = TAU * i / n
            mat = 'mermer' if (i + ring) % 2 else 'mermer_koyu'
            _block(k, a + 0.008, a + TAU / n - 0.008, r0, r1, 0.3, 0.9 - r.uniform(0, 0.04), mat, _marble(90 + i), n=1 if ring == 0 else 2, seed=i, ch=0.0)
    k.mark('kaide+doseme')
    # --- -Y geniş basamaklar, suya iner
    for i in range(5):
        z = 0.72 - i * 0.27
        y = -7.0 - i * 0.62
        x = -3.3 - i * 0.14
        j = 0
        while x < 3.3 + i * 0.14 - 0.3:
            w = r.uniform(1.4, 2.4)
            x1 = min(x + w, 3.3 + i * 0.14)
            if (i, j) != (3, 1):
                dz = r.uniform(-0.05, 0.02)
                lo = [V((x + 0.02, y - 0.75, -1.3)), V((x1 - 0.02, y - 0.75, -1.3)), V((x1 - 0.02, y + 0.2, -1.3)),
                      V((x + 0.02, y + 0.2, -1.3))]
                k.loft([lo, [V((p.x + (0.06 if p.x < (x + x1) / 2 else -0.06), p.y + (0.07 if p.y < y - 0.3 else -0.02), z + dz))
                             for p in lo]], 'mermer', _marble(120 + i * 5 + j), cap0=False)
            x = x1
            j += 1
    for s in (-1, 1):                                        # basamak yanakları ve küreler
        k.box(V((s * 3.9, -8.0, 0.1)), (0.85, 2.6, 1.5), 'mermer_koyu', _marble(130), ch=0.14)
        k.box(V((s * 3.9, -8.0, 0.93)), (1.05, 2.8, 0.18), 'mermer', _marble(131), ch=0.1)
        if s < 0:
            k.lathe(V((s * 3.9, -8.9, 1.02)), [(0.32, 0), (0.18, 0.16), (0.3, 0.28), (0.46, 0.55), (0.38, 0.85), (0.1, 1.0)], 'mermer',
                    _marble(132), sides=10)
    k.mark('basamak')
    # --- sütunlar
    R = 6.1
    for i, deg in enumerate((36, 72, 108, 144, 180, 216)):
        a = math.radians(deg)
        _column(k, R * math.cos(a), R * math.sin(a), 0.9, 7.1, 140 + i)
    for i, (deg, h) in enumerate(((0, 4.1), (252, 2.1), (324, 3.0))):
        a = math.radians(deg)
        _column(k, R * math.cos(a), R * math.sin(a), 0.9, 7.1, 150 + i, broken=h)
    # devrik sütun: tamburlar halinde suya yatmış
    a = math.radians(288)
    base = V((R * math.cos(a), R * math.sin(a), 0.9))
    k.lathe(base, [(0.86, 0.0), (0.86, 0.16), (0.72, 0.2), (0.77, 0.3), (0.6, 0.45), (0.56, 0.8)], 'mermer_koyu', _marble(160), sides=12)
    d = V((0.72, -0.69, 0)).normalized()
    p = V((4.2, -8.3, 0.75))
    for i, (ln, tilt, off, dz) in enumerate(((1.9, 0.06, 0.0, 0.0), (1.7, -0.13, 0.35, -0.42), (1.6, 0.05, -0.15, -0.62))):
        side = V((-d.y, d.x, 0))
        c0 = p + side * off + V((0, 0, dz))
        c1 = c0 + d * ln + V((0, 0, tilt * ln))
        rings = []
        for t in (0.0, 0.04, 0.96, 1.0):
            c = c0.lerp(c1, t)
            n1 = (c1 - c0).normalized().cross(UP).normalized()
            n2 = n1.cross((c1 - c0).normalized())
            rr = 0.55 - 0.02 * i
            rings.append([c + (n1 * math.cos(TAU * q / 32) + n2 * math.sin(TAU * q / 32)) * rr * (0.885 if q % 2 and 0 < t < 1 else 1)
                          for q in range(20)])
        k.loft(rings, 'mermer', _marble(161 + i))
        p = p + d * (ln + 0.45)
    cap = p + V((0.2, -0.2, -0.75))
    Rm = Matrix.Rotation(-0.75, 3, 'Z') @ Matrix.Rotation(1.25, 3, 'Y')
    k.lathe(cap, [(0.5, 0), (0.52, 0.4), (0.75, 0.7)], 'mermer', _marble(165), sides=10, rot=Rm)
    k.box(cap + Rm @ V((0, 0, 0.82)), (1.45, 1.45, 0.22), 'mermer_koyu', _marble(166), rot=Rm, ch=0.12)
    k.mark('sutun')
    _entab(k)
    k.mark('sacaklik')
    _dome(k)
    k.mark('kubbe')
    _statue(k)
    k.mark('heykel')
    # --- kırık bloklar
    for i, (x, y, z, sx, sy, sz, rz, rx) in enumerate((
            (-8.9, -4.4, 0.0, 1.9, 1.0, 0.8, 0.6, 0.25), (-7.6, -7.0, -0.15, 1.2, 1.1, 0.8, -0.4, -0.3), (9.4, -1.8, -0.05, 2.3, 0.9, 0.7, 1.4, 0.15),
            (8.6, 4.8, -0.1, 1.4, 1.2, 0.9, 0.2, 0.35), (-9.5, 1.2, -0.2, 1.1, 0.9, 0.9, 1.0, -0.2), (3.6, -3.6, 1.1, 1.3, 0.7, 0.45, 0.9, 0.12),
            (-3.0, -4.6, 1.05, 0.8, 0.6, 0.4, -0.5, -0.08), (4.8, -2.0, 1.15, 0.9, 0.8, 0.5, 0.2, 0.2), (-6.0, -9.4, -0.1, 1.5, 0.8, 0.7, -1.0, 0.3))):
        k.box(V((x, y, z)), (sx, sy, sz), 'mermer' if i % 2 else 'mermer_koyu', _marble(170 + i),
              rot=Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(rx, 3, 'X'), ch=0.16)
    # --- mercan, yosun sarmaşıkları
    cols = ('mercan_pembe', 'mercan_turuncu', 'mercan_mor', 'mercan_krem', 'mercan_mavi')
    for i, (deg, rr, z, s) in enumerate(((200, 8.5, 0.0, 1.3), (232, 8.4, 0.0, 1.0), (322, 8.5, 0.0, 1.4), (345, 8.3, 0.1, 0.9),
                                         (20, 8.5, 0.0, 1.2), (155, 8.6, 0.0, 1.4), (75, 8.5, 0.0, 1.2),
                                         (298, 7.6, 0.6, 0.8))):
        a = math.radians(deg)
        p = _pol(rr, a, z)
        coral(k, p, s, cols[i % 5], 180 + i, up=UP + _pol(0.3, a, 0), depth=1)
        if i % 4 == 0:
            fan(k, p + _pol(0.4, a + 0.1, 0), s * 1.1, cols[(i + 2) % 5], 200 + i, face=_pol(1, a, 0))
    for i in range(17):                                      # saçaklıktan sarkan sarmaşıklar
        a = math.radians(r.uniform(32, 220))
        rr = 7.0 if i % 3 else 5.55
        z = 9.15
        k_len = r.uniform(0.8, 2.2) if i % 5 else r.uniform(3.0, 4.6)
        weed(k, _pol(rr, a, z), k_len, 700 + i, width=r.uniform(0.11, 0.2), drift=0.15)
        if i % 4 == 0:
            _polyp(k, _pol(rr, a, z - k_len * 0.55), 0.09, 'biyo' if i % 8 else 'biyo_mor')
    for i in range(10):                                      # su çizgisindeki yosun ve kabuklar
        a = r.uniform(0, TAU)
        p = _pol(8.62 + r.uniform(-0.05, 0.08), a, 0.14 + r.uniform(-0.05, 0.05))
        if abs(a - math.radians(270)) < 0.45:
            continue
        weed(k, p, r.uniform(0.4, 0.9), 800 + i, width=0.17, drift=0.3)
        barnacle(k, p + _pol(-0.04, a, -0.02), _pol(1, a, 0.3), r.uniform(0.09, 0.18), i)
    k.mark('bitki+blok')
    o = k.build('tapinak')
    moss(o, amount=0.45, scale=0.5, tone=(0.55, 0.82, 0.62), slots=('mermer', 'mermer_koyu'), zmax=3.0)
    moss(o, amount=0.34, scale=0.8, tone=(0.7, 0.85, 0.7), slots=('mermer', 'mermer_koyu'))
    sea_tint(o, wet=0.28, algae=(0.42, 0.68, 0.52), grime=0.16)
    _report(o)
    done(11000, ao_dist=1.3)

"""Neon Şehir biyomu ortak paleti ve ağ toplayıcısı (neon_bina.py, neon_sokak.py, neon_uzak.py bunu kullanır).

Sanat yönü: yağmurlu gece, rayın iki yanında ıslak asfaltlı gerçek bir ana cadde. Farklı yaşta binalar omuz omuza:
sıvalı apartman, tuğla han, dar çarşı kulesi, cam ofis, büyük mağaza, ahşap lokanta. Işık çoğunlukla sıcak ve loştur
(dükkân, sokak lambası, ev penceresi); neon az ve yazısızdır (yalnız soyut şekiller).

Birim metre, Blender Z yukarı, kaldırım z = 0 (etekler -1,2'ye iner). Ön yüz Blender -Y'dir (oyunda +Z); bina ön yüzü
y = 0 düzleminde, gövde +Y'ye uzanır.

Pencere yuvaları (PANES) renk taşımaz: köşe rengi = (kimlik, u, v). Odanın içi, perde, ışığın açık olup olmadığı oyunda
gölgelendiricide bu üç sayıdan ve örneğin konumundan hesaplanır (src/biomes/neon/index.js cityMaterial).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Matrix, Vector, noise  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import _corner_data, _shade_layer, _write_colors, finish, mat, reset, tint  # noqa: E402

V = Vector
TAU = math.pi * 2

PAL = {
    'beton': '#8f9194', 'beton_koyu': '#5f646b', 'siva': '#b9aa90', 'karo': '#7d9499', 'tugla': '#7d5547', 'tas': '#aaa091',
    'metal': '#727b84', 'metal_koyu': '#363c44', 'cerceve': '#262b32', 'ahsap': '#74503a', 'kiremit': '#3c4853',
    'tente_kirmizi': '#a83c32', 'tente_yesil': '#2f6f5b', 'tente_sari': '#c99b42', 'kumas': '#cdc6ba', 'kumas_mavi': '#54708f',
    'yaprak': '#3f6f43', 'govde': '#4a3b30', 'lastik': '#17181b', 'boya': '#d8dade', 'cam': '#1b2632', 'krom': '#b6bec6',
    'palto': '#c4c8cf', 'pantolon': '#2c313b', 'ten': '#c99b7c',
    # sabit ışıyanlar
    'isik': '#ffc27a', 'isik_soguk': '#dcebff', 'far': '#fff1d6', 'stop': '#ff2a22', 'uyari': '#ff3528',
    'neon_mercan': '#ff5647', 'neon_turkuaz': '#35dccb', 'neon_kehribar': '#ffae42', 'neon_mor': '#9a78ff', 'neon_beyaz': '#ffeede',
    # pencereler (kimlik, u, v)
    'p_ev': '#ffd9a0', 'p_ofis': '#d6e8ff', 'p_dukkan': '#ffd090', 'p_ekran': '#7ad0ff',
}
PANES = ('p_ev', 'p_ofis', 'p_dukkan', 'p_ekran')
EMISSIVE = ('isik', 'isik_soguk', 'far', 'stop', 'uyari', 'neon_mercan', 'neon_turkuaz', 'neon_kehribar', 'neon_mor', 'neon_beyaz') + PANES
METAL = ('metal', 'metal_koyu', 'krom', 'cerceve')


def M(name):
    return mat(name, PAL[name], metal=0.3 if name in METAL else 0.0, rough=0.5 if name in METAL else 0.8,
               emit=PAL[name] if name in EMISSIVE else None)


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def Rz(deg):
    return Matrix.Rotation(math.radians(deg), 4, 'Z')


def T(x, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


class Kit:
    """Tek ağda toplayan yüz üreteci. Yerel çerçeve: x sağa, y binanın içine, z yukarı (dışarısı -y)."""

    def __init__(self, seed=1, low=False):
        self.low = low                               # uzak sürüm: tırabzan çubuğu, klima, boru, ikon ayrıntısı yok
        self.rw = random.Random(seed * 7 + 1)        # pencere/tabela kimlikleri: iki sürümde aynı ışıklar yansın
        self.co, self.faces, self.mats, self.cols, self.slots = [], [], [], [], []
        self.weld, self.group = {}, 0
        self.mx = Matrix.Identity(4)
        self.stack = []
        self.r = random.Random(seed)
        self._marked = 0

    def push(self, m):
        self.stack.append(self.mx)
        self.mx = self.mx @ m

    def pop(self):
        self.mx = self.stack.pop()

    def tris(self):
        return sum(len(f) - 2 for f in self.faces)

    def mark(self, name):
        n = self.tris()
        print(f'[model] bolum {name}: {n - self._marked}')
        self._marked = n

    def _v(self, p):
        q = self.mx @ V(p)
        k = (self.group, round(q.x, 3), round(q.y, 3), round(q.z, 3))
        i = self.weld.get(k)
        if i is None:
            i = self.weld[k] = len(self.co)
            self.co.append(q)
        return i

    def face(self, pts, m, col=1.0):
        """pts dışarıdan bakınca saat yönü tersi. col: sayı, (r,g,b) ya da köşe başına liste."""
        cs = col if isinstance(col, list) else [col] * len(pts)
        cs = [(c, c, c) if isinstance(c, (int, float)) else c for c in cs]
        ids, cc = [], []
        for p, c in zip(pts, cs):
            i = self._v(p)
            if i not in ids:
                ids.append(i)
                cc.append(c)
        if len(ids) < 3:
            return
        if m not in self.slots:
            self.slots.append(m)
        self.faces.append(ids)
        self.mats.append(self.slots.index(m))
        self.cols.append(cc)

    # ---- temel şekiller
    def quad(self, x0, x1, z0, z1, m, col=1.0, y=0.0):
        """Cepheye paralel dikdörtgen (dışa -y bakar)."""
        self.group += 1
        self.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], m, col)

    def flat(self, x0, x1, y0, y1, z, m, col=1.0, up=True):
        self.group += 1
        p = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        self.face(p if up else p[::-1], m, col)

    def pane(self, x0, x1, z0, z1, kind, y=0.0, id=None):
        """Pencere camı: köşe rengi (kimlik, u, v)."""
        i = self.rw.uniform(0.02, 0.98) if id is None else id
        self.group += 1
        self.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], kind, [(i, 0, 0), (i, 1, 0), (i, 1, 1), (i, 0, 1)])

    def box(self, x0, x1, y0, y1, z0, z1, m, col=1.0, skip='', ch=0.0):
        """Kutu; skip: çizilmeyen yüzler ('f' ön -y, 'b' arka, 'l' -x, 'r' +x, 't' üst, 'd' alt). ch: üst kenar pahı."""
        self.group += 1
        a, b = (x0, x1) if x0 < x1 else (x1, x0)
        c, d = (y0, y1) if y0 < y1 else (y1, y0)
        zt = z1 - ch
        F = self.face
        if 'f' not in skip:
            F([(a, c, z0), (b, c, z0), (b, c, zt), (a, c, zt)], m, col)
        if 'b' not in skip:
            F([(b, d, z0), (a, d, z0), (a, d, zt), (b, d, zt)], m, col)
        if 'l' not in skip:
            F([(a, d, z0), (a, c, z0), (a, c, zt), (a, d, zt)], m, col)
        if 'r' not in skip:
            F([(b, c, z0), (b, d, z0), (b, d, zt), (b, c, zt)], m, col)
        if ch:
            i = [(a + ch, c + ch, z1), (b - ch, c + ch, z1), (b - ch, d - ch, z1), (a + ch, d - ch, z1)]
            o = [(a, c, zt), (b, c, zt), (b, d, zt), (a, d, zt)]
            for k in range(4):
                j = (k + 1) % 4
                F([o[k], o[j], i[j], i[k]], m, col)
            F(i, m, col)
        elif 't' not in skip:
            F([(a, c, z1), (b, c, z1), (b, d, z1), (a, d, z1)], m, col)
        if 'd' not in skip:
            F([(a, d, z0), (b, d, z0), (b, c, z0), (a, c, z0)], m, col)

    def loft(self, rings, m, col=1.0, cap0=True, cap1=True, closed=True):
        """Halkalar yukarı doğru sıralı, her halka üstten bakınca saat yönü tersi (dışa bakar)."""
        self.group += 1
        n = len(rings[0])
        cf = col if callable(col) else (lambda p: col)
        for a, b in zip(rings, rings[1:]):
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                p = [a[i], a[j], b[j], b[i]]
                self.face(p, m, [cf(V(q)) for q in p])
        if cap0:
            self.face(list(rings[0])[::-1], m, [cf(V(q)) for q in rings[0]][::-1])
        if cap1:
            self.face(list(rings[-1]), m, [cf(V(q)) for q in rings[-1]])

    def lathe(self, c, prof, m, col=1.0, sides=10, cap0=False, cap1=True, sx=1.0, sy=1.0):
        c = V(c)
        self.loft([[c + V((r * math.cos(TAU * i / sides) * sx, r * math.sin(TAU * i / sides) * sy, z)) for i in range(sides)]
                   for r, z in prof], m, col, cap0, cap1)

    def tube(self, pts, r, m, col=1.0, sides=4, caps=False):
        pts = [V(p) for p in pts]
        rings = []
        ref = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if ref is None:
                ref = V((0, 0, 1)) if abs(t.z) < 0.9 else V((1, 0, 0))
            a = t.cross(ref).normalized()
            b = t.cross(a)
            rr = r[i] if isinstance(r, (list, tuple)) else r
            rings.append([p + (a * math.cos(TAU * k / sides + 0.785) + b * math.sin(TAU * k / sides + 0.785)) * rr for k in range(sides)])
        self.loft(rings, m, col, caps, caps)

    def blob(self, c, r, m, col=1.0, sub=1, jit=0.2, squash=1.0, shade=None):
        """Yaprak kütlesi: gürültüyle bozulmuş küre; altı koyu, üstü açık."""
        import bmesh
        c = V(c)
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
        self.group += 1
        for f in bm.faces:
            pts, cs = [], []
            for v in f.verts:
                n = v.co.normalized()
                k = 1 + jit * noise.noise(n * 2.1 + c * 1.7) * 2
                pts.append(c + V((n.x, n.y, n.z * squash)) * r * k)
                s = 0.55 + 0.45 * (n.z * 0.5 + 0.5) + 0.12 * noise.noise(n * 4 + c)
                cs.append(min(1.0, s * (col if isinstance(col, (int, float)) else 1)))
            self.face(pts, m, cs)
        bm.free()

    # ---- ağ
    def build(self, name, angle=40):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(p) for p in self.co], [], self.faces)
        for s in self.slots:
            me.materials.append(M(s))
        assert len(me.polygons) == len(self.faces)
        for p, mi in zip(me.polygons, self.mats):
            p.material_index = mi
            p.use_smooth = True
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        dtmodel._select(o)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        a = _shade_layer(me)
        col = [1.0] * (len(me.loops) * 4)
        for p, cc in zip(me.polygons, self.cols):
            for li, c in zip(p.loop_indices, cc):
                col[li * 4:li * 4 + 3] = [min(1.0, v) for v in c]
        _write_colors(me, a, col)
        return o


def grime(o, amount=0.22, slots=None):
    """Yağmur ve is lekesi: dikey akıntılar, zemine doğru koyulaşma, geniş ton oynaması."""
    def fn(p, n, slot):
        if slot in EMISSIVE or (slots and slot not in slots):
            return 1.0
        s = noise.noise(V((p.x * 0.9, p.y * 0.9, p.z * 0.08)))
        b = noise.noise(V((p.x * 0.12 + 5, p.y * 0.12, p.z * 0.12)))
        g = 1.0 - amount * max(0.0, s + 0.3) - 0.14 * max(0.0, b) - 0.16 * smooth(1.6, 0.0, p.z)
        return (g, g, min(1.0, g * 1.02))
    tint(o, fn)


def bake(dist, strength, ground, rays=26, tone=(0.8, 0.9, 1.0)):
    """dtmodel.bake_ao'nun binalara uyarlanmışı: köşesi başka bir parçanın (söve, plaster, levha) içinde kalan geniş
    duvarlar kararmasın diye örnek noktası, gömülü olduğu sürece yüzün içine kaydırılır."""
    from mathutils.bvhtree import BVHTree
    objs = dtmodel._mesh_objs()
    verts, polys = [], []
    for o in objs:
        base = len(verts)
        verts.extend(o.matrix_world @ v.co for v in o.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in o.data.polygons)
    tree = BVHTree.FromPolygons(verts, polys)
    dirs = [(math.sqrt((i + 0.5) / rays) * math.cos(i * 2.399963), math.sqrt((i + 0.5) / rays) * math.sin(i * 2.399963),
             math.sqrt(1 - (i + 0.5) / rays)) for i in range(rays)]
    for o in objs:
        me = o.data
        a = _shade_layer(me)
        names = [m.name for m in me.materials]
        cache = {}
        cn, col = _corner_data(me, a)
        for p in me.polygons:
            if names[p.material_index] in EMISSIVE:
                continue
            for li in p.loop_indices:
                n = cn[li].normalized()
                vi = me.loops[li].vertex_index
                co = me.vertices[vi].co
                key = (vi, round(n.x, 2), round(n.y, 2), round(n.z, 2))
                k = cache.get(key)
                if k is None:
                    ln = max(1e-4, (p.center - co).length)
                    for t in (min(0.3, 0.05 / ln), min(0.4, 0.25 / ln), min(0.5, 0.7 / ln), 0.6, 0.9):
                        q = co.lerp(p.center, t) + n * 0.012
                        h = tree.ray_cast(q, n)
                        if h[0] is None or h[1].dot(n) < 0.05:
                            break                    # açıkta: ışın bir şeyin içinden çıkmıyor
                    t1 = n.orthogonal().normalized()
                    t2 = n.cross(t1)
                    occ = 0.0
                    for dx, dy, dz in dirs:
                        d = t1 * dx + t2 * dy + n * dz
                        hd = tree.ray_cast(q, d, dist)[3]
                        if ground is not None and d.z < -1e-4 and q.z > ground:
                            g = (ground - q.z) / d.z
                            hd = g if hd is None else min(hd, g)
                        if hd is not None and hd < dist:
                            occ += 1.0 - hd / dist
                    k = cache[key] = min(0.88, strength * 1.5 * occ / rays)
                i = li * 4
                col[i:i + 4] = [col[i + j] * (1 - k) * (1 - k * (1 - tone[j])) for j in range(3)] + [1.0]
        _write_colors(me, a, col)


def done(k, name, budget, ao=1.6, strength=0.85, dirt=0.22, view=(0.75, -1.0, 0.22), dist=2.3, angle=40):
    """Ağı kurar, kirletir, gölge pişirir, dışa aktarır. LOD üretilmez (sadeleştirme pencere düzenini bozar)."""
    o = k.build(name, angle)
    if dirt:
        grime(o, dirt)
    pts = [v.co for v in o.data.vertices]
    mn, mx = V(map(min, *pts)), V(map(max, *pts))
    print(f'[model] bilgi tris={k.tris()} x=({mn.x:.2f},{mx.x:.2f}) y=({mn.y:.2f},{mx.y:.2f}) z=({mn.z:.2f},{mx.z:.2f}) yuva={sorted(k.slots)}')
    dtmodel.PREVIEW_DIR_VEC, dtmodel.PREVIEW_DIST = view, dist
    bake(ao, strength, 0.0 if mn.z > -3 else None)
    finish(budget=budget, lods=False, preview=not k.low)


def start():
    reset()


# ----------------------------------------------------------------------------- önizleme: pencereler kimliğine göre yanar
_render = dtmodel.render_preview


def _preview(path):
    for m in dtmodel._materials.values():
        nt = m.node_tree
        b = nt.nodes.get('Principled BSDF')
        sh = nt.nodes.get('dt_shade')
        if m.name in PANES and sh:
            sep = nt.nodes.new('ShaderNodeSeparateColor')
            gt = nt.nodes.new('ShaderNodeMath')
            gt.operation = 'GREATER_THAN'
            gt.inputs[1].default_value = 0.6 if m.name in ('p_ev', 'p_ofis') else 0.0
            nt.links.new(sh.outputs['Color'], sep.inputs[0])
            nt.links.new(sep.outputs[0], gt.inputs[0])
            nt.links.new(gt.outputs[0], b.inputs['Emission Strength'])
            for ln in list(b.inputs['Base Color'].links):
                nt.links.remove(ln)
            b.inputs['Base Color'].default_value = (0.02, 0.03, 0.05, 1)
    _render(path)


dtmodel.render_preview = _preview


# ============================================================================= cephe parçaları
def frames(W, D, x=0.0, y=0.0):
    """Dikdörtgen gövdenin dört yüzü: (çerçeve, uzunluk). Sıra: ön, sağ (+x), arka, sol (-x)."""
    return [(T(x - W / 2, y), W), (T(x + W / 2, y) @ Rz(90), D), (T(x + W / 2, y + D) @ Rz(180), W), (T(x - W / 2, y + D) @ Rz(-90), D)]


def opening(k, x0, x1, z0, z1, d, kind, wall, col=0.8, sill=None, sub=1, id=None):
    """Girintili pencere: dört yan yüz ve cam. sill: denizlik yuvası. sub: yan yana cam sayısı (aynı oda)."""
    k.group += 1
    k.face([(x0, 0, z0), (x0, d, z0), (x0, d, z1), (x0, 0, z1)], wall, col)
    k.face([(x1, 0, z0), (x1, 0, z1), (x1, d, z1), (x1, d, z0)], wall, col)
    k.face([(x0, 0, z1), (x1, 0, z1), (x1, d, z1), (x0, d, z1)][::-1], wall, col * 0.7)
    k.face([(x0, 0, z0), (x1, 0, z0), (x1, d, z0), (x0, d, z0)], wall, col)
    w = (x1 - x0) / sub
    for i in range(sub):
        k.pane(x0 + w * i, x0 + w * (i + 1), z0, z1, kind, d, id)
    if sill:
        k.box(x0 - 0.1, x1 + 0.1, -0.1, 0.02, z0 - 0.1, z0, sill, 0.95, skip='b')


def facade(k, w, z0, fh, n, bays, sill, head, wall, kind, d=0.2, col=1.0, ledge=None, skip=(), sub=1, x0=0.0, floor_id=False):
    """n katlı pencere ızgarası. bays: [(x0, x1)...]; skip: {(bay, kat)} duvar kalır."""
    edges = [x0] + [e for b in bays for e in b] + [w]
    for f in range(n):
        z = z0 + f * fh
        k.quad(x0, w, z, z + sill, wall, col)
        k.quad(x0, w, z + head, z + fh, wall, col)
        fid = k.rw.uniform(0.02, 0.98) if floor_id else None
        for i in range(len(edges) // 2):
            if edges[2 * i + 1] - edges[2 * i] > 1e-3:
                k.quad(edges[2 * i], edges[2 * i + 1], z + sill, z + head, wall, col)
        for i, (a, b) in enumerate(bays):
            if (i, f) in skip:
                k.quad(a, b, z + sill, z + head, wall, col)
            else:
                opening(k, a, b, z + sill, z + head, d, kind, wall, 0.85 * col, ledge, sub, fid)


def even(w, n, ww, m=None):
    """n pencereyi w genişliğe eşit dağıtır (ww pencere genişliği)."""
    m = m if m is not None else (w - n * ww) / (n + 1)
    gap = (w - 2 * m - n * ww) / max(1, n - 1)
    return [(m + i * (ww + gap), m + i * (ww + gap) + ww) for i in range(n)]


def ac(k, x, z, y=0.0, s=1.0):
    """Klima dış ünitesi: konsol, gövde, fan ızgarası."""
    w, h, d = 0.85 * s, 0.62 * s, 0.36 * s
    c = k.r.uniform(0.75, 1.0)
    if k.low:
        k.box(x - w / 2, x + w / 2, y - 0.12 - d, y, z, z + h, 'kumas', c, skip='bd')
        return
    k.box(x - w / 2, x + w / 2, y - 0.12 - d, y - 0.12, z, z + h, 'kumas', c, ch=0.03)
    for sx in (-0.3, 0.3):
        k.box(x + sx * s - 0.02, x + sx * s + 0.02, y - 0.12 - d, y, z - 0.06, z, 'metal_koyu')
    n = 8
    cx, cz, r = x - 0.12 * s, z + h / 2, 0.24 * s
    k.group += 1
    k.face([(cx + r * math.cos(TAU * i / n), y - 0.125 - d, cz + r * math.sin(TAU * i / n)) for i in range(n)], 'metal_koyu', 0.7)
    k.tube([(x + w / 2 - 0.05, y - 0.2, z + 0.1), (x + w / 2 + 0.12, y - 0.06, z + 0.05), (x + w / 2 + 0.12, y - 0.04, z - 0.9)], 0.025, 'kumas', 0.6, 3)


def rail(k, pts, h=1.0, gap=0.24, m='metal_koyu', r=0.018, top=0.03, mid=False):
    """Çubuklu korkuluk; pts taban çizgisi."""
    pts = [V(p) for p in pts]
    up = V((0, 0, h))
    if k.low:
        for a, b in zip(pts, pts[1:]):
            k.tube([a + up, b + up], top * 1.4, m, 1.0, 3)
            k.tube([a + up * 0.5, b + up * 0.5], top, m, 1.0, 3)
        return
    for a, b in zip(pts, pts[1:]):
        k.tube([a + up, b + up], top, m, 1.0, 4)
        k.tube([a + up * 0.1, b + up * 0.1], r, m, 0.9, 3)
        n = max(1, int((b - a).length / gap))
        for i in range(n + 1):
            p = a.lerp(b, i / n)
            k.tube([p + (V() if i in (0, n) else up * 0.1), p + up], top if i in (0, n) else r, m, 0.9, 3)


def balcony(k, x0, x1, z, d=1.15, style='duz', wall='siva', clutter=True):
    """Balkon: döşeme + korkuluk (duz: sıvalı parapet, demir: çubuklu, cam: camlı) + çamaşır, saksı, klima."""
    r = k.r
    k.box(x0, x1, -d, 0, z - 0.14, z, 'beton', 0.95, skip='b')
    if style == 'duz':
        k.box(x0, x1, -d, -d + 0.1, z, z + 1.0, wall, 0.95, skip='d')
        for x in (x0, x1 - 0.1):
            k.box(x, x + 0.1, -d + 0.1, 0, z, z + 1.0, wall, 0.9, skip='dbf')
    elif style == 'demir':
        rail(k, [(x0 + 0.04, 0, z), (x0 + 0.04, -d + 0.05, z), (x1 - 0.04, -d + 0.05, z), (x1 - 0.04, 0, z)], 1.0)
    else:
        k.box(x0, x1, -d, -d + 0.04, z + 0.06, z + 0.92, 'cam', 1.6, skip='d')
        k.box(x0, x1, -d - 0.02, -d + 0.06, z + 0.92, z + 1.0, 'metal', 1.0)
    if not clutter or k.low:
        return
    q = r.random()
    if q < 0.4:                                      # çamaşır ipi
        zl = z + 1.95
        k.tube([(x0 + 0.1, -d + 0.15, zl), (x1 - 0.1, -d + 0.15, zl)], 0.012, 'metal', 0.9, 3)
        x = x0 + 0.2
        while x < x1 - 0.6:
            w, h = r.uniform(0.35, 0.7), r.uniform(0.5, 1.0)
            m = r.choice(['kumas', 'kumas', 'kumas_mavi', 'tente_kirmizi', 'tente_sari'])
            for s in (1, -1):
                y = -d + 0.15 - 0.012 * s
                p = [(x, y, zl - h), (x + w, y, zl - h), (x + w, y, zl), (x, y, zl)]
                k.group += 1
                k.face(p if s > 0 else p[::-1], m, [0.75, 0.75, 1.0, 1.0] if s > 0 else 0.7)
            x += w + r.uniform(0.08, 0.35)
    elif q < 0.75:                                   # saksılar
        for i in range(r.randint(1, 3)):
            x = r.uniform(x0 + 0.3, x1 - 0.3)
            k.lathe((x, -d + 0.35, z), [(0.13, 0), (0.18, 0.3)], 'tugla', 0.9, 6)
            k.blob((x, -d + 0.35, z + 0.62 if style != 'duz' else z + 1.0), r.uniform(0.3, 0.45), 'yaprak', 1.0, 1, 0.3)
    if r.random() < 0.45:
        ac(k, r.uniform(x0 + 0.55, x1 - 0.55), z + 0.02 if style != 'duz' else z + 2.0, 0.0 if style == 'duz' else -0.1)


def awning(k, x0, x1, z, d=1.3, drop=0.55, m='tente_kirmizi', m2=None, y=0.0):
    """Kumaş tente: eğik üst, sarkan etek, yan üçgenler; m2 verilirse şeritli."""
    n = max(2, round((x1 - x0) / (1.4 if k.low else 0.45))) if m2 else 1
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        mm = m2 if m2 and i % 2 else m
        k.group += 1
        k.face([(a, y - d, z - drop), (b, y - d, z - drop), (b, y, z), (a, y, z)], mm, [0.95, 0.95, 0.8, 0.8])
        k.face([(a, y - d, z - drop - 0.22), (b, y - d, z - drop - 0.22), (b, y - d, z - drop), (a, y - d, z - drop)], mm, 0.9)
        k.face([(a, y, z - 0.02), (b, y, z - 0.02), (b, y - d, z - drop - 0.02), (a, y - d, z - drop - 0.02)], mm, 0.55)
    k.group += 1
    k.face([(x0, y, z), (x0, y, z - drop), (x0, y - d, z - drop)], m, 0.75)
    k.face([(x1, y, z), (x1, y - d, z - drop), (x1, y, z - drop)], m, 0.75)


# ----------------------------------------------------------------------------- tabela: yazısız, soyut şekiller
def icon(k, cx, cz, s, m, col=1.0, kind=None, y=-0.02):
    """Birim ikon (yarıçap s): halka, daire, dalga, çubuklar, kadeh, yaprak, balık, ok, yıldız, kiremit üçgeni."""
    r = k.r
    if k.low:                                        # uzaktan yalnız leke görünür
        k.quad(cx - s * 0.62, cx + s * 0.62, cz - s * 0.55, cz + s * 0.55, m, col * 0.75, y)
        return
    kind = kind or r.choice(['halka', 'daire', 'dalga', 'cubuk', 'kadeh', 'yaprak', 'balik', 'ok', 'ay', 'dort'])
    k.group += 1

    def poly(pts):
        k.face([(cx + px * s, y, cz + pz * s) for px, pz in pts], m, col)

    def arc(r0, r1, a0, a1, n, ox=0.0, oz=0.0):
        for i in range(n):
            a, b = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
            poly([(ox + r0 * math.cos(a), oz + r0 * math.sin(a)), (ox + r1 * math.cos(a), oz + r1 * math.sin(a)),
                  (ox + r1 * math.cos(b), oz + r1 * math.sin(b)), (ox + r0 * math.cos(b), oz + r0 * math.sin(b))])
    if kind == 'halka':
        arc(0.62, 0.9, 0, TAU, 12)
        poly([(0.25 * math.cos(TAU * i / 8), 0.25 * math.sin(TAU * i / 8)) for i in range(8)])
    elif kind == 'daire':
        poly([(0.8 * math.cos(TAU * i / 12), 0.8 * math.sin(TAU * i / 12)) for i in range(12)])
    elif kind == 'dalga':
        for row in (-0.5, 0.05, 0.6):
            xs = [-0.9 + 1.8 * i / 6 for i in range(7)]
            zz = [row + 0.16 * math.sin(i * math.pi / 1.5) for i in range(7)]
            for i in range(6):
                poly([(xs[i], zz[i] - 0.1), (xs[i + 1], zz[i + 1] - 0.1), (xs[i + 1], zz[i + 1] + 0.1), (xs[i], zz[i] + 0.1)])
    elif kind == 'cubuk':
        for i, h in enumerate((0.5, 0.95, 0.7, 0.35)):
            x = -0.72 + i * 0.48
            poly([(x - 0.13, -0.8), (x + 0.13, -0.8), (x + 0.13, -0.8 + 1.6 * h), (x - 0.13, -0.8 + 1.6 * h)])
    elif kind == 'kadeh':
        poly([(-0.12, -0.15), (0.12, -0.15), (0.75, 0.8), (-0.75, 0.8)])
        poly([(-0.08, -0.7), (0.08, -0.7), (0.08, -0.15), (-0.08, -0.15)])
        poly([(-0.45, -0.88), (0.45, -0.88), (0.45, -0.7), (-0.45, -0.7)])
    elif kind == 'yaprak':
        n = 6
        L = [(-0.45 * math.sin(math.pi * i / n), -0.9 + 1.8 * i / n) for i in range(n + 1)]
        for i in range(n):
            poly([(L[i][0], L[i][1]), (-0.05, L[i][1]), (-0.05, L[i + 1][1]), (L[i + 1][0], L[i + 1][1])])
            poly([(0.05, L[i][1]), (-L[i][0], L[i][1]), (-L[i + 1][0], L[i + 1][1]), (0.05, L[i + 1][1])])
    elif kind == 'balik':
        poly([(-0.55, 0), (-0.2, -0.36), (0.25, -0.38), (0.62, -0.16), (0.8, 0.05), (0.6, 0.26), (0.2, 0.42), (-0.2, 0.34)])
        poly([(-0.5, 0), (-0.92, 0.42), (-0.92, -0.42)])
    elif kind == 'ok':
        for o in (-0.45, 0.15):
            poly([(o - 0.3, -0.75), (o + 0.0, -0.75), (o + 0.55, 0), (o + 0.25, 0)])
            poly([(o + 0.25, 0), (o + 0.55, 0), (o + 0.0, 0.75), (o - 0.3, 0.75)])
    elif kind == 'ay':
        n = 8
        for i in range(n):
            a, b = 0.9 + (TAU - 1.8) * i / n, 0.9 + (TAU - 1.8) * (i + 1) / n

            def inner(t):
                u = (t - 0.9) / (TAU - 1.8)
                w = 0.42 * math.sin(math.pi * u)
                return (0.85 - w)
            poly([(inner(a) * math.cos(a), inner(a) * math.sin(a)), (0.86 * math.cos(a), 0.86 * math.sin(a)),
                  (0.86 * math.cos(b), 0.86 * math.sin(b)), (inner(b) * math.cos(b), inner(b) * math.sin(b))])
    else:
        for sx in (-0.45, 0.45):
            for sz in (-0.45, 0.45):
                poly([(sx - 0.33, sz - 0.33), (sx + 0.33, sz - 0.33), (sx + 0.33, sz + 0.33), (sx - 0.33, sz + 0.33)])


NEON = ('neon_mercan', 'neon_turkuaz', 'neon_kehribar', 'neon_mor', 'neon_beyaz')


def outline(k, x0, x1, z0, z1, m, y=-0.03, r=0.035):
    """Neon tüp çerçeve."""
    for a, b, c, d in ((x0, x1, z0 - r, z0 + r), (x0, x1, z1 - r, z1 + r), (x0 - r, x0 + r, z0, z1), (x1 - r, x1 + r, z0, z1)):
        k.quad(a, b, c, d, m, 1.0, y)


def sign_face(k, w, h, m, style, seed):
    """Tabela yüzü (0..w × 0..h). kutu: loş ışıklı zemin + koyu şekiller; tup: koyu zemin + neon çizgiler."""
    r = random.Random(seed)
    tall = h > w
    n = max(1, int(round((h / w if tall else w / h) * 0.95)))
    if style == 'kutu':
        k.quad(0.06, w - 0.06, 0.06, h - 0.06, m, 0.42, -0.01)
    else:
        outline(k, 0.1, w - 0.1, 0.1, h - 0.1, m)
    ik = 'cerceve' if style == 'kutu' else ('neon_beyaz' if r.random() < 0.5 else m)
    step = (h if tall else w) / n
    s = min(w, h) * 0.34
    save, k.r = k.r, r
    for i in range(n):
        c = step * (i + 0.5)
        icon(k, w / 2 if tall else c, c if tall else h / 2, s, ik, 0.8 if style != 'kutu' else 0.5, y=-0.03)
    k.r = save


def sign_v(k, x, z0, z1, w=1.0, m='neon_mercan', style='kutu', off=0.35, y=0.0):
    """Cepheden dik çıkan iki yüzlü dikey tabela (trenin gidiş yönünden okunur)."""
    t = 0.13
    k.box(x - t, x + t, y - off - w, y - off, z0, z1, 'metal_koyu', 0.9)
    for z in (z0 + (z1 - z0) * 0.15, z0 + (z1 - z0) * 0.85):
        k.box(x - 0.04, x + 0.04, y - off, y, z - 0.05, z + 0.05, 'metal_koyu')
    seed = k.rw.random()
    k.push(T(x + t, y - off - w, z0) @ Rz(90))
    sign_face(k, w, z1 - z0, m, style, seed)
    k.pop()
    k.push(T(x - t, y - off, z0) @ Rz(-90))
    sign_face(k, w, z1 - z0, m, style, seed)
    k.pop()


def sign_h(k, x0, x1, z0, z1, m='neon_kehribar', style='kutu', d=0.18, y=0.0):
    """Cepheye yatık tabela bandı."""
    k.box(x0, x1, y - d, y, z0, z1, 'metal_koyu', 0.9, skip='b')
    k.push(T(x0, y - d, z0))
    sign_face(k, x1 - x0, z1 - z0, m, style, k.rw.random())
    k.pop()


def shop(k, x0, x1, z1, wall, aw=None, aw2=None, sign=None, style='kutu', door=None, base=0.45, d=0.35, y0=-0.02):
    """Dükkân vitrini: kaide, çerçeveli büyük camlar, kapı, tabela bandı ve tente. z1: kat üstü."""
    zt = z1 - 1.05                                   # camın üstü
    k.box(x0, x0 + 0.22, 0, d, 0, zt, wall, 0.8, skip='lbtd')
    k.box(x1 - 0.22, x1, 0, d, 0, zt, wall, 0.8, skip='rbtd')
    k.quad(x0, x1, zt, z1, wall, 0.95)
    k.flat(x0, x1, 0, d, zt, wall, 0.5, up=False)
    a, b = x0 + 0.22, x1 - 0.22
    dw = 1.05
    dx = {None: None, 'sol': a, 'sag': b - dw, 'orta': (a + b) / 2 - dw / 2}[door]
    segs = [(a, b)] if dx is None else [s for s in ((a, dx), (dx + dw, b)) if s[1] - s[0] > 0.3]
    for s0, s1 in segs:
        k.box(s0, s1, d - 0.12, d, 0, base, 'beton_koyu', 0.9, skip='bd')
        n = max(1, round((s1 - s0) / 2.0))
        sid = k.rw.uniform(0.02, 0.98)
        w = (s1 - s0) / n
        k.group += 1
        for i in range(n):
            u0, u1 = i / n, (i + 1) / n
            p0, p1 = s0 + w * i, s0 + w * (i + 1)
            k.face([(p0, d, base), (p1, d, base), (p1, d, zt), (p0, d, zt)], 'p_dukkan', [(sid, u0, 0), (sid, u1, 0), (sid, u1, 1), (sid, u0, 1)])
            if i:
                k.box(p0 - 0.03, p0 + 0.03, d - 0.07, d, base, zt, 'cerceve', skip='btd')
        k.box(s0, s1, d - 0.07, d, base, base + 0.06, 'cerceve', skip='bd')
        k.box(s0, s1, d - 0.07, d, zt - 0.62, zt - 0.56, 'cerceve', skip='b')
    if dx is not None:
        k.pane(dx + 0.07, dx + dw - 0.07, 0.12, 2.15, 'p_dukkan', d)
        k.pane(dx + 0.07, dx + dw - 0.07, 2.23, zt, 'p_dukkan', d)
        for p in (dx, dx + dw - 0.07):
            k.box(p, p + 0.07, d - 0.08, d, 0, zt, 'cerceve', skip='bd')
        k.box(dx, dx + dw, d - 0.08, d, 2.15, 2.23, 'cerceve', skip='b')
        k.box(dx + dw - 0.2, dx + dw - 0.17, d - 0.12, d - 0.09, 0.9, 1.4, 'krom', skip='b')
        k.box(dx - 0.1, dx + dw + 0.1, -0.25, d, -0.3, 0.06, 'beton_koyu', 0.8, skip='bd')
    if sign:
        sign_h(k, x0 + 0.25, x1 - 0.25, zt + 0.16, z1 - 0.12, sign, style)
    if aw:
        awning(k, x0 + 0.12, x1 - 0.12, zt + 0.08, 1.35, 0.6, aw, aw2, y=-0.0)


# ----------------------------------------------------------------------------- çatı
def parapet(k, W, D, z, h=0.9, t=0.22, m='beton', cap='beton', y0=0.0):
    """Çatı döşemesi ve parapet (dış yüz cephe düzleminde)."""
    x = W / 2
    k.flat(-x + t, x - t, y0 + t, y0 + D - t, z, 'beton_koyu', 0.7)
    for a, b, c, d, s in ((-x, x, y0, y0 + t, 'td'), (-x, x, y0 + D - t, y0 + D, 'td'), (-x, -x + t, y0 + t, y0 + D - t, 'fbtd'), (x - t, x, y0 + t, y0 + D - t, 'fbtd')):
        k.box(a, b, c, d, z, z + h, m, 0.95, skip=s)
    o = 0.06
    for a, b, c, d in ((-x - o, x + o, y0 - o, y0 + t + o), (-x - o, x + o, y0 + D - t - o, y0 + D + o), (-x - o, -x + t + o, y0 + t + o, y0 + D - t - o), (x - t - o, x + o, y0 + t + o, y0 + D - t - o)):
        k.box(a, b, c, d, z + h, z + h + 0.12, cap, 1.0)


def tank(k, x, y, z, r=1.0, h=1.7, m='metal', legs=0.7):
    """Silindir su deposu: ayaklar, kuşaklar, kubbeli kapak, boru."""
    if k.low:
        k.lathe((x, y, z), [(r, legs), (r, legs + h), (0.1, legs + h * 1.2)], m, 0.9, 7, cap0=True)
        return
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.box(x + sx * r * 0.62 - 0.05, x + sx * r * 0.62 + 0.05, y + sy * r * 0.62 - 0.05, y + sy * r * 0.62 + 0.05, z, z + legs, 'metal_koyu', skip='td')
    k.lathe((x, y, z + legs), [(r, 0), (r, h * 0.33), (r * 1.03, h * 0.34), (r * 1.03, h * 0.38), (r, h * 0.39), (r, h), (r * 0.6, h * 1.14), (0.12, h * 1.2)], m, 1.0, 14, cap0=True)
    k.tube([(x + r * 0.9, y, z + legs + 0.1), (x + r * 1.15, y, z + legs - 0.1), (x + r * 1.15, y, z)], 0.05, 'metal', 0.8, 4)


def hvac(k, x, y, z, w=2.2, d=1.4, h=1.1):
    k.box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + 0.15, z + h, 'metal', 0.85, ch=0.0 if k.low else 0.05)
    if k.low:
        return
    n = 10
    for i in range(int(w // 1.05)):
        c = x - w / 2 + (i + 0.5) * w / int(w // 1.05)
        k.lathe((c, y, z + h), [(0.42, 0), (0.42, 0.14), (0.34, 0.14), (0.34, 0.05)], 'metal_koyu', 0.9, n)


def antenna(k, x, y, z, h=4.0, n=5):
    if k.low:
        return
    k.tube([(x, y, z), (x, y, z + h)], [0.05, 0.025], 'metal', 0.9, 4)
    for i in range(n):
        zz, w = z + h * (0.62 + 0.36 * i / n), 0.75 - 0.09 * i
        k.tube([(x - w, y, zz), (x + w, y, zz)], 0.015, 'metal', 0.9, 3)


def pipe(k, x, z0, z1, y=-0.12, r=0.06, m='metal'):
    if k.low:
        if r > 0.055:
            k.box(x - r, x + r, y - r, 0, z0, z1, m, 0.8, skip='btd')
        return
    k.tube([(x, y, z0), (x, y, z1)], r, m, 0.85, 5)
    z = z0 + 1.2
    while z < z1:
        k.box(x - r * 1.5, x + r * 1.5, y - r * 1.4, 0, z, z + 0.06, 'metal_koyu', skip='b')
        z += 3.1

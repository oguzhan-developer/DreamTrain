"""Dev Bahçe biyomu ortak paleti ve yüzey yardımcıları (bahce_bitki.py, bahce_esya.py bunu kullanır).

Sanat yönü: yağmurdan sonra bir yaz ikindisi, karınca gözünden bahçe. Güneş karşıdan gelir; taç yapraklar ve çimler
ışığı içinden geçirir. İnsanların unuttuğu eşyalar (saksı, sulama kabı, kürek) bina kadardır.
Ölçek tek: gerçekte 1 cm ≈ oyunda 2 m (papatya ≈ 15 m, salyangoz ≈ 6 m, saksı ≈ 22 m).

Birim metre, Blender Z yukarı, zemin z = 0; dipler 0'ın altına iner. Ön yüz -Y (oyunda +Z), ray Y ekseni boyunca.
Renk: palet yuvası × köşe rengi (B sınıfı yüzeyi kurarken yazar) × pişmiş gölge. Köşe rengi yalnız KOYULTUR,
bu yüzden paletteki renk o yüzeyin en açık hâlidir. 'cig' (çiy damlası) oyunda özel gölgelenir.
"""
import math
import os
import random  # noqa: F401
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import dtmodel  # noqa: E402
from dtmodel import SHADE, finish, mat, reset  # noqa: E402,F401
from mathutils import Matrix, Vector, noise  # noqa: E402
from orman_parcalar import _frames, _obj, fbm  # noqa: E402

TAU = 2 * math.pi

PAL = {
    # bitki
    'cim': '#8fc63f', 'sap': '#7fb040', 'yaprak': '#6fae3a', 'yonca': '#6cb544', 'sarmasik': '#5f9e3c',
    'beyaz_tac': '#fffaf0', 'sari_goz': '#ffc21f', 'lale_kirmizi': '#f2402f', 'lale_pembe': '#ff8fb4', 'lale_sari': '#ffd23c',
    'gelincik': '#ff4a22', 'sefa': '#6f7cff', 'can': '#9a86ff', 'tohum': '#fff6e2', 'yonca_cicek': '#ffd9e6',
    'siyah': '#2a2230', 'dal': '#8a6a4a', 'toprak': '#8a6446',
    # mantar
    'sapka': '#e8402c', 'mantar_sap': '#f7ecd6', 'benek': '#fff8e8',
    # eşya
    'pismis': '#d9774a', 'pismis_ic': '#a9583a', 'cinko': '#a9c4c6', 'pirinc': '#e0b252', 'celik': '#c3ccd0',
    'boya': '#3f8f8a', 'ahsap': '#c08a56', 'beyaz_boya': '#f4efe2', 'tas': '#b9b2a4', 'tas_sicak': '#c9a888', 'kiremit': '#c8603f',
    'cam': '#ffdf9a',
    # canlı
    'kabuk': '#e0a05a', 'kabuk_acik': '#f7dcae', 'salyangoz': '#d8b98e', 'ugur': '#f0341f', 'krem': '#fff3d8',
    'kanat': '#ffffff', 'ari_sari': '#ffc63a', 'ari_kanat': '#eaf4ff',
    'cig': '#ffffff',
}
# Pişmiş gölge almayan yuvalar: damla ve tek katlı taç yapraklar (iki yüzü de görünür, gölge öbür yüze sızmasın)
NO_AO = ('cig', 'beyaz_tac', 'gelincik', 'lale_kirmizi', 'lale_pembe', 'lale_sari', 'can', 'sefa', 'tohum', 'yonca_cicek', 'kanat', 'ari_kanat')
ROUGH = {'cinko': 0.35, 'celik': 0.3, 'pirinc': 0.3, 'ugur': 0.25, 'cig': 0.1, 'sapka': 0.35}
METAL = {'cinko': 0.6, 'celik': 0.8, 'pirinc': 0.8}


def M(name):
    return mat(name, PAL[name], metal=METAL.get(name, 0.0), rough=ROUGH.get(name, 0.75))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def mixc(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def mulc(c, k):
    return tuple(x * k for x in c)


WHITE = (1.0, 1.0, 1.0)


class B:
    """Tek nesne kuran yüzey üreticisi: köşeyle birlikte rengi de yazar, `mx` ile yerel eksende çalışır."""

    def __init__(self):
        self.bm = bmesh.new()
        self.vc = self.bm.verts.layers.float_color.new('vc')
        self.slots = []
        self.solid = []
        self.mx = Matrix()

    def mi(self, slot):
        if slot not in self.slots:
            self.slots.append(slot)
        return self.slots.index(slot)

    def v(self, p, c=WHITE):
        v = self.bm.verts.new(self.mx @ Vector(p))
        c = (c, c, c) if isinstance(c, (int, float)) else c
        v[self.vc] = (c[0], c[1], c[2], 1.0)
        return v

    def f(self, vs, slot, solid=False):
        vs = list(dict.fromkeys(vs))
        if len(vs) < 3:
            return None
        try:
            f = self.bm.faces.new(vs)
        except ValueError:
            return None
        f.material_index = self.mi(slot)
        if solid:
            self.solid.append(f)
        return f

    def grid(self, P, nu, nv, slot, C=None, wrap=False, solid=False, slotfn=None):
        """P(u, v), u ve v ∈ 0..1. wrap: v yönünde kapalı. C(u, v) -> renk çarpanı. slotfn(u, v) -> yüz yuvası."""
        cols = nv if wrap else nv + 1
        rows = [[self.v(P(i / nu, j / nv), C(i / nu, j / nv) if C else WHITE) for j in range(cols)] for i in range(nu + 1)]
        for i in range(nu):
            for j in range(nv):
                k = (j + 1) % cols
                s = slotfn((i + 0.5) / nu, (j + 0.5) / nv) if slotfn else slot
                self.f((rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]), s, solid)
        return rows

    def tube(self, pts, radii, sides, slot, C=None, rfn=None, cap=True, solid=True):
        """Polyline boyunca tüp. radii: sayı, liste ya da fn(u). C(u, a) -> renk. rfn(u, a) -> yarıçap çarpanı."""
        pts, fr = _frames(pts)
        n = len(pts) - 1
        rad = (lambda u: radii(u)) if callable(radii) else (lambda u: radii) if isinstance(radii, (int, float)) else (lambda u: radii[round(u * n)])
        rows = []
        for i, (p, (t, n1, n2)) in enumerate(zip(pts, fr)):
            u = i / n
            row = []
            for k in range(sides):
                a = TAU * k / sides
                r = rad(u) * (rfn(u, a) if rfn else 1.0)
                row.append(self.v(p + (n1 * math.cos(a) + n2 * math.sin(a)) * r, C(u, a) if C else WHITE))
            rows.append(row)
        for i in range(n):
            for k in range(sides):
                j = (k + 1) % sides
                self.f((rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k]), slot, solid)
        if cap:
            c = self.v(pts[-1] + fr[-1][0] * rad(1.0) * 0.35, C(1.0, 0.0) if C else WHITE)
            for k in range(sides):
                self.f((rows[-1][k], rows[-1][(k + 1) % sides], c), slot, solid)
        return pts, fr

    def lathe(self, prof, sides, slot, C=None, rfn=None, solid=True, slotfn=None):
        """prof: [(r, z), ...]. C(i, a, r, z) -> renk. rfn(i, a) -> yarıçap çarpanı. r = 0 uçları kapanır."""
        rows = []
        for i, (r, z) in enumerate(prof):
            if r < 1e-5:
                rows.append([self.v((0, 0, z), C(i, 0.0, r, z) if C else WHITE)] * sides)
                continue
            row = []
            for k in range(sides):
                a = TAU * k / sides
                rr = r * (rfn(i, a) if rfn else 1.0)
                row.append(self.v((rr * math.cos(a), rr * math.sin(a), z), C(i, a, r, z) if C else WHITE))
            rows.append(row)
        for i in range(len(rows) - 1):
            for k in range(sides):
                j = (k + 1) % sides
                self.f((rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k]), slotfn(i) if slotfn else slot, solid)
        return rows

    def ball(self, c, r, slot, sc=(1, 1, 1), sub=1, amp=0.0, freq=1.0, seed=0, C=None, cut=None):
        """İkosfer; amp ile gürültülü. cut: yerel z bunun altına inmez (oturan taş). C(d) -> renk (d: birim yön)."""
        t = bmesh.new()
        bmesh.ops.create_icosphere(t, subdivisions=sub, radius=1.0)
        off = Vector((seed * 7.31, seed * 3.17, seed * 5.93))
        mp = {}
        for v in t.verts:
            d = v.co.normalized()
            k = 1.0 + (amp * noise.fractal(d * freq + off, 0.55, 2.0, 3) if amp else 0.0)
            q = Vector((d.x * sc[0], d.y * sc[1], d.z * sc[2])) * r * k
            if cut is not None:
                q.z = max(q.z, cut)
            mp[v] = self.v(q + Vector(c), C(d) if C else WHITE)
        for f in t.faces:
            self.f([mp[v] for v in f.verts], slot, True)
        t.free()

    def drop(self, p, r, sub=2):
        """Çiy damlası: hafif basık küre."""
        self.ball(p, r, 'cig', sc=(1, 1, 0.86), sub=sub)

    def blade(self, L, W, el, slot, width, yaw=0.0, base=(0, 0, 0), nu=6, nv=2, cup=0.0, C=None, ridge=None, twist=0.0, lean=0.0):
        """Yaprak / taç yaprağı: `yaw` yönünde uzanır, el(u) o noktadaki yükselme açısıdır (radyan).
        width(u) 0..1 × W = yarı genişlik; cup: kenarların yukarı kıvrılması (genişliğe oran, sayı ya da fn(u));
        ridge(u, v) -> yüzey normali yönünde metre; lean: yana kayma (u² ile). v ∈ -1..1."""
        d = Vector((math.cos(yaw), math.sin(yaw), 0))
        s = Vector((-math.sin(yaw), math.cos(yaw), 0))
        up = Vector((0, 0, 1))
        us = [lerp(i / nu, 1 - (1 - i / nu) ** 2, 0.45) for i in range(nu + 1)]   # uca doğru sıklaşır (yuvarlak uç)
        cen, nor = [Vector(base)], []
        for i in range(nu + 1):
            e = el(us[i])
            nor.append(up * math.cos(e) - d * math.sin(e))
            if i < nu:
                e = el((us[i] + us[i + 1]) / 2)
                cen.append(cen[-1] + (d * math.cos(e) + up * math.sin(e)) * (L * (us[i + 1] - us[i])))
        cf = cup if callable(cup) else (lambda u: cup)

        def P(u, v):
            i = round(u * nu)
            u = us[i]
            v = v * 2 - 1
            w = width(u) * W
            n = nor[i]
            a = twist * u
            ss = s * math.cos(a) + n * math.sin(a)
            nn = n * math.cos(a) - s * math.sin(a)
            return cen[i] + ss * (w * v) + nn * (cf(u) * w * v * v + (ridge(u, v) if ridge else 0.0)) + s * (lean * L * u * u)
        # normali yukarı bakan yön
        cc = (lambda u, v: C(us[round(u * nu)], v * 2 - 1)) if C else None
        self.grid(lambda u, v: P(u, 1 - v), nu, nv, slot, C=(lambda u, v: cc(u, 1 - v)) if cc else None)
        return cen, nor

    def build(self, name, angle=50):
        if self.solid:
            bmesh.ops.recalc_face_normals(self.bm, faces=[f for f in self.solid if f.is_valid])
        lay = self.bm.loops.layers.float_color.new(SHADE)
        for f in self.bm.faces:
            for l in f.loops:
                l[lay] = l.vert[self.vc]
        self.bm.verts.layers.float_color.remove(self.vc)
        o = _obj(name, self.bm, [M(s) for s in self.slots], angle=angle)
        return o


def bez(p0, p1, p2, n):
    p0, p1, p2 = Vector(p0), Vector(p1), Vector(p2)
    return [p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t * t for t in (i / n for i in range(n + 1))]


def catmull(P, n):
    """Noktalardan geçen yumuşak eğri (her aralıkta n adım)."""
    P = [Vector(p) for p in P]
    Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1])
    return out


def frame(p, z, spin=0.0):
    """Orijini p, Z ekseni z yönünde olan yerel çerçeve."""
    q = Vector(z).normalized().to_track_quat('Z', 'Y')
    return Matrix.Translation(Vector(p)) @ q.to_matrix().to_4x4() @ Matrix.Rotation(spin, 4, 'Z')


def view(dv=(0.6, -1.0, 0.22), dist=2.5):
    dtmodel.PREVIEW_DIR_VEC = dv
    dtmodel.PREVIEW_DIST = dist


def done(budget, ao_dist=None, strength=0.7, ground=0.0, preview=True, tone=(0.92, 0.9, 0.78), name=None, rays=18):
    """finish + sıcak tonlu gölge pişirme (yaprakların dibi yeşilimsi kararır)."""
    finish(name=name, budget=budget, lods=False, preview=preview, ao=dict(dist=ao_dist, strength=strength, ground=ground, skip=NO_AO, tone=tone, rays=rays))

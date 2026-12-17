"""Çöl Mirajı biyomu yapı modelleri (models/col_*.py ince sarmalayıcılarıdır).

Kadim Mısır harabeleri: rüzgârla aşınmış kumtaşı. Ortak yapı taşı `rbox` (yuvarlatılmış, gürültüyle aşınmış,
dilimli kutu: batter/taper, ısırık, kılavuz kesikler), `drum` (kırık sütun kütüğü), `kapital` (papirüs tomurcuğu),
`dune` (kum yığını). Materyal sırası sabittir (MATS); oyun yuva adını materyal adından okur.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from col_ortak import PAL, M, _obj, blob, tube, lathe_bm, paint, fbm, curve_pts  # noqa: F401
from dtmodel import finish, reset

TAS, KOYU, ACIK, KUM, KUMK, FIR, KIR, LAC, ALT, ISIK, ALEV, BRZ = range(12)
MATS = ['tas', 'tas_koyu', 'tas_acik', 'kum', 'kum_koyu', 'boya_firuze', 'boya_kirmizi', 'boya_lacivert',
        'altin', 'isik', 'alev', 'kaya_koyu']
STONE = (TAS, KOYU, ACIK)


def mats():
    out = []
    for n in MATS:
        if n == 'altin':
            out.append(M(n, 0.45, 0.35))
        elif n == 'kaya_koyu':
            out.append(M(n, 0.5, 0.4))
        else:
            out.append(M(n, 0.95))
    return out


def _stops(h, r, extra):
    s = [-h, -h + r, h - r, h] + [e for e in extra if -h + r + 1e-3 < e < h - r - 1e-3]
    s.sort()
    out = []
    for v in s:
        if not out or v - out[-1] > 1e-4:
            out.append(v)
    return out


def _cl(v, lo, hi):
    return max(lo, min(hi, v))


def rbox(bm, c, size, r=0.08, xs=(), ys=(), zs=(), taper=0.0, mi=TAS, amp=0.0, freq=0.7, seed=0,
         disp=None, bites=(), rot=0.0, mi_fn=None, taper_y=None, shear=(0.0, 0.0), noise_x=True):
    """Yuvarlatılmış kutu. c merkez, size tam ölçü. xs/ys/zs: ek ızgara durakları (yerel). taper: üstte küçülme
    oranı (negatif: üstte genişler). disp(p, n) -> Vector: yerel ofset (kılavuz/oyuk). bites: (merkez, R) çentik küreleri.
    mi: sabit ya da mi_fn(yerel_merkez, eksen) -> indeks. rot: Z etrafında dönüş (rad)."""
    hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2
    rr = min(r, hx * 0.45, hy * 0.45, hz * 0.45)
    X, Y, Z = _stops(hx, rr, xs), _stops(hy, rr, ys), _stops(hz, rr, zs)
    nx, ny, nz = len(X), len(Y), len(Z)
    ty = taper if taper_y is None else taper_y
    cs, sn = math.cos(rot), math.sin(rot)
    off = Vector((seed * 7.31 + 11.0, seed * 3.17 + 5.0, seed * 5.93 + 2.0))
    V = {}
    LP = {}

    def vert(i, j, k):
        key = (i, j, k)
        if key in V:
            return V[key]
        p = Vector((X[i], Y[j], Z[k]))
        n = Vector((0, 0, 0))
        if i == 0:
            n.x = -1
        elif i == nx - 1:
            n.x = 1
        if j == 0:
            n.y = -1
        elif j == ny - 1:
            n.y = 1
        if k == 0:
            n.z = -1
        elif k == nz - 1:
            n.z = 1
        n.normalize()
        cl = Vector((_cl(p.x, -hx + rr, hx - rr), _cl(p.y, -hy + rr, hy - rr), _cl(p.z, -hz + rr, hz - rr)))
        d = p - cl
        if d.length > 1e-6:
            p = cl + d.normalized() * rr
        p0 = p.copy()
        t = (p.z + hz) / (2 * hz)
        p.x *= 1 - taper * t
        p.y *= 1 - ty * t
        p.x += shear[0] * t
        p.y += shear[1] * t
        o = Vector((0, 0, 0))
        if amp:
            q = (p + Vector(c)) * freq + off
            o += n * (amp * noise.fractal(q, 0.6, 2.0, 3))
        if disp:
            dv = disp(p0, n)
            if dv:
                o += dv
        p = p + o
        for (cc, R) in bites:
            dd = p - Vector(cc)
            if 1e-6 < dd.length < R:
                p = Vector(cc) + dd.normalized() * R
        LP[key] = p.copy()
        w = Vector((p.x * cs - p.y * sn + c[0], p.x * sn + p.y * cs + c[1], p.z + c[2]))
        V[key] = bm.verts.new(w)
        return V[key]

    faces = []

    def quad(a, b, c_, d, axis):
        try:
            f = bm.faces.new((a, b, c_, d))
        except ValueError:
            return
        if mi_fn:
            cen = sum((LP[k] for k in axis[1]), Vector()) / 4
            f.material_index = mi_fn(cen, axis[0])
        else:
            f.material_index = mi
        faces.append(f)

    for i in (0, nx - 1):
        for j in range(ny - 1):
            for k in range(nz - 1):
                ks = [(i, j, k), (i, j + 1, k), (i, j + 1, k + 1), (i, j, k + 1)]
                quad(*[vert(*q) for q in ks], ('x', ks))
    for j in (0, ny - 1):
        for i in range(nx - 1):
            for k in range(nz - 1):
                ks = [(i, j, k), (i + 1, j, k), (i + 1, j, k + 1), (i, j, k + 1)]
                quad(*[vert(*q) for q in ks], ('y', ks))
    for k in (0, nz - 1):
        for i in range(nx - 1):
            for j in range(ny - 1):
                ks = [(i, j, k), (i + 1, j, k), (i + 1, j + 1, k), (i, j + 1, k)]
                quad(*[vert(*q) for q in ks], ('z', ks))
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def inset_rects(rects, depth=0.05, axis='y', sign=-1):
    """Yüze (axis, sign) gömme dikdörtgenler: rects [(u0,u1,v0,v1[,derinlik])]; u,v = diğer iki eksen (x/z ya da y/z)."""
    ai = {'x': 0, 'y': 1, 'z': 2}[axis]
    ua, va = {'y': (0, 2), 'x': (1, 2), 'z': (0, 1)}[axis]

    def f(p, n):
        if n[ai] * sign < 0.5:
            return None
        for rc in rects:
            if rc[0] - 1e-4 <= p[ua] <= rc[1] + 1e-4 and rc[2] - 1e-4 <= p[va] <= rc[3] + 1e-4:
                d = rc[4] if len(rc) > 4 else depth
                return Vector((0, 0, 0)) - n * d
        return None
    return f


def rect_stops(rects, g=0.04):
    us, vs = [], []
    for rc in rects:
        us += [rc[0] - g, rc[0], rc[1], rc[1] + g]
        vs += [rc[2] - g, rc[2], rc[3], rc[3] + g]
    return us, vs


def join_disp(*fs):
    def f(p, n):
        tot = Vector((0, 0, 0))
        for g in fs:
            if g:
                d = g(p, n)
                if d:
                    tot += d
        return tot
    return f


# ----------------------------------------------------------------------------- kum
def dune(bm, c, rx, ry, h, seed=0, sink=0.4, nr=5, na=18, skew=(0.0, 0.0), mi=KUM, mi2=KUMK, rot=0.0, power=1.5,
         ripple=0.05):
    """Hilal/yığın kum: orta tepeli, kenarı yere batan; iki tonlu."""
    off = Vector((seed * 5.3 + 3.0, seed * 2.9 + 1.0, 7.7))
    cx, cy, cz = c
    rings = []
    ca, sa = math.cos(rot), math.sin(rot)
    top = bm.verts.new((cx + skew[0], cy + skew[1], cz + h))
    for j in range(1, nr + 1):
        rho = j / nr
        ring = []
        for k in range(na):
            a = 2 * math.pi * k / na
            wob = 1 + 0.22 * noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 0.0)) + off)
            lx = rho * rx * math.cos(a) * wob
            ly = rho * ry * math.sin(a) * wob
            lx += skew[0] * (1 - rho)
            ly += skew[1] * (1 - rho)
            x = cx + lx * ca - ly * sa
            y = cy + lx * sa + ly * ca
            prof = max(0.0, 1 - rho ** 2) ** power
            nz = 1 + 0.18 * noise.noise(Vector((x * 0.5, y * 0.5, 0.0)) + off) + ripple * math.sin((x * 0.9 + y * 0.6) * 2.2 + seed)
            z = cz - sink + (h + sink) * prof * nz if j < nr else cz - sink
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    fs = []
    for k in range(na):
        j = (k + 1) % na
        fs.append(bm.faces.new((top, rings[0][k], rings[0][j])))
    for i in range(nr - 1):
        A, B = rings[i], rings[i + 1]
        for k in range(na):
            j = (k + 1) % na
            fs.append(bm.faces.new((A[k], B[k], B[j], A[j])))
    for f in fs:
        cen = f.calc_center_median()
        f.material_index = mi2 if noise.noise(Vector((cen.x * 0.45, cen.y * 0.45, 3.1)) + off) > 0.12 else mi
    return fs


# ----------------------------------------------------------------------------- sütun parçaları
def drum(bm, c, r, h, sides=20, mi=TAS, lobes=6, lob=0.055, rot=0.0, jag=0.0, seed=0, lip=0.04, mat=None,
         bites=(), cap_bottom=True, cap_top=True, taper=0.0, jag_dir=0.0, nz=0.012):
    """Papirüs demeti tamburu: dilimli kesit, alt/üst dudak. jag: üst kenarı kırık/eğri yapar."""
    off = Vector((seed * 4.1 + 1.0, seed * 2.3 + 6.0, 9.1))
    prof = [(0.0, 0.955), (lip, 1.0), (h - lip, 1.0 - taper), (h, 0.965 - taper)] if lip > 0 else [(0.0, 0.965), (0.04, 1.0), (h, 0.98 - taper)]
    rings = []
    allv = []
    for ri, (z, rm) in enumerate(prof):
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            rad = r * rm * (1 + lob * math.cos(lobes * a + rot)) * (1 + nz * noise.noise(Vector((math.cos(a), math.sin(a), z * 0.7)) * 2 + off))
            zz = z
            if jag and ri >= len(prof) - 2:
                s = noise.fractal(Vector((math.cos(a) * 1.1, math.sin(a) * 1.1, 0)) + off, 0.6, 2.0, 3)
                tilt = jag_dir * math.cos(a - 0.6) * 0.5
                zz = z - jag * (0.55 + s * 0.9 + tilt) * (1.0 if ri == len(prof) - 1 else 0.6)
            p = Vector((rad * math.cos(a + rot * 0.3), rad * math.sin(a + rot * 0.3), zz))
            for (cc, R) in bites:
                dd = p - Vector(cc)
                if 1e-6 < dd.length < R:
                    p = Vector(cc) + dd.normalized() * R
            ring.append(p)
        rings.append(ring)
    verts = []
    for ring in rings:
        vr = []
        for p in ring:
            q = Vector(p)
            if mat is not None:
                q = mat @ q
            vr.append(bm.verts.new(q + Vector(c)))
        verts.append(vr)
    fs = []
    for i in range(len(verts) - 1):
        A, B = verts[i], verts[i + 1]
        for k in range(sides):
            j = (k + 1) % sides
            fs.append(bm.faces.new((A[k], A[j], B[j], B[k])))
    if cap_top:
        cen = sum((v.co for v in verts[-1]), Vector()) / sides
        cv = bm.verts.new(cen)
        for k in range(sides):
            fs.append(bm.faces.new((verts[-1][k], verts[-1][(k + 1) % sides], cv)))
    if cap_bottom:
        cen = sum((v.co for v in verts[0]), Vector()) / sides
        cv = bm.verts.new(cen)
        for k in range(sides):
            fs.append(bm.faces.new((verts[0][(k + 1) % sides], verts[0][k], cv)))
    for f in fs:
        f.material_index = mi
    return fs


def kapital(bm, c, r, h=1.25, sides=16, mi=TAS, openc=False, seed=0, abakus=True):
    """Papirüs tomurcuğu (ya da açık çiçek) başlığı: bağlama bandı, nervürlü kabarık gövde, üstünde abaküs."""
    if openc:
        prof = [(0.0, 0.9), (0.06, 0.84), (0.2, 0.8), (0.38, 0.92), (0.58, 1.2), (0.8, 1.55), (1.0, 1.8)]
    else:
        prof = [(0.0, 0.9), (0.06, 0.84), (0.2, 0.8), (0.42, 1.06), (0.66, 1.16), (0.88, 0.95), (1.0, 0.6)]
    P = [(r * rm, z * h) for z, rm in prof]

    def rim(k, a, ri):
        if ri <= 1:
            return 1.0
        return 1 + 0.07 * math.cos(8 * a) * (1.0 if ri < len(P) - 1 else 0.5)
    lathe_bm(bm, P, center=c, sides=sides, mi=mi, rim_fn=rim, cap_top=True)
    if abakus:
        top = openc and 1.5 or 0.8
        w = r * (2.9 if openc else 1.6)
        rbox(bm, (c[0], c[1], c[2] + h + 0.13), (w, w, 0.26), r=0.0, mi=KOYU if seed % 2 else TAS)


def lathe_mat(bm, profile, c, sides, mi, rim_fn=None):
    return lathe_bm(bm, profile, center=c, sides=sides, mi=mi, rim_fn=rim_fn)


# ----------------------------------------------------------------------------- boyama / aşındırma
def band(o, zlo, zhi, idx, thr=-0.25, nscale=1.3, nzmax=0.65, base=STONE, xr=None, yr=None):
    """Dikey yüzlerde z aralığını (solmuş, kesik kesik) boyar."""
    for p in o.data.polygons:
        if p.material_index not in base:
            continue
        c = p.center
        if not (zlo <= c.z <= zhi) or abs(p.normal.z) > nzmax:
            continue
        if xr and not (xr[0] <= c.x <= xr[1]):
            continue
        if yr and not (yr[0] <= c.y <= yr[1]):
            continue
        if noise.noise(Vector((c.x, c.y, c.z)) * nscale + Vector((5, 9, 2))) > thr:
            p.material_index = idx


def sand_low(o, zmax, nscale=0.6, amp=0.6, idx=KUM):
    for p in o.data.polygons:
        if p.material_index in STONE:
            c = p.center
            if c.z < zmax + amp * noise.noise(Vector((c.x, c.y, 0.5)) * nscale):
                p.material_index = idx


def patches(o, idx=KOYU, nscale=0.5, thr=0.28, base=(TAS,), nzmax=0.7, zmin=-9):
    for p in o.data.polygons:
        if p.material_index in base and abs(p.normal.z) < nzmax and p.center.z > zmin:
            c = p.center
            if noise.noise(Vector((c.x, c.y, c.z)) * nscale + Vector((17, 3, 8))) > thr:
                p.material_index = idx


def bleach(o, up=0.75, nscale=0.4, bias=0.0):
    """Yalnızca belirgin yukarı bakan yüzler (normal.z > up) güneşle ağarır; gürültü yok."""
    for p in o.data.polygons:
        if p.material_index == TAS and p.normal.z > up:
            p.material_index = ACIK


def used_slots(o):
    names = set()
    for p in o.data.polygons:
        names.add(MATS[p.material_index])
    return sorted(names)


def tilt_mat(rx=0.0, ry=0.0, rz=0.0):
    return Matrix.Rotation(rz, 3, 'Z') @ Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X')


def rubble(bm, rnd, pts, mi=TAS, sub=1):
    """pts: [(x,y,z,r)] aşınmış moloz parçaları (sivri kenarlı, yassı)."""
    for i, (x, y, z, r) in enumerate(pts):
        blob(bm, (x, y, z), r, sc=(1.2, 1.0, 0.7), sub=sub, amp=0.38, freq=1.6, seed=rnd.randint(1, 99),
             mi=mi if i % 3 else KOYU, flat_bottom=0.4)


# ============================================================================= 1. SÜTUN
def sutun():
    """Kırık papirüs demeti sütunu ≈5 m: kare kaide, yuvarlak taban, üst üste tamburlar, solmuş boya bandı,
    tepesi kırık (başlık yok); yanında devrik tambur, moloz ve kum yığını."""
    reset()
    rnd = random.Random(7)
    ms = mats()
    bm = bmesh.new()
    R = 0.62
    # kaide
    rbox(bm, (0, 0, -0.1), (2.2, 2.2, 0.9), r=0.09, xs=(0,), ys=(0,), mi=KOYU, amp=0.035, seed=1,
         bites=[((1.1, -1.1, 0.35), 0.38), ((-1.1, 1.1, 0.3), 0.25)])
    # yuvarlak taban (torus benzeri halka)
    lathe_bm(bm, [(0.98, 0.35), (1.0, 0.42), (0.96, 0.55), (0.86, 0.64), (0.74, 0.7)], center=(0, 0, 0), sides=20, mi=TAS,
             rim_fn=lambda k, a, ri: 1 + 0.025 * math.sin(5 * a + ri))
    # gövde tamburları
    hs = [0.95, 0.88, 0.84, 0.86, 0.72]
    z = 0.7
    for i, h in enumerate(hs):
        last = i == len(hs) - 1
        dx, dy = rnd.uniform(-0.035, 0.035), rnd.uniform(-0.035, 0.035)
        rr = R * (1.0 + 0.035 * math.sin(i * 1.3 + 0.5)) * (1 - 0.01 * i)
        bites = []
        if i == 2:
            bites.append(((R * 0.95, -R * 0.4, h * 0.82), 0.3))  # üst kenardan yontulmuş parça
        if i == 1:
            bites.append(((-R * 0.9, R * 0.5, h * 0.2), 0.22))
        drum(bm, (dx, dy, z), rr, h, sides=24, mi=KOYU if i == 3 else TAS, rot=rnd.uniform(0, 1), jag=0.55 if last else 0.0,
             jag_dir=1.0, seed=i + 3, bites=bites, cap_bottom=(i > 0))
        z += h
    # devrik tambur (yatık) + yerde moloz
    drum(bm, (2.35, -1.25, 0.56), R * 0.97, 1.0, sides=18, mi=TAS, rot=0.4, seed=9, bites=[((0.5, 0.2, 0.9), 0.3)],
         mat=tilt_mat(math.pi / 2, 0, 0.55))
    rubble(bm, rnd, [(1.6, 0.9, 0.1, 0.34), (-1.5, -1.4, 0.05, 0.28), (0.4, -1.9, 0.0, 0.22), (-0.9, 1.6, 0.08, 0.26)], sub=1)
    rbox(bm, (-1.9, -0.3, 0.12), (0.7, 0.5, 0.36), r=0.06, mi=TAS, amp=0.03, seed=5, rot=0.7,
         bites=[((0.35, 0.25, 0.18), 0.2)])
    # kum
    dune(bm, (0, 0.1, -0.05), 2.5, 2.2, 0.55, seed=3, sink=0.4, skew=(-0.3, 0.4), na=16, nr=3)
    dune(bm, (2.35, -1.25, -0.05), 1.3, 1.0, 0.3, seed=7, sink=0.4, na=10, nr=2)
    o = _obj('sutun', bm, ms, angle=55)
    paint(o, ACIK, up=0.5, nscale=0.4, bias=0.1, base_index=TAS)
    band(o, 3.35, 3.82, FIR, thr=-0.05, nscale=1.4, base=(TAS, KOYU, ACIK))
    band(o, 3.82, 3.97, KIR, thr=-0.1, nscale=1.6, base=(TAS, KOYU, ACIK))
    patches(o, KOYU, 0.9, 0.3)
    sand_low(o, 0.35, amp=0.25)
    finish(budget=1800, lods=False)
    return o


# ============================================================================= 2. DİKİLİTAŞ
def dikilitas():
    """≈15 m dikilitaş: basamaklı kaide, ince yükselen kare gövde (aşınmış köşeler), ön/arka yüzlerde gömme
    hiyeroglif panelleri ve kartuşlar, altın piramidion, kum yığını."""
    reset()
    rnd = random.Random(11)
    ms = mats()
    bm = bmesh.new()
    # basamaklı kaide
    rbox(bm, (0, 0, -0.1), (4.6, 4.6, 1.0), r=0.1, mi=KOYU, amp=0.04, seed=2, bites=[((2.3, -2.3, 0.4), 0.5)])
    rbox(bm, (0, 0, 0.86), (3.2, 3.2, 1.0), r=0.09, mi=TAS, amp=0.03, seed=3, bites=[((-1.6, -1.6, 1.1), 0.3)])
    # gövde: z 1.35 .. 14.0 (yerel -6.3 .. 6.3 merkez 7.67)
    Hh = 12.65
    zc = 1.35 + Hh / 2
    hw = 1.12
    # gömme paneller (yerel koordinat): dış panel + iki kartuş (derin); hiyeroglif hücreleri düz dörtgen
    taper = 0.4
    cart_up = (-0.2, 0.2, 0.9, 3.9, 0.09)
    cart_lo = (-0.2, 0.2, -4.6, -0.5, 0.09)
    outer = (-0.8, 0.8, -5.1, 4.3, 0.045)
    rects = [cart_up, cart_lo, outer]
    xs, zs = [], []
    for rc in rects:
        xs += [rc[0] - 0.03, rc[0], rc[1], rc[1] + 0.03]
        zs += [rc[2] - 0.03, rc[2], rc[3], rc[3] + 0.03]
    zs += [-2.8, 2.5]
    dispf = join_disp(inset_rects(rects, axis='y', sign=-1), inset_rects(rects, axis='y', sign=1))
    shaft_bites = [((hw * 0.78, -hw * 0.8, 6.4), 0.55), ((-hw * 0.7, hw * 0.78, 2.5), 0.4),
                   ((hw * 0.78, hw * 0.4, -1.8), 0.3)]
    rbox(bm, (0, 0, zc), (2.24, 2.24, Hh), r=0.07, xs=xs, ys=(), zs=zs, taper=taper, amp=0.006, freq=0.9, seed=6,
         disp=dispf, bites=shaft_bites, mi=TAS)
    # hiyeroglif hücreleri: panel tabanında koyu dörtgenler (iki kolon)
    hz = Hh / 2
    for sgn in (-1, 1):
        for (xa, xb) in ((-0.64, -0.36), (0.36, 0.64)):
            for r_i in range(6):
                z0 = -4.7 + r_i * 1.5 + rnd.uniform(0, 0.15)
                z1 = z0 + rnd.uniform(0.7, 1.0)
                vs = []
                for (xx, zz) in ((xa, z0), (xb, z0), (xb, z1), (xa, z1)):
                    t = (zz + hz) / (2 * hz)
                    vs.append(bm.verts.new((xx * (1 - taper * t), sgn * (1.12 * (1 - taper * t) - 0.028), zc + zz)))
                f = bm.faces.new(vs if sgn < 0 else list(reversed(vs)))
                f.material_index = KOYU if rnd.random() < 0.75 else (LAC if rnd.random() < 0.5 else KIR)
    # piramidion
    top = 1.35 + Hh
    sw = 2.24 * 0.6 / 2
    pv = [bm.verts.new((sx * sw, sy * sw, top)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    ring2 = [bm.verts.new((sx * sw * 0.97, sy * sw * 0.97, top + 0.08)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    apex = bm.verts.new((0.02, -0.03, top + 1.35))
    fs = []
    for i in range(4):
        j = (i + 1) % 4
        fs.append(bm.faces.new((pv[i], pv[j], ring2[j], ring2[i])))
        fs.append(bm.faces.new((ring2[i], ring2[j], apex)))
    bmesh.ops.recalc_face_normals(bm, faces=fs)
    for f in fs:
        f.material_index = ALT
    # kum
    dune(bm, (0, 0, -0.1), 3.6, 3.3, 1.0, seed=5, sink=0.6, skew=(0.5, 0.6), na=14, nr=3)
    o = _obj('dikilitas', bm, ms, angle=55)
    paint(o, ACIK, up=0.5, nscale=0.4, bias=0.1, base_index=TAS)
    patches(o, KOYU, 0.7, 0.3)
    sand_low(o, 0.9, amp=0.5)
    _glyph_fill(o, zc, Hh)
    finish(budget=1600, lods=False)
    return o


def _glyph_fill(o, zc, Hh):
    """Gömme kolon tabanlarını (derinlik ≈ gerisinde) koyu 'taş' ile boyar, birkaç kartuşu kırmızı/lacivert solgun izle."""
    me = o.data
    for p in me.polygons:
        if abs(p.normal.y) < 0.85 or p.material_index not in STONE:
            continue
        c = p.center
        if not (2.0 < c.z < 13.5):
            continue
        # panel tabanı: gövde yüzünden içerde olan yüzler (derinlik) -> koyu
        frac = (c.z - 1.35) / Hh
        face_y = -(1.12 * (1 - 0.4 * frac))
        depth = abs(c.y) - abs(face_y)
        if abs(c.x) <= 0.3 and depth < -0.07:
            p.material_index = KOYU
            if noise.noise(Vector(c) * 0.8) > -0.15:
                p.material_index = KIR if c.z > zc else LAC


# ----------------------------------------------------------------------------- ortak yapı parçaları
def prism_xz(bm, pts, y0, y1, mi):
    """XZ düzlemindeki çokgeni y0..y1 arası kalınlaştırır (kanat, tabela)."""
    a = [bm.verts.new((x, y0, z)) for x, z in pts]
    b = [bm.verts.new((x, y1, z)) for x, z in pts]
    n = len(pts)
    fs = [bm.faces.new(a), bm.faces.new(list(reversed(b)))]
    for i in range(n):
        j = (i + 1) % n
        fs.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    bmesh.ops.recalc_face_normals(bm, faces=fs)
    for f in fs:
        f.material_index = mi
    return fs


def winged_disc(bm, cx, y, zc, sgn, R=1.0):
    """Kanatlı güneş kursu. sgn=-1: -Y yüzü (dışa -Y'ye çıkıntılı), +1: +Y yüzü. Kurs altın, kanatlar lacivert/altın."""
    th = 0.16
    drum(bm, (cx, y, zc), R, th, sides=22, mi=ALT, lobes=0, lob=0.0, lip=0.03,
         mat=tilt_mat(math.pi / 2 * (1 if sgn < 0 else -1), 0, 0))
    drum(bm, (cx, y + sgn * th, zc), R * 0.55, 0.1, sides=16, mi=KIR, lobes=0, lob=0.0, lip=0.02,
         mat=tilt_mat(math.pi / 2 * (1 if sgn < 0 else -1), 0, 0))
    for side in (-1, 1):
        for tier in range(3):
            L = 5.6 - 0.95 * tier
            zt = zc + 0.55 - 0.42 * tier
            n = 5 - (tier // 2)
            x0 = R * 0.95
            pts = [(cx + side * x0, zt), (cx + side * (x0 + L), zt + 0.18 + 0.1 * tier)]
            fl = 0.7 - 0.08 * tier
            for k in range(n, -1, -1):
                xx = x0 + L * k / n
                zt_k = zt + (0.18 + 0.1 * tier) * k / n
                pts.append((cx + side * (xx + 0.12 * L / n * 0.5), zt_k - fl * (1 - 0.3 * k / n)))
                if k > 0:
                    xm = x0 + L * (k - 0.5) / n
                    pts.append((cx + side * xm, zt_k - fl * 0.55 * (1 - 0.3 * k / n)))
            if side > 0:
                pts = list(reversed(pts))
            # saat yönü tersi (XZ görünümünde) olmayabilir; recalc normals düzeltir
            prism_xz(bm, pts, y, y + sgn * 0.12, LAC if tier % 2 == 0 else ALT)


def torch_bracket(bm, x_face, side, z, mi_b=BRZ):
    """Pilonun iç yüzüne (side = +1: sağ pilon, iç yüz -x) bronz meşale braketi + alev."""
    d = -side  # iç yöne
    x1 = x_face + d * 0.62
    rbox(bm, (x_face + d * 0.3, 0, z), (0.62, 0.22, 0.2), r=0.0, mi=mi_b)
    rbox(bm, (x_face + d * 0.12, 0, z - 0.25), (0.2, 0.2, 0.5), r=0.0, mi=mi_b)
    lathe_bm(bm, [(0.1, z - 0.02), (0.22, z + 0.22), (0.2, z + 0.34)], center=(x1, 0, 0), sides=8, mi=mi_b, cap_top=False)
    lathe_bm(bm, [(0.18, z + 0.32), (0.14, z + 0.62), (0.07, z + 0.95), (0.0, z + 1.2)], center=(x1, 0, 0), sides=8, mi=ALEV,
             cap_top=False)




# ============================================================================= 4. KAPI


# ============================================================================= 5. KOLOS






# ============================================================================= 3. TAPINAK
def emit(bm, fn, rot=None, loc=(0, 0, 0)):
    """fn(tmp_bm) ile üretilen parçayı döndürüp/taşıyıp bm'ye ekler."""
    tmp = bmesh.new()
    fn(tmp)
    m = {}
    for v in tmp.verts:
        co = Vector(v.co)
        if rot is not None:
            co = rot @ co
        m[v] = bm.verts.new(co + Vector(loc))
    for f in tmp.faces:
        nf = bm.faces.new([m[v] for v in f.verts])
        nf.material_index = f.material_index
    tmp.free()


def pcol(bm, x, y, z0, shaft_h, r=0.62, ndrum=3, cap=True, openc=False, jag=0.0, seed=0):
    """Papirüs demeti sütunu: yuvarlak taban, tamburlar, (kırıksa tepesi çentikli), başlık."""
    rnd = random.Random(seed)
    lathe_bm(bm, [(r * 1.38, z0), (r * 1.4, z0 + 0.1), (r * 1.28, z0 + 0.2), (r * 1.0, z0 + 0.28)], center=(x, y, 0), sides=16, mi=TAS,
             cap_top=False)
    base = [1.0 + 0.2 * i for i in range(ndrum)]
    tot = sum(base)
    z = z0 + 0.28
    for i in range(ndrum):
        h = shaft_h * base[i] / tot
        last = i == ndrum - 1
        drum(bm, (x + rnd.uniform(-0.03, 0.03), y + rnd.uniform(-0.03, 0.03), z), r * (1 - 0.012 * i), h, sides=16, lobes=4, lob=0.05, lip=0.0,
             mi=KOYU if (seed + i) % 4 == 3 else TAS, rot=rnd.uniform(0, 1), jag=jag if last else 0.0, jag_dir=1.0, seed=seed * 3 + i,
             cap_bottom=(i > 0) and False, cap_top=(not cap) or last and False)
        z += h
    if cap:
        kapital(bm, (x, y, z), r, h=1.1, sides=14, mi=TAS, openc=openc, seed=seed)
    return z






# ============================================================================= yüzey yardımcıları (loft / kabuk / kule)
def _hash01(a, b=0.0):
    return (math.sin(a * 12.9898 + b * 78.233) * 43758.5453) % 1.0


def loft(bm, rings, mi=TAS, cap_start=True, cap_end=True):
    """Aynı sayıda noktalı halkaları birleştirir (gövde, kol, bacak). Uçlar yelpaze ile kapanır."""
    V = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(V[0])
    fs = []
    for i in range(len(V) - 1):
        for k in range(n):
            j = (k + 1) % n
            fs.append(bm.faces.new((V[i][k], V[i][j], V[i + 1][j], V[i + 1][k])))
    for ring, flag, rev in ((V[0], cap_start, True), (V[-1], cap_end, False)):
        if flag:
            cen = bm.verts.new(sum((v.co for v in ring), Vector()) / n)
            for k in range(n):
                j = (k + 1) % n
                fs.append(bm.faces.new((ring[j], ring[k], cen) if rev else (ring[k], ring[j], cen)))
    bmesh.ops.recalc_face_normals(bm, faces=fs)
    for f in fs:
        f.material_index = mi
    return fs


def sheet(bm, g, nu, nv, mi_fn):
    """Kalınlıklı kıvrık kabuk: g(u,v) -> (dış nokta, iç nokta). mi_fn(u, v, tür) (0 dış, 1 iç, 2 kenar)."""
    O = [[None] * (nv + 1) for _ in range(nu + 1)]
    I = [[None] * (nv + 1) for _ in range(nu + 1)]
    for i in range(nu + 1):
        for j in range(nv + 1):
            o, n_ = g(i / nu, j / nv)
            O[i][j] = bm.verts.new(o)
            I[i][j] = bm.verts.new(n_)
    fs = []
    for i in range(nu):
        for j in range(nv):
            u, v = (i + 0.5) / nu, (j + 0.5) / nv
            f = bm.faces.new((O[i][j], O[i + 1][j], O[i + 1][j + 1], O[i][j + 1]))
            f.material_index = mi_fn(u, v, 0)
            fs.append(f)
            f = bm.faces.new((I[i][j], I[i][j + 1], I[i + 1][j + 1], I[i + 1][j]))
            f.material_index = mi_fn(u, v, 1)
            fs.append(f)
    for i in range(nu):
        for j in (0, nv):
            f = bm.faces.new((O[i][j], I[i][j], I[i + 1][j], O[i + 1][j]))
            f.material_index = mi_fn((i + 0.5) / nu, float(j), 2)
            fs.append(f)
    for j in range(nv):
        for i in (0, nu):
            f = bm.faces.new((O[i][j], O[i][j + 1], I[i][j + 1], I[i][j]))
            f.material_index = mi_fn(float(i), (j + 0.5) / nv, 2)
            fs.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=fs)
    return fs


def pleat_fn(nrows, seed, wear=0.38):
    """Nemes pilileri: sıra sıra altın / lacivert; bazı sıralar tamamen, bazıları kenarda taşa aşınmış (büyük bitişik alanlar)."""
    def fn(u, v, kind):
        if kind != 0:
            return TAS
        row = min(nrows - 1, int(u * nrows))
        h = _hash01(row + 0.5, seed)
        if h < wear:
            return TAS
        if v > 0.62 and h < wear + 0.22:
            return TAS
        return ALT if row % 2 == 0 else LAC
    return fn


def ering_y(y, cz, rx, rz, n=14, x0=0.0, floor=0.55):
    out = []
    for k in range(n):
        a = 2 * math.pi * k / n
        out.append(Vector((x0 + rx * math.cos(a), y, max(floor, cz + rz * math.sin(a)))))
    return out


def ering_z(z, cx, cy, rx, ry, n=12):
    return [Vector((cx + rx * math.cos(2 * math.pi * k / n), cy + ry * math.sin(2 * math.pi * k / n), z)) for k in range(n)]


def _ring(hw0, hd0, rc, gx):
    xs = sorted(x for x in gx if -hw0 + rc + 1e-4 < x < hw0 - rc - 1e-4)
    xl = [-(hw0 - rc)] + xs + [hw0 - rc]
    pts = [(x, -hd0, 'F') for x in xl]
    pts += [(hw0, -(hd0 - rc), 'R'), (hw0, hd0 - rc, 'R')]
    pts += [(x, hd0, 'B') for x in reversed(xl)]
    pts += [(-hw0, hd0 - rc, 'L'), (-hw0, -(hd0 - rc), 'L')]
    return pts


_NRM = {'F': (0, -1), 'B': (0, 1), 'R': (1, 0), 'L': (-1, 0)}


def tower(bm, c, hw0, hd0, z0, z1, batter=0.1, insets=(), joints=(), xstops=(), zextra=(), mi=TAS, rt=0.22, amp=0.025,
          seed=0, rc=0.16, cap=True):
    """Anıtsal battered gövde (tek parça): düzlem yüzler, yalnız belli belirsiz derz çizgileri, köşelerde yuvarlak
    (torus) silme ve gömme paneller. insets: (xa, xb, za, zb, derinlik, yüz) yüz: -1 ön, 1 arka, 0 ikisi.
    Dönen: (hw, hd) tepe yarı ölçüleri."""
    gx = list(xstops)
    levels = {round(z0, 4), round(z1, 4)}
    for (xa, xb, za, zb, dep, side) in insets:
        gx += [xa - 0.03, xa, xb, xb + 0.03]
        for zz in (za - 0.04, za, zb, zb + 0.04):
            if z0 <= zz <= z1:
                levels.add(round(zz, 4))
    for j in joints:
        for zz in (j - 0.03, j, j + 0.03):
            levels.add(round(zz, 4))
    for zz in zextra:
        levels.add(round(zz, 4))
    levels = sorted(levels)
    base = _ring(hw0, hd0, rc, gx)
    off = Vector((seed * 3.7 + 1.0, seed * 1.9 + 2.0, 4.4))
    rings = []
    for z in levels:
        f = 1 - batter * (z - z0) / (z1 - z0)
        gf = 0.988 if any(abs(z - j) < 1e-3 for j in joints) else 1.0
        ring = []
        for (xl, yl, tag) in base:
            dep = 0.0
            for (xa, xb, za, zb, d_, side) in insets:
                if (side == 0 and tag in 'FB') or (side == -1 and tag == 'F') or (side == 1 and tag == 'B'):
                    if xa - 1e-4 <= xl <= xb + 1e-4 and za - 1e-4 <= z <= zb + 1e-4:
                        dep = max(dep, d_)
            x = c[0] + xl * f * gf
            y = c[1] + yl * f * gf + (dep if tag == 'F' else -dep if tag == 'B' else 0.0)
            if amp:
                nx, ny = _NRM[tag]
                q = noise.fractal(Vector((x, y, z)) * 0.3 + off, 0.6, 2.0, 3) * amp
                x += nx * q
                y += ny * q
            ring.append(Vector((x, y, z)))
        rings.append(ring)
    loft(bm, rings, mi=mi, cap_start=False, cap_end=cap)
    if rt:
        for sx in (-1, 1):
            for sy in (-1, 1):
                pts, rr = [], []
                for z in (z0, (z0 + z1) / 2, z1):
                    f = 1 - batter * (z - z0) / (z1 - z0)
                    pts.append((c[0] + sx * (hw0 - rc * 0.55) * f, c[1] + sy * (hd0 - rc * 0.55) * f, z))
                    rr.append(rt * (1 - 0.1 * (z - z0) / (z1 - z0)))
                tube(bm, pts, rr, sides=8, mi=mi, cap_end=False)
    return hw0 * (1 - batter), hd0 * (1 - batter)


def cornice(bm, c, hw, hd, z, h=0.9, out=0.85, mi=TAS, rc=0.18, seed=0, xstops=()):
    """Torus silmesi + eğri kavetto (içbükey, yukarı doğru açılan) korniş."""
    spec = [(0.0, 0.0), (0.04, 0.1), (0.12, 0.16), (0.24, 0.12)]
    for k in range(1, 7):
        t = k / 6
        spec.append((0.3 + (h - 0.3) * t, 0.12 + out * (1 - math.cos(t * math.pi / 2))))
    base = _ring(1.0, 1.0, 0.0, [])
    rings = []
    for dz, do in spec:
        W, D = hw + do, hd + do
        ring = [Vector((c[0] + xl * W, c[1] + yl * D, z + dz)) for (xl, yl, tag) in _ring(1.0, 1.0, rc / max(W, 0.5), [x / W for x in xstops])]
        rings.append(ring)
    loft(bm, rings, mi=mi, cap_start=False, cap_end=True)


# ============================================================================= firavun başı (kolos, sfenks, heykel)
_ZC_KOLOS = 5.6


def pharaoh_head(bm, loc, s=1.0, N=48, M=34, wings=True, lappets=True, crack=False, seed=0, nlap=12, nwing=10, giza=False):
    """Nemesli firavun başı. Yerel uzayda orijin = baş merkezi, yüz -Y'ye bakar; s ile ölçeklenir, loc'a taşınır.
    Kaş çıkıntısı, bademsi göz çukurları ve ağır kapaklar, geniş burun köprüsü (ucu kırık), dolgun dudaklar, çene,
    kulaklar; nemes: tepede sıkı, kulak arkasından yanlara trapez kanatlar, önde iki kıvrık pili kuyruğu."""
    a, b, c = (2.9, 2.75, 4.2) if giza else (2.55, 2.75, 4.2)
    off = Vector((4.1 + seed, 2.2, 7.3))
    L = Vector(loc)

    def W(p):
        return L + Vector(p) * s

    def surf(phi, th):
        cth, sth = math.cos(th), math.sin(th)
        d = Vector((cth * math.cos(phi), cth * math.sin(phi), sth))
        wz = 1 - 0.22 * max(0.0, -sth) ** 1.2
        p = Vector((a * d.x * wz, b * d.y * (1 - 0.1 * max(0.0, -sth)), c * d.z))
        n = Vector((d.x / a, d.y / b, d.z / c)).normalized()
        X, Z = p.x, p.z
        front = max(0.0, -d.y) ** 1.5
        dl = 0.0
        kn, kt = (0.42, 0.45) if giza else (0.7, 0.75)
        dl += kn * _g(X, 0, 0.36 if giza else 0.3, Z, -0.3, 1.0) + kt * _g(X, 0, 0.5, Z, -1.15, 0.4)       # burun köprüsü, uç
        dl += 0.3 * (_g(X, 0.46, 0.22, Z, -1.15, 0.26) + _g(X, -0.46, 0.22, Z, -1.15, 0.26))
        for sx in (-1, 1):
            if giza:
                dl += 0.38 * _g(X, sx * 1.35, 1.0, Z, 1.35, 0.2)                              # düz kaş
                dl -= 0.36 * _g(X, sx * 1.35, 0.7, Z, 0.8, 0.26)
            else:
                dl += 0.5 * _g(X, sx * 1.2, 0.8, Z, 1.4, 0.24)
                dl -= 0.5 * _g(X, sx * 1.2, 0.62, Z, 0.8, 0.3)                                   # göz çukuru
            dl += 0.34 * _g(X, sx * (1.35 if giza else 1.2), 0.56 if giza else 0.52, Z, 1.02, 0.14)                                # ağır üst kapak
            dl += 0.14 * _g(X, sx * 1.2, 0.46, Z, 0.55, 0.15)                                # alt kapak
            dl += 0.4 * _g(X, sx * 1.7, 0.6, Z, -0.45, 0.5)                                  # elmacık
            dl -= 0.14 * _g(X, sx * 0.8, 0.17, Z, -1.5, 0.6)
        dl += 0.18 * _g(X, 0, 0.5, Z, 1.4, 0.2)
        kl = 0.6 if giza else 1.0
        dl += kl * (0.26 * _g(X, 0, 0.7 if giza else 0.6, Z, -1.65, 0.15) + 0.34 * _g(X, 0, 0.74 if giza else 0.66, Z, -2.12, 0.19))
        dl -= (0.06 if giza else 0.2) * _g(X, 0, 0.9, Z, -1.9, 0.08)
        dl += 0.5 * _g(X, 0, 0.7, Z, -3.0, 0.5)                                              # çene
        dl += 0.25 * (_g(X, 1.9, 0.5, Z, -2.4, 0.7) + _g(X, -1.9, 0.5, Z, -2.4, 0.7))      # çene hattı
        dl *= front * 1.4
        if not giza:
            dl += 0.3 * max(0.0, min(1.0, (Z - 1.4) / 0.55))                                 # nemes tepesi
            dl += 0.14 * _g(0, 0, 1, Z, 1.42, 0.1) * front
        # kulaklar
        dl += 0.55 * abs(d.x) ** 5 * _g(p.y, 0.2, 0.5, Z, 0.2, 0.8)
        dl -= 0.18 * abs(d.x) ** 5 * _g(p.y, 0.25, 0.2, Z, 0.2, 0.4)
        if crack and d.x > 0.35 and 2.0 < Z + _ZC_KOLOS < 9.6:
            zz = Z + _ZC_KOLOS
            yc = -0.4 + 0.85 * math.sin(zz * 0.85) - 0.12 * (zz - 5)
            dl -= 0.55 * math.exp(-((p.y - yc) / 0.3) ** 2) * min(1.0, (d.x - 0.35) * 3)
        dl += 0.06 * noise.fractal(p * 0.9 + off, 0.6, 2.0, 3)
        return p + n * dl

    pole0 = bm.verts.new(W((0, 0, -c)))
    poleN = bm.verts.new(W((0, 0, c)))
    rings, locs = [], []
    for j in range(1, M):
        v = j / M
        th = -math.pi / 2 + math.pi * (v + 0.08 * math.sin(2 * math.pi * v))
        ring, lr = [], []
        for i in range(N):
            t = i / N * 2 - 1
            phi = -math.pi / 2 + math.pi * (0.55 * t + 0.45 * t ** 3)
            p = surf(phi, th)
            lr.append(p)
            ring.append(bm.verts.new(W(p)))
        rings.append(ring)
        locs.append(lr)
    fs = []
    for k in range(N):
        kk = (k + 1) % N
        fs.append(bm.faces.new((pole0, rings[0][kk], rings[0][k])))
        fs.append(bm.faces.new((rings[-1][k], rings[-1][kk], poleN)))
    for r_i in range(len(rings) - 1):
        A, B = rings[r_i], rings[r_i + 1]
        for k in range(N):
            kk = (k + 1) % N
            fs.append(bm.faces.new((A[k], A[kk], B[kk], B[k])))
    bmesh.ops.recalc_face_normals(bm, faces=fs)
    for f in fs:
        cen = (f.calc_center_median() - L) / s
        if not giza and cen.y < -2.0 and -2.4 < cen.z < -1.55 and abs(cen.x) < 0.8 and f.normal.y < -0.3:
            f.material_index = KIR               # solmuş dudak boyası
    # kırık burun ucu
    nb = Vector((0.25, -3.75, -1.2))
    for v in bm.verts:
        d = (v.co - L) / s - nb
        if 1e-6 < d.length < 0.5 and v.co.y < L.y:
            v.co = L + (nb + d.normalized() * 0.5) * s
    # nemes kanatları: kulak arkasından yanlara açılan trapez
    if wings:
        for sd in (-1, 1):
            def gw(u, v, sd=sd):
                y = (0.55 if giza else 0.75) + 2.1 * v + 0.45 * u
                xt = a * 0.98 * math.sqrt(max(0.04, 1 - (y / b) ** 2))
                x = sd * (xt + 0.55 + 1.7 * u ** 1.2 * (0.6 + 0.4 * (1 - v)))
                z = 1.0 - 4.3 * u
                return W((x, y, z)), W((x - sd * (2.3 if giza else 0.6), y + (0.5 if giza else 0.0), z + 0.15 * u))
            sheet(bm, gw, nwing, 6, pleat_fn(nwing, seed * 7 + sd + 3, wear=0.34))
    if lappets:
        for sd in (-1, 1):
            def gl(u, v, sd=sd):
                w = (0.8 + 0.35 * u) if giza else 0.62 + 0.28 * u
                cx = sd * ((2.3 + 0.7 * u) if giza else 2.5 + 0.85 * u)
                cy = -0.1 - 1.55 * u
                vv = v * 2 - 1
                x = cx + vv * w
                y = cy + 0.34 * vv * vv
                z = 0.4 - 4.2 * u
                return W((x, y, z)), (W((x - sd * 0.9, y + 0.7, z)) if giza else W((x - sd * 0.08, y + 0.34, z)))
            sheet(bm, gl, nlap, 4, pleat_fn(nlap, seed * 5 + sd + 11, wear=0.36))


def nemes_shell(bm, loc, a=2.9, b=2.75, c=4.2, seed=0, t=0.4, n=18):
    """Gize sfenksi tarzı nemes: başı saran tek kalın kabuk. Tepede kafatasına oturur, alında yüzü çerçeveler,
    kulak hizasından aşağı yanlara trapez biçiminde açılır (yüz -Y, açık). Kanat bölgesinde altın/lacivert pili sıraları."""
    L = Vector(loc)

    def sk(z):
        q = max(0.0, 1 - (min(abs(z), c * 0.999) / c) ** 2)
        return math.sqrt(q)

    # (z, yarım genişlik, ön derinlik, arka derinlik, ön açıklık açısı)
    lv = []
    for z, phi0 in ((4.32, 0.3), (4.0, 0.3), (3.45, 0.32), (2.75, 0.42), (2.05, 0.72), (1.55, 1.0),
                    (1.0, 1.22), (0.3, 1.32), (-0.5, 1.38), (-1.3, 1.42), (-2.1, 1.45), (-2.9, 1.47)):
        if z >= 1.2:
            hw = a * sk(z) + 0.32
            hf = b * sk(z) + 0.42 + (0.25 if z < 2.4 else 0.0)
            hb = b * sk(z) + 0.32
        else:
            k = (1.2 - z) / 3.3
            hw = a + 0.42 + 2.3 * k ** 0.85
            hf = 1.6
            hb = b * 0.95 - 0.4 * k
        lv.append((z, max(hw, 0.6), max(hf, 0.6), max(hb, 0.6), phi0))
    rings = []
    for z, hw, hf, hb, phi0 in lv:
        outer, inner = [], []
        for i in range(n):
            ph = phi0 + (2 * math.pi - 2 * phi0) * i / (n - 1)
            sx, cy = math.sin(ph), -math.cos(ph)
            hd = hf if cy < 0 else hb
            outer.append(L + Vector((hw * sx, hd * cy, z)))
            inner.append(L + Vector(((hw - t) * sx, (hd - t) * cy, z - 0.02)))
        rings.append(outer + list(reversed(inner)))
    fs = loft(bm, rings, mi=TAS, cap_start=True, cap_end=True)
    for f in fs:
        cen = f.calc_center_median() - L
        if cen.z < 1.1 and abs(cen.x) > a * 0.8 and f.normal.length > 0 and abs(f.normal.x) > 0.25:
            row = int((cen.z + 3.0) / 0.5)
            h = _hash01(row + 0.5, seed)
            f.material_index = TAS if h < 0.3 else (ALT if row % 2 == 0 else LAC)
    return fs


def _g(x, x0, sx, z, z0, sz):
    return math.exp(-0.5 * (((x - x0) / sx) ** 2 + ((z - z0) / sz) ** 2))


# ============================================================================= 5. KOLOS
def kolos():
    """Çeneye kadar kuma gömülü ≈10 m firavun başı (-Y'ye bakar)."""
    reset()
    import dtmodel
    dtmodel.PREVIEW_DIR_VEC = (0.5, -1.0, 0.3)
    rnd = random.Random(5)
    ms = mats()
    bm = bmesh.new()
    zc = _ZC_KOLOS
    pharaoh_head(bm, (0, 0, zc), 1.0, N=48, M=34, wings=False, lappets=True, crack=True, seed=1, nlap=13, nwing=11, giza=True)
    nemes_shell(bm, (0, 0, zc), seed=1)
    # sahte sakal (hafif kıvrık, çeneden aşağı genişler)
    loft(bm, [ering_z(3.0, 0, -2.38, 0.3, 0.26), ering_z(2.4, 0, -2.5, 0.34, 0.3), ering_z(1.8, 0, -2.6, 0.4, 0.34)], mi=TAS)
    # uraeus
    blob(bm, (0, -2.78, zc + 1.62), 0.4, sc=(0.38, 0.4, 1.0), sub=1, amp=0.1, freq=1.0, seed=2, mi=ACIK)
    blob(bm, (0, -2.84, zc + 2.05), 0.3, sc=(1.0, 0.7, 0.9), sub=1, amp=0.1, freq=1.0, seed=3, mi=ACIK)
    # kırık parçalar
    rbox(bm, (5.3, -4.2, 0.45), (2.6, 1.9, 1.3), r=0.25, xs=(0,), mi=TAS, amp=0.06, seed=9, rot=0.6,
         bites=[((6.2, -3.7, 1.1), 0.6), ((4.3, -4.7, 0.3), 0.4)])
    def gfrag(u, v):
        x = -4.6 + (v * 2 - 1) * 0.55
        y = -3.6 + 0.3 * (v * 2 - 1) ** 2
        z = 1.9 - 2.6 * u
        return Vector((x, y, z)), Vector((x, y + 0.3, z))
    sheet(bm, gfrag, 5, 3, pleat_fn(5, 4, wear=0.2))
    dune(bm, (0, 0.6, -0.2), 7.2, 6.8, 2.6, seed=4, sink=1.0, nr=5, na=22, skew=(0.5, 0.0))
    dune(bm, (5.3, -4.2, -0.2), 3.0, 2.4, 0.7, seed=6, sink=0.8, nr=2, na=10)
    dune(bm, (-4.6, -3.6, -0.2), 2.4, 2.0, 0.55, seed=7, sink=0.8, nr=2, na=10)
    o = _obj('kolos', bm, ms, angle=50)
    bleach(o)
    sand_low(o, 2.0, nscale=0.15, amp=0.3)
    finish(budget=6000, lods=False)
    return o


# ============================================================================= 4. KAPI
def sphinx(bm, sx, seed=0, rnd=None):
    """Yatan sfenks ≈7 m x 4 m (pençeler -Y'ye): loft aslan gövdesi (kalça, kıvrık sırt, göğüs), uzanmış ön bacaklar,
    nemesli yüzlü baş, kuyruk."""
    rbox(bm, (sx, 0.0, 0.0), (4.4, 9.6, 0.9), r=0.12, xs=(0,), ys=(-2.0, 2.0), mi=KOYU, amp=0.035, seed=seed + 20,
         bites=[((sx + 2.2, 4.8, 0.4), 0.6), ((sx - 2.2, -4.8, 0.35), 0.5)])
    secs = [(3.9, 1.35, 0.3, 0.35), (3.5, 1.7, 0.85, 0.85), (2.7, 2.0, 1.2, 1.2), (1.6, 1.95, 1.05, 1.05), (0.4, 1.95, 0.95, 1.0),
            (-0.7, 2.15, 1.0, 1.2), (-1.5, 2.35, 0.95, 1.3), (-2.0, 2.45, 0.75, 1.2)]
    rings = [ering_y(y, cz, rx, rz, n=14, x0=sx) for (y, cz, rx, rz) in secs]
    loft(bm, rings, mi=TAS)
    for sd in (-1, 1):
        blob(bm, (sx + sd * 1.0, 2.6, 1.45), 1.0, sc=(0.6, 1.3, 0.95), sub=1, amp=0.1, freq=1.0, seed=seed + 5 + sd, mi=TAS)
        tube(bm, [(sx + sd * 0.62, -1.0, 2.0), (sx + sd * 0.62, -2.5, 1.3), (sx + sd * 0.62, -4.0, 1.02)], [0.6, 0.48, 0.42],
             sides=8, mi=TAS, cap_end=False)
        blob(bm, (sx + sd * 0.62, -4.2, 0.9), 0.6, sc=(0.78, 1.25, 0.6), sub=1, amp=0.08, freq=1.0, seed=seed + 9 + sd, mi=TAS)
    pharaoh_head(bm, (sx, -1.85, 3.75), 0.3, N=26, M=20, wings=False, lappets=True, seed=seed + 2, nlap=8)
    tube(bm, [(sx + 0.8, 3.9, 1.0), (sx + 1.6, 3.4, 0.7), (sx + 1.3, 2.2, 0.5)], [0.2, 0.17, 0.15], sides=6, mi=TAS)


def kapi():
    """Tren altından geçen anıtsal kapı: x = ±11.6'da iki tek parça battered pilon, aralarında z ≥ 10.94'ten başlayan lento,
    iki yüzde kanatlı güneş kursu, iç yüzlerde meşale, dışarıda büyük sfenksler."""
    reset()
    ms = mats()
    bm = bmesh.new()
    Z0, Z1 = -0.6, 13.2
    for side in (-1, 1):
        cx = side * 11.6
        insets = [(-0.9, 0.9, 4.4, 9.4, 0.16, 0), (-1.35, 1.35, 3.2, 10.6, 0.08, 0)]
        hw, hd = tower(bm, (cx, 0), 2.2, 2.2, Z0, Z1, batter=0.1, insets=insets, joints=(2.6, 5.2, 7.8, 10.9), seed=side + 3, rt=0.22)
        cornice(bm, (cx, 0), hw, hd, Z1, h=0.95, out=0.8, seed=side)
        torch_bracket(bm, cx - side * (2.2 * (1 - 0.1 * 4.8 / 13.8)), side, 4.4)
        dune(bm, (cx + side * 0.6, -2.2 * side, -0.1), 2.7, 3.0, 1.0, seed=3 + side, sink=0.7, na=12, nr=3, skew=(side * 0.8, -0.6))
        dune(bm, (cx + side * 2.6, 2.4, -0.1), 2.6, 2.2, 0.7, seed=9 + side, sink=0.6, na=10, nr=2)
        sphinx(bm, side * 17.5, seed=40 + side)
        dune(bm, (side * 19.5, 5.5, -0.1), 3.4, 3.0, 0.9, seed=15 + side, sink=0.6, na=10, nr=3)
    L0, L1 = 10.95, 13.3
    tower(bm, (0, 0), 11.0, 1.9, L0, L1, batter=0.0, xstops=(-6.0, -3.0, 0.0, 3.0, 6.0), zextra=(12.1,), seed=9, rt=0.0, rc=0.14)
    cornice(bm, (0, 0), 11.0, 1.9, L1, h=0.75, out=0.55, xstops=(-6.0, -3.0, 0.0, 3.0, 6.0))
    winged_disc(bm, 0.0, -1.92, 12.1, -1, R=1.05)
    winged_disc(bm, 0.0, 1.92, 12.1, 1, R=1.05)
    o = _obj('kapi', bm, ms, angle=50)
    bleach(o)
    # panel tabanı: solmuş boya yalnız derin gömmelerin içinde
    for p in o.data.polygons:
        c = p.center
        if p.material_index in STONE and abs(p.normal.y) > 0.9 and 3.2 < c.z < 10.6 and abs(abs(c.x) - 11.6) < 1.4:
            surf = 2.2 * (1 - 0.1 * (c.z + 0.6) / 13.8)
            dep = surf - abs(c.y)
            if dep > 0.12 and abs(abs(c.x) - 11.6) < 0.95:
                row = int((c.z - 4.4) / 0.8)
                h = _hash01(row + 0.5, 3.0 if c.x > 0 else 7.0)
                p.material_index = KOYU if h < 0.35 else (LAC, KIR, FIR)[row % 3]
    sand_low(o, 0.8, nscale=0.2, amp=0.5)
    bad = [v.co for v in o.data.vertices if abs(v.co.x) < 8.5 and v.co.z < 10.0]
    low = min((v.co.z for v in o.data.vertices if abs(v.co.x) < 8.5), default=99)
    if bad or low < 10.9:
        print(f'[model] UYARI: kapi koridor ihlali: {len(bad)} köşe, lento altı {low:.2f}')
    finish(budget=9000, lods=False)
    return o


# ============================================================================= 3. TAPINAK (yeni)
def statue_local(bm, seed):
    """Oturan kolos (yerel: orijin zemin ortası, -Y'ye bakar): tahtta, geniş omuzlu loft gövde, dizlerinde elleri,
    nemesli yüzlü baş."""
    rbox(bm, (0, 1.0, 1.15), (3.0, 2.8, 2.3), r=0.2, xs=(0,), mi=KOYU, amp=0.04, seed=seed,
         bites=[((1.5, -0.3, 2.2), 0.45)])
    rbox(bm, (0, 2.3, 2.6), (2.6, 0.6, 4.4), r=0.15, mi=KOYU, amp=0.03, seed=seed + 1)
    for sd in (-1, 1):
        tube(bm, [(sd * 0.58, 1.0, 3.0), (sd * 0.58, 0.0, 3.1), (sd * 0.6, -1.0, 3.0)], [0.5, 0.46, 0.42], sides=7, mi=TAS, cap_end=False)
        tube(bm, [(sd * 0.6, -1.0, 3.0), (sd * 0.62, -1.25, 2.0), (sd * 0.62, -1.3, 0.9)], [0.42, 0.36, 0.33], sides=7, mi=TAS, cap_end=False)
        rbox(bm, (sd * 0.62, -1.6, 0.4), (0.7, 1.0, 0.45), r=0.08, mi=KOYU)
        tube(bm, [(sd * 1.1, 1.0, 5.2), (sd * 1.25, 0.9, 4.3), (sd * 1.0, 0.3, 3.6), (sd * 0.72, -0.35, 3.5)], [0.34, 0.3, 0.27, 0.25],
             sides=7, mi=TAS, cap_end=False)
        blob(bm, (sd * 0.7, -0.5, 3.45), 0.34, sc=(0.8, 1.3, 0.55), sub=1, amp=0.08, freq=1.0, seed=seed + 3 + sd, mi=TAS)
    ys = 1.0
    loft(bm, [ering_z(3.2, 0, ys, 0.85, 0.55), ering_z(4.0, 0, ys, 0.9, 0.56), ering_z(4.9, 0, ys, 1.12, 0.6),
              ering_z(5.5, 0, ys, 0.85, 0.5), ering_z(5.85, 0, ys, 0.4, 0.4)], mi=TAS)
    pharaoh_head(bm, (0, ys, 6.8), 0.3, N=22, M=16, wings=False, lappets=True, seed=seed, nlap=7)
    loft(bm, [ering_z(5.5, 0, ys - 1.0, 0.12, 0.1, n=8), ering_z(4.7, 0, ys - 1.1, 0.16, 0.12, n=8)], mi=KOYU)


def tapinak():
    """Kuma yarı gömülü tapınak ≈22×15 m (ön -Y): basamaklı kaide, battered naos (köşe torus silmeli, kavetto korniş),
    6 sütunlu revak (yayvan papirüs başlıkları), solmuş fiyuz, ışık sızan kapı, iki oturan kolos, kumullar."""
    reset()
    import dtmodel
    dtmodel.PREVIEW_DIR_VEC = (-0.45, -1.0, 0.45)
    rnd = random.Random(33)
    ms = mats()
    bm = bmesh.new()
    rbox(bm, (0, 0, -0.1), (22.0, 15.0, 1.4), r=0.14, xs=(-5.5, 0.0, 5.5), ys=(-2.5, 2.5), mi=KOYU, amp=0.07, freq=0.4, seed=1,
         bites=[((11.0, -7.5, 0.5), 0.9), ((-11.0, -7.5, 0.4), 0.7)])
    rbox(bm, (0, 0.4, 0.85), (20.4, 13.4, 0.5), r=0.12, xs=(-5.0, 0.0, 5.0), ys=(-2.0, 2.0), mi=TAS, amp=0.05, freq=0.4, seed=2,
         bites=[((10.2, -6.3, 1.0), 0.7)])
    rbox(bm, (0, -6.85, 0.83), (7.5, 1.3, 0.46), r=0.1, xs=(0.0,), mi=ACIK, amp=0.04, seed=3)
    # naos: tek parça battered kule + kapı girintisi + torus köşeler
    Z0, ZT = 1.1, 8.6
    door = (-1.15, 1.15, Z0, 5.0, 0.9, -1)
    hw, hd = tower(bm, (0, 2.4), 6.7, 3.7, Z0, ZT, batter=0.1, insets=[door], joints=(2.8, 4.5, 6.2), seed=5, rt=0.26, xstops=(-4.0, 4.0))
    cornice(bm, (0, 2.4), hw, hd, ZT, h=1.0, out=0.9, xstops=(-4.0, 4.0))
    prism_xz(bm, [(-0.95, 1.2), (0.95, 1.2), (0.95, 4.6), (-0.95, 4.6)], -0.52, -0.46, ISIK)
    # revak sütunları
    cols = [(-7.5, 'fallen'), (-4.5, 'ok'), (-1.5, 'ok'), (1.5, 'ok'), (4.5, 'broken'), (7.5, 'stump')]
    zt = 1.1
    for i, (cx, kind) in enumerate(cols):
        if kind == 'ok':
            pcol(bm, cx, -3.3, zt, 4.2, openc=True, seed=i + 1)
        elif kind == 'broken':
            pcol(bm, cx, -3.3, zt, 2.4, cap=False, jag=0.7, seed=i + 1, ndrum=2)
        elif kind == 'stump':
            pcol(bm, cx, -3.3, zt, 0.9, cap=False, jag=0.5, seed=i + 1, ndrum=1)
        else:
            pcol(bm, cx, -3.3, zt, 0.7, cap=False, jag=0.45, seed=i + 1, ndrum=1)
    yaw = 0.5
    u = Vector((math.sin(yaw), -math.cos(yaw), 0))
    start = Vector((-7.5, -3.3, 0.0)) + u * 0.8
    zlay = 1.1 + 0.62
    pos = 0.0
    for j, hh in enumerate((1.45, 1.3, 1.2)):
        ctr = start + u * (pos + rnd.uniform(0.0, 0.12)) + Vector((0, 0, zlay))
        drum(bm, tuple(ctr), 0.62, hh, sides=16, lobes=4, lob=0.05, lip=0.0, mi=TAS if j else KOYU, seed=70 + j,
             mat=tilt_mat(math.pi / 2, 0, yaw), cap_bottom=True, cap_top=True,
             bites=[((0.0, 0.4, hh * 0.6), 0.3)] if j == 1 else ())
        pos += hh + 0.1
    ctr = start + u * (pos + 0.7) + Vector((0, 0, zlay + 0.15))
    emit(bm, lambda t: kapital(t, (0, 0, 0), 0.62, h=1.1, sides=14, mi=TAS, openc=True, seed=9),
         rot=tilt_mat(math.pi / 2, 0, yaw + 0.3), loc=tuple(ctr))
    # kiriş + çatı (yalnız sağlam sütunlarda), kavetto kenar
    AZ0 = 1.1 + 0.28 + 4.2 + 1.1 + 0.26
    rbox(bm, (-1.5, -3.3, AZ0 + 0.48), (8.6, 1.6, 0.96), r=0.1, xs=(-4.0, -1.5, 1.0), mi=TAS, amp=0.03, seed=80,
         bites=[((2.8, -4.1, AZ0 + 0.7), 0.5)])
    cornice(bm, (-1.5, -2.8), 4.7, 1.5, AZ0 + 0.96, h=0.6, out=0.5, xstops=(-3.0, 0.0, 3.0))
    rbox(bm, (7.3, -5.0, 1.75), (3.6, 1.5, 0.95), r=0.1, mi=TAS, amp=0.04, seed=83, rot=0.45, xs=(0.0,),
         bites=[((8.6, -4.6, 2.0), 0.5)])
    # kolos heykeller (ölçek 0.78, plinth üstünde)
    for sx, sd in ((-3.6, 90), (3.6, 95)):
        rbox(bm, (sx, -5.3, 0.85), (3.4, 4.3, 0.5), r=0.08, mi=KOYU, amp=0.03, seed=sd + 9, xs=(0.0,))
        emit(bm, lambda t, sd=sd: statue_local(t, sd), rot=Matrix.Scale(0.78, 3), loc=(sx, -5.3 - 0.4, 1.1))
    dune(bm, (-8.0, 5.2, -0.3), 7.5, 7.0, 4.6, seed=1, sink=1.0, nr=5, na=20, skew=(1.0, -0.5), power=1.3)
    dune(bm, (3.0, -8.4, -0.3), 5.5, 3.0, 1.3, seed=2, sink=0.8, nr=3, na=14, skew=(1.0, 0.3))
    dune(bm, (-9.8, -7.3, -0.3), 3.2, 2.6, 1.0, seed=3, sink=0.8, nr=2, na=12)
    dune(bm, (12.0, 0.5, -0.3), 3.4, 6.0, 1.3, seed=4, sink=0.8, nr=3, na=12)
    o = _obj('tapinak', bm, ms, angle=50)
    bleach(o)
    # kapı içi koyu
    for p in o.data.polygons:
        c = p.center
        if abs(c.x) < 1.3 and -1.3 < c.y < -0.3 and 1.1 < c.z < 5.2 and p.material_index in STONE:
            p.material_index = KOYU
    # fiyuz: naos üst bandı (satır satır, bitişik) ve sütun/kiriş boyası
    for p in o.data.polygons:
        c = p.center
        if p.material_index in STONE and p.normal.y < -0.8 and 7.0 < c.z < 8.5 and c.y < -0.9 and abs(c.x) < 5.2:
            row = int((c.z - 7.0) / 0.5)
            hh = _hash01(row + 0.5, 2.0 + int((c.x + 6) / 2.4))
            if hh > 0.4:
                p.material_index = (LAC, KIR, FIR)[row % 3]
        if p.material_index in STONE and p.normal.y < -0.8 and AZ0 + 0.05 < c.z < AZ0 + 0.9 and -4.3 < c.y < -2.6 and -6.2 < c.x < 3.2:
            hh = _hash01(int((c.x + 7) / 1.5) + 0.5, 5.0)
            if hh > 0.35:
                p.material_index = FIR
    sand_low(o, 0.9, nscale=0.15, amp=0.4)
    finish(budget=10000, lods=False)
    return o

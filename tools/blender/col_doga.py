"""Çöl Mirajı biyomu doğa modelleri (models/col_*.py ince sarmalayıcılarıdır).

Kumul (hilal), rüzgâr oyuğu kızıl kaya, vaha (gölet + hurma + çadır), uzak piramitler, uzak kadim şehir
silueti ve uzak kum sırtları. Renkler col_ortak.PAL paletinden gelir; materyal adı = oyunun okuduğu yuva adı.

Birim metre, Blender Z yukarı (oyunda Blender -Y yönü three +Z olur). Orijin zeminde, dipler 0'ın altına iner.
Rüzgâr +Y'den -Y'ye eser: rüzgâr yüzü +Y'dedir (yumuşak), kayma yüzü (dik, kum_koyu) -Y'de, yani raya/kameraya bakar.
"""
import math
import os
import random

import bmesh
from mathutils import Vector, noise

from col_ortak import PAL, M, _obj, blob, tube, lathe_bm, paint, fbm, curve_pts  # noqa: F401
from dtmodel import finish, reset


def _sm(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def _grid(bm, V, mi_fn):
    """V[j][i] köşe ağını (j: satır, i: sütun) dörtgenlere çevirir; yüzler +Z'ye bakar (x sağ, y ileri)."""
    for j in range(len(V) - 1):
        for i in range(len(V[j]) - 1):
            f = bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
            f.material_index = mi_fn(j, i)


def _wind_prof(t):
    """Rüzgâr yüzü: tepeden eteğe yumuşak dışbükey iniş (tepede hafif eğim = keskin sırt)."""
    return (1 - _sm(t)) * 0.92 + 0.08 * (1 - t)


# ----------------------------------------------------------------------------- hilal kumul
def kumul(seed=7):
    """Birim hilal kumul (x,y ∈ [-0.5,0.5], z 0..1). Satırlar sırtı izler: sırt çizgisi tam keskin kalır."""
    reset()
    m_k, m_kk = M('kum', 0.95), M('kum_koyu', 0.95)
    bm = bmesh.new()
    NC = 32
    qs = [0.0, 0.26, 0.5, 0.7, 0.86, 1.0]        # kayma yüzü: etekten sırta
    ts = [0.1, 0.22, 0.36, 0.52, 0.66, 0.8, 0.92, 1.0]   # rüzgâr yüzü: sırttan etek
    V = []
    cols = []
    for i in range(NC + 1):
        x = -0.5 + i / NC
        u = 2 * x
        hn = max(0.0, 1 - abs(u) ** 4.0) ** 0.6
        n1 = fbm((x * 3.1 + seed, 2.7, 0.0), 1.0, 3)
        hc = hn * (1 + 0.06 * n1)
        yc = 0.0 - 1.6 * x * x + 0.03 * n1
        ls = 0.06 + 0.2 * hn
        lw = 0.5 - yc
        cols.append((x, hn, hc, yc, ls, lw))
    rows = len(qs) + len(ts) - 1 + 1
    V = [[None] * (NC + 1) for _ in range(len(qs) + len(ts))]
    for i, (x, hn, hc, yc, ls, lw) in enumerate(cols):
        r = 0
        for q in qs:
            y = yc - ls * (1 - q)
            h = hc * q ** 1.5
            V[r][i] = (x, y, h, 0 < r < len(qs) - 1)
            r += 1
        for t in ts:
            y = yc + lw * t
            h = hc * _wind_prof(t)
            V[r][i] = (x, y, h, t < 1.0)
            r += 1
    for j in range(len(V)):
        for i in range(NC + 1):
            x, y, h, bump = V[j][i]
            if bump:
                h += 0.014 * fbm((x * 9 + seed, y * 9, 3.3), 1.0, 2) * cols[i][1]
            z = -0.03 + 1.03 * min(max(h, 0.0), 0.985)
            V[j][i] = bm.verts.new((x, y, z))
    _grid(bm, V, lambda j, i: 1 if j < len(qs) - 1 else 0)
    o = _obj('kumul', bm, [m_k, m_kk], angle=40)
    if os.environ.get('KUMUL_PREVIEW'):
        o.scale = (18, 12, 4)
    finish(budget=900, lods=False)


# ----------------------------------------------------------------------------- rüzgâr oyuğu kaya
def _lerp_prof(pts, z):
    if z <= pts[0][0]:
        return pts[0][1]
    for (z0, v0), (z1, v1) in zip(pts, pts[1:]):
        if z <= z1:
            return v0 + (v1 - v0) * _sm((z - z0) / (z1 - z0))
    return pts[-1][1]


def kaya_cikinti(seed=4):
    """Tek parça, ≈7 m geniş 5 m yüksek rüzgâr oyuğu kumtaşı kütle: dipte dar bel (rüzgâr oyuğu), geniş başlık,
    yatay kat oluk/çıkıntıları (oluklar kaya_koyu), dikey çatlaklar, düşmüş bloklar, kum yığını."""
    reset()
    m = [M('kaya', 0.95), M('kaya_koyu', 0.95), M('kum', 0.95)]
    bm = bmesh.new()
    NS, NR = 26, 32
    rx, ry = 3.0, 2.1
    zbot, ztop = -0.6, 5.0
    prof = [(-0.6, 1.12), (0.2, 1.0), (0.7, 0.72), (1.2, 0.56), (1.7, 0.66), (2.5, 0.84), (3.3, 0.9), (3.7, 1.0),
            (4.3, 1.02), (4.8, 0.7), (5.0, 0.4)]
    cracks = {3: 1.3, 10: 2.0, 17: 1.1, 22: 2.4}      # köşe: çatlağın başladığı z
    rings = []
    groove = []
    for r in range(NR):
        z = zbot + (ztop - zbot) * r / (NR - 1)
        ring = []
        gz = 0.0
        for k in range(NS):
            a = 2 * math.pi * k / NS
            ca, sa = math.cos(a), math.sin(a)
            R = rx * ry / math.sqrt((ry * ca) ** 2 + (rx * sa) ** 2)
            n = fbm((ca * 1.4 + seed, sa * 1.4, z * 0.3), 1.0, 3)
            n2 = fbm((ca * 3.3, sa * 3.3 + seed, z * 0.8), 1.0, 2)
            ph = z * 8.0 + 2.0 * fbm((ca + 3, sa + 1, z * 0.2), 1.0, 2)
            g = max(0.0, math.sin(ph) - 0.35) / 0.65          # oluk
            gz = max(gz, g)
            rr = R * _lerp_prof(prof, z) * (1 + 0.16 * n + 0.05 * n2) * (1 - 0.07 * g)
            if k in cracks and z > cracks[k]:
                rr *= 0.84
            zz = z + 0.1 * n
            ring.append(bm.verts.new((rr * ca + 0.12 * math.sin(z), rr * sa, zz)))
        rings.append(ring)
        groove.append(gz)
    for r in range(NR - 1):
        A, B = rings[r], rings[r + 1]
        for k in range(NS):
            j = (k + 1) % NS
            f = bm.faces.new((A[k], A[j], B[j], B[k]))
            dark = (k in cracks and A[k].co.z > cracks[k]) or (j in cracks and A[j].co.z > cracks[j])
            f.material_index = 1 if (dark or groove[r] > 0.55) else 0
    top = rings[-1]
    c = bm.verts.new((0.1, 0, ztop + 0.18))
    for k in range(NS):
        bm.faces.new((top[k], top[(k + 1) % NS], c))
    blob(bm, (3.7, -1.5, 0.45), 0.9, sc=(1.0, 0.85, 0.75), sub=1, amp=0.25, freq=1.1, seed=seed + 1, mi=0, flat_bottom=0.3)
    blob(bm, (-3.5, -1.8, 0.25), 0.62, sc=(1.1, 0.9, 0.7), sub=1, amp=0.25, freq=1.2, seed=seed + 2, mi=1, flat_bottom=0.3)
    blob(bm, (1.6, -3.1, 0.2), 0.45, sc=(1.0, 1.0, 0.7), sub=1, amp=0.25, freq=1.3, seed=seed + 3, mi=0, flat_bottom=0.3)
    blob(bm, (-0.2, 2.5, 0.0), 2.4, sc=(1.9, 1.0, 0.34), sub=2, amp=0.18, freq=0.9, seed=seed + 4, mi=2, flat_bottom=0.1)
    o = _obj('kaya_cikinti', bm, m, angle=60)
    for p in o.data.polygons:
        if p.material_index == 0 and p.normal.z < -0.3:
            p.material_index = 1
    paint(o, 2, up=0.9, nscale=0.5)
    finish(budget=2400, lods=False)


# ----------------------------------------------------------------------------- vaha
def _frond(bm, base, yaw, L, el0, droop, mi_leaf, mi_rach, lmax=0.75, dead=False, S=14):
    """Tüysü hurma yaprağı: kavisli sap + iki yanda yaprakçıklar."""
    d = Vector((math.cos(yaw), math.sin(yaw), 0))
    sd = Vector((-math.sin(yaw), math.cos(yaw), 0))
    up = Vector((0, 0, 1))
    ds = L / S
    p = Vector(base)
    rach = [p.copy()]
    dirs = []
    for s in range(S):
        el = el0 - droop * (s / S) ** 1.4
        v = d * math.cos(el) + up * math.sin(el)
        dirs.append(v)
        p = p + v * ds
        rach.append(p.copy())
    prev = None
    for s, q in enumerate(rach):
        w = 0.035 * (1 - s / S) + 0.012
        a = bm.verts.new(q - sd * w)
        b = bm.verts.new(q + sd * w)
        if prev:
            f = bm.faces.new((prev[0], prev[1], b, a))
            f.material_index = mi_rach
        prev = (a, b)
    for s in range(3, S + 1):
        t = s / S
        b0p = rach[s]
        fwd = dirs[min(s, S - 1)]
        lp = lmax * math.sin(math.pi * (0.05 + 0.9 * t)) ** 0.6 * (0.8 if dead else 1.0)
        wp = 0.15 * lp
        for sgn in (-1, 1):
            zc = (-0.55 - 0.3 * t) if dead else (0.25 - 0.5 * t)
            out = (sd * sgn * 0.8 + fwd * 0.45 + up * zc).normalized()
            tip = b0p + out * lp
            mid = b0p + out * lp * 0.45
            v0 = bm.verts.new(b0p)
            lw = bm.verts.new(mid + fwd * wp * 0.6)
            tv = bm.verts.new(tip)
            rw = bm.verts.new(mid - fwd * wp * 0.4)
            f = bm.faces.new((v0, lw, tv, rw) if sgn > 0 else (v0, rw, tv, lw))
            f.material_index = mi_leaf


def _palm(bm, base, H, lean, seed):
    rnd = random.Random(seed)
    n = 28
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append(Vector((base[0] + lean[0] * t ** 1.7 + 0.18 * math.sin(t * 5 + seed),
                           base[1] + lean[1] * t ** 1.7 + 0.15 * math.sin(t * 4 + seed * 2),
                           base[2] + H * t)))
    radii = []
    for i, p in enumerate(pts):
        t = i / n
        r = 0.27 - 0.07 * t + 0.2 * math.exp(-(p.z - base[2]) / 0.6)
        if t > 0.94:
            r += 0.08
        radii.append(r)

    def rfn(i, a, p):
        k = 1.0 if i < 2 else 0.1 + 0.9 * min(1.0, i / 4)
        return 1.0 + 0.10 * k * math.cos(6 * a + math.pi * i) + 0.03 * math.sin(a * 3 + i)

    tube(bm, pts, radii, sides=12, mi=4, rfn=rfn)
    top = pts[-1] + Vector((0, 0, 0.12))
    sc = 0.8 + 0.2 * H / 8
    for k in range(12):
        yaw = k * 2.39996 + seed
        if k < 3:
            el0, L, dr = 1.25, 2.6 * sc, 0.6
        elif k < 7:
            el0, L, dr = 0.85, 3.5 * sc, 1.5
        else:
            el0, L, dr = 0.4, 3.9 * sc, 1.9
        _frond(bm, top, yaw + rnd.uniform(-0.1, 0.1), L * rnd.uniform(0.92, 1.08), el0, dr, 5, 4, lmax=0.75 * sc)
    for k in range(3):
        yaw = rnd.uniform(0, 6.28)
        _frond(bm, top - Vector((0, 0, 0.35)), yaw, 3.0 * sc, -0.1, 1.3, 6, 6, lmax=0.6 * sc, dead=True, S=10)
    for k in range(2):
        yaw = rnd.uniform(0, 6.28)
        d = Vector((math.cos(yaw), math.sin(yaw), 0))
        a0 = top + Vector((0, 0, -0.4)) + d * 0.3
        sp = curve_pts(a0, a0 + d * 0.5 - Vector((0, 0, 1.1)), bow=(0, 0, 0.0), n=3)
        tube(bm, sp, [0.035, 0.035, 0.03, 0.025], sides=5, mi=4)
        for q in range(7):
            f = 0.35 + 0.65 * q / 6
            pos = sp[0].lerp(sp[-1], f) + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 0.3))) * 0.1
            blob(bm, pos, 0.085, sc=(0.8, 0.8, 1.25), sub=1, amp=0.1, seed=seed * 10 + q, mi=7)


def _reed_tuft(bm, c, n, hmin, hmax, rnd, away):
    for b in range(n):
        p0 = Vector((c[0] + rnd.uniform(-0.35, 0.35), c[1] + rnd.uniform(-0.35, 0.35), c[2]))
        h = rnd.uniform(hmin, hmax)
        lean = (away * rnd.uniform(0.15, 0.5) + Vector((rnd.uniform(-0.2, 0.2), rnd.uniform(-0.2, 0.2), 0)))
        lean.z = 0
        p1 = p0 + Vector((0, 0, h * 0.55)) + lean * 0.35 * h
        p2 = p1 + Vector((0, 0, h * 0.4)) + lean * 0.9 * h
        side = Vector((-lean.y, lean.x, 0))
        if side.length < 1e-4:
            side = Vector((1, 0, 0))
        side = side.normalized()
        w0, w1 = 0.05, 0.035
        a = bm.verts.new(p0 - side * w0)
        bb = bm.verts.new(p0 + side * w0)
        c0 = bm.verts.new(p1 + side * w1)
        d0 = bm.verts.new(p1 - side * w1)
        t = bm.verts.new(p2)
        f = bm.faces.new((a, bb, c0, d0))
        f.material_index = 8
        f = bm.faces.new((d0, c0, t))
        f.material_index = 8


def vaha(seed=5):
    """≈20 × 14 m vaha: gölet + çamurlu kıyı, 4 hurma, kamışlar, +Y'de bedevi çadırı."""
    reset()
    rnd = random.Random(seed)
    names = ['su', 'su_derin', 'kum', 'kum_koyu', 'palmiye_govde', 'palmiye_yaprak', 'palmiye_kuru', 'hurma',
             'cali', 'cadir', 'cadir_serit']
    mats = [M(n, 0.4 if n.startswith('su') else 0.9) for n in names]
    bm = bmesh.new()
    AX, AY = 6.4, 4.0
    NS = 36

    def P(a, s, z):
        ca, sa = math.cos(a), math.sin(a)
        n = 0.1 * fbm((ca * 1.2 + seed, sa * 1.2, 0.7), 1.0, 3)
        return (AX * s * ca * (1 + n), AY * s * sa * (1 + n), z)

    def ring(s, z):
        return [bm.verts.new(P(2 * math.pi * k / NS, s, z)) for k in range(NS)]

    # su: merkez noktası + halkalar; derin renk merkezde, gürültülü sınırla
    cen = bm.verts.new((0, 0, 0.05))
    wr = [ring(s, 0.05) for s in (0.35, 0.6, 0.8, 1.04)]
    for k in range(NS):
        f = bm.faces.new((cen, wr[0][k], wr[0][(k + 1) % NS]))
        f.material_index = 1
    for r, s_mid in ((0, 0.475), (1, 0.7), (2, 0.92)):
        for k in range(NS):
            j = (k + 1) % NS
            f = bm.faces.new((wr[r][k], wr[r + 1][k], wr[r + 1][j], wr[r][j]))
            n = fbm((math.cos(k * 0.17) * 2 + seed, math.sin(k * 0.17) * 2, 1.0), 1.0, 2)
            f.material_index = 1 if s_mid + 0.12 * n < 0.78 else 0
    # kıyı: ıslak çamur → kum
    bank = [(0.96, -0.06, 3), (1.06, 0.10, 3), (1.22, 0.15, 3), (1.4, 0.07, 2), (1.55, -0.04, 2)]
    br = [ring(s, z) for s, z, _ in bank]
    for r in range(len(br) - 1):
        for k in range(NS):
            j = (k + 1) % NS
            f = bm.faces.new((br[r][k], br[r + 1][k], br[r + 1][j], br[r][j]))
            n = fbm((math.cos(k * 0.17) * 2 + 5, math.sin(k * 0.17) * 2, seed), 1.0, 2)
            mi = bank[r][2]
            if r == 2 and n > 0.05:
                mi = 2
            f.material_index = mi
    # hurmalar: kıyıda, göletin üstüne doğru eğik
    spec = [(170, 1.3, 9.5), (115, 1.25, 7.6), (35, 1.3, 8.4), (-70, 1.3, 6.5)]
    for i, (adeg, s, H) in enumerate(spec):
        a = math.radians(adeg)
        x, y, _ = P(a, s, 0)
        to = Vector((-x, -y, 0)).normalized()
        lean = to * (0.2 * H)
        _palm(bm, (x, y, -0.3), H, (lean.x, lean.y), 3 + i * 5)
    # kamış öbekleri
    for adeg in (205, 235, 262, 290, 320, 345, 12, 60, 95, 140, 188, 105, 250, 335):
        a = math.radians(adeg + rnd.uniform(-6, 6))
        x, y, _ = P(a, rnd.uniform(1.0, 1.12), 0)
        away = Vector((x / AX, y / AY, 0)).normalized()
        _reed_tuft(bm, (x, y, 0.05), 9, 0.7, 1.5, rnd, away)
    # bedevi çadırı (+Y tarafında, geride)
    tx, ty = 3.0, 7.8
    nx = 10
    xs = [tx - 2.6 + 5.2 * i / nx for i in range(nx + 1)]
    ys = [ty - 1.7, ty - 0.85, ty, ty + 0.85, ty + 1.7]

    def roof_z(x, y):
        lx = x - tx
        ly = y - ty
        zr = 2.3 + 0.1 * math.cos(2 * math.pi * lx / 2.6)
        ze = 1.5 if ly < 0 else 1.3
        k = (abs(ly) / 1.7) ** 1.3
        return zr - (zr - ze) * k - 0.07 * math.sin(math.pi * ((lx + 2.6) / 2.6) % 1.0) * (1 - abs(ly) / 1.7)

    R = [[bm.verts.new((x, y, roof_z(x, y))) for x in xs] for y in ys]
    _grid(bm, R, lambda j, i: 10 if i in (2, 7) else 9)
    # arka duvar (+Y): saçak → yere sarkan dalgalı kumaş
    wall = []
    for zk, yo in ((None, 0.0), (0.45, 0.12), (-0.05, 0.2)):
        row = []
        for x in xs:
            z = roof_z(x, ty + 1.7) if zk is None else zk + 0.05 * math.sin(x * 3 + seed)
            row.append(bm.verts.new((x, ty + 1.7 + yo, z)))
        wall.append(row)
    for j in range(len(wall) - 1):
        for i in range(nx):
            f = bm.faces.new((wall[j][i + 1], wall[j][i], wall[j + 1][i], wall[j + 1][i + 1]))
            f.material_index = 10 if i in (2, 7) else 9
    # yan duvarlar
    for sx, flip in ((tx - 2.6, False), (tx + 2.6, True)):
        for j in range(len(ys) - 1):
            ya, yb = ys[j], ys[j + 1]
            ea = bm.verts.new((sx, ya, roof_z(sx, ya)))
            eb = bm.verts.new((sx, yb, roof_z(sx, yb)))
            ga = bm.verts.new((sx + (0.15 if flip else -0.15), ya, -0.05))
            gb = bm.verts.new((sx + (0.15 if flip else -0.15), yb, -0.05))
            f = bm.faces.new((ea, ga, gb, eb) if flip else (ea, eb, gb, ga))
            f.material_index = 9
    # direkler ve halatlar
    for px in (tx - 2.4, tx, tx + 2.4):
        tube(bm, [(px, ty, -0.1), (px, ty, roof_z(px, ty) + 0.05)], [0.05, 0.045], sides=6, mi=4, cap_end=True)
    for px in (tx - 2.4, tx + 2.4):
        tube(bm, [(px, ty - 1.7, -0.1), (px, ty - 1.7, roof_z(px, ty - 1.7) + 0.05)], [0.04, 0.035], sides=6, mi=4)
    for px, py in ((tx - 2.6, ty - 1.7), (tx + 2.6, ty - 1.7), (tx - 2.6, ty), (tx + 2.6, ty), (tx, ty - 1.7)):
        dx = -1 if px < tx else (1 if px > tx else 0)
        dy = -1 if py < ty else 0
        if dx == 0 and dy == 0:
            continue
        e = (px, py, roof_z(px, py))
        g = (px + dx * 1.8, py + dy * 1.4 if dy else py, 0.0)
        tube(bm, [e, g], [0.018, 0.018], sides=4, mi=10)
    _obj('vaha', bm, mats, angle=60)
    finish(budget=10000, lods=False)


# ----------------------------------------------------------------------------- piramitler
def _sq(ux_uy_t):
    pass


def _perim(k, n):
    """Kare çevresinde CCW k. nokta (n nokta/kenar) → birim koordinat."""
    side, i = divmod(k, n)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    a, b = corners[side], corners[(side + 1) % 4]
    t = i / n
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


def _pyramid(bm, cx, cy, B, fs, rnd, casing_f=None, broken=0.0):
    """Düzlemsel 51,8° yüzlü piramit. fs: halka yükseklik oranları. Yalnız köşe kenarları hafif pürüzlü.
    casing_f: bu orandan yukarısı tas_acik; broken: kırık tepe (üst halka köşeleri oynar)."""
    H = 0.635 * B
    NSD = 4
    n = 4 * NSD
    rings = []
    for ri, f in enumerate(fs):
        hw = B / 2 * (1 - f)
        ring = []
        for k in range(n):
            ux, uy = _perim(k, NSD)
            sh = 1.0
            if k % NSD == 0 and ri > 0 and (casing_f is None or f < casing_f):
                sh -= rnd.uniform(0.0, 0.012) * (1 + 2 * f)          # aşınmış köşe kenarı
            z = f * H
            if broken and ri == len(fs) - 1:
                z -= rnd.uniform(0, broken) * H
                sh = 1 - ((z / H) - f) * 0.0
            rings.append if False else None
            ring.append(bm.verts.new((cx + ux * hw * sh, cy + uy * hw * sh, z)))
        rings.append(ring)
    for r in range(len(rings) - 1):
        for k in range(n):
            j = (k + 1) % n
            f = bm.faces.new((rings[r][k], rings[r][j], rings[r + 1][j], rings[r + 1][k]))
            fm = (fs[r] + fs[r + 1]) / 2
            if casing_f is not None and fm >= casing_f:
                f.material_index = 2
            elif r == 0:
                f.material_index = 1
            else:
                f.material_index = 0
    top = rings[-1]
    zt = sum(v.co.z for v in top) / n
    c = bm.verts.new((cx, cy, zt))
    for k in range(n):
        f = bm.faces.new((top[k], top[(k + 1) % n], c))
        f.material_index = 2 if casing_f is not None else 0
    # yumuşak kum yığınları: piramit yüzünü yalayan halkalar
    ns = 8
    m = 4 * ns
    inner, mid, outer = [], [], []
    for k in range(m):
        ux, uy = _perim(k, ns)
        nz = fbm((ux * 1.5 + cx, uy * 1.5 + cy, 4.0), 1.0, 2)
        zi = max(0.0, 0.025 * H * (0.5 + nz * 2.2) + 0.012 * H) * (1.3 if (ux + uy) > 0 else 0.7)
        hwi = B / 2 * (1 - zi / H) * 0.995
        inner.append(bm.verts.new((cx + ux * hwi, cy + uy * hwi, zi)))
        mid.append(bm.verts.new((cx + ux * B / 2 * (1.14 + 0.1 * nz), cy + uy * B / 2 * (1.14 + 0.1 * nz), zi * 0.35)))
        outer.append(bm.verts.new((cx + ux * B / 2 * (1.3 + 0.2 * nz), cy + uy * B / 2 * (1.3 + 0.2 * nz), -0.6)))
    for A, Bq in ((inner, mid), (mid, outer)):
        for k in range(m):
            j = (k + 1) % m
            bm.faces.new((A[k], A[j], Bq[j], Bq[k])).material_index = 3


def piramit(seed=9):
    """Üç piramit (Giza dizilişi, X boyunca): ~150, ~120, ~64 m taban; düzlemsel yüzler, 51,8°."""
    reset()
    rnd = random.Random(seed)
    m = [M('tas', 0.95), M('tas_koyu', 0.95), M('tas_acik', 0.9), M('kum', 0.95)]
    bm = bmesh.new()
    _pyramid(bm, -125, 30, 150, [0.0, 0.04, 0.2, 0.4, 0.58, 0.7, 0.82, 0.94, 0.975], rnd, casing_f=0.7)
    _pyramid(bm, 25, 0, 120, [0.0, 0.04, 0.25, 0.5, 0.75, 0.92, 0.955], rnd, broken=0.03)
    _pyramid(bm, 140, -30, 64, [0.0, 0.05, 0.35, 0.7, 0.93], rnd, broken=0.05)
    _obj('piramit', bm, m, angle=30)
    finish(budget=1500, lods=False)


# ----------------------------------------------------------------------------- kadim şehir
def _box(bm, x0, x1, y0, y1, z0, z1, mi, top_in=0.0):
    pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    bot = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x + (cx - x) * top_in, y + (cy - y) * top_in, z1)) for x, y in pts]
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((bot[i], bot[j], top[j], top[i])).material_index = mi
    bm.faces.new(top).material_index = mi


def _dome(bm, c, R, mi, sides=12, h=1.0):
    prof = [(R, 0.0), (R * 0.97, 0.14 * R * h), (R * 0.86, 0.45 * R * h), (R * 0.62, 0.8 * R * h),
            (R * 0.3, 1.05 * R * h), (R * 0.06, 1.28 * R * h), (0.001, 1.5 * R * h)]
    lathe_bm(bm, prof, center=c, sides=sides, mi=mi, cap_top=False)


def sehir(seed=11):
    """≈340 m geniş, 30 m derin kadim şehir silueti: kerpiç bloklar, kubbeler, minareler, zigurat, saray ve burçlu sur."""
    reset()
    rnd = random.Random(seed)
    m_t, m_tk, m_kk, m_ta = M('tas', 0.95), M('tas_koyu', 0.95), M('kum_koyu', 0.95), M('tas_acik', 0.9)
    bm = bmesh.new()
    mats = [m_t, m_tk, m_kk, m_ta]

    def pick():
        r = rnd.random()
        return 0 if r < 0.55 else (1 if r < 0.8 else 2)

    zig_x, pal_x = -90.0, 0.0
    for row, (ya, yb, extra) in enumerate(((-11.0, -3.0, 0.0), (2.0, 12.5, 3.0))):
        x = -168.0
        while x < 166:
            w = rnd.uniform(7, 14)
            x1 = x + w
            cxm = (x + x1) / 2
            if abs(cxm - zig_x) < 32 or abs(cxm - pal_x) < 27:
                x = x1 + 0.6
                continue
            h = 5 + rnd.uniform(0, 9) + 10 * math.exp(-(cxm / 110) ** 2) + extra
            d0 = ya + rnd.uniform(0, 1.5)
            d1 = yb - rnd.uniform(0, 1.5)
            mi = pick()
            _box(bm, x, x1, d0, d1, -1, h, mi, top_in=0.02)
            if rnd.random() < 0.4:
                s = rnd.uniform(0.35, 0.6)
                _box(bm, cxm - w * s / 2, cxm + w * s / 2, (d0 + d1) / 2 - 2, (d0 + d1) / 2 + 2, h - 0.2,
                     h + rnd.uniform(2.5, 4.5), pick(), top_in=0.04)
            elif rnd.random() < 0.22:
                _dome(bm, (cxm, (d0 + d1) / 2, h - 0.2), min(w, d1 - d0) * 0.36, 3, sides=8)
            x = x1 + 0.6
    # zigurat
    for k in range(6):
        _box(bm, zig_x - (27 - 4.5 * k), zig_x + (27 - 4.5 * k), -(12.5 - 2 * k), 12.5 - 2 * k, 7 * k - 1, 7 * k + 7,
             0 if k % 2 == 0 else 1, top_in=0.015)
    _box(bm, zig_x - 4, zig_x + 4, -3, 3, 41, 47, 3, top_in=0.1)
    # saray: gövde, kasnak, büyük kubbe, köşe kubbeleri
    _box(bm, pal_x - 23, pal_x + 23, -9, 9, -1, 19, 0, top_in=0.01)
    _box(bm, pal_x - 15, pal_x + 15, -9.8, -8, 0, 15, 1)
    lathe_bm(bm, [(12.5, 18.8), (12.0, 20), (11.6, 28)], center=(pal_x, 0, 0), sides=20, mi=3, cap_top=False)
    _dome(bm, (pal_x, 0, 28), 11.6, 3, sides=20, h=1.05)
    for sx in (-18, 18):
        for sy in (-5, 5):
            _dome(bm, (pal_x + sx, sy, 19), 3.8, 3, sides=10)
    # minareler
    for (x, y, H) in ((-140, 1, 42), (-45, -2, 50), (50, 1, 52), (138, -1, 40)):
        prof = [(1.8, -1), (1.45, 4), (1.15, H * 0.6), (1.35, H * 0.62), (1.9, H * 0.63), (1.9, H * 0.66),
                (1.0, H * 0.67), (0.9, H * 0.88), (1.25, H * 0.9), (0.6, H * 0.95), (0.001, H * 1.12)]
        lathe_bm(bm, prof, center=(x, y, 0), sides=8, mi=3, cap_top=False)
    # sur: ana duvar, burçlar, mazgallar, kapı kulesi
    _box(bm, -172, 172, -14.6, -12.0, -1, 8.5, 0, top_in=0.0)
    x = -171
    while x < 170:
        if abs(x) > 10:
            _box(bm, x, x + 2.2, -14.6, -12.4, 8.5, 10.6, 0)
        x += 5.6
    for tx in (-165, -110, -55, 55, 110, 165):
        lathe_bm(bm, [(4.6, -1), (4.2, 0), (3.9, 11), (4.7, 11.4), (4.7, 13.2), (0.001, 13.2)], center=(tx, -13.3, 0),
                 sides=10, mi=1, cap_top=False)
    _box(bm, -11, -4, -16, -11, -1, 14, 1, top_in=0.02)
    _box(bm, 4, 11, -16, -11, -1, 14, 1, top_in=0.02)
    _box(bm, -4.1, 4.1, -15, -12, 10.5, 14.5, 0)
    _obj('sehir', bm, mats, angle=35)
    finish(budget=5000, lods=False)


# ----------------------------------------------------------------------------- kum sırtları
def sirt(seed=3):
    """~600 m boyunda, ~265 m derinliğinde iki sıra iri kum sırtı. Rüzgâr yüzü (+Y) geniş ve yumuşak, kayma yüzü (-Y)
    ≈32°, kum_koyu; sırtlar 30-55 m. Ön kenar zemine sızar."""
    reset()
    m_k, m_kk = M('kum', 0.95), M('kum_koyu', 0.95)
    bm = bmesh.new()
    NC = 54
    X = 300.0
    Y0, YE, YX = -125.0, 140.0, 190.0
    lee_q = [0.3, 0.55, 0.75, 0.9]
    wind_t = [0.15, 0.35, 0.6, 0.82]
    rows_n = 1 + 1 + len(lee_q) + 1 + len(wind_t) + 1 + len(lee_q) + 1 + len(wind_t) + 1 + 1
    V = [[None] * (NC + 1) for _ in range(rows_n)]
    G = -0.6
    for i in range(NC + 1):
        x = -X + 2 * X * i / NC
        fade = max(0.0, 1 - (abs(x) / X) ** 3.0)
        c1 = -32 + 16 * math.sin(x * 0.019 + 1.0) + 7 * math.sin(x * 0.051 + 0.3) + 8 * fbm((x * 0.01 + seed, 1.0, 0.0), 1.0, 2)
        h1 = min(55.0, max(30.0, 43 + 18 * fbm((x * 0.011 + seed, 4.1, 0.0), 1.0, 3) + 6 * math.sin(x * 0.025))) * fade
        h2 = min(48.0, max(30.0, 38 + 14 * fbm((x * 0.013 + seed, 8.3, 0.0), 1.0, 3) + 4 * math.sin(x * 0.04 + 1))) * fade
        base1 = max(c1 - 1.6 * h1, Y0 + 8)
        zt = 0.2 * h1
        t1 = c1 + 70 + 25 * math.sin(x * 0.026) + 0.6 * h1
        c2 = t1 + (h2 - zt) * 1.6
        c2 = min(c2, YE - 25)
        r = 0
        V[r][i] = (x, Y0, G)
        r += 1
        V[r][i] = (x, base1, G)
        r += 1
        for q in lee_q:
            V[r][i] = (x, base1 + (c1 - base1) * q, G + h1 * q ** 1.25)
            r += 1
        V[r][i] = (x, c1, G + h1)
        r += 1
        for t in wind_t:
            V[r][i] = (x, c1 + (t1 - c1) * t, G + zt + (h1 - zt) * _wind_prof(t))
            r += 1
        V[r][i] = (x, t1, G + zt)
        r += 1
        for q in lee_q:
            V[r][i] = (x, t1 + (c2 - t1) * q, G + zt + (h2 - zt) * q ** 1.25)
            r += 1
        V[r][i] = (x, c2, G + h2)
        r += 1
        for t in wind_t:
            V[r][i] = (x, c2 + (YE - c2) * t, G + 0.25 * h2 + (h2 * 0.75) * _wind_prof(t))
            r += 1
        V[r][i] = (x, YE, G + 0.25 * h2)
        r += 1
        V[r][i] = (x, YX, G)
    SH = float(os.environ.get('SIRT_SHRINK', '1'))
    for j in range(rows_n):
        for i in range(NC + 1):
            x, y, z = V[j][i]
            if z > 3:
                z += 1.5 * fbm((x * 0.04 + seed, y * 0.04, 2.2), 1.0, 2)
            V[j][i] = bm.verts.new((x * SH, y * SH, z * SH * float(os.environ.get('SIRT_ZMUL', '1'))))
    lee1 = range(1, 2 + len(lee_q))
    lee2_start = 2 + len(lee_q) + 1 + len(wind_t)
    lee2 = range(lee2_start, lee2_start + len(lee_q) + 1)
    _grid(bm, V, lambda j, i: 1 if (j in lee1 or j in lee2) else 0)
    o = _obj('sirt', bm, [m_k, m_kk], angle=35)
    finish(budget=2500, lods=False)

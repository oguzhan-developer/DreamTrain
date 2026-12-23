"""Dev Saatin İçi (clockwork) ortak paleti ve yardımcıları.

Sanat yönü: tren devasa bir cep saatinin mekanizmasından geçer. Nikel gümüşü ana plakalar, perdahlı pirinç çarklar,
mavileştirilmiş çelik vida ve yay, yakut yataklar; uçta arkadan ışık alan yarı saydam kadran (içeriden görüldüğü için
rakamlar ters). Temiz, hassas, loş bir iç mekân.

Eksenler: parçalar "yüz düzleminde" (u, v) çizilir, w yüzden dışarı bakar. Blender'da (u, -w, v); oyunda (u, v, w) olur.
Bütün dişliler aynı modülü (MODUL) kullanır: bölüm yarıçapı = MODUL * N / 2, eksen arası = MODUL * (N1 + N2) / 2.
0 açısında bir diş ortası durur (oyun dişlileri bu kurala göre eşler: src/biomes/micro/clockwork.js).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import dtmodel  # noqa: E402
from dtmodel import bake_ao, export_glb, mat, render_preview, reset, stats  # noqa: E402
from orman_parcalar import _obj  # noqa: E402

MODUL = 0.3
TAU = 2 * math.pi

PAL = {
    'nikel': ('#b9b7b0', 0.75, 0.35),        # ana plaka (perlaj)
    'kopru': ('#b4b6bd', 0.8, 0.3),          # köprü plakası (Cenevre çizgisi)
    'pirinc': ('#d9a441', 0.8, 0.3),         # çark yüzü (dairesel perdah)
    'cila': ('#f0cd86', 0.85, 0.15),         # parlatılmış pah
    'celik': ('#c3cad2', 0.8, 0.2),
    'mavi': ('#2348b8', 0.8, 0.2),           # mavileştirilmiş çelik
    'altin': ('#ffc65c', 0.85, 0.2),         # yatak bileziği, vida ağırlıkları
    'yakut': ('#d3123f', 0.1, 0.1),
    'koyu': ('#2b2a30', 0.5, 0.6),           # yuva içi
}
SLOTS = list(PAL)
S = {k: i for i, k in enumerate(SLOTS)}


def mats():
    return [mat(k, c, metal=m, rough=r) for k, (c, m, r) in PAL.items()]


def P(u, v, w):
    return Vector((u, -w, v))


# ----------------------------------------------------------------------------- uzaklık alanı -> kontur
def daire(cx, cy, r):
    return lambda x, y: np.hypot(x - cx, y - cy) - r


def halka(cx, cy, r, w):
    return lambda x, y: np.abs(np.hypot(x - cx, y - cy) - r) - w


def kapsul(a, b, ra, rb=None):
    """a'dan b'ye incelen kol."""
    rb = ra if rb is None else rb
    ax, ay = a
    dx, dy = b[0] - ax, b[1] - ay
    L2 = dx * dx + dy * dy

    def f(x, y):
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1)
        return np.hypot(x - ax - t * dx, y - ay - t * dy) - (ra + (rb - ra) * t)
    return f


def yol(pts, r):
    """Eğri boyunca sabit/incelen kol. r: sayı ya da nokta başına liste."""
    rs = r if isinstance(r, (list, tuple)) else [r] * len(pts)
    if len(pts) > 2:   # Catmull-Rom ile yumuşat
        q = [(x, y, w) for (x, y), w in zip(pts, rs)]
        q = [tuple(2 * a - b for a, b in zip(q[0], q[1]))] + q + [tuple(2 * a - b for a, b in zip(q[-1], q[-2]))]
        out = []
        for i in range(1, len(q) - 2):
            for k in range(6):
                t = k / 6
                out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                                 for a, b, c, d in zip(q[i - 1], q[i], q[i + 1], q[i + 2])))
        out.append(q[-2])
        pts, rs = [o[:2] for o in out], [o[2] for o in out]
    return bir(0.0, *[kapsul(pts[i], pts[i + 1], rs[i], rs[i + 1]) for i in range(len(pts) - 1)])


def kutu(x0, y0, x1, y1, r=0.0):
    cx, cy, hx, hy = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 - r, (y1 - y0) / 2 - r

    def f(x, y):
        qx, qy = np.abs(x - cx) - hx, np.abs(y - cy) - hy
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    return f


def _smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def bir(k, *fs):
    """Yumuşak birleşim."""
    def f(x, y):
        d = fs[0](x, y)
        for g in fs[1:]:
            d = _smin(d, g(x, y), k)
        return d
    return f


def cikar(k, a, *bs):
    """a'dan b'leri çıkarır (köşeler k kadar yuvarlanır)."""
    def f(x, y):
        d = -a(x, y)
        for b in bs:
            d = _smin(d, b(x, y), k)
        return -d
    return f


def kontur(f, box, step=0.25, tol=0.02, maxlen=4.0):
    """f = 0 çizgisini halkalara çevirir. İç taraf (f < 0) solda kalır: dış halka saat yönü tersi, delikler saat yönü."""
    x0, y0, x1, y1 = box
    nx, ny = int((x1 - x0) / step) + 2, int((y1 - y0) / step) + 2
    xs, ys = x0 + np.arange(nx) * step + 1e-4, y0 + np.arange(ny) * step + 1e-4
    X, Y = np.meshgrid(xs, ys, indexing='ij')
    F = f(X, Y)
    F = np.where(np.abs(F) < 1e-7, 1e-7, F)
    nxt = {}

    def pt(e):
        (i, j), (k, m) = e
        a, b = F[i, j], F[k, m]
        t = a / (a - b)
        return (xs[i] + (xs[k] - xs[i]) * t, ys[j] + (ys[m] - ys[j]) * t)

    ins = F < 0
    mixed = np.argwhere((ins[:-1, :-1].astype(int) + ins[1:, :-1] + ins[1:, 1:] + ins[:-1, 1:]) % 4 != 0)
    for i, j in mixed:
        c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
        s = [ins[p] for p in c]
        # saat yönü tersi gezinti: içeriden dışarı çıkan kenardan, içeri giren kenara
        outs = [q for q in range(4) if s[q] and not s[(q + 1) % 4]]
        inns = [q for q in range(4) if not s[q] and s[(q + 1) % 4]]
        for o in outs:
            e_in = min(inns, key=lambda q: (o - q) % 4) if len(outs) > 1 else inns[0]
            key = lambda q: tuple(sorted((c[q], c[(q + 1) % 4])))  # noqa: E731
            nxt[key(o)] = key(e_in)
    loops = []
    while nxt:
        st, cur = next(iter(nxt.items()))
        loop = [st]
        del nxt[st]
        while cur != st and cur in nxt:
            loop.append(cur)
            cur = nxt.pop(cur)
        pts = np.array([pt(e) for e in loop])
        for _ in range(3):   # sıfır çizgisine oturt
            h = 1e-3
            d = f(pts[:, 0], pts[:, 1])
            gx = (f(pts[:, 0] + h, pts[:, 1]) - f(pts[:, 0] - h, pts[:, 1])) / (2 * h)
            gy = (f(pts[:, 0], pts[:, 1] + h) - f(pts[:, 0], pts[:, 1] - h)) / (2 * h)
            g2 = np.maximum(gx * gx + gy * gy, 0.25)
            pts -= np.clip(np.stack([gx * d / g2, gy * d / g2], 1), -step, step)
        out = _sade(pts, tol, maxlen)
        if len(out) >= 3:
            loops.append(out)
    # yön: iç taraf solda mı?
    fixed = []
    for L in loops:
        a, b = L[0], L[1]
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        d = (b[0] - a[0], b[1] - a[1])
        n = math.hypot(*d) or 1
        q = (np.array([m[0] - d[1] / n * 0.03]), np.array([m[1] + d[0] / n * 0.03]))
        fixed.append(L if f(*q)[0] < 0 else L[::-1])
    return fixed


def _sade(pts, tol, maxlen):
    """Kapalı halkada Douglas-Peucker + en uzun kenar sınırı."""
    n = len(pts)
    a = 0
    b = int(np.argmax(np.hypot(*(pts - pts[0]).T)))
    keep = {a, b}

    def rec(i, j):
        if j - i < 2:
            return
        p, q = pts[i % n], pts[j % n]
        seg = np.array([pts[k % n] for k in range(i + 1, j)])
        d = q - p
        L = math.hypot(*d)
        dist = np.abs((seg[:, 0] - p[0]) * d[1] - (seg[:, 1] - p[1]) * d[0]) / L if L > 1e-9 else np.hypot(*(seg - p).T)
        k = int(np.argmax(dist))
        if dist[k] > tol or L > maxlen:
            m = i + 1 + k if dist[k] > tol else (i + j) // 2
            keep.add(m % n)
            rec(i, m)
            rec(m, j)
    rec(a, b)
    rec(b, n + a)
    return [tuple(pts[i]) for i in sorted(keep)]


# ----------------------------------------------------------------------------- katılar
def _normal(L):
    """Halka noktalarında dışa bakan (sağ) birim yönler; sivri köşede sınırlı gönye."""
    out = []
    n = len(L)
    for i in range(n):
        a, b, c = L[i - 1], L[i], L[(i + 1) % n]
        d1 = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        d2 = Vector((c[0] - b[0], c[1] - b[1])).normalized()
        n1, n2 = Vector((d1.y, -d1.x)), Vector((d2.y, -d2.x))
        m = (n1 + n2)
        m = m.normalized() if m.length > 1e-6 else n1
        out.append(m / max(0.6, m.dot(n1)))
    return out


def levha(bm, loops, w0, w1, bev=0.0, yuz='kopru', yan='cila', pah='cila', arka=False, at=(0, 0), sirt=False):
    """Halkaları w0..w1 kalınlığında levha yapar: ön kenar pahlı, arka yüz yalnız istenirse (arka=True: o da pahlı; sirt=True: düz)."""
    ou, ov = at
    caps = {}
    for L in loops:
        N = _normal(L)
        n = len(L)
        seq = [(w0, 0.0), (w1 - bev, 0.0)] + ([(w1, bev)] if bev else [])
        if arka and bev:
            seq = [(w0, bev), (w0 + bev, 0.0)] + seq[1:]
        rings = []
        for w, ins in seq:
            rings.append([bm.verts.new(P(p[0] + ou - m.x * ins, p[1] + ov - m.y * ins, w)) for p, m in zip(L, N)])
        for k in range(len(rings) - 1):
            isb = bev and (k == len(rings) - 2 or (arka and k == 0))
            for i in range(n):
                j = (i + 1) % n
                f = bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
                f.material_index = S[pah if isb else yan]
        caps.setdefault('on', []).append(rings[-1])
        if arka or sirt:
            caps.setdefault('arka', []).append(rings[0])
    for side, rs in caps.items():
        edges = [bm.edges.get((r[i], r[(i + 1) % len(r)])) for r in rs for i in range(len(r))]
        res = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=edges)
        want = Vector((0, -1, 0)) * (1 if side == 'on' else -1)
        for f in res['geom']:
            if isinstance(f, bmesh.types.BMFace):
                f.normal_update()
                if f.normal.dot(want) < 0:
                    f.normal_flip()
                f.material_index = S[yuz]


def torna(bm, prof, at=(0, 0), sides=24, slot='celik', cap=True):
    """w ekseni etrafında torna: prof = [(r, w), ...] arkadan öne. slot: ad ya da bant başına liste (son öğe = kapak)."""
    rings = []
    for r, w in prof:
        if r < 1e-5:
            rings.append([bm.verts.new(P(at[0], at[1], w))])
        else:
            rings.append([bm.verts.new(P(at[0] + r * math.cos(TAU * i / sides), at[1] + r * math.sin(TAU * i / sides), w)) for i in range(sides)])
    sl = slot if isinstance(slot, (list, tuple)) else [slot] * len(prof)
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(sides):
            j = (i + 1) % sides
            vs = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            f = bm.faces.new(list(dict.fromkeys(vs)))
            f.material_index = S[sl[k]]
    if cap and len(rings[-1]) > 1:
        bm.faces.new(rings[-1]).material_index = S[sl[-1]]


def vida(bm, at, w, r=0.5, ang=0.4, detay=1, slot='mavi'):
    """Mavi çelik vida: pahlı baş, çentik."""
    if not detay:
        torna(bm, [(r, w), (r, w + r * 0.35)], at, 8, slot)
        return
    h = r * 0.42
    torna(bm, [(r * 1.22, w), (r * 1.22, w + 0.03), (r * 1.02, w + 0.03)], at, 16, 'koyu', cap=False)
    s, k = r * 0.13, r * 0.9
    ca, sa = math.cos(ang), math.sin(ang)
    # baş: çentiğin iki yanında yarım ay kapaklar
    for sg in (1, -1):
        a0 = math.asin(s / k)
        arc = [(k * math.cos(a0 + (math.pi - 2 * a0) * i / 8), sg * k * math.sin(a0 + (math.pi - 2 * a0) * i / 8)) for i in range(9)]
        if sg < 0:
            arc = arc[::-1]
        L = [(x * ca - y * sa, x * sa + y * ca) for x, y in arc]
        levha(bm, [L], w + h * 0.45, w + h, 0.0, slot, 'koyu', at=at)
    torna(bm, [(r, w), (r, w + h * 0.7), (k, w + h), (k * 0.99, w + h * 0.45)], at, 18, [slot, slot, slot, 'koyu'])


def yatak(bm, at, w, r=0.7, detay=1, vidali=True):
    """Yakut yatak: altın bilezik, çukur yakut, ortada mil ucu; çevrede üç küçük vida."""
    n = 22 if detay else 10
    torna(bm, [(r * 1.5, w), (r * 1.5, w + 0.1), (r * 1.38, w + 0.17), (r * 1.02, w + 0.17), (r * 0.98, w + 0.08)], at, n, 'altin', cap=False)
    torna(bm, [(r * 0.98, w + 0.08), (r * 0.86, w + 0.2), (r * 0.6, w + 0.24), (r * 0.3, w + 0.12), (r * 0.2, w + 0.12)] if detay
          else [(r * 0.98, w + 0.08), (r * 0.7, w + 0.22)], at, n, 'yakut')
    if detay:
        torna(bm, [(r * 0.2, w + 0.1), (r * 0.17, w + 0.26), (r * 0.08, w + 0.3)], at, 10, 'celik')
        if vidali:
            for i in range(3):
                a = math.pi / 2 + TAU * i / 3
                vida(bm, (at[0] + math.cos(a) * r * 1.85, at[1] + math.sin(a) * r * 1.85), w, r * 0.24, a, 1)


# ----------------------------------------------------------------------------- dişli
def dis_halkasi(N, detay=1):
    """N dişli dış kontur (saat yönü tersi): ucu yuvarlatılmış saatçi dişi."""
    R = MODUL * N / 2
    p = TAU / N
    ka = 1.0 if N > 14 else 1.1
    if detay:
        prof = [(-0.30, -1.18), (-0.235, -0.15), (-0.165, 0.55), (-0.06, 0.95 * ka), (0.06, 0.95 * ka), (0.165, 0.55), (0.235, -0.15), (0.30, -1.18)]
    else:
        prof = [(-0.29, -1.1), (-0.12, 0.85), (0.12, 0.85), (0.29, -1.1)]
    out = []
    for i in range(N):
        for a, h in prof:
            t = (i + a) * p
            r = R + h * MODUL
            out.append((r * math.cos(t), r * math.sin(t)))
    return out


def kollar(r1, r2, n, w1, w2, egri=0.0, k=0.5):
    """Kol araları (pencereler): r1..r2 arasında n incelen, istenirse kıvrık kol bırakır."""
    def f(x, y):
        r = np.hypot(x, y)
        t = np.clip((r - r1) / (r2 - r1), 0, 1)
        a = np.arctan2(y, x) - egri * t
        s = TAU / n
        d = np.abs((a / s - np.round(a / s)) * s) * np.maximum(r, 1e-3)
        g = (w1 + (w2 - w1) * t) - d
        return -_smin(-_smin3(r1 - r, r - r2, k), -g, k)
    return f


def _smin3(a, b, k):
    return -_smin(-a, -b, k)


def daireL(r, n, cx=0, cy=0, cw=False):
    L = [(cx + r * math.cos(TAU * i / n), cy + r * math.sin(TAU * i / n)) for i in range(n)]
    return L[::-1] if cw else L


def pencere(f, R, detay, tol=0.015):
    """f<0 bölgesinin halkalarını delik yönüne (saat yönü) çevirir."""
    return [L[::-1] for L in kontur(f, (-R, -R, R, R), 0.12 if detay else 0.2, tol if detay else 0.14)]


# ----------------------------------------------------------------------------- bitirme
def bitir(kur, ao=None, lod=True, yon=(0.45, -1.5, 0.35), uzaklik=2.6):
    """kur(bm, detay) ile LOD0'ı, ardından sade LOD1'i kurar ve dışa aktarır. Dişler sadeleştirme değiştiricisiyle bozulmasın
    diye LOD1 ayrı kurulur."""
    name = dtmodel.model_name()
    for k in ((0, 1) if lod else (0,)):
        reset()
        bm = bmesh.new()
        kur(bm, 1 - k)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        ms = mats()
        _obj(name, bm, ms, True, 32)
        import bpy
        bpy.context.view_layer.objects.active = bpy.data.objects[name]
        bpy.ops.object.material_slot_remove_unused()
        if ao is not None:
            bake_ao(**{**dict(strength=0.8, ground=None, rays=20, skip=('yakut',), tone=(0.85, 0.85, 1.0)), **ao})
        path = os.path.join(dtmodel.OUT_DIR, name + (f'.lod{k}' if k else '') + '.glb')
        export_glb(path)
        tag = f'{name} lod{k}' if k else name
        print(f'[model] {tag}: {stats()} üçgen, {os.path.getsize(path) / 1024:.1f} KB -> {path}')
        if not k and not os.environ.get('MODEL_NO_PREVIEW'):
            dtmodel.PREVIEW_DIR_VEC = yon
            dtmodel.PREVIEW_DIST = uzaklik
            if ao is not None:
                dtmodel._preview_shade(True)
            render_preview(os.path.join(dtmodel.PREVIEW_DIR, name + '.png'))

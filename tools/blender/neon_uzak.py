"""Neon Şehir uzak ufku: üç derinlikte kule kümesi (oyunda sise karışır, ışıklar köşe renginden parlar)."""
import math

from neon_ortak import Kit, T, TAU, V, done, start


def _tower(k, x, y, w, d, h, kind, litp):
    r = k.r
    body = r.choice(['beton_koyu', 'metal', 'beton_koyu', 'tas'])
    tiers = {'duz': [(1, 0, 1)], 'kademe': [(1, 0, 0.55), (0.76, 0.55, 0.83), (0.5, 0.83, 1)], 'ince': [(1, 0, 0.72), (0.82, 0.72, 1)]}.get(kind, [(1, 0, 1)])
    for s, a, b in tiers:
        ww, dd = w * s, d * s
        k.box(x - ww / 2, x + ww / 2, y - dd / 2, y + dd / 2, h * a - (3 if a == 0 else 0), h * b, body, 1.0, skip='bd')
        # pencereler: kat bantlarında rastgele açık odalar
        warm = r.random() < 0.6
        fh = 4.4
        nb = max(2, int(ww / 3.6))
        bw = ww / nb
        n = int((h * (b - a) - 3) / fh)
        for f in range(n):
            if r.random() < 0.12:
                continue
            z = h * a + 3 + f * fh
            i = 0
            while i < nb:
                if r.random() < litp:
                    m = r.choice([1, 1, 2, 3]) if not warm else 1
                    m = min(m, nb - i)
                    c = r.uniform(0.18, 1.0) ** 1.5
                    k.quad(x - ww / 2 + i * bw + bw * 0.18, x - ww / 2 + (i + m) * bw - bw * 0.18, z, z + 2.4,
                           'isik' if (warm if r.random() < 0.85 else not warm) else 'isik_soguk', c, y - dd / 2 - 0.15)
                    i += m
                else:
                    i += 1
    if kind == 'ince':
        k.lathe((x, y, h), [(w * 0.12, 0), (w * 0.03, 10), (w * 0.02, 26)], 'metal', 1, 5)
        k.box(x - 0.9, x + 0.9, y - 1, y + 1, h + 25, h + 27, 'uyari')
    elif kind == 'tac':
        k.box(x - w * 0.36, x + w * 0.36, y - d * 0.36, y + d * 0.36, h, h + 8, body, 1, skip='d')
        k.quad(x - w * 0.36, x + w * 0.36, h + 5.6, h + 6.6, r.choice(['neon_turkuaz', 'neon_mercan', 'isik_soguk', 'neon_mor']), 0.6, y - d * 0.36 - 0.2)
    elif r.random() < 0.4:
        k.box(x - 0.8, x + 0.8, y - 1, y + 1, h, h + 2, 'uyari')


def _skyline(seed, W, hero):
    start()
    k = Kit(seed)
    r = k.r
    for layer, (n, y, h0, h1, lit) in enumerate(((14, 0, 22, 62, 0.42), (12, 45, 55, 110, 0.36), (9, 95, 95, 165, 0.3))):
        for i in range(n):
            x = -W / 2 + W * (i + 0.5) / n + r.uniform(-6, 6)
            env = 0.6 + 0.4 * math.cos((x - hero) / W * 3.2)
            h = (h0 + (h1 - h0) * r.random()) * env
            _tower(k, x, y + r.uniform(-8, 8), r.uniform(13, 24), 18, h, r.choice(['duz', 'duz', 'kademe', 'ince', 'tac']), lit)
    return k


def ufuk_a():
    k = _skyline(3, 330, -40)
    # simge kule: incelen gövde, iki seyir halkası
    x, y = -40, 60
    prof = [(17, -3), (14, 60), (11, 120), (8.5, 165), (6.0, 200), (5.4, 214)]
    k.lathe((x, y, 0), prof, 'metal', 1, 10)
    for z in range(8, 200, 8):
        rr = next(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(prof, prof[1:]) if a[1] <= z <= b[1])
        for i in range(10):
            a = TAU * (i + 0.5) / 10
            if math.sin(a) < 0.1 and k.r.random() < 0.6:
                a0, a1 = TAU * (i + 0.12) / 10, TAU * (i + 0.88) / 10
                q = (rr + 0.25) * math.cos(TAU / 20) / math.cos((a1 - a0) / 2)
                k.group += 1
                k.face([(x + q * math.cos(a0), y + q * math.sin(a0), z), (x + q * math.cos(a1), y + q * math.sin(a1), z), (x + q * math.cos(a1), y + q * math.sin(a1), z + 3), (x + q * math.cos(a0), y + q * math.sin(a0), z + 3)], 'isik_soguk', k.r.uniform(0.25, 0.8))
    k.lathe((x, y, 178), [(8, 0), (13, 3), (13, 7), (8, 10)], 'metal', 1, 14)
    k.lathe((x, y, 181.6), [(13.2, 0), (13.2, 2.2)], 'isik', 0.8, 14, cap1=False)
    k.lathe((x, y, 214), [(7.5, 0), (7.5, 4), (3, 7), (1.2, 30), (0.5, 58)], 'metal', 1, 8)
    k.box(x - 1.2, x + 1.2, y - 1.2, y + 1.2, 271, 274, 'uyari')
    done(k, 'ufuk_a', 7000, ao=30, strength=0.4, dirt=0, view=(0.1, -1, 0.12), dist=1.6)


def ufuk_b():
    k = _skyline(8, 330, 60)
    done(k, 'ufuk_b', 7000, ao=30, strength=0.4, dirt=0, view=(0.1, -1, 0.12), dist=1.6)

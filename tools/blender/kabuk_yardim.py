"""Vagon kabuğu (zemin, iç/dış duvar, tavan, çatı, uç duvarlar, şasi altı) — tüm vagon tipleri için ortak kurucu.

Model betikleri: `from kabuk_yardim import build_shell; build_shell('passenger')`.
Parametreler tools/blender/car_params.json'dan okunur (node tools/blender/dump_car_params.mjs oyun kodundan üretir).

ORİJİN: vagonun merkezi, zemin ÜST yüzünün orta noktası (oyunda y = CAR.floorY = F). Blender X = three X, Blender Z = three Y
(zeminden yükseklik), Blender −Y = three +Z (vagonun arkası; ön = three −Z = Blender +Y).
Oyunda yerleşim: modelParts('kabuk_<tip>', { body: skin.body, trim: skin.trim }, { p: [0, F, 0] }).
Materyal yuvaları: body, trim (kaplama rengi), panel, krem, koyu, ahsap, ahsap_koyu, pirinc, hali, halikenar, celik.
"""
import json
import math
import os

import bmesh
import bpy

import dtmodel
from vagon_yardim import *

PARAMS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'car_params.json'), encoding='utf-8'))

MATS = {
    'body': ('#b5702e', 0.35, 0.5), 'trim': ('#ffd36b', 0.8, 0.35), 'panel': ('#7a2e2a', 0.0, 0.7),
    'krem': ('#f0e2c4', 0.0, 0.8), 'koyu': ('#2a2630', 0.55, 0.5), 'ahsap': ('#6a4428', 0.0, 0.65),
    'ahsap_koyu': ('#4a2e1a', 0.0, 0.8), 'pirinc': ('#d9a441', 0.9, 0.3), 'hali': ('#3a1e2a', 0.0, 0.95),
    'halikenar': ('#b08a3a', 0.2, 0.7), 'celik': ('#3a3a44', 0.6, 0.45),
}
# (bevel genişliği, yumuşak gölge): ayrık süs parçaları pahlanır; bitişik duvar parçaları pahlanmaz (dikiş çentiği olmasın)
STYLE = {'pirinc': (0.004, False), 'celik': (0.0, False),
         'koyu': (0.0, False), 'halikenar': (0.0, False)}


class Shell:
    def __init__(self, key):
        self.P = PARAMS['shells'][key]
        self.C = PARAMS['car']
        self.key = key
        self.bms = {}
        self.mats = {n: mat(n, c, metal=m, rough=r) for n, (c, m, r) in MATS.items()}
        self.extra = []  # perçin vb. hazır nesneler

    # ---- ilkel ekleyiciler (kaba/ince ayrımı yok; hepsi bmesh) -------------------------------------------------
    def bm(self, m):
        if m not in self.bms:
            self.bms[m] = bmesh.new()
        return self.bms[m]

    def box(self, m, x0, x1, za, zb, h0, h1):
        """x0..x1 yanal; za..zb three-z (ön −, arka +); h0..h1 zeminden yükseklik."""
        bm = self.bm(m)
        xs = sorted((x0, x1))
        ys = sorted((-za, -zb))
        zs = sorted((h0, h1))
        v = {}
        for ix in (0, 1):
            for iy in (0, 1):
                for iz in (0, 1):
                    v[(ix, iy, iz)] = bm.verts.new((xs[ix], ys[iy], zs[iz]))
        for i in (0, 1):
            bm.faces.new([v[(i, 0, 0)], v[(i, 0, 1)], v[(i, 1, 1)], v[(i, 1, 0)]])
            bm.faces.new([v[(0, i, 0)], v[(1, i, 0)], v[(1, i, 1)], v[(0, i, 1)]])
            bm.faces.new([v[(0, 0, i)], v[(1, 0, i)], v[(1, 1, i)], v[(0, 1, i)]])

    def prism(self, m, pts, plane, a0, a1):
        """plane 'xz': (x, yükseklik) çokgeni three-z aralığında (a0..a1) kalınlaştırılır;
        'yz': (three-z, yükseklik) çokgeni x yönünde a0..a1; 'xy': (x, three-z) çokgeni yükseklik a0..a1 arasında."""
        bm = self.bm(m)

        def mk(p, a):
            if plane == 'xz':
                return (p[0], -a, p[1])
            if plane == 'yz':
                return (a, -p[0], p[1])
            return (p[0], -p[1], a)
        lo = [bm.verts.new(mk(p, a0)) for p in pts]
        hi = [bm.verts.new(mk(p, a1)) for p in pts]
        n = len(pts)
        bm.faces.new(lo)
        bm.faces.new(list(reversed(hi)))
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))

    def cyl(self, m, x, h, r, za, zb, sides=14):
        """Vagon boyunca (three-z) uzanan silindir; merkez (x, h)."""
        bm = self.bm(m)
        ring = [(x + r * math.cos(2 * math.pi * i / sides), h + r * math.sin(2 * math.pi * i / sides)) for i in range(sides)]
        lo = [bm.verts.new((px, -za, pz)) for px, pz in ring]
        hi = [bm.verts.new((px, -zb, pz)) for px, pz in ring]
        bm.faces.new(lo)
        bm.faces.new(list(reversed(hi)))
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))

    # ---- yardımcı: pencere aralıkları ---------------------------------------------------------------------------
    def spans(self):
        """Pencere aralarındaki duvar parçaları (three-z): [(a, b)] ve pencere aralıkları [(a, b)]."""
        P = self.P
        z0, z1 = -P['len'] / 2, P['len'] / 2
        wins = [(w - P['winW'] / 2, w + P['winW'] / 2) for w in sorted(P['windows'])]
        edges = [z0]
        for a, b in wins:
            edges += [a, b]
        edges.append(z1)
        bays = [(edges[i], edges[i + 1]) for i in range(0, len(edges), 2) if edges[i + 1] - edges[i] > 0.01]
        return bays, wins

    # ---- parçalar -----------------------------------------------------------------------------------------------
    def floor(self):
        P, HW, OH = self.P, self.P['hw'], self.P['oh']
        L = P['len']
        z0, z1 = -L / 2, L / 2
        self.box('ahsap_koyu', -OH, OH, z0, z1, -0.16, -0.012)
        # döşeme tahtaları: boyuna, üst yüz TAM y=F (h=0), kenarları pahlı (aralarında koyu derz)
        W = HW + 0.04
        n = int(math.ceil(2 * W / 0.25))
        pitch = 2 * W / n
        for i in range(n):
            xa = -W + i * pitch + 0.003
            xb = -W + (i + 1) * pitch - 0.003
            c = 0.004
            self.prism('ahsap', [(xa, -0.05), (xb, -0.05), (xb, -c), (xb - c, 0.0), (xa + c, 0.0), (xa, -c)], 'xz', z0, z1)
        # halı yolluk + örgü kenarlık
        self.box('hali', -0.45, 0.45, z0 + 0.2, z1 - 0.2, 0.0, 0.010)
        for s in (-1, 1):
            self.box('halikenar', s * 0.40, s * 0.43, z0 + 0.2, z1 - 0.2, 0.010, 0.0125)
            self.box('halikenar', s * 0.44, s * 0.45, z0 + 0.2, z1 - 0.2, 0.010, 0.0125)
        for zz in (z0 + 0.2, z1 - 0.2):
            self.box('halikenar', -0.45, 0.45, zz - 0.015 * (1 if zz < 0 else -1), zz, 0.010, 0.0125)

    def chassis(self):
        """Şasi altı: I profilli boyuna kirişler, çapraz kirişler, baş kirişleri, fren silindiri, hava deposu, akü kutuları, gergi çubukları."""
        P = self.P
        L = P['len']
        za, zb = -(L / 2 - 0.25), (L / 2 - 0.25)
        zt, zb_ = -0.16, -0.46
        for x in (-0.46, 0.46):
            # I kesit (xz): üst/alt flanş 0.14, gövde 0.025
            w, f, t = 0.07, 0.025, 0.0125
            pts = [(x - w, zt), (x + w, zt), (x + w, zt - f), (x + t, zt - f), (x + t, zb_ + f), (x + w, zb_ + f),
                   (x + w, zb_), (x - w, zb_), (x - w, zb_ + f), (x - t, zb_ + f), (x - t, zt - f), (x - w, zt - f)]
            self.prism('koyu', pts, 'xz', za, zb)
        self.box('koyu', -0.07, 0.07, za, zb, -0.40, -0.16)  # orta boyuna kiriş
        # çapraz kirişler
        z = za + 0.3
        while z < zb - 0.2:
            self.box('koyu', -0.62, 0.62, z - 0.04, z + 0.04, -0.40, -0.20)
            z += 1.2
        # baş kirişleri (tampon tarafı)
        for sgn in (-1, 1):
            e = sgn * (L / 2 - 0.12)
            self.box('celik', -0.92, 0.92, e - 0.07, e + 0.07, -0.45, -0.18)
        # gergi çubukları (truss rod): iki yanda boyuna ince çubuk + uç dikmeleri
        for s in (-1, 1):
            self.box('celik', s * 0.66, s * 0.68, za + 0.6, zb - 0.6, -0.52, -0.50)
            for e in (za + 0.6, zb - 0.6):
                self.box('celik', s * 0.60, s * 0.68, e - 0.02, e + 0.02, -0.52, -0.2)
        # hava deposu, fren silindiri, akü kutuları (vagonun ortasında)
        self.cyl('celik', 0.0, -0.31, 0.13, -0.9, 0.9, 16)
        self.cyl('koyu', 0.3, -0.31, 0.09, -1.55, -1.15, 12)
        for s in (-1, 1):
            self.box('koyu', s * 0.50, s * 0.64, 1.2, 2.0, -0.45, -0.2)
            self.box('celik', s * 0.50, s * 0.64, 1.18, 2.02, -0.22, -0.2)

    def side_walls(self):
        P, C = self.P, self.C
        HW, OH, L = P['hw'], P['oh'], P['len']
        t = C['wall']
        XO = OH + 0.025
        z0, z1 = -L / 2, L / 2
        sill, top, H = C['winSill'], C['winTop'], C['height']
        bays, wins = self.spans()
        rivet_items = []
        # direk/panel sırası: pencere aralarının orta noktaları
        seams = []
        if wins:
            for (a1, b1), (a2, b2) in zip(wins, wins[1:]):
                seams.append((b1 + a2) / 2)
        else:
            k = 1
            while z0 + 1.2 * k < z1 - 0.5:
                seams.append(z0 + 1.2 * k)
                k += 1
        for s in (-1, 1):
            # ---- iç yan duvar (x TAM ±HW iç yüz)
            self.box('panel', s * HW, s * (HW + t), z0, z1, 0.0, sill)
            self.box('krem', s * HW, s * (HW + t), z0, z1, top, H)
            for a, b in bays:
                self.box('krem', s * HW, s * (HW + t), a, b, sill, top)
            # lambri: süpürgelik, korkuluk çıtası ve dikmeler (iç yüzde 1.5 cm çıkıntı)
            self.box('ahsap', s * (HW - 0.015), s * HW, z0, z1, 0.0, 0.12)
            self.box('ahsap', s * (HW - 0.012), s * HW, z0, z1, 0.74, 0.79)
            k = 0
            zz = z0 + 0.55
            while zz < z1 - 0.3:
                self.box('ahsap', s * (HW - 0.012), s * HW, zz - 0.025, zz + 0.025, 0.12, 0.74)
                zz += 1.0
            # pencere denizliği (pirinç profil, iç yüze 5 cm taşar) + tavan silmesi
            self.prism('pirinc', [(s * (HW - 0.05), sill - 0.01), (s * HW, sill - 0.01), (s * HW, sill + 0.04), (s * (HW - 0.03), sill + 0.04),
                                  (s * (HW - 0.05), sill + 0.02)], 'xz', z0, z1)
            self.prism('krem', [(s * HW, H), (s * (HW - 0.07), H), (s * (HW - 0.07), H - 0.035), (s * (HW - 0.03), H - 0.075), (s * HW, H - 0.085)],
                       'xz', z0, z1)
            # pencere iç pervazı (ahşap kasa)
            for a, b in wins:
                cw = 0.05
                self.box('ahsap', s * (HW - 0.02), s * HW, a - cw, a, sill - 0.05, top + cw)
                self.box('ahsap', s * (HW - 0.02), s * HW, b, b + cw, sill - 0.05, top + cw)
                self.box('ahsap', s * (HW - 0.02), s * HW, a, b, top, top + cw)
                self.box('ahsap', s * (HW - 0.02), s * HW, a, b, sill - 0.05, sill - 0.01)
            # ---- dış kaplama (x TAM ±(OH+0.025) dış yüz); pencere_cercevesi bu yüzeye +3 mm dışarıda oturur
            self.box('body', s * (HW + t), s * XO, z0, z1, -0.30, sill)
            self.box('body', s * (HW + t), s * XO, z0, z1, top, H)
            for a, b in bays:
                self.box('body', s * (HW + t), s * XO, a, b, sill, top)
            tx = XO + 0.02
            # kuşak şeritleri (trim): alt kuşak, süs kuşağı (saçak altı) ve pencere aralarında denizlik şeridi
            self.box('trim', s * (XO - 0.005), s * tx, z0, z1, 0.0, 0.09)
            self.box('trim', s * (XO - 0.005), s * tx, z0, z1, H - 0.13, H - 0.04)
            self.box('trim', s * (XO - 0.005), s * tx, z0, z1, -0.30, -0.26)
            for a, b in bays:
                if b - a > 0.3:
                    self.box('trim', s * (XO - 0.005), s * (XO + 0.015), a, b, sill - 0.04, sill + 0.04)
            # pano dikmeleri (trim): pencere aralarının ortasında alt ve üst panelde
            for zs in seams:
                self.box('trim', s * (XO - 0.005), s * (XO + 0.012), zs - 0.03, zs + 0.03, 0.09, 0.66 if wins else H - 0.13)
                if wins:
                    self.box('trim', s * (XO - 0.005), s * (XO + 0.012), zs - 0.03, zs + 0.03, 2.56, H - 0.13)
            # perçin sıraları (kuşakların üstünde)
            zz = z0 + 0.25
            while zz < z1 - 0.1:
                rivet_items.append(((s * tx, -zz, 0.045), (s, 0, 0)))
                rivet_items.append(((s * tx, -zz, H - 0.085), (s, 0, 0)))
                zz += 0.3
            # tepe kapağı + saçak: çatı yayının altına giren ve duvar tepesini örten profil
            self.prism('trim', [(s * 1.0, H - 0.01), (s * (OH + 0.05), H - 0.01), (s * (OH + 0.05), H + 0.04), (s * (OH + 0.028), H + 0.085),
                                (s * 1.0, H + 0.085)], 'xz', z0 - 0.07, z1 + 0.07) if not P['glassRoof'] else None
        self.extra.append(('perc_yan', rivet_items))

    def roof(self):
        P, C = self.P, self.C
        HW, OH, L = P['hw'], P['oh'], P['len']
        H = C['height']
        z0, z1 = -L / 2, L / 2
        if P['glassRoof']:
            # cam tavan çerçevesi (cam kodda): pirinç duvar üstü rayları, dikmeler, çapraz kirişler, üst çerçeve
            for s in (-1, 1):
                self.box('pirinc', s * (HW - 0.05), s * (HW + 0.05), z0, z1, H - 0.05, H + 0.05)
                self.box('pirinc', s * (HW - 0.04), s * (HW + 0.04), z0, z1, H + 0.31, H + 0.39)
                self.box('pirinc', s * (HW - 0.02), s * (HW + 0.02), z0, z1, H + 0.14, H + 0.17)
                self.box('trim', s * (HW + 0.05), s * (OH + 0.05), z0 - 0.07, z1 + 0.07, H - 0.02, H + 0.05)
            z = z0 + 1.0
            while z < z1:
                for s in (-1, 1):
                    self.box('pirinc', s * (HW - 0.04), s * (HW + 0.04), z - 0.04, z + 0.04, H, H + 0.31)
                self.box('pirinc', -HW, HW, z - 0.04, z + 0.04, H + 0.31, H + 0.39)
                z += 1.6
            return
        # tavan (krem): iç yüz TAM F+H
        self.box('krem', -(OH + 0.0), OH + 0.0, z0 - 0.06, z1 + 0.06, H, H + 0.04)
        z = z0 + 0.9
        while z < z1 - 0.5:
            self.prism('ahsap', [(z - 0.075, H), (z + 0.075, H), (z + 0.05, H - 0.06), (z - 0.05, H - 0.06)], 'yz', -HW, HW)
            self.box('pirinc', -HW, HW, z - 0.012, z + 0.012, H - 0.068, H - 0.06)
            z += 1.4
        # kavisli çatı: merkez H-1.25, yarıçap 1.7*OH/1.45, ±0.95 rad yayı; H+0.04 düzleminde kesik
        R = 1.7 * OH / 1.45
        cz = H - 1.25
        floor_z = H + 0.04
        th = math.acos((floor_z - cz) / R)
        N = 28

        def arc(r, k):
            return [(r * math.sin(-th + 2 * th * i / N), cz + r * math.cos(-th + 2 * th * i / N)) for i in range(N + 1)]
        pts = arc(R, 0)
        self.prism('body', pts, 'xz', z0 - 0.07, z1 + 0.07)
        # çatı dikiş çıtaları (enine): kenarlarda ince kabartma
        z = z0 + 0.8
        while z < z1 - 0.4:
            outer = arc(R + 0.014, 0)
            inner = arc(R - 0.01, 0)
            poly = outer + list(reversed(inner))
            self.prism('trim', poly, 'xz', z - 0.03, z + 0.03)
            z += 1.6

    def end_walls(self):
        P, C = self.P, self.C
        HW, OH, L = P['hw'], P['oh'], P['len']
        t = C['wall']
        h = t / 2
        H = C['height']
        dh = C['doorHalf']
        XO = OH + 0.025
        for e in P['ends']:
            zc = e['z'] * L / 2
            za, zb = zc - h, zc + h
            if e['kind'] == 'door':
                for s in (-1, 1):
                    # 1 cm geri: kasa iç yüzü (x = dh) tek başına görünür, panel yüzüyle çakışıp titremez
                    self.box('panel', s * (dh + 0.01), s * XO, za, zb, 0.0, H)
                    # lambri çerçevesi iki yüzde
                    xa, xb = dh + 0.1, XO - 0.1
                    for fz, d in ((za, -1), (zb, 1)):
                        self.frame_ring(s, xa, xb, 0.25, 1.95, fz, d)
                        self.frame_ring(s, xa, xb, 2.1, H - 0.2, fz, d)
                self.box('krem', -(dh + 0.01), dh + 0.01, za, zb, 2.16, H)  # alt yüzü pirinç başlığın içinde kalır
                # pirinç kasa (açıklık TAM ±doorHalf x 2.15)
                for s in (-1, 1):
                    self.box('pirinc', s * dh, s * (dh + 0.06), za - 0.02, zb + 0.02, 0.0, 2.21)
                self.box('pirinc', -(dh + 0.06), dh + 0.06, za - 0.02, zb + 0.02, 2.15, 2.21)
                self.box('pirinc', -(dh + 0.1), dh + 0.1, za - 0.03, zb + 0.03, 2.21, 2.25)
            elif e['kind'] == 'glass':
                self.box('panel', -XO, XO, za, zb, 0.0, 1.0)
                self.box('koyu', -XO, XO, za, zb, 2.5, H)
                for x in (-(HW + 0.05), 0.0, HW + 0.05):
                    self.box('koyu', x - 0.06, x + 0.06, za, zb, 1.0, 2.5)
                for s in (-1, 1):
                    xa, xb = 0.06, HW - 0.01
                    self.box('pirinc', s * xa, s * xb, za - 0.015, zb + 0.015, 0.98, 1.02)
                    self.box('pirinc', s * xa, s * xb, za - 0.015, zb + 0.015, 2.48, 2.52)
                    self.frame_ring(s, 0.35, HW - 0.4, 0.15, 0.85, za if e['z'] < 0 else zb, -1 if e['z'] < 0 else 1)
            else:
                self.box('panel', -XO, XO, za, zb, 0.0, H)
                for i in range(3):
                    cx = (i - 1) * (2 * XO) / 3
                    for fz, d in ((za, -1), (zb, 1)):
                        self.frame_ring(1, cx - 0.4, cx + 0.4, 0.25, 1.4, fz, d)
                        self.frame_ring(1, cx - 0.4, cx + 0.4, 1.6, H - 0.2, fz, d)
            # tavan silmesi uç duvarda
            # (vagonun İÇİNE doğru 3 cm; yalnız iç yüzün önünde durur, duvar yüzüyle aynı düzlemde yüz bırakmaz)
            if e['z'] < 0:
                self.box('krem', -HW, HW, zb, zb + 0.03, H - 0.085, H)
            else:
                self.box('krem', -HW, HW, za - 0.03, za, H - 0.085, H)
        # köşe dikmeleri (trim) — dış yüzde 1.5 cm taşar
        for sx in (-1, 1):
            for ez in (-1, 1):
                zc = ez * L / 2
                self.box('trim', sx * (OH - 0.07), sx * (XO + 0.02), zc - 0.075, zc + 0.075, -0.30, H)

    def frame_ring(self, s, xa, xb, h0, h1, zface, d):
        """Çıtalı pano çerçevesi (ahşap): x (xa..xb) * s, yükseklik h0..h1; yüzeyden d yönünde (three-z) 1.4 cm çıkar."""
        w = 0.035
        za, zb = zface, zface + d * 0.014
        X = lambda a, b: (s * a, s * b)
        self.box('ahsap', *X(xa, xb), za, zb, h0, h0 + w)
        self.box('ahsap', *X(xa, xb), za, zb, h1 - w, h1)
        self.box('ahsap', *X(xa, xa + w), za, zb, h0 + w, h1 - w)
        self.box('ahsap', *X(xb - w, xb), za, zb, h0 + w, h1 - w)

    # ---- çıkış ------------------------------------------------------------------------------------------------
    def emit(self):
        by = {}
        for m, bm in self.bms.items():
            bw, smooth = STYLE.get(m, (0.0, False))
            o = obj_from_bm(m + '_p', bm, self.mats[m], smooth)
            if bw:
                mod = o.modifiers.new('bevel', 'BEVEL')
                mod.width = bw
                mod.segments = 1
                mod.limit_method = 'ANGLE'
                mod.harden_normals = True
            by.setdefault(m, []).append(o)
        for name, items in self.extra:
            if items:
                by.setdefault('pirinc', []).append(rivets(name, items, self.mats['pirinc'], r=0.016, h=0.012, n=4))
        for m, objs in by.items():
            join(m, objs)


def build_shell(key, budget=10000):
    reset()
    sh = Shell(key)
    sh.floor()
    sh.chassis()
    sh.side_walls()
    sh.roof()
    sh.end_walls()
    sh.emit()
    P = sh.P
    L, OH = P['len'], P['oh']
    # önizleme: dışarıdan üç-çeyrek, yandan, içeriden
    side_render([('dis', (L * 0.55, -L * 0.8, 2.2), (0, 0, 1.2), 30),
                 ('ic', (0.0, L / 2 - 0.4, 1.6), (0, -L / 2, 1.4), 22)],
                [((6.0, -8.0, 7.0), (0, 0, 1.0), 2500, 8.0), ((-7.0, 6.0, 6.0), (0, 0, 1.0), 1500, 8.0),
                 ((0.0, 0.0, 3.0), (0, 0, 0.0), 260, 1.4), ((0.0, -L / 3, 3.0), (0, 0, 0.0), 200, 1.4)])
    finish(budget=budget, lods=False)

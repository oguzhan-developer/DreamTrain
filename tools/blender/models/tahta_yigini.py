# İstiflenmiş çam kalas yığını. Orijin: yığının zemindeki merkezi; uzun kenar Y'de, +X (0.13) duvara yaslanır.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bmesh
import dtmodel
from dtmodel import *

dtmodel.PREVIEW_DIR_VEC = (1.0, -1.1, 0.7)

reset()
cam1 = mat('cam', '#b08050', rough=0.7)
cam2 = mat('cam_koyu', '#9c6d3f', rough=0.72)
halka_m = mat('yillik_halka', '#6b4524', rough=0.8)
ahsap = mat('ahsap', '#4a2e1a', rough=0.6)
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
G = {cam1: [], cam2: [], halka_m: [], ahsap: [], demir: []}


def add(m, o):
    G[m].append(o)
    return o


def B(m, name, x0, x1, y0, y1, z0, z1, bevel=0.0):
    return add(m, box(name, size=(x1 - x0, y1 - y0, z1 - z0), loc=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
                      material=m, bevel=bevel))


def xf(x, y, cx, cy, yaw):
    c, s = math.cos(yaw), math.sin(yaw)
    return (cx + x * c - y * s, cy + x * s + y * c)


def plank(name, m, w, L, z0, z1, cx, cy, yaw, bow, n):
    """Y boyunca n dilimli kalas; bow: ortada X'e doğru eğilme (m)."""
    bm = bmesh.new()
    st = []
    for k in range(n + 1):
        t = k / n
        y = -L / 2 + L * t
        off = bow * (1 - (2 * t - 1) ** 2)
        ring = []
        for (x, z) in ((-w / 2, z0), (w / 2, z0), (w / 2, z1), (-w / 2, z1)):
            px, py = xf(x + off, y, cx, cy, yaw)
            ring.append(bm.verts.new((px, py, z)))
        st.append(ring)
    for k in range(n):
        a, b = st[k], st[k + 1]
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(st[0])))
    bm.faces.new(st[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o = dtmodel._finish_obj(o, name, m, 0.0035, True)
    o.modifiers['bevel'].segments = 1
    return add(m, o)


# katlar: (kalınlık dilimi, merkez x, merkez y, yaw°, boy, en, bow, malzeme)
TOP0 = 0.04
layers = [
    (0.004, 0.004, 0.0, 1.40, 0.236, 0.000, cam1),
    (-0.005, -0.030, -2.2, 1.38, 0.230, 0.006, cam2),
    (0.006, 0.022, 1.6, 1.42, 0.234, -0.008, cam1),
    (-0.002, -0.018, -1.0, 1.36, 0.228, 0.000, cam2),
    (0.005, 0.034, 2.4, 1.41, 0.236, 0.010, cam1),
    (-0.004, -0.012, -1.5, 1.39, 0.232, -0.005, cam2),
]
T = 0.06
rings_bm = bmesh.new()
for i, (dx, dy, yaw_d, L, w, bow, m) in enumerate(layers):
    z0 = TOP0 + i * T
    yaw = math.radians(yaw_d)
    plank('kalas%d' % i, m, w, L, z0, z0 + T - 0.002, dx, dy, yaw, bow, 5 if abs(bow) > 0.004 else 1)
    # uç yüzlerde yıllık halkalar
    for sgn in (-1, 1):
        ye = sgn * L / 2 + sgn * 0.0006
        zc = z0 + (T - 0.002) / 2
        for (a, b, ox, oz) in ((w * 0.38, 0.021, 0.0, 0.0), (w * 0.22, 0.011, 0.012 * (1 if i % 2 else -1), 0.003)):
            N = 10
            pts_in, pts_out = [], []
            for k in range(N):
                ph = 2 * math.pi * k / N
                for (aa, bb, lst) in ((a - 0.0013, b - 0.0007, pts_in), (a + 0.0013, b + 0.0007, pts_out)):
                    px, py = xf(aa * math.cos(ph) + ox, ye, dx, dy, yaw)
                    lst.append(rings_bm.verts.new((px, py, zc + bb * math.sin(ph) + oz)))
            for k in range(N):
                k2 = (k + 1) % N
                q = (pts_in[k], pts_out[k], pts_out[k2], pts_in[k2])
                rings_bm.faces.new(q if sgn < 0 else tuple(reversed(q)))
me = bpy.data.meshes.new('halkalar')
rings_bm.to_mesh(me)
rings_bm.free()
ro = bpy.data.objects.new('halkalar', me)
bpy.context.collection.objects.link(ro)
add(halka_m, dtmodel._finish_obj(ro, 'halkalar', halka_m, 0, False))

# altta iki koyu takoz
for y in (-0.5, 0.5):
    B(ahsap, 'takoz', -0.11, 0.11, y - 0.045, y + 0.045, 0.0, TOP0, bevel=0.004)

# ortadan geçen demir kuşak + tokası
SY, SW, ST = 0.05, 0.034, 0.005
xo = 0.1285
ztop = TOP0 + 6 * T - 0.002
zb = TOP0 - 0.004
B(demir, 'kusak_ust', -xo, xo, SY - SW / 2, SY + SW / 2, ztop, ztop + ST, bevel=0.0012)
B(demir, 'kusak_alt', -xo, xo, SY - SW / 2, SY + SW / 2, zb, zb + ST, bevel=0.0012)
for sx in (-1, 1):
    x0, x1 = sorted((sx * (xo - ST), sx * xo))
    B(demir, 'kusak_yan', x0, x1, SY - SW / 2, SY + SW / 2, zb, ztop + ST, bevel=0.0012)
B(demir, 'toka', -0.03, 0.03, SY - 0.022, SY + 0.022, ztop + ST, ztop + ST + 0.004, bevel=0.0015)
for sx in (-1, 1):
    add(demir, cyl('perc', r=0.0045, h=0.004, loc=(sx * 0.02, SY, ztop + ST + 0.006), sides=8, material=demir))

for m, objs in G.items():
    if objs:
        join('yigin_' + m.name, objs)
finish(budget=3000)

"""Bulut Ovası: heykelsi bulut kümeleri ve uzak kümülüs kulesi (models/bulut_{kume_a,kume_b,kumulus}.py).

Bulut = büyük loblar + üstlerinde orta ve küçük loblar → voxel birleşimi → karnabahar kabartısı → yumuşatma → sadeleştirme.
Altı düzce ve gölgeli, üstü kabarık. Tek yuva: 'bulut'; bütün gölge köşe renginde (bake_ao + dikey geçiş).
"""
from bulut_ortak import *  # noqa: F401,F403


def _lobes(core, rnd, mid=9, small=5, kmid=(0.42, 0.6), ksmall=(0.36, 0.5), up=0.0):
    """core: [(x, y, z, r)]. Her lobun üst yüzeyine kabarcıklar eker."""
    out = list(core)
    for x, y, z, r in core:
        for i in range(mid):
            a = i * 2.39996 + rnd.uniform(-0.4, 0.4)
            h = rnd.uniform(up - 0.15, 1.0)
            q = math.sqrt(max(0, 1 - h * h))
            d = V((q * math.cos(a), q * math.sin(a), h))
            r2 = r * rnd.uniform(*kmid)
            c = V((x, y, z)) + d * r * 0.78
            out.append((c.x, c.y, c.z, r2))
            for j in range(small):
                d2 = (d + V((rnd.gauss(0, 0.7), rnd.gauss(0, 0.7), rnd.gauss(0.15, 0.6)))).normalized()
                c2 = c + d2 * r2 * 0.8
                out.append((c2.x, c2.y, c2.z, r2 * rnd.uniform(*ksmall)))
    return out


def _cloud(name, lobes, voxel, tris, base=0.0, squash=0.35, bump=0.1, freq=1.0, smooth_it=5):
    bm = bmesh.new()
    for x, y, z, r in lobes:
        if r > voxel * 1.6:
            bmesh.ops.create_icosphere(bm, subdivisions=2 if r < voxel * 9 else 3, radius=r, matrix=Matrix.Translation((x, y, z)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(M('bulut', 1.0))
    dtmodel._select(o)
    m = o.modifiers.new('r', 'REMESH')
    m.mode, m.voxel_size = 'VOXEL', voxel
    bpy.ops.object.modifier_apply(modifier='r')
    # karnabahar kabartısı: hücresel gürültü (yuvarlak tepe, keskin vadi) üst yüzeyde güçlü
    o.data.update()
    nrm = [v.normal.copy() for v in o.data.vertices]
    for v, n in zip(o.data.vertices, nrm):
        p = v.co * freq
        d1 = noise.voronoi(p, distance_metric='DISTANCE')[0][0]
        d2 = noise.voronoi(p * 2.3 + V((5, 3, 1)), distance_metric='DISTANCE')[0][0]
        k = bump * (0.35 + 0.65 * smooth(-0.3, 0.5, n.z))
        v.co += n * k * ((0.55 - d1) + 0.45 * (0.55 - d2))
        if v.co.z < base:                       # düzce taban
            v.co.z = base + (v.co.z - base) * squash
    m = o.modifiers.new('s', 'SMOOTH')
    m.factor, m.iterations = 0.5, smooth_it
    bpy.ops.object.modifier_apply(modifier='s')
    for p in o.data.polygons:
        p.use_smooth = True
    hi = bpy.data.objects.new('hi', o.data.copy())
    bpy.context.collection.objects.link(hi)
    o.data.calc_loop_triangles()
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = min(1.0, tris / len(o.data.loop_triangles))
    bpy.ops.object.modifier_apply(modifier='d')
    # sık ağın normalleri seyrek ağa: az üçgenle yumuşak ve ayrıntılı gölge
    m = o.modifiers.new('n', 'DATA_TRANSFER')
    m.object, m.use_loop_data, m.data_types_loops = hi, True, {'CUSTOM_NORMAL'}
    m.loop_mapping = 'POLYINTERP_NEAREST'
    bpy.ops.object.modifier_apply(modifier='n')
    bpy.data.objects.remove(hi)
    return o


def _shade(o, zlo, zhi, low=(0.80, 0.76, 0.93)):
    """Dikey geçiş: karnı lavanta, tepesi beyaz; düşük frekanslı hafif leke."""
    def fn(p, n, slot):
        t = smooth(zlo, zhi, p.z + 0.12 * (zhi - zlo) * fbm(p, 0.5))
        c = mixc(low, (1.0, 1.0, 1.0), t)
        return mul(c, 0.94 + 0.06 * smooth(-0.6, 0.6, n.z))
    tint(o, fn)


def kume_a():
    """Yayvan, üç tepeli küme (~13 × 7 × 5 m)."""
    begin((0.35, -1.0, 0.18), 2.3)
    rnd = random.Random(11)
    core = [(-4.2, 0.2, 0.5, 1.5), (-1.9, -0.4, 1.2, 2.1), (0.7, 0.4, 1.9, 2.5), (3.2, -0.2, 0.9, 1.8), (5.2, 0.3, 0.4, 1.2),
            (-0.6, 1.5, 0.7, 1.7), (1.9, -1.6, 0.5, 1.4), (-3.1, -1.4, 0.3, 1.1)]
    o = _cloud('kume', _lobes(core, rnd), 0.16, 4400, base=-0.5, bump=0.22, freq=1.1)
    _shade(o, -0.8, 3.4)
    done(4600, 1.6, 0.75, lods=True)


def kume_b():
    """Dik, kabaran küme (~9 × 7 × 8 m)."""
    begin((0.35, -1.0, 0.18), 2.3)
    rnd = random.Random(29)
    core = [(-0.3, 0.0, 1.8, 2.6), (1.0, 0.2, 4.1, 2.1), (-0.5, -0.1, 5.2, 1.6), (-3.0, 0.4, 0.9, 1.9), (3.4, -0.3, 1.3, 1.9), (5.2, 0.4, 0.3, 1.2),
            (-0.9, -1.7, 0.6, 1.5), (0.8, 1.9, 0.6, 1.6), (-1.8, 0.3, 3.2, 1.5), (-4.8, 0, 0.2, 1.1)]
    o = _cloud('kume', _lobes(core, rnd), 0.16, 4400, base=-0.5, bump=0.22, freq=1.1)
    _shade(o, -0.8, 5.0)
    done(4600, 1.8, 0.75, lods=True)


def kumulus():
    """Uzak dev kümülüs kulesi (1 birim = 10 m; oyunda ölçeklenir): geniş taban, üst üste kabaran kuleler."""
    begin((0.2, -1.0, 0.1), 2.3)
    rnd = random.Random(5)
    core = [(-9, 0, 0.6, 2.2), (-6.2, 0.6, 1.4, 2.8), (-3.0, 0, 2.6, 3.4), (0.4, 0.4, 3.8, 3.9), (0.9, 0, 7.6, 3.1), (0.2, 0.3, 10.7, 2.4), (1.2, 0, 13.0, 1.7),
            (4.2, 0, 2.6, 3.2), (4.9, 0.2, 5.6, 2.2), (7.4, 0.4, 1.2, 2.5), (10.0, 0, 0.5, 1.8), (-3.6, 0.2, 5.9, 2.1), (12.6, 0, 0.1, 1.2), (-11.6, 0, 0.1, 1.3)]
    o = _cloud('kumulus', _lobes(core, rnd, mid=10, small=5, up=0.05), 0.24, 9000, base=-1.0, bump=0.5, freq=0.8)
    _shade(o, -1.0, 9.0, low=(0.86, 0.80, 0.93))
    done(9500, 2.6, 0.8)

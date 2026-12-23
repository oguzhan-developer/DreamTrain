"""Rüya Treni — Blender model yardımcıları.

Model betikleri (tools/blender/models/*.py) bu modülü içe aktarır:

    from dtmodel import *
    reset()
    m = mat('pirinc', '#c9a227', metal=0.8, rough=0.35)
    box('govde', size=(1, 0.5, 0.5), loc=(0, 0, 0.25), material=m, bevel=0.03)
    finish()   # GLB'yi public/models/<ad>.glb'ye, önizlemeyi tools/blender/previews/<ad>.png'ye yazar

Birimler metredir; Blender Z-yukarı, glTF dışa aktarımı otomatik olarak Y-yukarıya çevirir.
Oyunun stiline uyması için varsayılan gölgelendirme düz (flat) ve renkler dokusuzdur.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT_DIR = os.path.join(ROOT, 'public', 'models')
PREVIEW_DIR = os.path.join(ROOT, 'tools', 'blender', 'previews')

_materials = {}


def model_name():
    """Betik dosyasının adı = modelin adı."""
    argv = sys.argv
    for i, a in enumerate(argv):
        if a == '--python' and i + 1 < len(argv):
            return os.path.splitext(os.path.basename(argv[i + 1]))[0]
    return 'model'


def reset():
    """Sahneyi tamamen boşaltır."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()


def hex_rgb(h):
    h = h.lstrip('#')
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # sRGB -> doğrusal (Blender renkleri doğrusal ister)
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb)


def mat(name, color, metal=0.0, rough=0.75, emit=None, emit_strength=1.0, alpha=1.0):
    """Principled BSDF materyali. emit: parlayan renk (ör. fener camı)."""
    if name in _materials:
        return _materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*hex_rgb(color), 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*hex_rgb(emit), 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except AttributeError:
            m.blend_method = 'BLEND'
    _materials[name] = m
    return m


SMOOTH_ANGLE = 35  # bu açıdan keskin kenarlar sert kalır, gerisi yumuşak gölgelenir


def _finish_obj(obj, name, material, bevel, smooth, segments=3):
    obj.name = name
    if material:
        obj.data.materials.clear()
        obj.data.materials.append(material)
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = 'ANGLE'
        mod.harden_normals = True
    _select(obj)
    if smooth:
        try:
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(SMOOTH_ANGLE))
        except (AttributeError, RuntimeError):
            bpy.ops.object.shade_smooth()
    else:
        bpy.ops.object.shade_flat()
    return obj


def _select(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def box(name, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), material=None, bevel=0.0, smooth=True):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=[math.radians(r) for r in rot])
    o = bpy.context.active_object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return _finish_obj(o, name, material, bevel, smooth)


def cyl(name, r=0.5, h=1, loc=(0, 0, 0), rot=(0, 0, 0), sides=48, material=None, bevel=0.0, smooth=True, r2=None):
    """Silindir; r2 verilirse koni/kesik koni olur."""
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=r, depth=h, location=loc,
                                            rotation=[math.radians(x) for x in rot])
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=r2, depth=h, location=loc,
                                        rotation=[math.radians(x) for x in rot])
    o = bpy.context.active_object
    return _finish_obj(o, name, material, bevel, smooth)


def sphere(name, r=0.5, loc=(0, 0, 0), material=None, smooth=True, segs=48, rings=24, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return _finish_obj(o, name, material, 0, smooth)


def torus(name, R=0.5, r=0.08, loc=(0, 0, 0), rot=(0, 0, 0), material=None, smooth=True, major=64, minor=16):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=major, minor_segments=minor,
                                     location=loc, rotation=[math.radians(x) for x in rot])
    o = bpy.context.active_object
    return _finish_obj(o, name, material, 0, smooth)


def lathe(name, profile, loc=(0, 0, 0), sides=64, material=None, smooth=True, cap=True):
    """Profil döndürme (torna). profile: alttan üste [(yarıçap, z), ...] noktaları.
    Fener gövdesi, baca, vazo, kubbe gibi dönel parçalar için."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        ring = []
        for i in range(sides):
            a = 2 * math.pi * i / sides
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap:
        if profile[0][0] > 1e-6:
            bm.faces.new(list(reversed(rings[0])))
        if profile[-1][0] > 1e-6:
            bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    bpy.context.collection.objects.link(o)
    _select(o)
    return _finish_obj(o, name, material, 0, smooth)


def array_around(obj, count):
    """Nesneyi dünya Z ekseni etrafında count kez çoğaltır (ör. kafes çubukları)."""
    copies = [obj]
    for i in range(1, count):
        c = obj.copy()
        c.data = obj.data.copy()
        c.modifiers.clear()
        for m in obj.modifiers:
            nm = c.modifiers.new(m.name, m.type)
            for attr in ('width', 'segments', 'limit_method', 'harden_normals'):
                if hasattr(m, attr):
                    setattr(nm, attr, getattr(m, attr))
        bpy.context.collection.objects.link(c)
        rot = Euler((0, 0, 2 * math.pi * i / count))
        loc = Vector(obj.location)
        loc.rotate(rot)
        c.location = loc
        c.rotation_euler = (Matrix.Rotation(rot.z, 4, 'Z') @ obj.rotation_euler.to_matrix().to_4x4()).to_euler()
        copies.append(c)
    return copies


def join(name, objs):
    """Nesneleri tek nesnede birleştirir (çizim çağrısını azaltır)."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name
    return o


def _apply_modifiers():
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        _select(o)
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)


def stats():
    tris = 0
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.data.calc_loop_triangles()
            tris += len(o.data.loop_triangles)
    return tris


def export_glb(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    kw = {}
    if any(SHADE in o.data.color_attributes for o in _mesh_objs()):
        kw = dict(export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True,
                              export_yup=True, export_cameras=False, export_lights=False, **kw)


# ----------------------------------------------------------------------------- pişmiş gölge ve renk geçişi
# Köşe rengi niteliği (glTF COLOR_0). Oyunda yuva rengiyle ÇARPILIR (AssetManager.part): 1 = değişmez.
SHADE = 'Shade'


def _shade_layer(me):
    a = me.color_attributes.get(SHADE)
    if a is None:
        a = me.color_attributes.new(SHADE, 'FLOAT_COLOR', 'CORNER')
        a.data.foreach_set('color', [1.0] * (len(me.loops) * 4))
    me.color_attributes.active_color = a
    me.color_attributes.render_color_index = me.color_attributes.find(SHADE)
    return a


def _corner_data(me, a):
    """(köşe normalleri, renkler) kopyası. Renk tek tek yazılırsa Blender normalleri her erişimde yeniden hesaplar
    (dakikalar sürer): önce hepsi okunur, sonunda _write_colors ile topluca yazılır."""
    col = [0.0] * (len(me.loops) * 4)
    a.data.foreach_get('color', col)
    return [c.vector.copy() for c in me.corner_normals], col


def _write_colors(me, a, col):
    a.data.foreach_set('color', col)
    me.update()


def tint(obj, fn):
    """Yüzeye renk geçişi işler. fn(p, n, slot) -> tek sayı ya da (r, g, b) çarpan (0..1; doğrusal).
    p: dünya konumu, n: köşe normali, slot: materyal adı. Birden çok kez çağrılabilir (çarpılır)."""
    me = obj.data
    a = _shade_layer(me)
    mw = obj.matrix_world
    nm = mw.to_3x3()
    names = [m.name if m else '' for m in me.materials] or ['']
    cn, col = _corner_data(me, a)
    for p in me.polygons:
        slot = names[min(p.material_index, len(names) - 1)]
        for li in p.loop_indices:
            r = fn(mw @ me.vertices[me.loops[li].vertex_index].co, (nm @ cn[li]).normalized(), slot)
            r = (r, r, r) if isinstance(r, (int, float)) else r
            i = li * 4
            col[i:i + 4] = [max(0.0, min(1.0, col[i + k] * r[k])) for k in range(3)] + [1.0]
    _write_colors(me, a, col)


def bake_ao(dist=None, strength=0.75, rays=28, ground=0.0, skip=(), tone=(0.75, 0.88, 1.0)):
    """Tüm nesnelere ortam gölgesi pişirir (köşe başına ışın). dist: etki uzaklığı (varsayılan boyutun %10'u),
    ground: zemin düzlemi yüksekliği (None = zemin yok), skip: gölgelenmeyen yuvalar (ışıyanlar),
    tone: tam gölgede kanal oranı (soğuk gölge)."""
    from mathutils.bvhtree import BVHTree
    objs = _mesh_objs()
    verts, polys = [], []
    for o in objs:
        base = len(verts)
        verts.extend(o.matrix_world @ v.co for v in o.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in o.data.polygons)
    if not verts:
        return
    mn = Vector(map(min, *verts)) if len(verts) > 1 else verts[0]
    mx = Vector(map(max, *verts)) if len(verts) > 1 else verts[0]
    diag = (mx - mn).length
    dist = dist or diag * 0.1
    tree = BVHTree.FromPolygons(verts, polys)
    eps = diag * 0.0006
    dirs = []
    for i in range(rays):                       # kosinüs ağırlıklı yarımküre (Fibonacci)
        u = (i + 0.5) / rays
        ph = i * 2.399963
        dirs.append((math.sqrt(u) * math.cos(ph), math.sqrt(u) * math.sin(ph), math.sqrt(1 - u)))
    for o in objs:
        me = o.data
        a = _shade_layer(me)
        names = [m.name if m else '' for m in me.materials] or ['']
        mw, nm, cache = o.matrix_world, o.matrix_world.to_3x3(), {}
        cn, col = _corner_data(me, a)
        for p in me.polygons:
            if names[min(p.material_index, len(names) - 1)] in skip:
                continue
            for li in p.loop_indices:
                n = (nm @ cn[li]).normalized()
                vi = me.loops[li].vertex_index
                key = (vi, round(n.x, 2), round(n.y, 2), round(n.z, 2))
                k = cache.get(key)
                if k is None:
                    # kenara değil yüzün biraz içine: komşu yüzle sıfır mesafeli kesişmeyi önler
                    q = (mw @ me.vertices[vi].co).lerp(mw @ p.center, 0.04) + n * eps
                    t1 = n.orthogonal().normalized()
                    t2 = n.cross(t1)
                    occ = 0.0
                    for dx, dy, dz in dirs:
                        d = t1 * dx + t2 * dy + n * dz
                        h = tree.ray_cast(q, d, dist)[3]
                        if ground is not None and d.z < -1e-4 and q.z > ground:
                            g = (ground - q.z) / d.z
                            h = g if h is None else min(h, g)
                        if h is not None and h < dist:
                            occ += 1.0 - h / dist
                    k = cache[key] = min(1.0, strength * 1.5 * occ / rays)
                i = li * 4
                col[i:i + 4] = [col[i + j] * (1 - k) * (1 - k * (1 - tone[j])) for j in range(3)] + [1.0]
        _write_colors(me, a, col)


def _preview_shade(on):
    """Önizlemede pişmiş renkleri de gösterir (yalnız önizleme için; dışa aktarımdan sonra)."""
    for m in _materials.values():
        nt = m.node_tree
        b = nt.nodes.get('Principled BSDF')
        if on:
            va = nt.nodes.new('ShaderNodeVertexColor')
            va.name = 'dt_shade'
            va.layer_name = SHADE
            mx = nt.nodes.new('ShaderNodeVectorMath')
            mx.name = 'dt_mul'
            mx.operation = 'MULTIPLY'
            mx.inputs[1].default_value = b.inputs['Base Color'].default_value[:3]
            nt.links.new(va.outputs['Color'], mx.inputs[0])
            nt.links.new(mx.outputs[0], b.inputs['Base Color'])
        else:
            for n in ('dt_shade', 'dt_mul'):
                if n in nt.nodes:
                    nt.nodes.remove(nt.nodes[n])


def render_preview(path, res=768, samples=48):
    """Üç-çeyrek açıdan önizleme çizer: EEVEE (ekran kartı). MODEL_PREVIEW=cycles: işlemciyle, daha doğru ışık."""
    scene = bpy.context.scene
    objs = [o for o in scene.objects if o.type == 'MESH']
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, w))
            mx = Vector(map(max, mx, w))
    center = (mn + mx) / 2
    radius = (mx - mn).length / 2 or 1

    cam_data = bpy.data.cameras.new('cam')
    cam_data.lens = 50
    cam = bpy.data.objects.new('cam', cam_data)
    scene.collection.objects.link(cam)
    direction = Vector(globals().get('PREVIEW_DIR_VEC', (1.0, -1.25, 0.8))).normalized()
    cam.location = center + direction * radius * globals().get('PREVIEW_DIST', 3.4)
    cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    def light(name, kind, energy, loc, size=1.0):
        d = bpy.data.lights.new(name, kind)
        d.energy = energy
        if kind == 'AREA':
            d.size = size * radius * 2
        o = bpy.data.objects.new(name, d)
        o.location = center + Vector(loc) * radius * 3
        o.rotation_euler = (center - o.location).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(o)

    light('key', 'AREA', 600 * radius * radius, (1.2, -0.8, 1.4), 1.0)
    light('fill', 'AREA', 200 * radius * radius, (-1.4, -0.6, 0.6), 1.5)
    light('rim', 'AREA', 350 * radius * radius, (-0.3, 1.5, 1.0), 0.8)

    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.09, 0.1, 0.14, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
    scene.world = world

    if os.environ.get('MODEL_PREVIEW') == 'cycles':
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'   # Intel UHD'yi Cycles desteklemez
        scene.cycles.samples = samples
        scene.cycles.use_denoising = True
    else:
        scene.render.engine = 'BLENDER_EEVEE'
        scene.eevee.taa_render_samples = samples
        scene.eevee.use_raytracing = True
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    os.makedirs(os.path.dirname(path), exist_ok=True)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


LOD_RATIOS = (0.45, 0.15)   # LOD1, LOD2 hedef üçgen oranı
LOD_MIN_TRIS = 40           # bundan küçük nesnelerde decimate atlanır
LOD2_DROP_FRAC = 0.03       # LOD2'de bbox köşegeni modelin %3'ünden küçük parçalar silinir


def _mesh_objs():
    return [o for o in bpy.context.scene.objects if o.type == 'MESH']


def _tri_count(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def _diag(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector(map(min, *pts))
    mx = Vector(map(max, *pts))
    return (mx - mn).length


def make_lod(sources, ratio, drop_small, model_diag):
    """sources: {nesne_adı: orijinal mesh}. Her nesneyi orijinal meshten ratio oranında sadeleştirir.
    Nesne adı, materyaller, orijin ve dönüşümler aynı kalır."""
    for o in list(_mesh_objs()):
        o.data = sources[o.name].copy()
        if drop_small and _diag(o) < model_diag * LOD2_DROP_FRAC:
            bpy.data.objects.remove(o)
            continue
        if _tri_count(o) < LOD_MIN_TRIS:
            continue
        _select(o)
        m = o.modifiers.new('lod', 'DECIMATE')
        m.decimate_type = 'COLLAPSE'
        m.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=m.name)


def finish(name=None, preview=True, budget=None, lods=True, ao=None):
    """Değiştiricileri uygular, GLB'yi (+ LOD'ları) dışa aktarır, önizleme çizer.
    budget: LOD0 üçgen bütçesi; aşılırsa uyarı yazar. ao: bake_ao seçenekleri (dict) — verilirse gölge pişirilir."""
    name = name or model_name()
    _apply_modifiers()
    if ao is not None:
        bake_ao(**ao)
    glb = os.path.join(OUT_DIR, name + '.glb')
    export_glb(glb)
    size_kb = os.path.getsize(glb) / 1024
    tris0 = stats()
    print(f'[model] {name}: {tris0} üçgen, {size_kb:.1f} KB -> {glb}')
    if budget is not None and tris0 > budget:
        print(f'[model] UYARI: {name} bütçeyi aşıyor ({tris0} > {budget})')
    if preview and not os.environ.get('MODEL_NO_PREVIEW'):
        png = os.path.join(PREVIEW_DIR, name + '.png')
        shaded = any(SHADE in o.data.color_attributes for o in _mesh_objs())
        if shaded:
            _preview_shade(True)
        render_preview(png)
        if shaded:
            _preview_shade(False)
        print(f'[model] önizleme -> {png}')
    if lods:
        sources = {o.name: o.data.copy() for o in _mesh_objs()}
        model_diag = max((_diag(o) for o in _mesh_objs()), default=0)
        pts = [o.matrix_world @ Vector(c) for o in _mesh_objs() for c in o.bound_box]
        if pts:
            model_diag = (Vector(map(max, *pts)) - Vector(map(min, *pts))).length
        for k, ratio in enumerate(LOD_RATIOS, start=1):
            make_lod(sources, ratio, drop_small=(k == 2), model_diag=model_diag)
            path = os.path.join(OUT_DIR, f'{name}.lod{k}.glb')
            export_glb(path)
            print(f'[model] {name} lod{k}: {stats()} üçgen, {os.path.getsize(path) / 1024:.1f} KB -> {path}')


def tube_path(name, pts, r=0.005, material=None, closed=False, sides=6, smooth=True):
    """Noktalardan geçen ince boru (kıvrım, spiral, çerçeve için). pts: [(x, y, z), ...]; sides 4+2k."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, (x, y, z) in zip(sp.points, pts):
        p.co = (x, y, z, 1)
    sp.use_cyclic_u = closed
    cu.bevel_depth = r
    cu.bevel_resolution = max(0, (sides - 4) // 2)
    cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    _select(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    return _finish_obj(o, name, material, 0, smooth)


def extrude_poly(name, pts, z0, z1, material=None, bevel=0.0, smooth=True):
    """XY çokgenini (saat yönü tersi) z0..z1 arasında kalınlaştırır."""
    import bmesh
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    _select(o)
    return _finish_obj(o, name, material, bevel, smooth)

# Müze etiketi: eğimli ahşap kama üzerinde pirinç plaka, krem yazı alanı. Orijin: raf yüzeyi; yüz -X yönüne bakar (oda), duvar +X.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (-1.0, -1.0, 0.7)
reset()
ahsap = mat('ahsap', '#4a2e1a', rough=0.5)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
krem = mat('krem', '#f4e6c4', rough=0.8)
koyu = mat('demir', '#2a2630', metal=0.6, rough=0.5)
T = math.atan(0.4)
c, s = math.cos(T), math.sin(T)

def surf(u, v, h):
    """Eğik yüzey: u = Y boyunca, v = yüzey eğimi boyunca (+ duvara doğru), h = yüzeyden yükseklik."""
    return (v * c - h * s, u, 0.02 + v * s + h * c)

def tilted(o, loc):
    o.rotation_euler = (0, -T, 0)
    dtmodel._select(o); bpy.ops.object.transform_apply(rotation=True)
    o.location = loc
    return o

# kama
bm = bmesh.new()
poly = [(-0.03, 0.0), (0.03, 0.0), (0.03, 0.032), (-0.03, 0.008)]
a = [bm.verts.new((x, -0.055, z)) for x, z in poly]
b = [bm.verts.new((x, 0.055, z)) for x, z in poly]
bm.faces.new(a); bm.faces.new(list(reversed(b)))
for i in range(4):
    j = (i + 1) % 4
    bm.faces.new((a[i], a[j], b[j], b[i]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('kama'); bm.to_mesh(me); bm.free()
o = bpy.data.objects.new('kama', me); bpy.context.collection.objects.link(o)
dtmodel._finish_obj(o, 'kama', ahsap, 0.003, False)
tilted(box('plaka', size=(0.058, 0.108, 0.004), material=pirinc, bevel=0.0012), surf(0, 0, 0.002))
tilted(box('yazi', size=(0.04, 0.086, 0.002), material=krem), surf(0, 0, 0.0045))
for k in (-1, 0, 1):
    tilted(box('satir', size=(0.0045, 0.06 - abs(k) * 0.014, 0.0015), material=ahsap, smooth=False), surf(0, k * 0.011, 0.0058))
for sy in (-1, 1):
    tilted(cyl('vida', r=0.0032, h=0.0018, sides=8, material=koyu, smooth=False), surf(sy * 0.047, 0, 0.0047))
finish(budget=500, lods=False)

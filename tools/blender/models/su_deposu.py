# Su deposu: boyalı mavi-çelik perçinli silindir, pirinç bantlar, gri çelik kubbe, pirinç huni + menteşeli kapak, -X'te seviye camı çerçevesi, +X'te musluk.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from dtmodel import *
import dtmodel, bmesh
dtmodel.PREVIEW_DIR_VEC = (-0.9, -1.0, 0.7)  # önizleme cam tarafından (-X) baksın

reset()
demir = mat('demir', '#2a2630', metal=0.6, rough=0.5)
pirinc = mat('pirinc', '#d9a441', metal=0.9, rough=0.3)
mavi = mat('mavi_celik', '#3f6f8f', metal=0.4, rough=0.5)
gri = mat('gri_celik', '#8a8f99', metal=0.7, rough=0.4)

R = 0.27
S = 28


def pol(r, a_deg, z):
    a = math.radians(a_deg)
    return (r * math.cos(a), r * math.sin(a), z)


def rivet(loc, r=0.0065, m=pirinc, sc=(1, 1, 0.7)):
    return sphere('percin', r=r, loc=loc, material=m, segs=6, rings=3, scale=sc)


# ---- Gövde
lathe('govde', [(0.262, 0.03), (R, 0.04), (R, 0.71), (0.262, 0.72)], sides=S, material=mavi)

# ---- Taban halkası + ayaklar
lathe('taban', [(0.30, 0.0), (0.30, 0.03), (0.285, 0.05), (0.272, 0.05), (0.272, 0.03), (0.272, 0.0)], sides=S, material=demir)
for k in range(4):
    a = 45 + 90 * k
    x, y, _ = pol(0.29, a, 0)
    box('ayak', size=(0.08, 0.07, 0.035), loc=(x, y, 0.0175), rot=(0, 0, a), material=demir, bevel=0.005)

# ---- Pirinç bantlar (Z 0.14 ve 0.58)
for z in (0.14, 0.58):
    lathe('bant', [(0.272, z - 0.022), (0.2775, z - 0.017), (0.2775, z + 0.017), (0.272, z + 0.022)], sides=S, material=pirinc)

# ---- Dikey dikişler (+Y ve -Y), perçinli
for a in (90, 270):
    x, y, _ = pol(R + 0.004, a, 0)
    box('dikis', size=(0.012, 0.045, 0.64), loc=(x, y, 0.37), rot=(0, 0, a), material=mavi, bevel=0.003)
    for t in (-0.012, 0.012):
        for i in range(7):
            z = 0.07 + i * 0.087
            ax = math.radians(a)
            px = (R + 0.011) * math.cos(ax) - t * math.sin(ax)
            py = (R + 0.011) * math.sin(ax) + t * math.cos(ax)
            rivet((px, py, z), 0.006)

# ---- Üst kubbemsi plaka (Z 0.72..0.76)
lathe('ust_plaka', [(0.274, 0.72), (0.277, 0.728), (0.272, 0.738), (0.24, 0.744), (0.16, 0.753),
                    (0.08, 0.76), (0.05, 0.76)], sides=S, material=gri, cap=False)
lathe('plaka_alt', [(0.05, 0.72), (0.274, 0.72)], sides=S, material=gri, cap=False)
for k in range(8):
    rivet(pol(0.235, 22.5 + 45 * k, 0.748), 0.0075, pirinc, (1, 1, 0.6))

# ---- Boyun + huni
lathe('boyun', [(0.062, 0.757), (0.062, 0.77), (0.046, 0.775), (0.046, 0.832)], sides=24, material=pirinc, cap=False)
funnel_prof = [(0.045, 0.83), (0.06, 0.845), (0.085, 0.875), (0.115, 0.915), (0.145, 0.96), (0.15, 0.972),
               (0.157, 0.976), (0.158, 0.982), (0.152, 0.988), (0.145, 0.982), (0.14, 0.968),
               (0.11, 0.922), (0.08, 0.882), (0.053, 0.85), (0.038, 0.835)]
lathe('huni', funnel_prof, sides=28, material=pirinc, cap=False)
lathe('huni_dip', [(0.038, 0.835), (0.0, 0.835)], sides=24, material=demir, cap=False)

# ---- Menteşeli kapak (+Y yönünde açık)
hy, hz = 0.158, 0.982
a = math.radians(115)
rc = 0.15
c = (0, hy + rc * (-math.cos(a)), hz + rc * math.sin(a))
nrm = (0, math.sin(a), math.cos(a))
box('mentese_kulak', size=(0.05, 0.02, 0.014), loc=(0, hy, hz - 0.003), material=pirinc, bevel=0.003)
cyl('mentese_pimi', r=0.0085, h=0.07, loc=(0, hy + 0.012, hz + 0.004), rot=(0, 90, 0), sides=10, material=pirinc)
cyl('kapak', r=0.155, h=0.014, loc=c, rot=(-115, 0, 0), sides=24, material=pirinc, bevel=0.003)
cyl('kapak_dis', r=0.12, h=0.012, loc=(c[0] + nrm[0] * 0.01, c[1] + nrm[1] * 0.01, c[2] + nrm[2] * 0.01),
    rot=(-115, 0, 0), sides=24, material=gri, bevel=0.002)
sphere('kapak_topuz', r=0.022, loc=(c[0] + nrm[0] * 0.03, c[1] + nrm[1] * 0.03, c[2] + nrm[2] * 0.03),
       material=pirinc, segs=10, rings=5)

# ---- Su seviye camı çerçevesi (-X). Çubuk bölgesi (X -0.30..-0.28, |Y|<0.035, Z 0.12..0.64) BOŞ.
box('cam_plaka', size=(0.008, 0.10, 0.56), loc=(-0.276, 0, 0.38), material=demir, bevel=0.002)
for sy in (-1, 1):
    box('cam_ray', size=(0.038, 0.010, 0.52), loc=(-0.29, sy * 0.045, 0.38), material=pirinc, bevel=0.002)
for z in (0.10, 0.66):
    cyl('cam_vana', r=0.03, h=0.04, loc=(-0.29, 0, z), sides=12, material=pirinc, bevel=0.003)
    cyl('cam_vana_mil', r=0.009, h=0.04, loc=(-0.318, 0, z), rot=(0, 90, 0), sides=8, material=pirinc)
    cyl('cam_vana_volan', r=0.024, h=0.008, loc=(-0.34, 0, z), rot=(0, 90, 0), sides=16, material=pirinc)
for z in (0.13, 0.63):
    for sy in (-1, 1):
        rivet((-0.306, sy * 0.045, z), 0.006)

# ---- Musluk (+X)
cyl('musluk_flans', r=0.035, h=0.014, loc=(0.274, 0, 0.28), rot=(0, 90, 0), sides=16, material=pirinc, bevel=0.002)
cyl('musluk_boru', r=0.017, h=0.09, loc=(0.32, 0, 0.28), rot=(0, 90, 0), sides=12, material=pirinc)
cyl('musluk_gaga', r=0.016, h=0.06, loc=(0.352, 0, 0.255), sides=12, material=pirinc)
cyl('musluk_agiz', r=0.012, r2=0.021, h=0.02, loc=(0.352, 0, 0.215), sides=12, material=pirinc)
cyl('musluk_mil', r=0.006, h=0.045, loc=(0.32, 0, 0.318), sides=8, material=pirinc)
cyl('musluk_kol', r=0.008, h=0.085, loc=(0.32, 0, 0.345), rot=(90, 0, 0), sides=8, material=pirinc)
for sy in (-1, 1):
    sphere('musluk_top', r=0.0115, loc=(0.32, sy * 0.0425, 0.345), material=pirinc, segs=8, rings=4)
for o in bpy.context.scene.objects:
    for m in o.modifiers:
        if m.type == 'BEVEL':
            m.segments = 1

finish(budget=5000)

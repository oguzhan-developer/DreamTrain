"""Vagon yükseltme modelleri için ortak parçalar (three koordinatları; dtcommon üzerinden)."""
import math
from dtcommon import *


def tablecloth(cloth_m, stripe_m, trim_m):
    """Masa örtüsü: 0.84 (x) x 0.76 (z). Üst yüzey y=0.748 (masa üstünden biraz yukarı). Orijin: örtünün merkezi, y=0 masa üstü örtü yüzeyi."""
    box3('ortu', (0.84, 0.012, 0.76), (0, 0.0, 0), cloth_m, bevel=0.003)
    box3('serit', (0.84, 0.004, 0.12), (0, 0.007, 0), stripe_m, bevel=0.001)
    for sz in (-1, 1):
        box3('serit_ince', (0.84, 0.003, 0.016), (0, 0.0075, sz * 0.11), stripe_m)
    # dantel kenar: dört kenarda kabartma bant
    for sx in (-1, 1):
        box3('kenar_x', (0.016, 0.006, 0.74), (sx * 0.412, 0.008, 0), trim_m, bevel=0.002)
    for sz in (-1, 1):
        box3('kenar_z', (0.82, 0.006, 0.016), (0, 0.008, sz * 0.372), trim_m, bevel=0.002)
        # kenar dikiş noktaları
        for k in range(-8, 9):
            sphere3('nokta', 0.006, (k * 0.048, 0.011, sz * 0.372), trim_m, segs=6, rings=3)
    for sx in (-1, 1):
        for k in range(-7, 8):
            sphere3('nokta', 0.006, (sx * 0.412, 0.011, k * 0.048), trim_m, segs=6, rings=3)
    # köşe motifleri
    for sx in (-1, 1):
        for sz in (-1, 1):
            sphere3('kose_motif', 0.022, (sx * 0.37, 0.011, sz * 0.33), trim_m, scale=(1, 0.3, 1), segs=10, rings=4)

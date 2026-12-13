# Tavada pişen malzeme parçası: yassı, hafif kabarık pişmiş lokma (beyaz 'govde' materyali; oyun rengi pişmişliğe göre kodla boyar).
# Orijin: parçanın merkezi. Beklenen three.js bbox: x ±0.06, y ±0.027, z ±0.06.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from esya import *

init()
M['govde'] = mat('govde', '#ffffff', rough=0.6)
prev((0, 0, 0), 0.13)
tsph('govde', 'lokma', (0, 0, 0), (0.11, 0.05, 0.11), segs=20, rings=10)
tsph('govde', 'kabarik', (0.025, 0.012, 0.015), (0.05, 0.04, 0.045), segs=12, rings=6)
tsph('govde', 'kabarik', (-0.028, 0.008, -0.02), (0.045, 0.036, 0.04), segs=12, rings=6)
tsph('govde', 'kabarik', (0.0, 0.01, -0.035), (0.035, 0.03, 0.03), segs=10, rings=5)
fin(500)

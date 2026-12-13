# Eski sert valiz (seyahat etiketli, metal köşeli). Orijin: bavulun taban merkezi (y=0), boy X, ön yüz +Z; 'govde/koyu/acik' materyalleri oyunda bavul rengiyle kodla boyanır. Kodda raf boyunca 90° döndürülür.
# Beklenen three.js bbox: x ±0.25, y 0..0.40 (tutacak dahil), z ±0.10.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from bavul import build

build('case')

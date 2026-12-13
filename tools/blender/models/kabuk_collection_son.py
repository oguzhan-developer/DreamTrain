# Yolcu vagonu kabuğu (hw 1.6, oh 1.75, uzunluk 10 m). Orijin: vagon merkezi, zemin ÜST yüzü (oyunda y = F = 1.05).
# Beklenen three.js bbox (orijin F'ye konunca): x ±1.805 (köşe dikmeleri), y -0.46 .. çatı sırtı (F+H-1.25+2.05 = 4.0), z ±5.075 (çatı/dikmeler).
# Parametreler car_params.json'dan (node tools/blender/dump_car_params.mjs); ayrıntı: tools/blender/kabuk_yardim.py
import os, sys; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import dtmodel
from kabuk_yardim import build_shell

build_shell('collection_son')

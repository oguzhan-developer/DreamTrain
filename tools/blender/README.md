# Blender model hattı

Modeller Python betiğiyle Blender'da (5.3, arka planda) üretilir ve GLB olarak oyuna girer.

```
npm run model -- fener            # tools/blender/models/fener.py
npm run model -- --all            # hepsi
npm run model -- fener --no-preview
```

- Çıktı: `public/models/<ad>.glb` ve önizleme `tools/blender/previews/<ad>.png`
- Yardımcılar `dtmodel.py`: `mat`, `box`, `cyl`, `sphere`, `torus`, `lathe` (profil döndürme),
  `array_around`, `join`, `finish`. Birim metre, Z yukarı.
- Varsayılan kalite: 48 kenarlı silindirler, 3 segmentli pah, 35°'ye göre yumuşak gölgeleme.
- Oyunda: `import { loadModel } from '../core/AssetManager.js'` → `const o = await loadModel('fener')`.
- Blender başka yerdeyse `BLENDER_PATH` ortam değişkenini verin.

// Biyom modülü kayıt defteri. Her ana biyom src/biomes/<id>/index.js içinde varsayılan dışa aktarım olarak
// BiomeVisual'dan türeyen bir sınıf tanımlar. Mikro-biyomlar MicroBiomes.js içindedir.
import { MICRO_CLASSES } from './MicroBiomes.js';

const modules = import.meta.glob('./*/index.js', { eager: true });

export const BIOME_CLASSES = {};
for (const [path, mod] of Object.entries(modules)) {
  const cls = mod.default;
  if (!cls) continue;
  const id = cls.id || path.split('/')[1];
  BIOME_CLASSES[id] = cls;
}
Object.assign(BIOME_CLASSES, MICRO_CLASSES);

/** Biyoma özel engel görsel üreticileri: { kindId: builder } */
export function biomeObstacleBuilders() {
  const out = {};
  for (const cls of Object.values(BIOME_CLASSES)) Object.assign(out, cls.obstacles || {});
  return out;
}

export function biomePassengers(id) {
  return BIOME_CLASSES[id]?.passengers || [];
}

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectCarParams } from './carParams.mjs';

const file = join(dirname(fileURLToPath(import.meta.url)), 'car_params.json');
writeFileSync(file, JSON.stringify(collectCarParams(), null, 1) + '\n');
console.log('yazıldı:', file);

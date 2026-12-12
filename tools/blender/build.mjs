// Blender model betiklerini arka planda çalıştırır.
//   npm run model -- fener          -> tools/blender/models/fener.py
//   npm run model -- --all          -> tüm modeller
//   npm run model -- fener --no-preview
// Çıktı: public/models/<ad>.glb  +  tools/blender/previews/<ad>.png
// Blender yolu: BLENDER_PATH ortam değişkeni ya da Windows'taki varsayılan kurulum.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const modelsDir = join(here, 'models');

function findBlender() {
  if (process.env.BLENDER_PATH) return process.env.BLENDER_PATH;
  const base = 'C:/Program Files/Blender Foundation';
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((d) => d.startsWith('Blender')).sort().reverse();
    for (const d of dirs) {
      const exe = join(base, d, 'blender.exe');
      if (existsSync(exe)) return exe;
    }
  }
  return 'blender';
}

const args = process.argv.slice(2);
const noPreview = args.includes('--no-preview');
let names = args.filter((a) => !a.startsWith('--'));
if (args.includes('--all')) names = readdirSync(modelsDir).filter((f) => f.endsWith('.py')).map((f) => f.slice(0, -3));
if (!names.length) {
  console.error('Kullanım: npm run model -- <ad> [--no-preview] | --all');
  process.exit(1);
}

const blender = findBlender();
let failed = 0;
for (const name of names) {
  const script = join(modelsDir, name.replace(/\.py$/, '') + '.py');
  if (!existsSync(script)) {
    console.error(`Bulunamadı: ${script}`);
    failed++;
    continue;
  }
  const r = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', script], {
    env: { ...process.env, PYTHONPATH: here, MODEL_NO_PREVIEW: noPreview ? '1' : '' },
    encoding: 'utf8',
  });
  const out = (r.stdout || '') + (r.stderr || '');
  const lines = out.split(/\r?\n/).filter((l) => /\[model\]|Error|Traceback|^\s+File |Exception/.test(l));
  console.log(lines.join('\n'));
  if (r.status !== 0) {
    console.error(out.split(/\r?\n/).slice(-25).join('\n'));
    failed++;
  }
}
process.exit(failed ? 1 : 0);

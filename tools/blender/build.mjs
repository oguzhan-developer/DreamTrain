// Blender model betiklerini arka planda çalıştırır.
//   npm run model -- fener          -> tools/blender/models/fener.py
//   npm run model -- --all          -> tüm modeller
//   npm run model -- fener --no-preview
// Çıktı: public/models/<ad>.glb, <ad>.lod1.glb, <ad>.lod2.glb (gltfpack ile meshopt sıkıştırılır),
//        public/models/manifest.json ve tools/blender/previews/<ad>.png
// Blender yolu: BLENDER_PATH ortam değişkeni ya da Windows'taki varsayılan kurulum.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync, renameSync, unlinkSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const modelsDir = join(here, 'models');
const outDir = join(here, '..', '..', 'public', 'models');
const manifestPath = join(outDir, 'manifest.json');
const gltfpackCli = join(here, '..', '..', 'node_modules', 'gltfpack', 'cli.js');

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

// GLB'nin JSON bölümünden materyal adlarını okur.
function glbMaterials(file) {
  const b = readFileSync(file);
  const len = b.readUInt32LE(12);
  const json = JSON.parse(b.slice(20, 20 + len).toString('utf8'));
  return (json.materials || []).map((m) => m.name);
}

// GLB başlığındaki toplam uzunluk dosya boyuyla eşleşiyor mu (tam yazıldı mı)?
function validGlb(file) {
  try {
    const b = readFileSync(file);
    return b.length > 20 && b.toString('utf8', 0, 4) === 'glTF' && b.readUInt32LE(8) === b.length;
  } catch { return false; }
}

let packWarned = false;
/** Dosyayı yenisiyle değiştirir. Windows hedefi kısa süre kilitleyebilir (açık dev sunucusu, virüs tarayıcı): birkaç kez dener. */
function replaceFile(tmp, file) {
  for (let i = 0; ; i++) {
    try {
      renameSync(tmp, file);
      return;
    } catch (e) {
      if (i >= 8) {
        copyFileSync(tmp, file); // son çare: yerinde üzerine yaz
        unlinkSync(tmp);
        return;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 250);
    }
  }
}

function compress(file) {
  if (!existsSync(gltfpackCli)) {
    if (!packWarned) console.warn('UYARI: gltfpack kurulu değil, sıkıştırma atlandı (npm i -D gltfpack).');
    packWarned = true;
    return;
  }
  const tmp = file + '.tmp.glb';
  const before = glbMaterials(file);
  // Windows'ta gltfpack (wasm) ara sıra libuv assertion ile düşüyor; birkaç kez dene.
  let r;
  for (let i = 0; i < 3; i++) {
    r = spawnSync(process.execPath, [gltfpackCli, '-i', file, '-o', tmp, '-c', '-noq', '-km', '-kn'], { encoding: 'utf8' });
    if (existsSync(tmp) && validGlb(tmp)) break; // çıkış kodu güvenilmez: dosya tam yazıldıysa kabul
    if (existsSync(tmp)) unlinkSync(tmp);
  }
  if (!existsSync(tmp) || !validGlb(tmp)) {
    console.warn(`UYARI: gltfpack başarısız (${file}), sıkıştırma atlandı. ${(r.stderr || '').trim().split('\n')[0]}`);
    if (existsSync(tmp)) unlinkSync(tmp);
    return;
  }
  const after = glbMaterials(tmp);
  if (before.join('|') !== after.join('|')) {
    console.warn(`UYARI: ${file} materyal adları değişti (${before} -> ${after}), sıkıştırma atlandı.`);
    unlinkSync(tmp);
    return;
  }
  replaceFile(tmp, file);
}

const blender = findBlender();
const trisByModel = {}; // ad -> [lod0, lod1, lod2]
const budgetWarnings = [];
let failed = 0;
/** spawnSync gibi sonuç döndürür ama beklerken başka modeller de üretilebilir. */
function run(cmd, argv, opts) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    const c = spawn(cmd, argv, opts);
    c.stdout.on('data', (b) => (stdout += b));
    c.stderr.on('data', (b) => (stderr += b));
    c.on('error', (e) => resolve({ status: 1, stdout, stderr: String(e) }));
    c.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

async function buildOne(name) {
  const script = join(modelsDir, name.replace(/\.py$/, '') + '.py');
  if (!existsSync(script)) {
    console.error(`Bulunamadı: ${script}`);
    failed++;
    return;
  }
  const r = await run(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--python', script], {
    env: { ...process.env, PYTHONPATH: here, MODEL_NO_PREVIEW: noPreview ? '1' : '' },
  });
  const out = (r.stdout || '') + (r.stderr || '');
  const lines = out.split(/\r?\n/).filter((l) => /\[model\]|Error|Traceback|^\s+File |Exception/.test(l));
  console.log(lines.join('\n'));
  if (r.status !== 0) {
    console.error(out.split(/\r?\n/).slice(-25).join('\n'));
    failed++;
    return;
  }
  const base = name.replace(/\.py$/, '');
  for (const l of lines) {
    let m = l.match(/\[model\] (\S+) lod(\d): (\d+) üçgen/);
    if (m) { (trisByModel[m[1]] ||= [])[Number(m[2])] = Number(m[3]); continue; }
    m = l.match(/\[model\] (\S+): (\d+) üçgen/);
    if (m) { (trisByModel[m[1]] ||= [])[0] = Number(m[2]); continue; }
    if (/\[model\] UYARI: .*bütçeyi aşıyor/.test(l)) budgetWarnings.push(l.replace('[model] UYARI: ', ''));
  }
  for (const suffix of ['', '.lod1', '.lod2']) {
    const f = join(outDir, base + suffix + '.glb');
    if (!existsSync(f)) continue;
    const kb0 = statSync(f).size / 1024;
    compress(f);
    const kb1 = statSync(f).size / 1024;
    console.log(`[gltfpack] ${base + suffix}.glb: ${kb0.toFixed(1)} KB -> ${kb1.toFixed(1)} KB; materyaller: ${glbMaterials(f).join(', ')}`);
  }
}

// Birkaç model aynı anda üretilir (MODEL_JOBS, varsayılan 3)
const queue = [...names];
await Promise.all(Array.from({ length: Math.max(1, Number(process.env.MODEL_JOBS) || 3) }, async () => {
  while (queue.length) await buildOne(queue.shift());
}));

// Manifest: public/models içeriğinden yeniden üretilir; tris için önceki değer korunur.
let prev = {};
try { prev = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch { /* yok */ }
const manifest = {};
const files = readdirSync(outDir).filter((f) => f.endsWith('.glb') && !f.endsWith('.tmp.glb'));
const bases = [...new Set(files.filter((f) => !/\.lod\d\.glb$/.test(f)).map((f) => f.slice(0, -4)))].sort();
for (const b of bases) {
  const lods = [1, 2].filter((k) => files.includes(`${b}.lod${k}.glb`)).length;
  const old = prev[b]?.tris || [];
  const fresh = trisByModel[b] || [];
  const tris = [0, 1, 2].slice(0, lods + 1).map((k) => fresh[k] ?? old[k] ?? null);
  manifest[b] = { lods, tris };
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`[manifest] ${Object.keys(manifest).length} model -> ${manifestPath}`);

if (budgetWarnings.length) {
  console.warn(`\x1b[33m\nUYARI: ${budgetWarnings.length} model üçgen bütçesini aşıyor:\n  ${budgetWarnings.join('\n  ')}\x1b[0m`);
}
process.exit(failed ? 1 : 0);

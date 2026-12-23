// Biyomu görünmeyen Chrome/Edge'de açar: yük ölçer ve dışarıdan görüntü alır (oyun içi __RT.bench / __RT.shot).
//   npm run biyom -- forest                       -> ölçüm + standart kareler
//   npm run biyom -- forest --no-bench            -> yalnız kareler
//   npm run biyom -- forest ice --no-shots        -> yalnız ölçüm (birden çok biyom olabilir)
//   npm run biyom -- forest --shot d=140,x=0,y=5,yaw=25,pitch=4,fov=60,t=2   (tekrarlanabilir; standart kareler yerine)
//   --out <klasör> (varsayılan .biyom), --size 1280x720, --eval "<js>" (kareden önce sayfada çalışır)
// Kendi vite sunucusunu boş bir portta açar, bitince kapatır. Ölçüm yaparken makinede başka ağır iş olmasın.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const ids = [];
const opt = { bench: true, shots: true, out: '.biyom', size: '1280x720', eval: '', list: [] };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--no-bench') opt.bench = false;
  else if (a === '--no-shots') opt.shots = false;
  else if (a === '--out') opt.out = argv[++i];
  else if (a === '--size') opt.size = argv[++i];
  else if (a === '--eval') opt.eval = argv[++i];
  else if (a === '--shot') opt.list.push(Object.fromEntries(argv[++i].split(',').map((p) => { const [k, v] = p.split('='); return [k, Number(v)]; })));
  else ids.push(a);
}
if (!ids.length) {
  console.error('Kullanım: npm run biyom -- <biyom> [...] [--no-bench] [--no-shots] [--shot d=..,yaw=..]');
  process.exit(1);
}
const STANDARD = [
  { name: 'ileri', d: 60, y: 6 },
  { name: 'ray', d: 150, y: 3.6 },
  { name: 'sol', d: 110, y: 4, yaw: 55 },
  { name: 'sag', d: 200, y: 4, yaw: -55 },
  { name: 'genel', d: 240, y: 22, pitch: -9 },
];
const exe = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
if (!exe) throw new Error('Chrome/Edge bulunamadı (CHROME_PATH verin)');

const server = await createServer({ root, logLevel: 'error', cacheDir: join(root, '.biyom', 'vite'), server: { fs: { strict: false }, port: 5300 + Math.floor(Math.random() * 600), strictPort: false, hmr: false, watch: null } });
await server.listen();
const url = `http://localhost:${server.httpServer.address().port}/`;
const profile = mkdtempSync(join(tmpdir(), 'biyom-'));
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${opt.size.replace('x', ',')}`, '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });

let code = 0;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile); i++) {
    if (i > 100) throw new Error('Chrome açılmadı');
    await new Promise((r) => setTimeout(r, 100));
  }
  await new Promise((r) => setTimeout(r, 150));
  const port = readFileSync(portFile, 'utf8').split('\n')[0].trim();
  const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let seq = 0;
  const wait = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const send = (method, params = {}) => new Promise((r) => { const id = ++seq; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => {
    const m = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || m.result.exceptionDetails.text);
    return m.result?.result?.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url });
  // sayfa değişirken sorulan ilk ifadenin yanıtı hiç gelmeyebilir: süre sınırıyla sorulur
  for (let i = 0; !(await Promise.race([js('!!window.__RT').catch(() => false), new Promise((r) => setTimeout(r, 3000, false))])); i++) {
    if (i > 240) throw new Error(`Oyun açılmadı. ${errors.join('\n')}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  await new Promise((r) => setTimeout(r, 500));
  if (opt.eval) console.log('eval:', JSON.stringify(await js(opt.eval)));
  if (opt.bench) await js(`__RT.bench(${JSON.stringify(ids[0])}, 5)`); // GPU ısınsın: ilk biyomun ölçümü yanıltıcı
  for (const id of ids) {
    if (opt.bench) console.log('ölçüm', JSON.stringify(await js(`__RT.bench(${JSON.stringify(id)})`)));
    if (!opt.shots) continue;
    const dir = join(root, opt.out);
    mkdirSync(dir, { recursive: true });
    const shots = opt.list.length ? opt.list.map((s, i) => ({ name: `ozel${i + 1}`, ...s })) : STANDARD;
    for (const { name, ...view } of shots) {
      const info = await js(`__RT.shot(${JSON.stringify(id)}, ${JSON.stringify(view)})`);
      const data = await js('__RT._lastShot');
      const file = join(dir, `${id}-${name}.jpg`);
      writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
      console.log('kare', file, JSON.stringify(info));
    }
    await js('__RT.shotEnd()');
  }
  if (errors.length) {
    console.log(`HATA (${errors.length}):\n${[...new Set(errors)].slice(0, 8).join('\n')}`);
    code = 2;
  }
  await Promise.race([send('Browser.close').catch(() => {}), new Promise((r) => setTimeout(r, 2000))]); // yanıt gelmeyebilir
} catch (e) {
  console.error(e.message);
  code = 1;
} finally {
  chrome.kill();
  await Promise.race([server.close(), new Promise((r) => setTimeout(r, 2000))]);
  await new Promise((r) => setTimeout(r, 400));
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows dosyayı bırakmamış olabilir */ }
}
process.exit(code);

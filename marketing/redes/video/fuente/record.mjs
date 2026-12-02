// Graba los vídeos de videos.html con Chrome sin ventana (protocolo DevTools, sin dependencias).
// Uso, desde la raíz del repo:
//   node marketing/redes/video/fuente/record.mjs            → graba los tres en marketing/redes/video/
//   node marketing/redes/video/fuente/record.mjs fotos      → fotogramas sueltos para revisar (carpeta temporal)
//   node marketing/redes/video/fuente/record.mjs record asi-se-entra   → solo ese vídeo
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const outDir = path.join(root, 'marketing/redes/video');
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const mode = process.argv[2] === 'fotos' ? 'fotos' : 'record';
const all = ['toca-la-pegatina', 'asi-se-entra', 'cuanto-te-debo'];
const pick = process.argv.slice(3).length ? process.argv.slice(3) : all;

// Chrome no lleva bien rutas con acentos: todo a una carpeta temporal.
const tmp = path.join(process.env.TMPDIR || os.tmpdir(), 'copi-video');
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(path.join(tmp, 'fonts'), { recursive: true });
fs.copyFileSync(path.join(here, 'videos.html'), path.join(tmp, 'videos.html'));
for (const f of fs.readdirSync(path.join(root, 'assets/fonts'))) if (f.endsWith('.otf')) fs.copyFileSync(path.join(root, 'assets/fonts', f), path.join(tmp, 'fonts', f));

const port = 9333;
const proc = spawn(chrome, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${path.join(tmp, 'perfil')}`,
  '--allow-file-access-from-files', '--window-size=1080,1920',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(pathname, method = 'GET') {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}${pathname}`, { method }); if (r.ok) return r.json(); } catch { /* aún arrancando */ }
    await sleep(250);
  }
  throw new Error('Chrome no responde en el puerto ' + port);
}

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl); let id = 0; const pending = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  const opened = new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => {
    const m = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'error en la página');
    return m.result?.result?.value;
  };
  return { opened, send, evaluate, close: () => ws.close() };
}

try {
  await http('/json/version');
  for (const name of pick) {
    const url = pathToFileURL(path.join(tmp, 'videos.html')).href + `?v=${name}`;
    const target = await http(`/json/new?${encodeURI(url)}`, 'PUT');
    const page = cdp(target.webSocketDebuggerUrl); await page.opened;
    await sleep(500);
    await page.evaluate('window.ready');
    if (mode === 'fotos') {
      const dir = path.join(tmp, 'fotos'); fs.mkdirSync(dir, { recursive: true });
      const dur = { 'toca-la-pegatina': 10.5, 'asi-se-entra': 17, 'cuanto-te-debo': 15 }[name];
      for (let t = 0.5; t < dur; t += 1) {
        const data = await page.evaluate(`frameAt(${t})`);
        fs.writeFileSync(path.join(dir, `${name}-${t.toFixed(1).padStart(4, '0')}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
      }
      console.log('fotos ', name, '→', dir);
    } else {
      // El vídeo se trae a trozos: un solo mensaje de varios MB se queda colgado.
      const { mime, len, late } = await page.evaluate('record().then((r) => { window.__out = r.base64; return { mime: r.mime, len: r.base64.length, late: r.late }; })');
      let base64 = '';
      for (let i = 0; i < len; i += 1_000_000) base64 += await page.evaluate(`window.__out.slice(${i}, ${i + 1_000_000})`);
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      fs.mkdirSync(outDir, { recursive: true });
      const file = path.join(outDir, `copi-${name}.${ext}`);
      fs.writeFileSync(file, Buffer.from(base64, 'base64'));
      console.log('vídeo', name, mime, `${(fs.statSync(file).size / 1e6).toFixed(1)} MB`, `retraso ${late} ms`);
    }
    page.close();
    await http(`/json/close/${target.id}`).catch(() => {});
  }
} finally {
  proc.kill();
}

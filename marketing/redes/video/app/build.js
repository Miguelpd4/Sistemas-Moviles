// Genera los vídeos de videos.js: HTML de template.html + guion → fotogramas → MP4 con sonido propio.
// Uso: node build.js [id ...]   (sin ids, todos) · node build.js --fotos id t1,t2
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const VIDEOS = require('./videos.js');

const FPS = 30;
const SCENE = path.join(__dirname, 'scene');
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

function htmlFor(v) {
  const tpl = fs.readFileSync(path.join(SCENE, 'template.html'), 'utf8');
  const file = path.join(SCENE, `v-${v.id}.html`);
  fs.writeFileSync(file, tpl.replace('<div id="root"></div>', `<div id="root"></div><script>window.CONFIG = ${JSON.stringify(v)};</script>`));
  return file;
}

// Momentos de sonido sacados del guion.
function events(v) {
  const ev = { pop: [], whoosh: [], click: [], ding: [], boom: [], tick: [] };
  for (const s of v.scenes) {
    if (s.type === 'hook') {
      (s.bubbles || []).forEach((b) => ev.pop.push(b.at));
      if (s.emoji) ev.pop.push(s.emoji.at);
      if (s.countdown) for (let i = 0; i <= s.countdown.from; i++) ev.tick.push(s.countdown.at + i * s.countdown.step);
    }
    if (s.type === 'phone') {
      ev.whoosh.push(Math.max(0, s.t0 - 0.15));
      if (s.tap) ev.click.push(s.tap.at);
      if (s.toast) ev.ding.push(s.toast.at);
    }
    if (s.type === 'end') ev.boom.push(s.t0 + 0.05);
  }
  return ev;
}

function audio(v, out) {
  const ev = events(v);
  const D = v.duration;
  const beatAt = v.beatAt ?? 0;
  const beatLen = Math.max(1, D - beatAt - 0.3);
  const src = {
    pop: "aevalsrc='0.55*sin(2*PI*(650+550*exp(-30*t))*t)*exp(-22*t)':s=44100:d=0.3",
    whoosh: 'anoisesrc=d=0.45:c=pink:a=0.3:r=44100',
    click: "aevalsrc='0.5*sin(2*PI*1800*t)*exp(-110*t)':s=44100:d=0.1",
    ding: "aevalsrc='0.45*(sin(2*PI*1318.5*t)+0.6*sin(2*PI*1760*t))*exp(-3.5*t)':s=44100:d=1.4",
    boom: "aevalsrc='0.9*sin(2*PI*(38+130*exp(-18*t))*t)*exp(-2.6*t)':s=44100:d=1.8",
    tick: "aevalsrc='0.5*sin(2*PI*1200*t)*exp(-60*t)':s=44100:d=0.12",
  };
  const args = ['-y', '-loglevel', 'error'];
  const parts = [];
  const labels = [];
  let i = 0;
  for (const [kind, times] of Object.entries(ev)) {
    for (const at of times) {
      args.push('-f', 'lavfi', '-i', src[kind]);
      const ms = Math.round(at * 1000);
      const pre = kind === 'whoosh' ? 'highpass=f=900,afade=t=in:d=0.3,afade=t=out:st=0.3:d=0.15,' : '';
      parts.push(`[${i}]${pre}adelay=${ms}|${ms}[e${i}]`);
      labels.push(`[e${i}]`);
      i++;
    }
  }
  // Música propia (music.py): intro filtrada y drop cuando entra la app.
  const wav = path.join(OUT, `${v.id}.music.wav`);
  execFileSync('python3', [path.join(__dirname, 'music.py'), v.music?.style ?? 'house', String(D), String(beatAt), wav, String(v.music?.seed ?? 7)]);
  args.push('-i', wav);
  parts.push(`[${i}]volume=0.6[beat]`);
  labels.push('[beat]');
  void beatLen;
  const filter = `${parts.join(';')};${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,apad=whole_dur=${D},atrim=0:${D},afade=t=out:st=${(D - 0.6).toFixed(2)}:d=0.6,volume=4dB,alimiter=limit=0.9[aout]`;
  args.push('-filter_complex', filter, '-map', '[aout]', '-ac', '2', '-c:a', 'aac', '-b:a', '160k', out);
  execFileSync('ffmpeg', args);
}

(async () => {
  const argv = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  if (argv[0] === '--fotos') {
    const v = VIDEOS.find((x) => x.id === argv[1]);
    await page.goto('file://' + htmlFor(v));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    const shots = [];
    for (const t of argv[2].split(',').map(Number)) {
      await page.evaluate((x) => window.render(x), t);
      const f = path.join(OUT, `f-${v.id}-${t}.png`);
      await page.screenshot({ path: f });
      shots.push(f);
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...shots.flatMap((f) => ['-i', f]), '-filter_complex',
      `${shots.map((_, k) => `[${k}]`).join('')}hstack=inputs=${shots.length},scale=${Math.min(2400, 360 * shots.length)}:-1`, path.join(OUT, `hoja-${v.id}.png`)]);
    console.log('hoja', path.join(OUT, `hoja-${v.id}.png`));
    await browser.close();
    return;
  }
  if (argv[0] === '--audio') {
    // Solo cambia el sonido: reutiliza la imagen ya grabada en out/copi-<id>.mp4.
    await browser.close();
    const ids = argv.slice(1);
    for (const v of ids.length ? VIDEOS.filter((x) => ids.includes(x.id)) : VIDEOS) {
      const final = path.join(OUT, `copi-${v.id}.mp4`);
      const snd = path.join(OUT, `${v.id}.m4a`);
      const tmp = path.join(OUT, `${v.id}.tmp.mp4`);
      audio(v, snd);
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', final, '-i', snd, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy',
        '-t', String(v.duration), '-movflags', '+faststart', tmp]);
      fs.renameSync(tmp, final);
      fs.rmSync(snd);
      fs.rmSync(path.join(OUT, `${v.id}.music.wav`), { force: true });
      console.log('ok', final);
    }
    return;
  }
  const pick = argv.length ? VIDEOS.filter((v) => argv.includes(v.id)) : VIDEOS;
  for (const v of pick) {
    const t0 = Date.now();
    await page.goto('file://' + htmlFor(v));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    const dir = path.join(OUT, `${v.id}.frames`);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const total = Math.round(v.duration * FPS);
    for (let k = 0; k < total; k++) {
      await page.evaluate((x) => window.render(x), k / FPS);
      await page.screenshot({ path: path.join(dir, String(k).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
    const silent = path.join(OUT, `${v.id}.silent.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'),
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'medium', silent]);
    fs.rmSync(dir, { recursive: true, force: true });
    const snd = path.join(OUT, `${v.id}.m4a`);
    audio(v, snd);
    const final = path.join(OUT, `copi-${v.id}.mp4`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', snd, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'copy',
      '-t', String(v.duration), '-movflags', '+faststart', final]);
    fs.rmSync(silent);
    fs.rmSync(snd);
    console.log(`ok ${final} (${total} fotogramas, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  await browser.close();
})();

// Records a city's Christmas film (the X key) to a video file, frame by frame on a virtual clock, so it never stutters.
// The vehicles are real: their updates are captured live for as long as the film lasts, then played back at their own pace.
//   node tools/dev/christmas.mjs <out.mp4> [width=1920] [height=1080] [fps=60] [url] [from] [to]    needs ffmpeg on the PATH and `npm run dev`
// The picture is clean, with nothing written over it. TEXT=1 in front of the command adds the captions and the greeting.
import { chromium } from 'playwright'; import { spawn } from 'node:child_process'; import { once } from 'node:events';
const [out, W = 1920, H = 1080, FPS = 60, url = 'http://localhost:5173/', FROM = 0, TO = 73] = process.argv.slice(2); if (!out) throw new Error('say where the film goes: node tools/dev/christmas.mjs paris.mp4');
const w = +W, h = +H, fps = +FPS, b = await chromium.launch({ channel: 'chromium', headless: true, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=gl']), '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5 }); p.on('pageerror', (e) => console.log('PAGE', e.message));
await p.addInitScript(() => {
  localStorage.setItem('lb.met', 'true'); localStorage.setItem('lb.quality', '"high"'); const pn = performance.now.bind(performance), dn = Date.now.bind(Date);
  window.__v = null; performance.now = () => (window.__v ? window.__v.p : pn()); Date.now = () => (window.__v ? window.__v.d : dn()); window.__pn = pn; window.__dn = dn; Element.prototype.requestFullscreen = undefined;
});
await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.lb?.film && !document.querySelector('.boot'), null, { timeout: 90000 }); await p.waitForTimeout(6000);
const len = +TO - +FROM; console.log(`listening to the city for ${Math.ceil(len)} s`);
await p.evaluate(() => { const L = lb.live; window.__q = []; window.__skew = L.skew; const t0 = __pn(); L.__d = L.delta.bind(L); L.delta = (d) => __q.push([__pn() - t0, d]); L.state = () => {}; lb.e.manual = true; lb.e.pxBudget = 9e6; lb.e.resize(); window.__v = { p: __pn(), d: __dn() }; window.__t0 = __v.p; });
await p.waitForTimeout(len * 1000);
await p.evaluate(({ w, h, from, words }) => {
  const L = lb.live, F = lb.film, S = lb.film.s; L.es?.close(); L.es = null; clearInterval(L.dog); L.start = () => {}; L.skew = __skew; F.start(); F.wait = -1; F.t = from; const move = F.before.bind(F); F.before = () => {}; move(0);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; const m = Math.min(w, h), ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const text = (s, y, font, a, blur) => { if (a <= 0) return; g.save(); g.globalAlpha = a; g.font = font; g.textAlign = 'center'; g.fillStyle = '#fffdf6'; g.shadowColor = '#000d'; g.shadowBlur = blur; g.fillText(s, w / 2, y); g.shadowBlur = blur / 5; g.fillText(s, w / 2, y); g.restore(); };
  window.__wide = (s, px) => { g.font = `500 ${px}px Newsreader`; return g.measureText(s).width; };
  window.__shot = async (dt) => {
    __v.p += dt * 1000; __v.d += dt * 1000; const el = __v.p - __t0; while (__q.length && __q[0][0] <= el) L.__d(__q.shift()[1], false);
    move(dt); lb.e.frame(dt, __v.p); /* the camera is set first, so waiting for tiles below never moves it a second time */ for (let i = 0; i < 30 && lb.e.city.pending > 0; i++) { await new Promise((r) => setTimeout(r, 20)); lb.e.frame(0, __v.p); }
    const t = F.t; g.drawImage(lb.e.canvas, 0, 0, w, h); const veil = 1 - ease(0, 1.6, t); if (veil > 0) { g.fillStyle = `rgba(5,7,12,${veil})`; g.fillRect(0, 0, w, h); }
    if (words) for (const [a, b, s] of S.say) { let px = m * 0.036; if (__wide(s, px) > w * 0.9) px *= (w * 0.9) / __wide(s, px); text(s, h * (h > w ? 0.84 : 0.9), `500 ${px}px Newsreader`, Math.min(ease(a, a + 1, t), 1 - ease(b, b + 1, t)), m * 0.02); }
    const g1 = S.globe.at[1]; if (words) text(S.end, h * (h > w ? 0.15 : 0.105), `italic 400 ${m * (h > w ? 0.105 : 0.075)}px Newsreader`, ease(g1 - 1.5, g1 + 0.5, t), m * 0.03);
    const u = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.97)), f = new Uint8Array(await u.arrayBuffer()); let s = ''; for (let i = 0; i < f.length; i += 32768) s += String.fromCharCode(...f.subarray(i, i + 32768)); return btoa(s);
  };
}, { w, h, from: +FROM, words: process.env.TEXT === '1' });
await p.evaluate(async () => { await Promise.all([document.fonts.load('500 40px Newsreader'), document.fonts.load('italic 400 40px Newsreader')]).catch(() => {}); for (let i = 0; i < 60; i++) { lb.e.frame(0, __v.p); await new Promise((r) => setTimeout(r, 30)); if (i > 20 && !lb.e.city.pending) break; } });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-maxrate', '25M', '-bufsize', '50M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
const n = Math.round(len * fps), t0 = Date.now(); for (let i = 0; i < n; i++) { const s = await p.evaluate((dt) => __shot(dt), 1 / fps); if (!ff.stdin.write(Buffer.from(s, 'base64'))) await once(ff.stdin, 'drain'); if (i % (fps * 5) === 0) console.log(`${i}/${n} ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
ff.stdin.end(); await once(ff, 'close'); await b.close(); console.log('wrote', out);

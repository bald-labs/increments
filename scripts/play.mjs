// Plays the built game through the real page with a real keyboard and mouse, with human-sized timing error.
// node scripts/play.mjs --out /tmp/run [--video] [--relic 1|2|3] [--jitter 0.06] [--stop-act2-runs N]
// With --video it also opens the finished legend's link in a second, clean browser profile.
import { cpus } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : (process.argv[i + 1]?.startsWith('--') ?? true) ? true : process.argv[i + 1]; };
const out = arg('out', '/tmp/run'); const jitter = Number(arg('jitter', 0.06)); const relic = String(arg('relic', 1));
const url = arg('url', 'http://127.0.0.1:4173/'); const size = { width: Number(arg('w', 1440)), height: Number(arg('h', 810)) };
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/local/bin/google-chrome', headless: !arg('headed', false), args: ['--autoplay-policy=no-user-gesture-required', ...(arg('headed', false) ? [`--window-size=${size.width},${size.height + 90}`, '--window-position=0,0'] : [])] });
const context = await browser.newContext({ viewport: size, ...(arg('video', false) ? { recordVideo: { dir: `${out}/video`, size } } : {}), permissions: ['clipboard-read', 'clipboard-write'] });
const instrument = () => {
  // Taps the final output so the run can report how loud the game really gets.
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !(this instanceof AnalyserNode)) {
      const a = this.context.createAnalyser(); a.fftSize = 2048; connect.call(this, a); const d = new Float32Array(2048);
      window.loud = { peak: 0, clipped: 0, sum: 0, n: 0 };
      setInterval(() => { a.getFloatTimeDomainData(d); let sq = 0; for (const v of d) { const m = Math.abs(v); if (m > window.loud.peak) window.loud.peak = m; if (m >= 1) window.loud.clipped++; sq += m * m; } window.loud.sum += Math.sqrt(sq / d.length); window.loud.n++; }, 40);
    }
    return connect.call(this, to, ...rest);
  };
  addEventListener('DOMContentLoaded', () => {
    const cur = document.createElement('div'); cur.style.cssText = 'position:fixed;z-index:99;width:22px;height:22px;margin:-11px;border:4px solid #2b1a14;border-radius:50%;background:#f9e08ccc;pointer-events:none;left:-50px;top:-50px';
    const key = document.createElement('div'); key.style.cssText = 'position:fixed;z-index:99;right:60px;bottom:60px;font:700 26px Georgia;padding:6px 16px;border:3px solid #2b1a14;border-radius:6px;background:#f8efd6;color:#2b1a14;pointer-events:none;opacity:0';
    document.body.append(cur, key); let n = 0;
    addEventListener('mousemove', (e) => { cur.style.left = `${e.clientX}px`; cur.style.top = `${e.clientY}px`; }, true);
    addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement) return; key.textContent = e.code === 'Space' ? 'Space' : e.key; key.style.opacity = 1; clearTimeout(n); if (e.code !== 'Space') n = setTimeout(() => { key.style.opacity = 0; }, 900); }, true);
    addEventListener('keyup', (e) => { if (e.code === 'Space') key.style.opacity = 0; }, true);
  });
};
await context.addInitScript(instrument);
const page = await context.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
const t0 = Date.now(); const log = []; const say = (s) => { const l = `${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${s}`; log.push(l); console.log(l); };
await page.goto(`${url}?debug`); await page.keyboard.press('Backquote');
await page.waitForTimeout(1500);
const st = () => page.evaluate(() => { const g = window.sword.game; const s = g.state; const r = s.run; return { phase: s.phase, act: s.act, inches: s.inches, coins: s.coins, hype: s.hype, runs: s.stats.runs, zone: r.zone, holding: r.holding, recoil: r.recoil, speed: g.strainSpeed, treb: g.trebReady, busy: window.sword.stage.busy, turning: window.sword.stage.turning, heaves: s.stats.heaves }; });
const gauss = () => Math.sqrt(-2 * Math.log(Math.random() + 1e-9)) * Math.cos(2 * Math.PI * Math.random());
const stopRuns = Number(arg('stop-act2-runs', 999)); let act2Runs = 0; let shots = 0; let firstBuy = false; let firstSync = false;
for (;;) {
  const s = await st();
  if (s.phase === 'done') break;
  if (s.phase === 'relic') {
    say(`SWORD 1 FREE after ${s.runs} runs`);
    await page.waitForSelector('.relic', { timeout: 40000 }); await page.waitForTimeout(3000);
    await page.hover(`.relic:nth-child(${relic})`); await page.waitForTimeout(700); await page.click(`.relic:nth-child(${relic})`);
    say('took a relic'); await page.waitForTimeout(3200); continue;
  }
  if (s.phase === 'shop') {
    await page.waitForSelector('.shop'); await page.waitForTimeout(1600);
    const got = [];
    for (;;) {
      const can = await page.$$('.item.can'); if (!can.length) break;
      const pick = can[Math.floor(Math.random() * can.length)]; const name = await pick.$eval('strong', (e) => e.textContent);
      if (Math.random() < 0.6) { await pick.hover(); await page.waitForTimeout(350); await pick.click(); } else await page.keyboard.press(await pick.evaluate((e) => e.dataset.key));
      got.push(name); if (!firstBuy) { firstBuy = true; say(`FIRST UPGRADE: ${name}`); } await page.waitForTimeout(1700);
    }
    say(`act ${s.act}  ${(s.inches / 12).toFixed(1)} ft  run ${s.runs}  had ${s.coins}  bought: ${got.join(', ') || 'nothing'}`);
    if (arg('shots', false)) await page.screenshot({ path: `${out}/shop-${String(++shots).padStart(2, '0')}.png` });
    if (s.act === 2 && ++act2Runs >= stopRuns) break;
    await page.waitForTimeout(500); await page.keyboard.press('Space'); await page.waitForTimeout(650); continue;
  }
  if (s.turning || s.recoil > 0) { await page.waitForTimeout(40); continue; }
  await page.waitForTimeout(120 + Math.random() * 330);
  const z = s.zone; const crit = z.critLo < 1 && !s.treb && s.hype < 1 && Math.random() < 0.4;
  const aim = (crit ? (z.critLo + z.critHi) / 2 : (z.lo + z.hi) / 2) + (gauss() * jitter - 0.012) * s.speed;
  const before = s.heaves; const mouse = Math.random() < 0.35;
  if (mouse) { await page.mouse.move(size.width * 0.62, size.height * 0.62, { steps: 5 }); await page.mouse.down(); } else await page.keyboard.down('Space');
  await page.waitForFunction(([a, n]) => { const g = window.sword.game.state; return g.run.strain >= a || g.stats.heaves > n || g.phase !== 'heave'; }, [aim, before], { polling: 'raf' }).catch(() => {});
  if (mouse) await page.mouse.up(); else await page.keyboard.up('Space');
  if (s.hype >= 1) say(`everyone pulls (act ${s.act}, run ${s.runs})`);
  if (s.hype >= 1 && !firstSync) { firstSync = true; if (arg('shots', false)) { await page.waitForTimeout(180); await page.screenshot({ path: `${out}/sync.png` }); } }
}
const end = await st(); say(`END act ${end.act} ${(end.inches / 12).toFixed(1)} ft phase ${end.phase} runs ${end.runs}`);
if (end.phase === 'done') { await page.waitForSelector('.finish', { timeout: 40000 }); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/finish.png` }); say(await page.textContent('.finish h2')); await page.hover('.copy'); await page.waitForTimeout(400); await page.click('.copy'); await page.waitForTimeout(1200); writeFileSync(`${out}/link.txt`, await page.inputValue('.link')); }
await page.keyboard.press('Backquote'); await page.waitForTimeout(1200); await page.screenshot({ path: `${out}/debug.png` });
const session = await page.evaluate(() => window.sword.tel.session);
writeFileSync(`${out}/session.json`, JSON.stringify(session, null, 2)); writeFileSync(`${out}/log.txt`, log.join('\n'));
const loud = await page.evaluate(() => window.loud); if (loud) say(`audio at 60% volume: peak ${loud.peak.toFixed(2)}, mean RMS ${(loud.sum / loud.n).toFixed(3)}, clipped samples ${loud.clipped}`);
say(`errors: ${errors.length ? errors.join(' | ') : 'none'}`);
const gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'); const x = g?.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'no WebGL'; });
console.log(`measured on: ${cpus().length} x ${cpus()[0].model}; Chrome ${browser.version()}; renderer ${gpu}; ${size.width}x${size.height}`);
console.log('Act 2 synced yanks, frame rate over each one:');
for (const p of session.perf) console.log(JSON.stringify(p));
await context.close();
if (arg('video', false) && end.phase === 'done') {
  const { readFileSync } = await import('node:fs'); const link = readFileSync(`${out}/link.txt`, 'utf8');
  const guest = await browser.newContext({ viewport: size, recordVideo: { dir: `${out}/link-video`, size } }); await guest.addInitScript(instrument);
  const visit = await guest.newPage(); await visit.goto(link); await visit.waitForSelector('text=Try pulling it yourself', { timeout: 40000 }); await visit.waitForTimeout(2500);
  await visit.hover('text=Try pulling it yourself'); await visit.waitForTimeout(600); await visit.click('text=Try pulling it yourself'); await visit.waitForTimeout(2500);
  console.log('opened the share link in a clean profile and pressed Try pulling it yourself'); await guest.close();
}
await browser.close();

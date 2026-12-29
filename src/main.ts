import '@fontsource/grenze-gotisch/latin-700.css';
import '@fontsource/grenze/latin-400.css';
import '@fontsource/grenze/latin-600.css';
import '@fontsource/grenze/latin-400-italic.css';
import './style.css';
import { Sound } from './audio';
import { RELIC_IDS, upgradesForAct, type RelicId, type UpgradeId } from './sim/config';
import { Game, type GameEvent } from './sim/game';
import { decodeLegend, legendFrom, legendTokenFromHash, legendUrl, type Legend } from './sim/legend';
import { Proclamation } from './proclamation';
import { Stage } from './stage';
import { loadGame, loadSettings, saveGame, saveSettings } from './storage';
import { Telemetry, type YankPerf } from './telemetry';
import { UI } from './ui';

const settings = loadSettings();
const snd = new Sound();
const tel = new Telemetry();
snd.volume = settings.volume; snd.muted = settings.muted;

let game = loadGame() ?? new Game();
const stage = new Stage(document.querySelector<HTMLCanvasElement>('#stage')!, snd, game);
stage.reduced = settings.calm;
let show: Proclamation | null = null;
let shopOpenAt = Infinity;
let pointerDown = false;
let perf: { frames: number[]; draws: number[]; left: number } | null = null;

const ui = new UI({
  buy, go: nextRun, relic: takeRelic, replay: restart, startOver: restart,
  volume: (v) => { settings.volume = v; settings.muted = v === 0; applySettings(); },
  mute: () => { settings.muted = !settings.muted; applySettings(); },
  calm: () => { settings.calm = !settings.calm; applySettings(); },
  share: openShare,
  name: (n) => { settings.name = n; saveSettings(settings); return legendUrl(legendFrom(game, n), location.href); },
  copied: () => { tel.session.sharesCreated++; tel.mark('share link created'); },
  tryIt: endShow,
  unlock: () => snd.unlock(),
});

function applySettings() {
  snd.volume = settings.volume; snd.muted = settings.muted; snd.applyVolume(); stage.reduced = settings.calm;
  document.documentElement.classList.toggle('calm', settings.calm);
  ui.settings(settings); saveSettings(settings);
}

function buy(id: UpgradeId) {
  if (game.buy(id)) {
    stage.bought(id); tel.mark(`bought ${id} ${game.level(id)}`); saveGame(game); ui.shop(game);
  } else { snd.deny(); ui.refuse(id); }
}

function openShop() {
  shopOpenAt = performance.now();
  stage.panel = ui.openShop(game);
  saveGame(game);
}

function nextRun() {
  if (performance.now() - shopOpenAt < 450 || !game.nextRun()) return;
  shopOpenAt = Infinity;
  ui.closePanels(); stage.panel = 0; stage.wake(); snd.page(); saveGame(game);
}

function openRelics() { stage.panel = 0; ui.openRelics(); saveGame(game); }

function takeRelic(id: RelicId) {
  if (game.state.phase !== 'relic' || stage.busy) return;
  tel.session.relics.push(id); tel.mark(`chapter 2 with ${id}`);
  snd.buy(); ui.closePanels();
  stage.turnPage(() => { game.prestige(id); stage.syncTo(game); });
  saveGame(game);
}

function finish() {
  tel.session.finished++; tel.mark(`finished in ${Math.round(game.state.stats.seconds)}s of pulling`);
  saveGame(game);
  stage.panel = ui.openFinish(game, settings.name);
}

function restart() {
  if (game.state.stats.heaves > 0) { tel.session.replays++; tel.mark('started over'); }
  game = new Game();
  ui.closePanels(); stage.panel = 0; shopOpenAt = Infinity;
  stage.turnPage(() => stage.syncTo(game));
  stage.cancelChapter();
  saveGame(game);
}

function openShare() { ui.openShare(game, settings.name); }

function endShow() {
  show = null; stage.legendMode = false;
  history.replaceState(null, '', location.pathname + location.search);
  ui.endShow(); stage.syncTo(game); resume();
}

function resume() {
  ui.playing(true);
  if (game.state.phase === 'shop') openShop();
  else if (game.state.phase === 'relic') openRelics();
}

function on(e: GameEvent) {
  stage.event(e);
  if (e.type === 'yank' && e.sync) {
    tel.mark(`synced yank, ${e.inches.toFixed(0)} in`);
    if (game.state.act === 2) perf = { frames: [], draws: [], left: 2.5 };
  }
  if (e.type === 'runEnd') setTimeout(() => { if (game.state.phase === 'shop' && !show) openShop(); }, 950);
  if (e.type === 'free') {
    tel.mark(`freed sword ${e.act}`);
    if (e.act === 1) stage.revealLetterOpener(openRelics); else stage.finale(finish);
  }
}

// ---- input -----------------------------------------------------------------

const typing = () => document.activeElement instanceof HTMLInputElement;
function press() {
  snd.unlock();
  if (show) { show.poke(); return; }
  if (game.state.phase === 'relic' || game.state.phase === 'done') { stage.skip(); return; }
  if (ui.sharing) return;
  if (game.press()) ui.nudgeHud();
}
function release() { if (!show) game.release(); }

stage.canvas.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; pointerDown = true; stage.canvas.setPointerCapture(e.pointerId); press(); });
addEventListener('pointerup', () => { if (pointerDown) release(); pointerDown = false; });
addEventListener('pointercancel', () => { pointerDown = false; game.cancel(); });
stage.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') { ui.escape(); return; }
  if (typing()) return;
  if (e.code === 'Backquote') { ui.toggleDebug(tel, debugInfo); return; }
  if (e.code === 'KeyM') { settings.muted = !settings.muted; applySettings(); return; }
  if (e.code === 'Space') {
    e.preventDefault();
    if (e.repeat) return;
    if (ui.sharing) return;
    if (show?.over) endShow();
    else if (game.state.phase === 'shop' && !show) nextRun(); else press();
    return;
  }
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (n && !e.repeat && !show && !ui.sharing) {
    const i = Number(n[1]) - 1;
    if (game.state.phase === 'shop' && ui.panelOpen) { const u = upgradesForAct(game.state.act)[i]; if (u) buy(u.id); }
    if (game.state.phase === 'relic' && ui.panelOpen && RELIC_IDS[i]) takeRelic(RELIC_IDS[i]);
  }
  if ((e.code === 'ArrowDown' || e.code === 'ArrowUp' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') && ui.panelOpen) { e.preventDefault(); ui.moveFocus(e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1); }
});
addEventListener('keyup', (e) => { if (e.code === 'Space') { e.preventDefault(); release(); } });
addEventListener('blur', () => { game.cancel(); pointerDown = false; });
addEventListener('resize', () => { stage.resize(); if (ui.panelOpen) stage.panel = ui.panelWidth(); });
document.addEventListener('visibilitychange', () => { snd.suspend(document.hidden); if (document.hidden) { game.cancel(); tel.flush(); saveGame(game); } });

// ---- loop ------------------------------------------------------------------

const recent: number[] = [];
let last = performance.now();
let slowFor = 0;
function debugInfo() {
  const s = [...recent].sort((a, b) => a - b); const q = (p: number) => s[Math.floor((s.length - 1) * p)] ?? 0;
  const g = game.state;
  return `${(1000 / Math.max(1, recent.reduce((a, b) => a + b, 0) / Math.max(1, recent.length))).toFixed(0)} fps, p95 ${q(0.95).toFixed(1)} ms, draw ${stage.drawMs.toFixed(1)} ms, crowd ${stage.crowdSize}, canvas ${stage.canvas.width}×${stage.canvas.height}; chapter ${g.act}, ${(g.inches / 12).toFixed(1)} ft, run ${g.stats.runs}`;
}
function recordPerf(ms: number) {
  if (!perf) return;
  perf.frames.push(ms); perf.draws.push(stage.drawMs); perf.left -= ms / 1000;
  if (perf.left > 0) return;
  const f = [...perf.frames].sort((a, b) => a - b); const d = [...perf.draws].sort((a, b) => a - b); const r = (n: number) => Math.round(n * 10) / 10;
  const row: YankPerf = {
    act: game.state.act, crowd: stage.crowdSize, ropeCrew: game.haulLevel + game.wizardLevel + game.level('treb') + game.level('dragon'), frames: f.length,
    avgFps: r(1000 / (f.reduce((a, b) => a + b, 0) / f.length)), p50ms: r(f[f.length >> 1]), p95ms: r(f[Math.floor(f.length * 0.95)]), worstMs: r(f[f.length - 1]), drawP95ms: r(d[Math.floor(d.length * 0.95)]),
  };
  if (tel.session.perf.length < 100) tel.session.perf.push(row);
  perf = null;
}

function loop(now: number) {
  requestAnimationFrame(loop);
  const ms = now - last; last = now;
  if (document.hidden || ms <= 0) return;
  const dt = Math.min(0.05, ms / 1000);
  recent.push(ms); if (recent.length > 180) recent.shift();
  recordPerf(ms);
  // Halve the pixel work rather than let the timing feel mushy.
  slowFor = ms > 24 && ms < 400 ? slowFor + dt : Math.max(0, slowFor - dt * 2);
  if (slowFor > 2.5 && stage.quality > 0.6) { stage.quality = Math.max(0.6, stage.quality * 0.82); stage.resize(); slowFor = 0; }

  if (show) show.tick(dt);
  else if (stage.turning) game.cancel();
  else { game.tick(dt); for (const e of game.drain()) on(e); }
  stage.frame(dt);
  snd.music();
  ui.hud(show ? null : game);
  tel.tick(dt, show ? null : game);
}

function start() {
  applySettings();
  const token = legendTokenFromHash(location.hash);
  const legend: Legend | null = token === null ? null : decodeLegend(token);
  if (legend) {
    tel.session.sharesOpened++; tel.mark('share link opened');
    ui.playing(false); stage.legendMode = true;
    show = new Proclamation(legend, stage, snd, ui);
  } else {
    if (token !== null) { tel.session.badLinks++; tel.mark('unreadable share link'); history.replaceState(null, '', location.pathname + location.search); ui.notice('That proclamation was too smudged to read. Pull the sword anyway!'); }
    resume();
  }
  requestAnimationFrame((t) => { last = t; loop(t); });
}

addEventListener('hashchange', () => { if (legendTokenFromHash(location.hash) !== null) location.reload(); });
if (new URLSearchParams(location.search).has('debug')) {
  ui.toggleDebug(tel, debugInfo);
  Object.assign(window, { sword: { get game() { return game; }, stage, tel } });
}
void Promise.race([document.fonts.ready.then(() => Promise.all([document.fonts.load('700 40px "Grenze Gotisch"'), document.fonts.load('600 20px "Grenze"')])), new Promise((r) => setTimeout(r, 1500))]).then(start, start);

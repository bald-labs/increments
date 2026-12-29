import { dragon, goose, bors, ox, piper, trebuchet, wizard, king } from './art/actors';
import { C, poly, type Ctx } from './art/ink';
import { blade, hilt, kegs, pieStall, turnips } from './art/scenery';
import { RELICS, RELIC_IDS, UPGRADES, upgradesForAct, type RelicId, type UpgradeId } from './sim/config';
import type { Game } from './sim/game';
import { MAX_NAME, TITLES, cleanName, collapses, feetAndInches, pickTitle } from './sim/legend';
import type { Settings } from './storage';
import type { Telemetry } from './telemetry';

type Kid = Node | string;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { cls?: string } = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { cls, ...rest } = props;
  if (cls) el.className = cls;
  Object.assign(el, rest);
  el.append(...kids);
  return el;
}

const ICONS: Record<UpgradeId | 'opener', (c: Ctx) => void> = {
  grease: (c) => { c.translate(36, 60); c.scale(0.72, 0.72); goose(c, 0, 0, 0, 0.6, false, true); },
  turnip: (c) => { c.translate(12, 52); c.scale(1.05, 1.05); turnips(c, 0, 0, 3); },
  bors: (c) => { c.translate(38, 68); c.scale(0.37, 0.37); bors(c, 0, 0, 0.3, 0, false, 0); },
  pies: (c) => { c.translate(32, 60); c.scale(0.42, 0.42); pieStall(c, 0, 0, 2, 0); },
  piper: (c) => { c.translate(28, 62); c.scale(0.44, 0.44); piper(c, 0, 0, 0, 2); },
  gary: (c) => { c.translate(28, 66); c.scale(0.28, 0.28); wizard(c, 0, 0, 0, 0, 0, 1, false); },
  butter: (c) => { c.translate(30, 40); poly(c, [[-22, 14], [-22, -8], [14, -8], [14, 14]], { fill: '#f6d95c' }); poly(c, [[-22, -8], [-12, -18], [24, -18], [14, -8]], { fill: C.pale }); poly(c, [[14, 14], [14, -8], [24, -18], [24, 4]], { fill: C.ochre }); },
  ale: (c) => { c.translate(18, 58); c.scale(0.72, 0.72); kegs(c, 0, 0, 3, 0); },
  oxen: (c) => { c.translate(26, 56); c.scale(0.36, 0.36); ox(c, 0, 0, 0, 0, 1); },
  wizard: (c) => { c.translate(26, 66); c.scale(0.23, 0.23); wizard(c, 0, 0, 0, 0, 0, 3, true); },
  treb: (c) => { c.translate(34, 60); c.scale(0.24, 0.24); trebuchet(c, 0, 0, 0, 0, 1, 0, false); },
  dragon: (c) => { c.translate(38, 38); c.scale(0.25, 0.25); dragon(c, 0, 0, 0.6, 1, 0, 0); },
  nobles: (c) => { c.translate(32, 66); c.scale(0.44, 0.44); king(c, 0, 0, 0, 0); },
  opener: (c) => { c.translate(32, 32); c.rotate(0.7); c.scale(0.36, 0.36); blade(c, 1, -40, 100, 0, 0, true, -999); hilt(c, 1, -40); },
};
function icon(id: UpgradeId | 'opener', size = 64): HTMLCanvasElement {
  const el = h('canvas', { width: size * 2, height: size * 2, cls: 'icon' });
  el.style.width = el.style.height = `${size}px`; el.setAttribute('aria-hidden', 'true');
  const c = el.getContext('2d')!; c.scale((size * 2) / 64, (size * 2) / 64); ICONS[id](c);
  return el;
}

const coinIcon = () => h('i', { cls: 'coin' });
const fmt = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export interface Actions {
  buy(id: UpgradeId): void; go(): void; relic(id: RelicId): void; replay(): void; startOver(): void;
  volume(v: number): void; mute(): void; calm(): void; share(): void; name(n: string): string; copied(): void; tryIt(): void; unlock(): void;
}

export class UI {
  private root = document.querySelector<HTMLElement>('#ui')!;
  private hudEl = h('div', { cls: 'hud' });
  private coins = h('b', {}, '0');
  private spine = h('div', { cls: 'spine' });
  private hypeFill = h('i');
  private hypeBar = h('div', { cls: 'hype' }, this.hypeFill);
  private hypeText = h('span', { cls: 'label' }, 'Crowd');
  private length = h('div', { cls: 'length' });
  private lengthText = h('b');
  private lengthOf = h('span');
  private lengthFill = h('i');
  private chips = h('div', { cls: 'chips' });
  private muteBtn!: HTMLButtonElement; private calmBtn!: HTMLButtonElement; private vol!: HTMLInputElement;
  private panel: HTMLElement | null = null;
  private shareEl: HTMLElement | null = null;
  private debug: HTMLElement | null = null; private debugTimer = 0;
  private scroll: HTMLElement | null = null; private scrollKey = '';
  private live = h('div', { cls: 'sr', ariaLive: 'polite' });
  private backKey = ''; private lastCoins = -1; private lastLen = '';

  constructor(private act: Actions) {
    this.hudEl.append(
      h('div', { cls: 'purse', title: 'Coins' }, coinIcon(), this.coins),
      h('div', { cls: 'row' }, h('span', { cls: 'label' }, 'Back'), this.spine),
      h('div', { cls: 'row' }, this.hypeText, this.hypeBar),
    );
    this.length.append(h('div', { cls: 'len-text' }, this.lengthText, this.lengthOf), h('div', { cls: 'len-bar' }, this.lengthFill));
    this.muteBtn = h('button', { type: 'button', onclick: () => { act.unlock(); act.mute(); } });
    this.calmBtn = h('button', { type: 'button', onclick: () => act.calm(), title: 'Turns off shaking, spinning and zooming' });
    this.vol = h('input', { type: 'range', min: '0', max: '100', ariaLabel: 'Volume', oninput: () => { act.unlock(); act.volume(Number(this.vol.value) / 100); }, onchange: () => this.vol.blur() });
    let sure = 0;
    const over = h('button', { type: 'button', onclick: () => {
      if (performance.now() - sure < 3000) { sure = 0; over.textContent = 'Start over'; act.startOver(); } else { sure = performance.now(); over.textContent = 'Really?'; setTimeout(() => { over.textContent = 'Start over'; }, 3000); }
    } }, 'Start over');
    this.chips.append(this.muteBtn, this.vol, this.calmBtn, h('button', { type: 'button', onclick: () => act.share() }, 'Share my legend'), over);
    // Keep Space for pulling, never for re-clicking the last button.
    this.chips.addEventListener('click', () => (document.activeElement as HTMLElement | null)?.blur());
    this.root.append(this.hudEl, this.length, this.chips, this.live);
  }

  get panelOpen() { return !!this.panel; }
  get sharing() { return !!this.shareEl; }

  playing(on: boolean) { this.root.classList.toggle('watching', !on); }

  settings(s: Settings) {
    this.muteBtn.textContent = s.muted ? 'Sound off' : 'Sound on'; this.muteBtn.setAttribute('aria-pressed', String(!s.muted));
    this.calmBtn.textContent = s.calm ? 'Calm: on' : 'Calm: off'; this.calmBtn.setAttribute('aria-pressed', String(s.calm));
    this.vol.value = String(Math.round((s.muted ? 0 : s.volume) * 100));
  }

  nudgeHud() { this.hudEl.classList.add('live'); }

  hud(g: Game | null) {
    if (!g) return;
    const { run, hype, coins, inches, act, phase, stats } = g.state;
    const fresh = stats.heaves === 0;
    this.root.classList.toggle('fresh', fresh);
    if (coins !== this.lastCoins) {
      if (coins > this.lastCoins && this.lastCoins >= 0) { this.coins.parentElement!.classList.remove('bump'); void this.coins.offsetWidth; this.coins.parentElement!.classList.add('bump'); }
      this.lastCoins = coins; this.coins.textContent = fmt(coins);
    }
    const back = phase === 'heave' ? run.back : 0;
    const key = `${back}/${run.backMax}`;
    if (key !== this.backKey) {
      this.backKey = key;
      this.spine.replaceChildren(...Array.from({ length: run.backMax }, (_, i) => h('i', { cls: back >= i + 1 ? '' : back > i ? 'half' : 'gone' })));
      this.spine.setAttribute('aria-label', `${back} of ${run.backMax} heaves left`);
    }
    this.hypeFill.style.transform = `scaleX(${hype})`;
    this.hypeBar.classList.toggle('full', g.syncReady);
    this.hypeText.textContent = g.syncReady ? 'READY!' : 'Crowd';
    const text = feetAndInches(inches);
    if (text !== this.lastLen) { this.lastLen = text; this.lengthText.textContent = text; }
    this.lengthOf.textContent = ` of ${act === 1 ? '12' : '300'} ft`;
    this.lengthFill.style.transform = `scaleX(${inches / g.target})`;
  }

  panelWidth() { return this.panel?.classList.contains('side') ? this.panel.offsetWidth + 24 : 0; }

  private setPanel(el: HTMLElement): number {
    this.panel?.remove();
    this.panel = el; this.root.append(el); this.root.classList.add('open');
    return this.panelWidth();
  }
  closePanels() { this.panel?.remove(); this.panel = null; this.shareEl?.remove(); this.shareEl = null; this.root.classList.remove('open'); (document.activeElement as HTMLElement | null)?.blur(); }

  // ---- shop
  private rows = new Map<UpgradeId, HTMLButtonElement>();
  openShop(g: Game): number {
    this.rows.clear();
    const list = h('div', { cls: 'bill' });
    upgradesForAct(g.state.act).forEach((u, i) => {
      const b = h('button', { type: 'button', cls: 'item', onclick: () => this.act.buy(u.id) });
      b.dataset.key = String(i + 1); this.rows.set(u.id, b); list.append(b);
    });
    const go = h('button', { type: 'button', cls: 'go', onclick: () => this.act.go() }, 'Have another go', h('kbd', {}, 'Space'));
    const w = this.setPanel(h('section', { cls: 'side shop', ariaLabel: 'Things to buy' },
      h('header', {}, h('h2', {}, g.state.act === 1 ? 'Procure Assistance' : 'Procure More Assistance'), h('div', { cls: 'purse' }, coinIcon(), h('b', { cls: 'shop-coins' }))), list, go));
    this.shop(g);
    return w;
  }
  shop(g: Game) {
    this.panel?.querySelector('.shop-coins')?.replaceChildren(fmt(g.state.coins));
    let any = false;
    for (const [id, b] of this.rows) {
      const def = UPGRADES[id]; const lv = g.level(id); const cost = g.cost(id); const tier = def.tiers[Math.min(lv, def.tiers.length - 1)];
      const can = g.canBuy(id); any ||= can;
      const maxed = cost === null;
      b.className = `item${can ? ' can' : ''}${maxed ? ' max' : ''}`; b.setAttribute('aria-disabled', String(!can));
      const pips = h('span', { cls: 'pips' }, ...def.tiers.map((_, i) => h('i', { cls: i < lv ? 'on' : '' })));
      const fill = h('i', { cls: 'saved' }); fill.style.transform = `scaleX(${maxed ? 0 : Math.min(1, g.state.coins / cost)})`;
      b.replaceChildren(fill, h('kbd', {}, b.dataset.key!), icon(id, 54),
        h('span', { cls: 'what' }, h('strong', {}, tier.name), h('span', {}, maxed ? 'You own all of it' : tier.does), h('em', {}, tier.quip)),
        h('span', { cls: 'price' }, ...(maxed ? ['Done'] : [coinIcon(), fmt(cost)]), pips));
    }
    this.panel?.querySelector('.go')?.classList.toggle('ready', !any);
  }
  refuse(id: UpgradeId) { const b = this.rows.get(id); if (!b) return; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
  moveFocus(d: number) {
    const all = [...(this.panel?.querySelectorAll<HTMLElement>('button') ?? [])]; if (!all.length) return;
    const i = all.indexOf(document.activeElement as HTMLElement); all[(i + d + all.length) % all.length].focus();
  }

  // ---- relics
  openRelics() {
    const cards = RELIC_IDS.map((id, i) => h('button', { type: 'button', cls: 'relic', onclick: () => this.act.relic(id) },
      icon(id === 'bors' ? 'bors' : id === 'opener' ? 'opener' : 'grease', 116), h('strong', {}, RELICS[id].name), h('span', {}, RELICS[id].does), h('em', {}, RELICS[id].quip), h('kbd', {}, String(i + 1))));
    this.setPanel(h('section', { cls: 'centre', ariaLabel: 'Choose one relic' }, h('h2', {}, 'You may bring ONE thing'), h('p', {}, 'The village would like everything else back. Especially the coins.'), h('div', { cls: 'relics' }, ...cards)));
  }

  // ---- the end
  openFinish(g: Game, name: string): number {
    const { stats } = g.state; const m = Math.floor(stats.seconds / 60); const s = Math.round(stats.seconds % 60);
    const rows: [string, string][] = [
      ['Sword pulled', '312 feet'], ['Time spent pulling', `${m}m ${s}s`], ['Heaves', String(stats.heaves)], ['Longest single yank', feetAndInches(stats.bestYank)],
      ['Times your back went', String(collapses(stats))], ['Cows launched in error', String(stats.cows)],
    ];
    const who = h('h2', {});
    const show = (n: string) => { who.textContent = `King ${cleanName(n) || 'Wat'} ${TITLES[pickTitle(g)]}`; };
    show(name);
    return this.setPanel(h('section', { cls: 'side finish', ariaLabel: 'The end' },
      who, h('p', {}, 'By law, whoever pulls the sword is King. The sword does not fit in the castle. Neither, now, does the castle.'),
      h('dl', {}, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
      this.shareForm(name, show),
      h('button', { type: 'button', cls: 'go', onclick: () => this.act.replay() }, 'Best of three?')));
  }

  private shareForm(name: string, onName: (n: string) => void = () => {}) {
    const link = h('input', { type: 'text', readOnly: true, cls: 'link', ariaLabel: 'Your link', value: this.act.name(name), onfocus: () => link.select() });
    const who = h('input', { type: 'text', maxLength: MAX_NAME, value: name, placeholder: 'Wat', ariaLabel: 'Your name', oninput: () => { link.value = this.act.name(who.value); onName(who.value); copy.textContent = 'Copy my legend'; } });
    const copy = h('button', { type: 'button', cls: 'copy', onclick: async () => {
      try { await navigator.clipboard.writeText(link.value); } catch { link.select(); document.execCommand('copy'); }
      copy.textContent = 'Copied! Go and bother someone.'; this.act.copied();
    } }, 'Copy my legend');
    const see = h('a', { target: '_blank', rel: 'noopener', cls: 'see', href: link.value, onclick: () => { see.href = link.value; } }, 'See the proclamation');
    return h('div', { cls: 'share' }, h('label', {}, 'Known as ', who), link, h('div', { cls: 'share-row' }, copy, see));
  }
  openShare(_g: Game, name: string) {
    if (this.shareEl) { this.escape(); return; }
    this.shareEl = h('section', { cls: 'centre small', ariaLabel: 'Share my legend' }, h('h2', {}, 'Share my legend'),
      h('p', {}, 'One link. A herald, your crew, your title, and no dignity. Nothing is uploaded: it all lives in the link.'), this.shareForm(name), h('button', { type: 'button', cls: 'close', onclick: () => this.escape() }, 'Back to the sword'));
    this.root.append(this.shareEl);
  }
  escape() { if (this.shareEl) { this.shareEl.remove(); this.shareEl = null; } else if (this.debug) { this.debug.remove(); this.debug = null; clearInterval(this.debugTimer); } }

  // ---- proclamation
  proclaim(title: string, text: string) {
    const key = title + text; if (key === this.scrollKey) return; this.scrollKey = key;
    const t = h('h2', {}, title); const p = h('p', {}, text);
    if (!this.scroll) { this.scroll = h('section', { cls: 'scroll', ariaLive: 'polite' }); this.root.append(this.scroll); }
    this.scroll.replaceChildren(t, p);
  }
  proclaimEnd(who: string, text: string, done: boolean) {
    this.scrollKey = '';
    this.scroll?.classList.add('final');
    const b = h('button', { type: 'button', cls: 'go', onclick: () => { this.act.unlock(); this.act.tryIt(); } }, 'Try pulling it yourself', h('kbd', {}, 'Space'));
    this.scroll?.replaceChildren(h('h2', {}, who), h('p', {}, `${text.charAt(0).toUpperCase()}${text.slice(1)}`), h('p', { cls: 'dare' }, done ? 'There is another sword. There is always another sword.' : 'The rest of it is still in there.'), b);
  }
  endShow() { this.scroll?.remove(); this.scroll = null; }

  notice(text: string) { const n = h('div', { cls: 'notice' }, text); this.root.append(n); this.live.textContent = text; setTimeout(() => n.remove(), 6000); }

  // ---- hidden debug
  toggleDebug(tel: Telemetry, info: () => string) {
    if (this.debug) { this.debug.remove(); this.debug = null; clearInterval(this.debugTimer); return; }
    const now = h('p'); const pre = h('pre');
    const refresh = () => { now.textContent = info(); };
    const json = () => JSON.stringify(tel.all(), null, 2);
    const list = () => { const all = tel.all(); pre.textContent = all.slice(-12).reverse().map((s) => `${s.started.slice(0, 16)}  played ${Math.round(s.secondsPlayed)}s  stopped: ${s.stoppedAt}  runs ${s.runs}  finished ${s.finished}  replays ${s.replays}  shares made ${s.sharesCreated} / opened ${s.sharesOpened}\n${s.perf.map((p) => `   synced yank: crowd ${p.crowd}, ${p.avgFps} fps avg, p95 ${p.p95ms} ms, worst ${p.worstMs} ms`).join('\n')}`).join('\n'); };
    refresh(); list();
    this.debugTimer = window.setInterval(() => { refresh(); list(); }, 1000);
    this.debug = h('section', { cls: 'debug' }, h('b', {}, 'Playtest ledger (this browser only)'), now,
      h('div', {}, h('button', { type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([json()], { type: 'application/json' })), download: 'pull-the-sword-playtest.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); } }, 'Export JSON'),
        h('button', { type: 'button', onclick: () => void navigator.clipboard.writeText(json()) }, 'Copy JSON'), h('button', { type: 'button', onclick: () => { tel.clear(); list(); } }, 'Clear past sessions')), pre);
    this.root.append(this.debug);
  }
}

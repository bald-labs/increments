import type { Sound } from './audio';
import { CrowdArt, type Mood } from './art/crowd';
import { WAT_HEAD, bors, cow, devil, dragon, goose, herald, mum, ox, piper, star, trebuchet, wat, wizard } from './art/actors';
import { C, TAU, banderole, boil, clamp, dot, ease, hash, inkText, lerp, line, oval, poly, shape, type Ctx, type Pt } from './art/ink';
import {
  PX_PER_INCH, STONE_TOP, WORLD, blade, buildBorder, buildScene, gantry, hilt, kegs, pieStall, roundel, rope, royalBox, sightFor,
  sightText, snailKnight, stone, sunRays, titleCard, turnips, type Border,
} from './art/scenery';
import { ARRIVE, BARKS, FIRST, WAT, pick } from './lines';
import type { Act, UpgradeId } from './sim/config';
import type { Game, GameEvent } from './sim/game';
import { feetAndInches } from './sim/legend';

interface Bit { kind: 'dust' | 'spark' | 'chip' | 'coin' | 'hat' | 'cow' | 'star' | 'flame' | 'feather'; x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; rot: number; vr: number; col: string; rest: boolean; home: number }
interface Pop { text: string; x: number; y: number; t: number; dur: number; size: number; col: string; rot: number }
interface Bubble { text: string; x: number; y: number; t: number; dur: number; size: number }
interface Person { x: number; y: number; v: number; court: boolean; phase: number; cheer: number; gasp: number; faint: number; enter: number; nerve: number }
interface Cue { at: number; run: () => void }

const HAND_Y = -170;
const GUARD_REST = -126;
const HALO = { x: WAT_HEAD.x, y: WAT_HEAD.y + 2, r: 82, a0: Math.PI * 0.76, sweep: Math.PI * 1.46 };
const MAX_BITS = 320;

export class Stage {
  private c: Ctx;
  private W = 0; private H = 0; private dpr = 1;
  private scenes = new Map<string, HTMLCanvasElement>();
  private border!: Border;
  private art!: CrowdArt;
  private people: Person[] = [];
  private bits: Bit[] = [];
  private pops: Pop[] = [];
  private bubbles: Bubble[] = [];
  private cues: Cue[] = [];
  private cueT = 0;
  private t = 0; private boilT = 0; private barkT = 4;

  private rise = 0; private riseV = 0;
  private strain = 0; private yank = 0; private hurt = 0; private slump = 0; private joy = 0; private look = 0;
  private tug = 0; private arm = 0; private armV = 0; private cowHome = 0; private cast = 0; private float = 0; private fire = 0; private heat = 0; private honk = 0;
  private rays = 0; private hold = 0; private kick = 0; private kickV = 0; private tilt = 0; private zoom = 1.18; private zoomPunch = 0; private panX = 0;
  private arrivals = new Map<UpgradeId, number>();
  private stoneWob = 0;
  private sight = -1; private sightPop = 0;
  private turn = 0; private turnImg: HTMLCanvasElement | null = null; private chapter = 0;
  private freed: { t: number; stuck: boolean } | null = null;
  private heraldX: number | null = null; private heraldTalk = 0;
  private split = 0;
  private otherEnd = 0;
  private titleT = 0;
  private purse = 0;

  reduced = false;
  panel = 0;
  legendMode = false;
  hideTitle = false;
  onPurse: (n: number) => void = () => {};
  drawMs = 0;

  constructor(readonly canvas: HTMLCanvasElement, private snd: Sound, public game: Game) {
    this.c = canvas.getContext('2d', { alpha: false })!;
    this.resize();
    this.syncTo(game);
  }

  /** Lower than devicePixelRatio when the machine cannot keep up. */
  quality = 1;

  resize() {
    this.W = window.innerWidth; this.H = window.innerHeight;
    const cap = Math.sqrt(3.4e6 / Math.max(1, this.W * this.H));
    this.dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, 2, cap) * this.quality);
    this.canvas.width = Math.round(this.W * this.dpr); this.canvas.height = Math.round(this.H * this.dpr);
    this.scenes.clear();
    this.border = buildBorder(this.W, this.H, this.dpr, this.game.state.act);
    const s = clamp(this.baseScale() * this.dpr, 0.4, 2);
    if (!this.art || Math.abs(this.art.scale - s) > 0.001) this.art = new CrowdArt(s);
  }

  private baseScale() { return Math.max(Math.min(this.H / 900, this.W / 1250), (this.H * 0.735) / 940); }
  private scene(act: Act) {
    const key = `${act}`;
    let s = this.scenes.get(key);
    if (!s) { s = buildScene(act, Math.min(this.baseScale() * this.dpr, 2)); this.scenes.set(key, s); }
    return s;
  }

  /** Snap every visual to a game's state (load, replay, act change). */
  syncTo(game: Game) {
    this.game = game;
    this.rise = game.state.inches * PX_PER_INCH; this.riseV = 0;
    this.bits = []; this.pops = []; this.bubbles = []; this.cues = [];
    this.arrivals.clear();
    this.strain = this.yank = this.hurt = this.slump = this.joy = this.arm = this.armV = this.cast = this.fire = this.heat = this.rays = this.tug = 0;
    this.freed = null; this.heraldX = null; this.split = 0; this.otherEnd = 0; this.float = 0; this.hold = 0; this.titleT = 0;
    this.sight = -1; this.purse = game.state.coins;
    this.people = [];
    this.buildCrowd();
    for (const p of this.people) p.enter = 1;
    if (game.state.phase === 'shop') this.slump = 1;
    this.border = buildBorder(this.W, this.H, this.dpr, game.state.act);
    this.scene(game.state.act);
  }

  get turning() { return this.turn > 0; }
  cancelChapter() { this.chapter = 0; }
  get busy() { return this.cues.length > 0 || this.turn > 0; }

  private crowdTarget() {
    const { act, inches } = this.game.state; const p = inches / this.game.target;
    return act === 1 ? Math.round(3 + p ** 0.6 * 38 + this.game.level('pies') * 9)
      : Math.round(66 + p ** 0.6 * 76 + this.game.level('nobles') * 10);
  }
  get crowdSize() { return this.people.length; }

  private slots: { x: number; y: number }[] = [];
  private buildCrowd() {
    if (!this.slots.length) {
      const all: { x: number; y: number; k: number }[] = [];
      for (let r = 0; r < 4; r++) for (let i = 0; i < 48; i++) {
        const x = -1175 + i * 50 + (r % 2) * 25 + (hash(i * 3 + r) - 0.5) * 22;
        all.push({ x, y: 130 + r * 44 + hash(i + r * 9) * 10, k: Math.abs(x) + hash(i * 5 + r * 11) * 330 + r * 60 });
      }
      this.slots = all.sort((a, b) => a.k - b.k);
      this.slots.splice(0, 0, { x: -265, y: 138 }, { x: 238, y: 132 }, { x: 318, y: 142 });
    }
    const want = Math.min(this.crowdTarget(), this.slots.length);
    const { act } = this.game.state;
    let added = false;
    while (this.people.length < want) {
      const i = this.people.length; const s = this.slots[i];
      this.people.push({ x: s.x, y: s.y, v: Math.floor(hash(i * 1.7 + act * 40) * 16), court: act === 2 && hash(i * 9.1) < 0.68, phase: hash(i) * TAU, cheer: 0, gasp: 0, faint: 0, enter: 0, nerve: hash(i * 2.3) });
      added = true;
    }
    if (added) this.people.sort((a, b) => a.y - b.y);
  }

  private at(s: number, run: () => void) { this.cues.push({ at: this.cueT + s, run }); }
  skip() { if (this.cueT < 1.2 || !this.cues.length) return; const c = [...this.cues].sort((a, b) => a.at - b.at); this.cues = []; for (const q of c) q.run(); }

  say(text: string, x: number, y: number, dur = 1.9, size = 24) {
    this.bubbles = this.bubbles.filter((b) => Math.abs(b.x - x) > 150 || Math.abs(b.y - y) > 60);
    if (this.bubbles.length > 3) this.bubbles.shift();
    this.bubbles.push({ text, x, y, t: 0, dur, size });
  }
  private crowdSay(lines: readonly string[], dur = 1.8) {
    const edge = Math.min(560, this.W / this.baseScale() / 2 - 230);
    const near = this.people.filter((p) => Math.abs(p.x) < edge && Math.abs(p.x) > 120 && p.enter >= 1 && p.y < 200);
    const p = near.length ? pick(near) : this.people[0];
    if (p) this.say(pick(lines), clamp(p.x, -edge, edge), p.y - 150, dur);
  }
  private pop(text: string, x: number, y: number, size: number, col: string, dur = 1.1) {
    if (this.legendMode) { if (text.startsWith('HOT!')) return; y = Math.max(y, -360); if (x < 0) x -= 170; }
    this.pops = this.pops.filter((p) => Math.abs(p.x - x) > 190 || Math.abs(p.y - y) > 75);
    this.pops.push({ text, x, y, t: 0, dur, size, col, rot: (Math.random() - 0.5) * 0.14 });
  }
  private bit(kind: Bit['kind'], x: number, y: number, vx: number, vy: number, life: number, r: number, col: string) {
    if (this.bits.length >= MAX_BITS) this.bits.shift();
    this.bits.push({ kind, x, y, vx, vy, life, max: life, r, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, col, rest: false, home: 0 });
  }
  private spray(n: number, power: number) {
    const k = this.reduced ? 0.4 : 1;
    for (let i = 0; i < n * k; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4; const v = (180 + Math.random() * 420) * (0.6 + power);
      this.bit('spark', (Math.random() - 0.5) * 30, STONE_TOP, Math.cos(a) * v, Math.sin(a) * v, 0.3 + Math.random() * 0.4, 2 + Math.random() * 2.5, Math.random() > 0.4 ? C.gold : C.pale);
      if (i % 2) this.bit('dust', (Math.random() - 0.5) * 120, STONE_TOP + 6, (Math.random() - 0.5) * 260, -40 - Math.random() * 130, 0.5 + Math.random() * 0.6, 8 + Math.random() * 16 * (0.6 + power), C.vellum);
      if (i % 3 === 0) this.bit('chip', (Math.random() - 0.5) * 60, STONE_TOP, Math.cos(a) * v * 0.7, Math.sin(a) * v * 0.8, 1.1, 4 + Math.random() * 7 * (0.7 + power), C.stone);
    }
  }
  private toss(coins: number, big: boolean) {
    const n = Math.min(big ? 46 : 14, Math.ceil(coins ** 0.62) + 1);
    const w = this.W / this.baseScale() / 2 + 60;
    const from = this.people.filter((p) => Math.abs(p.x) < w);
    for (let i = 0; i < n; i++) {
      const p = from.length ? pick(from) : { x: 200, y: 130 };
      const tx = (Math.random() - 0.5) * 420; const T = 0.65 + Math.random() * 0.4;
      const y0 = p.y - 110; const ty = 4;
      this.bit('coin', p.x, y0, (tx - p.x) / T, (ty - y0 - 0.5 * 1500 * T * T) / T, 60, 7.5, this.game.level('nobles') > 1 && i % 6 === 0 ? C.red : C.gold);
    }
  }

  event(e: GameEvent) {
    const { snd } = this;
    if (e.type === 'yank') this.onYank(e);
    else if (e.type === 'hyped') {
      this.pop('The crowd is READY', 0, -430, 46, C.pale, 1.5); snd.drumroll(); snd.cheer(0.4);
      for (const p of this.people) p.cheer = 0.7 + Math.random() * 0.7;
      this.honk = 1;
    } else if (e.type === 'trebReady') { snd.loaded(); this.say('LOADED!', -560, -360, 1.6, 30); } else if (e.type === 'runEnd') this.onRunEnd();
  }

  private onYank(e: Extract<GameEvent, { type: 'yank' }>) {
    const { snd, game } = this; const { act } = game.state;
    const size = clamp(this.people.length / 150, 0.08, 1);
    const good = e.quality === 'sweet' || e.quality === 'perfect' || e.quality === 'crit';
    const power = e.sync ? 1 : e.treb ? 0.8 : e.quality === 'crit' ? 0.7 : e.quality === 'perfect' ? 0.45 : e.quality === 'sweet' ? 0.25 : 0.04;
    const motion = this.reduced ? 0 : 1;
    this.riseV += good || e.first ? 260 + power * 700 : 60;
    this.stoneWob = 0.2 + power;
    this.yank = good || e.first ? 1 : 0.35;
    this.tug = good ? 1 : 0.2;
    this.strain = 0;
    this.kickV += motion * (power * 620 + 30); this.tilt = motion * (Math.random() - 0.5) * power * 0.035;
    this.hold = motion * (e.sync ? 0.13 : power > 0.4 ? 0.06 : 0.02);
    this.zoomPunch = motion * power * (e.sync ? -0.17 : 0.03);
    this.toss(e.coins, e.sync);
    snd.strain(0, 0, false);

    if (e.quality === 'snap') {
      if (e.caught) { this.say('BORS CATCH.', 330, -240, 1.6, 28); snd.grunt(); snd.thunk(0.3); this.hurt = 0.2; } else {
        this.hurt = 1; snd.spine(); snd.aww(size); this.pop('MY BACK!', -110, -400, 64, C.red, 1.3);
        for (const p of this.people) p.gasp = 0.9 + Math.random() * 0.5;
        for (let i = 0; i < 5; i++) this.bit('star', WAT_HEAD.x, WAT_HEAD.y, (Math.random() - 0.5) * 420, -200 - Math.random() * 200, 0.9, 11, C.gold);
        this.crowdSay(BARKS.snap);
      }
    } else if (e.quality === 'weak') {
      snd.nudge();
      if (!e.first) { this.pop(pick(['eh.', 'hnf.', 'nope.', 'pfft.']), -110, -380, 38, C.vellum, 0.8); if (Math.random() < 0.5) this.crowdSay(BARKS.weak); }
    } else {
      snd.thunk(power); snd.ring(power, e.combo, act); this.spray(6 + power * 34, power);
      for (const p of this.people) if (e.sync || p.nerve < 0.35 + power) p.cheer = 0.6 + Math.random() * (0.5 + power);
      if (!e.sync) { snd.cheer(size * (0.3 + power * 0.7)); if (Math.random() < 0.4) this.crowdSay(e.quality === 'sweet' ? BARKS.good : BARKS.perfect); }
    }
    if (e.first) {
      snd.gasp(0.3); snd.ring(0.1, 0, 1); this.spray(5, 0.1);
      this.pop('¼ inch!', 150, -300, 62, C.pale, 2);
      this.at(0.45, () => this.say(FIRST[0], 238, -30, 2.6, 26)); this.at(0.5, () => { snd.cheer(0.12); for (const p of this.people) p.cheer = 1.2; });
      this.cueT = 0; this.cues.forEach((q, i) => { q.at = 0.45 + i * 0.05; });
      return;
    }
    if (good || e.inches > 1) this.pop(`+${feetAndInches(e.inches)}`, 168, -290 - Math.random() * 40, 38 + power * 40, e.sync ? C.gold : C.pale, 1.2 + power * 0.5);
    if (e.quality === 'perfect' && !e.sync) this.pop(e.combo > 2 ? `HEAVE-HO! ×${e.combo}` : 'HEAVE-HO!', -110, -400, 54, C.gold, 1);
    else if (e.quality === 'sweet' && !e.sync) this.pop(e.combo > 2 ? `HEAVE! ×${e.combo}` : 'HEAVE!', -110, -394, 44, C.pale, 0.9);
    if (e.quality === 'crit') { this.fire = 1; this.heat = 1; snd.roar(0.5); this.pop('HOT! HOT! HOT!', -110, -410, 58, '#ff9a4a', 1.2); this.flames(26); }
    if (e.treb) { this.armV = 13; this.cowHome = 1.6; snd.launch(); }
    if (e.cow) {
      this.armV = 13; this.cowHome = 2.6; snd.launch(); snd.moo(0.25);
      this.bit('cow', -500, -400, 620, -560, 2.4, 1, C.white); this.pop('COW!', -300, -430, 66, C.white, 1.3); this.crowdSay(BARKS.cow);
      for (const p of this.people) p.gasp = 1.2;
    }
    if (e.float) { this.cast = 1; snd.magic(e.sync); }
    if (e.sync) this.onSync(size);
  }

  private flames(n: number) { for (let i = 0; i < n; i++) this.bit('flame', 210 - Math.random() * 190, -520 + Math.random() * 130, -260 - Math.random() * 160, 120 + Math.random() * 190, 0.35 + Math.random() * 0.4, 10 + Math.random() * 16, Math.random() > 0.5 ? C.gold : '#f0702e'); }

  private onSync(size: number) {
    const { snd, game } = this;
    this.rays = 1; this.joy = 1; this.honk = 1;
    this.pop('ALL TOGETHER!', 70, -425, 92, C.gold, 1.7);
    snd.cheer(clamp(size + 0.35)); snd.crumble(); snd.fanfare(false);
    if (game.haulLevel > 0) { snd.moo(0.1); snd.grunt(); }
    if (game.level('treb') > 0) this.flingArm();
    if (game.level('dragon') > 0) { this.fire = 1; this.heat = 1; snd.roar(1); this.flames(34); }
    this.crowdSay(BARKS.sync, 2.2);
    for (const p of this.people) {
      p.cheer = 1.4 + Math.random() * 1.4;
      if (p.nerve > 0.86) p.faint = 3.2 + Math.random();
      if (Math.random() < 0.16) this.bit('hat', p.x, p.y - 130, (Math.random() - 0.5) * 180, -560 - Math.random() * 380, 2.2, 13, [C.red, C.blue, C.gold, C.green][Math.floor(Math.random() * 4)]);
    }
  }
  private flingArm() { this.armV = 13; this.cowHome = 1.6; this.snd.launch(); }

  private onRunEnd() {
    this.slump = 0.03; this.snd.strain(0, 0, false); this.snd.float(false);
    setTimeout(() => this.snd.womp(), 260);
    if (!this.legendMode) this.say(pick(WAT.run), -260, -210, 2.4, 26);
    for (const b of this.bits) if (b.kind === 'coin') b.home = 0.35 + Math.random() * 0.5;
  }

  wake() { this.slump = 0; this.hurt = 0; this.strain = 0; if (Math.random() < 0.5) this.say(pick(WAT.start), -250, -330, 1.2); }

  bought(id: UpgradeId) {
    const { snd } = this; const lv = this.game.level(id);
    this.arrivals.set(id, 0);
    snd.buy();
    const where: Record<UpgradeId, Pt> = {
      grease: [240, -110], turnip: [-250, -80], bors: [lv === 1 ? 330 : lv === 2 ? 410 : 540, -250], pies: [-620, -190], piper: [-480, -190], gary: [-370, -330],
      butter: [260, -110], ale: [-290, -130], oxen: [520, -200], wizard: [-400, -420], treb: [-600, -380], dragon: [330, -420], nobles: [560, -470],
    };
    const [x, y] = where[id];
    const edge = this.W / this.baseScale() / 2 - this.panel / this.baseScale() / 2 - 160;
    setTimeout(() => this.say(ARRIVE[id][lv - 1] ?? '', clamp(x, -edge, edge), y, 2.2, 26), 380);
    const sound: Partial<Record<UpgradeId, () => void>> = {
      grease: () => { snd.squelch(); snd.honk(); this.honk = 1; }, butter: () => snd.squelch(), turnip: () => snd.crunch(), ale: () => snd.glug(),
      bors: () => (lv === 3 ? snd.moo() : snd.grunt()), oxen: () => { snd.moo(); snd.moo(0.4); }, gary: () => snd.magic(true), wizard: () => snd.magic(true),
      treb: () => snd.loaded(), dragon: () => snd.roar(0.6), nobles: () => snd.fanfare(false), pies: () => snd.cheer(0.2), piper: () => snd.aww(0.2),
    };
    sound[id]?.();
    this.crowdFill();
  }
  private crowdFill() { this.buildCrowd(); }

  // ---- cinematics ----------------------------------------------------------

  revealLetterOpener(done: () => void) {
    const { snd } = this;
    this.cueT = 0; this.cues = [];
    this.freed = { t: 0, stuck: false }; this.slump = 0; this.hurt = 0; this.rays = 1.6; this.joy = 1.6; this.zoomPunch = this.reduced ? 0 : -0.1;
    snd.strain(0, 0, false); snd.float(false); snd.thunk(1); snd.ring(1, 8, 1); snd.fanfare(true); snd.cheer(0.9);
    this.spray(46, 1); this.pops = []; this.bubbles = [];
    this.pop('IT’S OUT!', 0, -470, 110, C.gold, 2.4);
    const everyone = (k: 'cheer' | 'gasp', d: number) => { for (const p of this.people) p[k] = d + Math.random() * 0.6; };
    everyone('cheer', 2.2);
    for (let i = 0; i < 24; i++) this.bit('hat', (Math.random() - 0.5) * 900, 20, (Math.random() - 0.5) * 200, -600 - Math.random() * 400, 2.4, 13, pick([C.red, C.blue, C.gold, C.green]));
    this.at(2.6, () => { this.heraldX = 620; });
    this.at(3.9, () => { this.heraldTalk = 1; this.joy = 0; this.look = 1; this.say('Ahem.', 330, -215, 1.1, 32); snd.nudge(); });
    this.at(5.2, () => { this.heraldTalk = 1.6; this.say('That is the King’s letter opener.', 330, -225, 2.5, 32); });
    this.at(6.1, () => { snd.womp(); everyone('gasp', 1.6); this.hurt = 0.5; });
    this.at(8.0, () => { this.hurt = 0; this.heraldTalk = 1.6; this.say('The SWORD is up at the palace.', 330, -225, 2.3, 32); this.split = 0.01; snd.crumble(); this.spray(24, 0.6); this.kickV += this.reduced ? 0 : 300; });
    this.at(10.4, () => { this.heraldTalk = 1.4; this.say('It is... slightly longer.', 330, -225, 2.6, 32); snd.gasp(0.7); everyone('gasp', 1.8); });
    this.at(12.4, done);
  }

  turnPage(next: () => void) {
    const img = document.createElement('canvas'); img.width = this.canvas.width; img.height = this.canvas.height;
    img.getContext('2d')!.drawImage(this.canvas, 0, 0);
    this.turnImg = img; this.turn = 0.001; this.snd.page();
    next();
    this.chapter = 3.4;
    this.snd.fanfare(true);
    if (!this.legendMode) setTimeout(() => this.crowdSay(['Who is that?', 'Is he the plumber?', 'He has brought a goose?'], 2.2), 3300);
  }

  finale(done: () => void) {
    const { snd } = this;
    this.cueT = 0; this.cues = [];
    this.slump = 0; this.rays = 2.4; this.joy = 2; this.tug = 1; this.riseV = this.reduced ? 0 : 2600; this.fire = this.game.level('dragon') ? 1 : 0;
    snd.strain(0, 0, false); snd.crumble(); snd.cheer(1); snd.fanfare(true); snd.ring(1, 8, 2);
    this.spray(60, 1); this.pops = []; this.bubbles = []; this.pop('IT’S FREE!', 0, -480, 120, C.gold, 2.2);
    for (const p of this.people) p.cheer = 2.2 + Math.random();
    const devilSay = (s: string, d: number) => this.say(s, 250, -350, d, 32);
    this.at(2.3, () => { this.otherEnd = 0.01; snd.thunk(1); snd.gasp(1); this.rays = 0; this.joy = 0; this.look = 0.6; for (const p of this.people) { p.cheer = 0; p.gasp = 5; } });
    this.at(4.3, () => { devilSay('Oh.', 1.3); });
    this.at(5.9, () => { devilSay('So YOU’RE who’s been pulling.', 2.5); });
    this.at(8.7, () => { devilSay('We were winning, you know.', 2.6); snd.womp(); this.hurt = 0.35; });
    this.at(11.6, () => { this.hurt = 0; devilSay('Best of three?', 3.4); snd.cheer(0.8); for (const p of this.people) p.cheer = 2; });
    this.at(13.2, done);
  }

  // ---- frame ----------------------------------------------------------------

  private update(dtReal: number) {
    this.t += dtReal; this.boilT += dtReal;
    if (this.boilT > 0.17) { this.boilT = 0; if (!this.reduced) boil.frame = (boil.frame + 1) % 4; }
    const { game } = this; const { state } = game; const { run } = state;
    this.cueT += dtReal;
    const due = this.cues.filter((q) => q.at <= this.cueT);
    if (due.length) { this.cues = this.cues.filter((q) => q.at > this.cueT); due.forEach((q) => q.run()); }
    if (this.turn > 0) { this.turn += dtReal / (this.reduced ? 0.4 : 1.15); if (this.turn >= 1) { this.turn = 0; this.turnImg = null; } }
    this.chapter = Math.max(0, this.chapter - dtReal);
    if (this.hold > 0) { this.hold -= dtReal; return; }
    const dt = dtReal;
    const damp = (v: number, k: number) => v * Math.exp(-k * dt);

    const holding = run.holding && state.phase === 'heave';
    this.strain = holding ? run.strain : damp(this.strain, 16);
    const crowd = clamp(this.people.length / 150, 0.05, 1);
    if (state.phase === 'heave' || holding) this.snd.strain(this.strain, crowd, holding);
    this.float = lerp(this.float, run.float > 0 ? 1 : 0, clamp(dt * 6)); this.snd.float(run.float > 0 && state.phase === 'heave');

    const target = state.inches * PX_PER_INCH + (holding ? this.strain * 5 : 0) + (state.act === 1 ? Math.min(6, state.inches) : 0);
    const big = Math.abs(target - this.rise) > 900;
    const k = big ? 60 : 240; const damping = big ? 13 : 19;
    this.riseV += ((target - this.rise) * k - this.riseV * damping) * dt; this.rise += this.riseV * dt;
    if (this.otherEnd > 0) this.otherEnd += dt;

    this.yank = damp(this.yank, 3.6); this.tug = damp(this.tug, 4); this.hurt = this.freed || this.otherEnd ? this.hurt : damp(this.hurt, 1.5);
    this.cast = damp(this.cast, 1.6); this.fire = damp(this.fire, 1.7); this.heat = damp(this.heat, 0.7); this.honk = damp(this.honk, 3.2);
    this.rays = Math.max(0, this.rays - dt * 0.75); this.joy = Math.max(0, this.joy - dt * 0.7); this.stoneWob = damp(this.stoneWob, 7);
    if (state.phase === 'shop' && this.slump < 1) this.slump = Math.min(1, this.slump + dt * 4);
    if (!this.freed && !this.otherEnd) this.look = Math.sin(this.t * 0.8) > 0.3 ? 1 : Math.sin(this.t * 0.8) < -0.7 ? -1 : 0;

    this.armV -= (this.arm * 9 + this.armV * 3.2) * dt; this.arm = clamp(this.arm + this.armV * dt, -0.02, 1);
    this.cowHome = Math.max(0, this.cowHome - dt);
    this.kickV += (-this.kick * 420 - this.kickV * 20) * dt; this.kick += this.kickV * dt; this.tilt = damp(this.tilt, 8); this.zoomPunch = damp(this.zoomPunch, 2.4);
    const p = state.inches / game.target;
    const crew = Object.values(state.levels).reduce((a, b) => a + b, 0);
    const zoomTo = this.otherEnd > 0 && !this.panel ? 1.24 : this.heraldX !== null ? 1.14 : this.legendMode ? 0.98 : state.act === 1 ? lerp(1.18, 1.0, clamp(Math.max(p * 1.4, crew / 7))) : 1;
    const z = this.panel && state.act === 1 ? Math.min(zoomTo, 1.12) : zoomTo;
    this.zoom = Math.abs(z - this.zoom) < 0.004 ? z : lerp(this.zoom, z, clamp(dt * 2));
    this.panX = lerp(this.panX, this.panel / 2, clamp(dt * 7));
    for (const [id, a] of this.arrivals) { if (a >= 1) this.arrivals.delete(id); else this.arrivals.set(id, a + dt * 1.8); }

    const ft = state.inches / 12; const s = state.act === 2 ? sightFor(ft) : -1;
    if (s !== this.sight) { this.sight = s; this.sightPop = 0; }
    this.sightPop = Math.min(1, this.sightPop + dt * 3);

    this.buildCrowd();
    for (const q of this.people) { q.cheer = Math.max(0, q.cheer - dt); q.gasp = Math.max(0, q.gasp - dt); q.faint = Math.max(0, q.faint - dt); if (q.enter < 1) q.enter = Math.min(1, q.enter + dt * 0.9); }
    this.barkT -= dt;
    if (this.barkT <= 0 && !this.cues.length && !this.freed && state.phase !== 'done') { this.barkT = 5 + Math.random() * 5; if (!holding) this.crowdSay(state.act === 1 ? BARKS.idle1 : BARKS.idle2, 2.2); }
    if (this.freed) { this.freed.t += dt; if (this.freed.t > 1.75 && !this.freed.stuck) { this.freed.stuck = true; this.snd.thunk(1); this.snd.ring(0.6, 1, 1); this.kickV += this.reduced ? 0 : 260; for (let i = 0; i < 12; i++) this.bit('dust', 205 + Math.random() * 50, 20, (Math.random() - 0.5) * 240, -60 - Math.random() * 100, 0.8, 16, C.vellum); } }
    if (this.heraldX !== null) this.heraldX = Math.max(330, this.heraldX - dt * 250);
    this.heraldTalk = Math.max(0, this.heraldTalk - dt);
    if (this.split > 0) this.split = Math.min(1, this.split + dt * 2.4);

    let landed = 0;
    for (const b of this.bits) {
      b.life -= dt;
      if (b.home > 0 && state.phase === 'shop') { b.home -= dt; if (b.home <= 0) { b.life = -1; landed++; } continue; }
      if (b.rest) continue;
      const g = b.kind === 'dust' ? -20 : b.kind === 'flame' ? -300 : b.kind === 'spark' ? 900 : b.kind === 'hat' ? 760 : b.kind === 'cow' ? 620 : 1500;
      b.vy += g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt * (b.kind === 'cow' ? 0.4 : 1);
      if (b.kind === 'dust') { b.vx *= Math.exp(-3 * dt); b.vy *= Math.exp(-2 * dt); }
      if (b.kind === 'coin' && b.vy > 0 && b.y > (Math.abs(b.x) < 150 ? -78 : -14) + hash(b.vr) * 30) { if (b.vy > 330) { b.vy *= -0.32; b.vx *= 0.4; this.snd.coin(); } else b.rest = true; }
    }
    if (landed) { this.snd.coin(); }
    this.bits = this.bits.filter((b) => b.life > 0);
    for (const q of this.pops) q.t += dt; this.pops = this.pops.filter((q) => q.t < q.dur);
    for (const q of this.bubbles) q.t += dt; this.bubbles = this.bubbles.filter((q) => q.t < q.dur);
    this.purse = lerp(this.purse, state.coins, clamp(dt * 9)); if (Math.abs(this.purse - state.coins) < 0.6) this.purse = state.coins;
    this.onPurse(Math.round(this.purse));
    if (state.stats.heaves > 0 || this.legendMode) this.titleT = Math.min(1, this.titleT + dt * 2.2);
    this.snd.band = { piper: game.level('piper'), hype: state.phase === 'heave' ? state.hype : 0.1, playing: state.phase === 'heave' || state.phase === 'shop', act: state.act };
  }

  frame(dt: number) {
    const t0 = performance.now();
    this.update(dt);
    const { c } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.draw(c);
    this.drawMs = performance.now() - t0;
  }

  private entrance(id: UpgradeId, dx: number, dy = 0): Pt {
    const a = this.arrivals.get(id); if (a === undefined) return [0, 0];
    const k = 1 - ease(a); return [dx * k, dy * k - Math.abs(Math.sin(a * 14)) * 16 * k];
  }

  private draw(c: Ctx) {
    const { game } = this; const { state } = game; const { act, run } = state;
    const { W, H } = this;
    const scale = this.baseScale() * this.zoom * (1 + this.zoomPunch);
    const viewTop = -(H * 0.735 + 40) / scale;
    const gx = W / 2 - this.panX; const gy = H * 0.735 + this.kick * 0.55;
    c.save();
    // The backdrop sits out the zoom punch and tilt: cheaper, and it reads as depth.
    const bg = this.scene(act);
    if (this.zoom === 1) {
      const bs = this.baseScale() * this.dpr;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(bg, Math.round(gx * this.dpr + WORLD.x * bs), Math.round(gy * this.dpr + WORLD.y * bs));
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    } else {
      const bs = this.baseScale() * this.zoom;
      c.drawImage(bg, gx + WORLD.x * bs, gy + WORLD.y * bs, WORLD.w * bs, WORLD.h * bs);
    }
    c.translate(gx, gy); c.rotate(this.tilt); c.scale(scale, scale);
    if (this.rays > 0) sunRays(c, 0, -300, 1500, this.t, clamp(this.rays) * 0.5, C.pale);
    if (game.syncReady && state.phase === 'heave') sunRays(c, 0, -300, 1500, this.t, 0.2, C.gold);

    const lv = (id: UpgradeId) => game.level(id);
    const pull = Math.max(this.strain, this.tug * 0.8);
    const wow = this.rays > 0 ? 1 : this.tug * 0.4;

    // --- behind the stone
    if (lv('nobles')) {
      const [, dy] = this.entrance('nobles', 0, -300);
      const rail = royalBox(c, 600, -226 + dy, lv('nobles'), this.t, wow);
      const who: [number, number][] = [[-76, 13], [76, 3], ...(lv('nobles') > 2 ? [[-38, 11], [40, 7]] as [number, number][] : [])];
      for (const [x, v] of who) this.art.draw(c, x, 38 - (wow > 0.5 ? Math.abs(Math.sin(this.t * 9 + x)) * 9 : 0), v, wow > 0.4 ? 2 : this.strain > 0.6 ? 1 : 0, true, true, 0.86, 0);
      rail();
    }
    if (lv('pies')) { const [dx] = this.entrance('pies', -500); pieStall(c, -640 + dx, 4, lv('pies'), this.t); }
    const rigged = game.haulLevel > 0 || lv('treb') > 0;
    if (rigged && !this.freed) gantry(c, act === 2);

    const guard = GUARD_REST - this.rise;
    const attachY = clamp(guard + 6, -395, -140) - this.yank * 26;
    let leftEnd: Pt | null = null; let rightEnd: Pt | null = null;

    if (lv('treb')) {
      const [dx] = this.entrance('treb', -700);
      leftEnd = trebuchet(c, -600 + dx, 8, clamp(this.arm), game.trebReady ? 1 : (run.trebLoad / game.trebNeeds) * 0.6, lv('treb'), this.t, this.cowHome > 0);
    }
    if (lv('piper')) { const [dx] = this.entrance('piper', -500); piper(c, -478 + dx, 8, this.t * (1 + state.hype), lv('piper')); }
    if (lv('oxen')) {
      const [dx] = this.entrance('oxen', 900); const n = lv('oxen') * 2;
      for (let i = n - 1; i >= 0; i--) { const p = ox(c, 470 + i * 92 + pull * 14 + (i >= n - 2 ? dx : 0), 4 + (i % 2) * 26, pull, this.t, i, 0.94); if (i === 0) rightEnd = p; }
    }
    if (act === 1 && lv('bors') >= 3) { const [dx] = this.entrance('bors', 700); ox(c, 540 + dx + pull * 12, 6, pull, this.t, 3, 1); }
    if (act === 1 && lv('bors') >= 2) { const [dx] = lv('bors') === 2 ? this.entrance('bors', 600) : [0]; mum(c, 420 + dx, 8, pull, this.t); }
    const knight = act === 2 && state.relic === 'bors';
    if (lv('bors') || knight) { const [dx] = lv('bors') === 1 ? this.entrance('bors', 600) : [0]; rightEnd = bors(c, 322 + dx, 8, pull, this.t, knight, this.tug); }

    if (this.freed) rightEnd = leftEnd = null;
    if (leftEnd) { rope(c, [-176, -456], leftEnd, 0.6 + this.tug * 0.4, this.t); rope(c, [-176, -456], [0, attachY], 0.9, this.t); }
    if (rightEnd) { rope(c, [176, -456], rightEnd, 0.4 + pull * 0.6, this.t); rope(c, [176, -456], [0, attachY], 0.5 + pull * 0.5, this.t); }

    let dragonMouth: Pt | null = null;
    if (lv('dragon')) {
      const [dx, dy] = this.entrance('dragon', 600, -400);
      const x = 400 + dx + Math.sin(this.t * 0.9) * 12; const y = -462 + dy - this.tug * 26 - pull * 10;
      if (!this.freed) this.chain(c, [x - 6, y + 40], [0, attachY - 40]);
      dragonMouth = dragon(c, x, y, this.t, lv('dragon'), this.fire, pull, 0.84);
    }

    // --- sword and stone
    const jitter = this.reduced ? 0 : (hash(Math.floor(this.t * 50)) - 0.5) * this.strain * 3.4;
    c.save();
    c.translate(jitter, 0);
    if (this.otherEnd > 0) {
      const drop = ease(this.otherEnd * 2.2); const y = lerp(STONE_TOP + 20, -440, drop) + Math.sin(this.otherEnd * 3) * 4;
      blade(c, act, viewTop - 200, y, 0, this.heat, false, viewTop);
      c.save(); c.translate(0, y); c.scale(1, -1); hilt(c, 2, 0); c.restore();
      devil(c, 0, y + 74, this.t, Math.sin(this.otherEnd * 2.6) * 0.12);
    } else if (!this.freed) {
      const wob = Math.sin(this.t * 38) * this.yank * 3 * (this.reduced ? 0 : 1);
      c.translate(wob, 0);
      blade(c, act, guard, STONE_TOP + 6, this.float, this.heat, false, viewTop);
      if (guard > viewTop - 40) hilt(c, act, guard);
      if (this.float > 0.05) for (let i = 0; i < 4; i++) { const y = STONE_TOP - 30 - ((this.t * 90 + i * 80) % 320); c.beginPath(); c.ellipse(0, y, 44, 11, 0, 0, TAU); c.globalAlpha = this.float; c.lineWidth = 6; c.strokeStyle = C.ink; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#a8e4f2'; c.stroke(); c.globalAlpha = 1; }
      if (rigged) { poly(c, [[-30, attachY - 8], [30, attachY - 8], [30, attachY + 10], [-30, attachY + 10]], { fill: C.steeldark, w: 3.4 }); dot(c, -22, attachY + 1, 3); dot(c, 22, attachY + 1, 3); }
    }
    c.restore();

    if (act === 2 && state.relic === 'opener') {
      c.save(); c.translate(26, STONE_TOP + 2); c.rotate(0.98 - pull * 0.1); c.scale(0.86, 0.86); blade(c, 1, -190, 10, 0, 0, false, -900); hilt(c, 1, -190); c.restore();
    }

    this.halo(c, game);

    c.save();
    const sw = this.stoneWob * Math.sin(this.t * 60) * (this.reduced ? 0 : 3);
    c.translate(sw, 0); c.scale(1 + this.strain * 0.012, 1 - this.strain * 0.02 + this.stoneWob * 0.03);
    if (this.split > 0) {
      for (const side of [-1, 1]) {
        c.save(); c.translate(side * this.split * 54, 0); c.rotate(side * this.split * 0.16);
        c.beginPath(); c.moveTo(0, -200); c.lineTo(10, -90); c.lineTo(-9, -50); c.lineTo(8, 0); c.lineTo(0, 60); c.lineTo(side * 400, 60); c.lineTo(side * 400, -200); c.closePath(); c.clip();
        stone(c, 1, lv('grease'), act, 4); c.restore();
      }
    } else stone(c, state.inches / game.target, act === 1 ? lv('grease') : lv('butter'), act, 4);
    c.restore();

    // --- props and small folk in front of the wall
    if (lv('turnip')) turnips(c, -292, 24, lv('turnip') * 3);
    if (lv('ale')) kegs(c, -300, 30, lv('ale'), this.t);
    const magic = lv('gary') + lv('wizard');
    if (magic) {
      const [dx, dy] = this.entrance(act === 1 ? 'gary' : 'wizard', -200, -300);
      const tip = wizard(c, -372 + dx, 12 + dy, run.wizardCharge / game.wizardNeeds, Math.max(this.cast, this.float), this.t, magic, act === 2);
      if (this.float > 0.1) this.beam(c, tip);
    }
    if (lv('grease') || (act === 2 && state.relic === 'goose')) goose(c, 246, 36, this.t, Math.max(this.honk, this.tug * 0.6), act === 2, act === 1);

    const watRide = (this.split > 0 ? 38 * this.split : 0);
    c.save(); c.translate(this.split * -46, watRide);
    wat(c, {
      strain: holdEase(this.strain), yank: this.yank, slump: this.slump, hurt: this.hurt, look: this.look, t: this.t,
      cheeky: lv('turnip') + lv('ale'), handY: HAND_Y, joy: this.joy,
    });
    c.restore();
    if (this.freed) this.drawFreed(c, this.freed.t);
    if (this.fire > 0.08 && dragonMouth) this.breath(c, dragonMouth, [10, STONE_TOP - 150]);
    if (this.heraldX !== null) herald(c, this.heraldX, 34 - (this.heraldX > 331 ? Math.abs(Math.sin(this.t * 11)) * 9 : 0), this.t, this.heraldTalk);
    if (this.legendMode) herald(c, 236, -4, this.t, 1);

    this.drawBits(c, true);
    this.drawCrowd(c, scale, gx, gy);
    this.drawBits(c, false);
    for (const p of this.pops) {
      const a = p.t / p.dur; const s = a < 0.12 ? lerp(0.4, 1.18, a / 0.12) : a < 0.22 ? lerp(1.18, 1, (a - 0.12) / 0.1) : 1;
      c.save(); c.globalAlpha = a > 0.75 ? (1 - a) * 4 : 1; c.translate(p.x, p.y - a * 46); c.rotate(p.rot); c.scale(s, s); inkText(c, p.text, 0, 0, p.size, p.col, p.size * 0.18); c.restore();
    }
    for (const b of this.bubbles) { const lim = (W / 2 - this.panX) / scale - 60 - b.text.length * b.size * 0.21; banderole(c, clamp(b.x, -lim, lim), b.y, b.text, Math.min(1, b.t * 7, (b.dur - b.t) * 7), b.size, b.x > 0 ? -1 : 1); }
    if (!this.legendMode) this.coach(c);
    c.restore();

    // --- page furniture, in screen space
    const { m, el } = this.border; const d = this.dpr;
    const strip = (x: number, y: number, w: number, h: number) => c.drawImage(el, x * d, y * d, w * d, h * d, x, y, w, h);
    strip(0, 0, W, m); strip(0, H - m, W, m); strip(0, m, m, H - 2 * m); strip(W - m, m, m, H - 2 * m);
    const prog = clamp(((act - 1) * 0.4) + (state.inches / game.target) * (act === 1 ? 0.4 : 0.6));
    snailKnight(c, m * 1.6 + prog * (W - m * 4), H - 3, m / 74, this.t);
    if (act === 2 && guard < viewTop + 60 / scale && this.turn === 0) {
      c.save(); c.beginPath(); c.rect(0, 0, W, m); c.clip(); c.translate(W / 2 - this.panX, H * 0.735 + this.kick * 0.55); c.rotate(this.tilt); c.scale(scale, scale);
      blade(c, 2, this.otherEnd ? viewTop - 200 : guard, viewTop + (m + 60) / scale, this.float, 0, false, viewTop); c.restore();
    }
    const u = Math.min(H / 900, W / 1250);
    if (this.sight >= 0 && !this.otherEnd && !this.legendMode && this.panX < 40) {
      const k = ease(this.sightPop); const r = 76 * u; const x = W - m - r - 24 * u; const y = m + r + 26 * u;
      c.save(); c.translate(x, y); c.scale(u * k * 0.86, u * k * 0.86);
      roundel(c, 0, 0, 88, this.sight, this.t, Math.sin(this.t * 30) * this.tug * 3);
      banderole(c, -14, 118, sightText(this.sight), 1, 20); c.restore();
    }
    if (this.titleT < 1 && !this.hideTitle && act === 1) titleCard(c, W / 2, m + 52 * u, 84 * u, 1 - this.titleT);
    if (this.turn > 0 && this.turnImg) {
      const k = ease(this.turn); const w = W * (1 - k);
      c.save(); c.transform(1, 0, 0, 1, 0, 0);
      c.fillStyle = `rgba(43,26,20,${0.35 * (1 - k)})`; c.fillRect(w, 0, W - w, H);
      c.drawImage(this.turnImg, 0, 0, w, H);
      const fold = Math.min(W * 0.2, W * k * 0.6);
      const g = c.createLinearGradient(w - fold * 0.2, 0, w + fold, 0); g.addColorStop(0, '#cdb583'); g.addColorStop(0.25, C.vellum); g.addColorStop(1, C.tan);
      c.fillStyle = g; c.fillRect(w - 2, 0, fold, H); c.strokeStyle = C.ink; c.lineWidth = 3; c.strokeRect(w - 2, -4, fold, H + 8);
      c.restore();
    }
    if (this.chapter > 0 && this.turn === 0) {
      const a = Math.min(1, this.chapter * 2); c.save(); c.globalAlpha = a;
      inkText(c, 'Chapter the Second', W / 2 - this.panX, H * 0.2, 44 * u, C.vellum, 8 * u); inkText(c, 'The Actual Sword', W / 2 - this.panX, H * 0.2 + 74 * u, 92 * u, C.gold, 15 * u); c.restore();
    }
  }

  private halo(c: Ctx, game: Game) {
    const { state } = game; const { run } = state;
    if (state.phase !== 'heave' || this.legendMode || this.freed) return;
    const { x, y, r, a0, sweep } = HALO; const z = run.zone; const ang = (s: number) => a0 + clamp(s) * sweep;
    const arc = (lo: number, hi: number, w: number, col: string) => { c.beginPath(); c.arc(x, y, r, ang(lo), ang(hi)); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const ready = game.syncReady; const pulse = ready ? 1 + Math.sin(this.t * 9) * 0.5 : 0;
    c.lineCap = 'round';
    if (ready) arc(0, 1, 34 + pulse * 5, C.gold);
    arc(0, 1, 28, C.ink); arc(0, 1, 21, C.vellum);
    c.lineCap = 'butt';
    arc(0.93, 1, 21, C.darkred);
    if (run.holding) arc(0, this.strain, 21, this.strain > z.hi ? '#e58a72' : '#b9cbd6');
    arc(z.lo - 0.008, z.hi + 0.008, 26, C.ink); arc(z.lo, z.hi, 21, C.gold);
    arc(z.perfectLo, z.perfectHi, 21, '#fff6c9'); arc((z.perfectLo + z.perfectHi) / 2 - 0.004, (z.perfectLo + z.perfectHi) / 2 + 0.004, 21, C.ochre);
    if (z.critLo < 1) {
      arc(z.critLo - 0.008, z.critHi + 0.008, 28, C.ink); arc(z.critLo, z.critHi, 22, '#f0702e');
      const a = ang((z.critLo + z.critHi) / 2); const fx = x + Math.cos(a) * (r + 21); const fy = y + Math.sin(a) * (r + 21); const f = Math.sin(this.t * 14) * 3;
      shape(c, [[fx - 9, fy + 6], [fx - 7, fy - 5], [fx, fy - 17 - f], [fx + 7, fy - 5], [fx + 9, fy + 6], [fx, fy + 10]], { fill: C.gold, w: 2.8 });
    }
    const a = ang(this.strain); const nx = Math.cos(a); const ny = Math.sin(a);
    const inZone = run.holding && this.strain >= z.lo && this.strain <= z.hi;
    poly(c, [[x + nx * (r + 20) - ny * 11, y + ny * (r + 20) + nx * 11], [x + nx * (r - 17), y + ny * (r - 17)], [x + nx * (r + 20) + ny * 11, y + ny * (r + 20) - nx * 11]], { fill: inZone ? C.pale : C.red, w: 3.6, wob: 0 });
  }

  private coach(c: Ctx) {
    const { state } = this.game; const { run, stats } = state;
    if (state.phase !== 'heave' || this.freed) return;
    if (stats.heaves < 4) {
      const z = run.zone;
      const inside = run.holding && run.strain >= z.lo && run.strain <= z.hi;
      const text = !run.holding ? (run.recoil > 0 ? '' : stats.heaves === 0 ? 'Hold SPACE or the mouse' : 'Again! Hold...') : inside ? 'LET GO!' : run.strain < z.lo ? 'Wait for the gold...' : 'TOO FAR!';
      if (text) banderole(c, -112, -420, text, 1 + (inside ? 0.18 : Math.sin(this.t * 4) * 0.02), 30, 0);
    } else if (this.game.syncReady && !run.holding && run.recoil <= 0) banderole(c, -112, -420, 'Hit the gold: EVERYONE pulls!', 1, 26, 0);
  }

  private beam(c: Ctx, tip: Pt) {
    c.save(); c.globalAlpha = this.float * 0.9;
    const pts: Pt[] = []; for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push([lerp(tip[0], -10, k), lerp(tip[1], STONE_TOP - 60, k) + Math.sin(k * 9 + this.t * 12) * 13 * Math.sin(k * Math.PI)]); }
    line(c, pts, 9); line(c, pts, 5, '#a8e4f2'); for (let i = 1; i < 8; i += 2) star(c, pts[i][0], pts[i][1] - 12, 8, C.pale); c.restore();
  }
  private breath(c: Ctx, m: Pt, to: Pt) {
    const k = clamp(this.fire * 1.5); const n = 7;
    for (const [w, col] of [[1, '#f0702e'], [0.62, C.gold], [0.28, C.vellum]] as const) {
      const up: Pt[] = []; const dn: Pt[] = [];
      for (let i = 0; i <= n; i++) { const q = (i / n) * k; const x = lerp(m[0], to[0], q); const y = lerp(m[1], to[1], q); const r = (6 + q * 44) * w * (0.8 + Math.sin(this.t * 25 + i * 1.7) * 0.25); up.push([x - r * 0.6, y - r]); dn.unshift([x + r * 0.6, y + r]); }
      shape(c, [...up, ...dn], { fill: col, w: w === 1 ? 4 : 0.01, line: w === 1 ? C.ink : null });
    }
  }
  private chain(c: Ctx, a: Pt, b: Pt) {
    const n = 13; for (let i = 0; i <= n; i++) { const k = i / n; const x = lerp(a[0], b[0], k); const y = lerp(a[1], b[1], k) + Math.sin(k * Math.PI) * 16; oval(c, x, y, i % 2 ? 11 : 9, i % 2 ? 6 : 4, { w: 7, wob: 0 }, Math.atan2(b[1] - a[1], b[0] - a[0])); oval(c, x, y, i % 2 ? 11 : 9, i % 2 ? 6 : 4, { w: 3, line: C.steel, wob: 0 }, Math.atan2(b[1] - a[1], b[0] - a[0])); }
  }

  private drawFreed(c: Ctx, t: number) {
    const L = 144 * PX_PER_INCH; const land = 1.75;
    c.save();
    if (t < land) { const k = t / land; c.translate(230 * k, lerp(STONE_TOP, 34, k) - Math.sin(k * Math.PI) * 420); c.rotate(this.reduced ? 0 : k * TAU * 2); c.translate(0, lerp(0, 0, k)); } else { const w = Math.sin((t - land) * 26) * Math.exp(-(t - land) * 2.4) * 0.16; c.translate(230, 40); c.rotate(0.07 + (this.reduced ? 0 : w)); }
    blade(c, 1, -L, 0, 0, 0, t < land, -2000); hilt(c, 1, -L); c.restore();
    if (t > 5.3) { const s = Math.min(1, (t - 5.3) * 5); c.save(); c.translate(262, -L + 60); c.rotate(0.1 + Math.sin(t * 2.4) * 0.08); c.scale(s, s); line(c, [[0, -28], [6, -4]], 3); poly(c, [[-58, 0], [58, 0], [58, 56], [-58, 56]], { fill: C.vellum, w: 3.4 }); inkText(c, 'LETTER', 0, 17, 24, C.ink, 0.01); inkText(c, 'OPENER', 0, 40, 24, C.red, 0.01); c.restore(); }
  }

  private drawCrowd(c: Ctx, scale: number, ox: number, oy: number) {
    const { reduced, t, dpr } = this; const tense = this.strain; const half = this.W / 2 + 60 * scale;
    const exact = Math.abs(this.zoom - 1) < 0.001; const px = scale * dpr;
    for (const p of this.people) {
      if (Math.abs(p.x * scale + ox - this.W / 2) > half) continue;
      let mood: Mood = 0; let x = p.x; let y = p.y; let rot = 0;
      if (p.cheer > 0) { mood = 2; if (!reduced) y -= Math.abs(Math.sin(t * 9 + p.phase)) * 20; } else {
        if (p.gasp > 0 || tense > 0.45 + p.nerve * 0.6) mood = 1;
        x += (p.x > 0 ? -1 : 1) * tense * 7; y += Math.sin(t * 2.4 + p.phase) * 1.6 - (mood === 1 ? 4 : 0);
      }
      if (p.enter < 1) { const k = 1 - ease(p.enter); x += (p.x > 0 ? 1 : -1) * k * 420; y -= Math.abs(Math.sin(p.enter * 22)) * 11; }
      if (p.faint > 0) { const k = clamp(Math.min((3.6 - p.faint) * 3, p.faint * 2.5)); rot = (p.x > 0 ? 1 : -1) * k * 1.35; y += k * 8; mood = 1; }
      if (exact && !rot) {
        c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
        this.art.stamp(c, x * px + ox * dpr, y * px + oy * dpr, p.v, mood, p.court, p.x > 0);
        c.restore();
      } else this.art.draw(c, x, y, p.v, mood, p.court, p.x > 0, 1, rot);
    }
  }

  private drawBits(c: Ctx, settled: boolean) {
    for (const b of this.bits) {
      if (b.rest !== settled) continue;
      const k = clamp(b.life / b.max);
      if (b.home > 0 && this.game.state.phase === 'shop') { const s = 0.4 + b.home; c.save(); c.translate(b.x, b.y - (0.85 - b.home) * 130); c.scale(s, s); oval(c, 0, 0, b.r, b.r, { fill: b.col, w: 2.4, wob: 0 }); c.restore(); continue; }
      switch (b.kind) {
        case 'dust': c.globalAlpha = k * 0.85; oval(c, b.x, b.y, b.r * (1.5 - k * 0.6), b.r * (1.3 - k * 0.5), { fill: b.col, w: 2, line: 'rgba(43,26,20,.55)', wob: 0 }); c.globalAlpha = 1; break;
        case 'spark': line(c, [[b.x, b.y], [b.x - b.vx * 0.035, b.y - b.vy * 0.035]], b.r + 3.4, C.ink, false); line(c, [[b.x, b.y], [b.x - b.vx * 0.035, b.y - b.vy * 0.035]], b.r, b.col, false); break;
        case 'coin': oval(c, b.x, b.y, b.rest ? b.r : Math.max(1.5, Math.abs(Math.cos(b.rot)) * b.r), b.rest ? b.r * 0.6 : b.r, { fill: b.col, w: 2.3, wob: 0 }); break;
        case 'star': c.globalAlpha = k; star(c, b.x, b.y, b.r + 3, C.ink); star(c, b.x, b.y, b.r, b.col); c.globalAlpha = 1; break;
        case 'flame': oval(c, b.x, b.y, b.r * k, b.r * k * 1.2, { fill: b.col, w: 2, line: 'rgba(142,42,32,.8)', wob: 0 }); break;
        case 'cow': cow(c, b.x, b.y, b.rot, 1.25); break;
        default: {
          c.save(); c.translate(b.x, b.y); c.rotate(b.rot);
          if (b.kind === 'hat') { shape(c, [[-b.r, 4], [-b.r * 0.7, -b.r], [b.r * 0.7, -b.r], [b.r, 4]], { fill: b.col, w: 2.6, wob: 0 }); line(c, [[-b.r * 1.5, 5], [b.r * 1.5, 5]], 4); } else poly(c, [[-b.r, -b.r * 0.6], [b.r * 0.7, -b.r], [b.r, b.r * 0.6], [-b.r * 0.5, b.r]], { fill: b.col, w: 2.4, wob: 0 });
          c.restore();
        }
      }
    }
  }
}

const holdEase = (s: number) => clamp(s * 1.1);

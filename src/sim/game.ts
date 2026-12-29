import {
  RELIC_IDS, TARGET_INCHES, TUNING, UPGRADES, UPGRADE_IDS,
  type Act, type RelicId, type UpgradeId,
} from './config';

export type Phase = 'heave' | 'shop' | 'relic' | 'done';
export type Quality = 'weak' | 'sweet' | 'perfect' | 'crit' | 'snap';

export interface Zone { lo: number; hi: number; perfectLo: number; perfectHi: number; critLo: number; critHi: number }

export interface Stats {
  heaves: number; good: number; perfects: number; snaps: number; syncs: number; cows: number;
  runs: number; bestYank: number; coins: number; seconds: number;
}

export interface Run {
  back: number; backMax: number; heaves: number; combo: number;
  strain: number; holding: boolean; recoil: number; zone: Zone;
  wizardCharge: number; trebLoad: number; float: number; caught: boolean;
}

export interface GameState {
  act: Act; phase: Phase; inches: number; coins: number; hype: number;
  levels: Record<UpgradeId, number>; relic: RelicId | null;
  stats: Stats; run: Run;
}

export type GameEvent =
  | {
    type: 'yank'; quality: Quality; inches: number; coins: number; combo: number;
    sync: boolean; treb: boolean; cow: boolean; float: boolean; caught: boolean; first: boolean;
  }
  | { type: 'hyped' }
  | { type: 'trebReady' }
  | { type: 'floatEnd' }
  | { type: 'runEnd' }
  | { type: 'free'; act: Act };

export type Rng = () => number;

const noLevels = (): Record<UpgradeId, number> =>
  Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0])) as Record<UpgradeId, number>;

export const newStats = (): Stats => ({
  heaves: 0, good: 0, perfects: 0, snaps: 0, syncs: 0, cows: 0, runs: 1, bestYank: 0, coins: 0, seconds: 0,
});

export class Game {
  state: GameState;
  private events: GameEvent[] = [];

  constructor(private rng: Rng = Math.random, state?: GameState) {
    this.state = state ?? {
      act: 1, phase: 'heave', inches: 0, coins: 0, hype: 0, levels: noLevels(), relic: null,
      stats: newStats(), run: null as unknown as Run,
    };
    if (!this.state.run) this.resetRun();
  }

  drain(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  get target() { return TARGET_INCHES[this.state.act]; }
  level(id: UpgradeId) { return this.state.levels[id]; }
  get wizardLevel() { return this.level('gary') + this.level('wizard'); }
  get haulLevel() {
    return this.level('bors') + this.level('oxen') * 1.4 + (this.state.act === 2 && this.state.relic === 'bors' ? 1.5 : 0);
  }
  get wizardNeeds() { return this.level('wizard') >= 3 ? 2 : 3; }
  get trebNeeds() { return this.level('treb') >= 3 ? 3 : 4; }
  get trebReady() { return this.level('treb') > 0 && this.state.run.trebLoad >= this.trebNeeds; }
  get syncReady() { return this.state.hype >= 1; }
  /** Inches moved by one clean pull with nobody helping. */
  get power() {
    return TUNING.basePower[this.state.act] * 1.5 ** this.level('grease') * 1.6 ** this.level('butter');
  }
  get coinMultiplier() { return (1 + 0.6 * this.level('pies')) * (1 + 0.6 * this.level('nobles')); }
  get hypeMultiplier() { return 1 + 0.5 * this.level('piper') + 0.2 * this.level('nobles'); }
  get critMultiplier() { return 2.4 + 0.9 * this.level('dragon'); }
  get strainSpeed() {
    return TUNING.strainPerSecond[this.state.act] * (1 + TUNING.speedUpPerHeave * this.state.run.heaves);
  }

  private makeZone(heaves: number): Zone {
    const { act, relic, stats } = this.state;
    const firstEver = stats.heaves === 0;
    const width = firstEver ? 0.34
      : Math.max(TUNING.minZoneWidth, TUNING.zoneWidth - TUNING.zoneShrinkPerHeave * heaves);
    const mid = firstEver ? 0.68 : 0.52 + this.rng() * 0.22;
    const share = TUNING.perfectShare * (act === 2 && relic === 'opener' ? 2 : 1);
    const dragon = this.level('dragon');
    const critLo = mid + width / 2 + 0.055;
    return {
      lo: mid - width / 2, hi: mid + width / 2,
      perfectLo: mid - (width * share) / 2, perfectHi: mid + (width * share) / 2,
      critLo: dragon ? critLo : 2, critHi: dragon ? critLo + 0.055 + 0.012 * dragon : 2,
    };
  }

  private resetRun() {
    const backMax = TUNING.baseBack + TUNING.backPerLevel * (this.level('turnip') + this.level('ale'));
    const loaded = this.state.run?.trebLoad ?? 0;
    this.state.run = {
      back: backMax, backMax, heaves: 0, combo: 0, strain: 0, holding: false, recoil: 0,
      zone: this.makeZone(0), wizardCharge: this.state.run?.wizardCharge ?? 0, trebLoad: loaded, float: 0, caught: false,
    };
    if (this.state.act === 2 && this.state.relic === 'goose') this.state.hype = Math.max(this.state.hype, 0.5);
  }

  press(): boolean {
    const { run, phase } = this.state;
    if (phase !== 'heave' || run.holding || run.recoil > 0) return false;
    run.holding = true;
    run.strain = 0;
    return true;
  }

  release() {
    const { run, phase } = this.state;
    if (phase !== 'heave' || !run.holding) return;
    const s = run.strain;
    const z = run.zone;
    if (s >= z.critLo && s <= z.critHi) this.resolve('crit');
    else if (s >= z.perfectLo && s <= z.perfectHi) this.resolve('perfect');
    else if (s >= z.lo && s <= z.hi) this.resolve('sweet');
    else this.resolve('weak');
  }

  /** Lets go without spending a heave (window lost focus mid-pull). */
  cancel() {
    this.state.run.holding = false;
    this.state.run.strain = 0;
  }

  tick(dt: number) {
    const st = this.state;
    if (st.phase !== 'heave') return;
    const { run } = st;
    st.stats.seconds += dt;
    if (run.recoil > 0) run.recoil = Math.max(0, run.recoil - dt);
    if (run.float > 0) {
      run.float = Math.max(0, run.float - dt);
      this.raise(this.power * (0.35 + 0.3 * this.wizardLevel) * dt);
      if (run.float === 0) this.events.push({ type: 'floatEnd' });
      if (st.phase !== 'heave') return;
    }
    if (run.holding) {
      run.strain += this.strainSpeed * dt;
      if (run.strain > 0.25) this.raise(this.power * 0.28 * this.haulLevel * dt);
      if (st.phase !== 'heave') return;
      if (run.strain >= 1) this.resolve('snap');
    } else if (st.hype < 1 && !(st.act === 2 && st.relic === 'goose')) {
      st.hype = Math.max(0, st.hype - TUNING.hypeDecayPerSecond * dt);
    }
  }

  private raise(inches: number) {
    const st = this.state;
    st.inches = Math.min(this.target, st.inches + inches);
    if (st.inches >= this.target - 1e-6) {
      st.inches = this.target;
      st.run.holding = false;
      st.run.float = 0;
      st.phase = st.act === 1 ? 'relic' : 'done';
      this.events.push({ type: 'free', act: st.act });
    }
  }

  private resolve(quality: Quality) {
    const st = this.state;
    const { run, stats } = st;
    const first = stats.heaves === 0;
    const good = quality === 'sweet' || quality === 'perfect' || quality === 'crit';
    const sync = good && this.syncReady;
    const caught = quality === 'snap' && st.act === 2 && st.relic === 'bors' && !run.caught;
    const wasLoaded = this.trebReady;
    const wasFloating = run.float > 0;

    let units = quality === 'weak' ? 0.28 * Math.min(1, run.strain / run.zone.lo)
      : quality === 'sweet' ? 1
        : quality === 'perfect' ? 1.5
          : quality === 'crit' ? this.critMultiplier : 0.12;
    if (good) units *= 1 + 0.4 * this.haulLevel;

    let floated = false;
    if (good && this.wizardLevel > 0) {
      run.wizardCharge++;
      floated = sync || run.wizardCharge >= this.wizardNeeds;
    }
    const launch = good && this.level('treb') > 0 && (wasLoaded || sync);
    const cow = !good && wasLoaded;
    if (launch) units += (2.2 + 1.6 * this.level('treb')) * (1 + 0.25 * this.haulLevel);
    if (sync) units *= TUNING.syncMultiplier;

    const inches = first ? 0.25 : units * this.power;
    const awe = quality === 'weak' ? 0.3 : quality === 'snap' ? 0.4 : quality === 'sweet' ? 1 : quality === 'perfect' ? 1.6 : 2.4;
    const strength = (this.power * (1 + 0.4 * this.haulLevel)) / TUNING.basePower[st.act];
    const coins = Math.max(1, Math.round(
      TUNING.baseCoins[st.act] * awe * (1 + st.hype * 0.8) * (sync ? 3 : 1) * (launch ? 1.6 : 1)
      * this.coinMultiplier * strength ** TUNING.coinPowerExponent * (cow ? 2 : 1),
    ));

    run.combo = good ? run.combo + 1 : 0;
    run.heaves++;
    stats.heaves++;
    if (good) stats.good++;
    if (quality === 'perfect' || quality === 'crit') stats.perfects++;
    if (quality === 'snap') stats.snaps++;
    if (sync) stats.syncs++;
    if (cow) stats.cows++;
    stats.bestYank = Math.max(stats.bestYank, inches);
    stats.coins += coins;
    st.coins += coins;

    if (this.level('treb') > 0) {
      const before = this.trebReady;
      run.trebLoad = wasLoaded ? 0 : run.trebLoad + 1;
      if (!before && this.trebReady) this.events.push({ type: 'trebReady' });
    }
    if (floated) {
      run.wizardCharge = 0;
      run.float = 1.8 + 0.5 * this.wizardLevel;
    }

    const wasHyped = this.syncReady;
    if (sync) st.hype = 0.15;
    else {
      const gain = quality === 'sweet' ? 0.15 : quality === 'perfect' ? 0.23 : quality === 'crit' ? 0.3 : quality === 'weak' ? -0.1 : -0.25;
      st.hype = Math.max(0, Math.min(1, st.hype + (gain > 0 ? gain * this.hypeMultiplier : gain)));
    }
    if (!wasHyped && this.syncReady) this.events.push({ type: 'hyped' });

    const cost = wasFloating || caught ? 0 : quality === 'snap' ? 2 : quality === 'perfect' || quality === 'crit' ? 0.5 : 1;
    if (caught) run.caught = true;
    run.back = Math.max(0, run.back - cost);
    run.strain = 0;
    run.holding = false;
    run.recoil = TUNING.recoil + (sync || launch ? 0.55 : 0);
    run.zone = this.makeZone(run.heaves);

    this.events.push({ type: 'yank', quality, inches, coins, combo: run.combo, sync, treb: launch, cow, float: floated, caught, first });
    this.raise(inches);
    if (st.phase === 'heave' && run.back <= 0) {
      st.phase = 'shop';
      run.float = 0;
      this.events.push({ type: 'runEnd' });
    }
  }

  cost(id: UpgradeId): number | null {
    return UPGRADES[id].costs[this.level(id)] ?? null;
  }

  canBuy(id: UpgradeId) {
    const c = this.cost(id);
    return this.state.phase === 'shop' && UPGRADES[id].act === this.state.act && c !== null && this.state.coins >= c;
  }

  buy(id: UpgradeId): boolean {
    if (!this.canBuy(id)) return false;
    this.state.coins -= this.cost(id)!;
    this.state.levels[id]++;
    return true;
  }

  nextRun(): boolean {
    if (this.state.phase !== 'shop') return false;
    this.state.stats.runs++;
    this.state.hype *= TUNING.hypeKept;
    this.state.phase = 'heave';
    this.resetRun();
    return true;
  }

  /** The reset: coins and village upgrades go, one relic stays. */
  prestige(relic: RelicId): boolean {
    const st = this.state;
    if (st.phase !== 'relic' || !RELIC_IDS.includes(relic)) return false;
    st.act = 2;
    st.relic = relic;
    st.inches = 0;
    st.coins = 0;
    st.hype = 0;
    st.levels = noLevels();
    st.stats.runs++;
    st.phase = 'heave';
    st.run = null as unknown as Run;
    this.resetRun();
    return true;
  }
}

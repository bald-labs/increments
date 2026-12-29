import { RELIC_IDS, upgradesForAct, type RelicId, type UpgradeId } from '../src/sim/config';
import { Game } from '../src/sim/game';

export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BotLog {
  minutes: number; act1Minutes: number; firstBuy: number; firstSync: number; runs: number; act1Runs: number;
  timeline: string[]; game: Game;
}

/**
 * Plays the whole game with human-ish error. `jitter` is the standard deviation
 * of the release in seconds; `shopSeconds` is time spent reading each bill.
 */
export function playThrough(opts: { seed?: number; jitter?: number; relic?: RelicId; shopSeconds?: number } = {}): BotLog {
  const { seed = 1, jitter = 0.055, relic = RELIC_IDS[0], shopSeconds = 7 } = opts;
  const rng = seeded(seed);
  const noise = () => Math.sqrt(-2 * Math.log(rng() + 1e-9)) * Math.cos(2 * Math.PI * rng());
  const g = new Game(seeded(seed + 99));
  const dt = 1 / 60;
  let t = 0;
  let aim = 0;
  let wait = 0.5;
  const log: BotLog = { minutes: 0, act1Minutes: 0, firstBuy: -1, firstSync: -1, runs: 0, act1Runs: 0, timeline: [], game: g };
  while (g.state.phase !== 'done' && t < 3600) {
    if (g.state.phase === 'shop') {
      t += shopSeconds + 1.5;
      const bought: UpgradeId[] = [];
      for (;;) {
        const affordable = upgradesForAct(g.state.act).filter((u) => g.canBuy(u.id));
        if (!affordable.length) break;
        const pick = affordable[Math.floor(rng() * affordable.length)];
        g.buy(pick.id);
        bought.push(pick.id);
        if (log.firstBuy < 0) log.firstBuy = t;
      }
      log.timeline.push(`${(t / 60).toFixed(1)}m act${g.state.act} ${(g.state.inches / 12).toFixed(1)}ft +${bought.join(',') || '-'} left ${g.state.coins}`);
      g.nextRun();
      wait = 0.6;
    } else if (g.state.phase === 'relic') {
      log.act1Minutes = t / 60;
      log.act1Runs = g.state.stats.runs;
      t += 24;
      g.prestige(relic);
      wait = 1;
    }
    t += dt;
    const { run } = g.state;
    if (!run.holding) {
      wait -= dt;
      if (wait <= 0 && g.press()) {
        const z = run.zone;
        const mid = z.critLo < 1 && rng() < 0.4 ? (z.critLo + z.critHi) / 2 : (z.lo + z.hi) / 2;
        aim = mid + noise() * jitter * g.strainSpeed;
      }
    } else if (run.strain >= aim) {
      g.release();
      wait = 0.35 + rng() * 0.3;
    }
    g.tick(dt);
    for (const e of g.drain()) if (e.type === 'yank' && e.sync && log.firstSync < 0) log.firstSync = t;
  }
  log.minutes = t / 60;
  log.runs = g.state.stats.runs;
  return log;
}

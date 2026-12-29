import { describe, expect, it } from 'vitest';
import { RELIC_IDS, UPGRADES, UPGRADE_IDS, type UpgradeId } from '../src/sim/config';
import { Game, type GameEvent } from '../src/sim/game';
import { playThrough, seeded } from './bot';

type Yank = Extract<GameEvent, { type: 'yank' }>;
const fresh = () => { const g = new Game(seeded(7)); g.state.stats.heaves = 5; return g; };

function heave(g: Game, where: 'weak' | 'sweet' | 'perfect' | 'crit' | 'snap'): Yank {
  g.state.run.recoil = 0;
  expect(g.press()).toBe(true);
  const z = g.state.run.zone;
  if (where === 'snap') g.tick(3);
  else {
    g.state.run.strain = where === 'weak' ? z.lo * 0.5 : where === 'sweet' ? z.lo + 0.002 : where === 'perfect' ? (z.perfectLo + z.perfectHi) / 2 : (z.critLo + z.critHi) / 2;
    g.release();
  }
  return g.drain().find((e): e is Yank => e.type === 'yank')!;
}

describe('pulling', () => {
  it('budges a quarter inch the very first time, however well you do it', () => {
    const g = new Game(seeded(1));
    const y = heave(g, 'perfect');
    expect(y.first).toBe(true);
    expect(g.state.inches).toBe(0.25);
    expect(y.coins).toBeGreaterThan(0);
  });

  it('rewards timing: weak < sweet < perfect, and overstraining costs double', () => {
    const [weak, sweet, perfect] = (['weak', 'sweet', 'perfect'] as const).map((q) => heave(fresh(), q));
    expect(weak.inches).toBeLessThan(sweet.inches);
    expect(sweet.inches).toBeLessThan(perfect.inches);
    const g = fresh(); const back = g.state.run.back;
    expect(heave(g, 'snap').quality).toBe('snap');
    expect(back - g.state.run.back).toBe(2);
  });

  it('ignores input it should not accept', () => {
    const g = fresh();
    g.release();
    expect(g.drain()).toEqual([]);
    heave(g, 'sweet');
    expect(g.press()).toBe(false); // recoil
    g.state.run.recoil = 0; g.press(); g.cancel(); g.release();
    expect(g.drain()).toEqual([]);
  });

  it('a full crowd syncs every helper into one big yank, once', () => {
    const base = heave(fresh(), 'sweet').inches;
    const g = fresh();
    Object.assign(g.state.levels, { treb: 1, wizard: 1 });
    g.state.hype = 1;
    const y = heave(g, 'sweet');
    expect(y).toMatchObject({ sync: true, treb: true, float: true });
    expect(y.inches).toBeGreaterThan(base * 5);
    expect(g.syncReady).toBe(false);
  });

  it('a loaded trebuchet launches on gold and throws the cow otherwise', () => {
    const load = () => { const g = fresh(); g.state.levels.treb = 1; g.state.run.trebLoad = g.trebNeeds; return g; };
    expect(heave(load(), 'sweet').treb).toBe(true);
    const g = load(); const y = heave(g, 'weak');
    expect(y).toMatchObject({ treb: false, cow: true });
    expect(g.trebReady).toBe(false);
  });

  it('the dragon adds a crit zone between the gold and the end of your back', () => {
    const g = fresh();
    expect(g.state.run.zone.critLo).toBeGreaterThan(1);
    g.state.levels.dragon = 3;
    for (let i = 0; i < 40; i++) {
      g.state.run.back = 9; heave(g, 'sweet');
      const z = g.state.run.zone;
      expect(z.critLo).toBeGreaterThan(z.hi); expect(z.critHi).toBeLessThan(0.99);
    }
    g.state.hype = 0;
    expect(heave(g, 'crit').quality).toBe('crit');
  });

  it('ends the run when your back gives out', () => {
    const g = fresh();
    for (let i = 0; i < 6; i++) heave(g, 'weak');
    expect(g.state.phase).toBe('shop');
    expect(g.press()).toBe(false);
  });
});

describe('shop', () => {
  const shop = (coins: number) => { const g = fresh(); g.state.phase = 'shop'; g.state.coins = coins; return g; };

  it('charges the listed price and refuses what you cannot afford', () => {
    const g = shop(UPGRADES.grease.costs[0]);
    expect(g.buy('grease')).toBe(true);
    expect(g.state.coins).toBe(0);
    expect(g.buy('grease')).toBe(false);
    expect(g.level('grease')).toBe(1);
  });

  it('stops at the last level, sells nothing mid-run, and nothing from the other chapter', () => {
    const g = shop(1e9);
    for (let i = 0; i < 9; i++) g.buy('gary');
    expect(g.level('gary')).toBe(UPGRADES.gary.costs.length);
    expect(g.buy('dragon')).toBe(false);
    g.nextRun();
    expect(g.buy('grease')).toBe(false);
  });

  it('every upgrade changes how the game plays', () => {
    const probe = (g: Game) => [g.power, g.haulLevel, g.wizardLevel, g.coinMultiplier, g.hypeMultiplier, g.critMultiplier, g.trebNeeds + g.level('treb'), g.state.run.backMax].join();
    for (const id of UPGRADE_IDS) {
      const g = shop(1e9); g.state.act = UPGRADES[id].act; g.nextRun(); g.state.phase = 'shop';
      const before = probe(g);
      expect(g.buy(id as UpgradeId)).toBe(true); g.nextRun();
      expect(probe(g), id).not.toBe(before);
    }
  });

  it('prices rise with each level', () => {
    for (const id of UPGRADE_IDS) { const { costs, tiers } = UPGRADES[id]; expect(tiers).toHaveLength(costs.length); expect([...costs].sort((a, b) => a - b)).toEqual(costs); }
  });
});

describe('pacing', () => {
  it.each(RELIC_IDS)('an ordinary player finishes in roughly ten minutes with %s', (relic) => {
    for (const seed of [1, 2, 3]) {
      const r = playThrough({ seed, relic, jitter: 0.075 });
      expect(r.game.state.phase).toBe('done');
      expect(r.firstBuy).toBeLessThan(60);
      expect(r.act1Minutes).toBeGreaterThan(1.5); expect(r.act1Minutes).toBeLessThan(5);
      expect(r.minutes).toBeGreaterThan(6.5); expect(r.minutes).toBeLessThan(13);
    }
  });

  it('a very bad player still gets there', () => {
    const r = playThrough({ seed: 5, jitter: 0.2 });
    expect(r.game.state.phase).toBe('done');
    expect(r.minutes).toBeLessThan(30);
  });
});

import { describe, expect, it } from 'vitest';
import { RELIC_IDS, TARGET_INCHES, UPGRADE_IDS } from '../src/sim/config';
import { Game } from '../src/sim/game';
import { restore } from '../src/storage';
import { seeded } from './bot';

function almostThere() {
  const g = new Game(seeded(3));
  g.state.stats.heaves = 40; g.state.phase = 'shop'; g.state.coins = 5000;
  for (const id of ['grease', 'bors', 'pies', 'piper', 'turnip', 'gary'] as const) g.buy(id);
  g.nextRun();
  g.state.inches = TARGET_INCHES[1] - 0.01;
  g.press(); g.state.run.strain = g.state.run.zone.perfectLo + 0.001; g.release();
  return g;
}

describe('chapter one to chapter two', () => {
  it('pulling all 12 feet offers a relic and stops play', () => {
    const g = almostThere();
    expect(g.state.phase).toBe('relic');
    expect(g.drain().filter((e) => e.type === 'free')).toEqual([{ type: 'free', act: 1 }]);
    expect(g.press()).toBe(false);
    expect(g.nextRun()).toBe(false);
    g.tick(5);
    expect(g.drain()).toEqual([]);
  });

  it.each(RELIC_IDS)('resets everything except the %s', (relic) => {
    const g = almostThere();
    const heaves = g.state.stats.heaves;
    expect(g.prestige(relic)).toBe(true);
    expect(g.state).toMatchObject({ act: 2, phase: 'heave', inches: 0, coins: 0, relic });
    expect(UPGRADE_IDS.every((id) => g.level(id) === 0)).toBe(true);
    expect(g.state.stats.heaves).toBe(heaves);
    expect(g.target).toBe(3600);
    expect(g.state.run.back).toBe(6);
  });

  it('cannot be done early, twice, or with a made-up relic', () => {
    expect(new Game().prestige('goose')).toBe(false);
    const g = almostThere();
    expect(g.prestige('excalibur' as never)).toBe(false);
    g.prestige('goose');
    expect(g.prestige('bors')).toBe(false);
  });

  it('each relic does what it says', () => {
    const [bors, opener, goose] = RELIC_IDS.map((r) => { const g = almostThere(); g.prestige(r); return g; });
    expect(bors.haulLevel).toBeGreaterThan(0);
    const back = bors.state.run.back;
    bors.press(); bors.tick(5);
    expect(bors.state.run.back).toBe(back);
    bors.state.run.recoil = 0; bors.press(); bors.tick(5);
    expect(bors.state.run.back).toBe(back - 2);
    const share = (g: Game) => { const z = g.state.run.zone; return (z.perfectHi - z.perfectLo) / (z.hi - z.lo); };
    expect(share(opener)).toBeCloseTo(share(goose) * 2);
    expect(goose.state.hype).toBe(0.5);
    goose.tick(5);
    expect(goose.state.hype).toBe(0.5);
  });

  it('finishing chapter two ends the game', () => {
    const g = almostThere(); g.prestige('opener'); g.drain();
    g.state.inches = 3599.9; g.press(); g.state.run.strain = g.state.run.zone.perfectLo + 0.001; g.release();
    expect(g.state.phase).toBe('done');
    expect(g.drain()).toContainEqual({ type: 'free', act: 2 });
  });
});

describe('saved games', () => {
  it('survive a round trip, including the relic choice', () => {
    const g = almostThere();
    const back = restore(JSON.parse(JSON.stringify(g.state)))!;
    expect(back.state.phase).toBe('relic');
    back.prestige('goose'); back.state.phase = 'shop'; back.state.coins = 900; back.buy('oxen');
    const again = restore(JSON.parse(JSON.stringify(back.state)))!;
    expect(again.level('oxen')).toBe(1);
    expect(again.state.relic).toBe('goose');
  });

  it('are ignored when damaged and clamped when edited', () => {
    for (const bad of [null, 4, 'x', [], {}, { act: 3, phase: 'heave' }, { act: 2, phase: 'heave', relic: 'spoon' }, { act: 2, phase: 'relic', relic: 'bors' }]) expect(restore(bad)).toBeNull();
    const g = restore({ act: 1, phase: 'shop', coins: 'lots', inches: 1e12, levels: { grease: 99, dragon: 3 }, stats: { heaves: NaN } })!;
    expect(g.state.coins).toBe(0);
    expect(g.state.inches).toBeLessThan(144);
    expect(g.level('grease')).toBe(3);
    expect(g.level('dragon')).toBe(0);
    expect(g.state.stats.heaves).toBe(0);
  });
});

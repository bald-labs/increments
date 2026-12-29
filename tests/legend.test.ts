import { describe, expect, it } from 'vitest';
import { crewLine, deedLine } from '../src/proclamation';
import { cleanName, decodeLegend, encodeLegend, feetAndInches, legendFrom, legendTokenFromHash, legendUrl, type Legend } from '../src/sim/legend';
import { playThrough } from './bot';

const legend: Legend = { name: 'Wat', title: 3, act: 2, inches: 3600, seconds: 301, heaves: 210, snaps: 14, bestYank: 199, runs: 20, haul: 3, wizard: 2, treb: 1, dragon: 1, relic: 'goose' };
/** Re-signs arbitrary JSON the way the game would, to get past the checksum. */
function forge(value: unknown) {
  const real = encodeLegend(legend); const body = btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  let h = 2166136261; for (const c of body) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return real[0] + h.toString(36).padStart(7, '0').slice(-4) + body;
}
const fields = () => ['Wat', 3, 2, 3600, 301, 210, 14, 199, 20, 3, 2, 1, 1, 3];

describe('share links', () => {
  it('round-trip', () => {
    expect(decodeLegend(encodeLegend(legend))).toEqual(legend);
    for (const name of ['Æthelflæd', "Mary O'Pull", 'Jean-Luc', 'Žofie', '李']) expect(decodeLegend(encodeLegend({ ...legend, name }))?.name).toBe(name);
    expect(decodeLegend(encodeLegend({ ...legend, relic: null, act: 1, inches: 30 }))?.relic).toBeNull();
  });

  it('survive being a URL, and stay short enough to paste', () => {
    const url = legendUrl(legend, 'https://example.com/play/?debug#old');
    expect(url.length).toBeLessThan(160);
    expect(new URL(url).search).toBe('');
    expect(new URL(url).pathname).toBe('/play/');
    expect(decodeLegend(legendTokenFromHash(new URL(url).hash)!)).toEqual(legend);
    expect(legendTokenFromHash('#something')).toBeNull();
  });

  it('encode a finished game', () => {
    const { game } = playThrough({ seed: 2 });
    const l = legendFrom(game, '  <b>Bob</b>  ');
    expect(l.name).toBe('bBobb');
    expect(l.inches).toBe(3600);
    expect(decodeLegend(encodeLegend(l))).toEqual(l);
  });

  it('are refused when truncated, padded or altered anywhere', () => {
    const good = encodeLegend(legend);
    for (let i = 0; i < good.length; i++) {
      expect(decodeLegend(good.slice(0, i))).toBeNull();
      const swapped = good.slice(0, i) + (good[i] === 'A' ? 'B' : 'A') + good.slice(i + 1);
      expect(decodeLegend(swapped)).toBeNull();
    }
    expect(decodeLegend(`${good}A`)).toBeNull();
  });

  it('are refused when they are nonsense', () => {
    for (const bad of ['', '1', 'legend', '%00', '<script>alert(1)</script>', '2abcdAAAA', `1aaaa${'A'.repeat(100000)}`, '💥', '1zzzz====']) expect(decodeLegend(bad)).toBeNull();
  });

  it('are refused when correctly signed but dishonest', () => {
    expect(decodeLegend(forge(fields()))).toEqual(legend);
    const tamper = (i: number, v: unknown) => { const f: unknown[] = fields(); f[i] = v; return decodeLegend(forge(f)); };
    expect(tamper(0, '<img src=x onerror=alert(1)>')).toBeNull();
    expect(tamper(0, 'a'.repeat(17))).toBeNull();
    expect(tamper(0, '')).toBeNull();
    expect(tamper(0, { toString: 1 })).toBeNull();
    for (const v of [-1, 12, 1.5, '3', null]) expect(tamper(1, v)).toBeNull();
    expect(tamper(2, 3)).toBeNull();
    expect(tamper(3, 3601)).toBeNull();
    expect(tamper(9, 1000000)).toBeNull();
    expect(tamper(13, 4)).toBeNull();
    const village: unknown[] = fields(); village[2] = 1;
    expect(decodeLegend(forge(village))).toBeNull(); // 300 ft out of a 12 ft sword
    for (const v of [null, {}, 7, 'x', [], [...fields(), 1], { __proto__: { length: 14 } }]) expect(decodeLegend(forge(v))).toBeNull();
  });
});

describe('proclamation text', () => {
  it('describes the crew and the deed', () => {
    expect(crewLine(legend)).toBe('aided by 6 oxen, a holy goose, a wizard named Gary, a trebuchet and one confused dragon');
    expect(deedLine(legend)).toBe('did free ALL 300 ft of sword in 5 minutes. His back went 14 times.');
    expect(crewLine({ ...legend, haul: 0, wizard: 0, treb: 0, dragon: 0, relic: null })).toMatch(/alone/);
  });
  it('cleans names and formats lengths', () => {
    expect(cleanName('  Sir\u202e  Robin\n the\t4th! ')).toBe('Sir Robin theth');
    expect([0.25, 0.5, 3.75, 11.99, 30, 24, 3600].map(feetAndInches)).toEqual(['¼ in', '½ in', '3¾ in', '12 in', '2 ft 6 in', '2 ft', '300 ft']);
  });
});

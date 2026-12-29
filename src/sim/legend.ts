import { RELIC_IDS, TARGET_INCHES, type Act, type RelicId } from './config';
import type { Game, Stats } from './game';

/** Every collapse counts: overstrained pulls and runs that ended flat on the stone. */
export const collapses = (s: Stats) => s.snaps + s.runs - 1;

/** Append only: links store the index. */
export const TITLES = [
  'the Adequate',
  'the Unspined',
  'the Suspiciously Good',
  'Flinger of Cows',
  'the Persistent Nuisance',
  'the Hasty',
  'Beloved of Oxen',
  "the Dragon's Mum",
  'the Crowd-Botherer',
  'the Premature',
  'of the Goose',
  'the Thoroughly Buttered',
] as const;

export interface Legend {
  name: string; title: number; act: Act; inches: number;
  seconds: number; heaves: number; snaps: number; bestYank: number; runs: number;
  haul: number; wizard: number; treb: number; dragon: number; relic: RelicId | null;
}

export const MAX_NAME = 16;
const MAX_TOKEN = 400;
const VERSION = '1';

export function cleanName(raw: string): string {
  const s = raw.normalize('NFC').replace(/[^\p{L}\p{M} '’-]/gu, '').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, MAX_NAME).join('').trim();
}

export function pickTitle(g: Game): number {
  const s: Stats = g.state.stats;
  const { levels, relic, phase } = g.state;
  if (phase !== 'done') return s.snaps >= 4 && s.snaps / Math.max(1, s.heaves) > 0.12 ? 1 : 9;
  if (s.cows >= 4) return 3;
  if (s.snaps / Math.max(1, s.heaves) > 0.12) return 1;
  if (s.perfects / Math.max(1, s.heaves) > 0.6) return 2;
  if (s.runs >= 32) return 4;
  if (s.seconds < 200) return 5;
  if (levels.dragon >= 3) return 7;
  if (levels.oxen >= 3) return 6;
  if (s.syncs >= 22) return 8;
  if (relic === 'goose') return 10;
  if (levels.butter >= 3) return 11;
  return 0;
}

export function legendFrom(g: Game, name: string): Legend {
  const { act, inches, stats, levels, relic } = g.state;
  return {
    name: cleanName(name) || 'Wat', title: pickTitle(g), act, inches: Math.floor(inches),
    seconds: Math.round(stats.seconds), heaves: stats.heaves, snaps: collapses(stats),
    bestYank: Math.round(stats.bestYank), runs: stats.runs,
    haul: act === 1 ? levels.bors : levels.oxen, wizard: levels.gary + levels.wizard,
    treb: levels.treb, dragon: levels.dragon, relic,
  };
}

function checksum(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36).padStart(7, '0').slice(-4);
}

const toBase64Url = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function fromBase64Url(s: string): string {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeLegend(l: Legend): string {
  const body = toBase64Url(JSON.stringify([
    l.name, l.title, l.act, l.inches, l.seconds, l.heaves, l.snaps, l.bestYank, l.runs,
    l.haul, l.wizard, l.treb, l.dragon, l.relic === null ? 0 : RELIC_IDS.indexOf(l.relic) + 1,
  ]));
  return `${VERSION}${checksum(body)}${body}`;
}

/** Links come from strangers: anything not exactly what we would have written is refused. */
export function decodeLegend(token: string): Legend | null {
  if (token.length > MAX_TOKEN || !/^1[0-9a-z]{4}[A-Za-z0-9_-]+$/.test(token)) return null;
  const body = token.slice(5);
  if (checksum(body) !== token.slice(1, 5)) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(body));
  } catch {
    return null;
  }
  if (!Array.isArray(raw) || raw.length !== 14) return null;
  const [name, ...nums] = raw as [unknown, ...unknown[]];
  if (typeof name !== 'string' || !name || cleanName(name) !== name) return null;
  const limits: [number, number][] = [
    [0, TITLES.length - 1], [1, 2], [0, TARGET_INCHES[2]], [0, 1e6], [0, 1e5], [0, 1e5], [0, 1e5], [1, 1e5],
    [0, 3], [0, 3], [0, 3], [0, 3], [0, RELIC_IDS.length],
  ];
  if (!nums.every((n, i) => Number.isInteger(n) && (n as number) >= limits[i][0] && (n as number) <= limits[i][1])) return null;
  const n = nums as number[];
  const act = n[1] as Act;
  if (n[2] > TARGET_INCHES[act]) return null;
  return {
    name, title: n[0], act, inches: n[2], seconds: n[3], heaves: n[4], snaps: n[5], bestYank: n[6], runs: n[7],
    haul: n[8], wizard: n[9], treb: n[10], dragon: n[11], relic: n[12] === 0 ? null : RELIC_IDS[n[12] - 1],
  };
}

export const legendUrl = (l: Legend, base: string) => `${base.split(/[?#]/)[0]}#legend=${encodeLegend(l)}`;

export function legendTokenFromHash(hash: string): string | null {
  const m = /^#legend=(.*)$/.exec(hash);
  return m ? m[1] : null;
}

export function feetAndInches(inches: number): string {
  if (inches < 12) {
    const quarters = Math.round(inches * 4);
    const whole = Math.floor(quarters / 4);
    const frac = ['', '¼', '½', '¾'][quarters % 4];
    return `${whole || !frac ? whole : ''}${frac} in`;
  }
  const ft = Math.floor(inches / 12);
  const rest = Math.floor(inches % 12);
  return ft >= 40 || rest === 0 ? `${ft} ft` : `${ft} ft ${rest} in`;
}

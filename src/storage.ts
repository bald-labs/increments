import { RELIC_IDS, TARGET_INCHES, UPGRADES, UPGRADE_IDS, type RelicId } from './sim/config';
import { Game, newStats, type GameState, type Rng } from './sim/game';

const SAVE_KEY = 'pull-the-sword.save.v1';
const SETTINGS_KEY = 'pull-the-sword.settings.v1';

export function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
export function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode or full: the game still works */ }
}

const num = (v: unknown, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);

/** Rebuilds a game from saved JSON, or returns null if it does not look like one. */
export function restore(raw: unknown, rng: Rng = Math.random): Game | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<GameState>;
  if ((s.act !== 1 && s.act !== 2) || !['heave', 'shop', 'relic'].includes(s.phase ?? '')) return null;
  if (s.phase === 'relic' && s.act !== 1) return null;
  const relic = RELIC_IDS.includes(s.relic as RelicId) ? (s.relic as RelicId) : null;
  if (s.act === 2 && !relic) return null;
  const levels = Object.fromEntries(UPGRADE_IDS.map((id) => [
    id, UPGRADES[id].act === s.act ? Math.floor(num((s.levels as Record<string, unknown> | undefined)?.[id], UPGRADES[id].costs.length)) : 0,
  ])) as GameState['levels'];
  const stats = newStats();
  for (const k of Object.keys(stats) as (keyof typeof stats)[]) stats[k] = num((s.stats as Record<string, unknown> | undefined)?.[k]);
  const target = TARGET_INCHES[s.act];
  return new Game(rng, {
    act: s.act, phase: s.phase as GameState['phase'], relic, levels, stats,
    inches: s.phase === 'relic' ? target : num(s.inches, target - 0.01), coins: Math.floor(num(s.coins)), hype: num(s.hype, 1),
    run: null as unknown as GameState['run'],
  });
}

export const loadGame = () => restore(read(SAVE_KEY));
export const saveGame = (g: Game) => write(SAVE_KEY, g.state.phase === 'done' ? null : g.state);

export interface Settings { volume: number; muted: boolean; calm: boolean; name: string }
export function loadSettings(): Settings {
  const s = (read(SETTINGS_KEY) ?? {}) as Partial<Settings>;
  return {
    volume: typeof s.volume === 'number' ? Math.min(1, num(s.volume)) : 0.6, muted: s.muted === true,
    calm: typeof s.calm === 'boolean' ? s.calm : window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    name: typeof s.name === 'string' ? s.name : '',
  };
}
export const saveSettings = (s: Settings) => write(SETTINGS_KEY, s);

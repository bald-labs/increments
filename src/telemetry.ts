import type { Game } from './sim/game';
import { read, write } from './storage';

/** Stays in this browser. There is no code here, or anywhere, that sends it. */
const KEY = 'pull-the-sword.telemetry.v1';

export interface YankPerf { act: number; crowd: number; ropeCrew: number; frames: number; avgFps: number; p50ms: number; p95ms: number; worstMs: number; drawP95ms: number }
export interface Session {
  id: string; started: string; secondsPlayed: number; stoppedAt: string; runs: number; replays: number; finished: number;
  sharesCreated: number; sharesOpened: number; badLinks: number; relics: string[];
  marks: { at: number; what: string }[]; perf: YankPerf[];
}

export class Telemetry {
  readonly session: Session = {
    id: Math.random().toString(36).slice(2, 10), started: new Date().toISOString(), secondsPlayed: 0, stoppedAt: 'before the first yank',
    runs: 0, replays: 0, finished: 0, sharesCreated: 0, sharesOpened: 0, badLinks: 0, relics: [], marks: [], perf: [],
  };
  private past: Session[];
  private sinceFlush = 0;

  constructor() {
    const old = read(KEY);
    this.past = Array.isArray(old) ? (old as Session[]).filter((s) => s && typeof s === 'object' && typeof s.id === 'string').slice(-49) : [];
    addEventListener('pagehide', () => this.flush());
  }
  tick(dt: number, game: Game | null) {
    this.session.secondsPlayed += dt;
    if (game && game.state.stats.heaves > 0) {
      const { act, inches, phase, stats } = game.state;
      this.session.runs = stats.runs;
      this.session.stoppedAt = phase === 'done' ? 'finished' : `chapter ${act}, ${(inches / 12).toFixed(1)} ft, ${phase === 'shop' ? 'shopping' : phase === 'relic' ? 'choosing a relic' : 'pulling'}`;
    }
    this.sinceFlush += dt;
    if (this.sinceFlush > 5) this.flush();
  }
  mark(what: string) { if (this.session.marks.length < 300) this.session.marks.push({ at: Math.round(this.session.secondsPlayed), what }); this.flush(); }
  flush() { this.sinceFlush = 0; this.session.secondsPlayed = Math.round(this.session.secondsPlayed * 10) / 10; write(KEY, this.all()); }
  all() { return [...this.past, this.session]; }
  clear() { this.past = []; this.flush(); }
}

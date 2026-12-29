import type { Sound } from './audio';
import { Game, type GameEvent } from './sim/game';
import { TITLES, feetAndInches, type Legend } from './sim/legend';
import type { Stage } from './stage';
import type { UI } from './ui';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function crewLine(l: Legend): string {
  const c: string[] = [];
  if (l.act === 1) { if (l.haul >= 1) c.push('a cousin'); if (l.haul >= 2) c.push('an aunt'); if (l.haul >= 3) c.push('one ox'); } else {
    if (l.relic === 'bors') c.push('Sir Bors');
    if (l.haul) c.push(`${l.haul * 2} oxen`);
  }
  if (l.relic === 'goose') c.push('a holy goose');
  if (l.relic === 'opener') c.push('a very large letter opener');
  if (l.wizard) c.push('a wizard named Gary');
  if (l.treb) c.push('a trebuchet');
  if (l.dragon) c.push('one confused dragon');
  if (!c.length) return 'entirely alone, which was silly';
  return `aided by ${c.length > 1 ? `${c.slice(0, -1).join(', ')} and ${c[c.length - 1]}` : c[0]}`;
}

export function deedLine(l: Legend): string {
  const m = Math.floor(l.seconds / 60);
  const time = m ? `${m} ${plural(m, 'minute', 'minutes')}` : `${l.seconds} ${plural(l.seconds, 'second', 'seconds')}`;
  const done = l.act === 2 && l.inches >= 3600;
  const back = l.snaps ? `His back went ${l.snaps === 1 ? 'once' : `${l.snaps} times`}.` : 'His back never went. We checked.';
  return `did ${done ? 'free ALL' : 'budge'} ${feetAndInches(l.inches)} of sword in ${time}. ${back}`;
}

/** Re-enacts a shared legend with that player's crew. Nothing here touches the visitor's own save. */
export class Proclamation {
  over = false;
  private t = 0;
  private game: Game;
  private beat = 0;
  private readonly pulls = [
    { at: 2.4, to: 0.34, sync: false }, { at: 5.0, to: 0.58, sync: false }, { at: 8.0, to: 1, sync: true },
  ];

  constructor(private legend: Legend, private stage: Stage, private snd: Sound, private ui: UI) {
    const g = new Game();
    g.state.act = legend.act; g.state.relic = legend.act === 2 ? legend.relic : null;
    g.state.levels[legend.act === 1 ? 'bors' : 'oxen'] = legend.haul;
    if (legend.act === 1) g.state.levels.gary = Math.min(1, legend.wizard); else g.state.levels.wizard = legend.wizard;
    g.state.levels.treb = legend.treb; g.state.levels.dragon = legend.dragon;
    if (legend.act === 2) g.state.levels.nobles = 1;
    g.state.stats.heaves = 10; g.state.inches = legend.inches * 0.16;
    this.game = g;
    stage.syncTo(g);
    ui.proclaim('Hear ye! Hear ye!', '');
  }

  poke() { if (!this.over && this.t > 1) this.end(); }

  tick(dt: number) {
    if (this.over) return;
    this.t += dt;
    const { run } = this.game.state; const { legend: l } = this;
    const p = this.pulls[this.beat];
    if (p && this.t >= p.at) {
      const s = (this.t - p.at) / (p.sync ? 1.5 : 1.05);
      run.holding = s < 1; run.strain = Math.min(0.92, s);
      if (s >= 1) {
        this.beat++;
        const to = l.inches * p.to; const inches = to - this.game.state.inches;
        this.game.state.inches = Math.min(to, this.game.target - 0.01); run.strain = 0;
        if (l.wizard) run.float = 1.6;
        const e: GameEvent = { type: 'yank', quality: p.sync && l.dragon ? 'crit' : 'perfect', inches, coins: p.sync ? 400 : 30, combo: this.beat, sync: p.sync, treb: p.sync && l.treb > 0, cow: false, float: l.wizard > 0, caught: false, first: false };
        this.stage.event(e);
      }
    }
    run.float = Math.max(0, run.float - dt);
    if (!run.holding) this.snd.strain(0, 0, false);
    const who = `${l.name} ${TITLES[l.title]}`;
    if (this.t > 11.6) this.end();
    else if (this.t > 6.6) this.ui.proclaim(who, deedLine(l));
    else if (this.t > 3.8) this.ui.proclaim(who, crewLine(l));
    else if (this.t > 1.7) this.ui.proclaim(who, 'a peasant of no fixed abode or spine,');
  }

  private end() {
    this.over = true;
    const { legend: l } = this;
    this.game.state.run.holding = false; this.game.state.inches = Math.min(l.inches, this.game.target - 0.01);
    this.ui.proclaimEnd(`${l.name} ${TITLES[l.title]}`, `${crewLine(l)}, ${deedLine(l)}`, l.act === 2 && l.inches >= 3600);
  }
}

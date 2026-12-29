# Pull the Sword

A short, silly medieval incremental game for the browser. You are Wat. There is a sword in a stone.
It is considerably longer than advertised.

Hold, wait for the gold, let go. The crowd throws coins; spend them on increasingly bad help. Two acts, about ten minutes.

## Run it

Needs Node 22.12 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # economy, prestige, saves and share links
npm run typecheck
npm run build      # static site in dist/
npm run preview    # serves dist/ on http://localhost:4173
```

`dist/` is plain static files and works from any folder on any host.

## Controls

| Input | What it does |
| --- | --- |
| Space or mouse, hold and release | Heave. Release in the gold. |
| 1 to 7 | Hire help in the shop |
| 1 to 3 | Choose a relic between acts |
| Arrows and Enter | Move around the menus |
| M, Esc | Mute, close |
| Backquote (`) | Playtest ledger (hidden) |

The Calm button removes shake, tilt and flying debris. It starts on if your system asks for reduced motion.

## How it fits together

- `src/sim` is the whole game with no browser in it: rules, prices, prestige and the share-link format. Tune prices and strengths in `src/sim/config.ts`.
- `src/stage.ts` and `src/art` draw the world on a canvas. `src/ui.ts` is the HUD, shop and menus.
- `src/audio.ts` synthesises every sound as it plays; there are no audio files. Output goes through a limiter with a fixed ceiling.
- `tests/bot.ts` plays the simulation with human-sized timing errors, so the tests can check how long the game takes.

**Share links** keep the legend after the `#`, so it never reaches a server. Everything in one is checked and range-limited before use, and names are drawn as text only.

**Playtest data** (time played, where you stopped, replays, links made and opened, frame rates) stays in this browser's local storage. The ledger shows it and exports it as JSON. The game makes no network requests of its own.

## Playing it automatically

With `npm run preview` running:

```bash
node scripts/play.mjs --out /tmp/run --video
```

This plays the built game start to finish in Chrome with real key and mouse input, then writes a log, screenshots, the session data and a video. It reads the game state to time its releases and adds random error (`--jitter`). Set `CHROME` if Chrome is not at `/usr/local/bin/google-chrome`. Video needs `npx playwright-core install ffmpeg` once.

## Credits

Lettering is Grenze and Grenze Gotisch by Omnibus-Type, under the SIL Open Font License. Art and sound are made in code.

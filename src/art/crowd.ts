import { C, dot, hash, layer, limb, line, oval, poly, shape, type Ctx, type Pt } from './ink';
import { mix } from './actors';

export type Mood = 0 | 1 | 2; // watching, gasping, cheering
export const SPRITE_W = 120;
export const SPRITE_H = 190;
const ANCHOR_Y = 176;

const HATS = ['hood', 'cap', 'wimple', 'straw', 'bald', 'feather', 'pot', 'hen'] as const;
const COURT = ['hennin', 'helm', 'chaperon', 'mitre', 'horned', 'feather', 'wimple', 'coronet'] as const;
const ROBES = [C.red, C.green, C.ochre, C.plum, C.sky, C.moss, C.rose, C.wood, C.stone, C.blue];
const FINE = [C.blue, C.red, C.gold, C.plum, C.green, C.white, C.rose, C.deepblue];
const SKINS = [C.skin, C.skin2, C.skin3, C.pink, '#7d4b31'];

function person(c: Ctx, v: number, mood: Mood, court: boolean) {
  const r = (k: number) => hash(v * 13.7 + k * 3.3 + (court ? 500 : 0));
  const pick = <T,>(a: readonly T[], k: number) => a[Math.floor(r(k) * a.length)];
  const robe = pick(court ? FINE : ROBES, 1);
  const trim = pick(court ? FINE : ROBES, 2);
  const skin = SKINS[Math.floor(r(3) ** 1.3 * SKINS.length)];
  const hat = court ? COURT[v % COURT.length] : HATS[v % HATS.length];
  const fat = 24 + r(5) * 12;
  const tall = mood === 2 ? 10 : mood === 1 ? 3 : 0;
  const hy = -98 - r(6) * 16 - tall;
  const armed: Pt[] = mood === 2
    ? [[fat - 6, hy + 34], [fat + 14, hy + 10], [fat + 6, hy - 24]]
    : mood === 1 ? [[fat - 6, hy + 36], [fat + 6, hy + 44], [16, hy + 20]] : [[fat - 6, hy + 38], [fat + 2, hy + 64], [6, hy + 66]];
  const sleeve = court ? trim : robe;

  if (mood === 2) limb(c, armed.map(([x, y]) => [-x, y + 6] as Pt), 11, sleeve, 2.4);
  const helm = hat === 'helm';
  shape(c, [[-13, hy + 22], [13, hy + 22], [fat, hy + 42], [fat + 6, 0], [-fat - 6, 0], [-fat, hy + 42]], { fill: helm ? C.steel : robe, w: 3 });
  if (court && !helm) shape(c, [[-9, hy + 24], [9, hy + 24], [12, 0], [-12, 0]], { fill: trim, w: 2.2 });
  if (helm) { poly(c, [[-16, hy + 34], [16, hy + 34], [18, 0], [-18, 0]], { fill: trim, w: 2.4 }); line(c, [[0, hy + 38], [0, hy + 66]], 5, C.white); line(c, [[-10, hy + 48], [10, hy + 48]], 5, C.white); }
  if (r(9) > 0.7 && !court) poly(c, [[-16, hy + 58], [-2, hy + 56], [-1, hy + 72], [-15, hy + 73]], { fill: trim, w: 2 });

  // hat backs
  if (hat === 'wimple') shape(c, [[-21, hy + 28], [-24, hy - 4], [-8, hy - 24], [14, hy - 22], [24, hy], [22, hy + 28]], { fill: C.white, w: 2.8 });
  if (hat === 'hood' || hat === 'chaperon') shape(c, [[-22, hy + 28], [-24, hy - 6], [-10, hy - 26], [14, hy - 24], [23, hy - 2], [22, hy + 28]], { fill: hat === 'hood' ? mix(robe, C.ink, 0.25) : trim, w: 2.8 });
  if (hat === 'horned') { shape(c, [[-20, hy - 8], [-34, hy - 40], [0, hy - 20], [34, hy - 40], [20, hy - 8]], { fill: trim, w: 2.8 }); line(c, [[-34, hy - 40], [-40, hy + 12]], 2); }

  const face = (rx: number, ry: number) => oval(c, 2, hy, rx, ry, { fill: skin, w: 2.8, seed: v });
  face(17, 19 + r(7) * 4);
  if (hat === 'bald') { line(c, [[-15, hy - 4], [-18, hy + 6]], 5, C.wood); line(c, [[19, hy - 4], [21, hy + 6]], 5, C.wood); }

  // face, looking toward +x
  const gasp = mood === 1; const cheer = mood === 2;
  if (!helm) {
    for (const ex of [-2, 11]) {
      if (gasp) { oval(c, ex, hy - 4, 5.4, 6.4, { fill: C.white, w: 1.9, wob: 0.2 }); dot(c, ex + 1, hy - 5, 1.8); } else if (cheer && r(8) > 0.45) line(c, [[ex - 4, hy - 2], [ex, hy - 7], [ex + 4, hy - 2]], 2.6);
      else { oval(c, ex, hy - 4, 4.4, 4.6, { fill: C.white, w: 1.7, wob: 0.2 }); dot(c, ex + 1.6, hy - 5, 2.1); if (r(11) > 0.5) line(c, [[ex - 5, hy - 7], [ex + 5, hy - 7]], 2.4); }
    }
    const nose = 4 + r(12) * 9;
    shape(c, [[4, hy - 2], [8 + nose, hy + 4], [5, hy + 7]], { fill: mix(skin, C.flush, 0.25), w: 2 });
    if (gasp) oval(c, 5, hy + 13, 4.5, 6, { fill: C.darkred, w: 2 });
    else if (cheer) shape(c, [[-4, hy + 9], [13, hy + 9], [5, hy + 19]], { fill: C.darkred, w: 2.2 });
    else line(c, [[-1, hy + 12 + r(13) * 3], [5, hy + 13], [11, hy + 11 + r(14) * 3]], 2.2);
    if (r(15) > 0.62 && hat !== 'wimple' && hat !== 'hennin' && !gasp) shape(c, [[-12, hy + 8], [-6, hy + 26], [6, hy + 34], [14, hy + 24], [17, hy + 7], [12, hy + 17], [-5, hy + 17]], { fill: pick([C.wood, C.ochre, C.white, C.darkwood], 16), w: 2.2 });
  }

  switch (hat) {
    case 'cap': shape(c, [[-18, hy - 8], [-15, hy - 24], [8, hy - 27], [20, hy - 14], [21, hy - 7]], { fill: trim, w: 2.6 }); break;
    case 'straw': shape(c, [[-13, hy - 12], [-8, hy - 30], [12, hy - 30], [17, hy - 12]], { fill: C.pale, w: 2.6 }); shape(c, [[-34, hy - 9], [0, hy - 17], [36, hy - 10], [2, hy - 6]], { fill: C.pale, w: 2.6 }); break;
    case 'feather': shape(c, [[-20, hy - 8], [-16, hy - 25], [12, hy - 26], [26, hy - 11]], { fill: trim, w: 2.6 }); shape(c, [[-8, hy - 22], [-22, hy - 46], [-36, hy - 42], [-20, hy - 26]], { fill: C.white, w: 2.2 }); break;
    case 'pot': shape(c, [[-18, hy - 6], [-19, hy - 30], [22, hy - 30], [21, hy - 6]], { fill: C.steeldark, w: 2.8, smooth: false }); line(c, [[-19, hy - 20], [-34, hy - 22], [-33, hy - 10]], 3); break;
    case 'hen': shape(c, [[-18, hy - 16], [-22, hy - 32], [-4, hy - 28], [6, hy - 42], [16, hy - 40], [18, hy - 22], [6, hy - 14]], { fill: C.white, w: 2.6 }); poly(c, [[16, hy - 37], [25, hy - 34], [16, hy - 31]], { fill: C.ochre, w: 1.8 }); dot(c, 11, hy - 35, 1.8); line(c, [[6, hy - 43], [9, hy - 49], [12, hy - 42]], 4, C.red); break;
    case 'hennin': poly(c, [[-15, hy - 10], [-18, hy - 66], [15, hy - 14]], { fill: trim, w: 2.8 }); line(c, [[-18, hy - 66], [-44, hy - 40], [-38, hy + 6]], 2.4, C.white); break;
    case 'helm': shape(c, [[-20, hy + 18], [-22, hy - 12], [0, hy - 29], [22, hy - 12], [21, hy + 18]], { fill: C.steel, w: 3 }); line(c, [[-6, hy - 6], [21, hy - 6]], 4.5); line(c, [[8, hy - 6], [8, hy + 16]], 2.4); for (let i = 0; i < 3; i++) dot(c, 14, hy + 3 + i * 5, 1.5); line(c, [[0, hy - 28], [-14, hy - 46], [-30, hy - 34]], 6, trim); break;
    case 'mitre': poly(c, [[-17, hy - 10], [-19, hy - 34], [2, hy - 58], [22, hy - 34], [20, hy - 10]], { fill: C.white, w: 2.8 }); line(c, [[2, hy - 50], [2, hy - 14]], 4, C.gold); line(c, [[-8, hy - 32], [12, hy - 32]], 4, C.gold); break;
    case 'coronet': poly(c, [[-17, hy - 12], [-19, hy - 28], [-8, hy - 20], [2, hy - 31], [11, hy - 20], [22, hy - 28], [20, hy - 12]], { fill: C.gold, w: 2.6 }); break;
    default: break;
  }
  if (mood !== 0 || !court) limb(c, armed, 11, sleeve, 2.4);
  if (mood !== 0) { const h = armed[2]; oval(c, h[0], h[1], 6.5, 6.5, { fill: skin, w: 2.2 }); if (mood === 2) oval(c, -h[0], h[1] + 6, 6.5, 6.5, { fill: skin, w: 2.2 }); }
}

interface Cell { sheet: HTMLCanvasElement; sx: number; sy: number; w: number; h: number; ox: number; oy: number }

/** Every onlooker pre-inked, in both directions, trimmed to its own pixels so 170 of them stay cheap. */
export class CrowdArt {
  readonly variants = 16;
  private cells: Cell[] = [];

  constructor(readonly scale: number) {
    for (const court of [false, true]) for (const flip of [false, true]) {
      const sheet = layer(SPRITE_W * 3, SPRITE_H * this.variants, scale, (c) => {
        for (let v = 0; v < this.variants; v++) for (const mood of [0, 1, 2] as Mood[]) {
          c.save();
          c.translate(mood * SPRITE_W + SPRITE_W / 2, v * SPRITE_H + ANCHOR_Y);
          if (flip) c.scale(-1, 1);
          person(c, v, mood, court);
          c.restore();
        }
      });
      const px = sheet.getContext('2d')!.getImageData(0, 0, sheet.width, sheet.height).data;
      const W = Math.floor(SPRITE_W * scale); const H = Math.floor(SPRITE_H * scale);
      for (let v = 0; v < this.variants; v++) for (let mood = 0; mood < 3; mood++) {
        const cx = Math.round(mood * SPRITE_W * scale); const cy = Math.round(v * SPRITE_H * scale);
        let x0 = W; let x1 = 0; let y0 = H; let y1 = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (px[((cy + y) * sheet.width + cx + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        this.cells.push({ sheet, sx: cx + x0, sy: cy + y0, w: x1 - x0 + 1, h: y1 - y0 + 1, ox: x0 - (SPRITE_W / 2) * scale, oy: y0 - ANCHOR_Y * scale });
      }
    }
  }

  private cell(v: number, mood: Mood, court: boolean, flip: boolean) {
    return this.cells[((court ? 2 : 0) + (flip ? 1 : 0)) * this.variants * 3 + v * 3 + mood];
  }

  /** Fast path: device-pixel coordinates, no scaling or rotation. */
  stamp(c: Ctx, X: number, Y: number, v: number, mood: Mood, court: boolean, flip: boolean) {
    const q = this.cell(v, mood, court, flip);
    c.drawImage(q.sheet, q.sx, q.sy, q.w, q.h, Math.round(X + q.ox), Math.round(Y + q.oy), q.w, q.h);
  }

  draw(c: Ctx, x: number, y: number, v: number, mood: Mood, court: boolean, flip: boolean, scale: number, rot: number) {
    const q = this.cell(v, mood, court, flip); const k = scale / this.scale;
    c.save();
    c.translate(x, y);
    if (rot) c.rotate(rot);
    c.drawImage(q.sheet, q.sx, q.sy, q.w, q.h, q.ox * k, q.oy * k, q.w * k, q.h * k);
    c.restore();
  }
}

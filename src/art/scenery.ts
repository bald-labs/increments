import { BODY, C, TAU, clamp, dot, hash, hatch, inkText, layer, lerp, limb, line, oval, poly, shape, trace, type Ctx, type Pt } from './ink';
import { king, star } from './actors';
import type { Act } from '../sim/config';

export const WORLD = { x: -1300, y: -960, w: 2600, h: 1300 };
export const STONE_TOP = -112;

/** Manuscript skies are wallpaper. */
function diaper(c: Ctx, base: string, a: string, b: string, size: number) {
  c.fillStyle = base;
  c.fillRect(WORLD.x, WORLD.y, WORLD.w, WORLD.h);
  const cols = Math.ceil(WORLD.w / size) + 1; const rows = Math.ceil(-WORLD.y / size) + 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = WORLD.x + i * size; const y = WORLD.y + j * size;
    if ((i + j) % 2) { c.fillStyle = a; c.fillRect(x, y, size, size); }
  }
  c.strokeStyle = b; c.lineWidth = 1.6; c.globalAlpha = 0.6;
  c.beginPath();
  for (let i = 0; i <= cols; i++) { c.moveTo(WORLD.x + i * size + hash(i) * 2, WORLD.y); c.lineTo(WORLD.x + i * size - hash(i) * 2, 40); }
  for (let j = 0; j <= rows; j++) { c.moveTo(WORLD.x, WORLD.y + j * size); c.lineTo(WORLD.x + WORLD.w, WORLD.y + j * size + hash(j) * 2); }
  c.stroke(); c.globalAlpha = 1;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = WORLD.x + (i + 0.5) * size; const y = WORLD.y + (j + 0.5) * size;
    c.globalAlpha = 0.55 + hash(i * 7 + j * 3) * 0.35;
    if ((i + j) % 2) star(c, x, y, size * 0.17, b);
    else { for (let k = 0; k < 4; k++) dot(c, x + Math.cos((k * TAU) / 4) * size * 0.13, y + Math.sin((k * TAU) / 4) * size * 0.13, size * 0.055, b); }
  }
  c.globalAlpha = 1;
}

function hill(c: Ctx, x: number, w: number, h: number, col: string) {
  const pts: Pt[] = [[x - w, 60], [x - w * 0.6, -h * 0.6], [x, -h], [x + w * 0.62, -h * 0.55], [x + w, 60]];
  shape(c, pts, { fill: col, w: 3.4 });
  hatch(c, [[x, -h], [x + w * 0.62, -h * 0.55], [x + w, 60], [x + w * 0.3, 60]], 11, 1.1, 'rgba(43,26,20,.2)');
}

function tree(c: Ctx, x: number, y: number, s: number, seed: number) {
  line(c, [[x, y], [x + 2, y - 60 * s]], 9 * s, C.ink); line(c, [[x, y], [x + 2, y - 60 * s]], 5 * s, C.wood);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU; const r = i ? 24 * s : 0;
    oval(c, x + Math.cos(a) * r, y - 80 * s + Math.sin(a) * r, 17 * s, 15 * s, { fill: hash(seed + i) > 0.5 ? C.green : C.moss, w: 2.4 });
  }
  for (let i = 0; i < 5; i++) dot(c, x - 26 * s + hash(seed + i) * 52 * s, y - 104 * s + hash(seed + i * 2) * 48 * s, 3 * s, C.red);
}

function house(c: Ctx, x: number, y: number, w: number, h: number, wall: string, roof: string, lean: number, seed: number) {
  c.save();
  c.translate(x, y); c.transform(1, 0, lean, 1, 0, 0);
  poly(c, [[-w / 2, 0], [-w / 2, -h], [w / 2, -h], [w / 2, 0]], { fill: wall, w: 3.4 });
  poly(c, [[w / 2, 0], [w / 2, -h], [w / 2 + 34, -h - 16], [w / 2 + 34, -14]], { fill: C.tan, w: 3 });
  line(c, [[-w / 2, -h * 0.5], [w / 2, -h * 0.5]], 5, C.darkwood);
  line(c, [[-w * 0.2, 0], [-w * 0.2, -h]], 5, C.darkwood); line(c, [[w * 0.22, 0], [w * 0.22, -h]], 5, C.darkwood);
  line(c, [[-w / 2, 0], [-w * 0.2, -h * 0.5]], 4, C.darkwood); line(c, [[w / 2, 0], [w * 0.22, -h * 0.5]], 4, C.darkwood);
  poly(c, [[-w / 2 - 12, -h + 6], [0, -h - w * 0.62], [w / 2 + 12, -h + 6]], { fill: roof, w: 3.6 });
  poly(c, [[w / 2 + 12, -h + 6], [0, -h - w * 0.62], [36, -h - w * 0.66], [w / 2 + 48, -h - 12]], { fill: roof, w: 3.2 });
  hatch(c, [[-w / 2 - 12, -h + 6], [0, -h - w * 0.62], [w / 2 + 12, -h + 6]], 9, 0.7);
  poly(c, [[-w * 0.13, -h * 0.62], [w * 0.13, -h * 0.62], [w * 0.13, -h * 0.88], [-w * 0.13, -h * 0.88]], { fill: C.deepblue, w: 3 });
  if (hash(seed) > 0.4) { oval(c, 0, -h * 0.72, w * 0.08, w * 0.09, { fill: C.skin, w: 2 }); dot(c, -3, -h * 0.73, 1.6); dot(c, 3, -h * 0.73, 1.6); }
  shape(c, [[-w * 0.12, 0], [-w * 0.12, -h * 0.34], [0, -h * 0.42], [w * 0.12, -h * 0.34], [w * 0.12, 0]], { fill: C.darkwood, w: 3 });
  c.restore();
}

function tower(c: Ctx, x: number, y: number, w: number, h: number, col: string, roof: string | null, seed: number) {
  poly(c, [[x - w / 2, y], [x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y]], { fill: col, w: 3.8 });
  hatch(c, [[x + w * 0.16, y], [x + w * 0.16, y - h], [x + w / 2, y - h], [x + w / 2, y]], 8, 1.2, 'rgba(43,26,20,.28)');
  for (let i = 0; i < h / 26; i++) { const by = y - 14 - i * 26; const bx = x - w * 0.42 + hash(seed + i) * w * 0.6; line(c, [[bx, by], [bx + 16, by]], 1.8, 'rgba(43,26,20,.5)'); }
  const m = Math.max(3, Math.round(w / 24)); const mw = (w + 16) / (m * 2 - 1);
  for (let i = 0; i < m; i++) poly(c, [[x - w / 2 - 8 + i * 2 * mw, y - h], [x - w / 2 - 8 + i * 2 * mw, y - h - 20], [x - w / 2 - 8 + (i * 2 + 1) * mw, y - h - 20], [x - w / 2 - 8 + (i * 2 + 1) * mw, y - h]], { fill: col, w: 3 });
  poly(c, [[x - w / 2 - 8, y - h + 9], [x - w / 2 - 8, y - h - 3], [x + w / 2 + 8, y - h - 3], [x + w / 2 + 8, y - h + 9]], { fill: col, w: 3 });
  if (roof) {
    poly(c, [[x - w / 2 - 2, y - h - 20], [x, y - h - 26 - w * 1.25], [x + w / 2 + 2, y - h - 20]], { fill: roof, w: 3.6 });
    hatch(c, [[x, y - h - 26 - w * 1.25], [x + w / 2, y - h - 20], [x, y - h - 20]], 7, 1.2);
    const ty = y - h - 26 - w * 1.25;
    line(c, [[x, ty], [x, ty - 34]], 3); poly(c, [[x, ty - 34], [x + 34, ty - 26], [x, ty - 16]], { fill: C.gold, w: 2.4 });
  }
  shape(c, [[x - 8, y - h * 0.62], [x - 8, y - h * 0.62 - 26], [x, y - h * 0.62 - 35], [x + 8, y - h * 0.62 - 26], [x + 8, y - h * 0.62]], { fill: C.deepblue, w: 2.8 });
}

function ground(c: Ctx, top: string, bottom: string) {
  const pts: Pt[] = [[-1340, 6]];
  for (let x = -1300; x <= 1300; x += 130) pts.push([x, -4 + hash(x) * 12]);
  pts.push([1340, 6], [1340, 360], [-1340, 360]);
  const g = c.createLinearGradient(0, -10, 0, 300);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  shape(c, pts, { fill: g, w: 4, smooth: false });
}

export function buildScene(act: Act, scale: number): HTMLCanvasElement {
  return layer(WORLD.w, WORLD.h, scale, (c) => {
    c.translate(-WORLD.x, -WORLD.y);
    if (act === 1) {
      diaper(c, '#e2b9a0', '#dcab90', '#b5573f', 58);
      hill(c, -900, 420, 250, C.moss); hill(c, 880, 460, 280, C.moss); hill(c, -330, 460, 190, C.green); hill(c, 420, 430, 160, C.green);
      // church
      tower(c, -770, -70, 92, 220, C.vellum, C.blue, 3);
      house(c, -650, -40, 170, 120, C.vellum, C.red, 0.03, 0.1);
      line(c, [[-770, -434], [-770, -462]], 4); line(c, [[-782, -452], [-758, -452]], 4);
      // windmill
      poly(c, [[660, -80], [684, -270], [736, -270], [760, -80]], { fill: C.vellum, w: 3.6 }); poly(c, [[674, -268], [710, -322], [746, -268]], { fill: C.red, w: 3.4 });
      for (let i = 0; i < 4; i++) { const a = 0.4 + (i * TAU) / 4; const p: Pt = [710 + Math.cos(a) * 118, -276 + Math.sin(a) * 118]; line(c, [[710, -276], p], 5); poly(c, [[710 + Math.cos(a) * 30, -276 + Math.sin(a) * 30], p, [p[0] - Math.sin(a) * 26, p[1] + Math.cos(a) * 26], [710 + Math.cos(a) * 30 - Math.sin(a) * 24, -276 + Math.sin(a) * 30 + Math.cos(a) * 24]], { fill: C.white, w: 2.6 }); }
      house(c, -430, 0, 150, 130, C.white, C.red, -0.05, 2); house(c, 480, 0, 164, 140, C.pink, C.blue, 0.05, 3);
      house(c, 860, 4, 180, 160, C.white, C.ochre, -0.04, 7); house(c, -960, 6, 170, 150, C.pink, C.ochre, 0.05, 8);
      house(c, 1120, 4, 170, 130, C.vellum, C.red, 0.03, 9); house(c, -1160, 4, 170, 130, C.white, C.blue, 0.03, 10);
      tree(c, -290, 4, 0.9, 1); tree(c, 330, 0, 0.8, 2); tree(c, 660, 4, 1.05, 3); tree(c, -560, 4, 0.8, 4);
      ground(c, '#b9a45e', '#8f7a45');
      for (let i = 0; i < 60; i++) { const x = -1250 + hash(i) * 2500; const y = 20 + hash(i + 50) * 260; line(c, [[x, y], [x + 4, y - 8], [x + 8, y]], 2, 'rgba(43,26,20,.45)'); }
    } else {
      diaper(c, C.blue, '#264189', C.gold, 62);
      hill(c, -1020, 380, 180, C.green); hill(c, 1020, 380, 190, C.green);
      tower(c, -980, 0, 150, 420, C.pink, C.blue, 11); tower(c, 980, 0, 150, 440, C.pink, C.blue, 12);
      poly(c, [[-980, 0], [-980, -236], [980, -236], [980, 0]], { fill: C.vellum, w: 4 });
      for (let i = 0; i < 33; i++) poly(c, [[-975 + i * 60, -236], [-975 + i * 60, -264], [-943 + i * 60, -264], [-943 + i * 60, -236]], { fill: C.vellum, w: 3 });
      for (let j = 0; j < 7; j++) for (let i = 0; i < 26; i++) { const x = -960 + i * 74 + (j % 2) * 36; line(c, [[x, -20 - j * 31], [x + 26, -20 - j * 31]], 1.8, 'rgba(43,26,20,.3)'); }
      tower(c, -640, 0, 132, 350, C.white, C.red, 13); tower(c, 640, 0, 132, 370, C.white, C.red, 14);
      tower(c, -330, 0, 116, 300, C.pink, null, 15); tower(c, 330, 0, 116, 300, C.pink, null, 16);
      for (const [x, col] of [[-800, C.red], [-480, C.gold], [480, C.gold], [800, C.red]] as const) {
        poly(c, [[x - 30, -210], [x + 30, -210], [x + 30, -90], [x, -66], [x - 30, -90]], { fill: col, w: 3.4 });
        star(c, x, -150, 19, col === C.gold ? C.red : C.gold);
      }
      shape(c, [[-86, 0], [-86, -130], [0, -196], [86, -130], [86, 0]], { fill: C.deepblue, w: 5 });
      for (let i = -3; i <= 3; i++) line(c, [[i * 24, 0], [i * 24, -176 + Math.abs(i) * 18]], 3, C.steeldark);
      ground(c, '#cbbf9e', '#9b8c69');
      for (let j = 0; j < 7; j++) for (let i = 0; i < 40; i++) { const x = -1290 + i * 66 + (j % 2) * 33; const y = 24 + j * 40; line(c, [[x, y], [x + 50, y + hash(i + j) * 3]], 2, 'rgba(43,26,20,.32)'); line(c, [[x + 52, y], [x + 50, y + 38]], 1.6, 'rgba(43,26,20,.22)'); }
    }
  }, false);
}

export function stone(c: Ctx, progress: number, greased: number, act: Act, seed: number) {
  const pts: Pt[] = act === 1
    ? [[-196, 14], [-188, -58], [-158, -100], [-88, STONE_TOP - 1], [0, STONE_TOP], [84, STONE_TOP + 2], [142, -84], [172, -34], [182, 16], [0, 30]]
    : [[-226, 14], [-214, -70], [-168, -106], [-88, STONE_TOP - 2], [0, STONE_TOP], [92, STONE_TOP], [162, -96], [204, -48], [218, 16], [0, 34]];
  shape(c, pts, { fill: act === 1 ? C.stone : '#c3bccb', w: 5, seed, wob: 0.3 });
  hatch(c, [[60, STONE_TOP + 6], [140, -82], [172, -30], [180, 14], [60, 24]], 9, 0.9, 'rgba(43,26,20,.32)', 1.8);
  for (let i = 0; i < 6; i++) line(c, [[-150 + i * 46, -26 - hash(i) * 44], [-134 + i * 46, -30 - hash(i) * 44]], 2.4, C.stonedark);
  shape(c, [[-150, 20], [-140, -8], [-104, 0], [-90, 22]], { fill: C.moss, w: 2.6 });
  // slot
  shape(c, [[-34, STONE_TOP + 4], [0, STONE_TOP - 5], [36, STONE_TOP + 4], [0, STONE_TOP + 13]], { fill: C.ink, w: 2 });
  // cracks grow with progress
  const cracks = Math.floor(progress * 9);
  for (let i = 0; i < cracks; i++) {
    const a = 0.25 + (i / 9) * 2.65; let x = Math.cos(a) * 26; let y = STONE_TOP + 10;
    const p: Pt[] = [[x, y]];
    const n = 2 + Math.floor(progress * 4);
    for (let k = 0; k < n; k++) { x += Math.cos(a + (hash(i * 7 + k) - 0.5) * 1.5) * 27; y += Math.abs(Math.sin(a)) * 12 + hash(i + k * 3) * 14; p.push([x, Math.min(y, 14)]); }
    shape(c, p, { closed: false, smooth: false, w: 3.2 });
  }
  if (greased > 0) {
    const col = act === 1 ? '#d9d08a' : '#f6d95c';
    const n = 2 + greased * 3;
    for (let i = 0; i < n; i++) {
      const x = -70 + (i / (n - 1)) * 140; const len = 18 + hash(i * 3) * 22 * greased;
      limb(c, [[x, STONE_TOP + 4 + Math.abs(x) * 0.05], [x + 3, STONE_TOP + 8 + len]], 9 + greased, col, 2.2);
    }
    shape(c, [[-84 - greased * 6, STONE_TOP + 6], [-30, STONE_TOP - 6], [30, STONE_TOP - 6], [84 + greased * 6, STONE_TOP + 6], [0, STONE_TOP + 14]], { fill: col, w: 2.6 });
    if (act === 2) for (let i = 0; i < greased * 2; i++) { const x = (i % 2 ? 1 : -1) * (226 + Math.floor(i / 2) * 64); poly(c, [[x - 32, 16], [x - 32, -14], [x + 24, -14], [x + 24, 16]], { fill: col, w: 3 }); poly(c, [[x - 32, -14], [x - 22, -25], [x + 34, -25], [x + 24, -14]], { fill: C.pale, w: 2.6 }); poly(c, [[x + 24, 16], [x + 24, -14], [x + 34, -25], [x + 34, 5]], { fill: C.ochre, w: 2.6 }); }
  }
}

const ENGRAVED: Record<Act, string[]> = {
  1: ['PULL ME', 'HARDER', 'IS THAT IT?', 'NEARLY', 'ISH'],
  2: [
    'OH, IT’S YOU', 'THIS END UP', 'KEEP GOING', 'NOT YET', 'MADE IN SHEFFIELD', 'STILL SWORD', 'HAVE YOU TRIED PUSHING?', 'DO NOT BEND',
    'YOU ARE HERE', 'NEARLY', 'I LIED', 'LEFTY LOOSEY', 'SWORD CONTINUES BELOW', 'TELL MY WIFE', 'HALFWAY (EMOTIONALLY)', 'HAND WASH ONLY',
    'BLADE, CHAPTER II', 'WHO’S PAYING FOR THIS', 'SERIOUSLY, LET GO', 'NO REFUNDS', 'ADVERTISE HERE', 'MIND THE GAP', 'AS FEATURED IN LEGEND',
    'THIS BIT IS LOAD-BEARING', 'IF FOUND, RETURN TO LAKE', 'BIT RUSTY HERE, SORRY', 'ALMOST THE POINT', 'THERE IS NO POINT', 'OK, THERE IS A POINT',
  ],
};
export const PX_PER_INCH = 3.1;

export function blade(c: Ctx, act: Act, topY: number, bottomY: number, glow: number, heat: number, tip: boolean, viewTop: number) {
  const w = act === 1 ? 19 : 25;
  const y0 = Math.max(topY, viewTop - 60);
  if (y0 >= bottomY) return;
  const g = c.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, '#f7fbfa'); g.addColorStop(0.46, C.steel); g.addColorStop(0.54, C.steeldark); g.addColorStop(1, '#bac6c9');
  const end = tip ? bottomY - 54 : bottomY;
  c.beginPath();
  c.moveTo(-w, y0); c.lineTo(-w, end); if (tip) c.lineTo(0, bottomY); c.lineTo(w, end); c.lineTo(w, y0); c.closePath();
  c.fillStyle = g; c.fill();
  if (heat > 0.02) { const h = c.createLinearGradient(0, bottomY - 460, 0, bottomY); h.addColorStop(0, 'rgba(224,89,63,0)'); h.addColorStop(1, `rgba(236,110,40,${0.75 * heat})`); c.fillStyle = h; c.fill(); }
  if (glow > 0.02) { c.fillStyle = `rgba(150,214,235,${0.5 * glow})`; c.fill(); }
  c.strokeStyle = C.ink; c.lineWidth = 4.4; c.lineJoin = 'round'; c.stroke();
  c.font = `600 ${act === 1 ? 22 : 27}px ${BODY}`;
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#2f3b41';
  const list = ENGRAVED[act];
  let d = topY + 34;
  for (let i = 0; d < bottomY + 200; i++) {
    const text = list[i % list.length];
    const len = c.measureText(text).width;
    if (d + len > y0 && d < bottomY) {
      c.save();
      c.beginPath(); c.rect(-w, y0, w * 2, Math.max(0, end - 4 - y0)); c.clip();
      c.translate(1, d); c.rotate(Math.PI / 2); c.fillText(text, 0, 0);
      c.restore();
    }
    d += len + (act === 1 ? 34 : 90);
    if (act === 2) { const y = d - 45; if (y > y0 && y < end) star(c, 0, y, 9, '#2f3b41'); }
    if (i > 400) break;
  }
}

/** y is where the guard meets the blade. */
export function hilt(c: Ctx, act: Act, y: number) {
  c.save();
  c.translate(0, y);
  if (act === 1) {
    limb(c, [[0, -8], [0, -64]], 15, C.darkwood, 3.4);
    for (let i = 0; i < 5; i++) line(c, [[-8, -16 - i * 10], [8, -21 - i * 10]], 2.6, C.gold);
    shape(c, [[-58, -10], [-50, -17], [0, -13], [50, -17], [58, -10], [50, 5], [0, 2], [-50, 5]], { fill: C.gold, w: 3.8 });
    oval(c, 0, -76, 16, 15, { fill: C.gold, w: 3.8 }); dot(c, 0, -76, 6, C.red);
  } else {
    limb(c, [[0, -14], [0, -96]], 24, C.darkred, 4);
    for (let i = 0; i < 6; i++) line(c, [[-13, -24 - i * 13], [13, -31 - i * 13]], 3.6, C.gold);
    shape(c, [[-26, -20], [-60, -28], [-98, -14], [-112, -34], [-124, -8], [-104, 10], [-58, 6], [0, 13], [58, 6], [104, 10], [124, -8], [112, -34], [98, -14], [60, -28], [26, -20]], { fill: C.gold, w: 4.6 });
    oval(c, 0, -6, 17, 14, { fill: C.red, w: 4 }); dot(c, -5, -10, 4, C.white);
    dot(c, -78, -9, 6, C.blue); dot(c, 78, -9, 6, C.blue);
    oval(c, 0, -112, 25, 23, { fill: C.gold, w: 4.4 }); star(c, 0, -112, 15, C.red);
  }
  c.restore();
}

export function gantry(c: Ctx, fancy: boolean) {
  const col = fancy ? C.ochre : C.wood;
  for (const s of [-1, 1]) {
    limb(c, [[s * 236, 4], [s * 218, -470]], 15, col, 3.6);
    limb(c, [[s * 226, -372], [s * 140, -458]], 10, col, 3.2);
  }
  limb(c, [[-262, -466], [262, -466]], 17, col, 3.6);
  for (const s of [-1, 1]) { oval(c, s * 176, -440, 17, 17, { fill: C.steeldark, w: 3.6 }); dot(c, s * 176, -440, 5); }
}

export function rope(c: Ctx, a: Pt, b: Pt, tension: number, t: number, w = 6) {
  const sag = (1 - tension) * 40; const hum = tension > 0.4 ? Math.sin(t * 70) * tension * 1.6 : 0;
  const mid: Pt = [(a[0] + b[0]) / 2 + hum, (a[1] + b[1]) / 2 + sag];
  trace(c, [a, mid, b], false, true, 0, 0);
  c.lineCap = 'round'; c.strokeStyle = C.ink; c.lineWidth = w + 4; c.stroke();
  c.strokeStyle = C.tan; c.lineWidth = w; c.stroke();
  c.setLineDash([3, 8]); c.strokeStyle = C.darkwood; c.lineWidth = w * 0.55; c.stroke(); c.setLineDash([]);
}

export function pieStall(c: Ctx, x: number, y: number, level: number, t: number) {
  c.save(); c.translate(x, y);
  limb(c, [[-56, 0], [-56, -120]], 7, C.wood, 2.8); limb(c, [[56, 0], [56, -120]], 7, C.wood, 2.8);
  poly(c, [[-66, 0], [-66, -46], [66, -46], [66, 0]], { fill: C.wood, w: 3.4 });
  for (let i = 0; i < 6; i++) { const x0 = -72 + i * 24; shape(c, [[x0, -128], [x0 + 24, -128], [x0 + 24, -98], [x0 + 12, -88], [x0, -98]], { fill: i % 2 ? C.white : C.red, w: 2.8, smooth: false }); }
  c.fillStyle = C.vellum; poly(c, [[-40, -36], [40, -36], [40, -10], [-40, -10]], { fill: C.vellum, w: 2.6 });
  inkSmall(c, level > 1 ? 'PIES!' : 'PIES?', 0, -22, 21);
  for (let i = 0; i < level * 2 + 1; i++) {
    const px = -48 + i * (96 / (level * 2));
    shape(c, [[px - 15, -46], [px - 18, -55], [px, -66], [px + 18, -55], [px + 15, -46]], { fill: C.ochre, w: 2.6 });
    line(c, [[px - 3, -70 - ((t * 14 + i * 7) % 16)], [px + 3, -76 - ((t * 14 + i * 7) % 16)]], 2, 'rgba(43,26,20,.4)');
  }
  c.restore();
}
function inkSmall(c: Ctx, s: string, x: number, y: number, size: number) { c.font = `700 ${size}px ${BODY}`; c.fillStyle = C.ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); }

export function turnips(c: Ctx, x: number, y: number, n: number) {
  for (let i = 0; i < n; i++) {
    const px = x + (i % 3) * 25 - (Math.floor(i / 3) % 2) * -12; const py = y - 12 - Math.floor(i / 3) * 19;
    line(c, [[px, py - 11], [px - 8, py - 26]], 4, C.darkgreen); line(c, [[px, py - 11], [px + 6, py - 28]], 4, C.darkgreen);
    shape(c, [[px - 13, py - 4], [px, py - 13], [px + 13, py - 4], [px + 6, py + 9], [px, py + 15], [px - 6, py + 9]], { fill: C.white, w: 2.6 });
    shape(c, [[px - 12, py - 5], [px, py - 12], [px + 12, py - 5], [px, py - 1]], { fill: C.plum, w: 1.6 });
  }
}

export function kegs(c: Ctx, x: number, y: number, n: number, t: number) {
  for (let i = 0; i < n; i++) {
    const px = x + [0, 50, 25][i]; const py = y - (i === 2 ? 44 : 0); const hum = i === 2 ? Math.sin(t * 40) * 1.2 : 0;
    shape(c, [[px - 20 + hum, py], [px - 25 + hum, py - 22], [px - 20 + hum, py - 44], [px + 20 + hum, py - 44], [px + 25 + hum, py - 22], [px + 20 + hum, py]], { fill: i === 2 ? C.plum : C.wood, w: 3.2 });
    line(c, [[px - 23, py - 12], [px + 23, py - 12]], 4, C.steeldark); line(c, [[px - 23, py - 33], [px + 23, py - 33]], 4, C.steeldark);
    inkSmall(c, ['XX', 'XXX', '☠'][i], px + hum, py - 22, 16);
  }
}

export function royalBox(c: Ctx, x: number, y: number, level: number, t: number, wow: number) {
  c.save(); c.translate(x, y);
  poly(c, [[-124, 40], [-100, 0], [100, 0], [124, 40]], { fill: C.ochre, w: 3.4 });
  for (let i = 0; i < 8; i++) { const x0 = -118 + i * 29.5; poly(c, [[x0, -170], [x0 + 29.5, -170], [x0 + 29.5, -140], [x0 + 14.7, -126], [x0, -140]], { fill: i % 2 ? C.gold : C.red, w: 3 }); }
  limb(c, [[-112, 0], [-112, -146]], 7, C.gold, 2.8); limb(c, [[112, 0], [112, -146]], 7, C.gold, 2.8);
  if (level >= 3) king(c, 0, 4, t, wow);
  return () => {
    poly(c, [[-120, 4], [-120, -34], [120, -34], [120, 4]], { fill: C.red, w: 3.6 });
    for (let i = 0; i < 5; i++) star(c, -88 + i * 44, -15, 9, C.gold);
    c.restore();
  };
}

export function sunRays(c: Ctx, x: number, y: number, r: number, t: number, a: number, col: string) {
  c.save(); c.translate(x, y); c.rotate(t * 0.12); c.globalAlpha = a; c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < 16; i++) { const k = (i / 16) * TAU; c.moveTo(0, 0); c.lineTo(Math.cos(k) * r, Math.sin(k) * r); c.lineTo(Math.cos(k + 0.17) * r, Math.sin(k + 0.17) * r); c.closePath(); }
  c.fill(); c.restore();
}

/** What the hilt is currently poking, in feet. */
const SIGHTS: { ft: number; say: string }[] = [
  { ft: 13, say: 'a pigeon has moved in' }, { ft: 34, say: '“Do you MIND?”' }, { ft: 62, say: 'a cloud, unhappy about it' },
  { ft: 95, say: 'geese, rerouted' }, { ft: 135, say: '“You are in my light.”' }, { ft: 180, say: 'the Moon would like a word' },
  { ft: 235, say: '“...Is that a sword?”' }, { ft: 282, say: 'please stop' },
];
export function sightFor(ft: number) { let k = -1; SIGHTS.forEach((s, i) => { if (ft >= s.ft) k = i; }); return k; }
export const sightText = (i: number) => SIGHTS[i]?.say ?? '';

export function roundel(c: Ctx, x: number, y: number, r: number, kind: number, t: number, wobble: number) {
  c.save(); c.translate(x, y);
  oval(c, 0, 0, r + 12, r + 12, { fill: C.gold, w: 4 });
  for (let i = 0; i < 24; i++) dot(c, Math.cos((i / 24) * TAU) * (r + 6), Math.sin((i / 24) * TAU) * (r + 6), 2.2, C.darkred);
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = kind >= 5 ? C.deepblue : kind >= 2 ? '#9cc0cc' : '#cfe0da'; c.fill();
  c.save(); c.clip();
  if (kind === 1) { poly(c, [[20, 100], [20, -60], [100, -60], [100, 100]], { fill: C.pink, w: 3.4 }); shape(c, [[34, 40], [34, -20], [58, -44], [82, -20], [82, 40]], { fill: C.deepblue, w: 3 }); oval(c, 58, 4, 17, 18, { fill: C.skin, w: 2.8 }); for (let i = 0; i < 4; i++) oval(c, 44 + i * 9, -16, 6, 5, { fill: C.rose, w: 2 }); line(c, [[46, -4], [54, 0]], 3); line(c, [[70, -4], [62, 0]], 3); dot(c, 51, 4, 2.2); dot(c, 64, 4, 2.2); line(c, [[52, 14], [58, 11], [65, 14]], 2.6); }
  if (kind === 2) cloudFace(c, 34, 18, t, 0);
  if (kind === 3) for (let i = 0; i < 4; i++) { const gx = ((t * 26 + i * 46) % 200) - 100; const gy = -30 + i * 20 - Math.abs(gx - 0) * 0.12; shape(c, [[gx - 16, gy], [gx, gy - 6], [gx + 20, gy - 2], [gx, gy + 6]], { fill: C.white, w: 2.4 }); line(c, [[gx - 2, gy - 2], [gx - 6, gy - 16 * Math.sin(t * 12 + i)]], 3); }
  if (kind === 4) { oval(c, 48, -30, 30, 30, { fill: C.gold, w: 3 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.2; line(c, [[48 + Math.cos(a) * 34, -30 + Math.sin(a) * 34], [48 + Math.cos(a) * 44, -30 + Math.sin(a) * 44]], 4, C.red); } line(c, [[34, -40], [44, -36]], 3); line(c, [[64, -40], [54, -36]], 3); dot(c, 40, -31, 2.4); dot(c, 57, -31, 2.4); line(c, [[40, -16], [48, -20], [57, -16]], 2.8); }
  if (kind === 5) { shape(c, [[60, -50], [28, -34], [18, 4], [40, 36], [70, 40], [46, 14], [44, -18]], { fill: C.pale, w: 3.2 }); shape(c, [[22, -8], [6, 2], [22, 8]], { fill: C.pale, w: 2.6 }); oval(c, 32, -12, 5, 5, { fill: C.white, w: 2 }); dot(c, 30, -12, 2); line(c, [[24, -20], [38, -21]], 3); line(c, [[26, 18], [34, 16]], 2.6); }
  if (kind >= 6) { cloudFace(c, 30, 66, t, 1); shape(c, [[14, 20], [10, -22], [30, -46], [56, -44], [72, -18], [66, 20], [58, 56], [40, 70], [22, 54]], { fill: C.white, w: 3 }); oval(c, 40, -16, 19, 20, { fill: C.skin, w: 2.8 }); dot(c, 33, -18, 2.4); dot(c, 45, -18, 2.4); line(c, [[26, -28 + wobble], [36, -25]], 3.2, C.stonedark); line(c, [[44, -25], [54, -28 - wobble]], 3.2, C.stonedark); oval(c, 38, -4, 5, kind === 7 ? 7 : 4, { fill: C.darkred, w: 2 }); oval(c, 40, -56, 22, 6, { line: C.gold, w: 4 }); }
  c.save(); c.translate(-34 + wobble * 2, 46); c.rotate(wobble * 0.03); c.scale(0.62, 0.62);
  poly(c, [[-25, 0], [25, 0], [25, 120], [-25, 120]], { fill: C.steel, w: 4 }); hilt(c, 2, 0);
  if (kind === 0) { shape(c, [[-26, -140], [-6, -156], [16, -152], [30, -164], [34, -148], [10, -132], [-14, -132]], { fill: C.stone, w: 4 }); dot(c, 27, -157, 2.6); }
  c.restore(); c.restore();
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.strokeStyle = C.ink; c.lineWidth = 4; c.stroke();
  c.restore();
}
function cloudFace(c: Ctx, x: number, y: number, t: number, plain: number) {
  shape(c, [[x - 56, y + 10], [x - 50, y - 14], [x - 24, y - 20], [x - 8, y - 36], [x + 22, y - 30], [x + 36, y - 12], [x + 60, y - 6], [x + 58, y + 18], [x, y + 24]], { fill: C.white, w: 3.2 });
  if (plain) return;
  dot(c, x - 10, y - 6, 3); dot(c, x + 14, y - 6, 3); line(c, [[x - 18, y - 16], [x - 6, y - 12]], 3); line(c, [[x + 22, y - 16], [x + 10, y - 12]], 3); line(c, [[x - 6, y + 9], [x + 2, y + 5 + Math.sin(t * 3)], [x + 11, y + 9]], 2.8);
}

export interface Border { el: HTMLCanvasElement; m: number }
export function buildBorder(w: number, h: number, dpr: number, act: Act): Border {
  const m = clamp(Math.min(w, h) * 0.042, 22, 40);
  const el = layer(w, h, dpr, (c) => {
    c.fillStyle = C.parchment;
    c.beginPath(); c.rect(0, 0, w, h); c.rect(m, m, w - 2 * m, h - 2 * m); c.fill('evenodd');
    for (let i = 0; i < 260; i++) { c.globalAlpha = 0.09; dot(c, hash(i) * w, hash(i + 900) * h, 6 + hash(i + 40) * 26, C.tan); }
    c.globalAlpha = 1;
    c.clearRect(m, m, w - 2 * m, h - 2 * m);
    const bar = (x0: number, y0: number, x1: number, y1: number, col: string, k: number) => { c.strokeStyle = C.ink; c.lineWidth = k + 3; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = col; c.lineWidth = k; c.stroke(); };
    const e = m - 3;
    c.lineCap = 'square';
    for (const [a, b, x, y] of [[e, e, w - e, e], [e, h - e, w - e, h - e], [e, e, e, h - e], [w - e, e, w - e, h - e]]) bar(a, b, x, y, C.gold, 4);
    // vine
    const run = (len: number, place: (d: number, off: number) => Pt, seed: number) => {
      const pts: Pt[] = [];
      for (let d = 0; d <= len; d += 34) pts.push(place(d, Math.sin(d * 0.045 + seed) * m * 0.17));
      shape(c, pts, { closed: false, w: 2.6, line: C.darkgreen, wob: 0 });
      for (let d = 20, i = 0; d < len - 12; d += 30, i++) {
        const side = i % 2 ? 1 : -1; const p = place(d, side * m * 0.24); const q = place(d + 5, side * m * 0.1);
        const col = [C.red, C.blue, C.green, C.gold][Math.floor(hash(seed * 9 + i) * 4)];
        if (i % 5 === 3) { dot(c, p[0], p[1], m * 0.13, C.ink); dot(c, p[0], p[1], m * 0.09, C.gold); } else {
          c.save(); c.translate(p[0], p[1]); c.rotate(Math.atan2(p[1] - q[1], p[0] - q[0]));
          shape(c, [[-m * 0.16, 0], [0, -m * 0.12], [m * 0.19, 0], [0, m * 0.12]], { fill: col, w: 1.7, wob: 0 }); c.restore();
        }
      }
    };
    const mid = m * 0.42;
    run(w, (d, o) => [d, mid + o], 1); run(w, (d, o) => [d, h - mid + o], 2);
    run(h, (d, o) => [mid + o, d], 3); run(h, (d, o) => [w - mid + o, d], 4);
    for (const [x, y] of [[m * 0.7, m * 0.7], [w - m * 0.7, m * 0.7], [m * 0.7, h - m * 0.7], [w - m * 0.7, h - m * 0.7]]) {
      poly(c, [[x - m * 0.6, y - m * 0.6], [x + m * 0.6, y - m * 0.6], [x + m * 0.6, y + m * 0.6], [x - m * 0.6, y + m * 0.6]], { fill: act === 1 ? C.red : C.blue, w: 3 });
      star(c, x, y, m * 0.5, C.gold); dot(c, x, y, m * 0.12, C.white);
    }
  });
  return { el, m };
}

export function snailKnight(c: Ctx, x: number, y: number, s: number, t: number) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shape(c, [[-34, 0], [-20, -8], [20, -8], [34, -26], [42, -24], [38, -4], [20, 0]], { fill: C.ochre, w: 3 });
  line(c, [[36, -26], [34, -40]], 3); line(c, [[41, -25], [46, -38]], 3); dot(c, 34, -41, 3); dot(c, 46, -39, 3);
  oval(c, -4, -22, 21, 19, { fill: C.rose, w: 3 }); oval(c, -4, -21, 12, 11, { w: 2.6 }); oval(c, -4, -20, 4, 4, { w: 2.4 });
  shape(c, [[-12, -40], [-10, -58], [6, -58], [8, -40]], { fill: C.blue, w: 2.8 }); oval(c, -2, -66, 9, 9, { fill: C.steel, w: 2.8 }); line(c, [[0, -67], [8, -67]], 3);
  line(c, [[4, -50], [58, -54 + Math.sin(t * 4) * 3]], 4.4, C.wood);
  c.restore();
}

export function titleCard(c: Ctx, x: number, y: number, size: number, a: number) {
  if (a <= 0) return;
  c.save(); c.globalAlpha = clamp(a);
  c.translate(x, y - (1 - clamp(a)) * 40);
  inkText(c, 'Pull the Sword', 0, 0, size, C.pale, size * 0.16);
  c.restore();
}

export { lerp };

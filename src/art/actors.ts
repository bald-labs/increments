import { C, TAU, clamp, dot, hash, lerp, limb, line, oval, poly, shape, type Ctx, type Pt } from './ink';

export interface WatPose {
  strain: number;      // 0..1 how hard he is heaving
  yank: number;        // 1 at the moment of the pull, decays
  slump: number;       // 1 = flat on his back
  hurt: number;        // 1 = spine just went
  look: number;        // -1..1
  t: number;
  cheeky: number;      // turnip level
  handY: number;
  joy: number;
}

export const WAT_HEAD = { x: -112, y: -276 };

export function wat(c: Ctx, p: WatPose) {
  if (p.slump > 0.02) return watDown(c, p);
  const s = p.strain;
  const shake = s > 0.35 ? (hash(Math.floor(p.t * 40)) - 0.5) * s * 5 : 0;
  const breathe = Math.sin(p.t * 3) * 1.6;
  const squat = s * 26 - p.yank * 26;
  const lean = s * 22 - p.yank * 14;
  const hip: Pt = [-92 - lean * 0.5 + shake * 0.4, -172 + squat];
  const neck: Pt = [-92 - lean * 1.05 + shake, -226 + squat * 1.15 + breathe * 0.5 + p.hurt * 14];
  const head: Pt = [neck[0] - 14 - lean * 0.25 + p.hurt * 34, neck[1] - 34 + breathe - p.yank * 8 + p.hurt * 14];
  const hands: Pt = [-2, p.handY - p.yank * 34];

  const leg = (fx: number, fy: number, col: string, side: number) => {
    const knee: Pt = [lerp(hip[0], fx, 0.5) + side * (12 + s * 24), lerp(hip[1], fy, 0.52)];
    limb(c, [[hip[0] + side * 7, hip[1]], knee, [fx, fy - 5]], 11, col, 2.6, 3 + side);
    shape(c, [[fx - 8, fy - 9], [fx + 6, fy - 10], [fx + 26, fy - 8], [fx + 34, fy - 16 - p.yank * 9], [fx + 27, fy + 1], [fx - 8, fy + 2]], { fill: C.darkwood, w: 2.6 });
  };
  leg(-136, -106, C.blue, -1);
  leg(-66, -112, C.red, 1);

  // back arm
  const elbowB: Pt = [lerp(neck[0], hands[0], 0.5) - 2, lerp(neck[1], hands[1], 0.5) + 30 - s * 26 + p.yank * 6];
  limb(c, [[neck[0] + 8, neck[1] + 12], elbowB, [hands[0], hands[1] + 15]], 9, C.ochre, 2.6, 7);

  const belly = 17 + p.cheeky * 2.5;
  shape(c, [
    [neck[0] - 13, neck[1] + 3], [neck[0] + 14, neck[1] + 3],
    [hip[0] + belly + 2, hip[1] - 16], [hip[0] + belly + 6, hip[1] + 15], [hip[0] + 4, hip[1] + 21], [hip[0] - belly - 3, hip[1] + 14], [hip[0] - 18, hip[1] - 18],
  ], { fill: C.ochre, w: 3.2, seed: 11 });
  line(c, [[hip[0] - 18, hip[1] - 3], [hip[0], hip[1] + 2], [hip[0] + belly + 3, hip[1] - 3]], 5, C.darkwood);
  poly(c, [[hip[0] - 9, hip[1] - 28], [hip[0] + 5, hip[1] - 30], [hip[0] + 6, hip[1] - 17], [hip[0] - 8, hip[1] - 15]], { fill: C.green, w: 1.8 });

  watHead(c, head[0], head[1], p);

  const elbowF: Pt = [lerp(neck[0], hands[0], 0.48), lerp(neck[1], hands[1], 0.5) + 36 - s * 34 + p.yank * 4];
  limb(c, [[neck[0] + 2, neck[1] + 14], elbowF, hands], 10, C.ochre, 2.8, 9);
  for (const dy of [15, 0]) {
    oval(c, hands[0] + 2, hands[1] + dy, 12, 8.5, { fill: C.skin, w: 2.6 });
    line(c, [[hands[0] + 2, hands[1] + dy - 6], [hands[0] + 4, hands[1] + dy + 5]], 1.6);
  }

  if (s > 0.55) {
    for (let i = 0; i < 3; i++) {
      const k = (p.t * 1.9 + i / 3) % 1;
      const x = head[0] - 40 - k * 24 - i * 6; const y = head[1] - 18 + i * 12 + k * k * 34;
      shape(c, [[x, y - 6], [x + 4, y + 2], [x, y + 6], [x - 4, y + 2]], { fill: '#bfe0ea', w: 1.6, wob: 0 });
    }
  }
}

function watHead(c: Ctx, x: number, y: number, p: WatPose) {
  const s = p.strain;
  c.save();
  c.translate(x, y);
  c.rotate(-s * 0.14 + p.yank * 0.12 + p.hurt * 0.5);
  c.scale(1 + s * 0.1 - p.yank * 0.08, 1 - s * 0.07 + p.yank * 0.13);
  const f = clamp((s - 0.3) / 0.7);
  const skin = mix(C.skin, C.flush, f * 0.9);
  const cheek = s * 9 + p.cheeky * 1.2;
  // linen coif
  shape(c, [[-33, 6], [-36, -18], [-20, -40], [6, -44], [28, -34], [34, -14], [30, 8], [8, 30], [-18, 28]], { fill: C.white, w: 3.2, seed: 2 });
  shape(c, [
    [-19, -20], [4, -26], [26, -18], [31, 0], [27 + cheek * 0.7, 14], [18, 28], [0, 33], [-15, 26], [-23 - cheek, 12], [-22, -4],
  ], { fill: skin, w: 2.8, seed: 5 });
  line(c, [[-18, -21], [-10, -14], [-4, -22], [4, -14], [11, -23], [17, -15], [24, -19]], 3.4, C.wood);
  // coif strings
  line(c, [[-12, 30], [-6, 40], [-14, 46]], 2.2);
  line(c, [[-4, 33], [2, 42], [7, 47]], 2.2);
  shape(c, [[-24, -2], [-31, -6], [-32, 6], [-24, 8]], { fill: skin, w: 2.4 });

  // eyes
  const wide = p.yank * 3.4 + p.hurt * 3 + p.joy * 0.6;
  for (const [ex, r] of [[2, 8.2], [21, 7.2]] as const) {
    if (s > 0.62 && p.yank < 0.2) {
      line(c, [[ex - 7, -8], [ex, -3], [ex - 7, 2]].map(([a, b]) => [ex === 2 ? a : 2 * ex - a, b] as Pt), 3, C.ink, false);
    } else {
      oval(c, ex, -4, r + wide * 0.7, r + 1 + wide, { fill: C.white, w: 2.4, wob: 0.3 });
      dot(c, ex + p.look * 3.6 + 1.5, -3 + (p.yank > 0.3 ? -3 : 0), p.hurt > 0.4 || p.yank > 0.5 ? 1.8 : 3.2);
      if (p.hurt < 0.4 && p.yank < 0.4) line(c, [[ex - r, -8], [ex, -11 + s * 5], [ex + r, -8]], 3.2, C.ink);
    }
  }
  line(c, [[-6, -17 + s * 7 - wide * 2], [6, -18 + s * 11 - wide * 2]], 3.4, C.wood);
  line(c, [[16, -17 + s * 11 - wide * 2], [28, -15 + s * 6 - wide * 2]], 3.4, C.wood);
  // that nose
  shape(c, [[10, -4], [16, -3], [27, 9], [31, 15], [24, 19], [13, 15]], { fill: mix(skin, C.flush, 0.35), w: 2.6 });
  // mouth
  if (p.yank > 0.25 || p.hurt > 0.3 || p.joy > 0.5) {
    oval(c, 9, 25, 9, 5 + p.yank * 6 + p.hurt * 5 + p.joy * 2, { fill: C.darkred, w: 2.4 });
    poly(c, [[5, 20], [9, 20], [9, 24], [5, 24]], { fill: C.white, w: 1.2 });
  } else if (s > 0.2) {
    poly(c, [[-2, 21], [18, 20], [19, 27], [-1, 28]], { fill: C.white, w: 2.2 });
    line(c, [[4, 21], [4, 27]], 1.6); line(c, [[11, 21], [11, 27]], 1.6);
  } else {
    line(c, [[0, 24], [8, 26], [17, 22]], 2.6);
  }
  if (f > 0.1) {
    c.globalAlpha = f * 0.5; dot(c, -8, 12, 7, C.red); c.globalAlpha = 1;
    line(c, [[-14, -30], [-10, -27], [-13, -23], [-8, -20]], 2, C.darkred);
  }
  c.restore();
}

function watDown(c: Ctx, p: WatPose) {
  const k = p.slump;
  c.save();
  c.translate(-124, -112);
  c.rotate(-0.06);
  limb(c, [[18, -12], [52, -12 - 26 * k], [70, -2]], 11, C.red, 2.6);
  limb(c, [[14, -10], [40, -30], [64, -40 - Math.sin(p.t * 6) * 5]], 11, C.blue, 2.6);
  shape(c, [[56, -46], [70, -58], [80, -50], [68, -36]], { fill: C.darkwood, w: 2.6 });
  shape(c, [[62, -10], [70, -24], [82, -20], [74, 2], [62, 2]], { fill: C.darkwood, w: 2.6 });
  shape(c, [[-34, -22], [0, -30 - Math.sin(p.t * 4) * 2], [24, -22], [26, 0], [-32, 1]], { fill: C.ochre, w: 3.2 });
  limb(c, [[-26, -14], [-46, 6], [-40, 30]], 10, C.ochre, 2.6);
  oval(c, -40, 36, 9, 8, { fill: C.skin, w: 2.4 });
  c.save();
  c.translate(-56, -20); c.rotate(-1.35);
  watHead(c, 0, 0, { ...p, slump: 0, strain: 0, hurt: 0.45, yank: 0, joy: 0 });
  c.restore();
  // little birds
  for (let i = 0; i < 3; i++) {
    const a = p.t * 3 + (i * TAU) / 3;
    const x = -74 + Math.cos(a) * 34; const y = -66 + Math.sin(a) * 9;
    shape(c, [[x - 7, y], [x, y - 5], [x + 8, y - 1], [x, y + 5]], { fill: i ? C.gold : C.red, w: 1.8 });
    line(c, [[x - 2, y - 2], [x - 5, y - 10 - Math.sin(p.t * 22 + i) * 4], [x + 3, y - 3]], 1.8);
  }
  c.restore();
}

export function mix(a: string, b: string, t: number): string {
  const f = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const k = clamp(t);
  if (a[0] !== '#' || b[0] !== '#') return a;
  return `#${[0, 1, 2].map((i) => Math.round(lerp(f(a, i), f(b, i), k)).toString(16).padStart(2, '0')).join('')}`;
}

/** Facing left, hauling a rope that comes from upper left. */
export function bors(c: Ctx, x: number, y: number, pull: number, t: number, knight: boolean, tug: number): Pt {
  const lean = 0.12 + pull * 0.24 + tug * 0.2;
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  const st = Math.sin(t * 9) * pull * 3;
  limb(c, [[-14, -62], [-26, -34], [-30, -3]], 17, knight ? C.steel : C.darkgreen, 3);
  limb(c, [[16, -62], [22 + st, -32], [20, -3]], 17, knight ? C.steel : C.darkgreen, 3);
  shape(c, [[-46, -10], [-28, -12], [-20, 2], [-48, 2]], { fill: C.darkwood, w: 3 });
  shape(c, [[4, -10], [24, -12], [30, 2], [2, 2]], { fill: C.darkwood, w: 3 });
  const tunic: Pt[] = [[-46, -134], [0, -146], [44, -132], [46, -92], [32, -54], [-30, -54], [-48, -92]];
  shape(c, tunic, { fill: knight ? C.steel : C.red, w: 3.6 });
  if (knight) {
    poly(c, [[-24, -132], [24, -132], [26, -54], [-24, -54]], { fill: C.red, w: 3 });
    oval(c, 0, -96, 13, 10, { fill: C.gold, w: 2.4 }); line(c, [[-10, -84], [-6, -72]], 3); line(c, [[8, -84], [6, -72]], 3);
  } else {
    line(c, [[-38, -66], [0, -60], [38, -66]], 7, C.darkwood);
    line(c, [[-10, -128], [-4, -116], [6, -128]], 2.4);
  }
  // tiny head: all shoulder
  const skin = mix(C.skin2, C.flush, pull * 0.5);
  shape(c, [[-18, -142], [-20, -164], [-8, -176], [12, -174], [18, -158], [14, -140]], { fill: skin, w: 3 });
  if (knight) {
    shape(c, [[-20, -158], [-18, -178], [0, -186], [18, -176], [20, -158]], { fill: C.steel, w: 3 });
    line(c, [[0, -186], [10, -206], [24, -200], [18, -190]], 5, C.red);
  } else shape(c, [[-20, -164], [-14, -180], [6, -183], [19, -170], [16, -162], [0, -168]], { fill: C.darkwood, w: 2.6 });
  dot(c, -12, -156, 2.4); dot(c, -1, -156, 2.4);
  line(c, [[-17, -163 + pull * 2], [4, -161]], 3.6);
  shape(c, [[-10, -156], [-22, -148], [-9, -146]], { fill: skin, w: 2.2 });
  line(c, [[-13, -141], [-4, -143 + pull * 2], [2, -140]], 2.6);
  const hand: Pt = [-52 + pull * 10, -122];
  limb(c, [[36, -126], [22, -96], [hand[0] + 18, hand[1] + 14]], 19, knight ? C.steel : skin, 3);
  limb(c, [[-38, -124], [-64, -104], hand], 19, knight ? C.steel : skin, 3);
  oval(c, hand[0], hand[1], 12, 11, { fill: skin, w: 3 });
  oval(c, hand[0] + 20, hand[1] + 13, 12, 11, { fill: skin, w: 3 });
  c.restore();
  const co = Math.cos(lean); const si = Math.sin(lean);
  return [x + hand[0] * co - hand[1] * si, y + hand[0] * si + hand[1] * co];
}

export function mum(c: Ctx, x: number, y: number, pull: number, t: number) {
  c.save();
  c.translate(x, y); c.rotate(0.1 + pull * 0.26);
  shape(c, [[-30, -2], [-28, -60], [-16, -104], [16, -104], [30, -60], [38, -2]], { fill: C.blue, w: 3.4 });
  shape(c, [[-24, -10], [-22, -58], [-4, -70], [4, -10]], { fill: C.white, w: 2.6 });
  shape(c, [[-20, -100], [-24, -124], [-8, -142], [14, -138], [24, -116], [16, -98]], { fill: C.white, w: 3 });
  shape(c, [[-18, -104], [-19, -122], [-4, -128], [8, -120], [6, -104], [-6, -98]], { fill: mix(C.skin, C.flush, pull * 0.6), w: 2.6 });
  dot(c, -12, -116, 2.2); dot(c, -1, -116, 2.2);
  line(c, [[-17, -124], [-9, -120]], 3); line(c, [[-4, -120], [5, -124]], 3);
  line(c, [[-12, -105], [-6, -108], [1, -105]], 2.6);
  limb(c, [[-6, -92], [-30, -84 + Math.sin(t * 8) * pull * 2], [-46, -88]], 12, C.blue, 2.8);
  oval(c, -48, -88, 9, 8, { fill: C.skin, w: 2.6 });
  c.restore();
}

/** Ox walking right, rope from its yoke back to the left. */
export function ox(c: Ctx, x: number, y: number, pull: number, t: number, i: number, scale = 1): Pt {
  c.save();
  c.translate(x, y); c.scale(scale, scale); c.rotate(-pull * 0.05);
  const col = [C.wood, C.pink, C.white, C.darkwood][i % 4];
  const step = Math.sin(t * 6 + i * 2) * (2 + pull * 9);
  for (const [lx, k] of [[-46, 1], [-30, -1], [30, -1], [46, 1]] as const) {
    limb(c, [[lx, -44], [lx - pull * 8, -22], [lx + step * k - pull * 6, -4]], 13, col, 3);
    line(c, [[lx + step * k - pull * 6 - 7, -1], [lx + step * k - pull * 6 + 8, -1]], 6);
  }
  shape(c, [[-64, -86], [-20, -94], [30, -98], [58, -84], [56, -48], [20, -36], [-30, -36], [-62, -48]], { fill: col, w: 3.6 });
  oval(c, -20, -70, 17, 11, { fill: i % 2 ? C.darkwood : C.white, line: null });
  oval(c, 22, -58, 11, 8, { fill: i % 2 ? C.darkwood : C.white, line: null });
  line(c, [[-64, -78], [-80, -66 + Math.sin(t * 5 + i) * 6], [-78, -42]], 4);
  const hy = -86 + pull * 14 + Math.sin(t * 2 + i) * 2;
  shape(c, [[48, hy - 22], [72, hy - 26], [96, hy - 6], [98, hy + 12], [80, hy + 18], [54, hy + 8]], { fill: col, w: 3.4 });
  shape(c, [[84, hy - 6], [102, hy - 2], [102, hy + 14], [84, hy + 16]], { fill: C.pink, w: 2.8 });
  dot(c, 96, hy + 3, 2); dot(c, 96, hy + 9, 2);
  line(c, [[56, hy - 22], [48, hy - 42], [62, hy - 50]], 6, C.ink); line(c, [[56, hy - 22], [49, hy - 41], [61, hy - 48]], 3, C.vellum);
  line(c, [[72, hy - 25], [80, hy - 44], [70, hy - 54]], 6, C.ink); line(c, [[72, hy - 25], [79, hy - 43], [71, hy - 52]], 3, C.vellum);
  oval(c, 74, hy - 10, 6.5, 6.5, { fill: C.white, w: 2.2 }); dot(c, 76 + pull * 2, hy - 9, 2.6);
  line(c, [[67, hy - 19], [81, hy - 16]], 3);
  poly(c, [[38, -106], [50, -108], [50, -42], [38, -40]], { fill: C.ochre, w: 3 });
  c.restore();
  return [x + 40 * scale, y - 92 * scale];
}

export function wizard(c: Ctx, x: number, y: number, charge: number, casting: number, t: number, level: number, licensed: boolean): Pt {
  const bob = Math.sin(t * 2) * 2 - casting * 14;
  c.save();
  c.translate(x, y);
  // bucket, not plinth
  poly(c, [[-24, 0], [-28, -26], [28, -26], [24, 0]], { fill: C.wood, w: 3 });
  line(c, [[-27, -18], [27, -18]], 3, C.steeldark);
  c.translate(0, -26 + bob);
  const robe = licensed ? C.blue : C.plum;
  shape(c, [[-30, 0], [-26, -50], [-16, -88], [16, -88], [28, -48], [34, 2], [16, -4], [4, 3], [-12, -4]], { fill: robe, w: 3.4 });
  for (const [sx, sy] of [[-12, -24], [12, -40], [4, -14], [-8, -60]]) star(c, sx, sy, 4.6, C.gold);
  if (licensed) { poly(c, [[14, -72], [36, -70], [34, -54], [13, -56]], { fill: C.vellum, w: 2 }); line(c, [[18, -66], [31, -65]], 1.5); line(c, [[18, -61], [28, -60]], 1.5); }
  oval(c, 0, -102, 19, 18, { fill: C.skin, w: 3 });
  dot(c, 1, -104, 2.4); dot(c, 13, -104, 2.4);
  oval(c, 1, -104, 6, 6, { w: 2 }); oval(c, 13, -104, 6, 6, { w: 2 });
  shape(c, [[-17, -96], [-20, -70], [-8, -44], [2, -34], [10, -50], [20, -72], [18, -94], [8, -90], [2, -92]], { fill: C.white, w: 2.8 });
  shape(c, [[6, -101], [20, -94], [7, -92]], { fill: C.rose, w: 2.2 });
  const h = 54 + level * 34;
  const wob = Math.sin(t * 2.4) * (3 + level * 5);
  shape(c, [[-20, -112], [-10, -112 - h * 0.5], [wob * 0.5, -112 - h * 0.85], [12 + wob, -114 - h], [16 + wob * 0.4, -112 - h * 0.6], [22, -113]], { fill: robe, w: 3.4 });
  for (let i = 0; i < level + 1; i++) star(c, 2 + wob * (i / (level + 1)) * 0.5, -124 - i * (h / (level + 1.6)), 5, C.gold);
  shape(c, [[-36, -110], [0, -118], [38, -111], [2, -106]], { fill: robe, w: 3 });
  if (level >= 4) shape(c, [[4 + wob, -112 - h], [12 + wob, -140 - h], [22 + wob, -113 - h]], { fill: C.red, w: 2.6 });
  // staff arm points at the blade
  const tip: Pt = [62, -108 - casting * 26 - charge * 14];
  limb(c, [[12, -78], [34, -70], [46, -84 - casting * 16]], 12, robe, 2.8);
  line(c, [[34, -30], tip], 7, C.ink); line(c, [[34, -30], tip], 4, C.wood);
  oval(c, 46, -82 - casting * 16, 8, 7, { fill: C.skin, w: 2.4 });
  const glow = Math.max(charge, casting);
  oval(c, tip[0], tip[1] - 6, 8 + glow * 6, 8 + glow * 6, { fill: glow > 0.95 ? C.pale : C.sky, w: 2.8 });
  if (glow > 0.3) for (let i = 0; i < 5; i++) { const a = t * 3 + i * 1.26; star(c, tip[0] + Math.cos(a) * (18 + glow * 10), tip[1] - 6 + Math.sin(a) * (18 + glow * 10), 3 + glow * 3, C.gold); }
  c.restore();
  return [x + tip[0], y - 26 + bob + tip[1] - 6];
}

export function star(c: Ctx, x: number, y: number, r: number, col: string) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const k = i % 2 ? r * 0.38 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); }
  c.closePath(); c.fillStyle = col; c.fill();
}

/** arm: 0 cocked, 1 flung. Returns the sling end so the rope can follow. */
export function trebuchet(c: Ctx, x: number, y: number, arm: number, load: number, level: number, t: number, cowGone: boolean): Pt {
  const k = 0.84 + level * 0.06;
  c.save();
  c.translate(x, y); c.scale(k, k);
  for (const wx of [-62, 62]) { oval(c, wx, -16, 18, 18, { fill: C.wood, w: 3.4 }); line(c, [[wx - 14, -16], [wx + 14, -16]], 3); line(c, [[wx, -30], [wx, -2]], 3); }
  const beam = (a: Pt, b: Pt, w = 11) => { limb(c, [a, b], w, C.wood, 3); };
  beam([-84, -30], [84, -30]);
  beam([-52, -32], [0, -168]); beam([52, -32], [0, -168]);
  beam([-32, -84], [32, -84], 8);
  // long arm on the left when cocked, swings up over to the right
  const a = lerp(2.55, 5.45, arm) + Math.sin(t * 20) * 0.012 * load;
  const L = 172; const S = 62;
  const tip: Pt = [Math.cos(a) * L, -168 - Math.sin(-a) * L * 1];
  const butt: Pt = [-Math.cos(a) * S, -168 + Math.sin(-a) * S];
  limb(c, [butt, tip], 12, C.ochre, 3.2);
  poly(c, [[butt[0] - 27, butt[1]], [butt[0] + 27, butt[1]], [butt[0] + 21, butt[1] + 46], [butt[0] - 21, butt[1] + 46]], { fill: C.stone, w: 3.4 });
  for (let i = 0; i < 4; i++) dot(c, butt[0] - 12 + i * 8, butt[1] + 14 + (i % 2) * 14, 3, C.stonedark);
  oval(c, 0, -168, 8, 8, { fill: C.steel, w: 3 });
  if (level >= 3) { c.save(); c.translate(60, -168); c.scale(0.34, 0.34); beam([-52, -32], [0, -168], 18); beam([52, -32], [0, -168], 18); beam([-80, -30], [80, -30], 18); beam([-120, -90], [60, -220], 18); c.restore(); }
  poly(c, [[0, -196], [0, -214], [34 + Math.sin(t * 4) * 4, -207]], { fill: load >= 1 ? C.gold : C.red, w: 2.6 });
  if (!cowGone) cow(c, tip[0], tip[1] + 14, load >= 1 ? 0.1 + Math.sin(t * 12) * 0.08 : 0, 0.62);
  c.restore();
  return [x + tip[0] * k, y + tip[1] * k];
}

export function cow(c: Ctx, x: number, y: number, rot: number, s: number) {
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(s, s);
  for (const lx of [-24, -12, 14, 26]) line(c, [[lx, 10], [lx + 2, 34]], 7);
  shape(c, [[-38, -14], [0, -20], [34, -16], [38, 10], [0, 18], [-36, 12]], { fill: C.white, w: 4 });
  oval(c, -14, -4, 11, 8, { fill: C.ink, line: null }); oval(c, 16, 4, 8, 6, { fill: C.ink, line: null });
  shape(c, [[30, -28], [52, -30], [62, -14], [54, -4], [34, -8]], { fill: C.white, w: 4 });
  shape(c, [[52, -20], [64, -16], [62, -4], [52, -4]], { fill: C.pink, w: 3 });
  oval(c, 45, -20, 6, 7, { fill: C.white, w: 2.6 }); dot(c, 46, -20, 2.4);
  line(c, [[34, -28], [28, -40]], 4.5); line(c, [[46, -31], [48, -42]], 4.5);
  c.restore();
}

/** Hovers, tied by the middle. Looks extremely unsure about it. */
export function dragon(c: Ctx, x: number, y: number, t: number, level: number, fire: number, effort: number, scale = 1): Pt {
  const flap = Math.sin(t * (5 + effort * 6));
  c.save();
  c.translate(x, y + flap * -9); c.scale(scale, scale);
  const g = C.green; const belly = C.pale;
  const wing = (side: number) => {
    const u = flap * 46;
    shape(c, [[side * 14, -26], [side * 60, -86 - u], [side * 142, -84 - u * 1.3], [side * 126, -44 - u * 0.7], [side * 100, -50 - u * 0.5], [side * 88, -14 - u * 0.2], [side * 62, -26], [side * 44, 8]], { fill: side < 0 ? C.rose : C.red, w: 3.6, smooth: false });
    line(c, [[side * 60, -86 - u], [side * 88, -14 - u * 0.2]], 2.6); line(c, [[side * 60, -86 - u], [side * 126, -44 - u * 0.7]], 2.6);
  };
  wing(1);
  // tail with a very small point
  limb(c, [[34, 26], [84, 46], [112, 20], [132, 42 + Math.sin(t * 4) * 10]], 13, g, 3.2);
  shape(c, [[126, 34 + Math.sin(t * 4) * 10], [154, 40 + Math.sin(t * 4) * 10], [132, 58 + Math.sin(t * 4) * 10]], { fill: C.red, w: 3 });
  shape(c, [[-44, -20], [-14, -44], [30, -38], [54, 0], [40, 36], [4, 50], [-34, 34], [-52, 6]], { fill: g, w: 3.8 });
  shape(c, [[-46, -8], [-24, -18], [-8, 10], [-6, 40], [-30, 32], [-48, 10]], { fill: belly, w: 2.6 });
  for (let i = 0; i < 3; i++) line(c, [[-46 + i * 5, 2 + i * 11], [-10, 4 + i * 11]], 1.8);
  wing(-1);
  for (const lx of [-20, 22]) { limb(c, [[lx, 38], [lx + 4, 60], [lx - 5, 72 + Math.sin(t * 7 + lx) * 5]], 11, g, 3); }
  // neck and head
  const hx = -92; const hy = -46 + Math.sin(t * 2.2) * 5;
  limb(c, [[-34, -14], [-62, -14], [-74, -38], [hx + 14, hy]], 20, g, 3.4);
  for (let i = 0; i < 3; i++) poly(c, [[-14 + i * 18, -42], [-6 + i * 18, -58], [2 + i * 18, -41]], { fill: C.gold, w: 2.4 });
  c.save();
  c.translate(hx, hy); c.rotate(-0.1 + Math.sin(t * 1.3) * 0.14 + fire * 0.2);
  shape(c, [[24, -20], [6, -30], [-20, -20], [-54, -10], [-60, 4], [-44, 12], [-10, 12], [20, 16]], { fill: g, w: 3.6 });
  if (fire > 0.05) shape(c, [[-56, 6], [-20, 12], [-30, 30], [-54, 24]], { fill: C.darkred, w: 3 });
  else line(c, [[-56, 5], [-40, 3], [-26, 7], [-10, 3]], 2.8);
  poly(c, [[-46, 6], [-42, 14], [-38, 6]], { fill: C.white, w: 1.8 });
  dot(c, -52, -5, 2.4); dot(c, -46, -8, 2.4);
  // cross-eyed
  oval(c, -8, -24, 11, 12, { fill: C.white, w: 2.8 }); oval(c, 12, -25, 10, 11, { fill: C.white, w: 2.8 });
  dot(c, -3 + Math.sin(t * 1.7) * 2, -22, 3.4); dot(c, 6 - Math.sin(t * 1.7) * 2, -23, 3.4);
  line(c, [[18, -34], [30, -52]], 6); line(c, [[2, -36], [6, -54]], 6);
  shape(c, [[24, -18], [40, -26], [36, -8]], { fill: C.rose, w: 2.4 });
  if (level >= 3) { shape(c, [[-26, 14], [0, 20], [24, 14], [16, 30], [-14, 32]], { fill: C.white, w: 2.4 }); }
  c.restore();
  if (fire <= 0.05 && Math.sin(t * 0.9) > -0.2) {
    c.save(); c.translate(hx + 6, hy - 66 + Math.sin(t * 3) * 3); c.rotate(Math.sin(t * 2) * 0.2);
    c.font = '800 38px "Grenze Gotisch", serif'; c.textAlign = 'center'; c.lineJoin = 'round';
    c.strokeStyle = C.ink; c.lineWidth = 7; c.strokeText('?', 0, 0); c.fillStyle = C.pale; c.fillText('?', 0, 0);
    c.restore();
  }
  if (level >= 2) { oval(c, -30, 22, 9, 9, { fill: C.gold, w: 2.4 }); line(c, [[-34, 20], [-26, 20]], 1.8); line(c, [[-30, 16], [-30, 28]], 1.8); }
  c.restore();
  return [x + (hx - 58) * scale, y + (hy + 10 - flap * 9) * scale];
}

export function goose(c: Ctx, x: number, y: number, t: number, honk: number, holy: boolean, greased: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.sin(t * 5) * 0.03);
  line(c, [[-6, -14], [-7, 0], [-14, 1]], 3.6, C.ochre); line(c, [[6, -14], [6, 0], [-1, 1]], 3.6, C.ochre);
  shape(c, [[-24, -34], [4, -38], [30, -44], [22, -20], [2, -10], [-20, -16]], { fill: C.white, w: 3 });
  shape(c, [[-6, -32], [14, -34], [18, -24], [2, -20]], { fill: C.vellum, w: 2 });
  const n = honk * 16;
  limb(c, [[-18, -32], [-26, -50], [-20 - n, -66]], 8, C.white, 2.6);
  oval(c, -22 - n, -70, 9, 8, { fill: C.white, w: 2.8 });
  if (honk > 0.2) { poly(c, [[-29 - n, -75], [-46 - n, -82], [-30 - n, -70]], { fill: C.ochre, w: 2.2 }); poly(c, [[-29 - n, -69], [-44 - n, -62], [-28 - n, -65]], { fill: C.ochre, w: 2.2 }); } else poly(c, [[-29 - n, -74], [-44 - n, -69], [-29 - n, -65]], { fill: C.ochre, w: 2.2 });
  dot(c, -24 - n, -72, 2); line(c, [[-30 - n, -79], [-20 - n, -75]], 2.6);
  if (greased) for (let i = 0; i < 3; i++) line(c, [[-10 + i * 12, -14], [-10 + i * 12, -8 + ((t * 12 + i * 5) % 9)]], 3, C.gold);
  if (holy) { c.beginPath(); c.ellipse(-22 - n, -88, 15, 5, -0.1, 0, TAU); c.strokeStyle = C.ink; c.lineWidth = 7; c.stroke(); c.strokeStyle = C.gold; c.lineWidth = 3.6; c.stroke(); }
  c.restore();
}

export function piper(c: Ctx, x: number, y: number, t: number, level: number) {
  const puff = 1 + Math.sin(t * 6) * 0.1;
  c.save();
  c.translate(x, y); c.rotate(Math.sin(t * 6) * 0.04);
  line(c, [[-8, -26], [-10, 0], [-20, 1]], 6, C.skin2); line(c, [[8, -26], [9, 0], [0, 1]], 6, C.skin2);
  shape(c, [[-20, -22], [-14, -48], [14, -48], [22, -22]], { fill: C.darkgreen, w: 3 });
  line(c, [[-12, -24], [-8, -46]], 2, C.gold); line(c, [[4, -24], [4, -46]], 2, C.gold); line(c, [[-18, -34], [18, -34]], 2, C.gold);
  shape(c, [[-15, -46], [-13, -80], [13, -80], [16, -46]], { fill: C.white, w: 3 });
  for (const a of [0.2, 0.55, 0.9]) line(c, [[14, -76], [14 + Math.sin(a) * 60, -76 - Math.cos(a) * 60]], 6, C.darkwood);
  oval(c, 10, -64, 23 * puff * (1 + level * 0.12), 17 * puff * (1 + level * 0.12), { fill: C.red, w: 3.2 });
  line(c, [[-4, -56], [-20, -36]], 5, C.darkwood);
  oval(c, -4, -92, 14, 15, { fill: mix(C.skin, C.flush, 0.45 + Math.sin(t * 6) * 0.25), w: 3 });
  oval(c, -14, -88, 7 * puff, 6 * puff, { fill: C.flush, w: 2.2 });
  line(c, [[-10, -97], [-4, -95]], 2.6); line(c, [[2, -96], [7, -97]], 2.6);
  shape(c, [[-16, -100], [-12, -112], [6, -112], [12, -100]], { fill: C.blue, w: 3 }); dot(c, -3, -114, 4, C.red);
  shape(c, [[-12, -80], [-16, -66], [-4, -70], [2, -80]], { fill: C.ochre, w: 2.2 });
  c.restore();
}

export function herald(c: Ctx, x: number, y: number, t: number, talking: number) {
  c.save();
  c.translate(x, y);
  limb(c, [[-9, -56], [-11, -28], [-12, -4]], 11, C.red, 2.8); limb(c, [[9, -56], [10, -28], [12, -4]], 11, C.gold, 2.8);
  shape(c, [[-18, -8], [-8, -8], [4, 2], [-20, 2]], { fill: C.ink }); shape(c, [[6, -8], [18, -8], [30, 2], [4, 2]], { fill: C.ink });
  poly(c, [[-26, -118], [0, -120], [0, -50], [-32, -50]], { fill: C.blue, w: 3.2 }); poly(c, [[0, -120], [26, -118], [32, -50], [0, -50]], { fill: C.red, w: 3.2 });
  star(c, -14, -92, 9, C.gold); star(c, 14, -72, 9, C.gold);
  oval(c, 0, -138, 18, 20, { fill: C.skin, w: 3 });
  shape(c, [[-24, -146], [-18, -168], [10, -172], [30, -158], [24, -148], [0, -152]], { fill: C.red, w: 3 });
  line(c, [[16, -164], [38, -184], [50, -172]], 4.5, C.white);
  line(c, [[-10, -143], [-3, -142]], 2.8); line(c, [[5, -142], [12, -143]], 2.8);
  line(c, [[-12, -150], [-2, -148]], 2.4); line(c, [[4, -149], [13, -152]], 2.4);
  shape(c, [[0, -140], [6, -131], [-2, -130]], { fill: C.skin, w: 2 });
  if (talking > 0.1 && Math.sin(t * 17) > -0.1) oval(c, 1, -124, 6, 5, { fill: C.darkred, w: 2.2 }); else line(c, [[-6, -125], [7, -125]], 2.4);
  limb(c, [[-22, -110], [-40, -92], [-34, -84]], 11, C.blue, 2.8); limb(c, [[22, -110], [40, -92], [34, -84]], 11, C.red, 2.8);
  poly(c, [[-36, -98], [36, -98], [36, -44], [-36, -44]], { fill: C.vellum, w: 3 });
  for (let i = 0; i < 4; i++) line(c, [[-27, -87 + i * 10], [27 - (i % 2) * 14, -87 + i * 10]], 2);
  oval(c, -36, -84, 7, 7, { fill: C.skin, w: 2.4 }); oval(c, 36, -84, 7, 7, { fill: C.skin, w: 2.4 });
  c.restore();
}

/** The other end of the sword. */
export function devil(c: Ctx, x: number, y: number, t: number, swing: number) {
  c.save();
  c.translate(x, y); c.rotate(swing);
  limb(c, [[-6, 62], [-14, 88], [-6, 112]], 10, C.red, 2.8); limb(c, [[8, 62], [16, 86], [12, 110 + Math.sin(t * 7) * 5]], 10, C.red, 2.8);
  shape(c, [[-14, 108], [0, 108], [0, 120], [-16, 120]], { fill: C.ink }); shape(c, [[6, 106], [20, 106], [20, 118], [6, 118]], { fill: C.ink });
  line(c, [[10, 58], [42, 66], [46, 92 + Math.sin(t * 5) * 7], [62, 86]], 5, C.red);
  shape(c, [[-16, 20], [16, 20], [20, 66], [-18, 66]], { fill: C.ochre, w: 3.2 });
  limb(c, [[-10, 26], [-22, 4], [-6, -14]], 9, C.red, 2.8); limb(c, [[10, 26], [22, 4], [6, -14]], 9, C.red, 2.8);
  oval(c, -6, -16, 9, 8, { fill: C.red, w: 2.6 }); oval(c, 7, -16, 9, 8, { fill: C.red, w: 2.6 });
  c.translate(0, 6);
  shape(c, [[-22, 0], [-22, -20], [0, -30], [22, -20], [22, 0], [10, 18], [-10, 18]], { fill: C.red, w: 3.2 });
  line(c, [[-14, -26], [-24, -42], [-18, -46]], 6); line(c, [[14, -26], [24, -42], [18, -46]], 6);
  oval(c, -8, -8, 7.5, 8.5, { fill: C.white, w: 2.4 }); oval(c, 9, -8, 7.5, 8.5, { fill: C.white, w: 2.4 });
  dot(c, -7, -8, 2.2); dot(c, 8, -8, 2.2);
  shape(c, [[-1, -4], [8, 5], [-2, 6]], { fill: C.rose, w: 2 }); line(c, [[-7, 12], [0, 10], [8, 12]], 2.6);
  c.restore();
}

export function king(c: Ctx, x: number, y: number, t: number, wow: number) {
  c.save();
  c.translate(x, y);
  shape(c, [[-42, 0], [-34, -56], [-16, -72], [16, -72], [34, -56], [44, 0]], { fill: C.red, w: 3.4 });
  shape(c, [[-22, -70], [0, -56], [22, -70], [28, -58], [0, -42], [-28, -58]], { fill: C.white, w: 2.6 });
  for (const [a, b] of [[-14, -58], [0, -50], [14, -58]]) line(c, [[a, b - 3], [a, b + 3]], 3);
  oval(c, 0, -90, 21, 22, { fill: C.pink, w: 3 });
  shape(c, [[-20, -84], [-16, -62], [0, -52], [16, -62], [20, -84], [0, -76]], { fill: C.ochre, w: 2.6 });
  oval(c, -7, -95, 5 + wow * 2, 5 + wow * 3, { fill: C.white, w: 2.2 }); oval(c, 8, -95, 5 + wow * 2, 5 + wow * 3, { fill: C.white, w: 2.2 });
  dot(c, -6, -95, 2); dot(c, 8, -95, 2);
  if (wow > 0.2) oval(c, 1, -74, 6, 4 + wow * 5, { fill: C.darkred, w: 2 });
  const j = Math.abs(Math.sin(t * 8)) * wow * 10;
  poly(c, [[-22, -106 - j], [-26, -134 - j], [-12, -120 - j], [0, -140 - j], [12, -120 - j], [26, -134 - j], [22, -106 - j]], { fill: C.gold, w: 3.2 });
  dot(c, 0, -114 - j, 3.6, C.red); dot(c, -13, -113 - j, 3, C.blue); dot(c, 13, -113 - j, 3, C.blue);
  c.restore();
}

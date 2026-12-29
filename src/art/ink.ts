export type Pt = [number, number];
export type Ctx = CanvasRenderingContext2D;

export const C = {
  ink: '#2b1a14', parchment: '#f0e2c0', vellum: '#f8efd6', tan: '#d8c08f',
  red: '#c43d28', darkred: '#8e2a20', blue: '#2c4a94', deepblue: '#1d2f66', sky: '#7fa3b8',
  green: '#5f8f6d', darkgreen: '#38604f', moss: '#8a9646', ochre: '#cf952b', gold: '#e8b838', pale: '#f9e08c',
  rose: '#d98d7d', pink: '#eab8a4', skin: '#efc6a0', skin2: '#d9a074', skin3: '#a56a45', flush: '#e0593f',
  stone: '#b3ab9c', stonedark: '#837b70', steel: '#d3dadb', steeldark: '#8d9ba1', wood: '#a26c3c', darkwood: '#6d4426',
  plum: '#73406a', white: '#fdf8ea', grey: '#8b857c',
};

export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c); };
export const TAU = Math.PI * 2;

/** Which hand-drawn redraw we are on. Bumped a few times a second so the lines "boil". */
export const boil = { frame: 0 };

export interface Style { fill?: string | CanvasGradient | null; line?: string | null; w?: number; closed?: boolean; smooth?: boolean; wob?: number; seed?: number }

export function trace(c: Ctx, pts: Pt[], closed: boolean, smooth: boolean, wob: number, seed: number) {
  const n = pts.length;
  const q: Pt[] = wob
    ? pts.map(([x, y], i) => [
      x + (hash(seed + i * 3.1 + boil.frame * 17) - 0.5) * 2 * wob,
      y + (hash(seed + i * 5.7 + boil.frame * 29 + 9) - 0.5) * 2 * wob,
    ])
    : pts;
  c.beginPath();
  if (!smooth || n < 3) {
    c.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < n; i++) c.lineTo(q[i][0], q[i][1]);
    if (closed) c.closePath();
    return;
  }
  c.moveTo(q[0][0], q[0][1]);
  const at = (i: number) => (closed ? q[(i + n) % n] : q[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1); const p1 = at(i); const p2 = at(i + 1); const p3 = at(i + 2);
    c.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1],
    );
  }
  if (closed) c.closePath();
}

export function shape(c: Ctx, pts: Pt[], s: Style = {}) {
  const { fill = null, line = C.ink, w = 3, closed = true, smooth = true, wob = 0.7, seed = pts[0][0] + pts.length } = s;
  trace(c, pts, closed, smooth, wob, seed);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (line) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}

export const poly = (c: Ctx, pts: Pt[], s: Style = {}) => shape(c, pts, { smooth: false, ...s });
export const line = (c: Ctx, pts: Pt[], w = 3, col: string = C.ink, smooth = true) =>
  shape(c, pts, { closed: false, w, line: col, smooth });

/** A limb: thick coloured stroke with an ink outline. */
export function limb(c: Ctx, pts: Pt[], w: number, col: string, outline = 3, seed = 1) {
  trace(c, pts, false, true, 0.5, seed);
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = C.ink; c.lineWidth = w + outline * 2; c.stroke();
  c.strokeStyle = col; c.lineWidth = w; c.stroke();
}

export function oval(c: Ctx, x: number, y: number, rx: number, ry: number, s: Style = {}, rot = 0) {
  const wob = s.wob ?? 0.5;
  const seed = s.seed ?? x + y;
  const j = (k: number) => (hash(seed + k + boil.frame * 13) - 0.5) * 2 * wob;
  c.beginPath();
  c.ellipse(x + j(1), y + j(2), Math.max(0.1, rx + j(3)), Math.max(0.1, ry + j(4)), rot, 0, TAU);
  if (s.fill) { c.fillStyle = s.fill; c.fill(); }
  if (s.line !== null) { c.strokeStyle = s.line ?? C.ink; c.lineWidth = s.w ?? 3; c.stroke(); }
}

export function dot(c: Ctx, x: number, y: number, r: number, col: string = C.ink) {
  c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fillStyle = col; c.fill();
}

export function hatch(c: Ctx, pts: Pt[], gap = 7, angle = 0.8, col = 'rgba(43,26,20,.35)', w = 1.4) {
  c.save();
  trace(c, pts, true, true, 0, 1);
  c.clip();
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const y1 = Math.max(...ys);
  const h = y1 - y0; const k = h / Math.tan(angle);
  c.beginPath();
  for (let x = x0 - k; x < x1 + k; x += gap) { c.moveTo(x + hash(x) * 2, y1); c.lineTo(x + k + hash(x + 1) * 2, y0); }
  c.strokeStyle = col; c.lineWidth = w; c.stroke();
  c.restore();
}

export const DISPLAY = '"Grenze Gotisch", "UnifrakturCook", Georgia, serif';
export const BODY = '"Grenze", Georgia, serif';

/** Speech in manuscripts comes on a curling ribbon. */
export function banderole(c: Ctx, x: number, y: number, text: string, pop: number, size = 24, tail = 0) {
  if (pop <= 0) return;
  c.save();
  c.translate(x, y);
  c.scale(pop, pop);
  c.font = `600 ${size}px ${BODY}`;
  const w = c.measureText(text).width + 26;
  const h = size * 1.45;
  poly(c, [[-w / 2 - 20, -h / 2 + 9], [-w / 2 + 12, -h / 2 + 9], [-w / 2 + 12, h / 2 + 9], [-w / 2 - 20, h / 2 + 9], [-w / 2 - 9, 9]], { fill: C.tan, w: 2.4 });
  poly(c, [[w / 2 + 20, -h / 2 + 9], [w / 2 - 12, -h / 2 + 9], [w / 2 - 12, h / 2 + 9], [w / 2 + 20, h / 2 + 9], [w / 2 + 9, 9]], { fill: C.tan, w: 2.4 });
  if (tail) line(c, [[tail * 10, h / 2], [tail * 18, h / 2 + 14], [tail * 12, h / 2 + 26]], 2.6);
  shape(c, [[-w / 2, -h / 2], [0, -h / 2 - 3], [w / 2, -h / 2], [w / 2, h / 2], [0, h / 2 - 3], [-w / 2, h / 2]], { fill: C.vellum, w: 2.6, smooth: false });
  c.fillStyle = C.ink;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 0, 0);
  c.restore();
}

export function inkText(c: Ctx, text: string, x: number, y: number, size: number, fill: string, outline = 7, font = DISPLAY, weight = 700) {
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.strokeStyle = C.ink; c.lineWidth = outline; c.strokeText(text, x, y);
  c.fillStyle = fill; c.fillText(text, x, y);
}

export function layer(w: number, h: number, scale: number, draw: (c: Ctx) => void, alpha = true): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = Math.ceil(w * scale); el.height = Math.ceil(h * scale);
  const c = el.getContext('2d', { alpha })!;
  c.scale(scale, scale);
  draw(c);
  return el;
}

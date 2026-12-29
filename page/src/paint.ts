// Stand-ins painted with math, for when NASA has not released a photo or the photo files cannot be reached. The page labels them as illustrations.
// Each picture is painted as separate red, green, blue and detail layers, the way Roman collects light one filter at a time.
export type Painted = Record<'red' | 'green' | 'blue' | 'detail' | 'whole', string>;
type Color = [number, number, number];

function random(seed: number) { let a = seed * 2654435769; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Smooth clouds: noise at several sizes, added together
function clouds(cells: number, seed: number, layers = 6, fade = 0.55) {
  const next = random(seed), grids = Array.from({ length: layers }, (_, k) => { const n = cells * 2 ** k + 3; return { n, v: Float32Array.from({ length: n * n }, next) }; });
  return (x: number, y: number) => { // x and y from -1 to 1
    let sum = 0, weight = 1, total = 0;
    for (let k = 0; k < layers; k++) {
      const { n, v } = grids[k], m = n - 2.001, u = Math.min(m, Math.max(0, ((x + 1) / 2) * m)), w = Math.min(m, Math.max(0, ((y + 1) / 2) * m)), i = u | 0, j = w | 0, a = u - i, b = w - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), o = j * n + i;
      sum += weight * ((v[o] * (1 - s) + v[o + 1] * s) * (1 - t) + (v[o + n] * (1 - s) + v[o + n + 1] * s) * t); total += weight; weight *= fade;
    }
    return sum / total;
  };
}
function warped(cells: number, seed: number, amount: number) { const f = clouds(cells, seed), a = clouds(3, seed + 1, 5), b = clouds(3, seed + 2, 5), bounce = (v: number) => (v > 1 ? 2 - v : v < -1 ? -2 - v : v); return (x: number, y: number) => f(bounce(x + (a(x, y) - 0.5) * amount), bounce(y + (b(x, y) - 0.5) * amount)); }
const cut = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const bump = (v: number) => Math.exp(-v * v);

class Canvas {
  data: Float32Array;
  constructor(public N: number) { this.data = new Float32Array(N * N * 3); }
  fill(f: (x: number, y: number) => Color) { const { N, data } = this; for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 3) { const c = f((i / N) * 2 - 1, (j / N) * 2 - 1); data[o] += c[0]; data[o + 1] += c[1]; data[o + 2] += c[2]; } }
  spot(px: number, py: number, reach: number, f: (dx: number, dy: number) => number, c: Color) {
    const { N, data } = this, R = Math.ceil(reach); for (let j = Math.max(0, (py | 0) - R); j <= Math.min(N - 1, (py | 0) + R); j++) for (let i = Math.max(0, (px | 0) - R); i <= Math.min(N - 1, (px | 0) + R); i++) { const v = f(i - px, j - py), o = (j * N + i) * 3; if (v > 0.002) { data[o] += v * c[0]; data[o + 1] += v * c[1]; data[o + 2] += v * c[2]; } }
  }
  stars(count: number, seed: number, tint: number, base: number, crowd?: (x: number, y: number) => number) {
    const r = random(seed), { N } = this, unit = N / 720;
    for (let k = 0; k < count; k++) {
      const x = r(), y = r(), pick = r(), power = r(), warm = r(); if (crowd && pick > crowd(x * 2 - 1, y * 2 - 1)) continue;
      const m = Math.min(1.3, (Math.pow(1 - power, -1 / 1.7) - 1) * 0.14 + base), s = (0.62 + (m > 0.75 ? 0.75 : 0)) * Math.max(unit, 0.6), c: Color = [m * (1 - tint * warm), m * (1 - tint * 0.4), m * (1 - tint * (1 - warm))];
      this.spot(x * N, y * N, s * (m > 0.4 ? 9 : 3.5), (dx, dy) => { const d = (dx * dx + dy * dy) / (s * s); return 1.25 * Math.exp(-d / 1.7) + (m > 0.4 ? 0.13 * Math.exp(-d / 16) : 0); }, c);
    }
  }
  galaxy(px: number, py: number, size: number, flat: number, tilt: number, c: Color, bright: number, spiral: number) {
    const k = this.N / 720, rad = size * k, cs = Math.cos(tilt), sn = Math.sin(tilt);
    this.spot(px * k, py * k, rad * 4 + 2, (dx, dy) => { const u = dx * cs + dy * sn, v = (-dx * sn + dy * cs) / flat, r = Math.hypot(u, v) / rad; let f = bright * Math.exp(-1.9 * r ** 0.75); if (spiral) f *= 0.6 + 0.75 * cut(Math.cos(2 * (Math.atan2(v, u) - 2.6 * Math.log(r + 0.2) * spiral))) * cut(r * 2); return f; }, c);
  }
  galaxies(count: number, seed: number, cluster?: [number, number, number]) {
    const r = random(seed), bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
    for (let i = 0; i < count; i++) { const inside = cluster && i % 2, x = inside ? cluster![0] + bell() * cluster![2] : r() * 720, y = inside ? cluster![1] + bell() * cluster![2] : r() * 720, warm = inside || r() < 0.35; this.galaxy(x, y, Math.min(26, (Math.pow(1 - r(), -1 / 1.7) - 1) * 2 + 1.5), 0.35 + 0.65 * r(), r() * 3.14, warm ? [1, 0.74, 0.45] : [0.62, 0.8, 1], 0.5 + 0.5 * r(), warm ? 0 : r() < 0.5 ? -1 : 1); }
  }
}

const PAINT: Record<string, (c: Canvas) => void> = {
  mw(c) { // the crowded middle of our galaxy: stars, golden glow, dust
    const a = clouds(3, 21), d = warped(4, 22, 0.75), t = clouds(6, 24), glow = (x: number, y: number) => bump((x * 0.6 - y * 0.8 + (a(x, y) - 0.5) * 0.5) / 0.5), dust = (x: number, y: number) => cut((d(x, y) - 0.47) * 6) * bump((x * 0.6 - y * 0.8 - 0.08) / 0.42);
    c.fill((x, y) => { const g = glow(x, y), k = 1.5 * (0.7 + 0.7 * t(x, y)); return [k * (0.36 * g + 0.05), k * (0.24 * g + 0.04), k * (0.13 * g + 0.03)]; });
    c.stars(Math.round(15000 * Math.min(1, (c.N / 480) ** 1.4)), 25, 0.5, 0.1, (x, y) => cut(0.25 + 0.75 * glow(x, y)));
    const { N, data } = c; for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 3) { const v = dust((i / N) * 2 - 1, (j / N) * 2 - 1); data[o] = data[o] * (1 - 0.6 * v) + 0.1 * v; data[o + 1] = data[o + 1] * (1 - 0.86 * v) + 0.03 * v; data[o + 2] = data[o + 2] * (1 - 0.95 * v) + 0.02 * v; }
    c.stars(260, 26, 0.3, 0.3);
  },
  orion(c) { // a blue hollow lit from inside, walled by rose and amber clouds
    const f = warped(4, 61, 1.1), g = warped(5, 64, 1.3), h = warped(6, 67, 0.8), dark = warped(4, 70, 0.9);
    c.fill((x, y) => {
      const e = f(x, y), r = Math.hypot((x + 0.02) / 0.95, (y + 0.1) / 0.8) + (e - 0.5) * 1.5, hollow = cut(1.15 - r) ** 1.2, wall = bump((r - 0.95) / 0.42), ridge = cut(1 - Math.abs(g(x, y) - 0.5) * 8) ** 1.6, wisps = cut(1 - Math.abs(h(x, y) - 0.5) * 9) ** 1.5, shade = 1 - 0.75 * cut((dark(x, y) - 0.56) * 6), heart = bump(Math.hypot(x + 0.03, y + 0.1) / 0.2);
      return [(0.06 + 0.2 * hollow + wall * (0.4 + 0.75 * ridge) + 0.22 * hollow * wisps + 0.55 * heart) * shade, (0.03 + 0.46 * hollow + wall * (0.14 + 0.42 * ridge) + 0.3 * hollow * wisps + 0.65 * heart) * shade, (0.05 + 0.6 * hollow + wall * (0.16 + 0.14 * ridge) + 0.34 * hollow * wisps + 0.75 * heart) * shade];
    });
    c.stars(1500, 73, 0.35, 0.12); c.stars(60, 74, 0.2, 0.5);
  },
  carina(c) { // gold and rose clouds around a teal bay
    const f = warped(4, 31, 1.2), g = warped(5, 34, 1.35), d = warped(5, 37, 0.85);
    c.fill((x, y) => { const a = f(x, y), ridge = cut(1 - Math.abs(g(x, y) - 0.5) * 7) ** 1.7, bay = Math.exp(-(((x + 0.25) / 0.55) ** 2 + ((y - 0.1) / 0.75) ** 2) * 1.1) * cut(1.3 - a * 1.1), wall = 1 / (1 + Math.exp(-(x - 0.15 + (a - 0.5) * 2.4) * 7)), s = 1 - 0.72 * cut((d(x, y) - 0.55) * 6);
      return [(0.07 + 0.24 * bay + 0.66 * wall * (0.42 + 0.75 * ridge)) * s, (0.05 + 0.5 * bay + 0.3 * wall * (0.35 + ridge)) * s, (0.05 + 0.62 * bay + 0.1 * wall * ridge) * s]; });
    c.stars(1500, 39, 0.4, 0.12);
  },
  abell(c) { // a cluster of galaxies
    c.fill((x, y) => { const g = Math.exp(-((x - 0.08) ** 2 + (y + 0.05) ** 2) / 0.12) * 3; return [0.05 * g + 0.012, 0.04 * g + 0.012, 0.03 * g + 0.012]; });
    c.galaxies(620, 41, [372, 352, 78]); c.stars(110, 42, 0.5, 0.25); c.galaxy(372, 352, 22, 0.75, 0.6, [1, 0.78, 0.5], 1.3, 0); c.galaxy(425, 385, 14, 0.8, 1.2, [1, 0.78, 0.5], 1.1, 0);
  },
  ngc(c) { // a barred spiral, placed where the real galaxy sat in the frame
    const t = 0.5, q = 0.78, S = 0.56, rough = clouds(12, 51), knots = clouds(90, 52, 3);
    c.fill((x0, y0) => {
      const x = x0 + 0.104, y = y0 - 0.292, u = (x * Math.cos(t) + y * Math.sin(t)) / S, v = (-x * Math.sin(t) + y * Math.cos(t)) / q / S, r = Math.hypot(u, v), wind = Math.atan2(v, u) - 1.9 * Math.log(Math.max(r, 0.02) / 0.3);
      const arm = cut(Math.cos(2 * wind)) ** 1.6 * bump((r - 0.42) / 0.24) * (0.5 + 1.1 * rough(x0, y0)), lane = 1 - 0.5 * cut(Math.cos(2 * (wind - 0.35))) ** 6 * bump((r - 0.4) / 0.2), bar = Math.exp(-((u / 0.3) ** 2 + (v / 0.075) ** 2)) * 0.6, core = Math.exp(-((r / 0.06) ** 1.2)) * 1.1, disk = Math.exp(-r / 0.3) * 0.24, knot = cut((knots(x0, y0) - 0.58) * 7) * arm;
      return [(arm * 0.46 + core + bar * 0.78 + disk + knot * 0.5) * lane + 0.01, (arm * 0.66 + core * 0.85 + bar * 0.62 + disk + knot * 0.25) * lane + 0.01, (arm * 0.95 + core * 0.62 + bar * 0.42 + disk + knot * 0.3) * lane + 0.01];
    });
    c.galaxies(130, 53); c.stars(130, 54, 0.4, 0.25);
  },
  fornax(c) { // a round old galaxy with faint shells and a small companion
    const patchy = clouds(14, 61), shells = [[0.1, 0.52, 0.025, 0.6], [0.08, 0.66, 0.02, 3.5], [0.07, 0.42, 0.03, -1.5]];
    c.fill((x0, y0) => { const x = (x0 + 0.096) / 0.58, y = (y0 - 0.11) / 0.476, r = Math.hypot(x, y), way = Math.atan2(y, x), sh = shells.reduce((s, [a, at, w, t]) => s + a * bump((r - at) / w) * cut(Math.cos(way - t)) ** 1.5, 0), lane = 1 - 0.7 * bump((x * 0.8 + y * 0.6) / 0.035) * bump(r / 0.13) * cut(patchy(x0, y0) * 2 - 0.4), h = Math.exp(-3.6 * r ** 0.62) * 1.75; return [(h + sh * 1.1) * lane + 0.01, (h * 0.82 + sh * 1.05) * lane + 0.01, (h * 0.58 + sh) * lane + 0.01]; });
    c.galaxies(170, 62); c.stars(150, 63, 0.5, 0.25); c.galaxy(344, 252, 17, 0.8, 0.9, [1, 0.85, 0.8], 1.1, 1);
  },
};

export function starfield(w: number, h: number) {
  const el = document.createElement('canvas'); el.width = w; el.height = h; const pen = el.getContext('2d')!, r = random(7); pen.fillStyle = '#05070b'; pen.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 1500; i++) { const m = 0.15 + r() ** 5 * 0.75; pen.globalAlpha = m; pen.fillStyle = r() < 0.3 ? '#ffe2c4' : '#d5e2ff'; const s = 0.6 + m * 1.3; pen.beginPath(); pen.arc(r() * w, r() * h, s * 0.8, 0, 7); pen.fill(); }
  return el.toDataURL('image/jpeg', 0.8);
}

// Splits one of NASA's finished photos into its red, green and blue light. When Roman also shot through the wide filter, the fine detail becomes its own layer.
export async function split(src: string, fine: boolean): Promise<Painted> {
  const image = new Image(); image.src = src; await image.decode(); const w = image.naturalWidth, h = image.naturalHeight, el = document.createElement('canvas'); el.width = w; el.height = h; const pen = el.getContext('2d', { willReadFrequently: true })!; pen.drawImage(image, 0, 0);
  const from = pen.getImageData(0, 0, w, h).data; let soft = from; if (fine) { const small = document.createElement('canvas'), k = 5; small.width = Math.round(w / k); small.height = Math.round(h / k); const p = small.getContext('2d')!; p.imageSmoothingQuality = 'high'; p.drawImage(image, 0, 0, small.width, small.height); pen.imageSmoothingQuality = 'high'; pen.drawImage(small, 0, 0, w, h); soft = pen.getImageData(0, 0, w, h).data; }
  const save = (f: (o: number) => Color) => { const out = pen.createImageData(w, h); for (let o = 0; o < w * h * 4; o += 4) { const c = f(o); out.data[o] = c[0]; out.data[o + 1] = c[1]; out.data[o + 2] = c[2]; out.data[o + 3] = 255; } pen.putImageData(out, 0, 0); return el.toDataURL('image/jpeg', 0.85); };
  const sharp = (o: number, k: number) => Math.max(0, from[o + k] - soft[o + k]) * 1.1;
  return { red: save((o) => [soft[o], soft[o] * 0.1, soft[o] * 0.12]), green: save((o) => [soft[o + 1] * 0.08, soft[o + 1], soft[o + 1] * 0.1]), blue: save((o) => [soft[o + 2] * 0.1, soft[o + 2] * 0.2, soft[o + 2]]), detail: fine ? save((o) => [sharp(o, 0), sharp(o, 1), sharp(o, 2)]) : '', whole: src };
}

const done: Record<string, Painted> = {};
export function paint(id: string, N: number): Painted {
  const key = id + N; if (done[key]) return done[key];
  const c = new Canvas(N); PAINT[id](c);
  const { data } = c, light = new Float32Array(N * N); for (let i = 0; i < N * N; i++) { let s = 0; for (let k = 0; k < 3; k++) { const v = cut(data[i * 3 + k]) ** 0.85; data[i * 3 + k] = v; s += v; } light[i] = s / 3; }
  const soft = Float32Array.from(light), R = Math.max(2, Math.round(N / 100)); // a soft copy, so the detail layer can keep only the fine structure
  for (const step of [1, N]) { const from = Float32Array.from(soft); for (let i = 0; i < N * N; i++) { let s = 0, n = 0; for (let d = -R; d <= R; d++) { const o = i + d * step; if (o >= 0 && o < N * N) { s += from[o]; n++; } } soft[i] = s / n; } }
  const el = document.createElement('canvas'); el.width = el.height = N; const pen = el.getContext('2d')!;
  const save = (f: (i: number) => Color) => { const image = pen.createImageData(N, N); for (let i = 0; i < N * N; i++) { const p = f(i); for (let k = 0; k < 3; k++) image.data[i * 4 + k] = 255 * p[k]; image.data[i * 4 + 3] = 255; } pen.putImageData(image, 0, 0); return el.toDataURL('image/jpeg', 0.86); };
  const tint = (k: number, t: Color) => (i: number): Color => { const v = data[i * 3 + k]; return [v * t[0], v * t[1], v * t[2]]; }, fine = (i: number) => cut((light[i] - soft[i]) * 2.2);
  return (done[key] = { red: save(tint(0, [1, 0.12, 0.16])), green: save(tint(1, [0.1, 1, 0.12])), blue: save(tint(2, [0.1, 0.18, 1])), detail: save((i) => { const v = fine(i); return [v, v * 0.96, v * 0.92]; }), whole: save((i) => { const v = fine(i); return [0, 1, 2].map((k) => 1 - (1 - data[i * 3 + k]) * (1 - v * 0.9)) as Color; }) });
}

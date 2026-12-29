// Turns the data into something to play. A Show is one shoot, or Live. Everything on the page reads one moment of it.
import { DETECTORS, FILTERS, PATH, PICTURES, type Lang, type PictureFacts, type Text, type Vec } from './facts';
import { aim, angle, axesAt, axesFrom, between, clamp, inBody, look, mix, offset, sunAngles, RAD, type Axes, type Quat } from './sky';
import mwShots from './data/mw-shots'; import mwTurns1 from './data/mw-turns-1'; import mwTurns2 from './data/mw-turns-2';
import orionShots from './data/orion-shots'; import orionTurns from './data/orion-turns';
import carinaShots from './data/carina-shots'; import carinaTurns from './data/carina-turns';
import abellShots from './data/abell-shots'; import abellTurns from './data/abell-turns';
import ngcShots from './data/ngc-shots'; import ngcTurns from './data/ngc-turns';
import fornaxShots from './data/fornax-shots'; import fornaxTurns from './data/fornax-turns';

type Turn = { at: number; s: number[]; p: number[]; r: number[]; w: number[]; q?: number[] };
const DATA: Record<string, [number[][], Turn[]]> = {
  mw: [mwShots, [...mwTurns1, ...mwTurns2]], orion: [orionShots, orionTurns], carina: [carinaShots, carinaTurns], abell: [abellShots, abellTurns], ngc: [ngcShots, ngcTurns], fornax: [fornaxShots, fornaxTurns],
} as unknown as Record<string, [number[][], Turn[]]>;
const ORDER = ['F062', 'F087', 'F106', 'F129', 'F158', 'F184', 'F213', 'F146'];
export const filterOf = (id: string) => FILTERS.find((f) => f.id === id)!;

export type Shot = { n: number; start: number; end: number; stop: number; field: number; filter: string; q: Quat; guide: number; temp: number; wheels: number[]; star: string; degrees: number; slew: number; settle: number; exposure: number; at: [number, number]; spot: string; peakRates: number[]; peakWheels: number[] };
export type Stop = { i: number; first: number; count: number; filter: string; field: number; before?: Shot; turn: { start: number; slew: number; settle: number; degrees: number; progress: number[]; rates: number[][]; wheels: number[][]; q: Quat[] }; begin: number; move: number; slots: Slot[] };
// Seconds on screen for one shot: the small shift before it, then the exposure. steady: the share of the shift spent moving, before it settles.
export type Slot = { begin: number; shift: number; expose: number; steady: number };
export type Speed = 'slow' | 'medium' | 'fast';
export const SPEEDS: Speed[] = ['slow', 'medium', 'fast'];
// turn, shift: times faster than real. expose: seconds on screen for each shot. arrive: seconds for the long swing to the target.
const PACE = { slow: { turn: 20, shift: 100, expose: 0.33, arrive: 6 }, medium: { turn: 60, shift: 300, expose: 0.12, arrive: 4 }, fast: { turn: 0, shift: 0, expose: 0, arrive: 3 } };
export type Moment = { t: number; mode: string; open: boolean; n: number; at: [number, number]; arriving: number; q: Quat; rates: number[]; wheels: number[]; stop?: Stop; shot?: Shot; filter?: string; frozen?: boolean; rebuilt?: boolean };
// The plots: xs from 0 to 1 along the playback, and one list of values per line
export type Curves = { xs: number[]; rates: number[][]; wheels: number[][]; fastest: number; ranges: [number, number][]; left?: { id: string; color: string; xs: number[]; values: number[]; lo: number; hi: number }[] };
export type Show = {
  kind: 'shoot' | 'live' | 'trip' | 'moment'; live: boolean; speed: { turn: number; shift: number; expose: number; arrive: number }; id: string; name: Text; view: number; center: Axes; zoom: number; length: number; plotFrom: number; facts?: PictureFacts;
  shots: Shot[]; stops: Stop[]; order: string[]; outlines: Record<string, string>; fields: [number, number][]; start: number; end: number;
  sun: (t: number) => Vec; earth: (t: number) => Vec; moon?: (t: number) => Vec; curves: Curves; at: (u: number) => Moment;
};

const path2 = (x: number, y: number) => x.toFixed(4) + ' ' + y.toFixed(4);
export const footprint = (view: number, [u, w]: number[], place: (x: number, y: number) => string) => DETECTORS.map((d) => 'M' + d.map(([a, b]) => place(0.5 - (u + a) / view, 0.5 - (w + b) / view)).join('L') + 'Z').join('');
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2); // what a turn looks like when its speed climbs and falls evenly
const ending = (s: Stop) => { const l = s.slots[s.slots.length - 1]; return l.begin + l.shift + l.expose; };
const chunk = (list: number[], size: number) => Array.from({ length: list.length / size }, (_, i) => list.slice(i * size, (i + 1) * size));

function finish(xs: number[], rates: number[][], wheels: number[][], from: number): Curves {
  const shown = xs.map((x, i) => [x, i]).filter(([x]) => x >= from - 1e-9).map(([, i]) => i);
  const fastest = Math.max(...rates.flatMap((r) => shown.map((i) => Math.abs(r[i]))), 0) || 1;
  return { xs, rates, wheels, fastest, ranges: wheels.map((w) => { const v = shown.map((i) => w[i]); return [Math.min(...v), Math.max(...v)]; }) };
}
function read({ xs, rates, wheels }: Curves, x: number) {
  let lo = 0, hi = xs.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
  const k = clamp((x - xs[lo]) / (xs[hi] - xs[lo] || 1), 0, 1);
  return { rates: rates.map((r) => mix(r[lo], r[hi], k)), wheels: wheels.map((w) => mix(w[lo], w[hi], k)) };
}

export const curvesOf = (xs: number[], rates: number[][], wheels: number[][]) => finish(xs, rates, wheels, 0);
const middle = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1] || 0;
function makeShoot(facts: PictureFacts, pace: Speed): Show {
  const [rows, rawTurns] = DATA[facts.id], t0 = Date.parse(facts.t0), center = axesAt(facts.ra, facts.dec, facts.roll), outlines: Record<string, string> = {};
  const shots: Shot[] = rows.map((r, i) => {
    const q = r.slice(5, 9).map((v) => v / 1e6) as Quat, at = offset(center, look(axesFrom(q))), spot = at.map((v) => Math.round(v * 250)).join();
    outlines[spot] = outlines[spot] || footprint(facts.view, at, path2);
    return { n: i + 1, start: t0 + r[0] * 100, end: t0 + (r[0] + r[1]) * 100, stop: r[2], field: r[3], filter: ORDER[r[4]], q, guide: r[9] / 10, temp: r[10] / 1000, wheels: r.slice(11, 17).map((v) => v / 10), star: facts.stars[r[17]], degrees: r[18] / 1e4, slew: r[19] / 10, settle: r[20] / 10, exposure: r[22] / 10, at, spot, peakRates: r.slice(23, 26).map((v) => v / 1e5), peakWheels: r.slice(26, 32).map((v) => v / 10) };
  });
  const many = new Set(shots.map((s) => s.field)).size > 1; let clock = 0;
  const xs: number[] = [], rates: number[][] = [[], [], []], wheels: number[][] = [[], [], [], [], [], []];
  const put = (u: number, r: number[], w: number[]) => { xs.push(u); r.forEach((v, k) => rates[k].push(v)); w.forEach((v, k) => wheels[k].push(v)); };
  const stops = rawTurns.map((raw, i): Stop => {
    const mine = shots.filter((s) => s.stop === i), first = mine[0].n - 1, degrees = raw.s[2] / 1e4, all = many ? clamp(26 / rawTurns.length, 0.3, 1.2) : mine.length * 0.16 + 0.7;
    const P = PACE[pace], N = raw.p.length, real = (raw.s[0] + raw.s[1]) / 10, quick = pace === 'fast', shoot = many ? Math.max(all * 0.45, mine.length * 0.04) : mine.length * 0.16;
    const move = i === 0 && degrees > 1 ? P.arrive : quick ? (i === 0 ? 1 : many ? all * 0.55 : 0.7) : real / P.turn; let slotAt = clock + move;
    const slots = mine.map((s, k): Slot => { // with one field, the small shifts are the only turns there are, so they get the turn speed
      const shifts = k > 0 && s.slew > 0, whole = s.slew + s.settle, L = shoot / mine.length, shift = !shifts ? 0 : quick ? 0.3 * L : whole / (many ? P.shift : P.turn), slot = { begin: slotAt, shift, expose: quick ? L - shift : P.expose, steady: shifts ? s.slew / whole : 1 };
      slotAt += slot.shift + slot.expose; return slot;
    });
    const stop: Stop = { i, first, count: mine.length, filter: mine[0].filter, field: mine[0].field, before: shots[first - 1], begin: clock, move, slots,
      turn: { start: t0 + raw.at * 100, slew: raw.s[0] / 10, settle: raw.s[1] / 10, degrees, progress: raw.p.map((v) => v / 1000), rates: chunk(raw.r.map((v) => v / 1e4), N), wheels: chunk(raw.w.map((v) => v / 10), N), q: raw.q ? (chunk(raw.q.map((v) => v / 1e6), 4) as Quat[]) : [] } };
    const T = stop.turn, still = [0, 0, 0]; // between moves the drift is under 0.00004 degrees per second
    for (let k = 0; k < N; k++) put(clock + (move * k) / (N - 1) - (k === N - 1 ? 1e-6 : 0), T.rates.map((r) => r[k]), T.wheels.map((w) => w[k]));
    mine.forEach((s, k) => { // each small shift between shots: before, fastest, after
      const { begin, shift, expose, steady } = slots[k];
      if (shift) { put(begin, still, mine[k - 1].wheels); put(begin + 0.5 * shift * steady, s.peakRates, s.peakWheels); put(begin + shift * steady, still, s.wheels); }
      put(begin + shift + expose - 1e-6, still, s.wheels);
    });
    clock = slotAt; return stop;
  });
  const turnReal = middle(stops.slice(1).map((s) => s.turn.slew + s.turn.settle)), shiftReal = middle(shots.filter((s) => s.slew).map((s) => s.slew + s.settle)), shifts = middle(stops.flatMap((s) => s.slots.filter((x) => x.shift).map((x) => x.shift)));
  const speed = { turn: turnReal / (middle(stops.slice(1).map((s) => s.move)) || 1), shift: many && shifts ? shiftReal / shifts : 0, expose: middle(shots.map((s) => (s.end - s.start) / 1000)) / middle(stops.flatMap((s) => s.slots.map((x) => x.expose))), arrive: (stops[0].turn.slew + stops[0].turn.settle) / stops[0].move };
  const length = clock, plotFrom = stops[0].turn.degrees > 1 ? stops[0].move : 0, curves = finish(xs.map((u) => u / length), rates, wheels, plotFrom / length);
  const start = shots[0].start, end = shots[shots.length - 1].end, sky = (v: Vec[]) => (t: number) => between(v[0], v[1], clamp((t - start) / (end - start), 0, 1));

  const at = (u: number): Moment => {
    const stop = stops.find((q) => u < ending(q)) || stops[stops.length - 1], x = u - stop.begin, now = read(curves, u / length), T = stop.turn, next = shots[stop.first];
    if (x < stop.move) {
      const k = x / stop.move, S = T.progress.length - 1, i = Math.min(S - 1, Math.floor(k * S)), f = k * S - i, done = mix(T.progress[i], T.progress[i + 1], f), seconds = k * (T.slew + T.settle);
      return { ...now, t: clamp(T.start + seconds * 1000, stop.before ? stop.before.end : -Infinity, next.start), mode: seconds < T.slew ? 'SLEW' : 'SETTLE', open: false, n: stop.first, stop, shot: shots[Math.max(0, stop.first - 1)], filter: stop.filter, arriving: stop.before || T.degrees < 1 ? 0 : 1 - done,
        at: between((stop.before || next).at, next.at, done), q: T.q.length ? between(T.q[i], T.q[i + 1], f) : between((stop.before || next).q, next.q, done) };
    }
    let i = stop.slots.findIndex((s) => u < s.begin + s.shift + s.expose); if (i < 0) i = stop.count - 1;
    const slot = stop.slots[i], shot = shots[stop.first + i], last = i ? shots[stop.first + i - 1] : shot, into = Math.max(0, u - slot.begin);
    if (into < slot.shift) {
      const k = into / slot.shift, done = ease(Math.min(1, k / slot.steady)), whole = (shot.slew + shot.settle) * 1000;
      return { ...now, t: Math.max(last.end, shot.start - whole) + k * Math.max(0, shot.start - Math.max(last.end, shot.start - whole)), mode: k < slot.steady ? 'SLEW' : 'SETTLE', open: false, n: shot.n - 1, stop, shot: last, filter: stop.filter, arriving: 0, at: between(last.at, shot.at, done), q: between(last.q, shot.q, done) };
    }
    return { ...now, t: mix(shot.start, shot.end, clamp((into - slot.shift) / slot.expose, 0, 1)), mode: 'IH', open: true, n: shot.n, stop, shot, filter: stop.filter, arriving: 0, at: shot.at, q: shot.q };
  };
  const fields = [...new Set(shots.map((s) => s.field))].map((f) => { const l = shots.filter((s) => s.field === f); return [0, 1].map((k) => l.reduce((s, x) => s + x.at[k], 0) / l.length) as [number, number]; });
  return { kind: 'shoot', live: false, id: facts.id, name: facts.name, facts, view: facts.view, center, zoom: 34 / facts.view, length, plotFrom, shots, stops, speed, order: [...new Set(shots.map((s) => s.filter))], outlines, fields, start, end, sun: sky(facts.sun), earth: sky(facts.earth), moon: sky(facts.moon), curves, at };
}
const made: Record<string, Show> = {};
export const shootOf = (id: string, speed: Speed): Show => { const facts = PICTURES.find((p) => p.id === id) || PICTURES[1], key = facts.id + speed; return (made[key] = made[key] || makeShoot(facts, speed)); };
export const SHOOTS = PICTURES.map((p) => shootOf(p.id, 'fast'));
// Where in the playback a shot is halfway done
export const playhead = (show: Show, n: number) => { const s = show.stops.find((q) => n <= q.first + q.count) || show.stops[show.stops.length - 1], slot = s.slots[clamp(n - s.first - 1, 0, s.count - 1)]; return slot.begin + slot.shift + slot.expose * 0.6; };
// The same instant of the shoot, when the viewer changes speed
export function carry(from: Show, to: Show, u: number) {
  const i = Math.max(0, from.stops.findIndex((s) => u < ending(s))), a = from.stops[u >= from.length ? from.stops.length - 1 : i], b = to.stops[a.i]; if (u >= from.length) return to.length;
  if (u < a.begin + a.move) return b.begin + (b.move * (u - a.begin)) / a.move;
  const k = Math.max(0, a.slots.findIndex((s) => u < s.begin + s.shift + s.expose)), p = a.slots[k], q = b.slots[k], x = u - p.begin;
  return x < p.shift ? q.begin + (q.shift * x) / p.shift : q.begin + q.shift + (q.expose * (x - p.shift)) / p.expose;
}

// ---------- Live: the same Show, made from the newest telemetry in the archive ----------
export type Channel<T = number> = { times: number[]; values: T[] };
export type LiveData = { mode: Channel<string>; filter: Channel<string>; q: Channel[]; rates: Channel[]; wheels: Channel[]; sun: Channel[]; earth: Channel[]; shots: { start: number; end: number; filter: string }[] };
export const LIVE_MINUTES = 20, LIVE_SECONDS = 40;

function reader<T>(c: Channel<T>) { let i = 0; return (t: number) => { while (i + 1 < c.times.length && c.times[i + 1] <= t) i++; return c.values[i]; }; }

export function makeLive(d: LiveData): Show | null {
  const all: Channel<unknown>[] = [d.mode, ...d.q, ...d.rates, ...d.wheels]; if (all.some((c) => c.times.length < 2) || d.sun.some((c) => !c.times.length) || d.earth.some((c) => !c.times.length)) return null;
  const end = Math.min(...all.map((c) => c.times[c.times.length - 1])), start = Math.max(end - LIVE_MINUTES * 60000, ...all.map((c) => c.times[0])), COUNT = 1200;
  const mode = reader(d.mode), filter = d.filter.times.length ? reader(d.filter) : () => '', q = d.q.map(reader), rate = d.rates.map(reader), wheel = d.wheels.map(reader), xs: number[] = [], rates: number[][] = [[], [], []], wheels: number[][] = [[], [], [], [], [], []];
  const list = Array.from({ length: COUNT }, (_, i) => {
    const t = mix(start, end, i / (COUNT - 1)); xs.push(i / (COUNT - 1)); rate.forEach((r, k) => rates[k].push(r(t) / RAD)); wheel.forEach((r, k) => wheels[k].push(r(t)));
    const raw = filter(t), id = raw.startsWith('POS_9') ? 'F146' : raw.slice(raw.lastIndexOf('_') + 1);
    return { t, mode: mode(t), q: q.map((r) => r(t)) as Quat, filter: ORDER.includes(id) ? id : undefined };
  });
  const mid = list[COUNT >> 1].q, axes = axesFrom(mid), a = aim(axes), center = axesAt(a.ra, a.dec, a.roll), ats = list.map((m) => offset(center, look(axesFrom(m.q))));
  const near = (t: number) => clamp(Math.round(((t - start) / (end - start)) * (COUNT - 1)), 0, COUNT - 1);
  const extent = Math.max(0.12, ...ats.flatMap((v) => v.map(Math.abs))), view = Math.min(9, 2.15 * (extent + 0.45)), outlines: Record<string, string> = {};
  const shots = d.shots.filter((s) => s.end > start && s.start < end).sort((x, y) => x.start - y.start).map((s, i): Shot => {
    const k = near((Math.max(s.start, start) + Math.min(s.end, end)) / 2), at = ats[k], spot = String(i); outlines[spot] = footprint(view, at, path2);
    return { n: i + 1, start: s.start, end: s.end, stop: 0, field: 0, filter: s.filter, q: list[k].q, guide: 0, temp: 0, wheels: [], star: '', degrees: 0, slew: 0, settle: 0, exposure: (s.end - s.start) / 1000, at, spot, peakRates: [], peakWheels: [] };
  });
  const curves = finish(xs, rates, wheels, 0), v = (c: Channel[]) => (t: number) => c.map((x) => reader(x)(t)) as Vec, sun = v(d.sun), earth = v(d.earth);
  const at = (u: number): Moment => {
    const x = clamp(u / LIVE_SECONDS, 0, 1) * (COUNT - 1), i = Math.min(COUNT - 2, Math.floor(x)), f = x - i, m = list[f > 0.5 ? i + 1 : i], t = mix(list[i].t, list[i + 1].t, f), shot = shots.find((s) => t >= s.start && t <= s.end);
    return { ...read(curves, x / (COUNT - 1)), t, mode: m.mode, open: !!shot, n: shots.filter((s) => s.start <= t).length, at: between(ats[i], ats[i + 1], f), arriving: 0, q: between(list[i].q, list[i + 1].q, f), shot, filter: shot?.filter || m.filter };
  };
  return { kind: 'live', live: true, speed: { turn: (end - start) / 1000 / LIVE_SECONDS, shift: 0, expose: 0, arrive: 0 }, id: 'live', name: { en: 'Live from the archive', es: 'En vivo desde el archivo' }, view, center, zoom: Math.min(34 / view, 26 / extent), length: LIVE_SECONDS, plotFrom: 0, shots, stops: [], order: [], outlines, fields: [], start, end, sun, earth, curves, at };
}

// ---------- The trip ----------
export const DAY = 864e5, ZERO = Date.parse(PATH[0][0]);
export let TRIP_END = Date.parse(PATH[PATH.length - 1][0]);
const trip = PATH.map(([time, x, y, km]) => ({ t: Date.parse(time), x, y, km }));
export const TRIP = trip;
// Adds the days that came after this page was written. trip.ts calls it with the daily file.
export function extendPath(rows: [string, number, number, number][]) { for (const [time, x, y, km] of rows) if (Date.parse(time) > TRIP_END) { trip.push({ t: Date.parse(time), x, y, km }); TRIP_END = Date.parse(time); } }
export function whereAt(t: number) {
  let i = trip.findIndex((p) => p.t >= t); if (i < 1) i = i === 0 ? 1 : trip.length - 1;
  const a = trip[i - 1], b = trip[i], k = clamp((t - a.t) / (b.t - a.t), 0, 1); return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), km: mix(a.km, b.km, k) };
}
export const speedAt = (t: number) => { const a = Math.max(ZERO, t - DAY), b = Math.min(TRIP_END, t + DAY); return (whereAt(b).km - whereAt(a).km) / ((b - a) / 1000); };

// Everything the panels show, worked out from one moment
export function telemetry(show: Show, m: Moment) {
  const ax = axesFrom(m.q), sun = show.sun(m.t), earth = show.earth(m.t), moon = show.moon?.(m.t), known = m.t <= TRIP_END, km = known ? whereAt(m.t).km : null;
  return { ax, aim: aim(ax), sun: sunAngles(ax, sun), earthAngle: angle(ax[0], earth), moonAngle: moon ? angle(ax[0], moon) : null, km, speed: known ? speedAt(m.t) : null, delay: km ? km / 299792.458 : null, body: Math.hypot(...m.rates), sunWay: inBody(show.center, sun), earthWay: inBody(show.center, earth), moonWay: moon ? inBody(show.center, moon) : null };
}
export type Telemetry = ReturnType<typeof telemetry>;
export type { Lang };

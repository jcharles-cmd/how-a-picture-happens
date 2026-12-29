// The trip between pictures: real readings from Sept 1 on, spacecraft health, and three moments to play. Each one is a Show, like the shoots.
import { type Text, type Vec } from './facts';
import { axesFrom, clamp, dot, mix, RAD, type Axes, type Quat } from './sky';
import { curvesOf, DAY, extendPath, telemetry, TRIP_END, ZERO, type Moment, type Show } from './show';
import one from './data/trip-1'; import two from './data/trip-2'; import health1 from './data/health-1'; import health2 from './data/health-2'; import modeDays from './data/modes'; import directions from './data/directions';
import turnRows from './data/moment-turn'; import safeRows from './data/moment-safe'; import stillRows from './data/moment-still';

export const MODES = ['ENG', 'SLEW', 'SETTLE', 'IH', 'UNLD', 'SAFE', 'TSA', 'MAN'];
const SEPT1 = Date.parse('2026-09-01T00:00:00Z'), NOON = SEPT1 + DAY / 2, STEP = DAY / 8, rows = [...one, ...two];
export const FIRST_READING = NOON; // the archive has nothing usable before 10:46 UTC that day

// ---------- Directions to the Sun, Earth and Moon ----------
const unit = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l) as Vec; };
const toward = (k: number) => (t: number): Vec => { const x = clamp((t - NOON) / DAY, 0, directions.length - 1), i = Math.min(directions.length - 2, Math.floor(x)); return unit([0, 1, 2].map((a) => mix(directions[i][k * 3 + a], directions[i + 1][k * 3 + a], x - i))); };
export const sunWay = toward(0), earthWay = toward(1), moonWay = toward(2);

// ---------- Health ----------
export type Health = { t: number; barrel: number; telescope: number; file: number; antenna: string; nearLimit: number; nearZero?: number; gyros: number };
const toHealth = (r: number[]): Health => ({ t: SEPT1 + r[0] * 1000, barrel: r[1] / 100, telescope: r[3] / 100, file: r[4], antenna: ['TRACK', 'SCI', 'STOP'][r[5]], nearLimit: r[6], nearZero: r[7], gyros: r[8] });
const checks = [...health1, ...health2].map(toHealth);
export function healthAt(t: number): Health | null { let lo = 0, hi = checks.length - 1; if (t < checks[0].t - 1) return null; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (checks[mid].t <= t + 1) lo = mid; else hi = mid; } return checks[hi].t <= t + 1 ? checks[hi] : checks[lo]; }

// ---------- The view: the Sun stays straight up, and Roman turns for real ----------
const POLE = [0, -0.39778, 0.91748]; // the pole of Earth's orbit
export function sunFrame(sun: Vec): Axes { const x = unit([POLE[1] * sun[2] - POLE[2] * sun[1], POLE[2] * sun[0] - POLE[0] * sun[2], POLE[0] * sun[1] - POLE[1] * sun[0]]); return [x, unit([sun[1] * x[2] - sun[2] * x[1], sun[2] * x[0] - sun[0] * x[2], sun[0] * x[1] - sun[1] * x[0]]), sun]; }
export const inFrame = (f: Axes, v: number[]) => f.map((a) => dot(a, v)) as Vec;
const flip = (q: number[]): Quat => [-q[0], -q[1], -q[2], q[3]];
const times = (a: number[], b: number[]): Quat => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const norm = (q: number[]) => { const l = Math.hypot(...q); return q.map((v) => v / l) as Quat; };
export function slerp(a: Quat, b: Quat, k: number): Quat { let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (c < 0) { c = -c; s = -1; } if (c > 0.99999) return norm(a.map((v, i) => mix(v, s * b[i], k))); const w = Math.acos(c), n = Math.sin(w); return a.map((v, i) => (Math.sin((1 - k) * w) * v + s * Math.sin(k * w) * b[i]) / n) as Quat; }
// The turn from a to q, made n times bigger
function enlarge(a: Quat, q: Quat, n: number): Quat { let d = times(flip(a), q); if (d[3] < 0) d = d.map((v) => -v) as Quat; const s = Math.hypot(d[0], d[1], d[2]); if (s < 1e-9) return q; const half = Math.atan2(s, d[3]) * n; return times(a, [...[0, 1, 2].map((i) => (d[i] / s) * Math.sin(half)), Math.cos(half)]); }

// ---------- One reading every 3 hours ----------
type Reading = { t: number; q: Quat; wheels: number[]; mode: string; rate: number; frozen: boolean };
const toReading = (r: number[], t: number): Reading => ({ t, q: norm(r.slice(0, 4)), wheels: r.slice(4, 10).map((v) => v / 10), mode: MODES[r[10]], rate: r[11] / 1e5, frozen: !!r[12] });
export const READINGS = rows.map((r, i) => toReading(r, NOON + i * STEP));
const daily = () => READINGS.filter((r) => Math.abs((r.t - NOON) % DAY) < 1000);
let DAILY = daily(); const smooth = (k: number) => k * k * (3 - 2 * k);
// The reading on screen. While the trip plays it changes once a day, so each one can be seen.
export function readingAt(t: number, playing: boolean): { now: Reading; pose: Quat } | null {
  if (t < NOON - STEP) return null; const list = playing ? DAILY : READINGS; let i = 0, hi = list.length - 1; while (i < hi) { const mid = (i + hi + 1) >> 1; if (list[mid].t <= t + 1) i = mid; else hi = mid - 1; }
  const now = list[i], next = list[Math.min(list.length - 1, i + 1)], x = next.t > now.t ? (t - now.t) / (next.t - now.t) : 0;
  return { now, pose: playing ? slerp(now.q, next.q, smooth(clamp((x - 0.45) / 0.55, 0, 1))) : now.q };
}

export let TRIP_DAYS = (TRIP_END - ZERO) / DAY;
const share = (t: number) => (t - ZERO) / (TRIP_END - ZERO);
const base = { live: false, speed: { turn: 0, shift: 0, expose: 0, arrive: 0 }, view: 1, zoom: 1, plotFrom: 0, shots: [], stops: [], order: [], outlines: {}, fields: [], sun: sunWay, earth: earthWay, moon: moonWay };
const makeTrip = (): Show => ({
  ...base, kind: 'trip', id: 'trip', name: { en: 'Launch to L2', es: 'Del lanzamiento a L2' }, center: sunFrame(sunWay(NOON)), length: TRIP_DAYS, start: ZERO, end: TRIP_END, at: () => { throw new Error('use tripMoment'); },
  curves: { ...curvesOf(READINGS.map((r) => share(r.t)), [], [0, 1, 2, 3, 4, 5].map((k) => READINGS.map((r) => r.wheels[k]))), left: [
    { id: 'barrel', color: '#74b4ff', xs: checks.map((h) => share(h.t)), values: checks.map((h) => h.barrel), lo: -45, hi: 25 }, { id: 'telescope', color: '#7fe3a3', xs: checks.map((h) => share(h.t)), values: checks.map((h) => h.telescope), lo: -45, hi: 25 }, { id: 'files', color: '#ffb454', xs: checks.map((h) => share(h.t)), values: checks.map((h) => h.file), lo: 0, hi: Math.max(27000, checks[checks.length - 1].file * 1.02) }] },
});
export let TRIP_SHOW = makeTrip();
export type Free = { axes: Axes; sun: Vec; earth: Vec; moon: Vec; dim: boolean };
const freeOf = (q: Quat, t: number, dim = false): Free => { const f = sunFrame(sunWay(t)), a = axesFrom(q); return { axes: a.map((v) => inFrame(f, v)) as Axes, sun: [0, 0, 1], earth: inFrame(f, earthWay(t)), moon: inFrame(f, moonWay(t)), dim }; };
export function tripMoment(t: number, playing: boolean): { m: Moment; free: Free } | null {
  const r = readingAt(t, playing); if (!r) return null; const { now, pose } = r;
  return { m: { t: now.t, mode: now.mode, open: false, n: 0, at: [0, 0], arriving: 0, q: now.q, rates: [now.rate, 0, 0], wheels: now.wheels, frozen: now.frozen }, free: freeOf(pose, now.t, now.frozen) };
}

// ---------- Three moments ----------
export const NO_DATA: Free = freeOf(READINGS[0].q, READINGS[0].t, true); // before the first reading, and while flying to a picture
export type Special = Show & { bigger: number; special: { title: Text; date: Text; tale: (m: Moment) => Text }; free: (m: Moment) => Free };
function makeMoment(id: string, from: string, data: number[][], times: number, bigger: number, special: Special['special'], name: Text): Special {
  const start = Date.parse(from), last = data[data.length - 1][0] / 10, length = last / times, xs = data.map((r) => r[0] / 10 / last), q = data.map((r) => norm(r.slice(1, 5)));
  const curves = curvesOf(xs, [0, 1, 2].map((k) => data.map((r) => r[5 + k] / 1e5)), [0, 1, 2, 3, 4, 5].map((k) => data.map((r) => r[8 + k] / 10)));
  const at = (u: number): Moment => {
    const x = clamp(u / length, 0, 1) * (data.length - 1), i = Math.min(data.length - 2, Math.floor(x)), f = x - i, m = data[f > 0.5 ? i + 1 : i], line = (l: number[][]) => l.map((v) => mix(v[i], v[i + 1], f));
    return { t: start + 1000 * mix(data[i][0], data[i + 1][0], f) / 10, mode: MODES[m[14]], open: false, n: 0, at: [0, 0], arriving: 0, q: slerp(q[i], q[i + 1], f), rates: line(curves.rates), wheels: line(curves.wheels), rebuilt: !!m[15] };
  };
  return { ...base, kind: 'moment', id, name, center: sunFrame(sunWay(start)), length, start, end: start + last * 1000, speed: { ...base.speed, turn: times }, curves, at, bigger, special, free: (m) => freeOf(enlarge(q[0], m.q, bigger), start) };
}
export const MOMENTS: Special[] = [
  makeMoment('turn', '2026-09-01T16:31:00.153Z', turnRows, 15, 25, { title: { en: 'First turn', es: 'Primer giro' }, date: { en: 'Sept 1', es: '1 sep' }, tale: (m) => (m.mode === 'SLEW' ? { en: 'Roman tips 1° in under a minute. Watch pitch and the wheels jump together.', es: 'Roman se inclina 1° en menos de un minuto. Mira cómo saltan a la vez el cabeceo y las ruedas.' } : m.t < Date.parse('2026-09-01T16:32:20Z') ? { en: 'Two days after launch, Roman is about to make the first turn in the public record.', es: 'Dos días después del lanzamiento, Roman va a hacer el primer giro del registro público.' } : { en: 'Done. The wheels keep their new speeds until the next turn.', es: 'Listo. Las ruedas guardan su nueva velocidad hasta el próximo giro.' }) }, { en: 'First recorded turn', es: 'Primer giro registrado' }),
  makeMoment('safe', '2026-09-02T17:31:00.153Z', safeRows, 30, 1, { title: { en: 'Safe mode', es: 'Modo seguro' }, date: { en: 'Sept 2', es: '2 sep' }, tale: (m) => (m.mode === 'TSA' ? { en: 'Roman turns its solar panels to face the Sun.', es: 'Roman gira sus paneles solares hacia el Sol.' } : m.mode === 'SAFE' ? { en: 'Roman reports SAFE. The public data does not say why.', es: 'Roman reporta SAFE. Los datos públicos no dicen por qué.' } : m.t < Date.parse('2026-09-02T17:40:00Z') ? { en: 'Three days after launch, holding steady. Then the mode changes.', es: 'Tres días después del lanzamiento, todo quieto. Entonces cambia el modo.' } : { en: 'SAFE is over. Roman is back in its engineering mode, panels to the Sun.', es: 'Terminó SAFE. Roman vuelve a su modo de ingeniería, con los paneles al Sol.' }) }, { en: 'First time in SAFE', es: 'Primera vez en SAFE' }),
  makeMoment('still', '2026-09-22T14:58:30.153Z', stillRows, 15, 25, { title: { en: 'First long hold', es: 'Primera espera larga' }, date: { en: 'Sept 22', es: '22 sep' }, tale: (m) => (m.mode === 'SLEW' ? { en: 'One small turn, under 1°.', es: 'Un giro pequeño, de menos de 1°.' } : m.mode === 'SETTLE' ? { en: 'Settling. The last wobble dies out.', es: 'Se asienta. Se apaga el último temblor.' } : m.mode === 'IH' ? { en: 'Now it holds still, and it stays that way for more than 8 hours.', es: 'Ahora se queda quieto, y así sigue por más de 8 horas.' } : { en: 'Roman is about to start its first long stretch in IH, the mode it holds during pictures.', es: 'Roman está por empezar su primer rato largo en IH, el modo que usa durante las fotos.' }) }, { en: 'First long hold', es: 'Primera espera larga' }),
];
export const momentOf = (id: string) => MOMENTS.find((s) => s.id === id);

// ---------- Mode by day ----------
export const MODE_COLORS = ['#7fe3a3', '#ffb454', '#55647f', '#ff4f6d', '#c3cddb'];
const toDay = (d: number[], i: number) => ({ t: SEPT1 + i * DAY, parts: d.map((v) => v / 1440) });
export const MODE_DAYS = modeDays.map(toDay);
export const SAFES = ['2026-09-02T17:33:42Z', '2026-09-03T09:31:43Z', '2026-09-18T21:35:39Z'].map((s) => Date.parse(s));

// ---------- The days since this page was written ----------
// One daily file from the project's GitHub folder, in the same units as src/data. readings: seconds since Sept 1, then the same columns as trip-1. modes and directions: day number first.
export type Session = { start: number; end: number; shots: number; filters: string[]; ra: number; dec: number; program: string };
export type Extra = { made: string; readings: number[][]; health: number[][]; modes: number[][]; directions: number[][]; path: [string, number, number, number][]; safes: string[]; recent: Session[] };
export function extendTrip(x: Extra) {
  const lastReading = READINGS[READINGS.length - 1].t, lastCheck = checks[checks.length - 1].t;
  READINGS.push(...x.readings.map(([s, ...r]) => toReading(r, SEPT1 + s * 1000)).filter((r) => r.t > lastReading)); checks.push(...x.health.map(toHealth).filter((h) => h.t > lastCheck)); DAILY = daily();
  for (const [i, ...d] of x.directions) if (i === directions.length) (directions as number[][]).push(d);
  for (const [i, ...d] of x.modes) { while (MODE_DAYS.length < i) MODE_DAYS.push(toDay([0, 0, 0, 0, 0], MODE_DAYS.length)); MODE_DAYS[i] = toDay(d, i); } // a day the archive has not filled in stays empty
  for (const s of x.safes) if (!SAFES.includes(Date.parse(s))) SAFES.push(Date.parse(s));
  extendPath(x.path); TRIP_DAYS = (TRIP_END - ZERO) / DAY; TRIP_SHOW = makeTrip();
}
export { telemetry, RAD };

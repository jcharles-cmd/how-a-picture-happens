// Is Roman's target above you? Sky positions worked out from the pointing, the clock and a city. Checked against astropy: see test/sky.ts.
import { BORDERS, NAMES } from './data/sky-map';
import { clamp, RAD } from './sky';
import type { Lang } from './facts';

export type City = { id: string; name: string; lat: number; lon: number; zone: string };
export const CITIES: City[] = ([
  ['austin', 'Austin', 30.27, -97.74, 'America/Chicago'], ['brownsville', 'Brownsville', 25.9, -97.5, 'America/Chicago'], ['matamoros', 'Matamoros', 25.87, -97.5, 'America/Matamoros'], ['houston', 'Houston', 29.76, -95.37, 'America/Chicago'], ['chicago', 'Chicago', 41.88, -87.63, 'America/Chicago'],
  ['newyork', 'New York', 40.71, -74.01, 'America/New_York'], ['miami', 'Miami', 25.76, -80.19, 'America/New_York'], ['baltimore', 'Baltimore', 39.29, -76.61, 'America/New_York'], ['denver', 'Denver', 39.74, -104.99, 'America/Denver'], ['losangeles', 'Los Angeles', 34.05, -118.24, 'America/Los_Angeles'], ['toronto', 'Toronto', 43.65, -79.38, 'America/Toronto'],
  ['mexico', 'Ciudad de México', 19.43, -99.13, 'America/Mexico_City'], ['monterrey', 'Monterrey', 25.69, -100.32, 'America/Monterrey'], ['bogota', 'Bogotá', 4.71, -74.07, 'America/Bogota'], ['lima', 'Lima', -12.05, -77.04, 'America/Lima'], ['salta', 'Salta', -24.79, -65.41, 'America/Argentina/Salta'], ['buenosaires', 'Buenos Aires', -34.6, -58.38, 'America/Argentina/Buenos_Aires'], ['santiago', 'Santiago', -33.45, -70.67, 'America/Santiago'], ['saopaulo', 'São Paulo', -23.55, -46.63, 'America/Sao_Paulo'],
  ['london', 'London', 51.51, -0.13, 'Europe/London'], ['madrid', 'Madrid', 40.42, -3.7, 'Europe/Madrid'], ['berlin', 'Berlin', 52.52, 13.4, 'Europe/Berlin'], ['cairo', 'Cairo', 30.04, 31.24, 'Africa/Cairo'], ['nairobi', 'Nairobi', -1.29, 36.82, 'Africa/Nairobi'], ['johannesburg', 'Johannesburg', -26.2, 28.05, 'Africa/Johannesburg'], ['mumbai', 'Mumbai', 19.08, 72.88, 'Asia/Kolkata'], ['singapore', 'Singapore', 1.35, 103.82, 'Asia/Singapore'], ['tokyo', 'Tokyo', 35.68, 139.69, 'Asia/Tokyo'], ['sydney', 'Sydney', -33.87, 151.21, 'Australia/Sydney'], ['auckland', 'Auckland', -36.85, 174.76, 'Pacific/Auckland'],
] as [string, string, number, number, string][]).map(([id, name, lat, lon, zone]) => ({ id, name, lat, lon, zone }));
// The first city on the list that shares the viewer's clock. Nothing asks where the viewer is.
export const nearby = () => { let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* keep the first city */ } return (CITIES.find((c) => c.zone === zone) || CITIES[0]).id; };

const century = (t: number) => (t - Date.parse('2000-01-01T12:00:00Z')) / 864e5 / 36525, turn = (v: number) => ((v % 360) + 360) % 360;
// Carries a position from the year 2000 to another date, because Earth's axis slowly wobbles (IAU 1976)
export function precess(ra: number, dec: number, T: number): [number, number] {
  const s = 1 / 3600, a = (2306.2181 * T + 0.30188 * T * T + 0.017998 * T ** 3) * s * RAD, z = (2306.2181 * T + 1.09468 * T * T + 0.018203 * T ** 3) * s * RAD, h = (2004.3109 * T - 0.42665 * T * T - 0.041833 * T ** 3) * s * RAD, r = ra * RAD + a, d = dec * RAD;
  const A = Math.cos(d) * Math.sin(r), B = Math.cos(h) * Math.cos(d) * Math.cos(r) - Math.sin(h) * Math.sin(d), C = Math.sin(h) * Math.cos(d) * Math.cos(r) + Math.cos(h) * Math.sin(d);
  return [turn((Math.atan2(A, B) + z) / RAD), Math.asin(clamp(C, -1, 1)) / RAD];
}
export function constellation(ra: number, dec: number, lang: Lang) { const [r, d] = precess(ra, dec, (1875 - 2000) / 100), h = (r / 15) * 1e4, row = BORDERS.find(([a, b, low]) => d * 1e4 >= low && h >= a && h < b)!; return NAMES[row[3]][lang === 'en' ? 0 : 1]; }

// Direction of north's hour angle: how far the sky has turned over a place
const sidereal = (t: number, lon: number) => { const T = century(t); return turn(280.46061837 + 360.98564736629 * T * 36525 + 0.000387933 * T * T + lon); };
export type Seen = { alt: number; az: number };
export function above(ra: number, dec: number, t: number, city: City): Seen { const [r, d] = precess(ra, dec, century(t)); return level(r, d, t, city); }
function level(r: number, d: number, t: number, { lat, lon }: City): Seen {
  const H = (sidereal(t, lon) - r) * RAD, p = lat * RAD, q = d * RAD, alt = Math.asin(clamp(Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(H), -1, 1));
  return { alt: alt / RAD, az: turn(Math.atan2(-Math.cos(q) * Math.sin(H), Math.sin(q) * Math.cos(p) - Math.cos(q) * Math.cos(H) * Math.sin(p)) / RAD) };
}
export function sunAt(t: number): [number, number] { // good to about a hundredth of a degree
  const n = century(t) * 36525, g = (357.528 + 0.9856003 * n) * RAD, l = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = (23.439 - 4e-7 * n) * RAD;
  return [turn(Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD), Math.asin(Math.sin(e) * Math.sin(l)) / RAD];
}
export const sunOver = (t: number, city: City) => level(...sunAt(t), t, city);

// Everything the card says about one place and one time. dark: the Sun is at least 12 degrees down.
export function outlook(ra: number, dec: number, t: number, city: City) {
  const now = above(ra, dec, t, city), sun = sunOver(t, city), light = sun.alt > -0.8 ? 'day' : sun.alt > -12 ? 'dusk' : 'night'; let rises = 0, sets = 0, best = 0, high = 0, was = now.alt > 0;
  for (let m = 2; m <= 1440; m += 2) { const at = t + m * 60000, up = above(ra, dec, at, city).alt; if (up > 0 && !was && !rises) rises = at; if (up <= 0 && was && !sets) sets = at; was = up > 0; if (up > high && up > 1 && sunOver(at, city).alt < -12) { high = up; best = at; } }
  return { now, sun, light: light as 'day' | 'dusk' | 'night', rises, sets, best, high };
}

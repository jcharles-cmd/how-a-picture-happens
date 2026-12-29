// Pointing math. Axes on the telescope: x = where it looks (roll axis), y = sideways (pitch axis), z = the solar panel side (yaw axis).
import { CAMERA, type Vec } from './facts';
export type Quat = [number, number, number, number];
export type Axes = [Vec, Vec, Vec];
export const RAD = Math.PI / 180;
export const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const between = <T extends number[]>(a: T, b: T, k: number) => a.map((v, i) => mix(v, b[i], k)) as T;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const angle = (a: number[], b: number[]) => Math.acos(clamp(dot(a, b) / Math.hypot(a[0], a[1], a[2]) / Math.hypot(b[0], b[1], b[2]), -1, 1)) / RAD;

// The telescope's axes on the sky, from right ascension, declination and roll in degrees
export function axesAt(ra: number, dec: number, roll: number): Axes {
  const a = ra * RAD, d = dec * RAD, p = roll * RAD;
  const north = [-Math.sin(d) * Math.cos(a), -Math.sin(d) * Math.sin(a), Math.cos(d)], east = [-Math.sin(a), Math.cos(a), 0];
  return [[Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)], north.map((n, i) => east[i] * Math.cos(p) - n * Math.sin(p)) as Vec, north.map((n, i) => n * Math.cos(p) + east[i] * Math.sin(p)) as Vec];
}
// The same axes, from Roman's own attitude quaternion (scalar last)
export function axesFrom(q: number[]): Axes {
  const l = Math.hypot(...q), [x, y, z, w] = q.map((v) => v / l);
  return [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
}
// Where the camera looks: it sits a little off the telescope's own axis
export const look = (ax: Axes) => [0, 1, 2].map((i) => ax[0][i] * CAMERA[0] + ax[1][i] * CAMERA[1] + ax[2][i] * CAMERA[2]) as Vec;
export function aim(ax: Axes) {
  const f = look(ax), ra = Math.atan2(f[1], f[0]), dec = Math.asin(f[2]);
  const north = [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)], east = [-Math.sin(ra), Math.cos(ra), 0];
  return { ra: (ra / RAD + 360) % 360, dec: dec / RAD, roll: (Math.atan2(dot(ax[2], east), dot(ax[2], north)) / RAD + 360) % 360 };
}
// Offset of a direction from a frame's center, in degrees: sideways, and toward the panels
export function offset(center: Axes, f: Vec): [number, number] { const k = dot(f, center[0]); return [dot(f, center[1]) / k / RAD, dot(f, center[2]) / k / RAD]; }
// Sun pitch: 0 when the Sun is straight above the panels, plus when Roman leans away from it. Sun roll: tilt around the line of sight.
export const sunAngles = (ax: Axes, sun: Vec) => ({ pitch: angle(ax[0], sun) - 90, roll: Math.atan2(dot(ax[1], sun), dot(ax[2], sun)) / RAD });
export const inBody = (ax: Axes, v: Vec) => ax.map((q) => dot(q, v)) as Vec;

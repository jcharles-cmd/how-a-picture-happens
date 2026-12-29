// The Roman spacecraft. Every size here was measured from NASA's public 3D-print model of Roman (NASA-3D-Resources); colors follow NASA's photos of the finished observatory.
// Measured in that model's own units: x along the telescope, y sideways, z toward the solar panels.
import * as THREE from 'three';

export const SIZE = 0.0168, place = ([x, y, z]: number[]): [number, number, number] => [(x + 4) * SIZE, (y + 1) * SIZE, (z + 36) * SIZE];
type P = [number, number]; type V3 = number[];
type Paint = 'cells' | 'blanket' | 'bright' | 'black' | 'dark' | 'white' | 'metal' | 'glass';
export const GIMBAL: V3 = [-112, -1, 20];

function canvas(w: number, h: number, draw: (pen: CanvasRenderingContext2D) => void, color: boolean) {
  const el = document.createElement('canvas'); el.width = w; el.height = h; draw(el.getContext('2d')!); const map = new THREE.CanvasTexture(el); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; if (color) map.colorSpace = THREE.SRGBColorSpace; return map;
}
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// Solar cells: almost black, with the red-orange sheet showing in the gaps
const cellMap = () => canvas(512, 512, (p) => { const r = random(7); p.fillStyle = '#7d2a18'; p.fillRect(0, 0, 512, 512); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { p.fillStyle = ['#130f14', '#171217', '#100d12', '#1a1418'][Math.floor(r() * 4)]; p.fillRect(i * 64 + 1, j * 32 + 1, 62, 30); p.fillStyle = 'rgba(170,160,175,.10)'; p.fillRect(i * 64 + 21, j * 32 + 2, 1, 28); p.fillRect(i * 64 + 42, j * 32 + 2, 1, 28); } }, true);
// Wrinkles for the thermal blankets
const wrinkles = () => canvas(256, 256, (p) => { const r = random(11); p.fillStyle = '#808080'; p.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const x = r() * 256, y = r() * 256, a = r() * Math.PI, l = 14 + r() * 60, up = r() > 0.5; for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { p.strokeStyle = up ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)'; p.lineWidth = 2 + r() * 7; p.beginPath(); p.moveTo(x + dx, y + dy); p.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.5 + r() * 12, y + dy + Math.sin(a) * l * 0.5, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); p.stroke(); } } }, false);

// Collects flat faces by color, so the whole spacecraft draws in a handful of steps
class Parts {
  faces: Partial<Record<Paint, { at: number[]; normal: number[]; uv: number[] }>> = {};
  tri(paint: Paint, a: V3, b: V3, c: V3, n?: V3[]) {
    const f = (this.faces[paint] = this.faces[paint] || { at: [], normal: [], uv: [] }), [A, B, C] = [a, b, c].map((v) => new THREE.Vector3(...place(v))), flat = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)).normalize(), k = Math.abs(flat.z) > 0.7 ? [0, 1] : Math.abs(flat.x) > 0.7 ? [1, 2] : [0, 2];
    [a, b, c].forEach((v, i) => { f.at.push(...place(v)); f.normal.push(...(n ? n[i] : flat.toArray())); f.uv.push(v[k[0]] / 34, v[k[1]] / 34); });
  }
  flat(paint: Paint, points: V3[]) { const o = points[0]; for (let i = 1; i < points.length - 1; i++) this.tri(paint, o, points[i], points[i + 1]); }
  // Walls between two outlines with the same number of corners, one at x0 and one at x1
  loft(paint: Paint, x0: number, a: P[], x1: number, b: P[], ends: [Paint | null, Paint | null] = [null, null]) {
    a.forEach((p, i) => { const j = (i + 1) % a.length; this.flat(paint, [[x0, ...p], [x1, ...b[i]], [x1, ...b[j]], [x0, ...a[j]]]); });
    if (ends[0]) this.flat(ends[0], a.map((p) => [x0, ...p])); if (ends[1]) this.flat(ends[1], b.map((p) => [x1, ...p]));
  }
  // A flat plate seen from above: an outline in x and y, between two heights
  plate(outline: P[], z0: number, z1: number, top: Paint, under: Paint, edge: Paint) { this.flat(top, outline.map(([x, y]) => [x, y, z1])); this.flat(under, outline.map(([x, y]) => [x, y, z0])); outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; this.flat(edge, [[...p, z0], [...q, z0], [...q, z1], [...p, z1]]); }); }
  // A round tube or cone from a to b
  rod(paint: Paint, a: V3, b: V3, r0: number, r1 = r0, sides = 10, caps = false) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), way = B.clone().sub(A).normalize(), u = new THREE.Vector3(0, 0, 1).cross(way); if (u.length() < 0.05) u.set(1, 0, 0); u.normalize(); const w = way.clone().cross(u), ring = (o: THREE.Vector3, r: number) => Array.from({ length: sides }, (_, i) => { const t = (i / sides) * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); return { p: o.clone().addScaledVector(n, r).toArray(), n: n.toArray() }; }), s = ring(A, r0), e = ring(B, r1);
    s.forEach((p, i) => { const j = (i + 1) % sides; this.tri(paint, p.p, s[j].p, e[j].p, [p.n, s[j].n, e[j].n]); this.tri(paint, p.p, e[j].p, e[i].p, [p.n, e[j].n, e[i].n]); });
    if (caps) { this.flat(paint, s.map((v) => v.p)); this.flat(paint, e.map((v) => v.p)); }
  }
}
const mirrored = (outline: P[]): P[] => outline.map(([x, y]) => [x, -2 - y]);
const hexagon = (top: number, half: number, wide: number, bottom: number): P[] => [[-1 - half, top], [-1 + half, top], [-1 + wide, -36], [-1 + half, bottom], [-1 - half, bottom], [-1 - wide, -36]];

function shape() {
  const s = new Parts();
  // Solar panels: two rows of three. The two middle ones are fixed, the outer four unfolded after launch.
  const outerLow: P[] = [[-52, 22.3], [7.6, 22.3], [7.6, 65], [-52, 65]], outerHigh: P[] = [[8.6, 19.2], [47, 19.2], [68, 27], [68, 51], [22, 65.5], [8.6, 65.5]], flap: P[] = [[-79, 20.5], [-52.8, 20.5], [-52.8, 61], [-89, 61], [-89, 56], [-79, 42]];
  for (const p of [outerLow, outerHigh]) for (const q of [p, mirrored(p)]) s.plate(q, 0, 1.6, 'cells', 'black', 'metal');
  s.plate([[-52, -21.8], [7.6, -21.8], [7.6, 19.8], [-52, 19.8]], 0, 1.6, 'cells', 'black', 'metal'); s.plate([[8.6, -18.6], [47, -18.6], [54, -15.5], [68, -8.5], [68, 6.5], [54, 13.5], [47, 16.6], [8.6, 16.6]], 0, 1.6, 'cells', 'black', 'metal');
  for (const q of [flap, mirrored(flap)]) s.plate(q, -0.6, 1, 'blanket', 'black', 'metal'); // the lower sun shades
  for (const x of [-37, -8, 17, 36]) for (const y of x < 8 ? [21, -23] : [17.9, -19.9]) s.plate([[x - 1.6, y - 2.6], [x + 1.6, y - 2.6], [x + 1.6, y + 2.6], [x - 1.6, y + 2.6]], 1.6, 2.3, 'metal', 'metal', 'metal'); // hinges
  for (const y of [-49, 42, -1]) for (const x of [-34, 26]) s.plate([[x - 2, y - 3.4], [x + 2, y - 3.4], [x + 2, y + 3.4], [x - 2, y + 3.4]], 1.6, 1.9, 'white', 'white', 'white');
  // Spacecraft bus: six sides, holding the wheels, computers and radios
  const bus: P[] = [[-18, 3], [16, 3], [20, 0], [41.5, -38], [41.5, -41], [25, -69], [21, -72.5], [-23, -72.5], [-27, -69], [-43.5, -41], [-43.5, -38], [-22, 0]];
  s.loft('bright', -79, bus, -52.5, bus, ['blanket', 'dark']);
  for (const x of [-77.5, -55]) s.loft('metal', x, bus.map(([y, z]) => [-1 + (y + 1) * 1.012, -35 + (z + 35) * 1.012]), x + 1.4, bus.map(([y, z]) => [-1 + (y + 1) * 1.012, -35 + (z + 35) * 1.012]));
  s.rod('metal', [-79, -1, -36], [-96, -1, -36], 26, 31, 48); s.rod('dark', [-79.2, -1, -36], [-95.9, -1, -36], 25.2, 30.2, 48); // the ring that held it to the rocket
  // Antenna boom
  s.rod('metal', [-79, -1, -14], [-98, -1, -17], 1.5); s.rod('metal', [-98, -1, -17.4], [-112, -1, 19], 1.6); s.rod('dark', [-98, -4, -17], [-98, 2, -17], 2.4, 2.4, 14, true); s.rod('dark', [-112, -4, 18], [-112, 2, 18], 2.6, 2.6, 14, true);
  // Instrument bay: an open frame between the bus and the telescope
  for (const y of [-18, 16]) s.rod('metal', [-52.5, y, -2.5], [-20, y, -2.5], 1.3); for (const y of [-37.5, 35.5]) s.rod('metal', [-52.5, y, -35.5], [-20, y, -35.5], 1.3); for (const y of [-18, 16]) s.rod('metal', [-52.5, y, -68], [-20, y, -68], 1.3);
  for (const k of [-1, 1]) { s.rod('metal', [-52, -1 + k * 36, -33], [-20, -1 + k * 18, -5], 1.3); s.rod('metal', [-52, -1, -3], [-20, -1 + k * 16, -3], 1.2); s.rod('metal', [-36, -1 + k * 18, -2.5], [-36, -1 + k * 18, -34], 1.1); s.rod('metal', [-52, -1 + k * 17, -68], [-20, -1 - k * 6, -68], 1.2); s.rod('metal', [-52, -1 + k * 18, -5], [-36, -1 + k * 18, -32], 1); }
  s.loft('dark', -30, hexagon(-14, 13, 26, -58), -20, hexagon(-10, 14, 30, -62), ['dark', 'dark']);
  const boxA: P[] = [[-14.5, -32.5], [-5, -57], [-33, -68], [-43, -44]], boxB: P[] = [[8, -29.5], [37, -46], [26, -68], [-5, -51.5]]; // the two instruments. The camera is the one on the +y side.
  s.loft('bright', -49.5, boxA, -29, boxA, ['bright', 'bright']); s.loft('bright', -29, [[-20, -19], [-7, -14], [2, -38], [-11, -43]], -20, [[-20, -19], [-7, -14], [2, -38], [-11, -43]], ['bright', 'bright']); s.loft('bright', -46, boxB, -20, boxB, ['bright', 'bright']);
  s.flat('white', [[-47.5, -43.6, -46], [-31, -43.6, -46], [-31, -35, -66], [-47.5, -35, -66]].map(([x, y, z]) => [x, y - 0.5, z])); // the near instrument's radiator
  s.flat('black', [[-52, 43, -37.5], [-12, 43, -37.5], [-12, 22, -73], [-52, 22, -73]]); s.flat('black', [[-12, 37.5, -47], [-3, 37.5, -47], [-3, 29, -62], [-12, 29, -62]]); // the camera's radiators
  // Outer barrel: six sides, wrapped in blankets, a little narrower at the front
  const aft = hexagon(-1, 19, 39.5, -71), front = hexagon(-5, 15, 30.5, -65), between = (k: number, grow = 0): P[] => aft.map(([y, z], i) => { const Y = y + (front[i][0] - y) * k, Z = z + (front[i][1] - z) * k, l = Math.hypot(Y + 1, Z + 36); return [Y + ((Y + 1) / l) * grow, Z + ((Z + 36) / l) * grow]; });
  s.loft('blanket', -20, aft, -9, aft, ['dark', 'blanket']); s.loft('blanket', -9, between(0.12), 50, front);
  for (const [x, k] of [[14.5, 0.5], [40.5, 0.88]] as P[]) { s.loft('bright', x, between(k, 1.7), x + 2.4, between(k + 0.03, 1.7), ['bright', 'bright']); }
  for (let i = 0; i < 6; i++) { const a = between(0.12, 0.3)[i], b = between(1, 0.3)[i]; s.rod('bright', [-9, ...a], [50, ...b], 0.9, 0.9, 6); }
  // Front face with its round opening, then the inside of the telescope
  const N = 48, circle = Array.from({ length: N }, (_, i) => { const t = ((i + 0.5) / N) * Math.PI * 2; return [-1 + 24.5 * Math.cos(t), -36 + 24.5 * Math.sin(t)] as P; });
  const edge = (t: number): P => { const d = [Math.cos(t), Math.sin(t)]; let best = 1e9; front.forEach((p, i) => { const q = front[(i + 1) % 6], ex = q[0] - p[0], ez = q[1] - p[1], den = d[0] * ez - d[1] * ex; if (Math.abs(den) < 1e-9) return; const r = ((p[0] + 1) * ez - (p[1] + 36) * ex) / den, k = Math.abs(ex) > Math.abs(ez) ? (-1 + r * d[0] - p[0]) / ex : (-36 + r * d[1] - p[1]) / ez; if (r > 0 && k > -0.001 && k < 1.001) best = Math.min(best, r); }); return [-1 + best * d[0], -36 + best * d[1]]; };
  circle.forEach((p, i) => { const j = (i + 1) % N, t = ((i + 0.5) / N) * Math.PI * 2, t2 = t + (Math.PI * 2) / N; s.flat('dark', [[50, ...p], [50, ...edge(t)], [50, ...edge(t2)], [50, ...circle[j]]]); });
  s.rod('black', [-10, -1, -36], [50, -1, -36], 24.5, 24.5, 48); for (let x = 2; x < 48; x += 5) s.rod('dark', [x, -1, -36], [x + 0.8, -1, -36], 24.4, 23.2, 48);
  s.flat('glass', circle.map((p) => [-9, ...p])); s.rod('dark', [42, -1, -36], [49, -1, -36], 4, 3.4, 18, true);
  for (let i = 0; i < 6; i++) { const t = (i * Math.PI) / 3 + Math.PI / 2, d = [Math.cos(t), Math.sin(t)]; s.rod('dark', [2, -1 + 22 * d[0], -36 + 22 * d[1]], [43, -1 + 4 * d[0], -36 + 4 * d[1]], 0.8, 0.8, 6); }
  s.loft('blanket', 49, [[-11, -65], [9, -65], [5, -77], [-7, -77]], 51, [[-11, -65], [9, -65], [5, -77], [-7, -77]], ['blanket', 'blanket']);
  // The cover that opened like a visor: silver outside, black inside
  for (const [paint, inset] of [['blanket', 0], ['black', 1]] as [Paint, number][]) for (const k of [-1, 1]) {
    const y = (v: number) => -1 + k * (v - inset), ridge: V3[] = [[51, -1, -4.5 - inset], [120, -1, 1 - inset]], shoulder: V3[] = [[51, y(26), -16 - inset * 0.4], [114, y(25), -11 - inset * 0.4]];
    s.flat(paint, [ridge[0], ridge[1], shoulder[1], shoulder[0]]); s.flat(paint, [shoulder[0], shoulder[1], [80, y(28.5), -41], [51, y(29.5), -43]]);
  }
  for (const k of [-1, 1]) { s.rod('metal', [51, -1 + k * 25.6, -16], [114, -1 + k * 24.6, -11], 0.7, 0.7, 6); s.rod('metal', [80, -1 + k * 28.4, -41], [114, -1 + k * 24.8, -11], 0.6, 0.6, 6); s.rod('metal', [114, -1 + k * 24.8, -11], [120, -1, 1], 0.6, 0.6, 6); }
  return s.faces;
}

export function buildRoman() {
  const craft = new THREE.Group(), bump = wrinkles(), look: Record<Paint, THREE.MeshStandardMaterialParameters> = {
    cells: { map: cellMap(), roughness: 0.4, metalness: 0.1, color: 0xffffff, envMapIntensity: 0.5 }, blanket: { color: 0xa6a7ad, metalness: 0.68, roughness: 0.44, bumpMap: bump, bumpScale: 0.9 }, bright: { color: 0xc3c6cf, metalness: 0.6, roughness: 0.45, bumpMap: bump, bumpScale: 0.35 },
    black: { color: 0x23252d, metalness: 0.25, roughness: 0.55, bumpMap: bump, bumpScale: 0.8 }, dark: { color: 0x3b3f49, metalness: 0.5, roughness: 0.55 }, white: { color: 0xf3f5f8, metalness: 0, roughness: 0.6 }, metal: { color: 0xb9bec8, metalness: 0.75, roughness: 0.35 }, glass: { color: 0x7d8cab, metalness: 1, roughness: 0.2 } };
  for (const [paint, f] of Object.entries(shape()) as [Paint, { at: number[]; normal: number[]; uv: number[] }][]) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(f.normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2));
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...look[paint] })); mesh.castShadow = mesh.receiveShadow = true; craft.add(mesh);
  }
  // The dish turns on its own, to keep facing Earth. It is built pointing up its own y axis.
  const dish = new THREE.Group(), bowl = new THREE.Mesh(new THREE.SphereGeometry(19.4 * SIZE, 40, 12, 0, Math.PI * 2, Math.PI - 1.066, 1.066), new THREE.MeshStandardMaterial({ color: 0xe6e9ef, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.25 })); bowl.position.y = (19.4 + 5) * SIZE; bowl.castShadow = bowl.receiveShadow = true; dish.add(bowl);
  const stem = new THREE.MeshStandardMaterial({ color: 0x9aa0ac, metalness: 0.7, roughness: 0.4 }), piece = (a: V3, b: V3, r: number) => { const A = new THREE.Vector3(...a).multiplyScalar(SIZE), B = new THREE.Vector3(...b).multiplyScalar(SIZE), m = new THREE.Mesh(new THREE.CylinderGeometry(r * SIZE, r * SIZE, A.distanceTo(B), 8), stem); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); m.castShadow = true; dish.add(m); };
  piece([0, -1, 0], [0, 5.5, 0], 2.2); piece([0, 15.5, 0], [0, 17, 0], 2.6); for (let i = 0; i < 3; i++) { const t = (i * 2 * Math.PI) / 3; piece([10 * Math.cos(t), 8.2, 10 * Math.sin(t)], [1.5 * Math.cos(t), 16, 1.5 * Math.sin(t)], 0.5); }
  return { craft, dish, plain: () => craft.children.forEach((m) => { const k = (m as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (k?.bumpMap) { k.bumpMap = null; k.needsUpdate = true; } }) };
}
// A soft room of light to reflect in the metal, made once
export function reflections(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene(), wall = (color: number, power: number, at: V3, size: V3) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...(size as [number, number, number])), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) })); m.position.set(at[0], at[1], at[2]); room.add(m); };
  const shell = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x141a28, side: THREE.BackSide })); room.add(shell); wall(0xfff0dc, 5, [0, 0, 9.5], [9, 9, 0.2]); wall(0xc3cde2, 1.7, [-3, -9.5, -2], [12, 0.2, 7]); wall(0xc3cde2, 0.8, [-9.5, 0, 0], [0.2, 9, 5]); wall(0x7f8aa4, 0.7, [0, 9.5, 0], [12, 0.2, 5]);
  const maker = new THREE.PMREMGenerator(renderer), made = maker.fromScene(room, 0.03); maker.dispose(); room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); return made;
}

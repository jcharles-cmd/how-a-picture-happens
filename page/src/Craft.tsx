// Roman in 3D. Its camera matches the drawing around it exactly, so the light beam and the labels stay attached.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildRoman, GIMBAL, place, reflections } from './roman';
import { RAD } from './sky';

export type View = { w: number; h: number; photo: [number, number, number]; at: [number, number]; scale: number; yaw: number; tilt: number };
export type Pose = { up: number; side: number }; // up: toward the panels. side: toward +y. In radians.
export const AXES = [{ id: 'roll', color: '#ff8a75' }, { id: 'pitch', color: '#7fe3a3' }, { id: 'yaw', color: '#74b4ff' }] as const;

// The same flat projection the drawing uses: a point on the spacecraft to a place on the stage
export function projector(v: View) {
  const yaw = v.yaw * RAD, tilt = v.tilt * RAD, toward = [Math.cos(tilt) * Math.cos(yaw), Math.cos(tilt) * Math.sin(yaw), Math.sin(tilt)], right = [-Math.sin(yaw), Math.cos(yaw), 0];
  const up = [toward[1] * right[2] - toward[2] * right[1], toward[2] * right[0] - toward[0] * right[2], toward[0] * right[1] - toward[1] * right[0]], d = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return { toward, project: (p: number[]): [number, number] => [+(v.at[0] + v.scale * d(p, right)).toFixed(1), +(v.at[1] - v.scale * d(p, up)).toFixed(1)] };
}
export const turner = ({ up, side }: Pose) => ([x, y, z]: number[]) => { const a = x * Math.cos(up) - z * Math.sin(up), c = x * Math.sin(up) + z * Math.cos(up); return [a * Math.cos(side) - y * Math.sin(side), a * Math.sin(side) + y * Math.cos(side), c]; };
export const OPENING = Array.from({ length: 26 }, (_, i) => { const a = ((i + 0.5) / 26) * Math.PI * 2; return place([54, -1 + 24.5 * Math.cos(a), -36 + 24.5 * Math.sin(a)]); });

function build() {
  const { craft, dish, plain } = buildRoman();
  const arrows = AXES.map((axis, i) => { // the three axes. The one Roman is turning about lights up.
    const way = [[1, 0, 0], [0, 1, 0], [0, 0, 1]][i], from = [0.95, 0.7, 0.66][i], to = [2.45, 1.75, 1.45][i], group = new THREE.Group(), paint = new THREE.MeshBasicMaterial({ color: axis.color, transparent: true });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, to - from, 10), paint), tip = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 16), paint); rod.position.y = (from + to) / 2; tip.position.y = to + 0.08; group.add(rod, tip); if (i === 1) { const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.8, 10), paint); tail.position.y = -1.15; group.add(tail); } // the near end, since the arrow itself points away from us
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...way)); craft.add(group); return { rod, tip, paint };
  });
  return { craft, dish, arrows, plain };
}

// axes: where the three axes point in the view, for the trip, where Roman turns freely. at: where the spacecraft sits on the stage.
type Look = { pose: Pose; sun: number[]; earth: number[]; effort: number[] | null; axes?: number[][]; at: [number, number] };
export function Craft({ view, dim, ...look }: Look & { view: View; dim?: boolean }) {
  const box = useRef<HTMLDivElement>(null), draw = useRef<(l: Look) => void>(() => {});
  const latest = useRef<Look>(look); latest.current = look;
  useEffect(() => {
    const host = box.current!; let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return; }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; host.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), { craft, dish, arrows, plain } = build(), light = new THREE.DirectionalLight(0xfff4e2, 3.6), pivot = new THREE.Object3D(), fill = new THREE.DirectionalLight(0xd3dbea, 1.5), up = new THREE.Vector3(0, 1, 0);
    pivot.position.set(...place(GIMBAL)); craft.add(pivot); scene.add(craft, dish, light, fill, new THREE.AmbientLight(0xaeb8cc, 0.5)); const glow = reflections(renderer); scene.environment = glow.texture; scene.environmentIntensity = 0.75;
    light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.002; light.shadow.normalBias = 0.01; Object.assign(light.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 16 });
    const { toward } = projector(view), camera = new THREE.OrthographicCamera(-view.at[0] / view.scale, (view.w - view.at[0]) / view.scale, view.at[1] / view.scale, -(view.h - view.at[1]) / view.scale, 0.1, 40);
    camera.up.set(0, 0, 1); camera.position.set(toward[0] * 12, toward[1] * 12, toward[2] * 12); camera.lookAt(0, 0, 0); fill.position.set(toward[0] * 5, toward[1] * 5, -1);
    // Draws only when something moved, redraws the shadow only when it would look different, and gets simpler by itself on a slow device
    let drawn = '', shaded = '', level = 0, slow = 0, last = 0;
    const ease = () => { const t = performance.now(), gap = t - last; last = t; if (gap > 200) return; slow = gap > 34 ? slow + 1 : Math.max(0, slow - 0.5); if (slow < 12 || level > 2) return; slow = 0; level++; if (level === 1) renderer.setPixelRatio(1); if (level === 2) { plain(); renderer.setPixelRatio(Math.min(1, devicePixelRatio)); } if (level === 3) { light.castShadow = false; renderer.setPixelRatio(0.75); } renderer.setSize(host.clientWidth, host.clientHeight); };
    const lean = new THREE.Matrix4(), side = new THREE.Matrix4(), e3 = new THREE.Vector3();
    draw.current = ({ pose: p, sun: s, earth: e, effort: f, axes: a, at }) => {
      const short = (l: number[]) => l.map((v) => v.toFixed(4)).join(), key = [short([p.up, p.side, ...at]), short(s), short(e), f ? short(f) : '', a ? a.map(short).join() : '', renderer.domElement.width, level].join('|'); if (key === drawn) return; drawn = key; ease();
      if (a) side.makeBasis(new THREE.Vector3(...a[0]), new THREE.Vector3(...a[1]), new THREE.Vector3(...a[2])); else { lean.makeRotationY(-p.up); side.makeRotationZ(p.side); side.multiply(lean); }
      craft.quaternion.setFromRotationMatrix(side); craft.updateMatrixWorld(); camera.left = -at[0] / view.scale; camera.right = (view.w - at[0]) / view.scale; camera.top = at[1] / view.scale; camera.bottom = -(view.h - at[1]) / view.scale; camera.updateProjectionMatrix();
      light.position.set(s[0] * 8, s[1] * 8, s[2] * 8); e3.set(e[0], e[1], e[2]).normalize(); pivot.getWorldPosition(dish.position); dish.quaternion.setFromUnitVectors(up, e3);
      arrows.forEach((a, i) => { a.rod.parent!.visible = !!f; const k = f ? Math.min(1, f[i]) : 0; a.paint.opacity = 0.45 + 0.55 * k; a.rod.scale.set(1 + 1.6 * k, 1, 1 + 1.6 * k); a.tip.scale.setScalar(1 + 0.6 * k); });
      const shade = [p.up, p.side, ...s, ...e, ...(a ? a.flat() : [])].map((v) => v.toFixed(2)).join(); if (shade !== shaded) { shaded = shade; renderer.shadowMap.needsUpdate = true; }
      renderer.render(scene, camera);
    };
    const fit = () => { drawn = ''; renderer.setSize(host.clientWidth, host.clientHeight); draw.current(latest.current); }, watch = new ResizeObserver(fit); watch.observe(host); fit();
    return () => { watch.disconnect(); draw.current = () => {}; scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); glow.dispose(); renderer.dispose(); renderer.domElement.remove(); };
  }, [view]);
  useEffect(() => draw.current(look));
  return <div ref={box} className="craft3d" style={{ opacity: dim ? 0.3 : 1 }} />;
}

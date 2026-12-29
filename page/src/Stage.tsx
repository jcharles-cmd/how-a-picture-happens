// The big drawing: Roman, its light beam, and the picture filling in shot by shot
import { useMemo, useState, useEffect } from 'react';
import { DETECTORS, PHOTOS, type Lang, type PhotoFacts } from './facts';
import { RAD } from './sky';
import { filterOf, footprint, type Moment, type Show, type Telemetry } from './show';
import { AXES, Craft, OPENING, projector, turner, type View } from './Craft';
import { paint, split, starfield, type Painted } from './paint';
import { place } from './roman';
import type { Free } from './trip';
import type { Words } from './words';

const GROWN = { wide: [846, 14, 522], tall: [70, 40, 560] }; // the finished photo gets a bigger frame
const WIDE: View = { w: 1392, h: 560, photo: [868, 30, 490], at: [395, 318], scale: 142, yaw: -118, tilt: 17 };
const TALL: View = { w: 700, h: 1010, photo: [150, 56, 440], at: [270, 798], scale: 112, yaw: -158, tilt: 34 };
type Spot = [string, number[], number, number, 'start' | 'middle' | 'end', number, number];
const PARTS: Record<'wide' | 'tall', Spot[]> = {
  wide: [['dish', place([-112, -1, 27]), 24, 60, 'start', 96, 72], ['panels', place([52, -34, 1.6]), 668, 60, 'start', 700, 74], ['camera', place([-36, -22, -22]), 330, 528, 'middle', 330, 502], ['mirror', place([22, -30, -40]), 600, 528, 'middle', 600, 502]],
  tall: [['panels', place([0, 58, 1.6]), 24, 580, 'start', 80, 592], ['dish', place([-112, -1, 27]), 24, 900, 'start', 96, 878], ['mirror', place([110, -22, -9]), 676, 690, 'end', 600, 710], ['camera', place([-36, -36, -34]), 676, 900, 'end', 600, 884]],
};
const LAYERS = ['red', 'green', 'blue', 'detail'] as const, corners = DETECTORS.flat();

function lightBeam(opening: number[][], target: number[][]) {
  const middle = (l: number[][]) => [0, 1].map((k) => l.reduce((s, p) => s + p[k], 0) / l.length), a = middle(opening), b = middle(target), dx = b[0] - a[0], dy = b[1] - a[1];
  const ends = (list: number[][], o: number[]) => { const side = (p: number[]) => dx * (p[1] - o[1]) - dy * (p[0] - o[0]), s = [...list].sort((p, q) => side(p) - side(q)); return [s[0], s[s.length - 1]]; };
  const A = ends(opening, a), B = ends(target, b); return { area: [A[0], B[0], B[1], A[1]].map((p) => p.join(',')).join(' '), edges: `M${A[0].join(' ')}L${B[0].join(' ')}M${A[1].join(' ')}L${B[1].join(' ')}` };
}

// Where a photo sits in the square frame. While shooting it lies the way Roman was turned. Once finished it turns upright.
const laid = (p: PhotoFacts, upright: boolean) => { const a = upright ? 0 : p.turn * RAD, k = upright ? Math.min(1, 1 / p.ratio) : p.wide, mx = p.mid[0], my = p.mid[1] , c = Math.cos(a), s = Math.sin(a), x = upright ? (1 - k) / 2 : 0.5 - k * (mx * c - my * s), y = upright ? (1 - k * p.ratio) / 2 : 0.5 - k * (mx * s + my * c); return { width: '100%', height: 'auto', aspectRatio: `1 / ${p.ratio}`, transformOrigin: '0 0', transform: `translate(${(x * 100).toFixed(3)}%, ${((y / p.ratio) * 100).toFixed(3)}%) rotate(${upright ? 0 : p.turn}deg) scale(${k.toFixed(5)})` }; };

export function Stage({ show, photo, finished, m, tm, free, hidden, narrow, words, lang, part, onPart, caption }: { show: Show; photo?: string; finished: boolean; m: Moment | null; tm: Telemetry | null; free: Free | null; hidden: boolean; narrow: boolean; words: Words; lang: Lang; part: string | null; onPart: (id: string) => void; caption: string }) {
  const V = narrow ? TALL : WIDE, [px, py, size] = V.photo, spot: [number, number] = free ? (narrow ? [350, 560] : [696, 330]) : V.at, { project } = useMemo(() => projector({ ...V, at: spot }), [V, !!free]);
  const [stars] = useState(() => starfield(1392, 1010)), [art, setArt] = useState<Painted | null>(() => (show.facts && !photo ? paint(show.id, 150) : null)), [real, setReal] = useState<{ id: string; art: Painted } | null>(null), facts = photo ? PHOTOS[show.id] : undefined;
  useEffect(() => { let gone = false; if (photo && show.facts) split(photo, show.facts.detail.length > 0).then((a) => { if (!gone) setReal({ id: show.id, art: a }); }).catch(() => {}); return () => { gone = true; }; }, [photo, show.id]);
  const pic = photo ? (real?.id === show.id ? real.art : null) : art, over = finished && !!pic && !!facts, big = GROWN[narrow ? 'tall' : 'wide'];
  useEffect(() => { if (!show.facts || photo) { setArt(null); return; } setArt(paint(show.id, 150)); const id = setTimeout(() => setArt(paint(show.id, narrow ? 440 : 560)), 60); return () => clearTimeout(id); }, [show.id, narrow, !!photo]);

  const pose = m ? { up: m.at[1] * show.zoom * RAD, side: (m.at[0] * show.zoom + 48 * m.arriving) * RAD } : { up: 0, side: 0 }, turned = free ? ([x, y, z]: number[]) => [0, 1, 2].map((i) => x * free.axes[0][i] + y * free.axes[1][i] + z * free.axes[2][i]) : turner(pose);
  const sun = free?.sun || tm?.sunWay || [0, 0.1, 0.99], earth = free?.earth || tm?.earthWay || [-0.2, 0.1, 0.97], moon = free ? free.moon : tm?.moonWay, n = m ? m.n : show.shots.length, all = show.shots.length;
  const place = (x: number, y: number) => (px + size * x).toFixed(1) + ' ' + (py + size * y).toFixed(1), color = m?.filter ? filterOf(m.filter).color : '#ffb454';

  const layers = useMemo(() => {
    const taken = show.shots.slice(0, n), shape = (hits: typeof taken) => [...new Set(hits.map((s) => s.spot))].map((k) => show.outlines[k]).join('') || 'M0 0Z';
    if (!show.facts) return { seen: shape(taken), list: [] };
    return { seen: shape(taken), list: LAYERS.filter((name) => show.facts![name].length).map((name) => { const uses = show.facts![name], hits = taken.filter((s) => uses.includes(s.filter)), total = show.shots.filter((s) => uses.includes(s.filter)).length; return { name, shape: shape(hits), opacity: show.fields.length > 1 && uses.length === 1 ? 1 : 0.35 + (0.65 * hits.length) / total }; }) };
  }, [show, n]);
  const grid = useMemo(() => show.fields.map((f) => footprint(show.view, f, place)).join(''), [show, V]);
  const tiles = show.live && m ? show.shots.slice(0, n) : [];

  let beam = null, now = '';
  if (m && !free && !over && m.arriving < 0.02) { now = footprint(show.view, m.at, place); beam = lightBeam(OPENING.map((p) => project(turned(p))), corners.map((c) => [0, 1].map((q) => [px, py][q] + size * (0.5 - (m.at[q] + c[q]) / show.view)))); }
  const tip = (v: number[], r: number) => project(v.map((q) => q * r)), sunLeft = tip(sun, 1.9)[0] < tip(earth, 1.9)[0];
  const arrows = m ? ([[words.moon, moon, 2.02, '#c5cedb', 7, !sunLeft], [words.earth, earth, 1.66, '#5aa0ff', 10, !sunLeft], [words.sun, sun, 1.95, '#ffb454', 15, sunLeft]] as [string, number[] | null | undefined, number, string, number, boolean][]).filter((a) => a[1]).map(([name, v, reach, fill, r, left]) => ({ name, fill, r, left, from: tip(v!, free ? 1.05 : 0.9 / v![2]), to: tip(v!, reach) })) : [];
  const effort = m && show.kind !== 'trip' ? m.rates.map((v) => Math.abs(v) / show.curves.fastest) : [0, 0, 0], names = [words.roll, words.pitch, words.yaw], ends = [[2.72, 0, 0], [0, narrow ? 2.3 : -2.2, 0], [0, 0, 1.86]];

  return <div className="stage" style={{ aspectRatio: `${V.w} / ${V.h}` }}>
    <img src={stars} alt="" />
    <div className={over ? 'photo grown' : 'photo'} style={{ left: `${((over ? big[0] : px) / V.w) * 100}%`, top: `${((over ? big[1] : py) / V.h) * 100}%`, width: `${((over ? big[2] : size) / V.w) * 100}%`, opacity: hidden || free ? 0 : m ? 1 : 0.45 }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs><clipPath id="seen" clipPathUnits="objectBoundingBox"><path d={layers.seen} /></clipPath>{layers.list.map((l) => <clipPath key={l.name} id={'layer-' + l.name} clipPathUnits="objectBoundingBox"><path d={l.shape} /></clipPath>)}</defs></svg>
      {pic && <div className={'layers' + (over ? ' gone' : '')}><div className="base" style={{ clipPath: 'url(#seen)' }} />{layers.list.map((l) => <div key={show.id + l.name} className="light" style={{ clipPath: `url(#layer-${l.name})`, opacity: l.opacity }}><img src={pic[l.name]} alt="" style={facts ? laid(facts, false) : undefined} /></div>)}</div>}
      {pic && facts && <img key={show.id} className={'finished' + (over ? ' shown' : '')} src={pic.whole} alt={over ? show.name[lang] : ''} style={laid(facts, over)} />}
    </div>
    <svg viewBox={`0 0 ${V.w} ${V.h}`} aria-hidden="true">
      {!hidden && !free && m && n < all && grid && <path d={grid} fill="none" stroke="#9fb0c8" strokeOpacity={show.fields.length > 9 ? 0.09 : 0.18} strokeWidth="1.2" />}
      {tiles.map((s) => <path key={s.spot} d={footprint(show.view, s.at, place)} fill={filterOf(s.filter)?.color || '#9fb0c8'} fillOpacity="0.2" stroke={filterOf(s.filter)?.color || '#9fb0c8'} strokeOpacity="0.45" strokeWidth="1" />)}
      {beam && <g><polygon points={beam.area} fill={color} fillOpacity={m!.open ? 0.15 : 0.03} /><path d={beam.edges} stroke={color} strokeOpacity={m!.open ? 0.55 : 0.2} strokeWidth="1.5" /><path d={now} fill={color} fillOpacity={m!.open ? 0.12 : 0} stroke={color} strokeOpacity={m!.open ? 1 : 0.6} strokeWidth="1.6" /></g>}
    </svg>
    <Craft view={V} pose={pose} sun={sun} earth={earth} effort={show.kind === 'trip' ? null : effort} axes={free?.axes} at={spot} dim={free?.dim} />
    <svg viewBox={`0 0 ${V.w} ${V.h}`} role="group" aria-label={show.name[lang]}>
      {arrows.map((a) => <g key={a.name}><line x1={a.from[0]} y1={a.from[1]} x2={a.to[0]} y2={a.to[1]} stroke={a.fill} strokeWidth="3" /><circle cx={a.to[0]} cy={a.to[1]} r={a.r} fill={a.fill} /><text x={a.to[0] + (a.left ? -1 : 1) * (a.r + 10)} y={a.to[1] + 9} textAnchor={a.left ? 'end' : 'start'} fill={a.fill} fontSize="26">{a.name}</text></g>)}
      {m && show.kind !== 'trip' && names.map((name, i) => { const p = project(turned(ends[i])); return effort[i] > 0.12 && <text key={name} x={p[0]} y={p[1] + 7} textAnchor="middle" fill={AXES[i].color} fontSize="24" opacity={Math.min(1, effort[i] * 2)}>{name}</text>; })}
      {!free && PARTS[narrow ? 'tall' : 'wide'].map(([id, point, x, y, anchor, lx, ly]) => { const p = project(turned(point)), on = part === id; return <g key={id} className="part" role="button" tabIndex={0} aria-pressed={on} onClick={() => onPart(id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPart(id); } }}>
        <path d={`M${p.join(' ')}L${lx} ${ly}`} stroke={on ? '#ffb454' : '#eef2f7'} strokeOpacity="0.7" strokeWidth="1.5" /><circle cx={p[0]} cy={p[1]} r="6" fill="#05070b" stroke={on ? '#ffb454' : '#eef2f7'} strokeWidth="2.5" /><rect x={anchor === 'start' ? x - 14 : anchor === 'end' ? x - 190 : x - 105} y={y - 40} width="210" height="62" fill="transparent" /><text x={x} y={y} textAnchor={anchor} fill={on ? '#ffb454' : '#eef2f7'} fontSize="25">{words.parts[id][0]}</text></g>; })}
      {caption.split('\n').map((line, i, l) => <text key={i} x={narrow ? px + size / 2 : V.w - 24} y={(narrow ? 34 : py + size + 24 - 28 * (l.length - 1)) + 28 * i} textAnchor={narrow ? 'middle' : 'end'} fill="#c7d1de" fontSize={narrow ? 24 : 22}>{line}</text>)}
    </svg>
  </div>;
}

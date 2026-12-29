// "Where is Roman looking right now?" A map of the sky over your city, with Roman's newest reported aim on it
import { useEffect, useMemo, useRef, useState } from 'react';
import { LINES, STARS } from './data/sky-map';
import { above, CITIES, constellation, nearby, outlook, type City } from './where';
import { RAD } from './sky';
import type { Lang } from './facts';
import type { Words } from './words';

export type Aim = { ra: number; dec: number; t: number; mode: string };
const R = 190, dome = ({ alt, az }: { alt: number; az: number }): [number, number] => { const r = ((90 - alt) / 90) * R; return [-r * Math.sin(az * RAD), -r * Math.cos(az * RAD)]; }; // looking up, so east is on the left
const f1 = (v: number) => v.toFixed(1), HOUR = 3600000;

export function Where({ aim, words, lang, city: chosen, onCity, onNeed }: { aim: Aim | null; words: Words; lang: Lang; city: string; onCity: (id: string) => void; onNeed: () => void }) {
  const W = words.sky, box = useRef<HTMLElement>(null), [now, setNow] = useState(() => Date.now()), [later, setLater] = useState(0), city: City = CITIES.find((c) => c.id === chosen) || CITIES.find((c) => c.id === nearby())!;
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, []);
  useEffect(() => { const el = box.current; if (!el || typeof IntersectionObserver === 'undefined') { onNeed(); return; } const o = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) { onNeed(); o.disconnect(); } }, { rootMargin: '300px' }); o.observe(el); return () => o.disconnect(); }, []); // only asks the archive once this card is near the screen
  const t = now + later * HOUR, clock = (v: number) => new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'es-MX', { hour: 'numeric', minute: '2-digit', timeZone: city.zone }).format(v);
  const view = useMemo(() => (aim ? outlook(aim.ra, aim.dec, now, city) : null), [aim, now, city]), then = useMemo(() => (aim ? outlook(aim.ra, aim.dec, t, city) : null), [aim, t, city]);
  const sky = useMemo(() => {
    const seen = (ra: number, dec: number) => above(ra, dec, t, city), stars = STARS.map(([a, d, m]) => ({ s: seen(a / 100, d / 100), m: m / 10 })).filter((x) => x.s.alt > 0).map(({ s, m }) => { const [x, y] = dome(s), r = Math.max(0.7, 3.1 - 0.62 * m); return `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0`; }).join('');
    const lines = LINES.map((l) => { let out = '', last = false; for (let i = 0; i < l.length; i += 2) { const s = seen(l[i] / 10, l[i + 1] / 10), up = s.alt > 0; if (up) { const [x, y] = dome(s); out += (last ? 'L' : 'M') + f1(x) + ' ' + f1(y); } last = up; } return out; }).join('');
    return { stars, lines };
  }, [t, city]);
  const spot = then && then.now.alt > 0 ? dome(then.now) : null, sun = then && then.sun.alt > 0 ? dome(then.sun) : null, light = then?.light || 'night', shade = light === 'day' ? '#2a5684' : light === 'dusk' ? '#1a2748' : '#090d1a';
  const age = aim ? Math.max(1, Math.round((now - aim.t) / 60000)) : 0, day = later >= 1 ? W.later(clock(t)) : W.now(clock(t));
  const big = !then ? '' : then.now.alt > 0 ? (light === 'day' ? W.daylight : light === 'dusk' ? W.twilight : W.yes) : W.no, point = then ? W.compass[Math.round(then.now.az / 45) % 8] : '';
  return <section className="panel where" ref={box} data-page-sources='["barrel","q1","q2","q3","q4","mode","files"]'>
    <div className="row"><h2>{W.title}</h2><label>{W.from}<select value={city.id} onChange={(e) => onCity(e.target.value)}>{CITIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
    <div className="sky">
      <svg viewBox="-216 -216 432 432" role="img" aria-label={W.aria(city.name)}>
        <circle r={R} fill={shade} stroke="#5b6b85" strokeWidth="1.5" /><circle r={R / 2} fill="none" stroke="#5b6b85" strokeOpacity="0.35" strokeDasharray="3 6" />
        <path d={sky.lines} fill="none" stroke="#8fa6cc" strokeOpacity={light === 'day' ? 0.12 : 0.34} strokeWidth="1" /><path d={sky.stars} fill="#eef2f7" fillOpacity={light === 'day' ? 0.22 : light === 'dusk' ? 0.6 : 0.95} />
        {[['N', 0, -198], ['E', -204, 0], ['S', 0, 198], [W.west, 204, 0]].map(([n, x, y]) => <text key={n} x={x} y={Number(y) + 6} textAnchor="middle" fill="#b9c4d2" fontSize="17">{n}</text>)}
        {sun && <g><circle cx={sun[0]} cy={sun[1]} r="11" fill="#ffd27a" /><text x={sun[0]} y={sun[1] + 28} textAnchor="middle" fill="#ffd27a" fontSize="15">{words.sun}</text></g>}
        {spot && <g transform={`translate(${f1(spot[0])} ${f1(spot[1])})`}><circle r="13" fill="none" stroke="#ffb454" strokeWidth="3" /><circle r="13" fill="none" stroke="#ffb454" strokeWidth="2" className="ping" /><circle r="3" fill="#ffb454" /><text y={spot[1] > 130 ? -22 : 34} textAnchor="middle" fill="#ffb454" fontSize="17" fontWeight="600">{W.here}</text></g>}
      </svg>
      <div className="says" aria-live="polite">{!aim || !then || !view ? <p>{W.loading}</p> : <>
        <p className="big">{big}</p>
        <p>{then.now.alt > 0 ? W.face(point, Math.round(then.now.alt)) : W.below}</p>
        <p>{W.inside(constellation(aim.ra, aim.dec, lang))} {W.faint}</p>
        <ul>{view.now.alt > 0 ? (view.sets ? <li>{W.sets(clock(view.sets))}</li> : <li>{W.always}</li>) : view.rises ? <li>{W.rises(clock(view.rises))}</li> : <li>{W.never(city.name)}</li>}
          {view.best > 0 ? <li>{W.best(clock(view.best), Math.round(view.high))}</li> : view.rises || view.now.alt > 0 ? <li>{W.noNight}</li> : null}</ul>
        <label className="slide"><span>{day}</span><input type="range" min={0} max={24} step={0.25} value={later} aria-label={W.slide} onChange={(e) => setLater(Number(e.target.value))} /></label>
        <p className="note">{W.age(age, new Date(aim.t).toISOString().slice(11, 16), aim.mode === 'SLEW')}</p></>}</div>
    </div>
  </section>;
}

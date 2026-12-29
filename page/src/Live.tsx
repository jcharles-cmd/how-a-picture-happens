// Live: reads the newest telemetry and shots straight from NASA's Roman archive, and hands them over as a Show
import { useEffect, useMemo, useState } from 'react';
import { useQuery, useTimeRange } from '@grafana/pages';
import { makeLive, type Channel, type Show } from './show';
import type { Health } from './trip';
import { aim, axesFrom } from './sky';

type Result = ReturnType<typeof useQuery>;
const column = <T,>(r: Result, name: string): T[] => { const f = r.frames[0]?.fields.find((x) => x.name === name); return f ? (Array.from(f.values as ArrayLike<unknown>) as T[]) : []; };
const channel = <T,>(r: Result): Channel<T> => ({ times: column<number>(r, 'time'), values: column<T>(r, 'value') });
const when = (s: string) => Date.parse(s.slice(0, 23) + 'Z');
export type LiveState = { show: Show | null; state: 'loading' | 'ready' | 'failed' | 'stale' };
export const LIVE_SOURCES = JSON.stringify(['mode', 'filter', 'q1', 'q2', 'q3', 'q4', 'rate1', 'rate2', 'rate3', 'wheel1', 'wheel2', 'wheel3', 'wheel4', 'wheel5', 'wheel6', 'sun1', 'sun2', 'sun3', 'earth1', 'earth2', 'earth3', 'shots', 'barrel', 'telescope', 'file', 'antenna', 'nearLimit', 'gyroA', 'gyroB', 'gyroC', 'gyroD']);

type Range = { from: string; to: string };
const iso = (t: number) => new Date(t).toISOString();

// The archive fills in half-hour blocks, hours late and sometimes out of order. So first find the newest 20 minutes with no holes, looking back up to two days, then read only those.
const MINUTES = 20, unbroken = (times: number[]) => { let end = times.length - 1; for (let i = times.length - 1; i > 0; i--) { if (times[i] - times[i - 1] > 10000) end = i - 1; else if (times[end] - times[i - 1] >= MINUTES * 60000) return times[end]; } return 0; };
export function Live({ onData, onRange }: { onData: (d: LiveState) => void; onRange: (r: Range) => void }) {
  const { refresh } = useTimeRange(), [step, setStep] = useState(0), [newest, setNewest] = useState(0), range = useMemo(() => ({ from: iso(newest - (MINUTES + 1) * 60000), to: iso(newest) }), [newest]);
  useEffect(() => { const id = setInterval(() => { setStep(0); refresh(); }, 10 * 60000); return () => clearInterval(id); }, []);
  useEffect(() => { if (newest) onRange(range); }, [range]);
  const answer = (end: number, failed: boolean) => { if (end) setNewest(end); else if (failed) onData({ show: null, state: 'failed' }); else if (step < 3) setStep(step + 1); else onData({ show: null, state: 'stale' }); };
  return <><Probe key={step} step={step} onAnswer={answer} />{newest > 0 && <Newest range={range} onData={onData} />}</>;
}
function Probe({ step, onAnswer }: { step: number; onAnswer: (end: number, failed: boolean) => void }) {
  const r = useQuery('barrel', { range: { from: `now-${12 * (step + 1)}h`, to: step ? `now-${12 * step}h` : 'now' } }), end = useMemo(() => (r.state === 'done' ? unbroken(column<number>(r, 'time')) : 0), [r]);
  useEffect(() => { if (r.state === 'done' || r.state === 'error') onAnswer(end, r.state === 'error'); }, [r.state, end]);
  return null;
}

function Newest({ range, onData }: { range: Range; onData: (d: LiveState) => void }) {
  const o = { range }, mode = useQuery('mode', o), filter = useQuery('filter', o), shots = useQuery('shots', o);
  const q = [useQuery('q1', o), useQuery('q2', o), useQuery('q3', o), useQuery('q4', o)], rates = [useQuery('rate1', o), useQuery('rate2', o), useQuery('rate3', o)];
  const wheels = [useQuery('wheel1', o), useQuery('wheel2', o), useQuery('wheel3', o), useQuery('wheel4', o), useQuery('wheel5', o), useQuery('wheel6', o)];
  const sun = [useQuery('sun1', o), useQuery('sun2', o), useQuery('sun3', o)], earth = [useQuery('earth1', o), useQuery('earth2', o), useQuery('earth3', o)];
  const must = [mode, ...q, ...rates, ...wheels, ...sun, ...earth], all = [...must, filter, shots], ready = all.every((r) => r.state === 'done' || r.state === 'error'), broken = must.some((r) => r.state === 'error');
  const newest = Math.max(0, ...column<number>(mode, 'time').slice(-1));
  const data = useMemo((): LiveState => {
    if (!ready) return { show: null, state: 'loading' };
    if (broken) return { show: null, state: 'failed' };
    const starts = column<string>(shots, 'start'), ends = column<string>(shots, 'end'), filters = column<string>(shots, 'filter');
    const a = Date.parse(range.from), z = Date.parse(range.to), own = <T,>(r: Result): Channel<T> => { const c = channel<T>(r), keep = c.times.map((t, i) => (t >= a && t <= z ? i : -1)).filter((i) => i >= 0); return { times: keep.map((i) => c.times[i]), values: keep.map((i) => c.values[i]) }; }; // the archive also sends the readings just outside the range
    const show = makeLive({ mode: own<string>(mode), filter: own<string>(filter), q: q.map((r) => own<number>(r)), rates: rates.map((r) => own<number>(r)), wheels: wheels.map((r) => own<number>(r)), sun: sun.map((r) => own<number>(r)), earth: earth.map((r) => own<number>(r)), shots: starts.map((s, i) => ({ start: when(s), end: when(ends[i]), filter: filters[i] })) });
    return show ? { show, state: 'ready' } : { show: null, state: 'stale' };
  }, [ready, broken, newest]);
  useEffect(() => onData(data), [data]);
  return null;
}

// Spacecraft health at the newest moment on screen
export function LiveHealth({ at, range, onHealth }: { at: number; range: Range; onHealth: (h: Health | null) => void }) {
  const o = { range }, barrel = useQuery('barrel', o), telescope = useQuery('telescope', o), file = useQuery('file', o), antenna = useQuery('antenna', o), nearLimit = useQuery('nearLimit', o), gyros = [useQuery('gyroA', o), useQuery('gyroB', o), useQuery('gyroC', o), useQuery('gyroD', o)];
  const all = [barrel, telescope, file, antenna, nearLimit, ...gyros], ready = all.every((r) => r.state === 'done');
  const health = useMemo((): Health | null => {
    if (!ready) return null; const last = <T,>(r: Result, ok: (v: T) => boolean = () => true): T | undefined => { const c = channel<T>(r); for (let i = c.times.length - 1; i >= 0; i--) if (c.times[i] <= at && ok(c.values[i])) return c.values[i]; return undefined; };
    const name = last<string>(file, (v) => /WFISCI_\d+/.test(v || '')), numbers = [barrel, telescope, nearLimit].map((r) => last<number>(r)), dish = last<string>(antenna), states = gyros.map((g) => last<string>(g)); if ([...numbers, dish, ...states].some((v) => v === undefined)) return null;
    const [a, c, d] = numbers.map(Number); return { t: at, barrel: a, telescope: c, file: name ? Number(name.replace(/\D/g, '')) : 0, antenna: dish!, nearLimit: d, gyros: states.filter((v) => v === 'ACTIVE').length };
  }, [ready, at]);
  useEffect(() => onHealth(health), [health]);
  return null;
}

// Just the newest aim, for the map of your sky. Answers null when the archive has nothing fresh.
export function NewestAim({ onAim }: { onAim: (a: { ra: number; dec: number; t: number; mode: string } | null) => void }) {
  const [step, setStep] = useState(0), [end, setEnd] = useState(0);
  return <>{!end && <Probe key={step} step={step} onAnswer={(t, failed) => { if (t) setEnd(t); else if (!failed && step < 3) setStep(step + 1); else onAim(null); }} />}{end > 0 && <Aimed end={end} onAim={onAim} />}</>;
}
function Aimed({ end, onAim }: { end: number; onAim: (a: { ra: number; dec: number; t: number; mode: string } | null) => void }) {
  const o = useMemo(() => ({ range: { from: iso(end - 60000), to: iso(end) } }), [end]), q = [useQuery('q1', o), useQuery('q2', o), useQuery('q3', o), useQuery('q4', o)], mode = useQuery('mode', o), all = [...q, mode], ready = all.every((r) => r.state === 'done' || r.state === 'error');
  useEffect(() => { if (!ready) return; const c = q.map((r) => channel<number>(r)), n = Math.min(...c.map((x) => x.values.length)); if (!n) { onAim(null); return; } const a = aim(axesFrom(c.map((x) => Number(x.values[n - 1])))); onAim({ ra: a.ra, dec: a.dec, t: c[0].times[n - 1], mode: channel<string>(mode).values.slice(-1)[0] || '' }); }, [ready]);
  return null;
}

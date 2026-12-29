// Reads the files in the project's GitHub folder. Each one is named for a day: a shoot's photo for the day it began, the trip for launch day, the small photos for the day NASA released them.
import { useEffect, useMemo } from 'react';
import { useQuery } from '@grafana/pages';

export const TRIP_FILE = '2026-08-30', SMALL_FILE = '2026-12-07';
export type Texts = Record<string, string>;
export function File({ day, onRead }: { day: string; onRead: (texts: Texts | null) => void }) {
  const r = useQuery('files', { range: { from: day + 'T12:00:00.000Z', to: day + 'T13:00:00.000Z' } });
  const texts = useMemo(() => {
    if (r.state !== 'done') return null; const get = (n: string) => Array.from((r.frames[0]?.fields.find((f) => f.name === n)?.values || []) as ArrayLike<unknown>), names = get('name') as string[], parts = get('part').map(Number), text = get('text') as string[], out: Texts = {};
    names.map((n, i) => ({ n, k: parts[i], s: text[i] })).sort((a, b) => a.k - b.k).forEach(({ n, s }) => { out[n] = (out[n] || '') + s; }); return Object.keys(out).length ? out : null; // long texts arrive in pieces
  }, [r]);
  useEffect(() => { if (r.state === 'done' || r.state === 'error') onRead(texts); }, [r.state, texts]);
  return null;
}

// The panels around the drawing: trip map, plots, plain words, control-room telemetry
import { useMemo, type ReactNode } from 'react';
import { LIFTOFF, type Lang } from './facts';
import { clamp } from './sky';
import { filterOf, SHOOTS, TRIP, whereAt, type Moment, type Show, type Telemetry } from './show';
import { AXES } from './Craft';
import { commas, day, signed, type Words } from './words';
import { FIRST_READING, MODE_COLORS, MODE_DAYS, SAFES, TRIP_DAYS, type Health } from './trip';
import { DAY, ZERO } from './show';

export function TripMap({ t, label, words }: { t: number; label: string; words: Words }) {
  const here = whereAt(t), at = (p: { x: number; y: number }) => [+(24 + p.x * 240).toFixed(1), +(138 - p.y * 240).toFixed(1)], line = (list: { x: number; y: number }[]) => 'M' + list.map((p) => at(p).join(' ')).join('L');
  const [x, y] = at(here), left = x > 230, gone = [{ x: 0, y: 0 }, ...TRIP.filter((p) => p.t < t), here];
  const high = Math.min(0, ...TRIP.map((p) => at(p)[1] - 24)), low = Math.max(346, ...TRIP.map((p) => at(p)[1] + 24)); // room for wherever the orbit goes next
  return <svg viewBox={`0 ${high} 424 ${low - high}`} role="img" aria-label={words.trip}>
    <circle cx="24" cy="138" r="92" fill="none" stroke="#5b6a82" strokeWidth="1.2" strokeDasharray="3 5" /><text x="62" y="40" fill="#a9b5c5" fontSize="16">{words.moonOrbit}</text>
    <line x1="24" y1="138" x2="420" y2="138" stroke="#2c3648" strokeWidth="1.5" /><path d={line(TRIP)} fill="none" stroke="#46536a" strokeWidth="2.5" strokeLinecap="round" /><path d={line(gone)} fill="none" stroke="#ffb454" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="24" cy="138" r="10" fill="#5aa0ff" /><text x="24" y="168" fill="#eef2f7" fontSize="17">{words.earth}</text>
    <path d="M377 131L391 145M391 131L377 145" stroke="#eef2f7" strokeWidth="2.5" /><text x="384" y="122" textAnchor="middle" fill="#eef2f7" fontSize="17">L2</text>
    {SHOOTS.map((p) => { const q = at(whereAt(p.start)); return <circle key={p.id} cx={q[0]} cy={q[1]} r="5.5" fill={p.start <= t + 1 ? '#ffe1b3' : '#7d8ba3'} stroke="#121722" strokeWidth="2" />; })}
    <circle cx={x} cy={y} r="17" fill="#ffb454" fillOpacity="0.22" /><circle cx={x} cy={y} r="8.5" fill="#ffb454" stroke="#fff" strokeWidth="2.5" />
    <text x={x + (left ? -22 : 22)} y={y + 6} textAnchor={left ? 'end' : 'start'} fill="#ffb454" fontSize="18">{label}</text>
  </svg>;
}

// How each day was spent, one column a day. It lines up with the slider above it.
export function ModeStrip({ t, words }: { t: number; words: Words }) {
  const x = (v: number) => (1000 * (v - ZERO)) / DAY / TRIP_DAYS, wide = 1000 / TRIP_DAYS;
  const columns = useMemo(() => MODE_DAYS.map((d) => { let y = 0; return d.parts.map((p, i) => { const top = 60 - y - p * 60; y += p * 60; return p > 0 && <rect key={d.t + '-' + i} x={x(d.t)} y={top} width={wide - 0.8} height={p * 60} fill={MODE_COLORS[i]} />; }); }), [TRIP_DAYS]);
  return <div className="modes"><h3>{words.modesTitle}</h3><div><svg viewBox="0 0 1000 70" preserveAspectRatio="none" role="img" aria-label={words.modesAria}><g transform="translate(0 10)"><rect x="0" y="0" width={x(MODE_DAYS[0].t)} height="60" fill="#1b2433" />{columns}</g>{SAFES.map((s) => <rect key={s} x={x(s) - 2.5} y="0" width="5" height="8" fill={MODE_COLORS[3]} />)}</svg><i className="cursor" style={{ left: `${x(t) / 10}%` }} /></div>
    <p className="legend">{words.modesKey.map((k, i) => <span key={k}><i style={{ background: MODE_COLORS[i] }} />{k}</span>)}</p></div>;
}

// One plot. It is drawn once in full, and only the part up to now is uncovered.
function Plot({ name, color, xs, values, from, lo, hi, zero, at, now }: { name: string; color: string; xs: number[]; values: number[]; from: number; lo: number; hi: number; zero?: boolean; at: number; now: string }) {
  const path = useMemo(() => { const first = xs.findIndex((x) => x >= from - 1e-9), span = 1 - from; let d = ''; for (let i = Math.max(0, first); i < xs.length; i++) d += `${d ? 'L' : 'M'}${((1000 * (xs[i] - from)) / span).toFixed(1)} ${(57 - (54 * (values[i] - lo)) / (hi - lo || 1)).toFixed(1)}`; return d; }, [xs, values, from, lo, hi]);
  const share = 100 * clamp((at - from) / (1 - from), 0, 1);
  return <div className="plot"><p><span style={{ color }}>{name}</span><b>{now}</b></p>
    <div>{zero && <i className="zero" />}<svg viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true" style={{ clipPath: `inset(0 ${100 - share}% 0 0)` }}><path d={path} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg><i className="cursor" style={{ left: `${share}%` }} /></div></div>;
}
export function Plots({ show, m, u, words, note, health }: { show: Show; m: Moment | null; u: number; words: Words; note: string; health: Health | null }) {
  const c = show.curves, at = u / show.length, from = show.plotFrom / show.length, rate = Math.max(c.fastest * 1.05, 1e-6), names = [words.roll, words.pitch, words.yaw];
  return <section className="panel turns" aria-label={words.watch}>
    <div className="plots">
      {c.left ? <div><h3>{words.tripPlots}</h3>{c.left.map((p) => <Plot key={p.id} name={words.left[p.id]} color={p.color} xs={p.xs} values={p.values} from={0} lo={p.lo} hi={p.hi} at={at} now={!health ? '\u2014' : p.id === 'files' ? (health.file ? commas(health.file) : '0') : signed(p.id === 'barrel' ? health.barrel : health.telescope) + ' \u00b0C'} />)}</div> : <div><h3>{words.rate}</h3>{AXES.map((a, i) => <Plot key={a.id} name={names[i]} color={a.color} xs={c.xs} values={c.rates[i]} from={from} lo={-rate} hi={rate} zero at={at} now={m ? signed(m.rates[i], 4) : '\u2014'} />)}</div>}
      <div className="wide"><h3>{show.id === 'safe' ? words.sixWheels : words.wheels}</h3><div className="six">{c.wheels.map((w, i) => <Plot key={i} name={`${words.wheel} ${i + 1}`} color="#c3cddb" xs={c.xs} values={w} from={from} lo={c.ranges[i][0]} hi={c.ranges[i][1]} at={at} now={m ? signed(m.wheels[i]) : '\u2014'} />)}</div></div>
    </div><p className="note">{note}</p>
  </section>;
}

export type Card = [string, string, string, string, string?];
export function Plain({ cards, words, sources }: { cards: Card[]; words: Words; sources?: string }) {
  return <section className="panel plain" aria-label={words.plain} data-page-sources={sources}><h2>{words.plain}</h2><div className="facts">{cards.map(([k, v, more, from, color]) => <div key={k}><small>{k}</small><b style={{ color }}>{v}</b><p>{more}</p><em>{words.from}{from}</em></div>)}</div></section>;
}
const moonWidth = 0.52;
export function plainCards(show: Show, m: Moment | null, tm: Telemetry | null, t: number, words: Words, lang: Lang, note: string, next: Show | undefined, health: Health | null): Card[] {
  const degrees = (c: number) => `${Math.round(lang === 'en' ? (c * 9) / 5 + 32 : c)}`.replace('-', '\u2212') + (lang === 'en' ? ' \u00b0F' : ' \u00b0C');
  const body: Card[] = health ? [[words.chill, degrees(health.barrel), words.chillNote(degrees(health.telescope)), words.tempsFrom], [words.files, health.file ? commas(health.file) : words.noFiles, health.file ? words.filesNote : words.noFilesNote, words.recorder]] : [];
  const km = tm?.km ?? whereAt(t).km, delay = km / 299792.458, far = lang === 'en' ? commas(Math.round(km / 1609.344)) + ',000' : commas(Math.round(km / 1000)) + ',000', home: Card = [words.far, words.miles(far), words.moons(km / 384400, delay.toFixed(1)), words.range];
  if (!m || !tm) return [[words.now, words.between, note, words.log], home, [words.nextPicture, next ? next.name[lang] : words.survey, next ? day(next.start, lang) : words.surveyNote, words.shotList]];
  const plainMode = words.modes[m.mode] || words.otherMode + m.mode;
  const turning = m.mode === 'SLEW', lean = tm.sun.pitch, room = 36 - Math.abs(lean), sun: Card = [words.where, lean > 5 ? words.shoulder : lean < -5 ? words.ahead : words.overhead, words.zone(room < 1 ? words.lessThan1 : String(Math.round(room))), words.sunPitch];
  const f = m.filter ? filterOf(m.filter) : undefined, light: Card[] = f ? [[words.light, f.name[lang], f.note[lang], words.filterFrom, f.color]] : [];
  if (show.kind === 'trip') return [[words.now, plainMode, words.reading(new Date(m.t).toISOString().slice(11, 16)), words.modeFrom], home, ...body, ...(m.frozen ? [] : [sun]), [words.nextPicture, next ? next.name[lang] : words.survey, next ? day(next.start, lang) : words.surveyNote, words.shotList]];
  if (show.kind === 'moment') return [[words.moving, plainMode, m.mode === 'TSA' ? words.wheelsSlow : m.rates.some((v) => Math.abs(v) > 0.001) ? words.spinning : words.stillNow, words.modeFrom], sun, home, ...body];
  if (show.live) { const age = Math.round((Date.now() - show.end) / 60000); return [[words.moving, words.modes[m.mode] || m.mode, turning ? words.spinning : m.open ? words.tale.liveShot : words.tale.liveIdle, words.modeFrom], sun, ...light, [words.liveCount, String(m.n), words.liveCountNote(Math.round(0.8 / moonWidth * 10) / 10), words.exposure], ...body, [words.age, words.ageValue(age), words.ageNote, words.archive]]; }
  const T = m.stop!.turn, s = m.shot!, ready = m.mode === 'IH', far2 = 0.02426 / (s.guide * 4.8481e-9), distance = Math.round(far2 / (lang === 'en' ? 1609.344 : 1000)), cold = lang === 'en' ? (s.temp * 9) / 5 - 459.67 : s.temp - 273.15;
  const swing = T.degrees > 1 ? words.swungFar(T.degrees.toFixed(0), Math.round(T.slew / 60)) : words.swung(T.degrees.toFixed(2), T.slew.toFixed(0)) + words.moonSize(T.degrees), p = show.facts!;
  return [[words.moving, words.modes[m.mode] || m.mode, turning ? words.spinning : swing, words.modeFrom], [words.steady, ready ? words.within(s.guide.toFixed(0)) : words.wait, ready ? words.quarter(distance) : words.lock, words.guide], sun, [words.cold, `${Math.round(cold)}`.replace('-', '\u2212') + (lang === 'en' ? ' \u00b0F' : ' \u00b0C'), words.coldNote, words.temp], ...light,
    [words.soFar, words.ofShots(m.n, show.shots.length), words.done(Math.round((100 * m.n) / show.shots.length)), words.exposure], ...body, home, [words.tricky, p.tricky[lang], p.trickyNote[lang], words.notes]];
}

type Row = [string, string, string, 'T' | 'A' | 'C', string?, string?];
const KIND = { T: 'sent', A: 'record', C: 'worked' };
function Line({ row: [name, value, unit, from, state, color] }: { row: Row }) { return <div className="tm"><span style={{ color }}><i className={KIND[from]} />{name}</span><b className={state}>{value}</b>{unit && <small>{unit}</small>}</div>; }
function Limit({ row, value, limit }: { row: Row; value: number | null; limit: number }) { return <div className="gauge"><Line row={row} /><span className="limit" aria-hidden="true">{value != null && <i style={{ left: `${50 + 40 * clamp(value / limit, -1.2, 1.2)}%` }} />}</span><small><span>{'\u2212'}{limit}</span><span>+{limit}</span></small></div>; }

export function TelemetryPanel({ show, m, tm, t, words, sources, health }: { show: Show; m: Moment | null; tm: Telemetry | null; t: number; words: Words; sources?: string; health: Health | null }): ReactNode {
  const none = '\u2014', on = !!m && !!tm, live = show.live, iso = new Date(t).toISOString(), two = (v: number) => String(v).padStart(2, '0'), met = Math.max(0, Math.floor((t - Date.parse(LIFTOFF)) / 60000)), s = m?.shot, T = m?.stop?.turn, w = words.groups, range = on ? tm!.km : whereAt(t).km, ready = m?.mode === 'IH';
  const shooting = show.kind === 'shoot', v = (f: () => string) => (on ? f() : none), known = (f: () => string) => (on && !m!.frozen ? f() : none), h = (f: (x: Health) => string) => (health ? f(health) : none), shoot = on && shooting ? Math.max(0, Math.round((m!.t - show.start) / 60000)) : 0;
  const groups: [string, Row[]][] = [
    [w[0], [['DATE', iso.slice(0, 10), '', on ? 'T' : 'C'], ['UTC', iso.slice(11, 19), '', on ? 'T' : 'C'], ['MET', `${String(Math.floor(met / 1440)).padStart(3, '0')}/${two(Math.floor(met / 60) % 24)}:${two(met % 60)}`, '', 'C'], ['RANGE', range ? commas(range / 1000) + ',000' : none, 'km', 'C'], ['RANGE RATE', on && tm!.speed != null ? signed(tm!.speed, 3) : none, 'km/s', 'C'], ['LIGHT TIME', range ? (range / 299792.458).toFixed(2) : none, 's', 'C']]],
    [w[1], [['MODE', v(() => m!.mode), '', 'T', on ? (ready ? 'good' : 'warn') : ''], ['RA', known(() => tm!.aim.ra.toFixed(2)), 'deg', 'C'], ['DEC', known(() => signed(tm!.aim.dec, 2)), 'deg', 'C'], ['ROLL', known(() => tm!.aim.roll.toFixed(2)), 'deg', 'C'], ['LAST TURN', T ? T.degrees.toFixed(3) : none, 'deg', 'C'], ['TURN TIME', T ? T.slew.toFixed(1) : none, 's', 'T']]],
    [w[2], [...[0, 1, 2, 3].map((i): Row => ['Q' + (i + 1), v(() => signed(m!.q[i], 6)), '', m?.rebuilt ? 'C' : 'T']), ['BODY RATE', v(() => tm!.body.toFixed(4)), 'deg/s', 'C']]],
    [w[3], [0, 1, 2, 3, 4, 5].map((i): Row => ['WHEEL ' + (i + 1), v(() => signed(m!.wheels[i])), '', 'T'])],
    [w[4], [['FILTER', m?.filter || none, '', 'T'], ['EXPOSURE', v(() => (live ? String(m!.n) : shooting ? `${m!.n}/${show.shots.length}` : none)), '', 'A'], ['EXP TIME', s ? s.exposure.toFixed(1) : none, 's', 'A'], ['GUIDE STAR', s?.star && ready ? s.star : none, '', 'A'], ['GUIDE ERROR', s?.guide && ready ? s.guide.toFixed(1) : none, 'mas', 'C'], ['DET TEMP', s?.temp ? s.temp.toFixed(3) : none, 'K', 'C'], ['SHOOT TIME', on && shooting ? `${two(Math.floor(shoot / 60))}:${two(shoot % 60)}` : none, 'h:m', 'A']]],
    [w[6], [['TELESCOPE', h((x) => signed(x.telescope, 2)), '\u00b0C', 'T'], ['BARREL 1B', h((x) => signed(x.barrel, 2)), '\u00b0C', 'T'], ['SCI FILE', h((x) => (x.file ? String(x.file) : 'NONE')), '', 'T'], ['ANTENNA', h((x) => x.antenna), '', 'T'], ['WHL NEAR SAT', h((x) => String(x.nearLimit)), 'of 6', 'T'], ...(health && health.nearZero === undefined ? [] : [['WHL NEAR ZERO', h((x) => String(x.nearZero)), 'of 6', 'T']] as Row[]), ['GYROS ACTIVE', h((x) => String(x.gyros)), 'of 4', 'T']]],
  ];
  const guides = useMemo(() => (show.kind !== 'shoot' ? null : { xs: show.shots.map((_, i) => i / (show.shots.length - 1)), values: show.shots.map((x) => x.guide) }), [show, live]);
  const limit = (name: string, value: number | null, max: number) => <Limit key={name} row={[name, value == null ? none : signed(value, 2), 'deg', 'C', value == null ? '' : Math.abs(value) < max ? 'good' : 'bad']} value={value} limit={max} />;
  return <section className="panel telemetry" aria-label={words.telemetry} data-page-sources={sources}>
    <div className="row"><h2>{words.telemetry}</h2><p className="key"><span><i className="sent" />{words.sentDown}</span><span><i className="record" />{words.record}</span><span><i className="worked" />{words.calculated}</span></p></div>
    <div className="groups">{groups.map(([name, rows]) => <div key={name}><h3>{name}</h3>{rows.map((r) => <Line key={r[0]} row={r} />)}</div>)}
      <div><h3>{w[5]}</h3>{limit('SUN PITCH', on && !m!.frozen ? tm!.sun.pitch : null, 36)}{limit('SUN ROLL', on && !m!.frozen ? tm!.sun.roll : null, 15)}<Line row={['EARTH ANG', known(() => tm!.earthAngle.toFixed(2)), 'deg', 'C']} /><Line row={['MOON ANG', on && !m!.frozen && tm!.moonAngle != null ? tm!.moonAngle.toFixed(2) : none, 'deg', 'C']} /></div></div>
    {guides && on && <div className="strip"><Plot name={words.guideStrip} color="#7fe3a3" xs={guides.xs} values={guides.values} from={0} lo={0} hi={Math.max(...guides.values)} at={Math.max(0, m!.n - 1) / (show.shots.length - 1)} now={ready && s ? s.guide.toFixed(1) + ' mas' : none} /></div>}
  </section>;
}

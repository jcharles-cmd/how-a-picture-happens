// How a picture happens. One clock drives everything on the page.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useUrlState } from '@grafana/pages';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-sans-condensed/400.css';
import '@fontsource/ibm-plex-sans-condensed/600.css';
import '@fontsource/ibm-plex-sans-condensed/700.css';
import { CREDIT, EVENTS, PHOTOS, type Lang } from './facts';
import { clamp, mix } from './sky';
import { carry, filterOf, LIVE_MINUTES, playhead, SHOOTS, shootOf, SPEEDS, telemetry, type Speed, TRIP_END, whereAt, ZERO, DAY, type Show } from './show';
import { Stage } from './Stage';
import { ModeStrip, Plain, plainCards, Plots, TelemetryPanel, TripMap } from './Panels';
import { extendTrip, healthAt, momentOf, MOMENTS, NO_DATA, READINGS, TRIP_DAYS, TRIP_SHOW, tripMoment, type Extra, type Health, type Special } from './trip';
import { File, SMALL_FILE, TRIP_FILE, type Texts } from './Files';
import { Where, type Aim } from './YourSky';
import { aim as aimOf, axesFrom } from './sky';
import { constellation, nearby } from './where';
import { TOUR, tourPlace, tourSays } from './tour';
import { Live, LIVE_SOURCES, LiveHealth, NewestAim, type LiveState } from './Live';
import { paint } from './paint';
import { commas, day, WORDS } from './words';
import './look.css';

type Mode = null | 'shots' | 'fly' | 'trip' | 'tour';
// id: the picture. u: seconds into its playback. t: the date. shooting: false while Roman travels between pictures. special: one of the three moments of the trip.
type Place = { id: string; u: number; t: number; shooting: boolean; special?: string };
const round = (v: number) => (v < 100 ? Math.round(v) : v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100);
const smooth = (k: number) => (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2);
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = (show: Show, u: number): Place => { const v = clamp(u, 0, show.length); return { id: show.id, u: v, t: show.at(v).t, shooting: true }; };

const during = (s: Special, u: number, id: string): Place => { const v = clamp(u, 0, s.length); return { id, u: v, t: s.at(v).t, shooting: false, special: s.id }; };

let grown = false; // the daily file is added once
export function App() {
  const [langRaw, setLang] = useUrlState('lang', 'en', { description: 'Language of the page', values: ['en', 'es'] }), lang = (langRaw === 'es' ? 'es' : 'en') as Lang, words = WORDS[lang];
  const [view, setView] = useUrlState('view', 'pictures', { description: 'Pictures from the archive, or live telemetry', values: ['pictures', 'live'] }), live = view === 'live';
  const [speedRaw, setSpeed] = useUrlState('speed', 'slow', { description: 'How fast a shoot plays', values: SPEEDS }), speed = SPEEDS.find((s) => s === speedRaw) || 'slow', byId = (id: string) => shootOf(id, speed);
  const [picture, setPicture] = useUrlState('picture', 'orion', { description: 'Which picture is open', values: SHOOTS.map((s) => s.id) });
  const [place, setPlace] = useState<Place>(() => at(byId(picture), playhead(byId(picture), Math.round(byId(picture).shots.length * 0.53))));
  const [liveRange, setLiveRange] = useState<{ from: string; to: string } | null>(null), [liveHealth, setLiveHealth] = useState<Health | null>(null), touring = useRef(false);
  const [mode, setMode] = useState<Mode>(null), [part, setPart] = useState<string | null>(null), [narrow, setNarrow] = useState(() => innerWidth < 720), [liveData, setLiveData] = useState<LiveState>({ show: null, state: 'loading' }), [liveU, setLiveU] = useState(0), [attempt, setAttempt] = useState(0);
  const speedNow = useRef<Speed>(speed); speedNow.current = speed; const now = useRef({ place, mode, liveU }); now.current = { place, mode, liveU };
  const fly = useRef({ from: 0, k: 0 }), rest = useRef(0), stage = useRef<HTMLElement>(null), tripPanel = useRef<HTMLElement>(null);
  useEffect(() => { const f = () => setNarrow(innerWidth < 720); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const [small, setSmall] = useState<Texts>({}), [photos, setPhotos] = useState<Texts>({}), [extra, setExtra] = useState<Extra | null>(null), [city, setCity] = useUrlState('city', nearby(), { description: 'City for the map of the sky' }), [needAim, setNeedAim] = useState(false), [aim, setAim] = useState<Aim | null>(null), tour = useRef(0), [tourAt, setTourAt] = useState(0);
  const painted = useMemo(() => Object.fromEntries(SHOOTS.map((s) => [s.id, paint(s.id, 150).whole])), []), thumbs: Texts = { ...painted, ...small };
  const gotTrip = useCallback((x: Texts | null) => { if (!x?.trip) return; try { const e = JSON.parse(x.trip) as Extra; if (!grown) { extendTrip(e); grown = true; } setExtra(e); } catch { /* the days built into the page still work */ } }, []);
  const gotAim = useCallback((a: Aim | null) => { const r = READINGS[READINGS.length - 1], old = aimOf(axesFrom(r.q)); setAim(a || { ra: old.ra, dec: old.dec, t: r.t, mode: r.mode }); }, []);

  const special = live ? undefined : momentOf(place.special || ''), resting = !live && !place.shooting && !special, picked = byId(place.id);
  const show: Show = live && liveData.show ? liveData.show : special || (resting ? TRIP_SHOW : picked), liveReady = live && !!liveData.show;
  const go = useCallback((p: Place) => { now.current.place = p; setPlace(p); }, []), run = useCallback((m: Mode) => { rest.current = 0; now.current.mode = m; setMode(m); }, []);
  const reveal = (el: HTMLElement | null) => { if (narrow) el?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); };

  // The clock
  useEffect(() => {
    if (!mode) return; let id = 0, last = performance.now();
    const tick = (time: number) => {
      id = requestAnimationFrame(tick); if (time - last < 24) return; const dt = Math.min(0.1, (time - last) / 1000); last = time;
      const p = now.current.place, here = shootOf(p.id, speedNow.current);
      if (live) { const L = liveData.show; if (!L) return; const u = now.current.liveU + dt; if (u >= L.length) { setLiveU(L.length); run(null); } else { now.current.liveU = u; setLiveU(u); } return; }
      if (now.current.mode === 'tour') { tour.current = Math.min(TOUR, tour.current + dt); setTourAt(tour.current); go(tourPlace(tour.current, speedNow.current)); if (tour.current >= TOUR) run(null); return; }
      const scene = momentOf(p.special || ''); if (scene) { if (p.u >= scene.length) run(null); else go(during(scene, p.u + dt, p.id)); return; }
      if (now.current.mode === 'fly') { fly.current.k = Math.min(1, fly.current.k + dt / 2.2); if (fly.current.k < 1) go({ ...p, t: mix(fly.current.from, here.start, smooth(fly.current.k)) }); else { reveal(stage.current); go(at(here, 0)); run('shots'); } return; }
      if (now.current.mode === 'shots') { if (p.u >= here.length) run(null); else go(at(here, p.u + dt)); return; }
      if (p.shooting && p.u < here.length) { go(at(here, p.u + (dt * here.length) / 6)); return; } // the whole trip plays each shoot faster
      if (p.shooting && (rest.current += dt) < 3) return; // time to see the finished photo
      rest.current = 0; const after = SHOOTS.find((s) => s.start > p.t + 60000), next = after && shootOf(after.id, speedNow.current), t = p.t + 2 * dt * DAY;
      if (next && t >= next.start) go(at(next, 0)); else if (t >= TRIP_END) { go({ ...p, t: TRIP_END, shooting: false }); run(null); } else go({ ...p, t, shooting: false });
    };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [mode, live, liveData.show]);

  // The one-minute tour. It starts by itself, unless the viewer does something first or prefers less motion.
  const startTour = () => { setPart(null); touring.current = false; if (live) setView('pictures'); tour.current = 0; setTourAt(0); setPicture('orion'); go(tourPlace(0, speedNow.current)); run('tour'); reveal(stage.current); };
  useEffect(() => { if (calm || live || picture !== 'orion') return; let on = true; const stop = () => { on = false; }, id = setTimeout(() => { if (on && !now.current.mode) { tour.current = 0; run('tour'); } }, 2500); addEventListener('pointerdown', stop); addEventListener('keydown', stop); return () => { clearTimeout(id); removeEventListener('pointerdown', stop); removeEventListener('keydown', stop); }; }, []);

  // Live starts by itself when the data lands
  const gotLive = useCallback((d: LiveState) => { setLiveData(d); if (d.show) { const u = calm ? d.show.length : 0; now.current.liveU = u; setLiveU(u); if (!calm) run('shots'); } }, []);
  const openLive = () => { run(null); setPart(null); setLiveData({ show: null, state: 'loading' }); setView('live'); }, closeLive = () => { run(null); setView('pictures'); };
  const setPace = (v: Speed) => { if (v === speed) return; const p = now.current.place, to = shootOf(p.id, v); speedNow.current = v; if (p.shooting) go(at(to, carry(byId(p.id), to, p.u))); setSpeed(v); };
  const watch = (s: Special) => { setPart(null); touring.current = false; reveal(stage.current); go(during(s, calm ? s.length / 2 : 0, place.id)); run(calm ? null : 'shots'); };
  const pick = (chosen: Show) => { const s = byId(chosen.id); setPart(null); touring.current = false; if (live) setView('pictures'); setPicture(s.id); if (calm) { run(null); go(at(s, playhead(s, 1))); return; } reveal(tripPanel.current); fly.current = { from: now.current.place.t, k: 0 }; go({ id: s.id, u: 0, t: now.current.place.t, shooting: false }); run('fly'); };
  const play = () => { setPart(null); if (mode === 'shots' || mode === 'tour') return run(null); if (live) { if (liveU >= show.length) { now.current.liveU = 0; setLiveU(0); } return run('shots'); } if (special) { go(during(special, place.u < special.length ? place.u : 0, place.id)); return run('shots'); } if (resting) return playTrip(); const s = byId(place.id); go(at(s, place.shooting && place.u < s.length ? place.u : 0)); run('shots'); };
  const playTrip = () => { setPart(null); if (mode === 'trip') return run(null); if (live) setView('pictures'); const more = !live && (touring.current || resting) && place.t < TRIP_END; touring.current = true; go(more ? { ...now.current.place, special: undefined } : { id: SHOOTS[0].id, u: 0, t: ZERO, shooting: false }); run('trip'); };
  const moveTrip = (days: number) => { run(null); setPart(null); touring.current = true; const t = ZERO + days * DAY, past = [...SHOOTS].reverse().find((x) => x.start <= t), s = past && byId(past.id); if (s && t <= s.end + 0.03 * DAY) { const i = s.shots.findIndex((x) => x.end > t); go(at(s, playhead(s, i < 0 ? s.shots.length : i + 1))); } else go({ id: (s || SHOOTS[0]).id, u: s ? s.length : 0, t, shooting: false }); };

  const flying = mode === 'fly', waiting = live && !liveReady, trip = resting && !flying ? tripMoment(place.t, mode === 'trip' || mode === 'tour') : null, m = waiting ? null : resting ? trip && trip.m : show.at(live ? liveU : place.u), tm = m ? telemetry(show, m) : null, t = m && !resting ? m.t : place.t, u = live ? liveU : resting ? (place.t - ZERO) / DAY : place.u, free = special && m ? special.free(m) : trip ? trip.free : resting ? NO_DATA : null, health = live ? liveHealth : flying ? null : healthAt(m ? m.t : t);
  const before = resting && place.t < SHOOTS[0].start, next = SHOOTS.find((s) => s.start > t + 60000), note = [...EVENTS].reverse().find((e) => Date.parse(e.time) <= t + 1)?.note[lang] || EVENTS[0].note[lang], n = m ? m.n : 0, all = show.shots.length, W = words.tale;
  const tale = (() => {
    if (mode === 'tour' && !part) return tourSays(tourAt, m, picked, words, lang);
    if (part || waiting) return null; if (special && m) return special.special.tale(m)[lang]; if (flying) return W.flying(day(picked.start, lang)); if (!m || resting) return before ? note : t < Date.parse('2026-12-07') ? W.coast(!!next) : note;
    if (live) return m.mode === 'SLEW' || m.mode === 'SETTLE' ? W.liveTurn : m.open ? W.liveShot : W.liveIdle;
    const s = m.stop!, many = show.fields.length > 1; if (n >= all && m.open) return W.done;
    if (u < s.begin + s.move) { if (m.mode === 'SETTLE') return W.settle; if (!s.before) return s.turn.degrees > 1 ? W.arrive(Math.round(s.turn.degrees), Math.round(s.turn.slew / 60)) : W.there; return s.before.field === s.field ? W.filter(filterOf(s.filter).name[lang]) : W.turn(s.field + 1, show.fields.length); }
    return !m.open ? (m.mode === 'SETTLE' ? W.settle : W.shift) : many ? W.many : W.one;
  })();
  const photo = !live && !special && !resting ? photos[place.id] : undefined, over = !live && !special && place.shooting && place.u >= show.length - 0.06, touringNow = mode === 'tour', file = PHOTOS[place.id], unused = show.facts ? show.order.filter((f) => !(['red', 'green', 'blue', 'detail'] as const).some((k) => show.facts![k].includes(f))).map((f) => filterOf(f).name[lang].toLowerCase()).join(', ') : '';
  const caption = flying || waiting ? '' : !m ? words.noData : resting ? (m.frozen ? words.frozen : mode === 'trip' || mode === 'tour' ? words.daily : words.realSize) : special ? (m.rebuilt ? words.rebuilt : special.bigger > 1 ? words.bigger(special.bigger) : words.momentSize) : m.arriving > 0.01 ? words.arriving(Math.round(m.stop!.turn.degrees)) : over ? (photo ? words.photoBy + CREDIT : words.drawing) : words.bigger(Math.round(show.zoom)) + (photo || live ? '' : '\n' + words.drawing);
  const rush = mode === 'trip' ? show.length / 6 : 1; // the trip squeezes each shoot into six seconds
  const pacing = touringNow ? words.tour.pace : live ? words.minutesShown(LIVE_MINUTES) + words.fasterAll(Math.round(show.speed.turn)) : resting ? words.tripPace : special ? words.momentPace(Math.round(special.speed.turn)) : m && !m.stop!.before && m.stop!.turn.degrees > 1 && u < m.stop!.begin + m.stop!.move ? words.fasterSwing(round(show.speed.arrive * rush)) : words.faster(round(show.speed.turn * rush), show.speed.shift ? round(show.speed.shift * rush) : 0, round(show.speed.expose * rush));
  const counter = live ? (liveData.show ? words.ageValue(Math.round((Date.now() - liveData.show.end) / 60000)) : '') : special ? `${day(t, lang)}, ${new Date(t).toISOString().slice(11, 19)} UTC` : m && !resting ? `${n ? words.shotOf(n, all) : words.ready}, ${new Date(t).toISOString().slice(11, 16)} UTC` : flying ? day(picked.start, lang) : next ? words.next + next.name[lang] : words.taken;
  const heading = live ? words.liveName : special ? special.name[lang] : flying ? picked.name[lang] : !resting ? show.name[lang] : before ? words.leaving : words.coasting, finished = u >= show.length && !mode, sources = live ? LIVE_SOURCES : undefined, bandId = m?.filter;
  const cards = useMemo(() => (waiting ? [] : plainCards(show, m, tm, t, words, lang, note, next, health)), [show, health?.t, m?.mode, m?.n, m?.open, m?.filter, Math.round(t / (m ? 60000 : DAY / 4)), lang, waiting]);

  return <main className="roman" lang={lang}>
    <header><div><h1>{words.title}</h1><p>{words.sub}</p><p className="line">{words.line}</p></div><nav><button className={touringNow ? 'quiet' : 'play'} onClick={touringNow ? () => run(null) : startTour}>{touringNow ? words.tour.stop : words.tour.start}</button><button className={live ? 'quiet' : 'liveButton'} onClick={live ? closeLive : openLive}>{live ? words.replay : <><i />{words.live}</>}</button><button className="quiet" lang={lang === 'en' ? 'es' : 'en'} onClick={() => setLang(lang === 'en' ? 'es' : 'en')}>{words.other}</button></nav></header>
    <File day={SMALL_FILE} onRead={(x) => x && setSmall(x)} /><File day={TRIP_FILE} onRead={gotTrip} />{PHOTOS[picture] && !photos[picture] && <File key={picture} day={PHOTOS[picture]!.day} onRead={(x) => x?.photo && setPhotos((p) => ({ ...p, [picture]: x.photo }))} />}
    {needAim && !aim && <NewestAim onAim={gotAim} />}
    {live && <Live key={attempt} onData={gotLive} onRange={setLiveRange} />}
    {liveReady && liveRange && <LiveHealth at={show.end} range={liveRange} onHealth={setLiveHealth} />}
    <div className="board">
      <section className="panel shoot" ref={stage} data-page-sources={sources}>
        {waiting ? <div className="wait" role="status"><p>{liveData.state === 'loading' ? words.loading : liveData.state === 'failed' ? words.failed : words.stale}</p>{liveData.state === 'loading' ? <i className="pulse" /> : <button className="play" onClick={() => { setLiveData({ show: null, state: 'loading' }); setAttempt(attempt + 1); }}>{words.retry}</button>}</div>
          : <Stage show={show} photo={photo} finished={over} m={m} tm={tm} free={free} hidden={!live && !place.shooting} narrow={narrow} words={words} lang={lang} part={part} onPart={(id) => setPart(part === id ? null : id)} caption={caption} />}
        <div className="controls"><div className="top">
          <button className="play" onClick={play} disabled={waiting}>{mode === 'shots' || touringNow || (resting && mode === 'trip') ? words.pause : resting ? words.playTrip : finished && m ? words.again : live ? words.playLive : special ? words.playMoment : words.play}</button>
          <div className="name"><b>{heading}</b><span>{counter}</span></div>
          <p className={touringNow ? 'tale loud' : 'tale'} aria-live="off">{part ? <span><b>{words.parts[part][0]}.</b> {words.parts[part][1]}</span> : tale}</p></div>
          {!live && place.shooting && <div className="bands" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${show.order.length}, minmax(0, 1fr))` }}>{show.order.map((b) => { const total = show.shots.filter((s) => s.filter === b).length, got = show.shots.slice(0, n).filter((s) => s.filter === b).length, on = bandId === b, f = filterOf(b); return <div key={b}><span style={{ color: on ? f.color : undefined }}>{narrow && show.order.length > (lang === 'es' ? 4 : 5) && !on ? '\u00a0' : f.name[lang]}</span><i><i style={{ width: `${(100 * got) / total}%`, background: f.color }} /></i></div>; })}</div>}
          {live ? <input type="range" aria-label={words.scrub} min={0} max={show.length} step={0.05} value={waiting ? 0 : liveU} disabled={waiting} onChange={(e) => { run(null); setLiveU(Number(e.target.value)); }} />
            : resting ? <input type="range" aria-label={words.moveTrip} min={0} max={TRIP_DAYS} step={0.125} value={u} onChange={(e) => moveTrip(Number(e.target.value))} />
            : special ? <input type="range" aria-label={words.scrub} min={0} max={special.length} step={0.05} value={place.u} onChange={(e) => { run(null); go(during(special, Number(e.target.value), place.id)); }} />
            : <input type="range" aria-label={words.choose} min={0} max={show.length} step={0.05} value={place.u} onChange={(e) => { run(null); go(at(show, Number(e.target.value))); }} />}
          <div className="pace">{!live && place.shooting && <div role="group" aria-label={words.speed}>{SPEEDS.map((s) => <button key={s} aria-pressed={s === speed} onClick={() => setPace(s)}>{words.speeds[s]}</button>)}</div>}<p className="note">{waiting ? '' : pacing}</p></div>
          {touringNow && <i className="tourBar" style={{ width: `${(100 * tourAt) / TOUR}%` }} />}
          {!live && place.shooting && !touringNow && <p className="note">{photo && file ? <>{words.layers} {words.also[place.id] || ''}{unused ? words.unused(unused) : ''} <a href={file.page} target="_blank" rel="noreferrer">{words.fullSize}</a></> : words.noPhoto} {words.tap}</p>}
        </div>
      </section>
      <div className="side">
        <section className="panel"><h2>{words.pick}</h2><div className="cards">{SHOOTS.map((s) => <button key={s.id} aria-pressed={!live && s.id === place.id && (place.shooting || flying)} onClick={() => pick(s)}><img src={thumbs[s.id]} alt="" /><span><b>{s.facts!.short[lang]}</b>{day(s.start, lang, true)}<br />{s.shots.length} {words.shots}{small[s.id] ? '' : <><br />{words.drawn}</>}</span></button>)}</div></section>
        {liveReady && <section className="panel recent" data-page-sources='["shots","mode"]'><h2>{words.recent}</h2><table><thead><tr><th>{words.utc}</th><th>{words.len}</th><th>{words.filterCol}</th></tr></thead><tbody>{[...show.shots].filter((s) => m && s.start <= m.t).reverse().slice(0, 9).map((s) => { const f = filterOf(s.filter); return <tr key={s.start} className={m!.t <= s.end ? 'nowShot' : ''}><td>{new Date(s.start).toISOString().slice(11, 19)}</td><td>{Math.round(s.exposure)} s</td><td style={{ color: f?.color }}>{f ? f.name[lang] : s.filter}</td></tr>; })}</tbody></table></section>}
        {!live && <section className="panel trip" ref={tripPanel}><div className="row"><h2>{words.trip}</h2><button className="play" onClick={playTrip}>{mode === 'trip' ? words.pause : words.playTrip}</button></div>
          <div className="row day"><b>{day(t, lang)}</b><span>{words.dayOf(Math.floor((t - ZERO) / DAY) + 1)}</span></div><TripMap t={t} label={place.shooting ? show.facts!.short[lang] : 'Roman'} words={words} />
          <input type="range" aria-label={words.moveTrip} min={0} max={TRIP_DAYS} step={0.125} value={(t - ZERO) / DAY} onChange={(e) => moveTrip(Number(e.target.value))} />
          <div className="row ends"><span>{words.launch}</span><span>{day(TRIP_END, lang, true)}</span></div><p className="far"><b>{commas(whereAt(t).km / 1000)},000 km</b> {words.fromHome}</p>{note === tale ? null : <p className="note news">{note}</p>}</section>}
      </div>
      {!waiting && <><div className="turnsArea" data-page-sources={sources}><Plots show={show} m={m} u={u} words={words} health={health} note={(live ? words.rawLive : resting ? words.tripNote : special ? words.momentNote : words.rawWheels) + (show.plotFrom && !live ? ' ' + words.swing : '')} />
          {!live && <section className="panel days"><ModeStrip t={t} words={words} /><div><h3>{words.moments}</h3><div className="moments">{MOMENTS.map((s) => <button key={s.id} aria-pressed={special === s} onClick={() => watch(s)}><b>{s.special.title[lang]}</b>{s.special.date[lang]}</button>)}</div></div></section>}</div>
        <Plain cards={cards} words={words} sources={sources} />
        <TelemetryPanel show={show} m={m} tm={tm} t={m ? m.t : t} words={words} sources={sources} health={health} /></>}
      <Where aim={aim} words={words} lang={lang} city={city} onCity={setCity} onNeed={() => setNeedAim(true)} />
      {extra && extra.recent.length > 0 && <section className="panel lately" data-page-sources='["files"]'><h2>{words.lately}</h2><p className="note">{words.latelyNote(day(Date.parse(extra.made), lang))}</p><ul>{extra.recent.map((s) => <li key={s.start}><b>{day(s.start, lang, true)}</b><span>{constellation(s.ra, s.dec, lang)}</span><span>{commas(s.shots)} {words.shots}</span><span className="dots">{s.filters.map((f) => filterOf(f)).filter(Boolean).map((f) => <i key={f.id} style={{ background: f.color }} title={f.name[lang]} />)}</span></li>)}</ul></section>}
      <section className="panel why"><h2>{words.why}</h2><div>{words.story.map((s) => <p key={s}>{s}</p>)}</div><p className="by">{words.by}</p></section>
    </div>
    <footer>{words.foot}</footer>
  </main>;
}

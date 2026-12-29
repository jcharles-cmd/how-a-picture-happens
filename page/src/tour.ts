// The one-minute tour: launch, the swing to Orion, the shoot, the finished photo. It plays the same data as the rest of the page.
import { clamp, mix } from './sky';
import { filterOf, shootOf, ZERO, type Moment, type Show, type Speed } from './show';
import { day } from './words';
import type { Lang } from './facts';
import type { Words } from './words';

export const TOUR = 60, [FLY, SWING, CLICK, SHOOT] = [10, 16, 23, 46];
export function tourPlace(T: number, speed: Speed) {
  const s = shootOf('orion', speed), arrive = s.stops[0].move, first = arrive + (speed === 'slow' ? 7 : 3), at = (u: number) => ({ id: 'orion', u: clamp(u, 0, s.length), t: s.at(clamp(u, 0, s.length)).t, shooting: true });
  if (T < FLY) return { id: 'mw', u: 0, t: mix(ZERO, s.stops[0].turn.start, T / FLY), shooting: false };
  return at(T < SWING ? (arrive * (T - FLY)) / (SWING - FLY) : T < CLICK ? mix(arrive, first, (T - SWING) / (CLICK - SWING)) : mix(first, s.length, clamp((T - CLICK) / (SHOOT - CLICK), 0, 1)));
}
export function tourSays(T: number, m: Moment | null, _: Show, words: Words, lang: Lang) {
  const W = words.tour, s = shootOf('orion', 'fast'), first = s.stops[0].turn;
  if (T < 4) return W.leave; if (T < FLY) return W.cruise; if (T < SWING) return W.swing(day(s.start, lang), Math.round(first.degrees)); if (T < CLICK) return W.click;
  if (T < SHOOT) return m?.filter ? W.light(filterOf(m.filter).name[lang].toLowerCase(), m.filter === 'F146', m.n, s.shots.length) : W.click;
  return T < 53 ? W.done(s.shots.length, Math.round((s.end - s.start) / 3600000)) : W.after;
}

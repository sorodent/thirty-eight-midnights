import { PLACES } from './places.js';

const FIRST = 840, QUARTER = 9e5, DAY = 864e5;
export const SPB = 0.6; // seconds in a beat; a beat is a quarter of an hour

export const beatOf = offset => (FIRST - offset) / 15;

export function offsetAt(zone, now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(now).map(x => [x.type, +x.value]));
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(now / 6e4) * 6e4) / 6e4);
}

export function targetYear(now) {
  const early = new Date(now + FIRST * 6e4), utc = new Date(now);
  return early.getUTCMonth() === 0 ? early.getUTCFullYear() : utc.getUTCFullYear() + 1;
}

// Where midnight really is. Between 10:00 and 12:00 UTC two midnights are on the
// map at once; the new year's own one wins, otherwise the one just setting out.
export function liveMidnight(now) {
  const year = targetYear(now);
  const started = Date.UTC(year, 0, 1) - FIRST * 6e4;
  const newYear = now >= started && now <= started + 26 * 36e5;
  const wrap = ms => (ms % DAY + DAY) % DAY;
  const since = newYear ? now - started : wrap(now - started), beat = since / QUARTER;
  const places = [];
  for (const p of PLACES) {
    const at = beatOf(offsetAt(p.zone, now));
    if (!places.some(q => q.beat === at)) places.push({ ...p, beat: at });
  }
  places.sort((a, b) => a.beat - b.beat);
  const passed = places.filter(p => p.beat <= beat).length;
  const next = places[passed] ?? places[0];
  const minutes = Math.ceil(wrap(next.beat * QUARTER - since) / 6e4);
  const day = d => new Date(now + (FIRST - beat * 15) * 6e4 + d * 432e5).toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' });
  return { year, newYear, beat, places, passed, next, minutes, before: day(-1), after: day(1) };
}

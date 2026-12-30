import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES } from './places.js';
import { ART } from './art.js';
import { SPB, beatOf, liveMidnight, offsetAt, targetYear } from './time.js';
import { WINDOW, letGo, newRun, sizeOf, summary, wordFor } from './rules.js';

const offsetsIn = (zones, now) => new Set(zones.map(z => offsetAt(z, now)));

test('every place has the offset its time zone really has at new year', () => {
  for (const p of PLACES) assert.equal(offsetAt(p.zone, Date.UTC(2027, 0, 1)), p.offset, p.name);
});

test('no offset in use anywhere is missing', () => {
  const real = offsetsIn([...Intl.supportedValuesOf('timeZone'), 'Etc/GMT+12'], Date.UTC(2027, 0, 1));
  assert.deepEqual([...real].sort((a, b) => b - a), PLACES.map(p => p.offset));
});

test('Kiritimati to Pago Pago takes one minute, on whole beats', () => {
  assert.equal(beatOf(PLACES[0].offset), 0);
  assert.equal(beatOf(PLACES.at(-2).offset) * SPB, 60);
  for (const p of PLACES) assert.ok(Number.isInteger(beatOf(p.offset)), p.name);
});

test('every place has its own drawing', () => {
  for (const p of PLACES) assert.ok(ART[p.art]?.length, p.art);
  assert.equal(new Set(PLACES.map(p => p.art)).size, PLACES.length);
});

test('letting go on every midnight lights all 38', () => {
  const run = newRun();
  for (const p of PLACES) letGo(run, beatOf(p.offset) - 0.8, beatOf(p.offset));
  assert.equal(summary(run).count, 38);
  assert.equal(summary(run).nobody, true);
});

test('letting go outside the window lights nothing', () => {
  const run = newRun(), beat = beatOf(720);
  assert.equal(letGo(run, beat - 2, beat + (WINDOW + 0.01) / SPB).place, -1);
  assert.equal(letGo(run, beat - 2, beat - (WINDOW + 0.01) / SPB).place, -1);
  assert.equal(summary(run).count, 0);
});

test('a place lights once, and the first burst stands', () => {
  const run = newRun(), beat = beatOf(720);
  assert.equal(letGo(run, beat - 3, beat).place, 3);
  assert.equal(letGo(run, beat, beat + 0.1).place, -1);
  assert.equal(run.lit[3].size, 1);
});

test('longer holds make bigger bursts, up to a limit', () => {
  assert.ok(sizeOf(1) < sizeOf(2));
  assert.equal(sizeOf(3), sizeOf(3.9));
  assert.equal(sizeOf(-0.01), 0);
});

test('words follow the timing', () => {
  assert.equal(wordFor(0.02), 'on the dot');
  assert.equal(wordFor(-0.08), 'a hair early');
  assert.equal(wordFor(0.15), 'a bit late');
});

test('the year being waited for', () => {
  assert.equal(targetYear(Date.UTC(2026, 6, 1)), 2027);
  assert.equal(targetYear(Date.UTC(2026, 11, 31, 9, 59)), 2027);
  assert.equal(targetYear(Date.UTC(2026, 11, 31, 10, 1)), 2027);
  assert.equal(targetYear(Date.UTC(2027, 0, 1, 20)), 2027);
  assert.equal(targetYear(Date.UTC(2027, 1, 1)), 2028);
});

test('real midnight on new year’s eve', () => {
  const before = liveMidnight(Date.UTC(2026, 11, 31, 9, 50));
  assert.equal(before.newYear, false);
  const india = liveMidnight(Date.UTC(2026, 11, 31, 18, 31));
  assert.equal(india.newYear, true);
  assert.equal(india.passed, 16);
  assert.equal(india.next.name, 'Karachi');
  assert.equal(india.minutes, 29);
  assert.equal(liveMidnight(Date.UTC(2027, 0, 1, 11, 30)).next.name, 'Baker Island');
});

test('real midnight on ordinary days', () => {
  const eve = liveMidnight(Date.UTC(2026, 11, 30, 19, 55));
  assert.equal(eve.next.name, 'Dubai');
  assert.equal(eve.minutes, 5);
  assert.deepEqual([eve.before, eve.after], ['Wednesday', 'Thursday']);
  const summer = liveMidnight(Date.UTC(2026, 6, 1, 22, 50));
  assert.equal(summer.next.offset, 0, 'London is an hour ahead in July');
  assert.equal(summer.minutes, 10);
});

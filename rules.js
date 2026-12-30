import { PLACES } from './places.js';
import { SPB, beatOf } from './time.js';

export const WINDOW = 0.19; // seconds either side of midnight that still count
const FULL = 3; // beats of holding for the biggest burst
export const FIZZLE = 4;

export const newRun = () => ({ lit: PLACES.map(() => null) });

export const sizeOf = heldBeats => Math.max(0, Math.min(heldBeats / FULL, 1));

export function letGo(run, pressedBeat, beat) {
  const size = sizeOf(beat - pressedBeat);
  let best = -1, error = Infinity;
  PLACES.forEach((p, i) => {
    const e = (beat - beatOf(p.offset)) * SPB;
    if (!run.lit[i] && Math.abs(e) < Math.abs(error)) { best = i; error = e; }
  });
  if (Math.abs(error) > WINDOW) return { place: -1, size };
  run.lit[best] = { size, error };
  return { place: best, size, error };
}

export const wordFor = error => {
  const e = Math.abs(error);
  if (e <= 0.05) return 'on the dot';
  return (e <= 0.11 ? 'a hair ' : 'a bit ') + (error < 0 ? 'early' : 'late');
};

export function summary(run) {
  const lit = run.lit.map((l, i) => l && { ...l, place: PLACES[i] }).filter(Boolean);
  const mean = lit.length ? Math.round(lit.reduce((s, l) => s + l.error, 0) / lit.length * 1000) : 0;
  const biggest = lit.reduce((a, b) => (a && a.size >= b.size ? a : b), null);
  return { count: lit.length, mean, biggest: biggest?.place.name, nobody: !!run.lit.at(-1) };
}

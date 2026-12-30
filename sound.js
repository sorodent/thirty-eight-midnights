import { SPB } from './time.js';

const hz = midi => 440 * 2 ** ((midi - 69) / 12);
// Four chords, one an hour. The minute opens unresolved and lands home on Pago Pago.
const CHORDS = [
  { bass: 45, pad: [57, 62, 64, 67], bells: [81, 76, 79, 86] },
  { bass: 38, pad: [57, 62, 64, 66], bells: [78, 81, 74, 86] },
  { bass: 47, pad: [57, 59, 62, 66], bells: [83, 78, 74, 81] },
  { bass: 43, pad: [55, 59, 62, 66], bells: [79, 83, 74, 78] },
];
const LAST = 25;

export function makeSound(ctx) {
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -14;
  const master = ctx.createGain();
  master.gain.value = 0.7;
  out.connect(master).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const envelope = (at, attack, peak, length) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(out);
    return g;
  };
  const tone = (type, freq, at, peak, length, { attack = 0.004, to } = {}) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + length * 0.6);
    o.connect(envelope(at, attack, peak, length));
    o.start(at); o.stop(at + length);
  };
  const hiss = (type, freq, at, peak, length, attack = 0.002) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; s.loop = true;
    f.type = type; f.frequency.value = freq;
    s.connect(f).connect(envelope(at, attack, peak, length));
    s.start(at, Math.random()); s.stop(at + length);
  };
  const kick = (at, peak = 0.5) => tone('sine', 130, at, peak, 0.28, { to: 42 });
  const wood = (at, high) => tone('triangle', high ? 1250 : 830, at, high ? 0.16 : 0.09, 0.06);
  const pluck = (note, at, peak) => { tone('triangle', hz(note), at, peak, 0.5); tone('sine', hz(note) * 3, at, peak * 0.2, 0.14); };
  const bell = (note, at, peak) => { tone('sine', hz(note), at, peak, 1.6); tone('sine', hz(note) * 2.76, at, peak * 0.3, 0.5); tone('triangle', hz(note - 12), at, peak * 0.6, 0.9); };
  const pad = (notes, at, length) => notes.forEach((n, k) => tone(k % 2 ? 'sine' : 'triangle', hz(n), at, 0.045, length, { attack: 0.5 }));
  const chord = bar => CHORDS[((bar % 4) + 4) % 4];

  let whistle;
  return {
    // Schedules one hour of music, four beats from `at`. Bar -1 is the count-in.
    bar(n, at) {
      const { bass, pad: notes } = chord(n), beat = k => at + k * SPB;
      if (n > LAST) { hiss('lowpass', 420, at, 0.12, 4.5, 1.6); return; }
      if (n === LAST) {
        pad([...notes, 74, 78], at, 6); bell(74, at, 0.12); tone('triangle', hz(38), at, 0.3, 4); kick(at, 0.6);
        hiss('lowpass', 500, beat(2), 0.12, 5, 2);
        return;
      }
      for (let k = 0; k < 4; k++) wood(beat(k), k === 0);
      if (n < 0) return;
      const ocean = n >= 14 && n < 18;
      pad(notes, at, SPB * 4.6);
      if (ocean) hiss('lowpass', 500, at, 0.09, SPB * 4, SPB * 2);
      if (n >= 2) for (let k = 0; k < 8; k++) if (!ocean || k % 3 === 0) pluck(notes[[0, 2, 1, 3, 2, 3, 1, 2][k]] + (n >= 8 && k % 4 === 3 ? 12 : 0), beat(k / 2), 0.09);
      if (n >= 4 && !ocean) for (const [k, up] of [[0, 0], [1.5, 0], [2, 12], [3.5, 7]]) tone('triangle', hz(bass + up), beat(k), 0.26, 0.42);
      if (n >= 4 && !ocean) for (const k of n >= 20 ? [0, 1, 2, 3] : [0, 2]) kick(beat(k));
      if (n >= 6 && !ocean) for (let k = 0; k < 4; k++) hiss('highpass', 7000, beat(k + 0.5), 0.07, 0.07);
      if (n >= 8 && !ocean) for (const k of [1, 3]) { hiss('bandpass', 1900, beat(k), 0.2, 0.13); tone('sine', 330, beat(k), 0.1, 0.1, { to: 210 }); }
      if (n >= 22) for (let k = 0; k < 16; k++) hiss('highpass', 6000, beat(k / 4), 0.02 + k * (n - 21) * 0.0016, 0.05);
    },
    hold(at) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(420, at);
      o.frequency.linearRampToValueAtTime(1500, at + SPB * 4);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.035, at + 0.15);
      o.connect(g).connect(out);
      o.start(at);
      hiss('highpass', 2500, at, 0.12, 0.18);
      whistle = { o, g };
    },
    drop(at) {
      if (!whistle) return;
      whistle.g.gain.cancelScheduledValues(at);
      whistle.g.gain.setTargetAtTime(0, at, 0.015);
      whistle.o.stop(at + 0.1);
      whistle = null;
    },
    burst(at, size, place, beat) {
      tone('sine', 150, at, 0.35 + size * 0.3, 0.35 + size * 0.5, { to: 38 });
      hiss('lowpass', 900 + size * 1400, at, 0.3, 0.25 + size * 0.5);
      for (let k = 0; k < size * 12; k++) hiss('highpass', 4500, at + 0.15 + Math.random() * size * 0.8, 0.05, 0.03);
      const { bells } = chord(Math.floor(beat / 4 + 0.01));
      bell(bells[place % 4], at, 0.17);
      if (size > 0.6) bell(bells[(place + 1) % 4], at + SPB / 2, 0.09);
    },
    pop(at) { hiss('bandpass', 500, at, 0.25, 0.12); },
    level(on) { master.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.02); },
    stop() { master.gain.setTargetAtTime(0, ctx.currentTime, 0.08); setTimeout(() => master.disconnect(), 500); },
  };
}

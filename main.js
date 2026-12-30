import { PLACES } from './places.js';
import { SPB, beatOf, liveMidnight, targetYear } from './time.js';
import { FIZZLE, letGo, newRun, sizeOf, summary, wordFor } from './rules.js';
import { CREAM, DARK, INK, drawArt, drawBurst, drawSheet, fitText, inksOf } from './draw.js';
import { makeSound } from './sound.js';

const $ = id => document.getElementById(id);
const canvas = $('world'), c = canvas.getContext('2d');
const COUNT_IN = 6, END = 109; // beats before the first midnight and after it
const year = targetYear(Date.now());
const home = -new Date(year, 0, 1).getTimezoneOffset();
const track = PLACES.map((p, i) => ({ ...p, i, beat: beatOf(p.offset) }));

let W, H, ground, step, lineX;
let screen = 'title', run, beat = 0, held = null, muted = false;
let ctx, sound, nextBar, songStart;
let live = liveMidnight(Date.now()), liveAt = 0;
let shots = [], word = null, last = performance.now();

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * d; canvas.height = H * d;
  c.setTransform(d, 0, 0, d, 0, 0);
  ground = Math.round(H - Math.max(84, H * 0.15));
  step = Math.max(62, Math.min(W * 0.085, 150));
}

// Each place owns the sky halfway to its neighbours.
const panels = list => list.map((p, k) => {
  const left = k ? (p.beat - list[k - 1].beat) / 2 : 2, right = k < list.length - 1 ? (list[k + 1].beat - p.beat) / 2 : 2;
  return { ...p, from: p.beat - left, to: p.beat + right, tight: Math.min(left, right) * 2 };
});
const songPanels = panels(track);

// A burst can be stamped just after the frame that first draws it.
const age = (now, at) => Math.max(0, now - at);
const xOf = b => lineX + (beat - b) * step;
const artScale = p => Math.min(Math.min(p.tight, 2.3) * step * 0.0096, ground * 0.0048);
const burstHeight = size => ground - ground * (0.3 + 0.42 * size);
const burstRadius = size => Math.min(ground * 0.27, step * 1.9) * (0.4 + 0.6 * size);

function clockText(p) {
  const minutes = Math.floor((beat - p.beat) * 15), m = ((minutes % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}

function draw(now) {
  const title = screen === 'title', list = title ? live.panels : songPanels;
  c.fillStyle = DARK[0];
  c.fillRect(0, 0, W, H);
  const seen = list.filter(p => xOf(p.to) < W + step && xOf(p.from) > -step);

  for (const p of seen) {
    const x = xOf(p.to), w = (p.to - p.from) * step, lit = title ? p.beat <= beat && { size: 0.45, at: -1e9 } : run.lit[p.i];
    c.save();
    c.beginPath(); c.rect(x, 0, w, ground); c.clip();
    if (p.i % 2) { c.fillStyle = '#282b52'; c.fillRect(x, 0, w, ground); }
    const cx = xOf(p.beat), scale = artScale(p);
    drawArt(c, p.art, cx, ground, scale, DARK);
    if (lit) {
      const inks = inksOf(p.i), grown = Math.min(age(now, lit.at) / 450, 1), cy = burstHeight(lit.size);
      if (grown < 1) { c.beginPath(); c.arc(cx, cy, grown * Math.hypot(w, ground), 0, 7); c.clip(); }
      c.fillStyle = inks[0]; c.fillRect(x, 0, w, ground);
      drawArt(c, p.art, cx, ground, scale, inks);
    }
    c.restore();
    c.fillStyle = CREAM; c.fillRect(Math.round(x), 0, 3, ground);
  }
  for (const p of seen) {
    const lit = title ? p.beat <= beat && { size: 0.45, at: -1e9 } : run.lit[p.i];
    if (lit) drawBurst(c, p.i, xOf(p.beat), burstHeight(lit.size), Math.min(burstRadius(lit.size), title ? p.tight * step * 0.42 : 1e9), inksOf(p.i), Math.min(age(now, lit.at) / 500, 1));
  }
  shots = shots.filter(s => age(now, s.at) < 500);
  for (const s of shots) {
    c.globalAlpha = 1 - age(now, s.at) / 500;
    drawBurst(c, 0, xOf(s.beat), s.y, 26, ['', CREAM, CREAM, CREAM], age(now, s.at) / 500);
    c.globalAlpha = 1;
  }

  c.fillStyle = CREAM; c.fillRect(0, ground, W, H - ground);
  c.fillStyle = INK;
  for (let b = Math.ceil(beat - (W - lineX) / step); xOf(b) > 0; b++) c.fillRect(xOf(b) - 1, ground, 2, b % 4 ? 7 : 15);
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const size = Math.min(30, step * 0.32), room = H - ground;
  for (const p of seen) {
    const x = xOf((p.from + p.to) / 2), max = Math.min(p.to - p.from, 2.4) * step - 10;
    c.fillStyle = p.offset === home ? '#c8371f' : INK;
    fitText(c, p.name, x, ground + room * 0.52, size, max);
    fitText(c, p.offset === home ? 'your midnight ' + clockText(p) : clockText(p), x, ground + room * 0.78, Math.max(15, size * 0.66), max, 'Saira Condensed');
  }

  c.fillStyle = CREAM;
  c.fillRect(lineX - 2, 0, 4, ground);
  c.fillStyle = '#c8371f';
  c.beginPath(); c.moveTo(lineX - 9, ground + 1); c.lineTo(lineX + 9, ground + 1); c.lineTo(lineX, ground - 13); c.fill();
  const big = Math.min(64, W * 0.09), narrow = title && W < 760;
  if (!narrow) {
    const old = title && !live.newYear ? live.before : year - 1, fresh = title && !live.newYear ? live.after : year;
    c.font = `${title && !live.newYear ? big * 0.55 : big}px "Rozha One"`;
    for (const [text, side] of [[old, -1], [fresh, 1]]) {
      const w = c.measureText(text).width, x = side < 0 ? lineX - 14 - w : lineX + 14, y = Math.max(76, H * 0.12);
      c.fillStyle = side < 0 ? INK : CREAM;
      c.fillRect(x - 8, y - big * 0.82, w + 16, big * 1.05);
      c.fillStyle = side < 0 ? CREAM : INK;
      c.textAlign = 'left';
      c.fillText(text, x, y);
    }
  }

  if (held !== null) {
    const y = burstHeight(sizeOf(beatNow(now) - held)) , rise = Math.min((beatNow(now) - held) / 0.35, 1), ry = ground + (y - ground) * rise;
    c.fillStyle = '#f8b322';
    c.fillRect(lineX - 2, ry, 4, ground - ry);
    c.fillStyle = '#c8371f'; c.strokeStyle = CREAM; c.lineWidth = 3;
    c.beginPath(); c.moveTo(lineX, ry - 26); c.quadraticCurveTo(lineX + 12, ry - 10, lineX + 9, ry + 10); c.lineTo(lineX - 9, ry + 10); c.quadraticCurveTo(lineX - 12, ry - 10, lineX, ry - 26);
    c.stroke(); c.fill();
  }
  if (word && now - word.at < 900) {
    c.font = `${Math.min(26, W * 0.06)}px "Saira Condensed"`;
    c.textAlign = 'left';
    const w = c.measureText(word.text).width, y = Math.max(76, H * 0.12) + big * 0.23 + 38;
    c.fillStyle = CREAM; c.fillRect(lineX + 14, y - 26, w + 18, 36);
    c.fillStyle = INK; c.fillText(word.text, lineX + 23, y);
  }
  if (screen === 'play') {
    c.textAlign = 'left';
    c.font = `22px "Saira Condensed"`;
    const lit = `${run.lit.filter(Boolean).length} lit`;
    c.fillStyle = CREAM; c.fillRect(16, 14, c.measureText(lit).width + 24, 35);
    c.fillStyle = INK; c.fillText(lit, 28, 39);
    c.fillStyle = CREAM;
    if (beat < -1) { c.textAlign = 'right'; c.font = `${Math.min(34, W * 0.07)}px "Rozha One"`; c.fillText('Hold…', lineX - 18, ground * 0.55); }
    else if (beat < 0.3) { c.textAlign = 'right'; c.font = `${Math.min(34, W * 0.07)}px "Rozha One"`; c.fillText('let go at the line', lineX - 18, ground * 0.55); }
  }
}

// The title moves in rocket time only while a rocket is up; its world stands at the real midnight.
const titleClock = now => now / 1000 / SPB;
const beatNow = now => (screen === 'play' ? beat + (now - last) / 1000 / SPB : titleClock(now));

function heardTime() {
  const late = ctx.outputLatency || ctx.baseLatency || 0;
  return (ctx.currentTime - late - songStart) / SPB;
}

function frame(now) {
  const elapsed = Math.min((now - last) / 1000, 0.25) / SPB;
  if (screen === 'play') {
    beat += elapsed;
    if (ctx.state === 'running') {
      const off = heardTime() - beat;
      beat += Math.abs(off) > 0.15 ? off : off * 0.08;
    }
    while (nextBar <= 27 && beat > nextBar * 4 - 2) { sound.bar(nextBar, Math.max(songStart + nextBar * 4 * SPB, ctx.currentTime)); nextBar++; }
    if (beat > END) finish();
  } else if (screen === 'title') {
    if (now - liveAt > 5000 || !liveAt) refreshLive(now);
    beat = live.beat;
  }
  last = now;
  lineX = Math.round(W * (screen === 'title' && W >= 760 ? 0.72 : 0.62));
  if (held !== null && beatNow(now) - held > FIZZLE) release(now);
  if (screen !== 'done') draw(now);
  requestAnimationFrame(frame);
}

function refreshLive(now) {
  liveAt = now;
  live = liveMidnight(Date.now());
  live.panels = panels(live.places.map(p => ({ ...p, i: PLACES.findIndex(q => q.name === p.name) })));
  const wait = live.minutes > 59 ? `${Math.floor(live.minutes / 60)} h ${live.minutes % 60} min` : `${live.minutes} min`;
  $('live').textContent = live.newYear
    ? `Right now, ${live.year} has reached ${live.passed} of 38. Next is ${live.next.name}, in ${wait}.`
    : `Behind this card is the real midnight, right now. Next it reaches ${live.next.name}, in ${wait}.`;
}

function audio() {
  if (!ctx) ctx = new AudioContext({ latencyHint: 'interactive' });
  ctx.resume();
  if (!sound) { sound = makeSound(ctx); sound.level(!muted); }
}

function show(name) {
  screen = document.body.dataset.screen = name;
}

function start() {
  sound?.stop();
  sound = null;
  audio();
  run = newRun();
  held = null; word = null; shots = [];
  beat = -COUNT_IN;
  songStart = ctx.currentTime + COUNT_IN * SPB;
  nextBar = -1;
  last = performance.now();
  show('play');
  canvas.focus();
}

async function finish() {
  held = null;
  sound.drop(ctx.currentTime);
  show('done');
  const s = summary(run);
  const best = Math.max(s.count, +read('best') || 0);
  write('best', best);
  $('count').textContent = s.count ? `${s.count} of 38 midnights` : 'A quiet year';
  $('detail').textContent = [
    s.count && (Math.abs(s.mean) <= 10 ? 'On average, right on time.' : `On average ${Math.abs(s.mean)} thousandths of a second ${s.mean < 0 ? 'early' : 'late'}.`),
    s.biggest && `Your biggest was over ${s.biggest}.`,
    s.nobody ? 'You lit Baker Island too, where nobody lives.' : 'Baker Island is still dark. Nobody lives there, but midnight comes anyway.',
    best > s.count && `Your best is ${best}.`,
  ].filter(Boolean).join(' ');
  await document.fonts.ready;
  drawSheet($('sheet'), PLACES, run, home, year, s.count, W < 760 ? 4 : 8);
  $('sheet').setAttribute('aria-label', `A sheet of matchbox labels, one for each midnight. Lit: ${PLACES.filter((p, i) => run.lit[i]).map(p => p.name).join(', ') || 'none'}.`);
  $('done').scrollTop = 0;
  $('again').focus({ preventScroll: true });
}

const read = key => { try { return localStorage.getItem('midnights-' + key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem('midnights-' + key, value); } catch { /* private window */ } };

function press(at) {
  if (screen === 'done' || held !== null) return;
  audio();
  held = beatNow(at);
  sound.hold(ctx.currentTime);
}

function release(at) {
  if (held === null) return;
  const pressed = held, now = performance.now();
  held = null;
  sound.drop(ctx.currentTime);
  const b = beatNow(at), size = sizeOf(b - pressed);
  if (screen === 'play') {
    const hit = letGo(run, pressed, b);
    if (hit.place >= 0) {
      run.lit[hit.place].at = now;
      word = { text: wordFor(hit.error), at: now };
      sound.burst(ctx.currentTime, size, hit.place, track[hit.place].beat);
      return;
    }
  }
  sound.pop(ctx.currentTime);
  shots.push({ beat, y: burstHeight(size), at: now });
}

canvas.addEventListener('pointerdown', e => { if (e.button === 0) { canvas.setPointerCapture(e.pointerId); press(e.timeStamp); } });
canvas.addEventListener('pointerup', e => release(e.timeStamp));
canvas.addEventListener('pointercancel', e => release(e.timeStamp));
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === 'Escape' && screen === 'play') { sound.stop(); sound = null; held = null; show('title'); $('start').focus(); return; }
  if (e.code !== 'Space' || e.target.closest('button') || screen === 'done') return;
  e.preventDefault();
  if (!e.repeat) press(e.timeStamp);
});
addEventListener('keyup', e => { if (e.code === 'Space' && held !== null) { e.preventDefault(); release(e.timeStamp); } });
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { if (held !== null) { held = null; sound.drop(ctx.currentTime); } ctx.suspend(); } else ctx.resume();
});

$('start').onclick = start;
$('again').onclick = start;
$('mute').onclick = () => {
  muted = !muted;
  write('muted', muted ? '1' : '');
  $('mute').textContent = muted ? 'Sound off' : 'Sound on';
  $('mute').setAttribute('aria-pressed', muted);
  sound?.level(!muted);
  if (screen === 'play') canvas.focus();
};
$('save').onclick = () => $('sheet').toBlob(blob => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `thirty-eight-midnights-${year}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

if (read('muted')) $('mute').click();
resize();
Promise.all(['Rozha One', 'Saira Condensed'].map(f => document.fonts.load(`20px "${f}"`))).finally(() => requestAnimationFrame(frame));

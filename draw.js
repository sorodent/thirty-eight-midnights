import { ART } from './art.js';

export const CREAM = '#f7ead0', INK = '#1a1c33';
// sky, main ink, second ink, spark
export const INKS = [
  ['#c8371f', '#f7ead0', '#f8b322', '#ffd9a0'],
  ['#0f6b5c', '#f8b322', '#f7ead0', '#f58a6b'],
  ['#27408f', '#f58a6b', '#f8b322', '#f7ead0'],
  ['#e8961a', '#7a1f2b', '#f7ead0', '#c8371f'],
  ['#6b2450', '#f8b322', '#f58a6b', '#f7ead0'],
  ['#117c94', '#f7ead0', '#f8b322', '#1a1c33'],
];
export const DARK = ['#23264a', '#3b4070', '#4a5088', '#3b4070'];
export const inksOf = i => INKS[i % INKS.length];

const paths = {};
for (const [name, layers] of Object.entries(ART)) paths[name] = layers.map(([ink, d]) => [ink, new Path2D(d)]);

export function drawArt(c, name, x, y, scale, [sky, a, b]) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  for (const [ink, path] of paths[name]) {
    c.fillStyle = ink === 'a' ? a : ink === 'b' ? b : sky;
    c.fill(path);
  }
  c.restore();
}

const easeOut = t => 1 - (1 - t) ** 3;

function petals(c, n, inner, outer, width, turn = 0) {
  c.beginPath();
  for (let k = 0; k < n; k++) {
    const a = turn + k / n * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a), m = inner + (outer - inner) * 0.72;
    c.moveTo(ux * inner, uy * inner);
    c.lineTo(ux * m - uy * width, uy * m + ux * width);
    c.lineTo(ux * outer, uy * outer);
    c.lineTo(ux * m + uy * width, uy * m - ux * width);
  }
  c.fill();
}

function dots(c, n, at, r, turn = 0) {
  c.beginPath();
  for (let k = 0; k < n; k++) {
    const a = turn + k / n * Math.PI * 2, x = Math.cos(a) * at, y = Math.sin(a) * at;
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, 7);
  }
  c.fill();
}

const BURSTS = [
  (c, r, a, b, s) => { c.fillStyle = a; petals(c, 16, r * .2, r, r * .07); c.fillStyle = b; petals(c, 16, r * .15, r * .62, r * .06, Math.PI / 16); c.fillStyle = s; dots(c, 16, r * .86, r * .035, Math.PI / 16); },
  (c, r, a, b, s) => { c.fillStyle = b; dots(c, 20, r * .95, r * .06); c.fillStyle = a; dots(c, 14, r * .7, r * .07, .2); c.fillStyle = s; petals(c, 10, r * .08, r * .5, r * .06); },
  (c, r, a, b, s) => { c.fillStyle = b; petals(c, 8, 0, r, r * .15); c.fillStyle = a; petals(c, 8, 0, r * .8, r * .1, Math.PI / 8); c.fillStyle = s; dots(c, 1, 0, r * .16); },
  (c, r, a, b, s) => {
    c.lineCap = 'round'; c.lineWidth = r * .055;
    for (const [ink, reach, n] of [[a, 1, 14], [b, .6, 10]]) {
      c.strokeStyle = ink; c.beginPath();
      for (let k = 0; k < n; k++) {
        const t = k / n * Math.PI * 2 + .22, x = Math.cos(t) * r * reach, y = Math.sin(t) * r * reach * .75;
        c.moveTo(0, 0); c.quadraticCurveTo(x * .75, y - r * .22, x, y + r * .3 * reach);
      }
      c.stroke();
    }
    c.fillStyle = s; dots(c, 14, r * .3, r * .04);
  },
  (c, r, a, b, s) => {
    c.lineWidth = r * .06;
    for (const [ink, at] of [[a, .55], [b, .97]]) { c.strokeStyle = ink; c.beginPath(); c.arc(0, 0, r * at, 0, 7); c.stroke(); }
    c.fillStyle = a; petals(c, 12, r * .6, r * .92, r * .05); c.fillStyle = s; petals(c, 6, 0, r * .48, r * .09);
  },
];

export function drawBurst(c, i, x, y, r, [, a, b, spark], progress = 1) {
  c.save();
  c.translate(x, y);
  c.rotate((i * 0.37) % 1 + (1 - easeOut(progress)) * -0.5);
  BURSTS[(i * 3 + 1) % BURSTS.length](c, r * easeOut(progress), a, b, spark);
  c.restore();
}

export function fitText(c, text, x, y, size, maxWidth, font = 'Rozha One') {
  c.font = `${size}px "${font}"`;
  const w = c.measureText(text).width;
  if (w > maxWidth) c.font = `${size * maxWidth / w}px "${font}"`;
  c.fillText(text, x, y);
}

export const offsetText = m => {
  const h = Math.abs(m);
  return (m < 0 ? '−' : m ? '+' : '') + Math.floor(h / 60) + (h % 60 ? ':' + h % 60 : '');
};

function label(c, place, i, lit, home, x, y, w, h) {
  const inks = lit ? inksOf(i) : ['#eadcbf', '#d3c3a2', '#d3c3a2', '#d3c3a2'], u = w / 100;
  c.save();
  c.translate(x, y);
  c.fillStyle = lit ? inks[0] : '#eadcbf';
  c.fillRect(0, 0, w, h);
  c.save();
  c.beginPath(); c.rect(5 * u, 5 * u, w - 10 * u, h - 10 * u); c.clip();
  if (lit) drawBurst(c, i, w / 2, 45 * u, (17 + 17 * lit.size) * u, inks);
  drawArt(c, place.art, w / 2, h - 25 * u, 0.58 * u, inks);
  c.restore();
  c.fillStyle = lit ? CREAM : '#eadcbf';
  c.fillRect(5 * u, h - 25 * u, w - 10 * u, 20 * u);
  c.strokeStyle = lit ? CREAM : '#d3c3a2';
  c.lineWidth = 1.4 * u;
  c.strokeRect(4.300 * u, 4.300 * u, w - 8.600 * u, h - 8.600 * u);
  c.textBaseline = 'alphabetic';
  c.fillStyle = lit ? INK : '#b3a27f';
  c.textAlign = 'center';
  fitText(c, place.name, w / 2, h - 14.500 * u, 12.500 * u, w - 16 * u);
  fitText(c, place.brand + ' brand', w / 2, h - 6.800 * u, 5.200 * u, w - 16 * u, 'Saira Condensed');
  c.fillStyle = lit ? CREAM : '#b3a27f';
  c.font = `${7 * u}px "Saira Condensed"`;
  c.textAlign = 'left'; c.fillText('No. ' + (i + 1), 8 * u, 13 * u);
  c.textAlign = 'right'; c.fillText(offsetText(place.offset), w - 8 * u, 13 * u);
  if (home) { c.textAlign = 'center'; c.fillText('my midnight', w / 2, 13 * u); }
  c.restore();
}

export function drawSheet(canvas, places, run, home, year, count, columns) {
  const w = 240, h = 312, gap = 14, edge = 40, rows = 40 / columns;
  canvas.width = columns * (w + gap) - gap + edge * 2;
  canvas.height = rows * (h + gap) - gap + edge * 2;
  const c = canvas.getContext('2d');
  c.fillStyle = CREAM;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = INK;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  const wide = w * 2 + gap;
  fitText(c, String(year), edge - 6, edge + 168, 230, wide - 10);
  fitText(c, `${count} of 38 midnights`, edge, edge + 238, 58, wide - 20);
  fitText(c, 'All of them, in the order they came', edge, edge + 282, 30, wide - 20, 'Saira Condensed');
  places.forEach((p, i) => {
    const cell = i + 2;
    label(c, p, i, run.lit[i], p.offset === home, edge + cell % columns * (w + gap), edge + Math.floor(cell / columns) * (h + gap), w, h);
  });
}

/* Viaduct – parts library: footprints, symbols, stroke font.
   Footprint units: mm, y down, origin at the body centre. Symbol units: grid steps, y down. */
(function (G) {
'use strict';
const P = G.PCB = G.PCB || {};

/* ---------- footprints ---------- */
const FP = {};
const add = (name, o) => { FP[name] = Object.assign({ name, silk: [], h: 1, smd: true }, o); return FP[name]; };
const pad = (n, x, y, w, h, shape = 'rr', o) => Object.assign({ n: String(n), x, y, w, h, shape }, o);
const tht = (n, x, y, d, drill, shape = 'c', w) => pad(n, x, y, w || d, d, shape, { drill });
const L = (...p) => ({ l: p });
const box = (x, y) => L(-x, -y, x, -y, x, y, -x, y, -x, -y);

function chip(name, cx, pw, ph, bl, bw, h, mark) {
  const s = [], y = Math.max(bw / 2, ph / 2) + .22, x = cx + pw / 2 + .25;
  if (mark) s.push(L(cx, -y, -x, -y, -x, y, cx, y));
  else if (cx - pw / 2 > .35) s.push(L(-(cx - pw / 2) + .2, -bw / 2 - .1, cx - pw / 2 - .2, -bw / 2 - .1), L(-(cx - pw / 2) + .2, bw / 2 + .1, cx - pw / 2 - .2, bw / 2 + .1));
  return add(name, { pads: [pad(1, -cx, 0, pw, ph), pad(2, cx, 0, pw, ph)], silk: s, body: [bl, bw], h, kind: 'chip', cy: [x, y + .03] });
}
const chips = [['0402', .48, .56, .62, 1, .5, .4], ['0603', .825, .8, .95, 1.6, .8, .5], ['0805', .9125, 1.025, 1.4, 2, 1.25, .6], ['1206', 1.4625, 1.125, 1.75, 3.2, 1.6, .7], ['1210', 1.4625, 1.125, 2.65, 3.2, 2.5, .9]];
for (const c of chips) { chip(...c); chip('LED-' + c[0], ...c.slice(1), true); }
chip('SOD-123', 1.65, .9, 1.2, 2.7, 1.6, 1.1, true);
chip('SMA', 2, 2.5, 1.8, 4.3, 2.6, 2.2, true);
chip('CP-SMD-6.3', 2.7, 3.5, 1.6, 6.6, 6.6, 5.8, true).kind = 'can';

function dual(name, n, pitch, cx, pw, ph, bw, bl, h, ep) {
  const k = n / 2, pads = [];
  for (let i = 0; i < k; i++) pads.push(pad(i + 1, -cx, (i - (k - 1) / 2) * pitch, pw, ph));
  for (let i = 0; i < k; i++) pads.push(pad(k + i + 1, cx, ((k - 1) / 2 - i) * pitch, pw, ph));
  if (ep) pads.push(pad(n + 1, 0, 0, ep[0], ep[1]));
  const y = Math.max(bl / 2 + .11, (k - 1) / 2 * pitch + ph / 2 + .25), x = bw / 2;
  return add(name, { pads, body: [bw, bl], h, kind: 'ic', silk: [L(-cx - pw / 2, -y, x, -y), L(-x, y, x, y)], cy: [cx + pw / 2 + .25, y + .15] });
}
for (const [n, l] of [[8, 4.9], [14, 8.65], [16, 9.9]]) dual('SOIC-' + n, n, 1.27, 2.475, 1.95, .6, 3.9, l, 1.6);
dual('SOIC-8W', 8, 1.27, 3.65, 1.7, .65, 5.3, 5.3, 2); // pads checked against KiCad SOIC-8W 5.3x5.3
dual('SOIC-8-EP', 8, 1.27, 2.475, 1.95, .6, 3.9, 4.9, 1.6, [2.41, 3.3]);
for (const [n, l] of [[8, 3], [14, 5], [16, 5], [20, 6.5], [24, 7.8], [28, 9.7]]) dual('TSSOP-' + n, n, .65, 2.8625, 1.475, .4, 4.4, l, 1.1);
dual('SOT-23-6', 6, .95, 1.1375, 1.325, .6, 1.6, 2.9, 1.2);
{ const f = dual('SOT-23-5', 6, .95, 1.1375, 1.325, .6, 1.6, 2.9, 1.2); f.pads = f.pads.filter(p => p.n !== '5'); f.pads.find(p => p.n === '6').n = '5'; }
add('SOT-23', { pads: [pad(1, -.9375, -.95, 1.475, .6), pad(2, -.9375, .95, 1.475, .6), pad(3, .9375, 0, 1.475, .6)], body: [1.3, 2.9], h: 1.1, kind: 'ic', silk: [L(-1.6, -1.6, .65, -1.6, .65, -.65), L(-.65, 1.6, .65, 1.6, .65, .65)], cy: [1.95, 1.75] });
add('SOT-223', { pads: [pad(1, -3.15, -2.3, 2, 1.5), pad(2, -3.15, 0, 2, 1.5), pad(3, -3.15, 2.3, 2, 1.5), pad(2, 3.15, 0, 2, 3.8)], body: [3.5, 6.5], h: 1.7, kind: 'ic', silk: [L(-4.1, -3.4, 1.8, -3.4, 1.8, -2.2), L(-1.8, 3.4, 1.8, 3.4, 1.8, 2.2)], cy: [4.4, 3.6] });

function quad(name, n, pitch, cx, pw, ph, b, h, ep) {
  const k = n / 4, pads = [], o = i => (i - (k - 1) / 2) * pitch; let c = 1;
  for (let i = 0; i < k; i++) pads.push(pad(c++, -cx, o(i), pw, ph));
  for (let i = 0; i < k; i++) pads.push(pad(c++, o(i), cx, ph, pw));
  for (let i = k - 1; i >= 0; i--) pads.push(pad(c++, cx, o(i), pw, ph));
  for (let i = k - 1; i >= 0; i--) pads.push(pad(c++, o(i), -cx, ph, pw));
  if (ep) pads.push(pad(c, 0, 0, ep, ep));
  const e = b / 2 + .11, q = o(k - 1) + ph / 2 + .25, y = cx + pw / 2 + .25;
  return add(name, { pads, body: [b, b], h, kind: 'ic', silk: [L(-cx - pw / 2, -q, -e, -q, -e, -e, -q, -e), L(e, -q, e, -e, q, -e), L(e, q, e, e, q, e), L(-e, q, -e, e, -q, e)], cy: [y, y] });
}
quad('TQFP-32', 32, .8, 4.1625, 1.475, .5, 7, 1.2);
quad('LQFP-48', 48, .5, 4.1625, 1.475, .3, 7, 1.6);
quad('LQFP-64', 64, .5, 5.675, 1.475, .3, 10, 1.6);
quad('LQFP-100', 100, .5, 7.675, 1.475, .3, 14, 1.6);
quad('QFN-16-3x3', 16, .5, 1.4625, .825, .25, 3, .9, 1.7);
quad('QFN-32-5x5', 32, .5, 2.4375, .875, .25, 5, .9, 3.45);

function dip(n, w = 7.62) {
  const k = n / 2, pads = [], y0 = (k - 1) / 2 * 2.54, b = w === 7.62 ? 6.35 : 13.7;
  for (let i = 0; i < k; i++) pads.push(tht(i + 1, -w / 2, -y0 + i * 2.54, 1.6, .8, i ? 'c' : 'r'));
  for (let i = 0; i < k; i++) pads.push(tht(k + i + 1, w / 2, y0 - i * 2.54, 1.6, .8));
  const x = w / 2 - 1.05, y = y0 + 1.33;
  return add('DIP-' + n + (w > 8 ? '-W' : ''), { pads, smd: false, body: [b, y * 2], h: 4.5, kind: 'dip', silk: [L(-1, -y, -x, -y, -x, y, x, y, x, -y, 1, -y, .7, -y + .7, -.7, -y + .7, -1, -y)], cy: [w / 2 + 1.05, y + .25] });
}
{ const f = dip(40, 17.78); delete FP[f.name]; f.name = 'PICO'; f.pads.forEach(p => { p.w = p.h = 1.7; p.drill = 1.02; }); f.body = [21, 51]; f.h = 11; f.silk = [box(10.6, 25.6), L(-4, -25.6, -4, -23.6, 4, -23.6, 4, -25.6)]; f.cy = [10.9, 26.9]; FP.PICO = f; }
[6, 8, 14, 16, 18, 20].forEach(n => dip(n)); dip(28); dip(40, 15.24);

function header(c, r, pitch = 2.54) {
  const pads = [], y0 = (c - 1) / 2 * pitch;
  for (let i = 0; i < c; i++) for (let j = 0; j < r; j++) pads.push(tht(i * r + j + 1, (j - (r - 1) / 2) * pitch, -y0 + i * pitch, 1.7, 1, i + j ? 'c' : 'r'));
  const x = r * 1.27 + .06, y = y0 + 1.33;
  return add(`HDR-${r}x${String(c).padStart(2, '0')}`, { pads, smd: false, body: [r * 2.54, c * 2.54], h: 8.5, kind: 'hdr', silk: [box(x, y)], cy: [x + .25, y + .25] });
}
for (let c = 1; c <= 20; c++) header(c, 1); for (let c = 2; c <= 20; c++) header(c, 2);
for (let n = 2; n <= 6; n++) {
  const w = n * 5.08; add('TERM-' + n, { pads: Array.from({ length: n }, (_, i) => tht(i + 1, (i - (n - 1) / 2) * 5.08, 0, 2.6, 1.3, i ? 'c' : 'r')), smd: false, body: [w, 10], h: 10, kind: 'term', silk: [box(w / 2 + .1, 5.1), L(-w / 2, 3.4, w / 2, 3.4)], cy: [w / 2 + .35, 5.35] });
  const j = (n - 1) * 2 + 3.9; add('JST-PH-' + n, { pads: Array.from({ length: n }, (_, i) => pad(i + 1, (i - (n - 1) / 2) * 2, 0, 1.2, 1.75, i ? 'o' : 'rr', { drill: .75 })), smd: false, body: [j, 4.5], h: 6, kind: 'term', silk: [L(-j / 2 - .1, -1.8, j / 2 + .1, -1.8, j / 2 + .1, 2.9, -j / 2 - .1, 2.9, -j / 2 - .1, -1.8)], cy: [j / 2 + .35, 3.15] });
}
const two = (name, p, d, drill, silk, body, h, kind, cy, first = 'r') => add(name, { pads: [tht(1, -p / 2, 0, d, drill, first), tht(2, p / 2, 0, d, drill)], smd: false, silk, body, h, kind, cy });
two('R-AXIAL-10', 10.16, 1.6, .8, [box(3.27, 1.37), L(-4, 0, -3.27, 0), L(3.27, 0, 4, 0)], [6.3, 2.5], 2.5, 'axial', [6.1, 1.6], 'c');
two('D-DO41', 10.16, 2.2, 1.1, [box(2.72, 1.47), L(-1.95, -1.47, -1.95, 1.47), L(-3.7, 0, -2.72, 0), L(2.72, 0, 3.7, 0)], [5.2, 2.7], 2.7, 'axial', [6.5, 1.75]);
two('C-DISC-5', 5, 1.6, .8, [L(-1.6, -1.37, 1.6, -1.37), L(-1.6, 1.37, 1.6, 1.37)], [5, 2.5], 4, 'disc', [3.6, 1.6], 'c');
two('CP-RADIAL-5', 2, 1.6, .8, [{ c: [0, 0, 2.62] }, L(-3.6, -1.7, -2.8, -1.7), L(-3.2, -2.1, -3.2, -1.3)], [5, 5], 11, 'can', [2.95, 2.85]);
two('CP-RADIAL-6.3', 2.5, 1.6, .8, [{ c: [0, 0, 3.27] }, L(-4.2, -2, -3.4, -2), L(-3.8, -2.4, -3.8, -1.6)], [6.3, 6.3], 11, 'can', [3.6, 3.5]);
two('LED-5MM', 2.54, 1.8, .9, [{ c: [0, 0, 2.9] }, L(-3.1, -1.5, -3.1, 1.5)], [5, 5], 8.6, 'led', [3.3, 3.15]);
two('LED-3MM', 2.54, 1.8, .9, [{ c: [0, 0, 1.9] }, L(-2.1, -1.2, -2.1, 1.2)], [3, 3], 5.3, 'led', [2.45, 2.15]);
two('XTAL-HC49', 4.88, 1.5, .8, [L(-3.3, -2.5, 3.3, -2.5), L(-3.3, 2.5, 3.3, 2.5)], [11, 4.7], 3.5, 'metal', [5.8, 2.75], 'c');
add('XTAL-3225', { pads: [pad(1, -1.1, .85, 1.4, 1.2), pad(2, 1.1, .85, 1.4, 1.2), pad(3, 1.1, -.85, 1.4, 1.2), pad(4, -1.1, -.85, 1.4, 1.2)], body: [3.2, 2.5], h: .8, kind: 'metal', silk: [L(-2.05, -1.7, -2.05, 1.7, 2.05, 1.7)], cy: [2.2, 1.85] });
add('TO-92', { pads: [tht(1, -2.54, 0, 1.6, .8, 'r'), tht(2, 0, 0, 1.6, .8), tht(3, 2.54, 0, 1.6, .8)], smd: false, body: [4.8, 3.6], h: 5, kind: 'ic', silk: [L(-2.4, 1.5, 2.4, 1.5), L(-2.4, -1.4, -1.5, -2.2, 1.5, -2.2, 2.4, -1.4)], cy: [3.6, 2.45] });
add('TO-220', { pads: [1, 2, 3].map(i => pad(i, (i - 2) * 2.54, 0, 1.905, 2, i > 1 ? 'o' : 'r', { drill: 1.1 })), smd: false, body: [10, 4.4], h: 15, kind: 'ic', silk: [L(-5.12, -3.2, 5.12, -3.2, 5.12, 1.5, -5.12, 1.5, -5.12, -3.2), L(-5.12, -1.9, 5.12, -1.9)], cy: [5.35, 3.45], off: [0, -.85] });
add('SW-6MM-THT', { pads: [tht(1, -3.25, -2.25, 2, 1.1), tht(1, 3.25, -2.25, 2, 1.1), tht(2, -3.25, 2.25, 2, 1.1), tht(2, 3.25, 2.25, 2, 1.1)], smd: false, body: [6, 6], h: 4.3, kind: 'btn', silk: [L(-1.9, -3.1, 1.9, -3.1), L(-1.9, 3.1, 1.9, 3.1), L(-3.1, -.9, -3.1, .9), L(3.1, -.9, 3.1, .9), { c: [0, 0, 1.75] }], cy: [4.5, 3.5] });
add('SW-6MM-SMD', { pads: [pad(1, -3.975, -2.25, 1.55, 1.3), pad(1, 3.975, -2.25, 1.55, 1.3), pad(2, -3.975, 2.25, 1.55, 1.3), pad(2, 3.975, 2.25, 1.55, 1.3)], body: [6, 6], h: 4.3, kind: 'btn', silk: [L(-3.1, -3.1, 3.1, -3.1), L(-3.1, 3.1, 3.1, 3.1), L(-3.1, -1.3, -3.1, 1.3), L(3.1, -1.3, 3.1, 1.3), { c: [0, 0, 1.75] }], cy: [5, 3.35] });
add('POT-3296W', { pads: [tht(1, 2.54, 0, 1.44, .8, 'r'), tht(2, 0, 0, 1.44, .8), tht(3, -2.54, 0, 1.44, .8)], smd: false, body: [9.5, 4.8], h: 10, kind: 'term', silk: [box(4.9, 2.55)], cy: [5.1, 2.75] });
add('TP-1.5', { pads: [pad(1, 0, 0, 1.5, 1.5, 'c')], body: [0, 0], h: 0, kind: 'none', silk: [{ c: [0, 0, 1] }], cy: [1.25, 1.25] });
{ // USB-C 16-pin receptacle, HRO TYPE-C-31-M-12 land pattern; opening faces +y
  const y = -4.045, s = (n, x) => pad(n, x, y, .3, 1.45, 'r'), w = (n, x) => pad(n, x, y, .6, 1.45, 'r');
  add('USB-C-16P', { pads: [w('A1', -3.25), w('A4', -2.45), s('B8', -1.75), s('A5', -1.25), s('B7', -.75), s('A6', -.25), s('A7', .25), s('B6', .75), s('A8', 1.25), s('B5', 1.75), w('B4', 2.45), w('B1', 3.25),
    ...[-4.32, 4.32].flatMap(x => [pad('S1', x, -3.13, 1, 2.1, 'o', { drill: .6, slot: [.6, 1.7] }), pad('S1', x, 1.05, 1, 1.6, 'o', { drill: .6, slot: [.6, 1.2] })]),
    ...[-2.89, 2.89].map(x => pad('', x, -2.6, .65, .65, 'c', { drill: .65, npth: true }))],
    smd: true, body: [8.94, 7.3], h: 3.2, kind: 'metal', silk: [L(-4.7, 2, -4.7, 3.4), L(4.7, 2, 4.7, 3.4), L(-4.7, -1.9, -4.7, .1), L(4.7, -1.9, 4.7, .1)], cy: [5.1, 5] });
}
{ // ESP32-WROOM-32 module
  const pads = []; let c = 1;
  for (let i = 0; i < 14; i++) pads.push(pad(c++, -8.5, -8.255 + i * 1.27, 2, .9, 'r'));
  for (let i = 0; i < 10; i++) pads.push(pad(c++, -5.715 + i * 1.27, 9.255, .9, 2, 'r'));
  for (let i = 13; i >= 0; i--) pads.push(pad(c++, 8.5, -8.255 + i * 1.27, 2, .9, 'r'));
  pads.push(pad(39, -1, -.755, 5, 5, 'r'));
  add('ESP32-WROOM', { pads, body: [18, 25.5], h: 3.1, kind: 'module', off: [0, -3], silk: [L(-9.12, -9.1, -9.12, -15.86, 9.12, -15.86, 9.12, -9.1), L(-9.12, 9.1, -9.12, 9.88, -6.6, 9.88), L(9.12, 9.1, 9.12, 9.88, 6.6, 9.88)], cy: [9.75, 16.1] });
}
P.FP = FP;

/* Build a footprint from a few datasheet numbers (part creator). */
P.makeFootprint = function (o) {
  const keep = FP['__tmp']; let f;
  const n = +o.pins, p = +o.pitch, sp = +o.span / 2, w = +o.padL, h = +o.padW;
  if (o.kind === 'dual') f = dual('__tmp', n, p, sp, w, h, Math.max(.5, (sp - w / 2) * 2 - .3), n / 2 * p, 1.5, +o.ep ? [+o.ep, +o.ep] : 0);
  else if (o.kind === 'quad') f = quad('__tmp', n, p, sp, w, h, Math.max(1, (sp - w / 2) * 2 - .1 < (n / 4 - 1) * p + h ? sp * 2 : (sp - w / 2) * 2), 1.2, +o.ep || 0);
  else {
    const rows = o.kind === 'row2' ? 2 : 1, c = n / rows, pads = [], y0 = (c - 1) / 2 * p, dr = +o.drill || 1;
    for (let i = 0; i < c; i++) for (let j = 0; j < rows; j++) pads.push(tht(i * rows + j + 1, rows > 1 ? (j * 2 - 1) * sp : 0, -y0 + i * p, w, dr, i + j ? 'c' : 'r'));
    const x = (rows > 1 ? sp : 0) + w / 2 + .3, y = y0 + w / 2 + .3;
    f = add('__tmp', { pads, smd: false, body: [x * 2 - .2, y * 2 - .2], h: 6, kind: 'hdr', silk: [box(x, y)], cy: [x + .25, y + .25] });
  }
  delete FP['__tmp']; if (keep) FP['__tmp'] = keep;
  f = JSON.parse(JSON.stringify(f)); f.name = o.name; return f;
};

/* KiCad .kicad_mod import */
P.parseKicadMod = function (txt) {
  const tok = txt.match(/"(?:[^"\\]|\\.)*"|[()]|[^\s()"]+/g) || []; let i = 0;
  const rd = () => { const a = []; while (i < tok.length) { const t = tok[i++]; if (t === '(') a.push(rd()); else if (t === ')') return a; else a.push(t[0] === '"' ? t.slice(1, -1).replace(/\\(.)/g, '$1') : t); } return a; };
  const root = rd()[0];
  if (!root || !/^(footprint|module)$/.test(root[0])) throw Error('That is not a KiCad footprint (.kicad_mod) file.');
  const get = (e, k) => e.find(x => Array.isArray(x) && x[0] === k), num = v => { const n = +v; if (!isFinite(n)) throw Error('Unreadable number in footprint file.'); return n; };
  const f = { name: String(root[1]).split(':').pop(), pads: [], silk: [], h: 1.5, smd: false, kind: 'ic' };
  let cb = null, fb = null; const grow = (b, x, y) => b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)] : [x, y, x, y], ext = (x, y) => { cb = grow(cb, x, y); };
  for (const e of root) {
    if (!Array.isArray(e)) continue;
    if (e[0] === 'pad') {
      const at = get(e, 'at'), sz = get(e, 'size'), dr = get(e, 'drill'), ly = (get(e, 'layers') || []).join(' ');
      if (!at || !sz) continue;
      if (!/Cu/.test(ly) && e[2] !== 'np_thru_hole') continue; if (e[2] === 'smd' && !/F\.Cu|\*\.Cu/.test(ly)) continue; // bottom-side heat pads
      const rr = get(e, 'roundrect_rratio');
      const o = { n: String(e[1]), x: num(at[1]), y: num(at[2]), w: num(sz[1]), h: num(sz[2]), shape: { circle: 'c', oval: 'o', roundrect: 'rr' }[e[3]] || 'r' };
      if (at[3]) o.rot = num(at[3]); if (rr) o.rr = num(rr[1]) * Math.min(o.w, o.h);
      if (dr) { const v = dr.filter(q => !Array.isArray(q)).slice(1); if (v[0] === 'oval') { o.slot = [num(v[1]), num(v[2] ?? v[1])]; o.drill = Math.min(...o.slot); } else if (v[0]) o.drill = num(v[0]); }
      if (e[2] === 'np_thru_hole') { o.npth = true; o.n = ''; }
      if (e[2] === 'smd') f.smd = true;
      if (!(o.w > 0 && o.h > 0)) continue;
      f.pads.push(o); const m = Math.max(o.w, o.h) / 2, a = o.rot % 180 ? m : o.w / 2, b = o.rot % 180 ? m : o.h / 2; ext(o.x - a, o.y - b); ext(o.x + a, o.y + b);
    } else if (/^fp_(line|circle|rect)$/.test(e[0])) {
      const ly = (get(e, 'layer') || [])[1] || '', a = get(e, e[0] === 'fp_circle' ? 'center' : 'start'), b = get(e, 'end'); if (!a || !b) continue;
      const [x1, y1, x2, y2] = [a[1], a[2], b[1], b[2]].map(num);
      if (ly === 'F.SilkS') f.silk.push(e[0] === 'fp_line' ? L(x1, y1, x2, y2) : e[0] === 'fp_circle' ? { c: [x1, y1, Math.hypot(x2 - x1, y2 - y1)] } : L(x1, y1, x2, y1, x2, y2, x1, y2, x1, y1));
      const R = e[0] === 'fp_circle' ? Math.hypot(x2 - x1, y2 - y1) : 0, bx = R ? [x1 - R, y1 - R, x1 + R, y1 + R] : [x1, y1, x2, y2]; if (ly === 'F.CrtYd') { ext(bx[0], bx[1]); ext(bx[2], bx[3]); } if (ly === 'F.Fab') { fb = grow(grow(fb, bx[0], bx[1]), bx[2], bx[3]); }
    }
  }
  if (!f.pads.some(p => !p.npth)) throw Error('No copper pads found in that footprint.');
  const mx = (cb[0] + cb[2]) / 2, my = (cb[1] + cb[3]) / 2; if (!f.smd || Math.abs(mx) > 1 || Math.abs(my) > 1) { // use the middle of the part as its origin
    f.pads.forEach(p => { p.x -= mx; p.y -= my; }); f.silk.forEach(s => { if (s.l) s.l = s.l.map((v, i) => v - (i % 2 ? my : mx)); else { s.c[0] -= mx; s.c[1] -= my; } }); cb = [cb[0] - mx, cb[1] - my, cb[2] - mx, cb[3] - my]; if (fb) fb = [fb[0] - mx, fb[1] - my, fb[2] - mx, fb[3] - my]; }
  f.cy = [Math.max(-cb[0], cb[2]) + .05, Math.max(-cb[1], cb[3]) + .05]; f.body = fb ? [fb[2] - fb[0], fb[3] - fb[1]] : [f.cy[0] * 1.6, f.cy[1] * 1.6]; if (fb) f.off = [(fb[0] + fb[2]) / 2, (fb[1] + fb[3]) / 2];
  return f;
};

/* ---------- symbols ---------- */
const pin = (n, name, x, y, d, t = 'pas') => ({ n: String(n), name, x, y, d, t });
const H2 = (a = '1', b = '2', na = '', nb = '') => [pin(a, na, -3, 0, 'R'), pin(b, nb, 3, 0, 'L')];
const tri = L(-1, -1.1, -1, 1.1, 1, 0, -1, -1.1);
const SYM = {
  R: { g: [L(-3, 0, -2, 0, -1.67, -.7, -1, .7, -.33, -.7, .33, .7, 1, -.7, 1.67, .7, 2, 0, 3, 0)], p: H2(), b: [2, .9] },
  C: { g: [L(-3, 0, -.35, 0), L(-.35, -1.2, -.35, 1.2), L(.35, -1.2, .35, 1.2), L(.35, 0, 3, 0)], p: H2(), b: [1.2, 1.3] },
  CP: { g: [L(-3, 0, -.35, 0), L(-.35, -1.2, -.35, 1.2), L(.75, -1.2, .45, -.6, .35, 0, .45, .6, .75, 1.2), L(.35, 0, 3, 0), L(-1.5, -1, -.9, -1), L(-1.2, -1.3, -1.2, -.7)], p: H2(), b: [1.5, 1.3] },
  L: { g: [L(-3, 0, -2, 0), ...[-1.5, -.5, .5, 1.5].map(x => L(...Array.from({ length: 9 }, (_, i) => [x - .5 * Math.cos(i * Math.PI / 8), -.7 * Math.sin(i * Math.PI / 8)]).flat())), L(2, 0, 3, 0)], p: H2(), b: [2, .9] },
  D: { g: [L(-3, 0, -1, 0), tri, L(1, -1.1, 1, 1.1), L(1, 0, 3, 0)], p: H2('2', '1', 'A', 'K'), b: [1.2, 1.2], hideNames: 1 },
  Z: { g: [L(-3, 0, -1, 0), tri, L(.6, -1.4, 1, -1.1, 1, 1.1, 1.4, 1.4), L(1, 0, 3, 0)], p: H2('2', '1', 'A', 'K'), b: [1.4, 1.4], hideNames: 1 },
  LED: { g: [L(-3, 0, -1, 0), tri, L(1, -1.1, 1, 1.1), L(1, 0, 3, 0), L(0, -1.3, .8, -2.1, .4, -2.1), L(.8, -2.1, .8, -1.7), L(.9, -1.1, 1.7, -1.9, 1.3, -1.9), L(1.7, -1.9, 1.7, -1.5)], p: H2('2', '1', 'A', 'K'), b: [1.5, 2], hideNames: 1 },
  F: { g: [L(-3, 0, 3, 0), box(2, .7)], p: H2(), b: [2, .8] },
  FB: { g: [L(-3, 0, -1.6, 0), box(1.6, .7), L(-1.6, .7, 1.6, -.7), L(1.6, 0, 3, 0)], p: H2(), b: [1.6, .8] },
  X: { g: [L(-3, 0, -1.1, 0), L(-1.1, -1.1, -1.1, 1.1), box(.65, 1.1), L(1.1, -1.1, 1.1, 1.1), L(1.1, 0, 3, 0)], p: H2(), b: [1.2, 1.2] },
  X4: { g: [L(-3, 0, -1.1, 0), L(-1.1, -1.1, -1.1, 1.1), box(.65, 1.1), L(1.1, -1.1, 1.1, 1.1), L(1.1, 0, 3, 0), L(-1.5, 1.9, 1.5, 1.9), L(-1, 1.9, -1, 3), L(1, 1.9, 1, 3)], p: [pin(1, '', -3, 0, 'R'), pin(3, '', 3, 0, 'L'), pin(2, 'GND', -1, 3, 'U'), pin(4, 'GND', 1, 3, 'U')], b: [1.5, 1.9], hideNames: 1 },
  SW: { g: [L(-3, 0, -1.2, 0), L(1.2, 0, 3, 0), { c: [-1.2, 0, .2] }, { c: [1.2, 0, .2] }, L(-1.3, -.9, 1.3, -.9), L(0, -.9, 0, -1.6)], p: H2(), b: [1.4, 1.6] },
  POT: { g: [L(-3, 0, -2, 0), box(2, .7), L(2, 0, 3, 0), L(0, 3, 0, .7), L(-.4, 1.3, 0, .7, .4, 1.3)], p: [pin(1, '', -3, 0, 'R'), pin(3, '', 3, 0, 'L'), pin(2, 'W', 0, 3, 'U')], b: [2, 1], hideNames: 1 },
  TP: { g: [L(0, 2, 0, .5), { c: [0, 0, .5] }], p: [pin(1, '', 0, 2, 'U')], b: [.6, .6] },
  NPN: { g: [L(-3, 0, -.8, 0), L(-.8, -1.2, -.8, 1.2), L(-.8, -.5, 1, -1.5, 1, -3), L(-.8, .5, 1, 1.5, 1, 3), L(.25, 1.35, 1, 1.5, .6, .9), { c: [0, 0, 2] }], p: [pin(1, 'B', -3, 0, 'R'), pin(3, 'C', 1, -3, 'D'), pin(2, 'E', 1, 3, 'U')], b: [2, 2], hideNames: 1 },
  PNP: { g: [L(-3, 0, -.8, 0), L(-.8, -1.2, -.8, 1.2), L(-.8, -.5, 1, -1.5, 1, -3), L(-.8, .5, 1, 1.5, 1, 3), L(.05, .5, -.4, .72, -.15, 1.25), { c: [0, 0, 2] }], p: [pin(1, 'B', -3, 0, 'R'), pin(3, 'C', 1, -3, 'D'), pin(2, 'E', 1, 3, 'U')], b: [2, 2], hideNames: 1 },
  NMOS: { g: [L(-3, 0, -1.1, 0), L(-1.1, -1.1, -1.1, 1.1), L(-.7, -1.5, -.7, -.7), L(-.7, -.4, -.7, .4), L(-.7, .7, -.7, 1.5), L(-.7, -1.1, 1, -1.1, 1, -3), L(-.7, 1.1, 1, 1.1, 1, 3), L(-.7, 0, 1, 0, 1, 1.1), L(-.1, -.35, -.6, 0, -.1, .35), { c: [0, 0, 2] }], p: [pin(1, 'G', -3, 0, 'R'), pin(3, 'D', 1, -3, 'D'), pin(2, 'S', 1, 3, 'U')], b: [2, 2], hideNames: 1 },
  PMOS: { g: [L(-3, 0, -1.1, 0), L(-1.1, -1.1, -1.1, 1.1), L(-.7, -1.5, -.7, -.7), L(-.7, -.4, -.7, .4), L(-.7, .7, -.7, 1.5), L(-.7, -1.1, 1, -1.1, 1, -3), L(-.7, 1.1, 1, 1.1, 1, 3), L(-.7, 0, 1, 0, 1, 1.1), L(.4, -.35, .9, 0, .4, .35), { c: [0, 0, 2] }], p: [pin(1, 'G', -3, 0, 'R'), pin(3, 'D', 1, -3, 'D'), pin(2, 'S', 1, 3, 'U')], b: [2, 2], hideNames: 1 },
};
P.SYM = SYM;
/* boxed IC: L/R are arrays of [number, name, type]; null leaves a gap */
P.icSym = function (Lp, Rp) {
  const len = a => Math.max(0, ...a.filter(Boolean).map(p => String(p[1]).length));
  const hw = Math.max(3, Math.ceil((len(Lp) + len(Rp)) * .34 + 1)), rows = Math.max(Lp.length, Rp.length, 1), y0 = -(rows - 1), hh = rows + .5, p = [], g = [box(hw, hh)];
  Lp.forEach((q, i) => { if (q) { p.push(pin(q[0], q[1], -hw - 2, y0 + 2 * i, 'R', q[2])); g.push(L(-hw - 2, y0 + 2 * i, -hw, y0 + 2 * i)); } });
  Rp.forEach((q, i) => { if (q) { p.push(pin(q[0], q[1], hw + 2, y0 + 2 * i, 'L', q[2])); g.push(L(hw + 2, y0 + 2 * i, hw, y0 + 2 * i)); } });
  return { g, p, b: [hw, hh], ic: 1 };
};
/* "8 VCC pwr, 1 GND pwr" → pin list */
const pl = s => s.split(',').map(t => { t = t.trim(); if (!t || t === '-') return null; const a = t.split(/\s+/); return [a[0], a[1], a[2] || 'io']; });
const ic = (l, r) => P.icSym(pl(l), pl(r));

const LIB = P.LIB = {};
const part = (k, cat, name, pre, val, fps, sym, desc) => LIB[k] = { k, cat, name, pre, val, fps, sym, desc: desc || '' };
const ch = ['0603', '0805', '0402', '1206', '1210'];
part('R', 'Passives', 'Resistor', 'R', '10k', [...ch, 'R-AXIAL-10'], SYM.R, 'Limits current');
part('C', 'Passives', 'Capacitor', 'C', '100nF', [...ch, 'C-DISC-5'], SYM.C, 'Ceramic, no polarity');
part('CP', 'Passives', 'Capacitor, polarised', 'C', '10uF', ['CP-RADIAL-5', 'CP-RADIAL-6.3', 'CP-SMD-6.3'], SYM.CP, 'Electrolytic, pin 1 is +');
part('L', 'Passives', 'Inductor', 'L', '10uH', ['1210', '0805', '0603', '1206'], SYM.L);
part('FB', 'Passives', 'Ferrite bead', 'FB', '600R', ['0805', '0603'], SYM.FB);
part('F', 'Passives', 'Fuse', 'F', '500mA', ['1206', '1210'], SYM.F);
part('POT', 'Passives', 'Trimmer potentiometer', 'RV', '10k', ['POT-3296W'], SYM.POT);
part('XTAL', 'Passives', 'Crystal, 2-pin', 'Y', '16MHz', ['XTAL-HC49'], SYM.X);
part('XTAL4', 'Passives', 'Crystal, 4-pin SMD', 'Y', '16MHz', ['XTAL-3225'], SYM.X4);
part('LED', 'Diodes', 'LED', 'D', 'Red', ['LED-0603', 'LED-0805', 'LED-1206', 'LED-5MM', 'LED-3MM'], SYM.LED, 'Pin 1 is the cathode');
part('D', 'Diodes', 'Diode', 'D', '1N4148W', ['SOD-123', 'SMA', 'D-DO41'], SYM.D);
part('DS', 'Diodes', 'Schottky diode', 'D', 'SS14', ['SMA', 'SOD-123'], SYM.Z);
part('DZ', 'Diodes', 'Zener diode', 'D', '5V1', ['SOD-123', 'SMA', 'D-DO41'], SYM.Z);
part('NPN', 'Transistors', 'NPN transistor, SOT-23', 'Q', 'MMBT3904', ['SOT-23'], SYM.NPN, '1 base, 2 emitter, 3 collector');
part('PNP', 'Transistors', 'PNP transistor, SOT-23', 'Q', 'MMBT3906', ['SOT-23'], SYM.PNP, '1 base, 2 emitter, 3 collector');
{ const s = JSON.parse(JSON.stringify(SYM.NPN)); s.p[0].n = '2'; s.p[2].n = '1'; part('NPNT', 'Transistors', 'NPN transistor, TO-92', 'Q', '2N3904', ['TO-92'], s, '1 emitter, 2 base, 3 collector'); }
part('NMOS', 'Transistors', 'N-channel MOSFET', 'Q', 'AO3400A', ['SOT-23'], SYM.NMOS, '1 gate, 2 source, 3 drain');
part('PMOS', 'Transistors', 'P-channel MOSFET', 'Q', 'AO3401A', ['SOT-23'], SYM.PMOS, '1 gate, 2 source, 3 drain');
part('SW', 'Switches', 'Push button', 'SW', 'Button', ['SW-6MM-SMD', 'SW-6MM-THT'], SYM.SW);
part('TP', 'Connectors', 'Test point', 'TP', 'TP', ['TP-1.5'], SYM.TP);
for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18, 20]) part('H1x' + n, 'Connectors', `Pin header 1×${n}`, 'J', `1x${n}`, ['HDR-1x' + String(n).padStart(2, '0'), ...(n <= 6 ? ['JST-PH-' + n, 'TERM-' + n] : [])], P.icSym([], Array.from({ length: n }, (_, i) => [i + 1, String(i + 1), 'pas'])), n <= 6 ? 'Also JST-PH or screw terminal' : '');
for (const n of [2, 3, 4, 5, 6, 8, 10, 13, 20]) part('H2x' + n, 'Connectors', `Pin header 2×${n}`, 'J', `2x${n}`, ['HDR-2x' + String(n).padStart(2, '0')], P.icSym(Array.from({ length: n }, (_, i) => [2 * i + 1, String(2 * i + 1), 'pas']), Array.from({ length: n }, (_, i) => [2 * i + 2, String(2 * i + 2), 'pas'])));
part('USBC', 'Connectors', 'USB-C socket, 16-pin', 'J', 'USB-C', ['USB-C-16P'], ic('S1 SHIELD pas,-,-,A1 GND pas,B1 GND pas', 'A4 VBUS pas,B4 VBUS pas,A5 CC1 pas,B5 CC2 pas,A6 D+ pas,B6 D+ pas,A7 D- pas,B7 D- pas,A8 SBU1 pas,B8 SBU2 pas'), 'USB 2.0. Needs 5.1k from each CC pin to GND');
part('NE555', 'Chips', 'NE555 timer', 'U', 'NE555', ['SOIC-8', 'DIP-8'], ic('4 RST in,7 DIS io,6 THR in,2 TRG in,5 CTL io', '8 VCC pwr,3 OUT out,-,-,1 GND pwr'));
part('LM358', 'Chips', 'LM358 dual op-amp', 'U', 'LM358', ['SOIC-8', 'DIP-8'], ic('3 A+ in,2 A- in,5 B+ in,6 B- in', '8 V+ pwr,1 OUTA out,7 OUTB out,4 V- pwr'));
part('AMS1117', 'Power', 'AMS1117-3.3 regulator', 'U', 'AMS1117-3.3', ['SOT-223'], ic('3 VIN pwr,1 GND pwr', '2 VOUT out'), '3.3 V, up to 1 A');
part('AP2112', 'Power', 'AP2112K-3.3 regulator', 'U', 'AP2112K-3.3', ['SOT-23-5'], ic('1 VIN pwr,3 EN in,2 GND pwr', '5 VOUT out,4 NC nc'), '3.3 V, up to 600 mA');
part('L7805', 'Power', 'L7805 regulator', 'U', 'L7805', ['TO-220'], ic('1 IN pwr,2 GND pwr', '3 OUT out'), '5 V, through-hole');
part('TP4056', 'Power', 'TP4056 LiPo charger', 'U', 'TP4056', ['SOIC-8-EP'], ic('4 VCC pwr,8 CE in,2 PROG io,1 TEMP in,3 GND pwr', '5 BAT out,7 CHRG io,6 STDBY io,-,9 EP pwr'));
part('ATTINY85', 'Chips', 'ATtiny85 microcontroller', 'U', 'ATTINY85-20SU', ['SOIC-8W', 'DIP-8', 'SOIC-8'], ic('8 VCC pwr,-,4 GND pwr', '5 PB0 io,6 PB1 io,7 PB2 io,2 PB3 io,3 PB4 io,1 PB5/RST io'), 'The surface-mount version has a wide body');
part('ATMEGA328', 'Chips', 'ATmega328P microcontroller', 'U', 'ATMEGA328P-AU', ['TQFP-32'], ic('29 PC6/RST io,7 PB6/X1 io,8 PB7/X2 io,-,4 VCC pwr,6 VCC pwr,18 AVCC pwr,20 AREF io,-,3 GND pwr,5 GND pwr,21 GND pwr', '12 PB0 io,13 PB1 io,14 PB2 io,15 PB3/MOSI io,16 PB4/MISO io,17 PB5/SCK io,23 PC0 io,24 PC1 io,25 PC2 io,26 PC3 io,27 PC4/SDA io,28 PC5/SCL io,30 PD0/RX io,31 PD1/TX io,32 PD2 io,1 PD3 io,2 PD4 io,9 PD5 io,10 PD6 io,11 PD7 io,19 ADC6 in,22 ADC7 in'), 'Arduino Uno / Nano chip');
part('STM32F103', 'Chips', 'STM32F103C8 microcontroller', 'U', 'STM32F103C8T6', ['LQFP-48'], ic('7 NRST in,44 BOOT0 in,5 OSC_IN io,6 OSC_OUT io,-,1 VBAT pwr,24 VDD pwr,36 VDD pwr,48 VDD pwr,9 VDDA pwr,-,8 VSSA pwr,23 VSS pwr,35 VSS pwr,47 VSS pwr,-,2 PC13 io,3 PC14 io,4 PC15 io,34 PA13/DIO io,37 PA14/CLK io,38 PA15 io', '10 PA0 io,11 PA1 io,12 PA2/TX2 io,13 PA3/RX2 io,14 PA4 io,15 PA5 io,16 PA6 io,17 PA7 io,29 PA8 io,30 PA9/TX1 io,31 PA10/RX1 io,32 PA11/D- io,33 PA12/D+ io,18 PB0 io,19 PB1 io,20 PB2 io,39 PB3 io,40 PB4 io,41 PB5 io,42 PB6 io,43 PB7 io,45 PB8 io,46 PB9 io,21 PB10 io,22 PB11 io,25 PB12 io,26 PB13 io,27 PB14 io,28 PB15 io'), '"Blue Pill" chip');
part('ESP32', 'Chips', 'ESP32-WROOM-32 Wi-Fi module', 'U', 'ESP32-WROOM-32E', ['ESP32-WROOM'], ic('2 3V3 pwr,3 EN in,-,4 IO36 in,5 IO39 in,6 IO34 in,7 IO35 in,8 IO32 io,9 IO33 io,10 IO25 io,11 IO26 io,12 IO27 io,13 IO14 io,14 IO12 io,-,1 GND pwr,15 GND pwr,38 GND pwr,39 GND pwr', '25 IO0 io,24 IO2 io,26 IO4 io,29 IO5 io,16 IO13 io,23 IO15 io,27 IO16 io,28 IO17 io,30 IO18 io,31 IO19 io,33 IO21 io,36 IO22 io,37 IO23 io,34 RXD0 io,35 TXD0 io,-,17 NC nc,18 NC nc,19 NC nc,20 NC nc,21 NC nc,22 NC nc,32 NC nc'), 'Keep copper clear under the antenna end');
part('CH340C', 'Chips', 'CH340C USB to serial', 'U', 'CH340C', ['SOIC-16'], ic('16 VCC pwr,4 V3 io,5 D+ io,6 D- io,-,1 GND pwr', '2 TXD out,3 RXD in,13 DTR out,14 RTS out,9 CTS in,10 DSR in,11 RI in,12 DCD in,7 NC nc,8 OUT out,15 R232 in'));
part('HC595', 'Chips', '74HC595 shift register', 'U', '74HC595', ['SOIC-16', 'TSSOP-16', 'DIP-16'], ic('14 SER in,11 SRCLK in,12 RCLK in,10 CLR in,13 OE in,-,16 VCC pwr,8 GND pwr', '15 QA out,1 QB out,2 QC out,3 QD out,4 QE out,5 QF out,6 QG out,7 QH out,9 QHS out'));
part('ULN2003', 'Chips', 'ULN2003 driver array', 'U', 'ULN2003A', ['SOIC-16', 'DIP-16'], ic('1 IN1 in,2 IN2 in,3 IN3 in,4 IN4 in,5 IN5 in,6 IN6 in,7 IN7 in,8 GND pwr', '16 OUT1 io,15 OUT2 io,14 OUT3 io,13 OUT4 io,12 OUT5 io,11 OUT6 io,10 OUT7 io,9 COM pas'));
part('W25Q', 'Chips', 'SPI flash memory', 'U', 'W25Q32JVSS', ['SOIC-8W', 'SOIC-8'], ic('1 CS in,6 CLK in,5 DI io,2 DO io,3 WP io,7 HOLD io', '8 VCC pwr,-,-,4 GND pwr'), 'SS parts have the wide body, SN parts the narrow one');
part('AT24C', 'Chips', 'I²C EEPROM', 'U', 'AT24C32', ['SOIC-8', 'TSSOP-8', 'DIP-8'], ic('5 SDA io,6 SCL in,1 A0 in,2 A1 in,3 A2 in', '8 VCC pwr,7 WP in,-,4 GND pwr'));
part('USBLC6', 'Chips', 'USBLC6 USB surge protection', 'U', 'USBLC6-2SC6', ['SOT-23-6'], ic('1 IO1 io,3 IO2 io,2 GND pwr', '6 IO1 io,4 IO2 io,5 VBUS pas'));

/* verified KiCad-derived parts, see parts-kicad.js */
const GNDN = /^((A|D|P|U|S|Q)?GND\w*|VSS\w*|V-|EP|PAD)$/i, byName = (a, b) => a[1].localeCompare(b[1], 'en', { numeric: true });
P.autoSym = function (pins) { // supplies and inputs left, signals right, ground at the bottom
  const g = q => q[2] === 'pwr' && GNDN.test(q[1]), up = pins.filter(q => q[2] === 'pwr' && !g(q)), gnd = pins.filter(g), nc = pins.filter(q => q[2] === 'nc'), io = pins.filter(q => q[2] !== 'pwr' && q[2] !== 'nc');
  let L = io.filter(q => q[2] === 'in'), R = io.filter(q => q[2] !== 'in'); if (io.length > 24) { L.sort(byName); R.sort(byName); } const lw = () => up.length + L.length + gnd.length + 2; while (R.length + nc.length > lw() + 3) L.push(R.shift()); while (L.length > R.length + nc.length + up.length + gnd.length + 2) R.unshift(L.pop());
  const J = (...a) => a.filter(x => x.length).reduce((o, x) => o.length ? [...o, null, ...x] : x, []); return P.icSym(J(up, L, gnd), J(R, nc));
};
P.addKicad = function (K) {
  for (const n in K.fps) if (!FP[n]) FP[n] = Object.assign({ h: 2 }, K.fps[n], { name: n, open: /Arduino_UNO/.test(n) || undefined, h: /Relay|Barrel|RJ45|USB_B|Terminal/.test(n) ? 12 : /18650|Rotary|MX_/.test(n) ? 9 : /TO-|LED_D5|Buzzer|BatteryHolder|Disc/.test(n) ? 8 : /Inductor|^L_/.test(n) ? 5 : /USB|Jack|DIP|Socket/.test(n) ? 4 : /WROOM|ESP|RFM|ublox/.test(n) ? 3 : 1.2, kind: /WROOM|ESP|ublox|USB|SMA_|U\.FL|Crystal/.test(n) ? 'metal' : /PinHeader|PinSocket/.test(n) ? 'hdr' : /LED/.test(n) ? 'led5' : /Terminal|Jack|RJ45|MX_|SW_|Relay/.test(n) ? 'term' : 'ic' });
  for (const p of K.parts) {
    let sym; const by = n => p.pins.find(q => q[1] === n)[0];
    if (SYM[p.shape]) { sym = JSON.parse(JSON.stringify(SYM[p.shape])); const m = sym.p.map(q => by(q.name)); sym.p.forEach((q, i) => { q.n = m[i]; }); }
    else if (SYM[p.model] && p.pins.length === 2) { sym = JSON.parse(JSON.stringify(SYM[p.model])); sym.p.forEach((q, i) => { q.n = p.pins[i][0]; }); }
    else if (p.pins.length === 2) { sym = { g: [L(-3, 0, -1.6, 0), box(1.6, .9), L(1.6, 0, 3, 0)], p: [pin(p.pins[0][0], p.pins[0][1], -3, 0, 'R'), pin(p.pins[1][0], p.pins[1][1], 3, 0, 'L')], b: [1.7, 1] }; if (p.pins[0][1] === '+') sym.g.push(L(-1.2, 0, -.6, 0), L(-.9, -.3, -.9, .3)); }
    else sym = P.autoSym(p.pins);
    LIB[p.k] = { k: p.k, cat: p.cat, name: p.name, pre: p.pre, val: p.val, fps: p.fps, sym, desc: p.desc, rate: p.rate, model: p.shape && SYM[p.shape] ? p.shape : p.model, lim: p.lim, ref: p.src };
  }
};
{ const m = { NE555: 'Op-amps and timers', LM358: 'Op-amps and timers', ATTINY85: 'Microcontrollers', ATMEGA328: 'Microcontrollers', STM32F103: 'Microcontrollers', ESP32: 'Wireless and modules', CH340C: 'Interfaces', HC595: 'Logic', ULN2003: 'Motors and drivers', W25Q: 'Memory and clocks', AT24C: 'Memory and clocks', USBLC6: 'Protection and isolation', XTAL: 'Memory and clocks', XTAL4: 'Memory and clocks', LED: 'Displays and LEDs', SW: 'Switches and relays', F: 'Protection and isolation' }; for (const k in m) LIB[k].cat = m[k]; }
P.CATS = ['Passives', 'Diodes', 'Transistors', 'Displays and LEDs', 'Connectors', 'Switches and relays', 'Power', 'Microcontrollers', 'Wireless and modules', 'Sensors', 'Op-amps and timers', 'Logic', 'Interfaces', 'Memory and clocks', 'Motors and drivers', 'Audio', 'Protection and isolation'];
P.getPart = (doc, k) => (doc.lib && doc.lib.parts && doc.lib.parts[k]) || LIB[k];
P.getFp = (doc, n) => (doc.lib && doc.lib.fps && doc.lib.fps[n]) || FP[n];

/* ---------- stroke font: each pair of digits is x,y in a 4×6 cell ---------- */
const F = { A: '0602204246 0444', B: '06003041423303 334445360 6', C: '4130100105163645', D: '00062644422000', E: '40000646 0333', F: '400006 0333', G: '41301001051636454323', H: '0006 4046 0343', I: '1030 2026 1636', J: '4045361605', K: '0006 400346', L: '000646', M: '0600234046', N: '06004640', O: '103041453616050110', P: '06003041423303', Q: '103041453616050110 2446', R: '06003041423303 2346', S: '413010010213334445361605', T: '0040 2026', U: '000516364540', V: '002640', W: '0016233640', X: '0046 4006', Y: '002340 2326', Z: '00400646', 0: '103041453616050110 3115', 1: '112026 1636', 2: '01103041420646', 3: '0110304142334445361605 1333', 4: '36300444', 5: '400002324345361605', 6: '413010010516364544331304', 7: '004016', 8: '103041423313020110 1304051636454433', 9: '423313020110304145361605', '+': '0343 2125', '-': '0343', '.': '2526', ':': '2122 2425', '/': '0640', '_': '0646', '(': '30212536', ')': '10212516', '#': '1016 3036 0242 0444', '=': '0242 0444', '>': '014305', '<': '410345', '%': '0640 0001 4546', "'": '2021', ',': '2517', '*': '1135 3115 0343', '?': '01103041422324 2526', '!': '2024 2526', '~': '03122433 42' };
F.B = '06003041423303 3344453606';
F['~'] = '0312233442'.replace('2334', '34');
P.strokeText = function (s, h) { // polylines, centred at 0,0, y down
  s = String(s).toUpperCase().replace(/[µΜ]/g, 'U').replace(/Ω/g, 'R'); const k = h / 6, adv = 5.6, W = s.length * adv - 1.6, out = [];
  [...s].forEach((c, i) => { if (c === ' ') return; for (const st of (F[c] || F['?']).split(' ')) { const p = []; for (let j = 0; j < st.length; j += 2) p.push([(+st[j] + i * adv - W / 2) * k, (+st[j + 1] - 3) * k]); out.push(p); } });
  return { lines: out, w: Math.max(0, W * k), h };
};
})(typeof globalThis !== 'undefined' ? globalThis : window);

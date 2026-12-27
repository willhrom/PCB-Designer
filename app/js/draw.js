/* Viaduct – canvas rendering for the schematic, the board, fab previews and the PDF. */
(function (G) {
'use strict';
const P = G.PCB;
const LC = P.LC = { F: '#e5484d', B: '#4a8dff', I1: '#e2b93b', I2: '#35c08a' };
P.LN = { F: 'Top copper', B: 'Bottom copper', I1: 'Inner 1', I2: 'Inner 2' };
const FONT = '"IBM Plex Sans",system-ui,sans-serif';

/* ---------- schematic ---------- */
P.partBox = function (d, p) { const l = P.getPart(d, p.k), xs = [], ys = [], b = l.sym.b; const c = (l.sym.p.length ? l.sym.p.map(q => [q.x, q.y]) : []).concat([[-b[0], -b[1]], [b[0], b[1]]]); for (const q of c) { const t = P.symXY(p, q[0], q[1]); xs.push(t[0]); ys.push(t[1]); } return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
P.bodyBox = function (d, p) { const b = P.getPart(d, p.k).sym.b, a = P.symXY(p, -b[0], -b[1]), c = P.symXY(p, b[0], b[1]); return [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])]; };
P.labelBox = function (l) { const w = l.net.length * .75 + 1.2; if (l.kind === 'gnd') return [l.x - 1, l.y, l.x + 1, l.y + 2.6]; if (l.kind === 'pwr') return [l.x - Math.max(1, w / 2), l.y - 2.4, l.x + Math.max(1, w / 2), l.y]; return [[l.x, l.y - .7, l.x + w + .6, l.y + .7], [l.x - .7, l.y - w - .6, l.x + .7, l.y], [l.x - w - .6, l.y - .7, l.x, l.y + .7], [l.x - .7, l.y, l.x + .7, l.y + w + .6]][l.rot || 0]; };
P.schBounds = function (d) { let b = [Infinity, Infinity, -Infinity, -Infinity]; const S = d.sch, add = q => { b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }; S.parts.forEach(p => add(P.partBox(d, p))); S.labels.forEach(l => add(P.labelBox(l))); S.wires.forEach(w => add([Math.min(w.x1, w.x2), Math.min(w.y1, w.y2), Math.max(w.x1, w.x2), Math.max(w.y1, w.y2)])); S.texts.forEach(t => add([t.x, t.y - t.size, t.x + t.text.length * t.size * .55, t.y])); return b[0] === Infinity ? [-20, -12, 20, 12] : b; };
const line = (c, p) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); };
P.drawPart = function (c, d, p, th, k) {
  const l = P.getPart(d, p.k), s = l.sym, X = (x, y) => P.symXY(p, x, y); c.lineWidth = .13; c.strokeStyle = th.sym; c.fillStyle = th.body; c.lineCap = c.lineJoin = 'round';
  if (s.ic) { const b = P.bodyBox(d, p); c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); }
  for (const g of s.g) { if (g.l) { const q = []; for (let i = 0; i < g.l.length; i += 2) q.push(X(g.l[i], g.l[i + 1])); line(c, q); } else { const q = X(g.c[0], g.c[1]); c.beginPath(); c.arc(q[0], q[1], g.c[2], 0, 7); c.stroke(); } }
  if (k > 5) for (const q of s.p) { // pin names and numbers
    const [x, y] = X(q.x, q.y), dir = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] }[q.d], o = P.symXY({ ...p, x: 0, y: 0 }, ...dir), vert = Math.abs(o[1]) > .5; c.save(); c.translate(x, y); if (vert) c.rotate(-Math.PI / 2); const sgn = vert ? -o[1] : o[0];
    if (s.ic) { c.font = `.95px ${FONT}`; c.fillStyle = th.num; c.textBaseline = 'bottom'; c.textAlign = 'center'; c.fillText(q.n, sgn * 1, -.08); if (q.name) { c.font = `1.1px ${FONT}`; c.fillStyle = th.text; c.textBaseline = 'middle'; c.textAlign = sgn > 0 ? 'left' : 'right'; c.fillText(q.name, sgn * 2.4, .05); } }
    c.restore();
  }
  const b = P.bodyBox(d, p), pb = P.partBox(d, p), tall = !s.ic && (pb[3] - pb[1]) > (pb[2] - pb[0]); c.fillStyle = th.ref; c.textBaseline = 'alphabetic';
  if (tall) { c.textAlign = 'left'; c.font = `600 1.2px ${FONT}`; c.fillText(p.ref, b[2] + .5, (b[1] + b[3]) / 2 - .2); c.font = `1.15px ${FONT}`; c.fillStyle = th.text; c.fillText(p.val, b[2] + .5, (b[1] + b[3]) / 2 + 1.15); }
  else { c.textAlign = 'center'; const m = (b[0] + b[2]) / 2; c.font = `600 1.2px ${FONT}`; c.fillText(p.ref, m, b[1] - .45); c.font = `1.15px ${FONT}`; c.fillStyle = th.text; c.fillText(p.val, m, b[3] + 1.35); }
  if (p.dnp) { c.strokeStyle = th.err; line(c, [[b[0], b[1]], [b[2], b[3]]]); line(c, [[b[2], b[1]], [b[0], b[3]]]); }
};
P.drawLabel = function (c, l, th) {
  c.lineWidth = .14; c.lineCap = 'round'; c.font = `600 1.15px ${FONT}`; const { x, y } = l;
  if (l.kind === 'gnd') { c.strokeStyle = th.gnd; line(c, [[x, y], [x, y + .8]]); line(c, [[x - 1, y + .8], [x + 1, y + .8]]); line(c, [[x - .6, y + 1.2], [x + .6, y + 1.2]]); line(c, [[x - .22, y + 1.6], [x + .22, y + 1.6]]); if (l.net !== 'GND') { c.fillStyle = th.gnd; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(l.net, x, y + 1.8); } }
  else if (l.kind === 'pwr') { c.strokeStyle = c.fillStyle = th.pwr; line(c, [[x, y], [x, y - .9]]); line(c, [[x - .9, y - .9], [x + .9, y - .9]]); c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(l.net, x, y - 1.05); }
  else { const w = c.measureText(l.net).width + .7, r = l.rot || 0; c.save(); c.translate(x, y); c.rotate([0, -Math.PI / 2, 0, Math.PI / 2][r]); const s = r === 2 ? -1 : 1; c.strokeStyle = th.net; c.fillStyle = th.netbg; c.beginPath(); c.moveTo(0, 0); c.lineTo(s * .6, -.8); c.lineTo(s * (w + .5), -.8); c.lineTo(s * (w + .5), .8); c.lineTo(s * .6, .8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = th.net; c.textBaseline = 'middle'; c.textAlign = s > 0 ? 'left' : 'right'; c.fillText(l.net, s * .75, .06); c.restore(); }
};
P.drawSch = function (c, d, th, o) { // ctx already scaled to grid units
  const S = d.sch, k = o.k, sel = o.sel || new Set(), box = b => { c.fillStyle = th.selbg; c.strokeStyle = th.sel; c.lineWidth = 1.5 / k; c.beginPath(); c.rect(b[0] - .4, b[1] - .4, b[2] - b[0] + .8, b[3] - b[1] + .8); c.fill(); c.stroke(); };
  for (const t of S.texts) { c.font = `600 ${t.size}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = th.note; if (sel.has(t.id)) box([t.x, t.y - t.size, t.x + c.measureText(t.text).width, t.y]), c.fillStyle = th.note; c.fillText(t.text, t.x, t.y); }
  for (const p of S.parts) if (sel.has(p.id)) box(P.partBox(d, p)); for (const l of S.labels) if (sel.has(l.id)) box(P.labelBox(l));
  c.lineCap = 'round'; const deg = new Map(), hit = (x, y) => { const q = x + ',' + y; deg.set(q, (deg.get(q) || 0) + 1); };
  for (const w of S.wires) { const hl = o.net && o.nl && o.nl.wireNet(w) === o.net; if (hl || sel.has(w.id)) { c.strokeStyle = sel.has(w.id) ? th.sel : th.hl; c.lineWidth = .5; line(c, [[w.x1, w.y1], [w.x2, w.y2]]); } c.strokeStyle = th.wire; c.lineWidth = .18; line(c, [[w.x1, w.y1], [w.x2, w.y2]]); hit(w.x1, w.y1); hit(w.x2, w.y2); }
  for (const p of S.parts) { P.drawPart(c, d, p, th, k); for (const q of P.getPart(d, p.k).sym.p) { const t = P.symXY(p, q.x, q.y); hit(...t); } }
  for (const w of S.wires) for (const q of deg.keys()) { const [x, y] = q.split(',').map(Number); if ((x !== w.x1 || y !== w.y1) && (x !== w.x2 || y !== w.y2) && P.segPt(x, y, [w.x1, w.y1], [w.x2, w.y2]) === 0) deg.set(q, deg.get(q) + 2); }
  c.fillStyle = th.wire; for (const [q, n] of deg) if (n > 2) { const [x, y] = q.split(',').map(Number); c.beginPath(); c.arc(x, y, .32, 0, 7); c.fill(); }
  for (const l of S.labels) P.drawLabel(c, l, th);
  c.strokeStyle = th.err; c.lineWidth = .16; for (const n of S.nc) { if (sel.has(n.id)) box([n.x - .5, n.y - .5, n.x + .5, n.y + .5]); c.strokeStyle = th.nc; line(c, [[n.x - .5, n.y - .5], [n.x + .5, n.y + .5]]); line(c, [[n.x - .5, n.y + .5], [n.x + .5, n.y - .5]]); }
  if (o.open) { c.lineWidth = .12; c.strokeStyle = th.pin; for (const q of o.open) { c.beginPath(); c.arc(q.x, q.y, .32, 0, 7); c.stroke(); } }
};
P.symSvg = function (s) { const m = Math.max(s.b[0] + 2.2, s.b[1] + 1.2, 3.2), sw = m / 16; return `<svg viewBox="${-m} ${-m} ${2 * m} ${2 * m}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` + s.g.map(g => g.c ? `<circle cx="${+g.c[0]}" cy="${+g.c[1]}" r="${+g.c[2]}"/>` : `<polyline points="${g.l.map(Number).join(' ')}"/>`).join('') + '</svg>'; };

/* ---------- shapes on the board ---------- */
const hull = (c, s, e = 0) => { const p = s.p, r = s.r + e; if (p.length === 1) { c.beginPath(); c.arc(p[0][0], p[0][1], Math.max(0, r), 0, 7); c.fill(); return; } c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (p.length > 2) { c.closePath(); c.fill(); } if (r > 0) { c.lineWidth = r * 2; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle; c.stroke(); } };
const polyPath = (c, q) => { c.beginPath(); for (const r of [q.outer, ...q.holes]) { r.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); } };
P.hull = hull;
const silkLine = (c, s) => { const p = s.pts; if (p.length === 1 || p.length === 2 && p[0][0] === p[1][0] && p[0][1] === p[1][1]) { c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(p[0][0], p[0][1], s.w / 2, 0, 7); c.fill(); } else line(c, p); };
P.drawBoard = function (c, d, o) { // o: items, fills, silk, k (px/mm), vis, active, sel, net, rats, drc
  const { items, fills, k, vis, sel } = o, LY = P.layersOf(d).slice().reverse(), ord = LY.filter(l => l !== o.active).concat(o.active ? [o.active] : []), out = P.outlinePts(d);
  c.fillStyle = '#1d1f24'; c.beginPath(); out.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill();
  if (o.grid) o.grid();
  const hl = i => o.net && i.net === o.net;
  for (const l of ord) {
    if (!vis[l]) continue; const dim = o.active && l !== o.active ? .55 : 1;
    if (vis.pour) for (const f of fills) if (f.layer === l) { c.globalAlpha = (hl(f) ? .5 : .28) * dim; c.fillStyle = LC[l]; for (const q of f.polys) { polyPath(c, q); c.fill('evenodd'); } }
    c.globalAlpha = dim; for (const i of items) { if (i.k === 'track' && i.layers[0] === l) { c.fillStyle = sel.has(i.id) ? '#fff' : hl(i) ? '#ffe9a8' : LC[l]; hull(c, i.shape); } else if (i.k === 'pad' && i.layers.length === 1 && i.layers[0] === l) { c.fillStyle = hl(i) ? '#ffe9a8' : LC[l]; hull(c, i.shape); } }
    c.globalAlpha = 1;
  }
  for (const i of items) {
    if (i.k === 'pad' && i.layers.length > 1) { c.fillStyle = hl(i) ? '#ffe9a8' : '#c7a34a'; hull(c, i.shape); } if (i.k === 'via') { c.fillStyle = sel.has(i.id) ? '#fff' : hl(i) ? '#ffe9a8' : '#b9bcc4'; hull(c, i.shape); }
    if (i.hole) { c.fillStyle = '#0a0b0d'; hull(c, i.hole); if (i.k === 'hole') { c.strokeStyle = sel.has(i.id) ? '#fff' : '#8b8f98'; c.lineWidth = 1.4 / k; c.beginPath(); if (i.hole.p.length === 1) c.arc(i.x, i.y, i.hole.r, 0, 7); c.stroke(); } }
  }
  if (o.silk) { c.lineCap = c.lineJoin = 'round'; for (const s of o.silk.lines) { if (!vis[s.side === 'F' ? 'silkF' : 'silkB']) continue; c.strokeStyle = s.side === 'F' ? '#f1efe6' : '#a9b8d6'; c.lineWidth = s.w; silkLine(c, s); } }
  c.strokeStyle = '#ffd15c'; c.lineWidth = Math.max(.1, 1.5 / k); c.beginPath(); out.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.stroke();
  if (k > 14) { c.textAlign = 'center'; c.textBaseline = 'middle'; for (const i of items) if (i.k === 'pad' && i.n) { const s = Math.min(i.w * .62, .9); if (s * k < 7) continue; const net = !/^NC-/.test(i.net) && s * k > 13; c.fillStyle = '#fff'; c.font = `600 ${s}px ${FONT}`; c.fillText(i.n, i.x, i.y - (net ? s * .3 : 0), i.pad.w * .95); if (net) { c.font = `${s * .6}px ${FONT}`; c.fillText(i.net, i.x, i.y + s * .45, Math.max(i.pad.w, i.pad.h) * .95); } } }
  for (const id of sel) { const y = P.courtyard(d, id); if (y) { c.strokeStyle = '#fff'; c.lineWidth = 1.6 / k; c.beginPath(); y.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.stroke(); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill(); } const z = d.pcb.zones.find(z => z.id === id); if (z) { c.strokeStyle = '#fff'; c.setLineDash([6 / k, 4 / k]); c.lineWidth = 1.6 / k; line(c, [...z.pts, z.pts[0]]); c.setLineDash([]); } const t = d.pcb.texts.find(z => z.id === id); if (t) { const m = P.strokeText(t.text, t.size), v = (t.rot || 0) % 180, w = (v ? t.size : m.w) / 2 + .4, h = (v ? m.w : t.size) / 2 + .4; c.strokeStyle = '#fff'; c.lineWidth = 1.6 / k; c.strokeRect(t.x - w, t.y - h, w * 2, h * 2); } }
  if (vis.rats && o.rats) { c.lineWidth = 1.2 / k; for (const r of o.rats) { c.strokeStyle = r.net === o.net ? '#ffe9a8' : '#b7bcc6'; line(c, [[r.x1, r.y1], [r.x2, r.y2]]); } }
  if (o.drc) for (const e of o.drc) { if (e.view !== 'pcb' || /^Not connected|not on the board/.test(e.msg)) continue; c.strokeStyle = e.sev === 'error' ? '#ff5ad1' : '#ffc53d'; c.lineWidth = 2 / k; c.beginPath(); c.arc(e.x, e.y, 9 / k, 0, 7); c.stroke(); }
};
/* realistic finished board, used by the 3D view, the Order page and the PDF */
P.MASKS = { Green: ['#0c5a32', '#157a45', '#f4f4ee'], Blue: ['#0d3b8c', '#1b55b8', '#f4f4ee'], Red: ['#8e1420', '#b7242f', '#f4f4ee'], Black: ['#17181b', '#2b2d32', '#f4f4ee'], White: ['#e9ebee', '#d3d7dd', '#1b1d21'], Purple: ['#3d1a66', '#57298c', '#f4f4ee'] };
P.drawFab = function (c, d, side, o) {
  const { items, fills, silk } = o, M = P.MASKS[d.pcb.color] || P.MASKS.Blue, out = P.outlinePts(d), path = () => { c.beginPath(); out.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }; c.save(); path(); c.fillStyle = M[0]; c.fill(); c.clip();
  c.fillStyle = M[1]; for (const f of fills) if (f.layer === side) for (const q of f.polys) { polyPath(c, q); c.fill('evenodd'); }
  for (const i of items) if (i.k !== 'hole' && i.layers.includes(side)) { c.fillStyle = M[1]; hull(c, i.shape); }
  for (const i of items) if (i.k === 'pad' && i.layers.includes(side)) { c.fillStyle = M[0]; hull(c, i.shape, .05); c.fillStyle = '#e3bd63'; hull(c, i.shape); }
  c.strokeStyle = M[2]; c.lineCap = c.lineJoin = 'round'; for (const s of silk.lines) if (s.side === side) { c.lineWidth = s.w; silkLine(c, s); }
  for (const i of items) if (i.hole) { c.fillStyle = o.hole || '#101114'; hull(c, i.hole); } c.restore();
};
P.fabCanvas = function (d, side, pxmm, A, silk) { const b = P.bounds(d), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round((b[2] - b[0]) * pxmm)); cv.height = Math.max(1, Math.round((b[3] - b[1]) * pxmm)); const c = cv.getContext('2d'); if (side === 'B') { c.translate(cv.width, 0); c.scale(-1, 1); } c.scale(pxmm, pxmm); c.translate(-b[0], -b[1]); P.drawFab(c, d, side, { items: A.items, fills: A.fills, silk }); return cv; };
})(typeof globalThis !== 'undefined' ? globalThis : window);

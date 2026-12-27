/* Viaduct – design engine: geometry, nets, board sync, copper pours, rule checks, placement, autorouter. No DOM. */
(function (G) {
'use strict';
const P = G.PCB, C = G.ClipperLib || (typeof require !== 'undefined' ? require('../vendor/clipper.js') : null);
const SC = 1e4, r4 = v => Math.round(v * 1e4) / 1e4;
P.r4 = r4;

/* ================= geometry: a shape is a convex hull {p:[[x,y]..], r} ================= */
const rotp = (x, y, a) => { if (!a) return [x, y]; const t = a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); return [x * c + y * s, -x * s + y * c]; };
P.rotp = rotp;
const segPt = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
const near = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return [a[0] + t * dx, a[1] + t * dy]; };
const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const cross = (a, b, c, d) => { const o1 = orient(a, b, c), o2 = orient(a, b, d), o3 = orient(c, d, a), o4 = orient(c, d, b); return ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0)); };
const segSeg = (a, b, c, d) => cross(a, b, c, d) ? 0 : Math.min(segPt(a[0], a[1], c, d), segPt(b[0], b[1], c, d), segPt(c[0], c[1], a, b), segPt(d[0], d[1], a, b));
const inPoly = (x, y, p) => { let i = 0, j = p.length - 1, c = false; for (; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const edges = p => p.length === 1 ? [[p[0], p[0]]] : p.length === 2 ? [[p[0], p[1]]] : p.map((a, i) => [a, p[(i + 1) % p.length]]);
const ptDist = (x, y, s) => { if (s.p.length > 2 && inPoly(x, y, s.p)) return -s.r; let d = Infinity; const e = s.e || (s.e = edges(s.p)); for (const [a, b] of e) d = Math.min(d, segPt(x, y, a, b)); return d - s.r; };
const dist = (A, B) => {
  let d = Infinity;
  if (A.p.length > 2 && inPoly(B.p[0][0], B.p[0][1], A.p) || B.p.length > 2 && inPoly(A.p[0][0], A.p[0][1], B.p)) d = 0;
  else for (const [a, b] of (A.e || (A.e = edges(A.p)))) for (const [c, e] of (B.e || (B.e = edges(B.p)))) d = Math.min(d, segSeg(a, b, c, e));
  return d - A.r - B.r;
};
const bbox = s => s.bb || (s.bb = [Math.min(...s.p.map(q => q[0])) - s.r, Math.min(...s.p.map(q => q[1])) - s.r, Math.max(...s.p.map(q => q[0])) + s.r, Math.max(...s.p.map(q => q[1])) + s.r]);
const circle = (x, y, r) => ({ p: [[x, y]], r }), seg = (x1, y1, x2, y2, w) => ({ p: x1 === x2 && y1 === y2 ? [[x1, y1]] : [[x1, y1], [x2, y2]], r: w / 2 });
Object.assign(P, { segPt, near, inPoly, ptDist, dist, bbox, circle, seg, segSeg });

/* outline of shape grown by e; arcs are circumscribed so the result never undercuts the true curve */
function shapePath(s, e, step = 15) {
  const R = s.r + e, p = s.p, out = [];
  if (R <= 1e-9) return p.map(q => q.slice());
  if (p.length === 1) { const n = 360 / step, k = R / Math.cos(Math.PI / n); for (let i = 0; i < n; i++) out.push([p[0][0] + k * Math.cos(2 * Math.PI * i / n), p[0][1] + k * Math.sin(2 * Math.PI * i / n)]); return out; }
  let q = p; if (p.length > 2) { let a = 0; p.forEach((v, i) => { const w = p[(i + 1) % p.length]; a += v[0] * w[1] - w[0] * v[1]; }); if (a < 0) q = p.slice().reverse(); }
  const n = q.length, ang = i => Math.atan2(q[(i + 1) % n][1] - q[i][1], q[(i + 1) % n][0] - q[i][0]) - Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const a0 = ang((i + n - 1) % n); let d = ang(i) - a0; while (d < 0) d += 2 * Math.PI; while (d > 2 * Math.PI - 1e-9) d -= 2 * Math.PI;
    const m = Math.max(1, Math.ceil(d * 180 / Math.PI / step)), h = d / m, k = R / Math.cos(h / 2);
    out.push([q[i][0] + R * Math.cos(a0), q[i][1] + R * Math.sin(a0)]);
    for (let j = 0; j < m; j++) { const a = a0 + (j + .5) * h; out.push([q[i][0] + k * Math.cos(a), q[i][1] + k * Math.sin(a)]); }
    out.push([q[i][0] + R * Math.cos(a0 + d), q[i][1] + R * Math.sin(a0 + d)]);
  }
  return out;
}
P.shapePath = shapePath;

/* ================= document ================= */
P.newDoc = (name = 'Untitled board') => ({
  v: 1, name, nid: 1, rev: 'A', layers: 2,
  sch: { parts: [], wires: [], labels: [], nc: [], texts: [] },
  pcb: { outline: { x: 0, y: 0, w: 50, h: 40, r: 2 }, fps: {}, tracks: [], vias: [], zones: [], texts: [], holes: [], lastNets: {} },
  rules: { clr: .2, track: .25, minTrack: .15, viaD: .6, viaH: .3, minRing: .13, minHole: .3, edge: .3, holeHole: .5, thermal: .3, netW: {} },
  lib: { parts: {}, fps: {} }
});
P.validate = function (d) { // accept a saved project; throw a readable error otherwise
  if (!d || typeof d !== 'object' || !d.sch || !d.pcb) throw Error('That file is not a Viaduct project.');
  if (d.v > 1) throw Error('That project was saved by a newer version of Viaduct.');
  const b = P.newDoc(), o = Object.assign(b, d);
  for (const k of ['sch', 'pcb', 'rules', 'lib']) o[k] = Object.assign(P.newDoc()[k], d[k]);
  o.layers = d.layers === 4 ? 4 : 2;
  const num = (...v) => v.every(x => typeof x === 'number' && isFinite(x));
  o.sch.parts = o.sch.parts.filter(p => p && p.id && P.getPart(o, p.k) && num(p.x, p.y));
  o.sch.wires = o.sch.wires.filter(w => num(w.x1, w.y1, w.x2, w.y2)); o.sch.labels = o.sch.labels.filter(l => num(l.x, l.y) && l.net);
  o.pcb.tracks = o.pcb.tracks.filter(t => num(t.x1, t.y1, t.x2, t.y2, t.w)); o.pcb.vias = o.pcb.vias.filter(t => num(t.x, t.y, t.d, t.h));
  o.pcb.zones = o.pcb.zones.filter(z => Array.isArray(z.pts) && z.pts.length > 2);
  let m = 0; for (const a of [o.sch.parts, o.sch.wires, o.sch.labels, o.sch.nc, o.sch.texts, o.pcb.tracks, o.pcb.vias, o.pcb.zones, o.pcb.texts, o.pcb.holes]) for (const e of a) { const n = +String(e.id).replace(/\D/g, ''); if (n > m) m = n; }
  o.nid = Math.max(+d.nid || 1, m + 1); return o;
};
P.id = (d, k) => k + (d.nid++);
P.layersOf = d => d.layers === 4 ? ['F', 'I1', 'I2', 'B'] : ['F', 'B'];
P.nextRef = (d, pre) => { const u = new Set(d.sch.parts.map(p => p.ref)); let i = 1; while (u.has(pre + i)) i++; return pre + i; };
P.addPart = function (d, k, x, y, o) {
  const l = P.getPart(d, k); if (!l) throw Error('Unknown part ' + k);
  const p = Object.assign({ id: P.id(d, 'p'), k, ref: P.nextRef(d, l.pre), val: l.val, fp: l.fps[0], x, y, rot: 0, mir: 0 }, o); d.sch.parts.push(p); return p;
};
/* symbol-local → sheet */
P.symXY = (p, x, y) => { if (p.mir) x = -x; for (let i = 0; i < (p.rot || 0); i++) [x, y] = [y, -x]; return [p.x + x, p.y + y]; };
P.pinXY = (d, p, n) => { const q = P.getPart(d, p.k).sym.p.find(q => q.n === String(n)); return P.symXY(p, q.x, q.y); };

/* ================= netlist ================= */
function UF() { const m = new Map(), f = a => { let r = a; if (!m.has(a)) m.set(a, a); while (m.get(r) !== r) r = m.get(r); while (m.get(a) !== r) { const n = m.get(a); m.set(a, r); a = n; } return r; }; return { f, u: (a, b) => { a = f(a); b = f(b); if (a !== b) m.set(a, b); }, m }; }
const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true });
P.natural = natural;
P.netlist = function (d) {
  const u = UF(), K = (x, y) => x + ',' + y, pts = new Map(), pins = [], S = d.sch;
  const pt = (x, y) => { const k = K(x, y); pts.set(k, [x, y]); u.f(k); return k; };
  for (const p of S.parts) for (const q of P.getPart(d, p.k).sym.p) { const [x, y] = P.symXY(p, q.x, q.y); pins.push({ part: p, pin: q, k: pt(x, y), x, y }); }
  for (const w of S.wires) u.u(pt(w.x1, w.y1), pt(w.x2, w.y2));
  for (const l of S.labels) u.u(pt(l.x, l.y), 'net:' + l.net);
  for (const w of S.wires) { const x0 = Math.min(w.x1, w.x2), x1 = Math.max(w.x1, w.x2), y0 = Math.min(w.y1, w.y2), y1 = Math.max(w.y1, w.y2), a = K(w.x1, w.y1); for (const [k, [x, y]] of pts) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) u.u(k, a); }
  const g = new Map(), nets = new Map(), pinNet = {}, at = new Map(), clash = [];
  for (const q of pins) { const r = u.f(q.k); (g.get(r) || g.set(r, { pins: [], names: new Set() }).get(r)).pins.push(q); }
  for (const l of S.labels) { const r = u.f('net:' + l.net); (g.get(r) || g.set(r, { pins: [], names: new Set() }).get(r)).names.add(l.net); }
  for (const [r, e] of g) {
    const names = [...e.names].sort(); let n = names[0];
    if (names.length > 1) clash.push({ names, x: e.pins[0]?.x ?? 0, y: e.pins[0]?.y ?? 0 });
    if (!n) { const f = e.pins.map(q => q.part.ref + '-' + q.pin.n).sort(natural)[0]; n = e.pins.length > 1 ? `Net-(${f})` : `NC-(${f})`; }
    nets.set(n, { name: n, pins: e.pins, named: !!names.length }); at.set(r, n);
    for (const q of e.pins) pinNet[q.part.id + '.' + q.pin.n] = n;
  }
  return { nets, pinNet, clash, pins, netAt: (x, y) => { const k = K(x, y); return pts.has(k) ? at.get(u.f(k)) : null; }, wireNet: w => at.get(u.f(K(w.x1, w.y1))) };
};
P.tidyWires = function (d) { // drop zero-length and duplicate wires, merge straight runs
  const S = d.sch; let ch = true; S.wires = S.wires.filter(w => w.x1 !== w.x2 || w.y1 !== w.y2);
  const pins = new Set(); for (const p of S.parts) for (const q of P.getPart(d, p.k).sym.p) pins.add(P.symXY(p, q.x, q.y).join()); for (const l of S.labels) pins.add(l.x + ',' + l.y);
  while (ch) {
    ch = false; const e = new Map(); for (const w of S.wires) for (const k of [w.x1 + ',' + w.y1, w.x2 + ',' + w.y2]) (e.get(k) || e.set(k, []).get(k)).push(w);
    for (const [k, a] of e) {
      if (a.length !== 2 || pins.has(k) || a[0] === a[1]) continue; const [v, w] = a, h = v.y1 === v.y2 && w.y1 === w.y2 && v.y1 === w.y1, q = v.x1 === v.x2 && w.x1 === w.x2 && v.x1 === w.x1; if (!h && !q) continue;
      const [x, y] = k.split(',').map(Number); if (S.wires.some(o => o !== v && o !== w && segPt(x, y, [o.x1, o.y1], [o.x2, o.y2]) === 0)) continue;
      const xs = [v.x1, v.x2, w.x1, w.x2], ys = [v.y1, v.y2, w.y1, w.y2]; v.x1 = Math.min(...xs); v.x2 = Math.max(...xs); v.y1 = Math.min(...ys); v.y2 = Math.max(...ys); S.wires.splice(S.wires.indexOf(w), 1); ch = true; break;
    }
  }
};
P.erc = function (d, nl = P.netlist(d)) {
  const o = [], S = d.sch, nc = new Set(S.nc.map(n => n.x + ',' + n.y)), refs = {};
  const add = (sev, msg, x, y, id, fix) => o.push({ sev, msg, x, y, id, fix, view: 'sch' });
  for (const p of S.parts) {
    (refs[p.ref] = refs[p.ref] || []).push(p);
    const f = P.getFp(d, p.fp); if (!f) add('error', `${p.ref} has no footprint "${p.fp}"`, p.x, p.y, p.id, 'Pick a footprint in Properties.');
    else { const have = new Set(f.pads.map(q => q.n)), miss = P.getPart(d, p.k).sym.p.filter(q => !have.has(q.n)); if (miss.length) add('error', `${p.ref}: footprint ${p.fp} has no pad for pin ${miss.map(q => q.n).join(', ')}`, p.x, p.y, p.id, 'Pick a footprint that matches the pin count.'); }
    if (!p.val) add('warn', `${p.ref} has no value`, p.x, p.y, p.id, 'Type a value in Properties.');
  }
  for (const r in refs) if (refs[r].length > 1) add('error', `${refs[r].length} parts are all called ${r}`, refs[r][1].x, refs[r][1].y, refs[r][1].id, 'Use Tools › Renumber parts.');
  for (const c of nl.clash) add('error', `Nets ${c.names.join(' and ')} are joined together`, c.x, c.y, null, 'Remove the wire between them or use one name.');
  for (const [n, e] of nl.nets) {
    if (e.pins.length === 1) { const q = e.pins[0], f = nc.has(q.x + ',' + q.y) || q.pin.t === 'nc'; if (!f) add('warn', `${q.part.ref} pin ${q.pin.n}${q.pin.name ? ' (' + q.pin.name + ')' : ''} is not connected`, q.x, q.y, q.part.id, 'Wire it, or mark it with the No-connect tool.'); }
    if (!e.pins.length) { const l = S.labels.find(l => l.net === n); add('warn', `Label ${n} touches no pin`, l?.x ?? 0, l?.y ?? 0, l?.id, 'Move it onto a wire or pin.'); }
    for (const q of e.pins) if (e.pins.length > 1 && nc.has(q.x + ',' + q.y)) add('error', `${q.part.ref} pin ${q.pin.n} is marked no-connect but is wired`, q.x, q.y, q.part.id, 'Remove the mark or the wire.');
    const out = e.pins.filter(q => q.pin.t === 'out'); if (out.length > 1 && new Set(out.map(q => q.part.id + q.pin.name)).size > 1) add('error', `Outputs ${out.map(q => q.part.ref + '-' + q.pin.n).join(' and ')} drive the same net`, out[0].x, out[0].y, out[0].part.id, 'Two outputs can damage each other.');
  }
  return o;
};
P.renumber = function (d) { const by = {}; for (const p of d.sch.parts) { const k = p.ref.replace(/\d+$/, '') || P.getPart(d, p.k).pre; (by[k] = by[k] || []).push(p); } for (const k in by) by[k].sort((a, b) => Math.round(a.x / 12) - Math.round(b.x / 12) || a.y - b.y).forEach((p, i) => p.ref = k + (i + 1)); };

/* ================= board ================= */
P.outlinePts = function (d) {
  const o = d.pcb.outline; if (o.pts) return o.pts; const { x, y, w, h } = o, r = Math.min(o.r || 0, w / 2, h / 2); if (!r) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const p = []; [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]].forEach(([cx, cy, a]) => { for (let i = 0; i <= 12; i++) { const t = (a + i * 7.5) * Math.PI / 180; p.push([r4(cx + r * Math.cos(t)), r4(cy + r * Math.sin(t))]); } }); return p;
};
P.bounds = d => { const p = P.outlinePts(d), x = p.map(q => q[0]), y = p.map(q => q[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
P.fpXY = (s, x, y) => { if (s.side === 'B') x = -x; const q = rotp(x, y, s.rot || 0); return [s.x + q[0], s.y + q[1]]; };
P.padShape = function (p) { // footprint-local
  const w = p.w / 2, h = p.h / 2; let q, r = 0;
  if (p.shape === 'c' || p.shape === 'o') { r = Math.min(w, h); const a = w - r, b = h - r; q = a < 1e-6 && b < 1e-6 ? [[0, 0]] : a > b ? [[-a, 0], [a, 0]] : [[0, -b], [0, b]]; }
  else { if (p.shape === 'rr') r = Math.min(p.rr != null ? p.rr : Math.min(.25, Math.min(w, h) * .5), Math.min(w, h) * .98); const a = w - r, b = h - r; q = [[-a, -b], [a, -b], [a, b], [-a, b]]; }
  return { p: q.map(v => { const t = rotp(v[0], v[1], p.rot || 0); return [t[0] + p.x, t[1] + p.y]; }), r };
};
const place = (s, sh) => ({ p: sh.p.map(q => P.fpXY(s, q[0], q[1])), r: sh.r });
P.placeShape = place;
P.courtyard = (d, id) => { const p = d.sch.parts.find(q => q.id === id), s = d.pcb.fps[id], f = p && P.getFp(d, p.fp); if (!f || !s) return null; const [x, y] = f.cy; return [[-x, -y], [x, -y], [x, y], [-x, y]].map(q => P.fpXY(s, q[0], q[1])); };

P.syncBoard = function (d, nl = P.netlist(d)) {
  const B = d.pcb, ids = new Set(d.sch.parts.map(p => p.id)); let added = 0;
  for (const k in B.fps) if (!ids.has(k)) delete B.fps[k];
  const [, y0, x1] = P.bounds(d); let x = x1 + 4, y = y0, colw = 0;
  for (const p of d.sch.parts) if (!B.fps[p.id]) {
    const f = P.getFp(d, p.fp), cy = f ? f.cy : [2, 2]; if (y + cy[1] * 2 > y0 + 60 && y > y0) { y = y0; x += colw + 1; colw = 0; }
    let g = 0; while (g++ < 200 && Object.entries(B.fps).some(([id, s]) => { const q = d.sch.parts.find(r => r.id === id), h = q && P.getFp(d, q.fp); return h && Math.abs(s.x - x - cy[0]) < cy[0] + h.cy[0] && Math.abs(s.y - y - cy[1]) < cy[1] + h.cy[1]; })) y += 1;
    B.fps[p.id] = { x: Math.round((x + cy[0]) * 10) / 10, y: Math.round((y + cy[1]) * 10) / 10, rot: 0, side: 'F' }; y += cy[1] * 2 + .6; colw = Math.max(colw, cy[0] * 2); added++;
  }
  // follow renamed nets
  const vote = {}; for (const k in B.lastNets) { const a = B.lastNets[k], b = nl.pinNet[k]; if (b) { vote[a] = vote[a] || {}; vote[a][b] = (vote[a][b] || 0) + 1; } }
  const map = {}; for (const a in vote) map[a] = Object.entries(vote[a]).sort((p, q) => q[1] - p[1] || (q[0] === a) - (p[0] === a))[0][0];
  for (const t of [...B.tracks, ...B.vias, ...B.zones]) if (map[t.net] && map[t.net] !== t.net) t.net = map[t.net];
  const nw = {}; for (const n in d.rules.netW) { const m = map[n] || n; if (nl.nets.has(m)) nw[m] = d.rules.netW[n]; } d.rules.netW = nw;
  B.lastNets = Object.assign({}, nl.pinNet); return added;
};

/* every copper item and hole on the board */
P.collect = function (d, nl = P.netlist(d)) {
  const o = [], LY = P.layersOf(d), B = d.pcb;
  for (const p of d.sch.parts) {
    const s = B.fps[p.id], f = P.getFp(d, p.fp); if (!s || !f) continue;
    f.pads.forEach((q, i) => {
      const [x, y] = P.fpXY(s, q.x, q.y), hole = q.drill ? (q.slot ? place(s, slotShape(q)) : circle(x, y, q.drill / 2)) : null;
      if (q.npth) { o.push({ k: 'hole', id: p.id, layers: LY, net: null, shape: hole, hole, npth: 1, x, y, ref: p.ref }); return; }
      o.push({ k: 'pad', id: p.id, i, n: q.n, ref: p.ref, net: nl.pinNet[p.id + '.' + q.n] || `NC-(${p.ref}-${q.n || i})`, layers: q.drill ? LY : [s.side || 'F'], shape: place(s, P.padShape(q)), hole, x, y, w: Math.min(q.w, q.h), pad: q });
    });
  }
  for (const t of B.tracks) o.push({ k: 'track', id: t.id, net: t.net, layers: [t.layer], shape: seg(t.x1, t.y1, t.x2, t.y2, t.w), x: (t.x1 + t.x2) / 2, y: (t.y1 + t.y2) / 2, t });
  for (const v of B.vias) o.push({ k: 'via', id: v.id, net: v.net, layers: LY, shape: circle(v.x, v.y, v.d / 2), hole: circle(v.x, v.y, v.h / 2), x: v.x, y: v.y, v });
  for (const h of B.holes) o.push({ k: 'hole', id: h.id, layers: LY, net: null, shape: circle(h.x, h.y, h.d / 2), hole: circle(h.x, h.y, h.d / 2), npth: 1, x: h.x, y: h.y });
  return o;
};
const slotShape = q => { const [w, h] = q.slot, r = Math.min(w, h) / 2, a = w / 2 - r, b = h / 2 - r; return { p: (a > b ? [[-a, 0], [a, 0]] : b > 0 ? [[0, -b], [0, b]] : [[0, 0]]).map(v => { const t = rotp(v[0], v[1], q.rot || 0); return [t[0] + q.x, t[1] + q.y]; }), r }; };
P.slotShape = slotShape;
P.reqClr = (d, a, b) => a.k === 'hole' || b.k === 'hole' ? Math.max(d.rules.clr, .25) : d.rules.clr;

class Hash { constructor(c = 2) { this.c = c; this.m = new Map(); this.n = 0; }
  cells(b, f) { const c = this.c; for (let i = Math.floor(b[0] / c); i <= Math.floor(b[2] / c); i++) for (let j = Math.floor(b[1] / c); j <= Math.floor(b[3] / c); j++) f(i * 100003 + j); }
  add(o, b) { this.cells(b, k => { const a = this.m.get(k); a ? a.push(o) : this.m.set(k, [o]); }); }
  query(b) { const s = new Set(); this.cells(b, k => { const a = this.m.get(k); if (a) for (const o of a) s.add(o); }); return s; } }
const grow = (b, e) => [b[0] - e, b[1] - e, b[2] + e, b[3] + e];
P.hashItems = items => { const h = new Hash(); for (const i of items) h.add(i, bbox(i.shape)); return h; };

/* ================= copper pours ================= */
const toC = p => p.map(q => ({ X: Math.round(q[0] * SC), Y: Math.round(q[1] * SC) })), fromC = p => p.map(q => [q.X / SC, q.Y / SC]);
const clip = (op, a, b, tree) => { const c = new C.Clipper(), NZ = C.PolyFillType.pftNonZero; if (a.length) c.AddPaths(a, C.PolyType.ptSubject, true); if (b.length) c.AddPaths(b, C.PolyType.ptClip, true); const s = tree ? new C.PolyTree() : new C.Paths(); c.Execute(op, s, NZ, NZ); return s; };
const DIFF = 2, UNION = 1, INTER = 0;
const offset = (paths, e) => { const c = new C.ClipperOffset(2, .002 * SC), o = new C.Paths(); c.AddPaths(paths, C.JoinType.jtRound, C.EndType.etClosedPolygon); c.Execute(o, e * SC); return o; };
P.pour = function (d, items) {
  const R = d.rules, out = [], edge = offset([orientUp(toC(P.outlinePts(d)))], -Math.max(R.edge, .2)), done = {};
  for (const z of d.pcb.zones) {
    if (!P.layersOf(d).includes(z.layer)) continue;
    const zp = clip(INTER, [orientUp(toC(z.pts))], edge), bbz = zp.length ? pathsBB(zp) : null; if (!bbz) continue;
    const obs = [], th = [], spokes = [], G = R.thermal, sw = .35;
    for (const it of items) {
      if (!it.layers.includes(z.layer)) continue; const b = bbox(it.shape); if (b[2] < bbz[0] - 1 || b[0] > bbz[2] + 1 || b[3] < bbz[1] - 1 || b[1] > bbz[3] + 1) continue;
      if (it.net !== z.net) obs.push(orientUp(toC(shapePath(it.shape, P.reqClr(d, it, z) + .005))));
      else if (it.k === 'pad' && !z.solid) {
        th.push(orientUp(toC(shapePath(it.shape, G))));
        const bb = bbox(it.shape), s = d.pcb.fps[it.id], a = it.pad.rot || 0, tot = ((s.rot || 0) + a) % 90;
        const hw = (tot ? Math.max(it.pad.w, it.pad.h) : Math.abs(bb[2] - bb[0])) / 2 + G + .12, hh = (tot ? Math.max(it.pad.w, it.pad.h) : Math.abs(bb[3] - bb[1])) / 2 + G + .12, k = Math.min(sw, it.w) / 2;
        const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
        for (const q of [[[-hw, -k], [hw, -k], [hw, k], [-hw, k]], [[-k, -hh], [k, -hh], [k, hh], [-k, hh]]]) spokes.push(orientUp(toC(q.map(v => { const t = rotp(v[0], v[1], tot); return [t[0] + cx, t[1] + cy]; }))));
      }
    }
    for (const f of done[z.layer] || []) if (f.net !== z.net) obs.push(...offset(f.raw, R.clr + .01)); // earlier zones win
    let base = obs.length ? clip(DIFF, zp, clip(UNION, obs, [])) : zp;
    let fill = th.length ? clip(DIFF, base, clip(UNION, th, [])) : base;
    const mw = .1; fill = offset(offset(fill, -mw), mw - .001); // remove slivers under 0.2 mm
    if (spokes.length) { const sp = clip(INTER, clip(UNION, spokes, []), base); fill = clip(UNION, [...fill, ...sp], []); }
    const tree = clip(UNION, fill, [], true), polys = [], raw = [];
    const same = items.filter(i => i.net === z.net && i.layers.includes(z.layer));
    const walk = n => { for (const c of n.Childs()) { if (!c.IsHole()) { const q = { outer: fromC(c.Contour()), holes: c.Childs().map(h => fromC(h.Contour())) }; q.bb = [Math.min(...q.outer.map(v => v[0])), Math.min(...q.outer.map(v => v[1])), Math.max(...q.outer.map(v => v[0])), Math.max(...q.outer.map(v => v[1]))];
      const t = same.filter(i => touchPoly(i, q)); if (t.length) { q.touch = t; q.area = Math.abs(area(q.outer)); polys.push(q); raw.push(c.Contour(), ...c.Childs().map(h => h.Contour())); } } walk(c); } };
    walk(tree); (done[z.layer] = done[z.layer] || []).push({ net: z.net, raw }); out.push({ zone: z, net: z.net, layer: z.layer, polys });
  }
  return out;
};
const area = p => { let a = 0; p.forEach((v, i) => { const w = p[(i + 1) % p.length]; a += v[0] * w[1] - w[0] * v[1]; }); return a / 2; };
const orientUp = p => { if (!C.Clipper.Orientation(p)) p.reverse(); return p; };
const pathsBB = ps => { let a = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of ps) for (const q of p) { const x = q.X / SC, y = q.Y / SC; if (x < a[0]) a[0] = x; if (y < a[1]) a[1] = y; if (x > a[2]) a[2] = x; if (y > a[3]) a[3] = y; } return a; };
const inFill = (x, y, q) => x >= q.bb[0] && x <= q.bb[2] && y >= q.bb[1] && y <= q.bb[3] && inPoly(x, y, q.outer) && !q.holes.some(h => inPoly(x, y, h));
function touchPoly(it, q) { const b = bbox(it.shape); if (b[2] < q.bb[0] || b[0] > q.bb[2] || b[3] < q.bb[1] || b[1] > q.bb[3]) return false; if (it.shape.p.some(v => inFill(v[0], v[1], q)) || inFill(it.x, it.y, q)) return true; if (it.k === 'pad') return false;
  for (const p of [q.outer, ...q.holes]) for (let i = 0, j = p.length - 1; i < p.length; j = i++) for (const [a, c] of it.shape.e || (it.shape.e = edges(it.shape.p))) if (cross(p[i], p[j], a, c)) return true; return false; }
P.inFill = inFill;

/* ================= connectivity ================= */
P.connect = function (d, items, fills) {
  const u = UF(), cop = items.filter(i => i.k !== 'hole'), h = P.hashItems(cop), idx = new Map(cop.map((c, i) => [c, i])); cop.forEach((c, i) => u.f(i));
  for (const a of cop) for (const b of h.query(bbox(a.shape))) { const i = idx.get(a), j = idx.get(b); if (j <= i || a.net !== b.net || !a.layers.some(l => b.layers.includes(l))) continue; if (dist(a.shape, b.shape) <= 1e-4) u.u(i, j); }
  fills.forEach(f => f.polys.forEach(q => { const t = q.touch.map(x => idx.get(x)).filter(x => x !== undefined); for (let i = 1; i < t.length; i++) u.u(t[0], t[i]); }));
  const nets = new Map();
  cop.forEach((c, i) => { const n = nets.get(c.net) || nets.set(c.net, new Map()).get(c.net), r = u.f(i); (n.get(r) || n.set(r, []).get(r)).push(c); });
  const rats = [], clusters = new Map();
  for (const [net, m] of nets) {
    const cl = [...m.values()].filter(a => a.some(i => i.k === 'pad')); clusters.set(net, cl); if (cl.length < 2) continue;
    const an = cl.map(c => { const p = []; for (const i of c) i.k === 'track' ? p.push([i.t.x1, i.t.y1, i], [i.t.x2, i.t.y2, i]) : p.push([i.x, i.y, i]); return p.length > 60 ? p.filter((_, i) => i % Math.ceil(p.length / 60) === 0) : p; });
    const inT = [0], left = cl.map((_, i) => i).slice(1), best = left.map(() => null);
    const pair = (a, b) => { let r = [Infinity]; for (const p of an[a]) for (const q of an[b]) { const e = Math.hypot(p[0] - q[0], p[1] - q[1]); if (e < r[0]) r = [e, p, q, a, b]; } return r; };
    let last = 0; while (left.length) { let bi = 0; left.forEach((c, i) => { const r = pair(last, c); if (!best[i] || r[0] < best[i][0]) best[i] = r; if (best[i][0] < best[bi][0]) bi = i; }); const r = best[bi]; rats.push({ net, x1: r[1][0], y1: r[1][1], x2: r[2][0], y2: r[2][1], len: r[0], a: cl[r[3]], b: cl[r[4]] }); last = left[bi]; inT.push(last); left.splice(bi, 1); best.splice(bi, 1); }
  }
  return { rats, clusters };
};
P.analyse = function (d, nl = P.netlist(d)) { const items = P.collect(d, nl), fills = P.pour(d, items); return Object.assign({ nl, items, fills }, P.connect(d, items, fills)); };

/* ================= design rule check ================= */
const nm = i => i.k === 'pad' ? `${i.ref} pad ${i.n}` : i.k === 'track' ? `track (${i.net})` : i.k === 'via' ? `via (${i.net})` : i.ref ? `${i.ref} hole` : 'hole';
P.clearHits = function (d, it, hash, first) { // clearance problems for one candidate item
  const res = [], b = grow(bbox(it.shape), Math.max(d.rules.clr, .25));
  for (const o of hash.query(b)) { if (o === it || (o.net === it.net && it.net !== null) || !o.layers.some(l => it.layers.includes(l))) continue; if (o.k === 'hole' && it.k === 'hole') continue; const need = P.reqClr(d, o, it), v = dist(o.shape, it.shape); if (v < need - 1e-3) { res.push({ o, d: v, need }); if (first) return res; } }
  return res;
};
P.edgeDist = (pts, s) => { let m = Infinity; const out = s.p.some(q => !inPoly(q[0], q[1], pts)); for (let i = 0; i < pts.length; i++) for (const [a, b] of s.e || (s.e = edges(s.p))) m = Math.min(m, segSeg(pts[i], pts[(i + 1) % pts.length], a, b)); return (out ? -m : m) - s.r; };
const shrink = c => { const x = (c[0][0] + c[2][0]) / 2, y = (c[0][1] + c[2][1]) / 2; return c.map(q => { const l = Math.hypot(q[0] - x, q[1] - y) || 1, k = Math.max(0, 1 - .15 / l); return [x + (q[0] - x) * k, y + (q[1] - y) * k]; }); };
P.drc = function (d, A = P.analyse(d)) {
  const o = [], R = d.rules, { items } = A, h = P.hashItems(items), pts = P.outlinePts(d), seen = new Set(), pos = new Map(items.map((x, i) => [x, i]));
  const add = (sev, msg, x, y, id, fix) => o.push({ sev, msg, x, y, id, fix, view: 'pcb' });
  for (const a of items) {
    for (const { o: b, d: v, need } of P.clearHits(d, a, h)) { const i = pos.get(a), j = pos.get(b), k = i < j ? i + '_' + j : j + '_' + i; if (seen.has(k)) continue; seen.add(k); if (a.id === b.id && a.k === 'pad' && b.k === 'pad') { if (v <= 0) add('error', `${nm(a)} overlaps ${nm(b)}`, a.x, a.y, a.id, 'Check the footprint.'); continue; }
      const m = a.k === 'track' ? b : a; add('error', v <= 0 ? `${nm(a)} is shorted to ${nm(b)}` : `${nm(a)} is ${v.toFixed(2)} mm from ${nm(b)}; needs ${need} mm`, m.x, m.y, a.k === 'track' || a.k === 'via' ? a.id : b.id, 'Move one of them apart.'); }
    const e = P.edgeDist(pts, a.shape), lim = a.k === 'hole' ? .3 : R.edge;
    if (e < lim - 1e-3 && !(a.k === 'pad' && e <= -a.shape.r - 1e-9)) add('error', a.k === 'hole' ? 'Hole is too close to the board edge' : `${nm(a)} is ${Math.max(0, e).toFixed(2)} mm from the board edge; needs ${lim} mm`, a.x, a.y, a.id, 'Move it inward or enlarge the board.');
    if (a.k === 'track' && a.t.w < R.minTrack - 1e-6) add('error', `Track is ${a.t.w} mm wide; minimum is ${R.minTrack} mm`, a.x, a.y, a.id, 'Select it and widen it.');
    if (a.k === 'via') { if ((a.v.d - a.v.h) / 2 < R.minRing - 1e-6) add('error', 'Via copper ring is too thin', a.x, a.y, a.id, 'Use a larger via or a smaller hole.'); }
    if (a.k === 'pad' && a.hole && !a.pad.slot && (Math.min(a.pad.w, a.pad.h) - a.pad.drill) / 2 < R.minRing - 1e-6) add('error', `${nm(a)} copper ring is too thin`, a.x, a.y, a.id, 'Fix the footprint.');
    if (a.hole && a.hole.r * 2 < R.minHole - 1e-6) add('error', `Hole ${(a.hole.r * 2).toFixed(2)} mm is under the ${R.minHole} mm minimum`, a.x, a.y, a.id, 'Use a larger drill.');
  }
  const hs = items.filter(i => i.hole), hh = new Hash(); hs.forEach(i => hh.add(i, bbox(i.hole)));
  for (const a of hs) for (const b of hh.query(grow(bbox(a.hole), R.holeHole))) if (pos.get(b) > pos.get(a) && !(a.id === b.id && a.k !== 'via')) { const need = a.net === b.net && a.net ? .25 : a.k === 'via' && b.k === 'via' ? .25 : Math.min(R.holeHole, .45), v = dist(a.hole, b.hole); if (v < need - 1e-3) add('error', `Holes are ${Math.max(0, v).toFixed(2)} mm apart; need ${need} mm`, a.x, a.y, a.id, 'Move one of them.'); }
  const cs = d.sch.parts.map(p => ({ p, c: P.courtyard(d, p.id), s: d.pcb.fps[p.id] })).filter(x => x.c);
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i]; for (let j = i + 1; j < cs.length; j++) { const b = cs[j]; if (a.s.side === b.s.side && !P.getFp(d, a.p.fp).open && !P.getFp(d, b.p.fp).open && dist({ p: shrink(a.c), r: 0 }, { p: shrink(b.c), r: 0 }) <= 0) add('warn', `${a.p.ref} and ${b.p.ref} overlap`, a.s.x, a.s.y, a.p.id, 'Leave room for soldering.'); }
    if (!inPoly(a.s.x, a.s.y, pts)) add('error', `${a.p.ref} is not on the board yet`, a.s.x, a.s.y, a.p.id, 'Drag it inside the outline.');
  }
  for (const r of A.rats) add('error', `Not connected: ${r.net} between ${nm(r.a.find(i => i.k === 'pad'))} and ${nm(r.b.find(i => i.k === 'pad'))}`, r.x1, r.y1, null, 'Route a track, or run the autorouter.');
  const conn = new Set(); for (const c of A.clusters.values()) for (const a of c) for (const i of a) conn.add(i); for (const f of A.fills) for (const q of f.polys) for (const i of q.touch) conn.add(i);
  let loose = 0, lx; for (const i of items) if ((i.k === 'track' || i.k === 'via') && !conn.has(i)) { loose++; lx = i; } if (loose) add('warn', `${loose} track or via piece${loose > 1 ? 's' : ''} connected to no part`, lx.x, lx.y, lx.id, 'Delete the leftovers.');
  for (const z of d.pcb.zones) { const f = A.fills.find(f => f.zone === z); if (!f || !f.polys.length) add('warn', `The ${z.net} pour on ${z.layer} is empty`, z.pts[0][0], z.pts[0][1], z.id, 'Check that its net has a pad or via on that layer.'); }
  return o;
};

/* ================= silkscreen text placement ================= */
P.silk = function (d, items = P.collect(d)) { // → [{side,w,pts}], plus ref positions
  const out = [], pads = items.filter(i => i.k !== 'track' && !(i.k === 'via')), h = P.hashItems(pads), pts = P.outlinePts(d), boxes = [], refs = [], LW = .15;
  const text = (s, x, y, size, rot, side, w) => { for (const l of P.strokeText(s, size).lines) out.push({ side, w, pts: l.map(q => { const t = rotp(side === 'B' ? -q[0] : q[0], q[1], rot); return [x + t[0], y + t[1]]; }) }); };
  const cs = d.sch.parts.map(p => ({ p, s: d.pcb.fps[p.id], f: P.getFp(d, p.fp) })).filter(q => q.s && q.f);
  for (const t of d.pcb.texts) { text(t.text, t.x, t.y, t.size, t.rot || 0, t.layer, Math.max(LW, t.size * .14)); const m = P.strokeText(t.text, t.size), v = t.rot % 180, w = (v ? t.size : m.w) / 2 + .2, k = (v ? m.w : t.size) / 2 + .2; boxes.push([t.x - w, t.y - k, t.x + w, t.y + k, t.layer]); }
  const body = cs.map(({ s, f }) => { const q = (s.rot || 0) % 180 ? [f.cy[1], f.cy[0]] : f.cy; return [s.x - q[0] + .2, s.y - q[1] + .2, s.x + q[0] - .2, s.y + q[1] - .2, s.side]; });
  for (const { p, s, f } of cs) {
    for (const g of f.silk) { const l = g.c ? Array.from({ length: 33 }, (_, i) => [g.c[0] + g.c[2] * Math.cos(i * Math.PI / 16), g.c[1] + g.c[2] * Math.sin(i * Math.PI / 16)]) : g.l.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []); out.push({ side: s.side, w: .12, pts: l.map(q => P.fpXY(s, q[0], q[1])), id: p.id }); }
    // pin 1 dot for chips
    if (f.kind === 'ic' && f.pads.length > 3 && f.pads[0].shape !== 'c') { const q = f.pads[0], t = P.fpXY(s, q.x - (q.w > q.h ? q.w / 2 + .35 : 0), q.y - (q.w > q.h ? 0 : q.h / 2 + .35)); out.push({ side: s.side, w: .3, pts: [t, t], id: p.id }); }
    if (d.pcb.hideRefs) continue;
    const sz = 1, W = P.strokeText(p.ref, sz).w / 2, q = (s.rot || 0) % 180 ? [f.cy[1], f.cy[0]] : f.cy, X = q[0] + W + .15, Y = q[1] + sz / 2 + .1;
    const cand = [[0, -Y], [0, Y], [X, 0], [-X, 0], [X, -q[1] + .5], [-X, -q[1] + .5], [X, q[1] - .5], [-X, q[1] - .5], [-q[0] + W, -Y], [q[0] - W, -Y], [-q[0] + W, Y], [q[0] - W, Y], [0, 0]]; let best = null;
    for (let ci = 0; ci < cand.length; ci++) {
      const x = s.x + cand[ci][0], y = s.y + cand[ci][1], b = [x - W - .1, y - sz / 2 - .1, x + W + .1, y + sz / 2 + .1], sh = { p: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], r: 0 }; let c = ci * .1;
      for (const i of h.query(b)) if (i.layers.includes(s.side) && dist(i.shape, sh) < .05) c += 20;
      for (const k of boxes) if (k[4] === s.side && b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1]) c += 30;
      for (const k of body) if (k[4] === s.side && b[0] < k[2] && b[2] > k[0] && b[1] < k[3] && b[3] > k[1]) c += 6;
      if (P.edgeDist(pts, sh) < .2) c += 40; if (!best || c < best.c) best = { c, x, y, b };
      if (c < 5) break;
    }
    if (best.c >= 20) { refs.push({ id: p.id, hidden: true }); continue; }
    boxes.push([...best.b, s.side]); refs.push({ id: p.id, x: best.x, y: best.y }); text(p.ref, best.x, best.y, sz, 0, s.side, LW);
  }
  return { lines: out, refs };
};

/* ================= auto-placement (simulated annealing on wire length) ================= */
P.autoplace = function* (d, o = {}) {
  let sd = o.seed || 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, nl = P.netlist(d), [x0, y0, x1, y1] = P.bounds(d), B = d.pcb, m = (o.margin ?? .6);
  const ps = d.sch.parts.filter(p => P.getFp(d, p.fp) && B.fps[p.id]), mv = ps.filter(p => !B.fps[p.id].lock); if (!mv.length) return;
  const st = new Map(ps.map(p => { const s = B.fps[p.id], f = P.getFp(d, p.fp); return [p.id, { x: s.x, y: s.y, r: s.rot || 0, side: s.side, f, a: 4 * f.cy[0] * f.cy[1], conn: /^(J|USB)/.test(p.ref) }]; }));
  const nets = [...nl.nets.values()].map(n => n.pins.filter(q => st.has(q.part.id)).map(q => ({ id: q.part.id, pd: st.get(q.part.id).f.pads.find(z => z.n === q.pin.n) })).filter(q => q.pd)).filter(n => n.length > 1);
  const byP = new Map(ps.map(p => [p.id, []])); nets.forEach(n => new Set(n.map(q => q.id)).forEach(i => byP.get(i).push(n)));
  const wl = n => { let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity; for (const q of n) { const s = st.get(q.id), t = rotp(s.side === 'B' ? -q.pd.x : q.pd.x, q.pd.y, s.r), x = s.x + t[0], y = s.y + t[1]; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > e) e = y; } return (c - a + e - b) * (n.length > 8 ? .25 : 1); };
  const half = s => s.r % 180 ? [s.f.cy[1], s.f.cy[0]] : s.f.cy, ov = (p, q) => { if (p.f.open || q.f.open) return 0; const a = half(p), b = half(q), w = a[0] + b[0] + m - Math.abs(p.x - q.x), h = a[1] + b[1] + m - Math.abs(p.y - q.y); return w > 0 && h > 0 ? w * h + Math.min(w, h) * 4 : 0; };
  const holes = B.holes.map(h => ({ x: h.x, y: h.y, r: 0, f: { cy: [h.d / 2 + .5, h.d / 2 + .5] } }));
  for (const s of st.values()) if (s.f.open) for (const z of s.f.pads) { const t = P.fpXY({ x: s.x, y: s.y, rot: s.r, side: s.side }, z.x, z.y); holes.push({ x: t[0], y: t[1], r: 0, f: { cy: [z.w / 2 + .1, z.h / 2 + .1] } }); }
  const cost = id => { const s = st.get(id), a = half(s); let c = 0; for (const n of byP.get(id)) c += wl(n); for (const [j, q] of st) if (j !== id && (q.side === s.side || !q.f.smd || !s.f.smd)) c += ov(s, q) * 12; if (!s.f.open) for (const q of holes) c += ov(s, q) * 12;
    c += 40 * (Math.max(0, x0 + .5 + a[0] - s.x) + Math.max(0, s.x + a[0] - x1 + .5) + Math.max(0, y0 + .5 + a[1] - s.y) + Math.max(0, s.y + a[1] - y1 + .5));
    if (s.conn) c += 1.5 * Math.min(s.x - x0 - a[0], x1 - s.x - a[0], s.y - y0 - a[1], y1 - s.y - a[1]); return c; };
  mv.sort((a, b) => st.get(b.id).a - st.get(a.id).a); mv.forEach(p => { const s = st.get(p.id); s.x = x0 + (x1 - x0) * (.2 + .6 * rnd()); s.y = y0 + (y1 - y0) * (.2 + .6 * rnd()); });
  const N = o.iters || Math.min(160000, 4000 * mv.length + 20000), D = Math.max(x1 - x0, y1 - y0);
  for (let i = 0; i < N; i++) {
    const f = 1 - i / N, T = 30 * f * f * f + .02, p = mv[Math.floor(rnd() * mv.length)], s = st.get(p.id), k = rnd();
    if (k < .12 && mv.length > 1) { const q = st.get(mv[Math.floor(rnd() * mv.length)].id); if (q === s) continue; const id2 = [...st].find(e => e[1] === q)[0], c0 = cost(p.id) + cost(id2), sx = s.x, sy = s.y; s.x = q.x; s.y = q.y; q.x = sx; q.y = sy; const dc = cost(p.id) + cost(id2) - c0; if (dc > 0 && rnd() > Math.exp(-dc / T)) { q.x = s.x; q.y = s.y; s.x = sx; s.y = sy; } }
    else { const c0 = cost(p.id), b = [s.x, s.y, s.r]; if (k < .3) s.r = (s.r + 90 * (1 + Math.floor(rnd() * 3))) % 360; else { const w = D * f * .5 + .3; s.x += (rnd() - .5) * w; s.y += (rnd() - .5) * w; } const dc = cost(p.id) - c0; if (dc > 0 && rnd() > Math.exp(-dc / T)) [s.x, s.y, s.r] = b; }
    if (i % 2000 === 0) yield i / N;
  }
  const sn = v => Math.round(v * 5) / 5; for (const p of mv) { const s = st.get(p.id), q = B.fps[p.id]; q.x = r4(sn(s.x)); q.y = r4(sn(s.y)); q.rot = s.r; }
};

/* ================= autorouter: grid A*, both sides, rip-up and retry ================= */
P.autoroute = function* (d, o = {}) {
  const R = d.rules, B = d.pcb, nl = P.netlist(d), LYall = P.layersOf(d), planes = new Set(B.zones.map(z => z.net + '|' + z.layer)), planeLy = new Set(B.zones.map(z => z.layer));
  const LY = LYall.filter(l => l === 'F' || l === 'B' || !planeLy.has(l)), nL = LY.length, pts = P.outlinePts(d), [bx0, by0, bx1, by1] = P.bounds(d);
  let fine = 1; for (const p of d.sch.parts) { const f = P.getFp(d, p.fp); if (f && B.fps[p.id]) for (const q of f.pads) if (!q.drill) fine = Math.min(fine, Math.min(q.w, q.h)); }
  let g = fine < .5 ? .1 : fine < .7 ? .15 : .2; while ((bx1 - bx0) * (by1 - by0) / (g * g) * nL > 3e6) g *= 1.25;
  const nx = Math.floor((bx1 - bx0) / g) + 1, ny = Math.floor((by1 - by0) / g) + 1, N = nx * ny, X = i => bx0 + i * g, Y = j => by0 + j * g;
  const eD = new Float32Array(N).fill(1e3); // distance to the edge, only near it
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = X(i), y = Y(j); if (!inPoly(x, y, pts)) eD[j * nx + i] = -1; }
  const band = R.edge + 2; for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length], i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - band - bx0) / g)), i1 = Math.min(nx - 1, Math.ceil((Math.max(a[0], b[0]) + band - bx0) / g)), j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - band - by0) / g)), j1 = Math.min(ny - 1, Math.ceil((Math.max(a[1], b[1]) + band - by0) / g)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * nx + i; if (eD[q] > 0) { const v = segPt(X(i), Y(j), a, b); if (v < eD[q]) eD[q] = v; } } }
  const T = LY.map(() => new Uint8Array(N)), V = new Uint8Array(N), hist = LY.map(() => new Float32Array(N));
  const gs = new Float32Array(N * nL), par = new Int32Array(N * nL), closed = new Uint8Array(N * nL), tgt = new Uint8Array(N * nL);
  let hk = new Float32Array(1 << 16), hv = new Int32Array(1 << 16), hn = 0;
  const push = (k, v) => { if (hn === hk.length) { const a = new Float32Array(hn * 2), b = new Int32Array(hn * 2); a.set(hk); b.set(hv); hk = a; hv = b; } let i = hn++; while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
  const pop = () => { const r = hv[0], k = hk[--hn], v = hv[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = v; return r; };
  const stamp = (arr, s, e, bit) => { const E = Math.sqrt(e * e + g * g / 2), b = grow(bbox(s), E), i0 = Math.max(0, Math.ceil((b[0] - bx0) / g)), i1 = Math.min(nx - 1, Math.floor((b[2] - bx0) / g)), j0 = Math.max(0, Math.ceil((b[1] - by0) / g)), j1 = Math.min(ny - 1, Math.floor((b[3] - by0) / g)), full = E + s.r, ss = { p: s.p, r: 0, e: s.e }; const F = Math.sqrt((s.r + e) * (s.r + e) + g * g / 2); void full; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = j * nx + i; if (arr[q] & bit) continue; if (ptDist(X(i), Y(j), ss) < F) arr[q] |= bit; } };
  const isZoneNet = n => B.zones.some(z => z.net === n);
  const vr = R.viaD / 2;

  function tryRoute(items, fills, net, src, dst, w, soft) {
    for (const t of T) t.fill(0); V.fill(0); const eT = R.edge + w / 2, eV = R.edge + vr;
    for (let q = 0; q < N; q++) { if (eD[q] < eT) for (const t of T) t[q] = 1; if (eD[q] < eV) V[q] = 1; }
    for (const it of items) {
      if (it.net === net) { if (it.hole) stamp(V, it.hole, .25 + R.viaH / 2, 1); if (it.k === 'pad' && !it.hole) stamp(V, it.shape, vr + .05, 1); continue; }
      const c = Math.max(R.clr, it.k === 'hole' ? .25 : 0), bit = soft && it.k !== 'pad' && it.k !== 'hole' && (it.t || it.v).auto ? 2 : 1;
      LY.forEach((l, k) => { if (it.layers.includes(l)) stamp(T[k], it.shape, c + w / 2, bit); }); stamp(V, it.shape, c + vr, bit); if (it.hole) stamp(V, it.hole, .45 + R.viaH / 2, bit);
    }
    gs.fill(Infinity); closed.fill(0); tgt.fill(0); hn = 0; const joint = new Map(); let tb = [nx, ny, 0, 0], nt = 0;
    const mark = (cl, isT) => {
      const put = (i, j, k, jx, jy) => { if (i < 0 || j < 0 || i >= nx || j >= ny) return; const q = j * nx + i; if (T[k][q] & 1) return; const n = k * N + q, e = Math.hypot(X(i) - jx, Y(j) - jy), key = (isT ? 't' : 's') + n, old = joint.get(key); if (old && old[2] <= e) return; joint.set(key, [jx, jy, e]);
        if (isT) { if (!tgt[n]) nt++; tgt[n] = 1; tb = [Math.min(tb[0], i), Math.min(tb[1], j), Math.max(tb[2], i), Math.max(tb[3], j)]; } else { gs[n] = e / g; par[n] = -1; } };
      for (const it of cl) LY.forEach((l, k) => {
        if (!it.layers.includes(l)) return;
        if (it.k === 'track') { const a = [it.t.x1, it.t.y1], b = [it.t.x2, it.t.y2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / g)); for (let s = 0; s <= n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, y = a[1] + (b[1] - a[1]) * s / n, i = Math.round((x - bx0) / g), j = Math.round((y - by0) / g), c = near(X(i), Y(j), a, b); put(i, j, k, c[0], c[1]); } }
        else { const i = (it.x - bx0) / g, j = (it.y - by0) / g; for (const a of [Math.floor(i), Math.ceil(i)]) for (const b of [Math.floor(j), Math.ceil(j)]) put(a, b, k, it.x, it.y); }
      });
    };
    mark(src, false); mark(dst, true);
    // a pour that belongs to the target cluster is a target too
    const ds = new Set(dst); for (const f of fills) { const k = LY.indexOf(f.layer); if (f.net !== net || k < 0) continue; for (const q of f.polys) if (q.area > 4 && q.touch.some(t => ds.has(t))) { const i0 = Math.max(0, Math.ceil((q.bb[0] - bx0) / g)), i1 = Math.min(nx - 1, Math.floor((q.bb[2] - bx0) / g)), j0 = Math.max(0, Math.ceil((q.bb[1] - by0) / g)), j1 = Math.min(ny - 1, Math.floor((q.bb[3] - by0) / g)); for (let j = j0; j <= j1; j += 2) for (let i = i0; i <= i1; i += 2) { const c = j * nx + i, n = k * N + c; if (!tgt[n] && !(T[k][c] & 1) && !(V[c] & 1) && inFill(X(i), Y(j), q)) { tgt[n] = 2; nt++; tb = [Math.min(tb[0], i), Math.min(tb[1], j), Math.max(tb[2], i), Math.max(tb[3], j)]; } } } }
    if (!nt) return null;
    const H = (i, j) => { const dx = Math.max(0, tb[0] - i, i - tb[2]), dy = Math.max(0, tb[1] - j, j - tb[3]); return dx > dy ? dx + .414 * dy : dy + .414 * dx; };
    let any = 0; for (const [key] of joint) if (key[0] === 's') { const n = +key.slice(1), q = n % N; push(gs[n] + H(q % nx, (q / nx) | 0), n); any++; } if (!any) return null;
    const via = 4 / g * .5, SP = 14; let end = -1;
    while (hn) {
      const n = pop(); if (closed[n]) continue; closed[n] = 1; if (tgt[n]) { end = n; break; }
      const k = (n / N) | 0, q = n - k * N, i = q % nx, j = (q / nx) | 0, c = gs[n], p = par[n], pd = p >= 0 && ((p / N) | 0) === k ? n - p : 0, pref = k % 2;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const r = b * nx + a, m = k * N + r; if (closed[m]) continue; const t = T[k][r]; if (t & 1) continue;
        const dv = dj * nx + di; let e = di && dj ? 1.414 : (pref ? dj === 0 : di === 0) ? 1.12 : 1; if (pd && dv !== pd) { const pi = Math.round(pd / nx), pp = pd - pi * nx, dot = pp * di + pi * dj; e += dot > 0 ? .25 : 3; } if (t & 2) e += SP + hist[k][r];
        const v = c + e; if (v < gs[m] - 1e-4) { gs[m] = v; par[m] = n; push(v + H(a, b), m); }
      }
      if (nL > 1 && !(V[q] & 1)) for (let l = 0; l < nL; l++) { if (l === k) continue; const m = l * N + q; if (closed[m] || (T[l][q] & 1)) continue; const v = c + via + (V[q] & 2 ? SP * 3 : 0); if (v < gs[m] - 1e-4) { gs[m] = v; par[m] = n; push(v + H(i, j), m); } }
    }
    if (end < 0) return null;
    const path = []; for (let n = end; n >= 0; n = par[n]) path.push(n); path.reverse();
    const tracks = [], vias = [], P2 = n => { const q = n % N; return [r4(X(q % nx)), r4(Y((q / nx) | 0)), (n / N) | 0]; }, js = joint.get('s' + path[0]), jt = joint.get('t' + end);
    let pl = path.map(P2); if (js && js[2] > 1e-3) pl.unshift([r4(js[0]), r4(js[1]), pl[0][2]]); if (jt && jt[2] > 1e-3) pl.push([r4(jt[0]), r4(jt[1]), pl[pl.length - 1][2]]);
    let s = pl[0]; for (let i = 1; i < pl.length; i++) { const a = pl[i - 1], b = pl[i]; if (b[2] !== a[2]) { if (s !== a) tracks.push([s, a]); vias.push([a[0], a[1]]); s = b; continue; } const n = pl[i + 1]; if (!n || n[2] !== b[2] || Math.abs((b[0] - a[0]) * (n[1] - b[1]) - (b[1] - a[1]) * (n[0] - b[0])) > 1e-7 || (b[0] - a[0]) * (n[0] - b[0]) + (b[1] - a[1]) * (n[1] - b[1]) < 0) { tracks.push([s, b]); s = b; } }
    if (tgt[end] === 2) vias.length || path.length < 2 ? 0 : 0;
    if (soft) for (const n of path) { const k = (n / N) | 0, q = n % N; if (T[k][q] & 2) hist[k][q] += 6; }
    return { tracks: tracks.filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1]), vias };
  }

  const dead = new Map(); let run = 1 + Math.max(0, ...B.tracks.map(t => t.auto || 0), ...B.vias.map(v => v.auto || 0)), step = 0, best = null, start = 0;
  let items = P.collect(d, nl), fills = P.pour(d, items), cn = P.connect(d, items, fills); start = cn.rats.length; const budget = o.budget || start * 10 + 40;
  const order = r => (isZoneNet(r.net) ? 1e6 : 0) + r.len + (dead.get(r.net) || 0) * 25;
  while (step < budget) {
    const rats = cn.rats.filter(r => (!o.net || r.net === o.net) && (dead.get(r.net) || 0) < 14);
    const left = cn.rats.length; if (!best || left < best.left) best = { left, tracks: B.tracks.map(t => ({ ...t })), vias: B.vias.map(t => ({ ...t })) };
    if (!rats.length) break; rats.sort((a, b) => order(a) - order(b)); const r = rats[0]; step++;
    yield { done: start - left, total: start, left, net: r.net };
    const padsW = [...r.a, ...r.b].filter(i => i.k === 'pad' && !i.hole).map(i => i.w), W0 = R.netW[r.net] || R.track, W = Math.max(R.minTrack, r4(Math.min(W0, ...padsW)));
    const all = cn.clusters.get(r.net), dst = all.filter(c => c !== r.a).flat(); let res = null, w = W;
    for (const soft of [0, 1]) { for (const ww of [...new Set([W, Math.max(R.minTrack, Math.min(W, R.track)), R.minTrack])]) { w = ww; res = tryRoute(items, fills, r.net, r.a, dst, ww, soft) || tryRoute(items, fills, r.net, dst, r.a, ww, soft); if (res) break; } if (res) break; }
    if (!res) { dead.set(r.net, (dead.get(r.net) || 0) + 7); continue; }
    const id = run++, nt = res.tracks.map(([a, b]) => ({ id: P.id(d, 't'), x1: a[0], y1: a[1], x2: b[0], y2: b[1], w, layer: LY[a[2]], net: r.net, auto: id })), nv = res.vias.map(v => ({ id: P.id(d, 'v'), x: v[0], y: v[1], d: R.viaD, h: R.viaH, net: r.net, auto: id }));
    // rip whatever the new path collides with
    const hash = P.hashItems(items), rip = new Set(); for (const c of [...nt.map(t => ({ k: 'track', net: r.net, layers: [t.layer], shape: seg(t.x1, t.y1, t.x2, t.y2, t.w) })), ...nv.map(v => ({ k: 'via', net: r.net, layers: LYall, shape: circle(v.x, v.y, v.d / 2) }))]) for (const h of P.clearHits(d, c, hash)) { const t = h.o.t || h.o.v; if (t && t.auto) rip.add(t.auto); }
    for (const v of nv) for (const i of items) if (i.k === 'via' && i.v.auto && i.net !== r.net && Math.hypot(i.x - v.x, i.y - v.y) - R.viaH < .25) rip.add(i.v.auto);
    if (rip.size) { const c = (dead.get(r.net) || 0) + 1; dead.set(r.net, c); for (const n of new Set([...B.tracks, ...B.vias].filter(t => rip.has(t.auto)).map(t => t.net))) dead.set(n, (dead.get(n) || 0) + .5); B.tracks = B.tracks.filter(t => !rip.has(t.auto)); B.vias = B.vias.filter(t => !rip.has(t.auto)); }
    B.tracks.push(...nt); B.vias.push(...nv);
    items = P.collect(d, nl); if (B.zones.length && isZoneNet(cn.rats.length > 1 ? (rats[1] || r).net : r.net) || !cn.rats.some(q => !isZoneNet(q.net) && q !== r)) fills = P.pour(d, items); else fills = P.connect ? fills.map(f => ({ ...f, polys: f.polys.map(q => ({ ...q, touch: items.filter(i => i.net === f.net && i.layers.includes(f.layer) && touchPoly(i, q)) })) })) : fills;
    cn = P.connect(d, items, fills);
  }
  items = P.collect(d, nl); fills = P.pour(d, items); cn = P.connect(d, items, fills);
  if (best && best.left < cn.rats.length) { B.tracks = best.tracks; B.vias = best.vias; }
  return { left: P.analyse(d, nl).rats.length, total: start };
};
P.ripAuto = d => { d.pcb.tracks = d.pcb.tracks.filter(t => !t.auto); d.pcb.vias = d.pcb.vias.filter(t => !t.auto); };
P.netLength = (d, n) => d.pcb.tracks.reduce((s, t) => t.net === n ? s + Math.hypot(t.x2 - t.x1, t.y2 - t.y1) : s, 0);
})(typeof globalThis !== 'undefined' ? globalThis : window);

/* Viaduct – manufacturing output: Gerber X2, Excellon drills, BOM, placement, netlist, ZIP, PDF. No DOM. */
(function (G) {
'use strict';
const P = G.PCB, r4 = P.r4;
const enc = s => new TextEncoder().encode(s);

/* join holes to the outer ring with zero-width cuts, so a region is one contour */
function fracture(poly) {
  let ring = poly.outer.slice(); const holes = poly.holes.map(h => { let m = 0; h.forEach((p, i) => { if (p[0] > h[m][0]) m = i; }); return { h, m, x: h[m][0] }; }).sort((a, b) => b.x - a.x);
  for (const { h, m } of holes) {
    const [hx, hy] = h[m]; let bi = -1, bx = Infinity;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; if ((a[1] > hy) === (b[1] > hy)) continue; const x = a[0] + (hy - a[1]) * (b[0] - a[0]) / (b[1] - a[1]); if (x >= hx - 1e-9 && x < bx) { bx = x; bi = i; } }
    if (bi < 0) continue; const c = [bx, hy];
    ring = [...ring.slice(0, bi + 1), c, ...h.slice(m), ...h.slice(0, m), h[m].slice(), c.slice(), ...ring.slice(bi + 1)];
  }
  return ring;
}
P.fracture = fracture;

class Gerber {
  constructor(d, fn, pol) { const b = P.bounds(d); this.ox = b[0]; this.oy = b[3]; this.ap = new Map(); this.defs = []; this.body = []; this.cur = 0; this.d = 10; this.mac = 0; this.head = ['G04 Viaduct PCB*', '%TF.GenerationSoftware,Viaduct,Viaduct,1.0*%', `%TF.FileFunction,${fn}*%`, `%TF.FilePolarity,${pol || 'Positive'}*%`, '%FSLAX46Y46*%', '%MOMM*%']; }
  xy(x, y) { return `X${Math.round((x - this.ox) * 1e6)}Y${Math.round((this.oy - y) * 1e6)}`; }
  aper(key, def) { let n = this.ap.get(key); if (!n) { n = this.d++; this.ap.set(key, n); this.defs.push(def(n)); } if (this.cur !== n) { this.body.push(`D${n}*`); this.cur = n; } }
  line(pts, w) { this.aper('C' + w.toFixed(4), n => `%ADD${n}C,${w.toFixed(4)}*%`); if (pts.length === 1 || (pts.length === 2 && pts[0][0] === pts[1][0] && pts[0][1] === pts[1][1])) { this.body.push(this.xy(...pts[0]) + 'D03*'); return; } pts.forEach((p, i) => this.body.push(this.xy(p[0], p[1]) + (i ? 'D01*' : 'D02*'))); }
  flash(s, e = 0) { // any hull shape, grown by e
    const r = s.r + e, xs = s.p.map(p => p[0]), ys = s.p.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, f = v => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(6);
    if (s.p.length === 1) this.aper('C' + (2 * r).toFixed(4), n => `%ADD${n}C,${(2 * r).toFixed(4)}*%`);
    else {
      const q = s.p.map(p => [p[0] - cx, -(p[1] - cy)]), ax = q.length === 4 && q.every(p => Math.abs(Math.abs(p[0]) - Math.abs(q[0][0])) < 1e-6 && Math.abs(Math.abs(p[1]) - Math.abs(q[0][1])) < 1e-6);
      if (ax && r < 1e-6) { const w = (Math.abs(q[0][0]) * 2).toFixed(4), h = (Math.abs(q[0][1]) * 2).toFixed(4); this.aper(`R${w}x${h}`, n => `%ADD${n}R,${w}X${h}*%`); }
      else { const key = 'M' + f(r) + q.map(p => f(p[0]) + ',' + f(p[1])).sort().join(';'); this.aper(key, n => { const m = 'VM' + (++this.mac), v = P.shapePath({ p: q, r }, 0, 9), o = [`4,1,${v.length},${[...v, v[0]].map(p => f(p[0]) + ',' + f(p[1])).join(',\n')},0*`]; return `%AM${m}*\n${o.join('\n')}%\n%ADD${n}${m}*%`; }); }
    }
    this.body.push(this.xy(cx, cy) + 'D03*');
  }
  region(ring) { this.body.push('G36*'); ring.forEach((p, i) => this.body.push(this.xy(p[0], p[1]) + (i ? 'D01*' : 'D02*'))); this.body.push(this.xy(...ring[0]) + 'D01*', 'G37*'); }
  end() { return [...this.head, ...this.defs, 'G01*', '%LPD*%', ...this.body, 'M02*', ''].join('\n'); }
}
const FILES = { F: ['F_Cu.gtl', 'Top'], I1: ['In1_Cu.g2', 'Inr'], I2: ['In2_Cu.g3', 'Inr'], B: ['B_Cu.gbl', 'Bot'] };

/* solder paste for large pads is split into panes so parts do not float */
function pasteShapes(it) {
  const q = it.pad; if (q.w < 2.2 || q.h < 2.2 || q.drill) return [[it.shape, 0]];
  return null;
}
P.fab = function (d, A = P.analyse(d)) {
  const out = {}, LY = P.layersOf(d), base = P.fileBase(d), { items, fills } = A, silk = P.silk(d, items);
  LY.forEach((l, i) => {
    const g = new Gerber(d, `Copper,L${i + 1},${FILES[l][1]}`);
    for (const f of fills) if (f.layer === l) for (const q of f.polys) g.region(fracture(q));
    for (const it of items) { if (!it.layers.includes(l)) continue; if (it.k === 'track') g.line([[it.t.x1, it.t.y1], [it.t.x2, it.t.y2]], it.t.w); else if (it.k !== 'hole') g.flash(it.shape); }
    out[`${base}-${FILES[l][0]}`] = g.end();
  });
  for (const [s, n] of [['F', 'Top'], ['B', 'Bot']]) {
    const m = new Gerber(d, `Soldermask,${n}`, 'Negative'), p = new Gerber(d, `Paste,${n}`), k = new Gerber(d, `Legend,${n}`);
    for (const it of items) {
      if (it.k === 'hole') { m.flash(it.shape, .05); continue; } if (it.k !== 'pad' || !it.layers.includes(s)) continue; m.flash(it.shape, .05);
      if (it.pad.drill) continue; const ps = pasteShapes(it);
      if (ps) p.flash(it.shape); else { const st = d.pcb.fps[it.id], nx = Math.max(2, Math.round(it.pad.w / 1.3)), ny = Math.max(2, Math.round(it.pad.h / 1.3)), cw = it.pad.w / nx, ch = it.pad.h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const t = P.rotp((i + .5) * cw - it.pad.w / 2, (j + .5) * ch - it.pad.h / 2, it.pad.rot || 0); p.flash(P.placeShape(st, P.padShape({ x: it.pad.x + t[0], y: it.pad.y + t[1], w: cw * .78, h: ch * .78, rot: it.pad.rot, shape: 'r' }))); } }
    }
    for (const l of silk.lines) if (l.side === s) k.line(l.pts, l.w);
    out[`${base}-${s}_Mask.${s === 'F' ? 'gts' : 'gbs'}`] = m.end(); out[`${base}-${s}_Paste.${s === 'F' ? 'gtp' : 'gbp'}`] = p.end(); out[`${base}-${s}_Silkscreen.${s === 'F' ? 'gto' : 'gbo'}`] = k.end();
  }
  const e = new Gerber(d, 'Profile,NP'), pts = P.outlinePts(d); e.line([...pts, pts[0]], .1); out[`${base}-Edge_Cuts.gm1`] = e.end();
  const drill = np => {
    const tools = new Map(), b = P.bounds(d), xy = (x, y) => `X${(x - b[0]).toFixed(3)}Y${(b[3] - y).toFixed(3)}`;
    for (const it of items) if (it.hole && !!it.npth === np) { const D = (it.hole.r * 2).toFixed(3); (tools.get(D) || tools.set(D, []).get(D)).push(it.hole); }
    const t = [...tools].sort((a, b) => a[0] - b[0]), o = ['M48', '; Viaduct PCB', `; #@! TF.FileFunction,${np ? 'NonPlated' : 'Plated'},1,${LY.length},${np ? 'NPTH' : 'PTH'}`, 'FMAT,2', 'METRIC'];
    t.forEach(([D], i) => o.push(`T${i + 1}C${D}`)); o.push('%', 'G90', 'G05');
    t.forEach(([, hs], i) => { o.push(`T${i + 1}`); for (const h of hs) o.push(h.p.length === 2 ? xy(...h.p[0]) + 'G85' + xy(...h.p[1]) : xy(...h.p[0])); });
    o.push('M30', ''); return { txt: o.join('\n'), n: t.length };
  };
  const pth = drill(false), np = drill(true); out[`${base}-PTH.drl`] = pth.txt; if (np.n) out[`${base}-NPTH.drl`] = np.txt;
  return out;
};
P.fileBase = d => (d.name || 'board').normalize('NFKD').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'board';

const csv = rows => rows.map(r => r.map(v => { v = String(v ?? ''); if (/^[=@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n') + '\r\n';
P.bomRows = d => { const m = new Map(); for (const p of d.sch.parts) { if (p.dnp || /^TP-/.test(p.fp)) continue; const k = [p.val, p.fp, p.lcsc || '', p.mpn || ''].join('|'); (m.get(k) || m.set(k, []).get(k)).push(p); } return [...m.values()].map(a => { a.sort((x, y) => P.natural(x.ref, y.ref)); return { val: a[0].val, refs: a.map(p => p.ref), fp: a[0].fp, lcsc: a[0].lcsc || '', mpn: a[0].mpn || '', desc: P.getPart(d, a[0].k).name, qty: a.length }; }).sort((a, b) => P.natural(a.refs[0], b.refs[0])); };
P.bom = d => csv([['Comment', 'Designator', 'Footprint', 'LCSC Part #', 'Manufacturer Part', 'Description', 'Quantity'], ...P.bomRows(d).map(r => [r.val, r.refs.join(','), r.fp, r.lcsc, r.mpn, r.desc, r.qty])]);
P.placement = function (d) {
  const b = P.bounds(d), rows = [['Designator', 'Mid X', 'Mid Y', 'Layer', 'Rotation', 'Val', 'Package']];
  for (const p of [...d.sch.parts].sort((x, y) => P.natural(x.ref, y.ref))) { const s = d.pcb.fps[p.id]; if (!s || p.dnp || /^TP-/.test(p.fp)) continue; rows.push([p.ref, (s.x - b[0]).toFixed(4) + 'mm', (b[3] - s.y).toFixed(4) + 'mm', s.side === 'B' ? 'Bottom' : 'Top', (((s.rot || 0) + (+p.rotOff || 0)) % 360 + 360) % 360, p.val, p.fp]); }
  return csv(rows);
};
P.netText = (d, nl = P.netlist(d)) => [...nl.nets.values()].filter(n => n.pins.length > 1).sort((a, b) => P.natural(a.name, b.name)).map(n => `${n.name}: ${n.pins.map(q => q.part.ref + '-' + q.pin.n).sort(P.natural).join(' ')}`).join('\n') + '\n';

/* ---------- ZIP (stored) ---------- */
const CT = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CT[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
P.zip = function (files) {
  const parts = [], cen = []; let off = 0; const dt = new Date(), T = dt.getHours() << 11 | dt.getMinutes() << 5 | dt.getSeconds() >> 1, D = (dt.getFullYear() - 1980) << 9 | (dt.getMonth() + 1) << 5 | dt.getDate(); let n = 0;
  for (const name in files) {
    const nb = enc(name), b = typeof files[name] === 'string' ? enc(files[name]) : files[name], c = crc(b), h = new DataView(new ArrayBuffer(30)), e = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true); [[4, 20], [6, 0x800], [8, 0], [10, T], [12, D]].forEach(([o, v]) => h.setUint16(o, v, true)); h.setUint32(14, c, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, nb.length, true);
    e.setUint32(0, 0x02014b50, true); [[4, 20], [6, 20], [8, 0x800], [10, 0], [12, T], [14, D]].forEach(([o, v]) => e.setUint16(o, v, true)); e.setUint32(16, c, true); e.setUint32(20, b.length, true); e.setUint32(24, b.length, true); e.setUint16(28, nb.length, true); e.setUint32(42, off, true);
    parts.push(new Uint8Array(h.buffer), nb, b); cen.push(new Uint8Array(e.buffer), nb); off += 30 + nb.length + b.length; n++;
  }
  const cl = cen.reduce((s, a) => s + a.length, 0), z = new DataView(new ArrayBuffer(22)); z.setUint32(0, 0x06054b50, true); z.setUint16(8, n, true); z.setUint16(10, n, true); z.setUint32(12, cl, true); z.setUint32(16, off, true);
  const all = [...parts, ...cen, new Uint8Array(z.buffer)], o = new Uint8Array(all.reduce((s, a) => s + a.length, 0)); let q = 0; for (const a of all) { o.set(a, q); q += a.length; } return o;
};
/* ---------- PDF from JPEG pages: [{jpg:Uint8Array,pw,ph (px),w,h (pt)}] ---------- */
P.pdf = function (pages) {
  const ch = []; let len = 0; const off = []; const w = b => { b = typeof b === 'string' ? enc(b) : b; ch.push(b); len += b.length; }, obj = (n, f) => { off[n] = len; w(`${n} 0 obj\n`); f(); w('\nendobj\n'); };
  w('%PDF-1.4\n%\u00e2\u00e3\n'); const N = pages.length; obj(1, () => w('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => w(`<</Type/Pages/Count ${N}/Kids[${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}]>>`));
  pages.forEach((p, i) => { const a = 3 + i * 3, s = `q ${p.w} 0 0 ${p.h} 0 0 cm /I Do Q`; obj(a, () => w(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${p.w} ${p.h}]/Resources<</XObject<</I ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`)); obj(a + 1, () => { w(`<</Type/XObject/Subtype/Image/Width ${p.pw}/Height ${p.ph}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpg.length}>>\nstream\n`); w(p.jpg); w('\nendstream'); }); obj(a + 2, () => w(`<</Length ${s.length}>>\nstream\n${s}\nendstream`)); });
  const x = len, n = 3 + N * 3; w(`xref\n0 ${n}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${n}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  const o = new Uint8Array(len); let q = 0; for (const a of ch) { o.set(a, q); q += a.length; } return o;
};
})(typeof globalThis !== 'undefined' ? globalThis : window);

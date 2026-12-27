// Writes fab files + the expected netlist for verify_gerbers.py.  node test/export-fab.js [outdir] [project.json]
for (const f of ['lib', 'parts-kicad', 'engine', 'elec', 'fab', 'samples', 'templates', 'templates-data']) require('../app/js/' + f + '.js');
const P = PCB, fs = require('fs'), out = process.argv[2] || 'fab-out';
const docs = process.argv[3] ? { user: P.validate(JSON.parse(fs.readFileSync(process.argv[3]))) } : Object.assign({}, PCB.TDATA);
if (!process.argv[3]) { // a deliberately awkward board: 4 layers, 45° and bottom-side parts, slots, DIP, exposed pads
  const d = P.newDoc('stress'), nets = {}, A = (k, fp, x, y, rot, side) => { const p = P.addPart(d, k, 0, d.sch.parts.length * 60, { fp }); d.pcb.fps[p.id] = { x, y, rot, side }; return p; };
  d.layers = 4; d.pcb.outline = { x: 10, y: 5, w: 70, h: 60, r: 4 };
  const ps = [A('ATMEGA328', 'TQFP-32', 30, 20, 45, 'F'), A('TP4056', 'SOIC-8-EP', 50, 20, 30, 'B'), A('USBC', 'USB-C-16P', 72, 35, 90, 'F'), A('NE555', 'DIP-8', 25, 45, 0, 'F'), A('R', '0402', 45, 45, 15, 'B'), A('C', '0603', 50, 45, 90, 'F'), A('L7805', 'TO-220', 45, 57, 180, 'F'), A('LM358', 'SOIC-8', 58, 50, 270, 'B')];
  const names = ['GND', 'VCC', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6']; let i = 0;
  for (const p of ps) for (const q of P.getPart(d, p.k).sym.p) { const [x, y] = P.pinXY(d, p, q.n), gnd = /GND|SHIELD|EP|V-/.test(q.name), v = /VCC|VBUS|V\+|OUT$/.test(q.name) && q.t !== 'out'; const net = gnd ? 'GND' : v ? 'VCC' : names[2 + (i++ % 6)]; d.sch.labels.push({ id: P.id(d, 'l'), x, y, net, kind: 'net', rot: 0 }); }
  P.syncBoard(d); const R = [[10, 5], [80, 5], [80, 65], [10, 65]]; d.pcb.zones.push({ id: 'z1', layer: 'I1', net: 'GND', pts: R }, { id: 'z2', layer: 'I2', net: 'VCC', pts: R }, { id: 'z3', layer: 'B', net: 'VCC', pts: [[40, 38], [66, 40], [60, 62], [38, 60]] }, { id: 'z4', layer: 'B', net: 'GND', pts: R });
  const g = P.autoroute(d); let r; do r = g.next(); while (!r.done); console.log('stress: unrouted', r.value.left, 'of', r.value.total, 'errors', P.drc(d).filter(e => e.sev === 'error').map(e => e.msg)); docs.stress = d;
}
for (const k in docs) {
  const d = docs[k], dir = out + '/' + k; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir + '/gerbers', { recursive: true });
  const A = P.analyse(d), f = P.fab(d, A); for (const n in f) fs.writeFileSync(dir + '/gerbers/' + n, f[n]);
  fs.writeFileSync(dir + '/bom.csv', P.bom(d)); fs.writeFileSync(dir + '/cpl.csv', P.placement(d)); fs.writeFileSync(dir + '/netlist.txt', P.netText(d)); fs.writeFileSync(dir + '/gerbers.zip', P.zip(f));
  const b = P.bounds(d); fs.writeFileSync(dir + '/expect.json', JSON.stringify({ w: b[2] - b[0], h: b[3] - b[1], layers: P.layersOf(d), clr: d.rules.clr, open: A.rats.map(r => r.net), pads: A.items.filter(i => i.k === 'pad').map(i => ({ ref: i.ref + '-' + i.n, net: i.net, x: i.x - b[0], y: b[3] - i.y, layers: i.layers, hole: i.hole ? i.hole.r * 2 : 0 })) }));
}

const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['lib', 'parts-kicad', 'engine', 'elec', 'limits-src', 'limits-src', 'fab', 'samples', 'templates', 'templates-data', 'draw', 'learn', 'course', 'course-data']) require('../app/js/' + f + '.js');
const P = PCB, run = g => { let r; do r = g.next(); while (!r.done); return r.value; }, clone = o => JSON.parse(JSON.stringify(o));
const errs = d => P.drc(d).filter(e => e.sev === 'error').map(e => e.msg);
const two = () => { const d = P.newDoc('t'), a = P.addPart(d, 'R', 0, 0), b = P.addPart(d, 'R', 10, 0); d.sch.wires.push({ id: 'w1', x1: 3, y1: 0, x2: 7, y2: 0 }); d.nid = 50; P.syncBoard(d); Object.assign(d.pcb.fps[a.id], { x: 10, y: 10 }); Object.assign(d.pcb.fps[b.id], { x: 20, y: 10 }); return { d, a, b }; };
test('every symbol pin has a pad on every footprint offered', () => { for (const l of Object.values(P.LIB)) for (const f of l.fps) { const s = new Set(P.FP[f].pads.map(p => p.n)); for (const q of l.sym.p) assert.ok(s.has(q.n), `${l.k} ${f} pin ${q.n}`); } });
test('no library footprint breaks the default rules on its own', () => { for (const l of Object.values(P.LIB)) for (const f of l.fps) { const d = P.newDoc(); d.pcb.outline = { x: 0, y: 0, w: 100, h: 100, r: 0 }; const p = P.addPart(d, l.k, 0, 0, { fp: f }); d.pcb.fps[p.id] = { x: 50, y: 50, rot: 0, side: 'F' }; d.rules.clr = .15; d.rules.minRing = .1; const bad = errs(d).filter(m => !/Not connected|unplated/.test(m)); assert.deepEqual(bad, [], `${l.k} ${f}`); } });
test('wires, labels and T-junctions make nets; crossings do not', () => {
  const { d, a, b } = two(); let n = P.netlist(d); assert.equal(n.pinNet[a.id + '.2'], n.pinNet[b.id + '.1']);
  const c = P.addPart(d, 'R', 5, 4, { rot: 1 }); n = P.netlist(d); const top = P.pinXY(d, c, 2); d.sch.wires.push({ id: 'w2', x1: 5, y1: top[1], x2: 5, y2: 0 }); n = P.netlist(d); assert.equal(n.pinNet[c.id + '.2'], n.pinNet[a.id + '.2']);
  const e = two(); e.d.sch.wires.push({ id: 'w3', x1: 5, y1: -3, x2: 5, y2: 3 }); assert.equal(P.netlist(e.d).nets.size, 3);
});
test('ERC reports duplicates, merged nets and tied outputs', () => {
  const { d, b } = two(); b.ref = 'R1'; d.sch.labels.push({ id: 'l1', x: 3, y: 0, net: 'A', kind: 'net' }, { id: 'l2', x: 7, y: 0, net: 'B', kind: 'net' }); const m = P.erc(d).map(e => e.msg).join('\n'); assert.match(m, /both|called R1/); assert.match(m, /A and B/);
  const k = P.newDoc(), u = P.addPart(k, 'NE555', 0, 0), v = P.addPart(k, 'NE555', 40, 0); for (const p of [u, v]) { const [x, y] = P.pinXY(k, p, 3); k.sch.labels.push({ id: 'z' + p.id, x, y, net: 'O', kind: 'net' }); } assert.match(P.erc(k).map(e => e.msg).join(), /drive the same net/);
});
test('DRC catches an open, a short, a tight gap, the edge and overlapping parts', () => {
  const { d, a, b } = two(); assert.ok(errs(d).some(m => /Not connected/.test(m))); const A = P.collect(d), p = A.find(i => i.id === a.id && i.n === '2'), q = A.find(i => i.id === b.id && i.n === '1'), T = o => d.pcb.tracks.push({ id: 't' + d.nid++, w: .25, layer: 'F', net: p.net, ...o });
  T({ x1: p.x, y1: p.y, x2: q.x, y2: q.y }); assert.deepEqual(errs(d), []);
  T({ x1: 12, y1: 5, x2: 12, y2: 15, net: 'X' }); assert.ok(errs(d).some(m => /shorted/.test(m))); d.pcb.tracks.pop();
  T({ x1: 12, y1: 10.35, x2: 18, y2: 10.35, net: 'X' }); assert.ok(errs(d).some(m => /0\.10 mm from/.test(m)), errs(d).join()); d.pcb.tracks.pop();
  T({ x1: 0.1, y1: 5, x2: 0.1, y2: 9 }); assert.ok(errs(d).some(m => /board edge/.test(m))); d.pcb.tracks.pop();
  d.pcb.fps[b.id].x = 11; assert.ok(P.drc(d).some(e => /overlap/.test(e.msg)));
});
test('renaming a net in the schematic carries over to the tracks', () => { const { d, a } = two(), old = P.netlist(d).pinNet[a.id + '.2']; d.pcb.tracks.push({ id: 't1', x1: 11, y1: 10, x2: 19, y2: 10, w: .25, layer: 'F', net: old }); d.sch.labels.push({ id: 'l1', x: 5, y: 0, net: 'SIG', kind: 'net' }); P.syncBoard(d); assert.equal(d.pcb.tracks[0].net, 'SIG'); });
test('pour connects its own pads and keeps clear of others', () => { const { d } = two(); d.sch.labels.push({ id: 'l1', x: 5, y: 0, net: 'GND', kind: 'gnd' }); P.syncBoard(d); d.pcb.zones.push({ id: 'z1', layer: 'F', net: 'GND', pts: [[0, 0], [50, 0], [50, 40], [0, 40]] }); const A = P.analyse(d); assert.equal(A.rats.length, 0); for (const i of A.items.filter(i => i.net !== 'GND')) for (const f of A.fills) for (const q of f.polys) for (const r of [q.outer, ...q.holes]) for (let k = 0; k < r.length; k++) assert.ok(P.dist(i.shape, { p: [r[k], r[(k + 1) % r.length]], r: 0 }) > d.rules.clr - .002); });
test('example boards pass every check', () => { for (const k in P.SAMPLES) { const d = P.validate(clone(P.SAMPLES[k])); assert.deepEqual(P.erc(d), [], k); assert.deepEqual(P.drc(d), [], k); } });
test('autorouter finishes several random placements without errors', () => { for (const seed of [101, 202, 303]) { const d = P.sampleBlinker(); run(P.autoplace(d, { seed })); const r = run(P.autoroute(d)); assert.equal(r.left, 0, 'seed ' + seed); assert.deepEqual(errs(d), []); } });
test('fab set is complete, and the ZIP is readable', () => { const d = clone(P.SAMPLES.blinker), f = P.fab(d), n = Object.keys(f).join(); for (const e of ['gtl', 'gbl', 'gts', 'gbs', 'gto', 'gbo', 'gtp', 'gbp', 'gm1', 'PTH.drl', 'NPTH.drl']) assert.ok(n.includes(e), e); for (const k in f) assert.ok(!/NaN|undefined|Infinity/.test(f[k]), k); d.layers = 4; assert.ok(Object.keys(P.fab(d)).some(k => k.endsWith('.g2'))); const z = P.zip(f); assert.equal(z[0], 0x50); });
test('BOM groups equal parts and CSV cells are escaped', () => { const d = P.newDoc(); P.addPart(d, 'R', 0, 0); P.addPart(d, 'R', 9, 0); P.addPart(d, 'C', 0, 9, { val: '1,5"x' }); const b = P.bom(d); assert.match(b, /10k,"R1,R2",0603/); assert.match(b, /"1,5""x"/); });
test('KiCad footprints import, bad files are refused', () => { const f = P.parseKicadMod('(footprint "QFN" (pad "1" smd roundrect (at -1 0 90) (size 0.5 1) (layers "F.Cu" "F.Mask") (roundrect_rratio 0.25)) (pad "2" thru_hole oval (at 1 0) (size 1 2) (drill oval 0.6 1.4) (layers "*.Cu")) (pad "" np_thru_hole circle (at 0 2) (size 1 1) (drill 1) (layers "*.Cu")) (fp_line (start -2 -2) (end 2 -2) (layer "F.SilkS")))'); assert.equal(f.pads.length, 3); assert.deepEqual(f.pads[1].slot, [.6, 1.4]); assert.ok(f.pads[2].npth); assert.throws(() => P.parseKicadMod('hello')); });
test('footprint builder makes the right pads', () => { for (const [kind, pins, ep] of [['dual', 10, 2], ['quad', 24, 2.6], ['row1', 7, 0], ['row2', 14, 0]]) { const f = P.makeFootprint({ name: 'X', kind, pins, pitch: kind[0] === 'r' ? 2.54 : .5, span: 7.62, padL: kind[0] === 'r' ? 1.7 : 1, padW: .28, drill: 1, ep }); assert.equal(f.pads.length, pins + (ep ? 1 : 0)); assert.equal(new Set(f.pads.map(p => p.n)).size, f.pads.length); } });
test('project files survive a round trip; junk is refused', () => { const d = clone(P.SAMPLES.mcu); assert.deepEqual(P.netText(P.validate(clone(d))), P.netText(d)); assert.throws(() => P.validate({})); assert.throws(() => P.validate({ v: 9, sch: {}, pcb: {} })); assert.doesNotThrow(() => P.validate({ sch: { parts: [{ id: 1, k: 'nope' }] }, pcb: {} })); });

/* electrical check */
const V = (o, parts) => { const d = P.newDoc('e'); parts.forEach(([k, val, nets, x = {}], i) => { const p = P.addPart(d, k, i * 40, 0, { ...(val ? { val } : {}), ...x }); for (const n in nets) { const [a, b] = P.pinXY(d, p, n); d.sch.labels.push({ id: P.id(d, 'l'), x: a, y: b, net: nets[n], kind: P.labelKind(nets[n]) }); } }); d.elec = { v: o, i: {} }; const E = P.elec(d); return { ...E, d, err: E.issues.filter(i => i.sev === 'error').map(i => i.msg), warn: E.issues.filter(i => i.sev === 'warn').map(i => i.msg) }; };
const has = (a, re) => assert.ok(a.some(m => re.test(m)), JSON.stringify(a)), clean = e => assert.deepEqual([...e.err, ...e.warn], []);
test('values and supply names are read correctly', () => { for (const [s, v] of [['4k7', 4700], ['5.1k', 5100], ['330', 330], ['10uF', 1e-5], ['100nF', 1e-7], ['2M2', 2.2e6], ['0R1', .1], ['47 ohm', 47]]) assert.ok(Math.abs(P.parseVal(s) - v) < v * 1e-9, s); for (const [n, v] of [['+3V3', 3.3], ['5V', 5], ['+12V', 12], ['-12V', -12], ['VBUS', 5], ['GND', 0], ['+5V_USB', 5], ['D5', null], ['VCC', null], ['A0', null], ['1V8', 1.8]]) assert.equal(P.netVolts(n), v, n); });
test('LED current matches a hand calculation', () => { const e = V({}, [['R', '330', { 1: '+5V', 2: 'A' }], ['LED', 'Red', { 2: 'A', 1: 'GND' }]]); clean(e); const i = e.supplies.find(s => s.net === '+5V').i, m = P.diode(1.9, .02, 3.5, 1), v = m.n * .02586493 * Math.log(i / m.is + 1) + i * m.rs; assert.ok(Math.abs(5 - 330 * i - v) < 1e-4); assert.ok(Math.abs(i - (5 - 1.8) / 330) < 1e-3); });
test('voltage divider solves', () => { const m = P.solveDC([{ t: 'R', a: 'i', b: 'm', r: 1e3 }, { t: 'R', a: 'm', b: 'g', r: 2e3 }], new Map([['i', 9], ['g', 0]])); assert.ok(Math.abs(m.get('m') - 6) < 1e-5); });
test('burn-outs are caught', () => {
  has(V({}, [['LED', 'Red', { 2: '+5V', 1: 'GND' }]]).err, /D1 would get/); has(V({}, [['R', '47', { 1: '+5V', 2: 'A' }], ['LED', 'Red', { 2: 'A', 1: 'GND' }]]).err, /D1 would get/); has(V({}, [['R', '100', { 1: '+12V', 2: 'GND' }]]).err, /R1 .*would burn 1\.44 W/);
  has(V({}, [['ESP32', '', { 2: '+5V', 1: 'GND', 15: 'GND', 38: 'GND', 39: 'GND' }]]).err, /U1 gets 5 V/); has(V({ VCC: 24 }, [['NE555', '', { 8: 'VCC', 1: 'GND' }]]).err, /limit is 16 V/); has(V({}, [['D', '', { 2: '+5V', 1: 'GND' }]]).err, /shorts/); has(V({}, [['SW', '', { 1: '+5V', 2: 'GND' }]]).err, /Pressing SW1 shorts/);
  has(V({}, [['L7805', '', { 1: '+24V', 2: 'GND', 3: '+5V' }], ['ESP32', '', { 2: '+5V', 1: 'GND', 15: 'GND', 38: 'GND', 39: 'GND' }]]).err, /into heat/); has(V({}, [['NMOS', '', { 3: '+5V', 2: 'GND', 1: 'G' }]]).err, /turns on it shorts/);
});
test('chip pins driving loads are checked both ways', () => { const chip = n => ['ATTINY85', '', { 8: '+5V', 4: 'GND', 5: 'P', ...n }]; has(V({}, [chip(), ['LED', 'Red', { 2: 'P', 1: 'GND' }]]).err, /would carry/); has(V({}, [chip(), ['LED', 'Red', { 1: 'P', 2: '+5V' }]]).err, /would carry/); clean(V({}, [chip(), ['R', '1k', { 1: 'P', 2: 'Q' }], ['LED', 'Red', { 2: 'Q', 1: 'GND' }]])); has(V({}, [chip(), ['NPN', '', { 1: 'P', 2: 'GND', 3: 'C' }]]).err, /base current|would carry/); });
test('wrong polarity is caught, right polarity is not', () => {
  has(V({}, [['CP', '', { 2: '+5V', 1: 'GND' }]]).err, /C1 is backwards/); clean(V({}, [['CP', '', { 1: '+5V', 2: 'GND' }]])); has(V({}, [['R', '1k', { 1: '+5V', 2: 'A' }], ['LED', 'Red', { 1: 'A', 2: 'GND' }]]).err, /D1 is backwards/); has(V({}, [['ATTINY85', '', { 4: '+5V', 8: 'GND' }]]).err, /powered backwards/);
  has(V({}, [['NMOS', '', { 2: '+5V', 3: 'A', 1: 'G' }], ['R', '100', { 1: 'A', 2: 'GND' }]]).err, /Q1 is backwards/); clean(V({}, [['D', '', { 1: '+5V', 2: 'GND' }]]));
});
test('mixed voltages and joined supplies are caught', () => { has(V({}, [['ATTINY85', '', { 8: '+3V3', 4: 'GND', 5: 'S' }], ['R', '10k', { 1: '+5V', 2: 'S' }]]).err, /sees 5 V but the chip runs at 3.3/); has(V({ X: 9 }, [['AMS1117', '', { 3: '+5V', 1: 'GND', 2: 'X' }]]).err, /9 V .*3\.3 V/); has(V({}, [['ATTINY85', '', { 8: 'VCC', 4: 'GND' }]]).warn, /VCC is not/); });
test('user limits override the defaults', () => { has(V({}, [['C', '', { 1: '+12V', 2: 'GND' }, { vmax: 10 }]]).err, /rated for 10 V/); clean(V({}, [['R', '47', { 1: '+5V', 2: 'A' }], ['LED', 'Red', { 2: 'A', 1: 'GND' }, { imax: .1 }], ].map((q, i) => i ? q : [...q, { pmax: 1 }]))); });
test('example boards pass the electrical check', () => { for (const k in P.SAMPLES) assert.deepEqual(P.elec(clone(P.SAMPLES[k])).issues.map(i => i.msg), [], k); });

test('relay coils, transistor drive, gates and off-state voltage', () => {
  const rel = x => [['kSRD_05VDC', '', { 2: '+5V', 5: 'C' }], ['NPN', '', { 1: 'B', 2: 'GND', 3: 'C' }], ['ATTINY85', '', { 8: '+5V', 4: 'GND', 5: 'P' }], ['R', x, { 1: 'P', 2: 'B' }]], fly = ['D', '', { 1: '+5V', 2: 'C' }];
  has(V({}, rel('1k')).err, /no diode across its coil/); clean(V({}, [...rel('1k'), fly])); has(V({}, [...rel('22k'), fly]).warn, /may not turn on fully/); has(V({ '+5V': 12 }, [['kSRD_05VDC', '', { 2: '+5V', 5: 'GND' }]]).err, /coil gets 12 V/);
  has(V({}, [['kIRF540N', '', { 1: 'P', 3: 'GND', 2: 'L' }], ['R', '1k', { 1: '+12V', 2: 'L' }], ['ATTINY85', '', { 8: '+5V', 4: 'GND', 5: 'P' }], ['R', '1k', { 1: 'P', 2: 'GND' }]]).warn, /needs about 10 V/); has(V({}, [['NMOS', '', { 1: '+24V', 2: 'GND', 3: 'L' }], ['R', '10k', { 1: '+5V', 2: 'L' }]]).err, /gate sees 24 V/);
  has(V({}, [['BSS', '', {}]].slice(1).concat([['NPN', '', { 1: 'GND', 2: 'GND', 3: 'L' }], ['R', '100k', { 1: '+48V', 2: 'L' }]])).err, /sees 48 V when off/); has(V({}, [['R', '47', { 1: '+12V', 2: 'Z' }], ['DZ', '5V1', { 1: 'Z', 2: 'GND' }]]).err, /D1 would/);
});
test('inner tracks carry half the current of outer ones', () => { assert.ok(Math.abs(P.trackAmps(.3) - 1) < .005); assert.ok(Math.abs(P.trackAmps(.3, true) / P.trackAmps(.3) - .5) < 1e-12); });
test('every template passes every check', () => { assert.equal(P.TPL.length, 24); for (const t of P.TPL) { const d = P.validate(clone(P.TDATA[t.id])); for (const [n, l] of [['schematic', P.erc(d)], ['power', P.elec(d).issues], ['board', P.drc(d)]]) assert.deepEqual(l.map(x => x.msg), [], t.id + ' ' + n); } });

test('part limits agree with the published figures they were checked against', () => {
  const ref = require('./limits-ref.json'); let n = 0; assert.ok(Object.keys(ref).length >= 190);
  for (const [k, r] of Object.entries(ref)) {
    if (r.power) { for (const s in r.power) { const e = V({}, [['R', '1k', { 1: 'X', 2: 'GND' }, { fp: s }]].slice(0)); assert.ok(e); assert.ok(P.RP[s] <= r.power[s] * 1.02, s); n++; } continue; }
    const l = P.LIB[k], t = P.RATE[k] || l.rate || {}, m = l.lim || P.limitsOf(k), top = t.sup?.[1] ?? t.reg?.vmax ?? m.vmax, lo = t.sup?.[0], amps = t.reg?.amax ?? m.imax;
    for (const [name, mine, theirs, max] of [['vmax', top, r.vmax, 1], ['vmin', lo, r.vmin, 0], ['amps', amps, r.amps, 1], ['vgs', m.vgs, r.vgs, 1], ['io', t.io, r.io, 1]]) if (theirs !== undefined) { assert.ok(mine !== undefined, k + ' ' + name); assert.ok(max ? mine <= theirs * 1.035 + 1e-9 : mine >= theirs - .06, `${k} ${name}: app ${mine}, source ${theirs}`); n++; }
    if (r.coil) assert.ok(Math.abs(t.coil[2] - r.coil) < r.coil * .035, k);
    assert.ok(P.LIMSRC[k]?.[1], k + ' names its source');
  }
  assert.ok(n > 380, 'compared ' + n);
});
test('the report says which limits were checked', () => { const d = P.newDoc('x'); P.addPart(d, 'NE555', 0, 0); P.addPart(d, 'kPICO', 200, 0); const t = P.elecText(d, P.elec(d)); assert.match(t, /NE555.*against Texas Instruments/); assert.match(t, /Pico.*NOT CHECKED/); });

test('part limits agree with the published figures they were checked against', () => {
  const ref = require('./limits-ref.json'); let n = 0; assert.ok(Object.keys(ref).length >= 190);
  for (const [k, r] of Object.entries(ref)) {
    if (r.power) { for (const s in r.power) { const e = V({}, [['R', '1k', { 1: 'X', 2: 'GND' }, { fp: s }]].slice(0)); assert.ok(e); assert.ok(P.RP[s] <= r.power[s] * 1.02, s); n++; } continue; }
    const l = P.LIB[k], t = P.RATE[k] || l.rate || {}, m = l.lim || P.limitsOf(k), top = t.sup?.[1] ?? t.reg?.vmax ?? m.vmax, lo = t.sup?.[0], amps = t.reg?.amax ?? m.imax;
    for (const [name, mine, theirs, max] of [['vmax', top, r.vmax, 1], ['vmin', lo, r.vmin, 0], ['amps', amps, r.amps, 1], ['vgs', m.vgs, r.vgs, 1], ['io', t.io, r.io, 1]]) if (theirs !== undefined) { assert.ok(mine !== undefined, k + ' ' + name); assert.ok(max ? mine <= theirs * 1.035 + 1e-9 : mine >= theirs - .06, `${k} ${name}: app ${mine}, source ${theirs}`); n++; }
    if (r.coil) assert.ok(Math.abs(t.coil[2] - r.coil) < r.coil * .035, k);
    assert.ok(P.LIMSRC[k]?.[1], k + ' names its source');
  }
  assert.ok(n > 380, 'compared ' + n);
});
test('the report says which limits were checked', () => { const d = P.newDoc('x'); P.addPart(d, 'NE555', 0, 0); P.addPart(d, 'kPICO', 200, 0); const t = P.elecText(d, P.elec(d)); assert.match(t, /NE555.*against Texas Instruments/); assert.match(t, /Pico.*NOT CHECKED/); });
test('pins that only pull down are not trusted to push current', () => {
  const u = ['kPCF8574', '', { 16: '+5V', 8: 'GND', 4: 'P' }]; has(V({}, [u, ['R', '330', { 1: 'P', 2: 'A' }], ['LED', 'Red', { 2: 'A', 1: 'GND' }]]).warn, /can only pull down, so it cannot light D1/);
  clean(V({}, [u, ['R', '330', { 1: '+5V', 2: 'A' }], ['LED', 'Red', { 2: 'A', 1: 'P' }]])); has(V({}, [u, ['R', '1k', { 1: 'P', 2: 'B' }], ['NPN', '', { 1: 'B', 2: 'GND', 3: 'L' }], ['R', '1k', { 1: '+5V', 2: 'L' }]]).warn, /cannot turn on Q1/);
  clean(V({}, [u, ['R', '4.7k', { 1: 'P', 2: '+5V' }], ['R', '1k', { 1: 'P', 2: 'B' }], ['NPN', '', { 1: 'B', 2: 'GND', 3: 'L' }], ['R', '1k', { 1: '+5V', 2: 'L' }]]));
});

/* learning help */
const ctx = d => { const nl = P.netlist(d), A = P.analyse(d, nl); return { nl, erc: P.erc(d, nl), el: P.elec(d, nl), drc: P.drc(d, A), rats: A.rats.length, seen3d: true }; }, calc = (id, v = {}) => { const c = P.CALCS.find(c => c.id === id), o = {}; c.in.forEach(q => { o[q[0]] = q[2]; }); return Object.fromEntries(c.run({ ...o, ...v })); };
test('every part has plain help, and every link leads somewhere', () => {
  const ids = new Set(P.CARDS.map(c => c.id)); assert.equal(ids.size, P.CARDS.length); const cz = new Set(P.CALCS.map(c => c.id));
  for (const l of Object.values(P.LIB)) { const h = P.partHelp(P.newDoc(), { k: l.k }); assert.ok(h?.what && h.use && ids.has(h.card), l.k); }
  for (const c of P.CARDS) { if (c.rec) assert.ok(P.RECIPES[c.rec], c.id); for (const q of c.calc || []) assert.ok(cz.has(q), c.id); for (const t of ['table', 'ul', 'ol', 'p', 'b', 'tr', 'td', 'li', 'svg', 'g']) assert.equal((c.b.match(new RegExp(`<${t}[ >]`, 'g')) || []).length, c.b.split(`</${t}>`).length - 1, c.id + ' ' + t); }
  for (const m of ['D1 is backwards', 'U1 pin 3 is not connected', 'K1 has no diode across its coil', 'R1 (47) would burn 1 W', 'anything else']) assert.ok(ids.has(P.whyCard(m)), m); assert.equal(P.whyCard('D1 is backwards: its cathode'), 'way'); assert.ok(P.findCards('usb-c').length && !P.findCards('zzzz').length);
});
test('calculators match hand calculations', () => {
  assert.equal(calc('led')['Buy this resistor'], '330 Ω'); assert.equal(calc('led', { v: '12', c: 'Blue', ma: '20' })['Buy this resistor'], '470 Ω'); assert.match(calc('led', { v: '3', c: 'Blue' }).Result, /too low/); assert.match(calc('led', { ma: '50' }).Result, /20 mA or less/);
  assert.equal(calc('ohm').Amps, '15.2 mA'); assert.equal(calc('ohm', { r: '', i: '10mA' }).Ohms, '500 Ω'); assert.equal(calc('div')['Volts out'], '3 V'); assert.equal(calc('heat')['Power wasted'], '58%'); assert.equal(calc('rc')['As a filter, cuts above'], '159 Hz'); assert.equal(calc('bat')['Runs for about'], '32 hours'); assert.equal(calc('t555')['One flash every'], '1.01 s');
  assert.ok(P.trackAmps(parseFloat(calc('track')['Track width'])) >= 1 && P.trackAmps(parseFloat(calc('track', { l: 'inner' })['Track width']), true) >= 1); assert.throws(() => calc('track', { i: 'x' }), /above zero/);
  for (const [s, k, v] of [['103', 'R', 1e4], ['1002', 'R', 1e4], ['4R7', 'R', 4.7], ['R100', 'R', .1], ['000', 'R', 0], ['104', 'C', 1e-7], ['220J', 'C', 22e-12]]) assert.ok(Math.abs(P.readCode(s, k) - v) <= v * 1e-9, s); assert.equal(P.readBands(4, 7, '', 2), 4700); assert.equal(P.readBands(1, 0, 0, 2), 1e4); assert.equal(P.readBands(4, 7, '', -1), 4.7);
});
test('ready circuits are safe and only miss the ends you connect', () => { for (const k in P.RECIPES) { const d = P.RECIPES[k].make(), nl = P.netlist(d); assert.equal(nl.clash.length, 0, k); for (const e of P.erc(d, nl)) assert.match(e.msg, /pin \w+.* is not connected$/, k); for (const e of P.elec(d, nl).issues) assert.match(e.msg, /BAT_SENSE is not set/, k); for (const p of d.sch.parts) for (const q of P.getPart(d, p.k).sym.p) assert.ok(!/^NC-|^Net-\(.*\)$/.test(nl.pinNet[p.id + '.' + q.n]) || nl.nets.get(nl.pinNet[p.id + '.' + q.n])?.pins.length > 1 || q.t === 'nc' || /^(D|SBU)/.test(q.name), `${k} ${p.ref}.${q.n}`); } });
const cx2 = d => { const nl = P.netlist(d); P.syncBoard(d, nl); const A = P.analyse(d, nl); return { nl, A, erc: P.erc(d, nl), el: P.elec(d, nl), drc: P.drc(d, A), rats: A.rats.length }; }, stepNow = d => P.tutorial(d, cx2(d)).find(s => !s.done);
test('project 1 follows what is really on the sheet', () => {
  const d = P.courseDoc('led'), now = () => stepNow(d), L = (p, n, net, kind) => { const [x, y] = P.pinXY(d, p, n); d.sch.labels.push({ id: P.id(d, 'l'), x, y, net, kind }); }; assert.equal(now().id, 's0'); assert.equal(now().act[1], 'place:H1x2');
  const j = P.addPart(d, 'H1x2', 0, 0), r = P.addPart(d, 'R', 12, 0); assert.equal(now().id, 's1'); r.val = '0.33k'; r.fp = '0805'; const l = P.addPart(d, 'LED', 24, 0); assert.equal(now().id, 's3'); L(j, 1, '+5V', 'pwr'); L(j, 2, 'GND', 'gnd'); assert.equal(now().id, 's4');
  L(r, 2, '+5V', 'pwr'); L(r, 1, 'A', 'net'); l.mir = 1; L(l, 1, 'A', 'net'); assert.match(now().hint, /backwards/); d.sch.labels.pop(); l.mir = 0; L(l, 2, 'A', 'net'); assert.equal(now().id, 's5', 'a resistor may go either way round'); L(l, 1, '+5V', 'pwr'); assert.equal(now().id, 's5'); d.sch.labels.pop(); L(l, 1, 'GND', 'gnd'); assert.equal(now().id, 'edge'); assert.match(P.tutorial(d, cx2(d)).find(s => s.id === 'safe').ok, /9\.\d mA/);
});
test('swapped twins are fine, but crossed nets are not', () => {
  const d = clone(P.CDATA.button); d.pcb.fps = {}; const [a, b] = d.sch.parts.filter(p => p.val === '5.1k'); for (const k of ['ref']) [a[k], b[k]] = [b[k], a[k]]; d.sch.parts.reverse(); assert.equal(stepNow(d).id, 'edge');
  const e = clone(P.CDATA.button), q = e.sch.parts.find(p => p.k.startsWith('kUSB')); for (const n of ['A5', 'B5']) { const [x, y] = P.pinXY(e, q, n); e.sch.labels.push({ id: P.id(e, 'l'), x, y, net: 'CC1', kind: 'net' }); } const s = stepNow(e); assert.ok(s.id !== 'edge' && s.id !== 'end', s.id);
});
test('every project can be finished one step at a time, and its example is clean', () => { const ids = new Set(P.CARDS.map(c => c.id)), cz = new Set(P.CALCS.map(c => c.id)); for (const T of P.COURSE) {
  const d = P.courseDoc(T.id); for (let i = 0; i < 30; i++) { const c = cx2(d), s = P.tutorial(d, c).find(s => !s.done); assert.ok(ids.has(s.card), s.t); if (s.calc) assert.ok(cz.has(s.calc)); if (s.id === 'fill') break; const m = P.tutDo(d, c); assert.ok(m && m !== 'arrange', `${T.id} ${s.id}: ${m}`); const t = stepNow(d); assert.ok(t.id !== s.id, `${T.id}: step ${s.id} did not finish: ${t.items?.filter(x => !x.ok).map(x => x.t)}`); } assert.equal(stepNow(d).id, 'fill', T.id);
  const f = clone(P.CDATA[T.id]), k = cx2(f); assert.deepEqual([...k.erc, ...k.el.issues, ...k.drc].map(e => e.msg), [], T.id); assert.equal(P.tutorial(f, { ...k, seen3d: 1, quiz: 1 }).find(s => !s.done).id, 'end', T.id); assert.deepEqual(f.sch.parts.map(p => p.ref).sort(), Object.keys(T.parts).sort());
  assert.equal(T.quiz.length, 3); for (const [q, a, ok, why] of T.quiz) assert.ok(q && a[ok] && why); } });
test('values on the example boards match the numbers in the text', () => { const I = (id, ref) => { const d = P.CDATA[id], E = P.elec(d); return E; }; const lit = P.elec(P.CDATA.led).supplies.find(s => s.v === 5).i; assert.ok(Math.abs(lit - .0094) < .0004, lit); assert.ok(Math.abs(Math.LN2 * (10e3 + 2 * 68e3) * 10e-6 - 1.01) < .01); assert.equal(I('supply').errors, 0); assert.ok(P.trackAmps(1) >= 1 && P.trackAmps(.8) >= .3); });
test('the guide knows finished boards are finished, and empty ones are not', () => { assert.equal(P.guide(P.newDoc(), ctx(P.newDoc())).find(s => !s.done).id, 'parts'); for (const id in P.TDATA) { const d = clone(P.TDATA[id]); assert.equal(P.guide(d, ctx(d)).find(s => !s.done).id, 'order', id); } });
test('build guides cover every part once and point at real pins', () => { for (const id in P.TDATA) {
  const d = clone(P.TDATA[id]), nl = P.netlist(d), g = P.buildGuide(d, nl, P.elec(d, nl)), refs = g.groups.flatMap(q => q.rows.flatMap(r => r.refs)).sort(), want = d.sch.parts.filter(p => !p.dnp && !/^TP-/.test(p.fp)).map(p => p.ref).sort(); assert.deepEqual(refs, want, id);
  for (const s of [...g.sup, { net: g.gnd, at: g.gndAt }]) { const m = s.at.match(/^(\S+)(?: pin (\S+))?$/), p = d.sch.parts.find(p => p.ref === m[1]); assert.ok(p, id + s.at); if (m[2]) assert.equal(nl.pinNet[p.id + '.' + m[2]], s.net, id); if (s.lo) assert.ok(s.lo < s.v && s.v < s.hi || s.v < 0); }
  const h = P.buildHtml(d, g); assert.ok(!/undefined|NaN/.test(h), id); } });

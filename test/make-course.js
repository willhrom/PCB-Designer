// Completes every course project with its own "do it for me" steps, lays out the board, checks it,
// and stores the finished examples for the app.  node test/make-course.js [id ...]
for (const f of ['lib', 'parts-kicad', 'engine', 'elec', 'fab', 'draw', 'samples', 'learn', 'course']) require('../app/js/' + f + '.js');
const P = PCB, fs = require('fs'), file = __dirname + '/../app/js/course-data.js', run = g => { let r; do r = g.next(); while (!r.done); return r.value; }, only = process.argv.slice(2); let bad = 0; try { require(file); } catch { } const data = P.CDATA || {};
const ctx = d => { const nl = P.netlist(d); P.syncBoard(d, nl); const A = P.analyse(d, nl); return { nl, A, erc: P.erc(d, nl), el: P.elec(d, nl), drc: P.drc(d, A), rats: A.rats.length, seen3d: 1, quiz: 1 }; };
/* where edge connectors go: x, y as a fraction of the board, and rotation */
const AT = { led: { J1: [3.5, 10, 0] }, button: { J1: [4.2, 12, 270] }, blink: { J1: [3.5, 13, 0] }, supply: { J1: [5, 14, 270], J2: [41, 14, 90] }, motor: { J1: [5, 11, 270], J2: [45, 16, 90], J3: [4, 21, 0] }, tiny: { J1: [3.5, 15, 0], J2: [37, 15, 0] }, room: { U1: [18, 27, 0] } };
const TXT = { tiny: [['MY FIRST COMPUTER', 11, 28, 1.4]] };
for (const T of P.COURSE) {
  if (only.length && !only.includes(T.id)) continue; const base = P.courseDoc(T.id); let c = ctx(base);
  for (let i = 0; i < T.steps.length; i++) { const s = P.tutorial(base, c).find(s => !s.done); if (s.id !== 's' + i) { console.log(T.id, 'stuck at', s.id, s.t, s.items.filter(x => !x.ok).map(x => x.t)); break; } P.tutDo(base, c); c = ctx(base); }
  const s = P.tutorial(base, c).find(s => !s.done); if (s.id !== 'edge') { bad++; console.log(T.id, 'circuit not clean:', s.id, s.why, s.items?.filter(x => !x.ok).map(x => x.t), c.erc.map(e => e.msg), c.el.issues.map(e => e.msg)); }
  Object.keys(T.parts).forEach((r, i) => { const p = base.sch.parts.find(p => p.k === T.parts[r][0] && !p._r && p.val === (T.parts[r][3].val ?? p.val)); if (p) { p._r = r; } }); base.sch.parts.forEach(p => { if (p._r) p.ref = p._r; delete p._r; });
  let best = null, t0 = Date.now(), log = '';
  for (const seed of [7, 3, 11, 5, 21, 33, 8, 13, 101, 55, 77, 91, 17, 42]) {
    const d = JSON.parse(JSON.stringify(base)), B = T.board, id = r => d.sch.parts.find(p => p.ref === r).id; for (const r in AT[T.id]) { const [x, y, rot] = AT[T.id][r]; Object.assign(d.pcb.fps[id(r)], { x, y, rot, lock: 1 }); }
    const [w, h] = T.size; if (B.holes) for (const [x, y] of [[3.5, 3.5], [w - 3.5, 3.5], [3.5, h - 3.5], [w - 3.5, h - 3.5]]) d.pcb.holes.push({ id: P.id(d, 'h'), x, y, d: 3.2 }); for (const [text, x, y, size] of TXT[T.id] || []) d.pcb.texts.push({ id: P.id(d, 's'), x, y, text, size, rot: 0, layer: 'F' });
    const pts = [[0, 0], [w, 0], [w, h], [0, h]]; for (const l of ['F', 'B']) d.pcb.zones.push({ id: P.id(d, 'z'), layer: l, net: 'GND', pts }); { const nl = P.netlist(d); for (const n in B.width || {}) { const t = T.steps.flatMap(s => s.net?.[n] || [])[0].split('.'), v = d.sch.parts.find(p => p.ref === t[0]); d.rules.netW[nl.pinNet[v.id + '.' + t[1]]] = B.width[n]; } }
    run(P.autoplace(d, { seed, iters: 60000 })); for (const [r, u, n, mm] of B.near || []) near(d, id(r), id(u), n, mm);
    run(P.autoroute(d)); const k = ctx(d), e = k.drc.filter(x => x.sev === 'error').length, z = P.tutorial(d, k).find(s => !s.done), len = d.pcb.tracks.reduce((s, t) => s + Math.hypot(t.x2 - t.x1, t.y2 - t.y1), 0), sc = (z.id === 'end' ? 0 : 5000) + e * 1000 + (k.drc.length - e + k.el.issues.length) * 200 + d.pcb.vias.length * 3 + len; log += ` ${z.id}/${k.drc.length}`; if (!best || sc < best.sc) best = { sc, d, k, z }; if (Date.now() - t0 > 45000 && best.sc < 1000 || Date.now() - t0 > 80000) break;
  }
  const all = [...best.k.drc, ...best.k.erc, ...best.k.el.issues], fine = !all.length && best.z.id === 'end'; if (!fine) bad++; console.log(fine ? 'clean    ' : 'NOT CLEAN', T.id, log); if (!fine) console.log(best.z.t, best.z.items?.filter(x => !x.ok), all.slice(0, 5).map(x => x.msg));
  for (const q of [...best.d.pcb.tracks, ...best.d.pcb.vias]) delete q.auto; for (const f of Object.values(best.d.pcb.fps)) delete f.lock; data[T.id] = best.d;
}
/* move a capacitor beside the pin it serves, if there is room */
function near(d, a, b, n, mm) {
  const pad = (it, i, m) => it.find(x => x.k === 'pad' && x.id === i && x.n === m), s = d.pcb.fps[a], keep = { ...s }; let A = P.analyse(d), y = pad(A.items, b, n), z = ['1', '2'].map(m => pad(A.items, a, m)).find(i => i.net === y.net); if (Math.hypot(y.x - z.x, y.y - z.y) <= mm * .8) return; let best = null;
  for (let rot = 0; rot < 360; rot += 90) for (let dx = -mm - 3; dx <= mm + 3; dx += .5) for (let dy = -mm - 3; dy <= mm + 3; dy += .5) { Object.assign(s, { x: Math.round((y.x + dx) * 2) / 2, y: Math.round((y.y + dy) * 2) / 2, rot }); const it = P.collect(d), z = ['1', '2'].map(m => pad(it, a, m)).find(i => i.net === y.net), g = Math.hypot(y.x - z.x, y.y - z.y); if (g > mm * .85 || best && g >= best.g) continue; const q = P.drc(d, P.analyse(d)).filter(e => !/^Not connected|connected to no/.test(e.msg)); if (!q.length) best = { g, ...s }; }
  Object.assign(s, best ? { x: best.x, y: best.y, rot: best.rot } : keep);
}
fs.writeFileSync(file, '/* Finished course projects. GENERATED by test/make-course.js */\nPCB.CDATA = ' + JSON.stringify(data).replace(/\},"(\w+)":\{"v":1/g, '},\n"$1":{"v":1') + ';\n'); process.exit(bad ? 1 : 0);

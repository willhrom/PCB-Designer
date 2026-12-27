// Places, routes and checks every template, then stores the finished boards for the app.
// node test/make-samples.js [id ...]
for (const f of ['lib', 'parts-kicad', 'engine', 'elec', 'fab', 'samples', 'templates']) require('../app/js/' + f + '.js');
const P = PCB, fs = require('fs'), run = g => { let r; do r = g.next(); while (!r.done); return r.value; }, file = __dirname + '/../app/js/templates-data.js';
// extra header size used by board templates
let data = {}; try { require(file); data = P.TDATA || {}; } catch { } const only = process.argv.slice(2); let bad = 0;
for (const t of P.TPL) {
  if (only.length && !only.includes(t.id)) continue; let best = null, t0 = Date.now(), log = '';
  for (const seed of [7, 3, 11, 5, 21, 33, 8, 13, 101, 55, 77, 91]) {
    const d = t.make(); if (t.uno) P.fitUno(d); run(P.autoplace(d, { seed, iters: 90000 })); const r = run(P.autoroute(d)), A = P.analyse(d), q = P.drc(d, A), e = q.filter(x => x.sev === 'error').length, len = d.pcb.tracks.reduce((s, t) => s + Math.hypot(t.x2 - t.x1, t.y2 - t.y1), 0), sc = e * 1000 + (q.length - e) * 200 + d.pcb.vias.length * 3 + len; log += ` ${e}/${q.length - e}`; void r;
    if (!best || sc < best.sc) best = { sc, d, q }; if (Date.now() - t0 > 60000 && best.sc < 1000 || Date.now() - t0 > 110000) break; if (best.q.length === 0 && seed === 5) break;
  }
  const E = P.elec(best.d), R = P.erc(best.d), all = [...best.q, ...E.issues, ...R]; if (all.length) bad++; console.log(all.length ? 'NOT CLEAN' : 'clean    ', t.id.padEnd(10), ((Date.now() - t0) / 1000).toFixed(0) + 's', best.d.sch.parts.length, 'parts', best.d.pcb.vias.length, 'vias; tries', log); all.slice(0, 7).forEach(x => console.log('     ', x.sev, x.msg));
  best.d.pcb.tracks.forEach(t => { delete t.auto; }); best.d.pcb.vias.forEach(t => { delete t.auto; }); if (!all.some(x => x.sev === 'error')) data[t.id] = best.d;
}
fs.writeFileSync(file, 'PCB.TDATA = ' + JSON.stringify(data).replace(/\},"(\w+)":\{"v":1/g, '},\n"$1":{"v":1') + ';\nPCB.SAMPLES = { blinker: PCB.TDATA.blinker, mcu: PCB.TDATA.atmega };\n'); process.exit(bad ? 1 : 0);

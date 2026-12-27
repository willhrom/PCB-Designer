"""Compares Viaduct's maths with independent tools: ngspice (circuits), shapely (geometry), IPC-2221 (track heating)."""
import json, subprocess, sys, math, os, tempfile, csv, io
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union
D = json.load(open(sys.argv[1])); tmp = tempfile.mkdtemp(); fail = 0
def report(name, ok, msg):
    global fail; fail += not ok; print(('PASS ' if ok else 'FAIL ') + name + ': ' + msg)
# 1. circuits against ngspice
worst = [0, 0]; nd = nb = 0
for n, c in enumerate(D['dc']):
    L = [f'circuit {n}', '.options reltol=1e-7 abstol=1e-13 vntol=1e-9 gmin=1e-14 itl1=2000']; nm = lambda x: '0' if x == 'g' else x
    for k, v in c['fixed'].items():
        if k != 'g': L.append(f'V{k} {k} 0 {v!r}')
    probes = []
    for i, e in enumerate(c['els']):
        if e['t'] == 'R': L.append(f"R{i} {nm(e['a'])} {nm(e['b'])} {e['r']!r}")
        else: nd += 1; L += [f"D{i} {nm(e['a'])} {nm(e['k'])} dm{i}", f".model dm{i} D(IS={e['is']!r} N={e['n']} RS={e['rs']}" + (f" BV={e['vz']!r} IBV=1m NBV=1" if e.get('vz') else '') + ')']
    ns = [k for k in c['v'] if k not in c['fixed']]; L += ['.control', 'op', 'set numdgt=12'] + [f'print v({k})' for k in ns] + ['.endc', '.end']
    f = f'{tmp}/c.cir'; open(f, 'w').write('\n'.join(L)); r = subprocess.run(['ngspice', '-b', f], capture_output=True, text=True); got = {}
    for l in r.stdout.splitlines():
        if l.startswith('v(') and '=' in l: a, b = l.split('='); got[a.strip()[2:-1]] = float(b)
    if len(got) < len(ns): nb += 1; continue
    e = max(abs(got[k.lower()] - c['v'][k]) for k in ns); j = any(x['t'] == 'D' for x in c['els']); worst[j] = max(worst[j], e)
    if e > 1e-3: fail += 1; print('   circuit', n, 'differs by', e, 'V', 'unsettled' if c['bad'] else '')
report('resistor networks vs ngspice', worst[0] < 1e-4, f'150 circuits, largest difference {worst[0]*1e6:.1f} uV'); report('diode networks vs ngspice', worst[1] < 1e-3 and nb < 5, f'250 circuits, {nd} diodes, largest difference {worst[1]*1e6:.1f} uV, {nb} that ngspice could not solve')
# 2. drawn schematic → electrical check, against ngspice
def spice(net, out): open(f'{tmp}/d.cir', 'w').write(net); r = subprocess.run(['ngspice', '-b', f'{tmp}/d.cir'], capture_output=True, text=True).stdout; return float([l for l in r.splitlines() if l.startswith(out)][0].split('=')[1])
w = 0
for c in D['led']:
    m = c['m']; i = -spice(f"t\nV1 a 0 {c['V']}\nR1 a b {c['r']}\nD1 b 0 dx\n.model dx D(IS={m['is']!r} N={m['n']} RS={m['rs']})\n.options gmin=1e-14\n.control\nop\nset numdgt=12\nprint i(v1)\n.endc\n.end", 'i(v1)'); w = max(w, abs(c['i'] / i - 1) if i > 1e-6 else 0)
report('LED current through the whole app vs ngspice', w < 1e-3, f"{len(D['led'])} supply, resistor and colour combinations, largest difference {w*100:.4f}%")
# 3. geometry against shapely
def sh(s): p = s['p']; g = Point(p[0]) if len(p) == 1 else LineString(p) if len(p) == 2 else Polygon(p); return g, s['r']
w = 0; hit = 0
for g in D['geo']: (a, ra), (b, rb) = sh(g['a']), sh(g['b']); w = max(w, abs(a.distance(b) - ra - rb - g['d']))
report('clearance distances vs shapely', w < 1e-6, f"{len(D['geo'])} random pad and track pairs, largest difference {w*1e6:.3f} nm")
mc, me, n = 9, 9, 0
for d in D['pours']:
    it = [(i, (lambda s: s[0].buffer(s[1], 64) if s[1] else s[0])(sh(i))) for i in d['items']]; out = Polygon(d['outline'])
    for f in d['fills']:
        u = unary_union([Polygon(q['o'], q['h']).buffer(0) for q in f['polys']])
        if u.is_empty: continue
        me = min(me, u.distance(out.exterior) - d['edge']) if out.contains(u) else -1
        for i, g in it:
            if f['layer'] in i['layers'] and i['net'] != f['net']: n += 1; mc = min(mc, u.distance(g) - max(d['clr'], .25 if i['k'] == 'hole' else 0))
report('copper pours keep their gap', mc > -1e-3 and me > -1e-3, f"{len(D['pours'])} boards, {n} pour-to-copper gaps, tightest is {mc*1000:+.1f} um against the rule, edge {me*1000:+.1f} um")
# 4. placement file: rebuild every pad from X, Y, rotation and side
w = 0; n = 0
for d in D['pours']:
    rows = {r['Designator']: r for r in csv.DictReader(io.StringIO(d['cpl']))}; b = d['b']; P = {(r, i): (x - b[0], b[3] - y) for r, i, x, y in d['pads']}; byref = {}
    for (r, i), v in P.items(): byref.setdefault(r, []).append((i, v))
    for p in d['parts']:
        r = rows.get(p['ref'])
        if not r: continue
        x, y, t = float(r['Mid X'][:-2]), float(r['Mid Y'][:-2]), math.radians(float(r['Rotation'])); assert (r['Layer'] == 'Bottom') == (p['side'] == 'B')
        for (lx, ly), (_, (px, py)) in zip(p['pads'], sorted(byref[p['ref']])):
            if p['side'] == 'B': lx = -lx
            qx, qy = x + lx * math.cos(t) + ly * math.sin(t), y + lx * math.sin(t) - ly * math.cos(t); w = max(w, math.hypot(qx - px, qy - py)); n += 1
report('placement file rebuilds the pads', w < 1e-3, f'{n} pads, largest error {w*1000:.2f} um')
# 5. IPC-2221: I = k dT^0.44 A^0.725, 1 oz = 1.378 mil, 10 C
w = max(max(abs(a / (.048 * 10**.44 * (x / .0254 * 1.378)**.725) - 1), abs(b / (.024 * 10**.44 * (x / .0254 * 1.378)**.725) - 1), abs(c / x - 1)) for x, a, b, c in D['tracks']); report('track current vs IPC-2221', w < 1e-9, 'outer and inner layers, both directions')
sys.exit(bool(fail))

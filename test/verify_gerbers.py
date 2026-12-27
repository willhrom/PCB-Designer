"""Independent check of exported fab files. Reads the Gerbers and drills with the third-party
gerbonara library, rebuilds connectivity from the copper image, and compares it with the schematic."""
import sys, json, glob, os, warnings, zipfile
import numpy as np, cv2
from gerbonara import GerberFile, ExcellonFile
from gerbonara.utils import MM
warnings.simplefilter('ignore')
PX = 80  # pixels per mm
def polys(path):
    f = GerberFile.open(path)
    for o in f.objects:
        for p in o.to_primitives(unit=MM):
            ap = p.to_arc_poly(); yield ap, p.polarity_dark
def draw(path, W, H, m=1.0):
    im = np.zeros((int((H+2*m)*PX), int((W+2*m)*PX)), np.uint8); n = 0
    for ap, dark in polys(path):
        pts = ap.approximate_arcs(max_error=.002).outline
        q = np.array([[(x+m)*PX, (H+m-y)*PX] for x, y in pts]); cv2.fillPoly(im, [np.round(q*256).astype(np.int32)], 255 if dark else 0, shift=8); n += 1
    return im, n
fails = 0
for d in sorted(glob.glob(sys.argv[1] + '/*/')):
    E = json.load(open(d + 'expect.json')); W, H = E['w'], E['h']; m = 1.0; ext = {'F': 'gtl', 'I1': 'g2', 'I2': 'g3', 'B': 'gbl'}; bad = []
    zf = zipfile.ZipFile(d + 'gerbers.zip'); assert zf.testzip() is None
    cop = {l: draw(glob.glob(d + 'gerbers/*.' + ext[l])[0], W, H)[0] for l in E['layers']}
    comp, base = {}, 0
    for l, im in cop.items(): n, c = cv2.connectedComponents((im > 127).astype(np.uint8), connectivity=8); comp[l] = np.where(c > 0, c + base, 0); base += n
    par = list(range(base + 1))
    def f(a):
        while par[a] != a: a = par[a]
        return a
    holes = []
    for p in glob.glob(d + 'gerbers/*.drl'):
        for o in ExcellonFile.open(p).objects:
            x, y = (o.x, o.y) if hasattr(o, 'x') else ((o.x1+o.x2)/2, (o.y1+o.y2)/2); holes.append(('NPTH' not in p, MM(x, o.unit), MM(y, o.unit), MM(o.tool.diameter, o.tool.unit)))
    at = lambda l, x, y: comp[l][int((H+m-y)*PX), int((x+m)*PX)]
    for plated, x, y, dia in holes:
        ids = [at(l, x, y) for l in E['layers']]
        if plated:
            if not all(ids): bad.append(f'plated hole without copper at {x:.2f},{y:.2f}')
            for i in ids[1:]: par[f(i)] = f(ids[0])
        elif any(ids): bad.append(f'copper in unplated hole {x:.2f},{y:.2f}')
    nets, seen = {}, {}
    for p in E['pads']:
        for l in p['layers']:
            c = at(l, p['x'], p['y'])
            if not c: bad.append('no copper at ' + p['ref']); continue
            c = f(c); nets.setdefault(p['net'], set()).add(c)
            if seen.setdefault(c, p['net']) != p['net']: bad.append(f"SHORT {p['net']} / {seen[c]} at {p['ref']}")
        if p['hole'] and not any(abs(h[1]-p['x']) < .01 and abs(h[2]-p['y']) < .01 for h in holes): bad.append('missing drill ' + p['ref'])
    for n, s in nets.items():
        if len(s) > 1 and n not in E['open']: bad.append(f'OPEN {n}: {len(s)} pieces')
    # clearance between different nets, from the image
    k = int((E['clr'] - .03) * PX); ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*k+1, 2*k+1)); mind = 0
    for l, c in comp.items():
        lut = np.array([f(i) for i in range(base + 1)], np.float32); g = lut[c].astype(np.float32); hi = cv2.dilate(g, ker); lo = -cv2.dilate(np.where(g > 0, -g, -1e9).astype(np.float32), ker); v = (g > 0) & ((hi != g) | (lo != g))
        if v.sum() > 6: ys, xs = np.nonzero(v); bad.append(f'clearance on {l}: {v.sum()} px near {xs[0]/PX-m:.2f},{H+m-ys[0]/PX:.2f}')
    others = {os.path.splitext(p)[1]: len(GerberFile.open(p).objects) for p in glob.glob(d + 'gerbers/*.g*')}
    (bx0, by0), (bx1, by1) = GerberFile.open(glob.glob(d + 'gerbers/*.gm1')[0]).bounding_box(MM)
    if abs(bx1-bx0-W-.1) > .02 or abs(by1-by0-H-.1) > .02: bad.append('outline size wrong')
    print(('FAIL ' if bad else 'PASS ') + os.path.basename(d[:-1]), f'{W}x{H} mm, {len(E["pads"])} pads, {len(nets)} nets, {len(holes)} holes, objects {others}'); [print('   ', b) for b in bad[:12]]; fails += bool(bad)
    if len(sys.argv) > 2: cv2.imwrite(f'{sys.argv[2]}/{os.path.basename(d[:-1])}.png', np.hstack(list(cop.values())))
sys.exit(fails)

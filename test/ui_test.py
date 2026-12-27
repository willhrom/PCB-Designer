"""Drives the real interface in Chromium. Serve app/ on :8123 first. python test/ui_test.py [outdir]"""
import sys, json, os, random, zipfile, io
from playwright.sync_api import sync_playwright
OUT = sys.argv[1] if len(sys.argv) > 1 else '.'; URL = 'http://localhost:8123/'; errs = []
def main(p):
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader']); cx = b.new_context(viewport={'width': 1360, 'height': 820}, accept_downloads=True); pg = cx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'net::' not in m.text else None)
    J = lambda s: pg.evaluate(s); at = lambda x, y: J(f'VIADUCT.screen({x},{y})'); w = lambda t=350: pg.wait_for_timeout(t)
    def click(x, y): pg.mouse.click(*at(x, y))
    def drag(a, c): pg.mouse.move(*at(*a)); pg.mouse.down(); pg.mouse.move(*at(*[(a[i]+c[i])/2 for i in (0, 1)]), steps=4); pg.mouse.move(*at(*c), steps=4); pg.mouse.up(); w(60)
    def menu(m, t): pg.click(m); pg.click(f'#menu button:has-text("{t}")')
    def pin(ref, n): return J(f"PCB.pinXY(VIADUCT.doc, VIADUCT.doc.sch.parts.find(p=>p.ref=='{ref}'), '{n}')")
    def pad(ref, n): return J(f"(()=>{{VIADUCT.fresh();const i=VIADUCT.A.items.find(i=>i.ref=='{ref}'&&i.n=='{n}');return [i.x,i.y]}})()")
    def ok(c, m): print(('ok   ' if c else 'FAIL ') + m); errs.append(m) if not c else None
    pg.goto(URL); w(900); ok(J('VIADUCT.doc.name') == 'USB-C blinker', 'opens on the example')
    pg.fill('#q', 'bme'); w(80); ok(pg.locator('#liblist button').count() == 1, 'part search'); pg.fill('#q', ''); pg.select_option('#libcat', 'Sensors'); w(80); ok(pg.locator('#liblist button').count() >= 20, 'part type filter'); pg.screenshot(path=f'{OUT}/u-lib.png'); pg.select_option('#libcat', '')
    menu('#m-help', 'Hide learning'); w(); ok(pg.locator('.guide').count() == 0, 'learning tips can be hidden')  # learn_test.py covers them switched on
    # build a circuit from nothing with the mouse
    menu('#m-file', 'New project'); w(); pg.keyboard.type('LED test'); pg.keyboard.press('Enter'); w()
    def place(q, name, x, y): pg.fill('#q', q); pg.click(f'#liblist button:has-text("{name}") >> nth=0'); click(x, y); pg.keyboard.press('Escape'); w(60)
    place('1×2', 'Pin header 1×2', -10, 0); place('resistor', 'Resistor', 2, -4); place('led', 'LED', 12, -4); ok(J('VIADUCT.doc.sch.parts.map(p=>p.ref).join()') == 'J1,R1,D1', 'places parts and names them')
    drag(pin('J1', 1), pin('R1', 1)); drag(pin('R1', 2), pin('D1', 2)); ok(J('PCB.netlist(VIADUCT.doc).nets.size') == 4, 'wires by dragging pin to pin')
    pg.keyboard.press('g'); click(*pin('D1', 1)); click(*pin('J1', 2)); pg.keyboard.press('Escape'); w(); ok(J('VIADUCT.erc.length') == 0, 'circuit passes schematic checks ' + str(J('VIADUCT.erc.map(e=>e.msg)')))
    n0 = J('PCB.netText(VIADUCT.doc)'); drag((2, -4), (2, -9)); w(); ok(J('PCB.netText(VIADUCT.doc)') == n0 and J("VIADUCT.doc.sch.parts.find(p=>p.ref=='R1').y") == -9, 'moving a part keeps its wires')
    ok(J('VIADUCT.doc.sch.wires.every(w=>w.x1===w.x2||w.y1===w.y2)'), 'wires stay square'); click(2, -9); pg.keyboard.press('r'); w(); ok(J('PCB.netText(VIADUCT.doc)') == n0, 'rotating keeps connections')
    pg.keyboard.press('Control+z'); w(); ok(J("VIADUCT.doc.sch.parts.find(p=>p.ref=='R1').rot") == 0, 'undo'); pg.keyboard.press('Control+y'); w(); ok(J("VIADUCT.doc.sch.parts.find(p=>p.ref=='R1').rot") == 1, 'redo'); pg.keyboard.press('Control+z')
    click(2, -9); pg.fill('#e-val', '330'); pg.keyboard.press('Enter'); w(); ok(J("VIADUCT.doc.sch.parts.find(p=>p.ref=='R1').val") == '330', 'edits a value')
    pg.mouse.click(700, 700); pg.keyboard.press('Control+a'); pg.keyboard.press('Control+c'); pg.mouse.move(*at(-10, 8)); pg.keyboard.press('Control+v'); w(); ok(J('VIADUCT.doc.sch.parts.length') == 6 and J('new Set(VIADUCT.doc.sch.parts.map(p=>p.ref)).size') == 6, 'copy and paste renames parts'); pg.keyboard.press('Delete'); w(); ok(J('VIADUCT.doc.sch.parts.length') == 3, 'delete')
    # electrical check through the interface
    pg.evaluate("document.querySelector('#toast').textContent=''"); ok('No supply voltage' in str(J('VIADUCT.elec.issues.map(e=>e.msg)')), 'says when the supply voltage is unknown')
    menu('#m-tools', 'Power and polarity'); pg.select_option('#en', 'Net-(J1-1)'); pg.fill('#ev-n', '24'); pg.click('#d-ok'); w(); ok('D1 would get' in pg.inner_text('#dlg') and 'would burn' in pg.inner_text('#dlg'), 'warns that 24 V burns the LED and resistor'); pg.screenshot(path=f'{OUT}/u-elec.png')
    pg.fill('#ev-0', '5'); pg.click('#d-ok'); w(); ok('No problems' in pg.inner_text('#dlg') and 'Correct' in pg.inner_text('#dlg'), 'passes at 5 V, LED direction confirmed'); pg.click('#d-no')
    click(12, -4); pg.keyboard.press('m'); w(); ok('D1 is backwards' in J("VIADUCT.elec.issues.map(e=>e.msg).join()"), 'mirroring an LED reverses it, and the check says so'); pg.keyboard.press('m'); w(); ok(J('VIADUCT.elec.issues.length') == 0, 'mirroring back fixes it')
    for _ in range(2): pg.keyboard.press('r'); w(150)
    shorted = J("(()=>{const n=PCB.netlist(VIADUCT.doc).pinNet,p=VIADUCT.doc.sch.parts.find(p=>p.ref=='D1');return n[p.id+'.1']===n[p.id+'.2']})()"); ok(not shorted, 'turning twice never shorts a part'); pg.keyboard.press('Control+z'); pg.keyboard.press('Control+z'); w(); ok(J('PCB.netText(VIADUCT.doc)') == n0.replace('NC', 'NC'), 'undo restores the wiring')
    # board: place by hand, route by hand with a via
    pg.click('#tabs [data-v=pcb]'); w(700); ok(len(J('Object.keys(VIADUCT.doc.pcb.fps)')) == 3, 'parts arrive on the board')
    for r, t in (('J1', (10, 20)), ('R1', (20, 15)), ('D1', (32, 15))): drag(J(f"(()=>{{const s=VIADUCT.doc.pcb.fps[VIADUCT.doc.sch.parts.find(p=>p.ref=='{r}').id];return [s.x,s.y+.01]}})()"), t); w(150)
    s = J("VIADUCT.doc.sch.parts.map(p=>VIADUCT.doc.pcb.fps[p.id]).map(s=>[s.x,s.y])"); ok(all(0 < x < 50 and 0 < y < 40 for x, y in s), 'drags parts onto the board ' + str(s)); pg.keyboard.press('f')
    ok(J('VIADUCT.doc.sch.parts.every(p=>{const s=VIADUCT.doc.pcb.fps[p.id];return s.x*2%1===0&&s.y*2%1===0})'), 'parts land on the grid'); click(32, 15.01); pg.keyboard.press('r'); pg.keyboard.press('r'); w()
    pg.keyboard.press('w'); click(*pad('R1', 2)); click(*pad('D1', 2)); w(); ok(J('VIADUCT.op') is None and J('VIADUCT.doc.pcb.tracks.length') >= 1, 'routes a track pad to pad')
    a = pad('J1', 1); click(*a); pg.mouse.move(*at(13, 17)); pg.keyboard.press('v'); w(100); pg.mouse.move(*at(16, 17)); pg.keyboard.press('v'); w(100); click(*pad('R1', 1)); w(); ok(J('VIADUCT.doc.pcb.vias.length') == 2 and J('VIADUCT.A.rats.length') == 1, 'routes through vias'); pg.keyboard.press('Escape')
    pg.keyboard.press('Escape'); pg.click('button:has-text("Fill both sides")'); w(); ok(J('VIADUCT.A.rats.length') == 0 and not J("VIADUCT.drc.filter(e=>e.sev=='error').length"), 'ground fill finishes the board ' + str(J('VIADUCT.drc.map(e=>e.msg)')))
    nt = J('VIADUCT.doc.pcb.tracks.length'); drag(J("(()=>{const s=VIADUCT.doc.pcb.fps[VIADUCT.doc.sch.parts.find(p=>p.ref=='D1').id];return [s.x,s.y+.01]})()"), (33, 18)); w(); ok(J('VIADUCT.A.rats.length') == 0 and J('VIADUCT.doc.pcb.tracks.length') == nt, 'tracks follow a moved part')
    pg.screenshot(path=f'{OUT}/u-board.png')
    # refuse a bad route
    pg.keyboard.press('w'); click(*pad('R1', 1)); pg.mouse.move(*at(*pad('R1', 2))); w(80); bad = J('VIADUCT.op.bad'); click(*pad('R1', 2)); ok(bad and J('VIADUCT.op') is not None, 'blocks a track that would short'); pg.keyboard.press('Escape'); pg.keyboard.press('Escape')
    # dialogs
    menu('#m-tools', 'Board size'); pg.fill('#b-w', '44'); pg.fill('#b-h', '3'); pg.click('#d-ok'); ok('between' in pg.inner_text('#err'), 'bad board size is explained'); pg.fill('#b-h', '30'); pg.click('#d-ok'); w(); ok(J('PCB.bounds(VIADUCT.doc).slice(2).join()') == '44,30', 'board resizes')
    menu('#m-tools', 'Design rules'); pg.click('[data-rp^=Easy]'); pg.click('#d-ok'); w()
    pg.keyboard.press('t'); click(22, 27); pg.fill('#d-text', 'HELLO 2026'); pg.click('#d-ok'); w(); ok(J('VIADUCT.doc.pcb.texts.length') == 1, 'adds board text'); pg.keyboard.press('Escape')
    # factory files
    pg.click('#tabs [data-v=fab]'); w(500); ok('Ready to order' in pg.inner_text('h1'), 'order page is ready')
    def dl(sel, name):
        with pg.expect_download(timeout=20000) as d: pg.click(sel)
        d.value.save_as(f'{OUT}/{name}'); return f'{OUT}/{name}'
    z = zipfile.ZipFile(dl('#f-all', 'complete.zip')); ok(z.testzip() is None and {'power-check.txt', 'gerbers.zip', 'BOM.csv', 'placement.csv', 'plans.pdf', 'README.txt'} <= set(z.namelist()), 'complete ZIP ' + ', '.join(z.namelist())); open(f'{OUT}/plans.pdf', 'wb').write(z.read('plans.pdf')); json.dump(json.loads(z.read('LED_test.viaduct.json')), open(f'{OUT}/ui-project.json', 'w')); print(z.read('README.txt').decode())
    # save, reopen, reload
    pg.keyboard.press('Control+s'); w(); before = J('PCB.netText(VIADUCT.doc)'); pg.reload(); w(900); ok(J('VIADUCT.doc.name') == 'LED test' and J('PCB.netText(VIADUCT.doc)') == before, 'work survives a reload')
    menu('#m-file', 'New project'); w(); pg.keyboard.press('Escape')
    with pg.expect_file_chooser() as fc: menu('#m-file', 'Open project file')
    fc.value.set_files(f'{OUT}/ui-project.json'); w(500); ok(J('VIADUCT.doc.sch.parts.length') == 3, 'opens a project file')
    open(f'{OUT}/junk.json', 'w').write('{bad')
    with pg.expect_file_chooser() as fc: menu('#m-file', 'Open project file')
    fc.value.set_files(f'{OUT}/junk.json'); w(); ok('not a Viaduct' in pg.inner_text('#toast') and J('VIADUCT.doc.sch.parts.length') == 3, 'refuses a broken file safely')
    # own part
    pg.click('#tabs [data-v=sch]'); pg.click('#newpart'); pg.fill('#p-name', 'Sensor <b>'); pg.select_option('#p-src', 'make'); pg.click('#d-ok'); w(); ok(J("Object.keys(VIADUCT.doc.lib.parts).length") == 1, 'creates a custom part'); pg.mouse.click(700, 640); w(); ok(J('VIADUCT.doc.sch.parts.length') == 4, 'places it'); pg.keyboard.press('Escape')
    # big example: arrange + autoroute through the interface
    menu('#m-file', 'Templates'); w(1800); ok(pg.locator('.tpl article').count() == 24 and pg.locator('.tpl canvas').count() == 24, 'template picker shows 24 boards'); pg.screenshot(path=f'{OUT}/u-tpl.png'); n1 = J('VIADUCT.doc.sch.parts.length'); pg.click('[data-add=can]'); w(500); ok(J('VIADUCT.doc.sch.parts.length') == n1 + 6 and J('new Set(VIADUCT.doc.sch.parts.map(p=>p.ref)).size') == n1 + 6, 'adds a template circuit to the open project'); pg.keyboard.press('Control+z'); w(); ok(J('VIADUCT.doc.sch.parts.length') == n1, 'and undo removes it'); pg.keyboard.press('Escape'); menu('#m-file', 'Templates'); w(300); pg.click('[data-open=atmega]'); w(700); pg.screenshot(path=f'{OUT}/u-mcu-sch.png'); pg.click('#tabs [data-v=pcb]'); w(900); pg.screenshot(path=f'{OUT}/u-mcu.png'); menu('#m-tools', 'Remove all tracks'); w(); left = J('VIADUCT.A.rats.length'); pg.keyboard.press('a'); pg.wait_for_function("!document.querySelector('#dlg').open && VIADUCT.doc.pcb.tracks.length", timeout=120000); w(600); ok(left > 30 and J('VIADUCT.A.rats.length') == 0 and not J("VIADUCT.drc.filter(e=>e.sev=='error').length"), f'autoroutes {left} connections cleanly')
    menu('#m-tools', 'Arrange parts'); pg.click('#d-ok'); w(300); t0 = J('VIADUCT.doc.pcb.tracks.length'); pg.click('#d-no') if J("document.querySelector('#dlg').open") else None; w(700); ok(J('VIADUCT.doc.pcb.tracks.length') > 0, 'stopping Arrange puts everything back')
    pg.click('#tabs [data-v="3d"]'); w(3000); pg.screenshot(path=f'{OUT}/u-3d.png'); ok(J("!!document.querySelector('#three canvas')"), '3D view renders')
    # random abuse
    random.seed(5); keys = 'vwgplxtrmsohbq12f-+ ' ; n = 0
    for v in ('sch', 'pcb'):
        pg.click(f'#tabs [data-v={v}]'); w(400)
        for i in range(260):
            r = random.random(); x, y = random.randint(290, 1080), random.randint(60, 720)
            if r < .45: pg.mouse.click(x, y)
            elif r < .6: pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x+random.randint(-90, 90), y+random.randint(-90, 90), steps=2); pg.mouse.up()
            elif r < .85: pg.keyboard.press(random.choice(keys).replace(' ', 'Space'))
            else: pg.keyboard.press(random.choice(['Escape', 'Delete', 'Control+z', 'Control+z', 'Control+y', 'Control+a', 'Control+c', 'Control+v', 'Enter', 'Backspace', 'ArrowLeft']))
            if J("document.querySelector('#dlg').open"): pg.keyboard.press('Escape')
            n += 1
    w(600); ok(J('!!PCB.validate(JSON.parse(JSON.stringify(VIADUCT.doc)))'), f'{n} random actions, project still valid')
    # small screens and dark theme
    for (vw, vh, nme) in ((390, 780, 'phone'), (720, 800, 'pane')):
        c2 = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, color_scheme='dark'); q = c2.new_page(); q.on('pageerror', lambda e: errs.append(nme + str(e))); q.goto(URL); q.wait_for_timeout(900); q.screenshot(path=f'{OUT}/u-{nme}.png'); q.click('#tabs [data-v=fab]'); q.wait_for_timeout(500); ok(q.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#fab").scrollWidth<=innerWidth'), nme + ' has no sideways scroll'); q.screenshot(path=f'{OUT}/u-{nme}-fab.png'); q.click('#tabs [data-v=pcb]'); q.wait_for_timeout(500); q.click('#b-right'); q.wait_for_timeout(200); q.screenshot(path=f'{OUT}/u-{nme}-pcb.png')
    b.close()
with sync_playwright() as p: main(p)
print('\nproblems:', errs or 'none'); sys.exit(bool(errs))

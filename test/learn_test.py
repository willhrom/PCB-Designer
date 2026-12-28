"""Builds project 1 with the mouse, finishes the other projects through the side panel, then opens
the build guide and every cheat sheet. Serve app/ on :8123 first. python test/learn_test.py [outdir]"""
import sys; from playwright.sync_api import sync_playwright
O = (sys.argv[1] if len(sys.argv) > 1 else '.') + '/l-'; bad = []
def ok(c, m): print(('ok   ' if c else 'FAIL ') + m); bad.append(m) if not c else None
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader']); g = b.new_page(viewport={'width': 1300, 'height': 860}); g.on('pageerror', lambda e: bad.append(str(e))); g.on('console', lambda m: bad.append(m.text) if m.type == 'error' and 'net::' not in m.text else None)
    J = g.evaluate; at = lambda x, y: J(f'VIADUCT.screen({x},{y})'); w = lambda t=350: g.wait_for_timeout(t); ti = lambda: g.inner_text('.guide .now h3'); shot = lambda n: g.screenshot(path=O + n + '.png')
    def menu(t): g.click('#m-help'); g.click(f'#menu button:has-text("{t}")')
    def pin(k, n): return at(*J(f"PCB.pinXY(VIADUCT.doc,VIADUCT.doc.sch.parts.find(p=>p.k=='{k}'),'{n}')"))
    def drag(a, c): g.mouse.move(*a); g.mouse.down(); g.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, steps=4); g.mouse.move(*c, steps=4); g.mouse.up(); w()
    def link(t): g.click(f'.guide .lnk:has-text("{t}")')
    g.goto('http://localhost:8123/'); w(1000); menu('Learn by building'); w(600); shot('course'); ok(g.locator('.cr').count() == 7, 'seven projects listed'); g.click('[data-new=led]'); w(); shot('p1')
    pri = '.guide .now .pri'; g.click(pri); g.mouse.click(*at(-12, 0)); w(); ok('Step 2' in ti(), 'header placed'); ok(J('VIADUCT.tool') == 'select', 'stops placing by itself')
    g.click(pri); g.mouse.click(*at(2, 0)); w(); g.click(pri); w(); ok(g.locator('.sbar').count() == 1, 'step stays in sight while a part is selected'); shot('sel'); g.fill('#e-val', '330'); g.keyboard.press('Enter'); w(); g.select_option('#e-fp', '0805'); w(); g.click('.sbar .lnk'); w(); ok('Step 3' in ti(), 'value and size set: ' + ti())
    g.click(pri); g.mouse.click(*at(14, 0)); w(); g.click(pri); g.mouse.click(*pin('H1x2', 1)); w(); ok(g.input_value('#dlg input') == '+5V', 'power name is filled in'); g.click('#d-ok'); w(); g.keyboard.press('g'); g.mouse.click(*pin('H1x2', 2)); g.keyboard.press('Escape'); w(); ok('Step 5' in ti(), 'power labelled: ' + ti())
    drag(pin('H1x2', 1), pin('R', 1)); drag(pin('R', 2), pin('LED', 2)); ok('Step 6' in ti(), 'wired: ' + ti()); g.keyboard.press('g'); g.mouse.click(*pin('LED', 1)); g.keyboard.press('Escape'); w(700); ok('mA' in g.inner_text('.guide .good'), g.inner_text('.guide .good')); shot('p2')
    link('Show the finished'); w(); shot('peek'); g.click('#d-no')
    def finish(name):
        for _ in range(26):
            t = ti()
            if t.startswith('Finished'): return True
            if '3D' in t: g.click(pri); w(1200); g.click('#tabs [data-v=pcb]')
            elif 'questions' in t:
                g.click(pri); w(150); n = g.locator('.qz').count()
                for i in range(n): g.check(f'input[name=q{i}][value="1"]') ; ok(g.locator('#d-ok').is_disabled(), 'wrong answer does not pass') if i == 0 and name == 'led' else None; g.check(f'input[name=q{i}][value="0"]')
                if name == 'led': shot('quiz')
                g.click('#d-ok')
            elif g.locator('.guide .now button:has-text("Route the rest")').count(): g.click('.guide .now button:has-text("Route the rest")'); w(200); g.wait_for_function("!document.querySelector('#dlg').open", timeout=60000)
            elif g.locator('.guide .now .lnk:has-text("Do this step")').count(): link('Do this step')
            else: g.click(pri)
            w(500)
            if ti() == t: ok(False, f'{name} stuck at {t}: ' + g.inner_text('.guide .tk')); shot('stuck'); return False
        return False
    ok(finish('led'), 'project 1 finished'); shot('end'); g.click('.guide button:has-text("Build guide")'); w(); g.click('#dlg input >> nth=0'); ok(g.inner_text('#bg-p').startswith('1 of'), 'build guide ticks'); g.click('#dlg [data-show] >> nth=0'); w(); ok(J('VIADUCT.sel.size') == 1, 'finds a part on the board'); g.click('.sbar .lnk'); w()
    for id in ('button', 'blink', 'supply', 'motor', 'tiny', 'room'):
        g.locator('.guide button:has-text("Next project")').click(); w(500)
        ok(finish(id), f'{id} finished'); ok(J("[...VIADUCT.erc,...VIADUCT.elec.issues,...VIADUCT.drc].length") == 0, f'{id} passes every check'); shot('b-' + id)
        if id in ('tiny', 'room'): g.click('.guide button:has-text("Get the code")'); w(200); shot('code'); g.click('#d-no')
    menu('Learn by building'); w(600); ok(g.locator('.cr .mut:has-text("Finished")').count() == 7, 'progress is remembered'); shot('course2'); g.click('[data-go=blink]'); w(500); ok('555' in str(J('VIADUCT.doc.sch.parts.map(p=>p.val)')), 'opens a saved project again')
    menu('Cheat sheets'); w(); n = g.locator('#ln button').count(); ok(n >= 46, f'{n} topics')
    for i in range(n): g.locator('#ln button').nth(i).click()
    g.click('#ln button:has-text("Power from USB-C")'); w(200); g.click('#la'); w(700); g.click('#b-check'); w(); g.click('.why >> nth=0'); w(200); ok(g.locator('#lc h2').count() == 1, 'a check explains itself'); g.click('#d-no')
    g.set_viewport_size({'width': 390, 'height': 800}); w(); menu('Learn by building'); w(600); shot('m1'); ok(not J("document.documentElement.scrollWidth>innerWidth") and J("document.querySelector('#dlg').scrollWidth-document.querySelector('#dlg').clientWidth") <= 0, 'phone has no sideways scroll'); g.click('[data-new=supply]'); w(500); shot('m2')
    print('\nproblems:', bad or 'none'); b.close(); sys.exit(bool(bad))

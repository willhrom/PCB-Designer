"""Walks the first lesson with the mouse, then the build guide and every cheat sheet. Serve app/ on :8123 first. python test/learn_test.py [outdir]"""
import sys; from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']); g=b.new_page(viewport={'width':1300,'height':860}); er=[]; g.on('pageerror',lambda e:er.append(str(e)))
    J=g.evaluate; at=lambda x,y:J(f'VIADUCT.screen({x},{y})'); w=lambda t=400:g.wait_for_timeout(t); ti=lambda:g.inner_text('.guide .now h3'); O=(sys.argv[1] if len(sys.argv)>1 else '.')+'/l-'
    def menu(t): g.click('#m-help'); g.click(f'#menu button:has-text("{t}")')
    def pin(k,n): return at(*J(f"PCB.pinXY(VIADUCT.doc,VIADUCT.doc.sch.parts.find(p=>p.k=='{k}'),'{n}')"))
    def drag(a,c): g.mouse.move(*a); g.mouse.down(); g.mouse.move((a[0]+c[0])/2,(a[1]+c[1])/2,steps=4); g.mouse.move(*c,steps=4); g.mouse.up(); w()
    g.goto('http://localhost:8123/'); w(1200); g.screenshot(path=O+'0.png'); print('open:',ti())
    menu('First lesson'); w(); print(ti())
    for t,x in (('header',-12),('resistor',0),('LED',12)):
        g.click('.guide .now .pri'); g.mouse.click(*at(x,0)); g.keyboard.press('Escape'); w(); print(' ',ti())
    g.mouse.click(*at(0,0)); w(); g.screenshot(path=O+'1.png'); g.fill('#e-val','330'); g.keyboard.press('Enter'); w(); g.mouse.click(*at(0,10)); w(); print(' ',ti())
    g.click('.guide .now .pri'); w(); g.mouse.click(*pin('H1x2',1)); w(); print('  dialog open',J("document.querySelector('#dlg').open"),g.inner_text('#dlg')[:80] if J("document.querySelector('#dlg').open") else '')
    if J("document.querySelector('#dlg').open"):
        g.locator('#dlg input').first.fill('+5V'); g.keyboard.press('Enter'); w()
        if J("document.querySelector('#dlg').open"): g.keyboard.press('Escape')
    print('  labels',J("JSON.stringify(VIADUCT.doc.sch.labels)")); g.keyboard.press('g'); g.mouse.click(*pin('H1x2',2)); g.keyboard.press('Escape'); w(); print(' ',ti())
    drag(pin('H1x2',1),pin('R',1)); print(' ',ti(),g.inner_text('.guide .now p')); drag(pin('R',2),pin('LED',2)); print(' ',ti()); g.keyboard.press('g'); g.mouse.click(*pin('LED',1)); g.keyboard.press('Escape'); w(700); print(' ',ti(),'|',g.inner_text('.guide .good') if g.locator('.guide .good').count() else ''); g.screenshot(path=O+'2.png')
    for i in range(7):
        if ti().startswith(('Look','Order')): break
        g.click('.guide .now .pri'); w(300); g.wait_for_function("!document.querySelector('#dlg').open",timeout=30000); w(900); print(' ',ti())
    g.screenshot(path=O+'3.png'); g.click('.guide .now .pri'); w(1500); g.click('#tabs [data-v=pcb]'); w(); print(' ',ti()); g.click('.guide .now .btn'); w(); g.screenshot(path=O+'4.png'); g.click('#dlg input >> nth=0'); print(g.inner_text('#bg-p')); g.click('#dlg [data-show] >> nth=0'); w(); print('sel',J('VIADUCT.sel.size'))
    menu('Cheat sheets'); w(); g.screenshot(path=O+'5.png')
    n=g.locator('#ln button').count(); print('topics',n); 
    for i in range(n): g.locator('#ln button').nth(i).click()
    for t,f in (('Which way round parts go','6'),('Switch a motor or LED strip','7'),('Making a good joint','8'),('Soldering small parts','9'),('LED resistor','10'),('Power from USB-C','11')): g.click(f'#ln button:has-text("{t}")'); w(150); g.screenshot(path=O+f+'.png')
    c=J('VIADUCT.doc.sch.parts.length'); g.click('#la'); w(700); print('added',J('VIADUCT.doc.sch.parts.length')-c); g.screenshot(path=O+'12.png')
    g.click('#b-check'); w(); print('why',g.locator('.why').count()); g.click('.why >> nth=0'); w(); print(g.inner_text('#lc h2')); g.fill('#lq','crystal'); w(); print(g.locator('#ln button').all_inner_texts()); g.click('#d-no')
    g.set_viewport_size({'width':390,'height':800}); w(); menu('Cheat sheets'); w(); g.screenshot(path=O+'m1.png'); g.click('#ln button:has-text("Which way")'); w(); g.screenshot(path=O+'m2.png'); print('side scroll',J("document.documentElement.scrollWidth>innerWidth"),J("document.querySelector('#dlg').scrollWidth-document.querySelector('#dlg').clientWidth")); print('errors',er); b.close(); sys.exit(bool(er) or n<46)

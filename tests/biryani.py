"""Check the biryani's two modes and the slide controls in the offline build."""
from portable_fixture import show_export
from playwright.sync_api import sync_playwright
import os

def check(browser,width,height,quiet=False):
    mobile=width<500
    page=browser.new_page(viewport={"width":width,"height":height},is_mobile=mobile,has_touch=mobile,reduced_motion="reduce" if quiet else "no-preference")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text[:180]) if m.type=='error' else None)
    page.context.set_offline(True)
    page.set_default_timeout(35000)
    show_export(page)
    page.get_by_role("button", name="Biryani", exact=True).click()
    l=page.locator
    page.wait_for_selector('.rice')
    page.evaluate("document.fonts.ready")
    assert not l('.meter').count()
    assert l('.chapter-track').input_value()=='9'
    def shot(name):
        folder=os.getenv('SLIDE_SHOTS')
        if folder:page.screenshot(path=folder+'/'+name+'-'+str(width)+'.jpg',quality=91)
    def photo():
        img=l('.rice img')
        img.wait_for()
        assert img.evaluate('async i=>{await i.decode();return [i.naturalWidth,i.naturalHeight]}')==[3840,3072]
        shot('photo')
    def live():
        l('.rice canvas').wait_for()
        l('.rice img').wait_for(state='detached')
        assert l('.rice canvas').evaluate('e=>e.width>200 && !!e.getContext("webgl2")')
    def toggle(name):
        btn=page.get_by_role('button',name=name,exact=True)
        if mobile:btn.tap()
        else:btn.click()
    if quiet:
        photo()
        assert not l('.rice canvas,.rice .tg-toggle').count()
    else:
        if mobile:
            photo()
            toggle('View in 3D')
        live()
        shot('model')
        canvas=l('.rice canvas')
        box=canvas.bounding_box()
        x=box['x']+box['width']*.34
        y=box['y']+box['height']*.55
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+.33*box['width'],y,steps=4)
        page.mouse.up()
        page.wait_for_timeout(230)
        shot('drag')
        canvas.focus()
        page.keyboard.press('ArrowUp')
        page.keyboard.press('Home')
        assert l('.chapter-track').input_value()=='9'
        toggle('Show photo')
        photo()
        toggle('View in 3D')
        live()
        toggle('Show photo')
    assert not errors,errors
    print('PASS',width,'still' if quiet else '3D, drag, keyboard, toggle and 4K photo',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--enable-unsafe-swiftshader'])
        check(browser,1366,820)
        check(browser,390,844)
        check(browser,390,844,True)
        browser.close()

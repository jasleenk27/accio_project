"""Run after the standalone export with Playwright and Chromium installed."""
from portable_fixture import show_export
from playwright.sync_api import sync_playwright
import os
import sys

def launch(p):
    return p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)

def load(b, w, h, quiet=False):
    a = b.new_page(viewport={'width': w, 'height': h}, has_touch=w == 390, is_mobile=w == 390, reduced_motion='reduce' if quiet else 'no-preference')
    a.set_default_timeout(24000)
    a.on('pageerror', lambda e: print('ERR', e))
    a.on('requestfailed', lambda req: print('FAIL', req.url[:80]))
    a.context.set_offline(True)
    show_export(a)
    a.locator('.editorial h1').wait_for()
    a.evaluate('document.fonts.ready')
    return a

def suite(b, w, h):
    """Verify demo checkout, safeguards and reconciliation after edits."""
    a = load(b, w, h, True)
    errs = []
    a.on('pageerror', lambda e: errs.append(str(e)))
    loc = a.locator
    click = lambda selector: loc(selector).first.click()

    def goto(i):
        loc('.chapter-track').fill(str(i))
        a.wait_for_function('i=>Number(document.querySelector(".chapter-track").value)===i', arg=i)

    def panel(cls):
        loc('.flow-panel.flow-' + cls).wait_for()

    def primary():
        click('.flow-primary')

    def nav(k):
        loc('.flow-nav button').nth(k).click()

    def send(s):
        loc('.flow-composer input').fill(s)
        loc('.flow-composer input').press('Enter')
        a.wait_for_function('s=>document.querySelector(".flow-user-bubble").innerText===s', arg=s)

    def text(f):
        return loc(f).first.inner_text()

    def cart_total(amount):
        assert text('.flow-total strong') == '₹' + amount, text('.flow-total strong')

    def tick():
        loc('.flow-check input').last.check()
    goto(23)
    panel('track')
    assert 'Waiting' in text('.flow-status')
    assert loc('.lit').count() == 0
    nav(3)
    assert 'empty' in text('.flow-panel')
    click('.flow-add')
    cart_total('219')
    primary()
    panel('review')
    primary()
    panel('auth')
    loc('input[type="password"]').fill('55')
    primary()
    assert '8+' in text('.flow-warning')
    loc('input[type="password"]').fill('Kitchen1')
    primary()
    panel('review')
    assert loc('.flow-primary').is_disabled()
    click('.flow-address button')
    panel('auth')
    loc('[aria-label="Delivery address"]').fill('48 Test Street')
    primary()
    panel('review')
    assert '48 Test Street' in text('.flow-address')
    tick()
    assert loc('.flow-primary').is_enabled()
    click('.flow-heading button')
    panel('basket')
    click('.flow-qty button:last-child')
    cart_total('438')
    primary()
    assert loc('.flow-primary').is_disabled() and (not loc('.flow-check input').is_checked())
    nav(5)
    panel('track')
    assert 'Waiting' in text('.flow-status')
    nav(3)
    for _ in range(8):
        click('.flow-qty button:last-child')
    cart_total('2,190')
    primary()
    panel('review')
    tick()
    primary()
    assert loc('.k-sheet .flow-primary').is_disabled()
    loc('.k-sheet .flow-check input').check()
    click('.k-sheet .flow-primary')
    panel('track')
    assert 'Confirmed' in text('.flow-status')
    loc('text=Simulate tracking failure').click()
    assert 'unavailable' in text('[role=alert]')
    primary()
    assert 'Confirmed' in text('.flow-status')
    assert text('.bag b') == '0'
    click('.flow-track .flow-secondary')
    click('.flow-track .flow-auth-links .flow-text')
    assert 'cancelled' in text('.flow-status')
    print('PASS', w, 'empty and parked · cart and login validation · address edit · re-review · ₹2,190 second approval · cancel', flush=True)
    nav(2)
    panel('chat')
    send('noodles under ₹250')
    assert 'Noodles' in text('.flow-match')
    click('.flow-add')
    assert loc('.flow-qty button').last.is_disabled()
    send('no milk')
    assert 'Milk' in text('.flow-tags') and 'noodles under' in text('.flow-earlier')
    click('.flow-tags button')
    send('Masala dosa')
    assert not loc('.flow-add').count() and 'Milk' in text('.flow-tags')
    a.get_by_role('button',name='Edit',exact=True).click()
    a.get_by_role('button',name='Clear request restrictions…').click()
    click('.k-sheet .flow-primary')
    send('Masala dosa')
    assert 'Dosa' in text('.flow-match')
    click('.flow-add')
    primary()
    if w < 760: click('.k-drawer .flow-primary')
    panel('basket')
    cart_total('398')
    click('.flow-qty button:first-child')
    cart_total('229')
    primary()
    panel('review')
    tick()
    primary()
    panel('track')
    assert 'TG-0002' in text('.flow-heading')
    for s in ['Accepted', 'Preparing', 'On the way', 'Delivered']:
        primary()
        assert s in text('.flow-status')
    primary()
    loc('.editorial h1').wait_for()
    assert not errs, errs
    print('PASS', w, 'typed search · ₹250 guard · dietary exclusions · reset · 2nd order · delivery · replay', flush=True)
    goto(19)
    panel('auth')
    loc('[aria-label="Display name"]').fill('Riya')
    primary()
    assert 'email' in text('.flow-warning')
    loc('input[type="email"]').fill('riya@example.test')
    loc('input[type="password"]').fill('TestFood42')
    click('.flow-field button')
    assert loc('input[type="password"]').count()==0
    primary()
    panel('chat')
    send('Noodles under ₹750')
    click('.flow-add')
    primary()
    if w < 760: click('.k-drawer .flow-primary')
    panel('basket')
    click('.flow-qty button:last-child')
    cart_total('458')
    primary()
    panel('review')
    assert 'Riya' in text('.flow-address')
    assert loc('.flow-primary').is_disabled()
    print('PASS', w, 'profile creation and revised total', flush=True)
    a.close()

def wheels(b):
    """Exercise all adjacent transitions with a wheel and arrow keys."""
    a = load(b, 1280, 800)
    a.locator('.reel button').last.click()
    a.wait_for_timeout(1100)
    a.mouse.move(200, 370)
    for i in range(15, 24):
        a.mouse.wheel(0, 120)
        a.wait_for_function('n=>document.querySelector(".chapter-track")?.value==n', arg=i)
        a.wait_for_timeout(900)
        assert float(a.locator('.scene').evaluate('e=>getComputedStyle(e).opacity')) > 0.98
        if i > 17:
            assert float(a.locator('.flow-body').evaluate('e=>getComputedStyle(e).opacity')) > 0.98
            assert a.locator('.flow-panel').evaluate('el=>el.getBoundingClientRect().top>0 && el.getBoundingClientRect().bottom<innerHeight')
        print('wheel', i, a.locator('h1').first.inner_text().replace('\n', ' '), flush=True)
    assert 'Waiting for confirmation' in a.locator('.flow-status').inner_text()
    for j in range(6):
        a.keyboard.press('ArrowUp')
        a.wait_for_timeout(1020)
    assert a.locator('.chapter-track').input_value() == '17'
    a.close()
    print('PASS normal motion, reverse keyboard and scroll', flush=True)
if __name__ == '__main__':
    with sync_playwright() as p:
        b = launch(p)
        if len(sys.argv) < 2 or sys.argv[1] == 'form':
            for w, h in [(390, 844), (1440, 900)]:
                suite(b, w, h)
        if len(sys.argv) < 2 or sys.argv[1] == 'wheel':
            wheels(b)
        b.close()

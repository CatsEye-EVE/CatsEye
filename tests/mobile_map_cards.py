"""Cover the mobile map details controls in Chromium. Usage: python tests/mobile_map_cards.py [chromium] [screenshots]."""
from pathlib import Path
from urllib.parse import urlparse
import json
import os
import sys

from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
SITE='https://catseye-eve.github.io/CatsEye/map.html#sys=30000142'
BASE=Path(os.environ['CAT_CARDS_BASE']) if os.environ.get('CAT_CARDS_BASE') else None
OLD_FILES={'map.html','app/map.js','app/map.css'}

def exercise(browser,width,lang='ko',baseline=False,dense=False):
    touch=width<500
    ctx=browser.new_context(viewport={'width':width,'height':800},is_mobile=touch,has_touch=touch,
                            locale=lang,service_workers='block',reduced_motion='reduce')
    states={'lang':lang,'dense':dense,'menuFold':False,'sheetFold':False,
            'open':{'info':True,'measure':False,'jump':False,'live':True,'legend':False,'source':False}}
    ctx.add_init_script("for(const [k,v] of Object.entries("+json.dumps(states)+")) localStorage.setItem('wcmap:'+k,JSON.stringify(v))")

    def fixture(route):
        u=urlparse(route.request.url)
        rel=u.path.removeprefix('/CatsEye/')
        f=ROOT/rel
        if baseline and BASE and rel in OLD_FILES:
            f=BASE/rel
        if u.hostname=='catseye-eve.github.io' and f.is_file():
            return route.fulfill(path=f)
        route.abort()
    ctx.route('**/*',fixture)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(6500)
    find=page.locator

    def shot(name):
        if len(sys.argv)>2:
            page.screenshot(path=Path(sys.argv[2])/f'{name}-{width}.png',animations='disabled')

    cdp=ctx.new_cdp_session(page) if touch else None

    def touch_at(sel):
        state=find(sel).evaluate('el=>{const b=el.getBoundingClientRect(); return [b.left+b.width/2,b.top+b.height/2]}')
        assert 0<=state[1]<800, (sel,state)
        cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[dict(x=state[0],y=state[1])]})
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})

    def scroll_side_end():
        page.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)")
        page.wait_for_timeout(100)
        return page.evaluate("window.scrollY")

    try:
        page.goto(SITE,wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#infoTitle')?.textContent.trim().length > 0")
        if not touch:
            assert find('#sheetToggle').is_hidden() and find('#sideNav').is_visible()
            assert find('#infoCard').is_visible() and find('#jumpCard').is_hidden()
            find('#sideNav [data-card=measure]').click()
            assert find('#measureCard').is_visible() and find('#infoCard').is_hidden()
            assert not errors, errors
            print('PC right panel unchanged',width,flush=True)
            return
        find('#sideNav').wait_for()
        assert find('#infoCard').is_visible() and find('#liveCard').is_visible()
        if baseline:
            assert find('#measureCard').is_visible() and find('#jumpCard').is_visible()
            page.evaluate("window.scrollBy(0,document.querySelector('#sideNav').getBoundingClientRect().top)")
            shot('before')
            return
        assert find('#measureCard').is_hidden() and find('#jumpCard').is_hidden()
        assert find('#sideNav [data-card=info]').get_attribute('aria-pressed')=='true'
        assert find('#sideNav [data-card=live]').get_attribute('aria-pressed')=='true'
        page.evaluate("window.scrollBy(0,document.querySelector('#sideNav').getBoundingClientRect().top)")
        shot('after')
        # Put the Route and Jump switches into the visible part of the native horizontal row,
        # without letting a locator auto-scroll the page.
        page.evaluate("document.querySelector('#sideNav .sn-grid').scrollLeft=0")
        assert scroll_side_end()>200
        assert find('#sideTools').evaluate('el=>Math.abs(el.getBoundingClientRect().top)<2')
        assert find('#sideTools').evaluate("el=>{const a=el.querySelector('nav').getBoundingClientRect(),b=el.querySelector('button.sheet-toggle').getBoundingClientRect();return a.right<=b.left}")
        touch_at('#sideNav [data-card=measure]')
        find('#startIn').wait_for()
        assert find('#infoCard').is_visible() and find('#liveCard').is_visible()
        assert find('#jumpCard').is_hidden()
        assert page.evaluate('window.scrollY')>200
        scroll_side_end()
        touch_at('#sideNav [data-card=jump]')
        find('#jumpCard .card-body').wait_for()
        assert find('#measureCard').is_visible()
        assert page.evaluate('window.scrollY')>200
        shot('switch')
        scroll_side_end()
        touch_at('#sideNav [data-fold-all]')
        assert find('#infoCard').is_hidden() and find('#liveCard').is_hidden()
        assert find('#measureCard').is_hidden() and find('#jumpCard').is_hidden()
        assert find('#sideNav [data-card=live]').get_attribute('aria-pressed')=='false'
        touch_at('#sheetToggle')
        assert find('#sideNav').is_hidden() and find('#sheetToggle').get_attribute('aria-expanded')=='false'
        assert not errors,errors
        print('mobile passes: inactive cards hidden, switch from bottom, fold all and sheet collapse',width,('dense' if dense else ''),flush=True)
    finally:
        ctx.close()

if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=sys.argv[1] if len(sys.argv)>1 else None,args=['--no-sandbox'])
        if BASE: exercise(browser,360,baseline=True)
        exercise(browser,360)
        exercise(browser,412,dense=True)
        exercise(browser,1366)
        browser.close()

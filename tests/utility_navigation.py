"""Local utility UI regression. python tests/utility_navigation.py [Chromium path] [screenshot directory]"""
import json
from pathlib import Path
import sys
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://catseye-eve.github.io/CatsEye/map.html'


def exercise(browser, width, lang, hidden=False):
    touch = width < 500
    ctx = browser.new_context(viewport={'width':width,'height':860}, is_mobile=touch,
                              has_touch=touch, locale=lang, service_workers='block')
    settings = {'lang': lang, 'fwView': 'ins', 'mode': 'fw', 'hideUi': ['mode:fw'] if hidden else []}
    ctx.add_init_script("for(const [k,v] of Object.entries("+json.dumps(settings)+")) localStorage.setItem('wcmap:'+k,JSON.stringify(v))")

    def fixture(route):
        url = urlparse(route.request.url)
        f = ROOT / url.path.removeprefix('/CatsEye/')
        if url.hostname == 'catseye-eve.github.io' and ROOT in f.resolve().parents and f.is_file():
            return route.fulfill(path=f)
        route.abort()

    ctx.route('**/*',fixture)
    page = ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    find=page.locator

    def shot(name):
        if len(sys.argv)>2 and lang=='ko' and not hidden:
            page.screenshot(path=Path(sys.argv[2])/f'{name}-{width}.png',animations='disabled')

    def hit(sel):
        button=find(sel)
        if touch:
            button.tap()
        else:
            button.focus()
            page.keyboard.press('Enter')

    def menu():
        if not find('#utilNav').is_visible():
            hit('#utilMenuToggle')

    def blank():
        assert find('#util .util-page:visible').count()==0
        assert not find('#utilSearch').is_visible()
        assert find('#utilNav [aria-current]').count()==0
        assert find('#utilNav').is_visible()

    def back():
        assert find('#utilWhBack').is_visible()
        if touch:
            assert not find('#utilNav').is_visible()
        hit('#utilWhBack')
        assert find('#utilWhList [data-wh-tab]:visible').count()==4
        assert find('#utilWhList [data-wh-tab]:focus').count()==1
        assert find('#utilNav [data-wh-tab]').count()==0

    try:
        page.goto(SITE,wait_until='domcontentloaded')
        page.evaluate("localStorage.setItem('wcmap:utilPage',JSON.stringify('field'))")
        hit('[data-view=util]')
        q=find('#utilSearch input[type=search]')
        blank()
        assert find('#utilNav > button').evaluate_all('buttons=>buttons.map(b=>b.dataset.upage)')==['dscan','gank','wh','pi','pvp','field']
        if lang=='ko': assert find('#utilNav > button').all_text_contents()==['디스캔ㆍ로컬 인텔','퍽치기 위험도 계산기','웜홀 참고표','PI 수익 계산','전투 분석','자주 묻는 질문']
        assert find('#utilNav details, #utilNav h2, #utilNav h3, #utilNav small').count()==0
        shot('first-entry')
        hit('#utab-pi')
        assert find('#upage-pi .pi').is_visible() and not q.is_visible()
        menu()
        hit('#utab-pvp')
        assert find('#pvpCard').is_visible() and not q.is_visible()
        menu()
        hit('#utab-dscan')
        assert find('#dsIn').is_visible() and not q.is_visible()
        hit('[data-view=map]')
        hit('[data-view=util]')
        blank()
        hit('#utab-gank')
        assert find('#gkIn').is_visible() and not q.is_visible()
        if lang=='ko' and not hidden:
            find('#gkIn').fill('[Drake, Hauling]\nDamage Control II')
            find('#gkCargo').fill('12500000')
            find('#gkOut table').first.wait_for()
            shot('calculator')
        menu()
        hit('#utab-field')
        assert q.is_visible() and find('#util input[type=search]:visible').count()==1
        assert find('.util-rail input, #upage-field input').count()==0
        q.fill('courier contract')
        assert find('[data-article=courier]').is_visible()
        hit('[data-article=courier] summary')
        assert find('[data-article=courier] .field-answer').is_visible()
        q.fill('')
        assert not find('#gkIn').is_visible()
        menu()
        hit('#utab-field')
        assert find('.field-entry').count()==24
        assert find('.field-entry[open]').count()==0
        shot('faq')
        q.fill('planetary routes')
        hit('[data-article=planetary] summary')
        hit('[data-article=planetary] .field-related button')
        assert find('#upage-pi').is_visible() and not q.is_visible()
        menu()
        hit('#utab-field')
        q.fill('팩션 워페어')
        assert find('[data-article=fw]').is_visible()
        hit('[data-article=fw] summary')
        assert find('.field-fw').is_visible()
        if hidden:
            assert find('.field-fw').is_disabled() and find('.field-fw-hint').is_visible()
            assert page.evaluate("localStorage.getItem('wcmap:hideUi')")=='["mode:fw"]'
            assert not errors,errors
            print('hidden mode PASS',width,lang,flush=True)
            return
        shot('warfare')
        hit('.field-fw')
        assert find('[data-view=map]').get_attribute('aria-selected')=='true'
        assert find('.mode[data-mode=fw]').get_attribute('aria-checked')=='true'
        assert find('.mode[data-mode=ins]').get_attribute('aria-checked')=='false'
        assert page.evaluate("JSON.parse(localStorage.getItem('wcmap:fwView'))")=='occ'
        page.wait_for_timeout(150)
        page.go_back()
        find('.field-fw').wait_for()
        assert q.input_value()=='팩션 워페어'
        q.fill('B274')
        hit('#upage-field [data-wh-tab=list]')
        find('#wrQ').wait_for()
        assert find('#wrQ').input_value()=='B274'
        shot('wormhole')
        back()
        shot('back')
        for tab in ['st','fx','jump','list']:
            hit('#utilWhList [data-wh-tab='+tab+']')
            assert find('#utab-wh').get_attribute('aria-current')=='page'
            back()
        menu()
        hit('#utab-field')
        q.fill('퍽치기')
        hit('[data-tool=gank]')
        if lang=='ko':
            assert find('#gkCargo').input_value()=='12500000'
            assert 'Drake' in find('#gkIn').input_value()
            find('#gkOut table').first.wait_for()
        menu()
        hit('#utab-field')
        q.fill('K162')
        hit('[data-article=k162] summary')
        hit('[data-article=k162] [data-faq=rescue]')
        assert find('[data-article=rescue]').evaluate('e=>e.open')
        q.fill('점프클론')
        q.fill('')
        assert find('[data-article=rescue]').evaluate('e=>e.open')
        page.goto(SITE+'#utab-field-security',wait_until='domcontentloaded')
        find('[data-article=security][open] .field-answer').wait_for()
        hit('[data-article=security] .field-related button')
        assert find('#gkIn').is_visible()
        hit('[data-view=map]')
        page.goto(SITE+'#utab-gank',wait_until='domcontentloaded')
        find('#gkIn').wait_for()
        page.goto(SITE+'#utab-pi',wait_until='domcontentloaded')
        find('#upage-pi').wait_for()
        page.goto(SITE+'#utab-wh-fx',wait_until='domcontentloaded')
        find('#utilWhBack').wait_for()
        page.goto(SITE+'#util',wait_until='domcontentloaded')
        find('#utilNav').wait_for()
        blank()
        page.reload(wait_until='domcontentloaded')
        find('#utilNav').wait_for()
        blank()
        assert not errors,errors
        print(width,lang,'PASS',flush=True)
    except Exception:
        print('ERROR',width,lang,errors,flush=True)
        shot('error')
        raise
    finally:
        ctx.close()


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=sys.argv[1] if len(sys.argv)>1 else None)
        for width,lang in [(360,'ko'),(1366,'ko'),(412,'ko'),(412,'en'),(360,'ja'),(360,'fr'),(360,'es'),(360,'de'),(360,'ru')]:
            exercise(browser,width,lang)
        exercise(browser,360,'ko',True)
        browser.close()

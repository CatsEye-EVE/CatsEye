"""Opt-in UI smoke: python tests/intel_browser.py [path-to-Chromium].
Local app assets only; ESI and zKillboard mocked. No real clipboard or network.
"""
from pathlib import Path
from urllib.parse import urlparse
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
BASE = "https://catseye-eve.github.io/CatsEye/map.html"
SCAN = "587\tScout\tRifter\t45 km"
LOCAL = "Nova-17\nEcho Pilot"


def exercise(browser, width):
    ctx = browser.new_context(viewport={"width": width, "height": 860},
                              is_mobile=width < 500, has_touch=width < 500,
                              locale="ko", service_workers="block")
    ctx.add_init_script("""
        localStorage.setItem("wcmap:lang", '"ko"');
        Object.defineProperty(navigator, "clipboard", {value: {
          writeText: async text => { window.copied = text; }
        }});
    """)
    lookups, held, errors = [], [], []

    def fixture(route):
        url = urlparse(route.request.url)
        f = ROOT / url.path.removeprefix("/CatsEye/")
        if url.hostname == "catseye-eve.github.io" and f.is_file() and ROOT in f.resolve().parents:
            return route.fulfill(path=f)
        if url.hostname == "esi.evetech.net" and route.request.method == "POST":
            body = route.request.post_data_json
            if url.path == "/universe/ids":
                lookups.append(body)
                if body[0] == "Delayed-42":
                    held.append(route)
                    return
                return route.fulfill(json={"characters": [{"name": n, "id": 101 + i} for i, n in enumerate(body)]})
            if url.path == "/characters/affiliation":
                return route.fulfill(json=[{"character_id": i, "corporation_id": 1000001} for i in body])
            if url.path == "/universe/names":
                return route.fulfill(json=[{"name": "Fixture NPC", "id": 1000001}])
        if url.hostname == "zkillboard.com":
            return route.fulfill(json={})
        route.abort()

    ctx.route("**/*", fixture)
    page = ctx.new_page()
    page.set_default_timeout(5500)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE, wait_until="domcontentloaded")

    def tap(sel):
        el = page.locator(sel)
        el.tap() if width < 500 else el.click()

    def paste(text):
        page.locator("#dsIn").evaluate("""(e, text) => {
          const clipboard = new DataTransfer();
          clipboard.setData('text/plain', text);
          e.select();
          e.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:clipboard}));
          e.value = text;
          e.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}));
        }""", text)
        page.wait_for_timeout(250)

    def share(kind):
        page.evaluate("window.copied = null")
        tap("#dsLink")
        page.wait_for_function("() => !!window.copied")
        url = page.evaluate("window.copied")
        assert "#" + kind + "=" in url
        return url

    tap("[data-view=util]")
    if not page.locator("#utilNav").is_visible():
        tap("#utilMenuToggle")
    if not page.locator("[data-upage=dscan]").is_visible():
        tap("#utilNav [data-group=combat] > summary")
    tap("[data-upage=dscan]")
    assert page.locator("#util textarea:visible").count() == 1
    assert "ESI" in page.locator("#dsPrivacy").inner_text()
    assert page.locator("#dsLink").is_disabled()
    assert page.locator("#dsAuto").is_checked()
    tap("#dsAuto")
    paste(LOCAL)
    assert not lookups
    tap("#dsAuto")
    paste(SCAN)
    page.locator("#dsOut .ds-sum").wait_for()
    assert not lookups
    ds = share("ds")
    for text in ("Nova Pilot", "some unrelated text", "Shopping List\nBuy Food", "Rifter\nVenture",
                 "Blue Cedar\nRed Maple", "Summer Rain\nWinter Snow\nAutumn Wind",
                 "22235\tGreen\tParts\t5\n24422\tRed\tParts\t8",
                 "Finance Team\nTest Document", "Pear\nOrange",
                 SCAN + "\n" + LOCAL, "private@mail.invalid\nNova Pilot"):
        paste(text)
        assert not lookups and page.locator("#dsLink").is_disabled()
    page.locator("#dsIn").fill(LOCAL)
    page.wait_for_timeout(200)
    assert not lookups
    tap("#dsAsLocal")
    page.locator("#intelOut .intel-sum").wait_for()
    assert lookups == [LOCAL.splitlines()]
    tap("#dsClear")
    paste(LOCAL)
    page.locator("#intelOut [data-risk-run]").wait_for()
    assert len(lookups) == 2
    paste(LOCAL)
    assert len(lookups) == 2
    lc = share("lc")
    paste(ds)
    page.locator("#dsOut .ds-from").wait_for()
    assert not page.locator("#intelOut").inner_text()
    paste(lc)
    page.locator("#intelOut .ds-from").wait_for()
    assert page.locator("#dsIn").input_value() == LOCAL
    count = len(lookups)
    paste(lc)
    assert len(lookups) == count
    paste("#lc=jbadlink")
    assert page.locator("#dsLink").is_disabled() and len(lookups) == count
    paste("[ 00:01:02 ] Echo Pilot > do not send this message")
    page.locator("#intelOut .intel-sum").wait_for()
    assert lookups[-1] == ["Echo Pilot"]
    for replacement in (SCAN, LOCAL, ""):
        paste("Delayed-42\nWaiting Pilot")
        assert len(held) == 1
        tap("#dsAsLocal")
        assert len(held) == 1, "manual click during automatic lookup must not restart it"
        if replacement:
            paste(replacement)
        else:
            tap("#dsClear")
        held.pop().fulfill(json={"characters": []})
        page.wait_for_timeout(120)
        if replacement == LOCAL:
            assert page.locator("#intelOut [data-risk-run]").is_visible()
        else:
            assert not page.locator("#intelOut").inner_text()
            assert page.locator("#dsOut .ds-sum").is_visible() == bool(replacement)
    assert page.locator("#upage-dscan").evaluate("e=>e.scrollWidth <= e.clientWidth+1")
    page.goto(lc, wait_until="domcontentloaded")
    page.locator("#intelOut .ds-from").wait_for()
    page.goto(ds, wait_until="domcontentloaded")
    page.locator("#dsOut .ds-from").wait_for()
    assert not errors, errors
    ctx.close()
    print(width, "px passed")


if __name__ == "__main__":
    with sync_playwright() as p:
        chromium = p.chromium.launch(executable_path=sys.argv[1] if len(sys.argv) > 1 else None)
        for w in (1366, 360):
            exercise(chromium, w)
        chromium.close()

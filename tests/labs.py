"""Live 3D scenes are visible on a phone without swiping and can be searched."""
import os, shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 375, "height": 812})
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219/?studio=1"))
    tile = lambda name: page.get_by_role("button", name=name, exact=True)
    for back, names in (("← Упражнения", ("Рондо 3×1", "Дуэль у ворот")), (None, ("Rondo 3v1", "Goal duel"))):
        for name in names:
            expect(tile(name)).to_have_count(1)
            expect(tile(name)).to_be_in_viewport(ratio=1)
            tile(name).click()
            canvas = page.locator(".cinema canvas").first
            expect(canvas).to_be_visible()
            assert canvas.bounding_box()["y"] < 400, name
            assert page.evaluate("document.documentElement.scrollWidth") <= 375, name
            page.get_by_role("button", name="←").click()
        if back:
            tile("English").click()
    search = page.get_by_role("searchbox")
    search.fill("rondo")
    expect(tile("Rondo 3v1")).to_be_visible()
    expect(tile("Goal duel")).to_have_count(0)
    search.fill("")
    tile("Mine").click()
    expect(tile("Rondo 3v1")).to_have_count(0)
    assert not errors, errors
    browser.close()
    print("PASS")

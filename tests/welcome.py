import os,shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=["--enable-unsafe-swiftshader"])
    p=b.new_page(viewport={"width":1440,"height":1050})
    p.set_default_timeout(12000)
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219")+"?welcome=1")
    p.locator("canvas").wait_for()
    p.evaluate("document.fonts.ready")
    p.wait_for_timeout(650)
    p.screenshot(path=os.path.join(os.getenv("SCREEN_DIR","/tmp"),"Touchline-Home.png"),full_page=True)
    p.set_viewport_size({"width":360,"height":810})
    for name in ["English","Русский"]:
        assert p.evaluate("document.body.scrollWidth")<=360
        p.get_by_role("button",name=name).click()
    p.get_by_text("Открыть студию",exact=False).click()
    p.locator(".card").first.wait_for()
    p.go_back()
    p.locator(".welcome").wait_for()
    b.close()
    print("PASS")

"""Review build only. No connection to Supabase."""
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.set_default_timeout(6000)
    page.goto("http://127.0.0.1:43219")
    for width, label, title in [(390,"На проверке U7–U13","Две пристани"),(320,"Review U7–U13","Two docks")]:
        page.set_viewport_size({"width":width,"height":844})
        if width == 320:
            page.get_by_role("button",name="English",exact=True).first.click()
        page.get_by_role("button",name=label,exact=True).first.click()
        expect(page.locator(".card")).to_have_count(20)
        assert page.evaluate("document.body.scrollWidth") <= width
        page.locator(".card").filter(has_text=title).locator(".view").first.click()
        expect(page.locator("dialog").first).to_contain_text(title)
        page.go_back()
        page.wait_for_selector("dialog",state="hidden")
    browser.close()
    print("Catalog RU/EN PASS")

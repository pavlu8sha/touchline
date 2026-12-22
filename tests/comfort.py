"""Questions, undo and plan settings on a phone."""
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    p = b.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    native = []
    p.on("dialog", lambda d: (native.append(d.message), d.dismiss()))
    click = lambda name: p.get_by_role("button", name=name, exact=True).first.click()
    draft = lambda: p.evaluate("JSON.parse(localStorage['touchline.v2']).draft")
    ask = p.locator("dialog.ask")
    toast = p.locator(".toast")
    p.goto("http://127.0.0.1:43219/?studio=1")

    # Closing a drill keeps the place in the catalogue.
    p.evaluate("scrollTo(0, 900)")
    p.locator(".view").nth(8).click()
    here = p.evaluate("scrollY")
    p.go_back()
    expect(p.locator("dialog").first).to_be_hidden()
    p.wait_for_timeout(300)
    assert abs(p.evaluate("scrollY") - here) < 5
    p.evaluate("scrollTo(0, 0)")

    # An accidental add can be taken back.
    p.locator(".plus").first.click()
    toast.get_by_role("button", name="Отменить").click()
    assert draft()["blocks"] == []

    p.locator(".planTab").click()
    # Settings are open while the plan is empty and fold away afterwards.
    expect(p.get_by_label("Team", exact=True)).to_be_visible()
    click("Пример на 60 минут →")
    blocks = p.locator("aside .block")
    expect(blocks).to_have_count(6)
    expect(p.get_by_label("Team", exact=True)).to_be_hidden()
    p.locator(".settings").click()
    expect(p.get_by_label("Team", exact=True)).to_be_visible()

    # Removing a block is undone in place, until something else changes.
    before = draft()
    p.get_by_role("button", name="Remove").nth(1).click()
    expect(blocks).to_have_count(5)
    toast.get_by_role("button", name="Отменить").click()
    expect(blocks).to_have_count(6)
    assert draft() == before
    p.get_by_role("button", name="Remove").first.click()
    p.get_by_label("Title", exact=True).fill("Другое")
    expect(toast.get_by_role("button", name="Отменить")).to_have_count(0)
    assert len(draft()["blocks"]) == 5

    # An unsaved draft asks, a saved one does not. Cancel and Escape keep it.
    click("Новый")
    expect(ask).to_be_visible()
    p.screenshot(path="/tmp/ask.png")
    click("Отмена")
    expect(ask).to_have_count(0)
    click("Новый")
    p.keyboard.press("Escape")
    expect(ask).to_have_count(0)
    expect(blocks).to_have_count(5)
    # A question goes stale when another window writes.
    click("Новый")
    keep = p.evaluate("localStorage['touchline.v2']")
    p.evaluate("localStorage['touchline.v2'] += ' '")
    ask.get_by_role("button", name="Заменить").click()
    expect(ask).to_contain_text("Данные обновились")
    p.evaluate("v => { localStorage['touchline.v2'] = v }", keep)
    click("Отмена")
    expect(blocks).to_have_count(5)
    click("Сохранить")
    click("Новый")
    expect(blocks).to_have_count(0)
    expect(ask).to_have_count(0)

    # Deleting a plan asks in the app style.
    click("Планы")
    click("Delete")
    ask.get_by_role("button", name="Удалить").click()
    expect(p.locator("main article")).to_have_count(0)
    assert p.evaluate("document.body.scrollWidth <= innerWidth")
    assert not native, native
    assert not errors, errors
    b.close()
print("comfort: OK")

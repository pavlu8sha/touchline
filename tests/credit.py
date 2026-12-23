"""Author, version and permission of a drawing, from the coach to the recipient."""
import os
import shutil
from playwright.sync_api import sync_playwright, expect

HOME = os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219/?studio=1")
OUT = os.getenv("SCREEN_DIR", "/tmp")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    errors = []

    def phone(url=HOME, width=390):
        p = b.new_context(viewport={"width": width, "height": 844}, has_touch=True).new_page()
        p.set_default_timeout(8000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.goto(url)
        return p

    def click(p, name):
        p.locator("button:visible").and_(p.get_by_role("button", name=name, exact=True)).first.click()

    saved = lambda p: p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    fits = lambda p: p.evaluate("document.querySelector('dialog[open]').scrollWidth <= innerWidth")

    def adapt(p):
        """Open the first card, change it on the board and keep it."""
        p.locator(".card .view").first.click()
        click(p, "Мой вариант")
        click(p, "В каталог")
        expect(p.locator("dialog[open]")).to_have_count(0)

    coach = phone()
    adapt(coach)
    assert saved(coach)["own"][0]["credit"] == {
        "author": "", "version": 1, "remix": True, "from": "Touchline"}
    adapt(coach)
    assert saved(coach)["own"][0]["credit"]["version"] == 2

    coach.locator(".card .view").first.click()
    click(coach, "Отправить ссылкой")
    link = coach.get_by_label("Ссылка на схему")
    expect(link).to_have_count(0)
    coach.get_by_label("Автор").fill("Тренер Тест")
    expect(link).not_to_have_value("")
    free = link.input_value()
    coach.get_by_label("Можно менять и отправлять дальше").uncheck()
    expect(link).not_to_have_value("")
    coach.wait_for_timeout(300)
    strict = link.input_value()
    assert strict != free
    assert fits(coach)
    coach.screenshot(path=f"{OUT}/Credit-send.png")
    link.focus()
    coach.wait_for_function("JSON.parse(localStorage['touchline.v2']).author === 'Тренер Тест'")
    assert saved(coach)["own"][0]["credit"]["remix"] is False

    # Not to be changed: no change and send buttons, the author stays.
    guest = phone(strict, 360)
    expect(guest.locator("dialog .origin")).to_contain_text("Тренер Тест · v2")
    assert fits(guest)
    guest.wait_for_timeout(400)
    guest.screenshot(path=f"{OUT}/Credit-got.png")
    click(guest, "Забрать себе")
    guest.locator(".card .view").first.click()
    expect(guest.locator("dialog .origin")).to_contain_text("Автор просит не менять")
    expect(guest.get_by_role("button", name="Мой вариант", exact=True)).to_have_count(0)
    expect(guest.get_by_role("button", name="Отправить ссылкой", exact=True)).to_have_count(0)
    click(guest, "В план")
    guest.locator(".planTab").first.click()
    guest.locator("aside [aria-label=Edit]:visible").first.click()
    expect(guest.get_by_text("Автор просит не менять эту схему")).to_be_visible()

    # Free to change: the copy is the guest's own and names its source.
    guest = phone(free)
    click(guest, "Забрать себе")
    adapt(guest)
    assert saved(guest)["own"][0]["credit"] == {
        "author": "", "version": 1, "remix": True, "from": "Тренер Тест · v2"}
    assert not errors, errors
    b.close()
print("credit: OK")

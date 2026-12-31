"""Guides on the board, folders, a link to one drawing and the GIF."""
import shutil
from playwright.sync_api import sync_playwright, expect

HOME = "http://127.0.0.1:43219/?studio=1"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    errors = []

    def device(width=390, height=844):
        c = b.new_context(viewport={"width": width, "height": height}, has_touch=width < 500, accept_downloads=True)
        p = c.new_page()
        p.set_default_timeout(8000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        return p

    def click(p, name):
        p.locator("button:visible").and_(p.get_by_role("button", name=name, exact=True)).first.click()

    saved = lambda p: p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    fits = lambda p: p.evaluate("(document.querySelector('dialog[open]')||document.documentElement).scrollWidth <= innerWidth")

    p = device()
    p.goto(HOME)
    click(p, "Нарисовать")
    board = p.locator(".board")
    box = board.bounding_box()
    for x, y in [(0.3, 0.3), (0.5, 0.6)]:
        p.mouse.click(box["x"] + box["width"] * x, box["y"] + box["height"] * y)
    click(p, "Трети поля")
    click(p, "Коридоры и полуфланги")
    expect(board.locator(".guides rect")).to_have_count(2)
    p.screenshot(path="/tmp/s/guides.png")
    click(p, "Кадр")
    grab = board.bounding_box()
    p.mouse.move(grab["x"] + grab["width"] * 0.3, grab["y"] + grab["height"] * 0.3)
    p.mouse.down()
    p.mouse.move(grab["x"] + grab["width"] * 0.7, grab["y"] + grab["height"] * 0.4, steps=5)
    p.mouse.up()
    p.get_by_label("Название", exact=True).fill("Выход через полуфланг")
    click(p, "В каталог")
    expect(p.locator("dialog[open]")).to_have_count(0)
    assert saved(p)["own"][0]["guides"] == ["thirds", "lanes"]

    # File it, and a catalogue drill too.
    p.locator(".card .view").first.click()
    p.locator(".folderPicker summary").click()
    p.get_by_label("Новая папка").fill("Выход из обороны")
    click(p, "Создать")
    expect(p.locator(".folderPicker .chip.selected")).to_have_text("Выход из обороны")
    p.get_by_label("Новая папка").fill("выход из обороны")
    click(p, "Создать")
    expect(p.locator(".folderPicker [role=alert]")).to_be_visible()
    p.wait_for_timeout(300)
    assert fits(p)
    p.screenshot(path="/tmp/s/folder.png")
    with p.expect_download(timeout=60000) as d:
        click(p, "Скачать GIF")
    d.value.save_as("/tmp/s/Touchline.gif")

    # The link opens for a newcomer, who keeps a copy.
    click(p, "Отправить ссылкой")
    p.get_by_label("Автор").fill("Тренер Тест")
    field = p.get_by_label("Ссылка на схему")
    expect(field).not_to_have_value("")
    link = field.input_value()
    assert "#drill=" in link and "обороны" not in link
    guest = device()
    guest.goto(link)
    expect(guest.get_by_role("heading", name="Выход через полуфланг")).to_be_visible()
    expect(guest.locator("dialog .guides")).to_be_visible()
    assert fits(guest)
    guest.wait_for_timeout(300)
    guest.screenshot(path="/tmp/s/scheme.png")
    click(guest, "Забрать себе")
    expect(guest.locator("dialog[open]")).to_have_count(0)
    assert saved(guest)["own"][0]["name"] == "Выход через полуфланг"
    assert "#" not in guest.url
    assert "folders" not in saved(guest)
    guest.goto("about:blank")
    guest.goto(link[:-12])
    expect(guest.get_by_text("Ссылка на схему повреждена")).to_be_visible()

    # Folder in the library: open, rename, delete with undo.
    p.locator("dialog [aria-label=Close]").click()
    p.locator(".folderBar .chip").click()
    expect(p.locator(".card")).to_have_count(1)
    assert fits(p)
    p.screenshot(path="/tmp/s/library.png")
    p.get_by_label("Переименовать папку").click()
    p.get_by_label("Название папки").fill("Первая фаза")
    p.locator(".folderBar form button").click()
    expect(p.locator(".folderBar .chip")).to_contain_text("Первая фаза · 1")
    p.get_by_label("Удалить папку").click()
    p.locator("dialog.ask").get_by_role("button", name="Удалить").click()
    expect(p.locator(".folderBar")).to_have_count(0)
    assert len(saved(p)["own"]) == 1
    click(p, "Отменить")
    expect(p.locator(".folderBar .chip")).to_be_visible()

    # A catalogue drill opens from the link as the original card.
    p.locator(".switch button").first.click()
    p.locator(".card .view").nth(3).click()
    name = p.locator("dialog h2").inner_text()
    click(p, "Отправить ссылкой")
    expect(field).not_to_have_value("")
    short = field.input_value()
    wide = device(1280, 900)
    wide.goto(short + "")
    expect(wide.locator("dialog h2")).to_have_text(name)
    expect(wide.locator(".folderPicker")).to_be_visible()
    assert not errors, errors
    b.close()
print("PASS")

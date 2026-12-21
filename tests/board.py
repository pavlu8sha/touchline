"""Tactical board on a phone: draw, grab, swipe a line, restore, save."""
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    p = b.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    click = lambda name: p.get_by_role("button", name=name, exact=True).first.click()
    tool = lambda name: p.locator(".palette").get_by_role("button", name=name, exact=True).click()
    p.goto("http://127.0.0.1:43219/?studio=1")
    click("Нарисовать")
    board = p.locator(".board")
    p.wait_for_function("document.querySelector('dialog').getAnimations().length === 0")
    # The field and every tool fit on the first screen.
    last = p.get_by_role("button", name="Ластик", exact=True).bounding_box()
    assert last["y"] + last["height"] < 844, last
    r = board.bounding_box()
    at = lambda x, y: (r["x"] + r["width"] * x, r["y"] + r["height"] * y)

    def drag(a, z):
        p.mouse.move(*at(*a))
        p.mouse.down()
        p.mouse.move(*at((a[0] + z[0]) / 2, (a[1] + z[1]) / 2))
        p.mouse.move(*at(*z))
        p.mouse.up()

    circles = p.locator(".board svg circle[fill='#143457']")
    p.mouse.click(*at(0.3, 0.5))
    p.mouse.click(*at(0.5, 0.3))
    expect(circles).to_have_count(2)
    # An existing player moves without switching tools, and undo puts it back.
    where = lambda: p.locator(".board svg g[transform]").first.get_attribute("transform")
    before = where()
    drag((0.3, 0.5), (0.2, 0.7))
    expect(circles).to_have_count(2)
    assert where() != before
    click("Undo")
    assert where() == before
    # A tap alone selects and leaves no undo step behind.
    p.mouse.click(*at(0.5, 0.3))
    click("Удалить фигуру")
    expect(circles).to_have_count(1)
    click("Undo")
    expect(circles).to_have_count(2)
    # Lines work by swipe and by two taps.
    lines = p.locator(".board svg path[marker-end]")
    tool("Пас")
    drag((0.3, 0.5), (0.5, 0.3))
    expect(lines).to_have_count(1)
    p.mouse.click(*at(0.6, 0.6))
    p.mouse.click(*at(0.8, 0.6))
    expect(lines).to_have_count(2)
    tool("Ластик")
    p.mouse.click(*at(0.8, 0.6))
    expect(lines).to_have_count(1)
    active = p.locator(".palette [aria-pressed=true]")
    expect(active).to_have_css("background-color", "rgb(16, 44, 48)")
    p.screenshot(path="/tmp/board.png")
    # Closing by accident keeps the drawing.
    p.go_back()
    expect(p.locator("dialog")).to_be_hidden()
    click("Нарисовать")
    expect(circles).to_have_count(2)
    expect(p.get_by_text("Вернули незаконченную схему")).to_be_visible()
    # A name is enough to save.
    p.get_by_label("Название", exact=True).fill("Тест доски")
    click("В каталог и план")
    expect(p.locator("aside .block")).to_have_count(1)
    p.get_by_role("button", name="Упражнения", exact=True).first.click()
    click("Нарисовать")
    expect(circles).to_have_count(0)
    tool("Красные")
    p.wait_for_function("document.querySelector('dialog').getAnimations().length === 0")
    r = board.bounding_box()
    p.mouse.click(*at(0.5, 0.5))

    assert p.evaluate("document.querySelector('dialog').scrollWidth <= innerWidth")
    assert not errors, errors
    b.close()
print("board: OK")

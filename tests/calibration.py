"""From a match frame to the tactical board. Needs ffmpeg, Python Playwright and Chromium."""
import os, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright

frame = os.path.join(tempfile.mkdtemp(), "frame.png")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
                "color=0x2f7d4f:size=1280x720", "-frames:v", "1", frame], check=True)
shots = os.getenv("SCREEN_DIR", "/tmp")
def see(x, y):
    """A camera in the stand, the same as in calibration.test.ts."""
    depth = 40 + (68 - y)
    return .5 + (x - 52.5) * .4 / depth, .1 + 26 / depth
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 1440, "height": 1300})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(8000)
    p.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219"))
    def click(label):
        p.get_by_role("button", name=label, exact=True).first.click()
    def marks():
        return p.evaluate("JSON.parse(localStorage['touchline.v2']).reviews[0].marks")
    def tap(x, y):
        p.locator(".sketch").scroll_into_view_if_needed()
        q = p.evaluate("""([x, y]) => {
          const s = document.querySelector('.sketch'), v = s.viewBox.baseVal,
            q = new DOMPoint(x * v.width, y * v.height).matrixTransform(s.getScreenCTM());
          return [q.x, q.y] }""", see(x, y))
        p.mouse.click(*q)
    def pin(name, x, y):
        p.get_by_role("group", name="Точки поля").get_by_role("button", name=name, exact=True).click()
        assert "Теперь покажите на кадре" in p.inner_text(".matching")
        tap(x, y)
    board = p.get_by_role("button", name="Открыть на доске", exact=True)

    click("Разбор видео")
    p.get_by_label("Название разбора").fill("U12 · прессинг")
    p.get_by_label("Или кадр матча").set_input_files(frame)
    p.wait_for_selector("img.screen")
    p.get_by_label("Заметка к метке").fill("Поздно вышли на защитника")
    click("Рисовать")
    tap(20, 34); tap(35, 14)
    click("Красный"); tap(30, 30)
    click("Связка"); tap(20, 34); tap(35, 34); click("Завершить")
    assert "м" not in p.locator(".sketch").text_content()
    click("На доску")
    assert "Нужно ещё точек: 4" in p.inner_text(".matching") and board.is_disabled()
    pin("Угол штрафной вверху, левая", 16.5, 13.84)
    pin("Угол штрафной внизу, левая", 16.5, 54.16)
    pin("Средняя линия вверху", 52.5, 0)
    assert "Нужно ещё точек: 1" in p.inner_text(".matching") and board.is_disabled()
    # A wrong fourth point is caught, then corrected in place
    pin("Средняя линия внизу", 52.5, 5)
    assert board.is_disabled()
    pin("Средняя линия внизу", 52.5, 68)
    assert "Поле найдено" in p.inner_text(".matching"), p.inner_text(".matching")
    assert len(marks()[0]["pitch"]["points"]) == 4
    assert p.locator(".matching .who").count() == 3
    assert "15 м" in p.locator(".sketch").text_content()
    p.get_by_label("Длина поля, м").fill("52.5"); p.keyboard.press("Tab")
    p.wait_for_function("document.querySelector('.sketch').textContent.includes('8 м')")
    p.get_by_label("Длина поля, м").fill("105"); p.keyboard.press("Tab")
    p.wait_for_function("document.querySelector('.sketch').textContent.includes('15 м')")
    p.screenshot(path=os.path.join(shots, "Touchline-match-pitch.png"))
    for width in [360, 768]:
        p.set_viewport_size({"width": width, "height": 800})
        assert p.evaluate("document.body.scrollWidth") <= width, width
        p.screenshot(path=os.path.join(shots, f"Touchline-match-{width}.png"), full_page=True)
    p.set_viewport_size({"width": 1440, "height": 1300})
    board.click()
    p.wait_for_selector("dialog[open] .editor")
    p.screenshot(path=os.path.join(shots, "Touchline-match-board.png"))
    assert p.locator("dialog[open] input").first.input_value() == "U12 · прессинг"
    click("В каталог и план")
    data = p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    d = data["own"][0]
    assert [x["type"] for x in d["frames"][0]] == ["blue", "blue", "red"]
    blue = d["frames"][0][0]
    assert abs(blue["x"] - 58) <= 2 and abs(blue["y"] - 75) <= 2, blue
    assert d["rules"] == "Поздно вышли на защитника" and data["draft"]["blocks"][-1]["exercise"]["id"] == d["id"]
    # The next drawing on the same picture already knows the pitch
    p.reload()
    click("Разбор видео")
    p.locator(".reviewItem button").first.click()
    p.wait_for_selector("img.screen")
    click("Рисовать")
    click("На доску")
    assert "Поле найдено" in p.inner_text(".matching") and board.is_disabled()
    click("English")
    assert "Pitch found" in p.inner_text(".matching")
    assert not errors, errors
    b.close()
    print("PASS")

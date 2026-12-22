"""Drawing over a match frame and a video. Needs ffmpeg, Python Playwright and Chromium."""
import os, shutil, struct, subprocess, tempfile
from playwright.sync_api import sync_playwright

folder = tempfile.mkdtemp()
clip, frame = os.path.join(folder, "match.webm"), os.path.join(folder, "frame.png")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
                "color=0x2f7d4f:size=640x360:rate=10", "-t", "20", "-c:v", "libvpx", clip], check=True)
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
                "color=0x2f7d4f:size=1200x900", "-frames:v", "1", frame], check=True)
shots = os.getenv("SCREEN_DIR", "/tmp")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 1440, "height": 1100})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(8000)
    p.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219"))
    def click(label):
        p.get_by_role("button", name=label, exact=True).first.click()
    def marks(i=0):
        return p.evaluate("i => JSON.parse(localStorage['touchline.v2']).reviews[i].marks", i)
    def at(x, y):
        """Fractions of the picture, which may be narrower than its box."""
        return p.evaluate("""([x, y]) => {
          const s = document.querySelector('.sketch'), v = s.viewBox.baseVal,
            q = new DOMPoint(x * v.width, y * v.height).matrixTransform(s.getScreenCTM());
          return [q.x, q.y] }""", [x, y])
    def tap(x, y):
        p.mouse.click(*at(x, y))
    def drag(a, b_):
        p.mouse.move(*at(*a)); p.mouse.down(); p.mouse.move(*at(.5, .5)); p.mouse.move(*at(*b_)); p.mouse.up()

    # A screenshot of a match, 4:3 inside a 16:9 box
    click("Разбор видео")
    p.get_by_label("Название разбора").fill("U12 · выход из обороны")
    p.get_by_label("Или кадр матча").set_input_files(frame)
    p.wait_for_selector("img.screen")
    click("Рисовать")
    p.wait_for_selector(".sketch.editing")
    p.locator(".sketch").scroll_into_view_if_needed()
    tap(.25, .5)
    drag((.3, .5), (.7, .4))
    first = marks()[0]["draw"]
    assert [s["kind"] for s in first] == ["ring"] * 2
    click("Отменить")
    assert len(marks()[0]["draw"]) == 1
    click("Прожектор"); tap(.75, .6)
    click("Передача"); tap(.4, .4)
    assert "Проведите" in p.inner_text(".sketchBar")
    drag((.27, .5), (.72, .58))
    click("Белый"); click("Рывок"); drag((.3, .8), (.55, .7))
    click("Зона"); tap(.4, .2); tap(.6, .2); tap(.62, .35); tap(.38, .35); click("Завершить")
    click("Связка"); tap(.1, .3); tap(.15, .6); tap(.12, .85); click("Завершить")
    click("Текст"); tap(.5, .1)
    assert "Сначала напишите" in p.inner_text(".sketchBar")
    p.get_by_label("Текст на кадре").fill("Свободная зона"); tap(.5, .28)
    draw = marks()[0]["draw"]
    assert [s["kind"] for s in draw] == ["ring", "spot", "pass", "run", "zone", "link", "text"]
    assert [round(n, 2) for n in draw[0]["points"][0]] == [.25, .5]
    assert [round(n, 2) for n in draw[2]["points"][1]] == [.72, .58]
    assert draw[3]["color"] == 1 and len(draw[4]["points"]) == 4
    p.screenshot(path=os.path.join(shots, "Touchline-sketch-frame.png"))
    # Move, recolour and delete one shape
    click("Сдвинуть"); drag((.25, .5), (.2, .7))
    moved = marks()[0]["draw"][0]
    assert [round(n, 2) for n in moved["points"][0]] == [.2, .7], moved
    click("Красный")
    assert marks()[0]["draw"][0]["color"] == 2
    click("Удалить фигуру")
    assert len(marks()[0]["draw"]) == 6
    p.keyboard.press("Control+z")
    assert len(marks()[0]["draw"]) == 7
    with p.expect_download() as d:
        click("Скачать кадр")
    png = open(d.value.path(), "rb").read()
    assert png[:4] == b"\x89PNG" and struct.unpack(">II", png[16:24]) == (1200, 900)
    shutil.copy(d.value.path(), os.path.join(shots, "Touchline-sketch-export.png"))
    click("Готово")
    assert p.locator(".sketch g[data-shape]").count() == 7 and not p.locator(".sketch.editing").count()
    # The frame and its drawing are still here after a reload, outside the JSON library
    assert len(p.evaluate("localStorage['touchline.v2']")) < 20000
    p.reload()
    click("Разбор видео")
    p.locator(".reviewItem button").first.click()
    p.wait_for_selector("img.screen")
    p.locator(".marks .at").first.click()
    assert p.locator(".sketch g[data-shape]").count() == 7
    for width in [360, 768]:
        p.set_viewport_size({"width": width, "height": 800})
        p.get_by_role("button", name="Рисунок", exact=True).click()
        assert p.evaluate("document.body.scrollWidth") <= width, width
        p.screenshot(path=os.path.join(shots, f"Touchline-sketch-{width}.png"), full_page=True)
        click("Готово")
    p.set_viewport_size({"width": 1440, "height": 1100})
    click("← Все разборы")

    # A video stops on the drawing and goes on by itself
    p.get_by_label("Или видео с устройства").set_input_files(clip)
    p.wait_for_selector("text=Видео хранится только на вашем устройстве")
    assert p.get_by_role("button", name="Рисовать", exact=True).is_disabled()
    p.get_by_label("Файл видео").set_input_files(clip)
    p.wait_for_function("document.querySelector('video.screen')?.readyState >= 1")
    p.evaluate("document.querySelector('video.screen').currentTime = 6")
    p.wait_for_function("!document.querySelector('video.screen').seeking")
    p.get_by_label("Заметка к метке").fill("Поздний прессинг")
    click("Рисовать")
    tap(.5, .5)
    click("Готово")
    m = marks()[0]
    assert m["at"] == 6 and m["note"] == "Поздний прессинг" and len(m["draw"]) == 1
    assert not p.locator(".sketch").count()
    p.locator(".marks .at").first.click()
    p.wait_for_selector(".sketch g[data-shape]")
    state = p.evaluate("(v => [v.paused, v.currentTime])(document.querySelector('video.screen'))")
    assert state[0] and abs(state[1] - 6) < .11, state
    p.wait_for_selector(".sketch", state="detached")
    p.wait_for_function("(v => !v.paused && v.currentTime > 6.3)(document.querySelector('video.screen'))")
    assert not p.locator(".sketch").count()
    # Pressing play cuts the pause short
    p.locator(".marks .at").first.click()
    p.wait_for_selector(".sketch g[data-shape]")
    p.evaluate("document.querySelector('video.screen').play()")
    p.wait_for_selector(".sketch", state="detached", timeout=1500)
    click("← Все разборы")
    # Pasted screenshot
    p.evaluate("""async () => {
      const c = document.createElement('canvas'); c.width = 320; c.height = 180; c.getContext('2d').fillRect(0, 0, 320, 180);
      const blob = await new Promise(r => c.toBlob(r)), d = new DataTransfer();
      d.items.add(new File([blob], 'image.png', { type: 'image/png' }));
      window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) }""")
    p.wait_for_selector("img.screen")
    click("English")
    click("Draw")
    assert "Spotlight" in p.inner_text(".sketchBar")
    assert not errors, errors
    b.close()
    print("PASS")

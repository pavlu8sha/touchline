"""Run with a production build served on a dedicated localhost origin."""
import os
import shutil
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 1440, "height": 960})
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on("dialog", lambda d: d.accept())
    p.set_default_timeout(4000)
    p.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219"))
    p.evaluate("navigator.serviceWorker.ready")
    p.wait_for_function("!!navigator.serviceWorker.controller")

    def click(text):
        p.get_by_role("button", name=text, exact=True).first.click()

    def capture(name):
        if os.getenv("SCREEN_DIR"):
            p.screenshot(path=os.path.join(os.environ["SCREEN_DIR"], name+".png"))

    assert p.locator(".card").count() >= 13
    capture("Touchline-desktop")
    for width in [320, 390, 768, 1024]:
        p.set_viewport_size({"width": width, "height": 844})
        for language in ["English", "Русский"]:
            assert p.evaluate("document.body.scrollWidth") <= width, width
            if width == 390 and language == "English":
                capture("Touchline-phone")
            p.locator(".view").first.click()
            p.go_back()
            p.wait_for_selector("dialog", state="hidden")
            click(language)

    p.set_viewport_size({"width": 1440, "height": 960})
    p.locator(".view").first.click()
    click("Мой вариант")
    p.locator(".editor input").first.fill("Рондо · первый пас")
    click("Кадр")
    rect = p.locator(".board").bounding_box()
    p.mouse.move(rect["x"]+rect["width"]*54/300, rect["y"]+rect["height"]*105/150)
    p.mouse.down()
    p.mouse.move(rect["x"]+rect["width"]*.32, rect["y"]+rect["height"]*.62, steps=5)
    p.mouse.up()
    click("Зона")
    for x,y in [(.36,.33),(.65,.73)]:
        p.locator(".board").click(position={"x":rect["width"]*x,"y":rect["height"]*y})
    capture("Touchline-editor")
    with p.expect_download() as motion:
        click("Анимация SVG")
    svg = motion.value.path().read_text()
    assert "animateTransform" in svg
    if os.getenv("SCREEN_DIR"):
        shutil.copy(motion.value.path(), os.path.join(os.environ["SCREEN_DIR"],"Touchline-motion.svg"))
    click("Анимация")
    p.wait_for_timeout(350)
    assert not errors, errors
    click("В каталог и план")
    p.wait_for_selector("dialog", state="hidden")
    p.locator('[aria-label=Title]').fill("Игра в опорной зоне")
    p.locator('[aria-label=Date]').fill("2026-01-01")
    click("Сохранить")
    p.reload()
    assert p.locator(".block").count() == 1
    assert p.evaluate("JSON.parse(localStorage['touchline.v2']).own[0].frames[1][0].x") != 54
    click("Записать в журнал")
    p.locator(".log textarea").fill("Test")
    click("В журнал")
    p.wait_for_selector("dialog", state="hidden")
    assert "Test" in p.inner_text("main")
    click("Календарь")
    p.locator("main input[type=date]").fill("2026-01-01")
    assert p.locator("main article").count() == 2
    click("Мои данные")
    with p.expect_download() as download:
        click("Скачать JSON")
    path = download.value.path()
    p.locator("input[type=file]").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b"{}"})
    p.wait_for_selector(".toast")
    assert p.evaluate("JSON.parse(localStorage['touchline.v2']).log.length") == 1
    p.locator("input[type=file]").set_input_files(path)
    click("Заменить библиотеку")
    click("Методика")
    click("В календарь · 3 занятия")
    assert p.locator("main article").count() == 1
    click("Методика")
    click("Под давлением · 60 мин")
    click("PDF")
    p.wait_for_selector("dialog[open]")
    p.pdf(path=os.path.join(os.getenv("SCREEN_DIR","/tmp"),"Touchline-session.pdf"),format="A4",margin={"top":"12mm","left":"12mm","bottom":"12mm","right":"12mm"})
    click("Close")
    p.context.set_offline(True)
    p.reload()
    p.wait_for_selector(".card")
    assert p.locator(".block").count() == 6
    assert not errors, errors
    print("PASS")
    b.close()

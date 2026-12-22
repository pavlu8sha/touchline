"""Run with a production build served on a dedicated localhost origin."""
import os
import shutil
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 1440, "height": 960})
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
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
    p.get_by_text("Скачать схему и видео",exact=True).click()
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
    p.locator(".planThumbs button").first.click()
    click("Карточки")
    assert p.locator("dialog .film svg").count() == 1
    click("Close")
    p.wait_for_selector("dialog", state="hidden")
    click("Календарь")
    p.locator("main input[type=date]").fill("2026-01-01")
    assert p.locator("main article").count() == 2
    click("Мои данные")
    with p.expect_download() as download:
        click("Скачать JSON")
    path = download.value.path()
    p.locator("input[type=file]:not([aria-label])").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b"{}"})
    p.wait_for_selector(".toast")
    assert p.evaluate("JSON.parse(localStorage['touchline.v2']).log.length") == 1
    p.locator("input[type=file]:not([aria-label])").set_input_files(path)
    click("Заменить библиотеку")
    click("Методика")
    click("В календарь · 3 занятия")
    expect(p.locator("main article")).to_have_count(1)
    click("Методика")
    click("Под давлением · 60 мин")
    click("Конспект")
    p.wait_for_selector("dialog[open]")
    for i, name in enumerate(["Таблица", "На поле", "Карточки"]):
        click(name)
        if i == 1:
            p.locator(".lightToggle input").check()
        if i == 2:
            p.locator(".lightToggle input").uncheck()
        assert p.locator(f"dialog .v{i} section").count() == 6
        assert "58–60" in p.inner_text("dialog")
        p.pdf(path=os.path.join(os.getenv("SCREEN_DIR","/tmp"), f"Touchline-{i}.pdf"), format="A4", print_background=True, prefer_css_page_size=True)
        p.set_viewport_size({"width": 375, "height": 810})
        assert p.evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth")
        p.set_viewport_size({"width": 1440, "height": 960})
    click("Close")
    p.wait_for_selector("dialog", state="hidden")
    p.locator('[aria-label="Этап занятия"]').first.fill("Тест этапа")
    p.reload()
    click("English")
    click("Outline")
    for label in ["Table", "Pitchside", "Cards"]:
        click(label)
        assert "Тест этапа" in p.inner_text("dialog")
        assert "60 min" in p.inner_text("dialog")
    p.go_back()
    p.wait_for_selector("dialog", state="hidden")
    original = p.evaluate("JSON.parse(localStorage['touchline.v2']).draft")
    click("Adapt to squad and time")
    p.wait_for_selector("dialog.adapt[open]")
    p.get_by_label("Players", exact=True).last.fill("8")
    p.get_by_label("Minutes", exact=True).last.fill("45")
    p.locator("dialog .stock input").first.fill("2")
    assert "45 / 45" in p.inner_text("dialog")
    assert "Short" in p.inner_text("dialog")
    replacement = p.locator("dialog select")
    if replacement.count():
        replacement.first.select_option(index=replacement.first.locator("option").count()-1)
    capture("Touchline-adapt")
    p.set_viewport_size({"width": 375, "height": 810})
    assert p.evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth")
    p.set_viewport_size({"width": 1440, "height": 960})
    click("Create copy")
    p.wait_for_selector("dialog", state="hidden")
    state = p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    copy = state["draft"]
    assert copy["id"] != original["id"] and copy["players"] == 8 and copy["time"] == 45
    assert sum(b["min"] for b in copy["blocks"]) == 45
    assert copy["stock"] == {"balls": 2}
    kept = [q for q in state["plans"] if q["id"] == original["id"]]
    assert kept and kept[0]["time"] == 60 and kept[0]["players"] == 12
    assert "45 / 45" in p.inner_text("aside")
    assert "Short" in p.inner_text("aside")
    # Phone: one screen at a time, reached from the bottom bar
    p.set_viewport_size({"width": 390, "height": 844})
    assert p.locator("main").is_visible() and not p.locator("aside").is_visible()
    p.locator(".planTab").click()
    assert p.locator("aside").is_visible() and not p.locator("main").is_visible()
    first = p.locator(".stepper input").first
    before = int(first.input_value())
    click("More minutes")
    expect(first).to_have_value(str(before + 1))
    click("Fewer minutes")
    expect(first).to_have_value(str(before))
    capture("Touchline-phone-plan")
    click("More")
    assert p.locator(".tabs button:visible").count() == 5
    click("Journal")
    assert p.locator("main").is_visible() and not p.locator(".tabs").is_visible()
    click("Drills")
    p.locator(".view").first.click()
    p.wait_for_selector("dialog.view[open]")
    p.evaluate("Promise.all(document.querySelector('dialog').getAnimations().map(a => a.finished))")
    box = p.locator("dialog.view > .pitch").bounding_box()
    assert box["x"] >= 12 and box["x"] + box["width"] <= 378 and box["height"] > 150, box
    add = p.get_by_role("button", name="Add to plan", exact=True)
    assert add.bounding_box()["y"] + add.bounding_box()["height"] <= 844
    p.go_back()
    p.wait_for_selector("dialog", state="hidden")
    p.set_viewport_size({"width": 1440, "height": 960})
    p.context.set_offline(True)
    p.reload()
    p.wait_for_selector(".card")
    assert p.locator(".block").count() == 6
    assert not errors, errors
    print("PASS")
    b.close()

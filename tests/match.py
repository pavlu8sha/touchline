"""Set a match line-up: places, bench, numbers, changes, minutes, sheet."""
import shutil
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    errors = []
    for width, height in [(390, 844), (1280, 900)]:
        c = b.new_context(viewport={"width": width, "height": height}, has_touch=width < 500, accept_downloads=True)
        p = c.new_page()
        p.set_default_timeout(6000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        click = lambda name: p.get_by_role("button", name=name, exact=True).first.click()
        saved = lambda: p.evaluate("JSON.parse(localStorage['touchline.v2'])")
        shot = lambda name, **k: p.screenshot(path=f"/tmp/match-{name}-{width}.png", **k)
        p.goto("http://127.0.0.1:43219/")
        if width < 500:
            click("Ещё")
        click("Группы")
        p.get_by_label("Название группы").fill("U9 Тест")
        names = [f"Игрок {i}" for i in range(1, 10)] + ["Константин Длиннофамильный"]
        p.get_by_label("Игроки, каждый с новой строки").fill("\n".join(names))
        click("Создать группу · 10")
        click("Состав на матч")
        p.get_by_label("Соперник").fill("Синие <U9> & Ко")
        p.get_by_label("Начало").fill("11:30")
        click("Заполнить по порядку")
        ids = [x["id"] for x in saved()["teams"][0]["players"]]
        m = lambda: saved()["matches"][0]
        assert [s["player"] for s in m()["spots"]] == ids[:7]

        # A substitute takes a place, the one who was there goes to the bench.
        p.locator(".bench .chip").last.click()
        grip = p.locator(".lineup .grip")
        grip.nth(6).click()
        assert m()["spots"][6]["player"] == ids[9]
        assert ids[6] in m()["bench"]
        # A number, typed for the chosen player.
        grip.nth(6).click()
        p.get_by_label("Номер", exact=True).fill("10")
        p.get_by_label("Номер", exact=True).blur()
        assert saved()["teams"][0]["players"][9]["number"] == 10
        grip.nth(6).click()
        # Dragging moves the place only.
        old = m()["spots"][4]
        grip.nth(4).scroll_into_view_if_needed()
        box = grip.nth(4).bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        p.mouse.move(x, y)
        p.mouse.down()
        p.mouse.move(x + 20, y - 30, steps=4)
        p.mouse.up()
        new = m()["spots"][4]
        assert new["player"] == old["player"] and new["y"] < old["y"] and new["x"] > old["x"]

        # One change by hand, then even time.
        p.get_by_label("Минута замены").fill("20")
        p.get_by_label("Уходит").select_option(label="Игрок 2")
        p.get_by_label("Выходит").select_option(label="Игрок 8")
        p.locator(".subForm button").click()
        expect(p.locator(".subs li")).to_have_count(1)
        p.get_by_text("Сыгранные минуты").click()
        expect(p.locator(".minutes li").filter(has_text="Игрок 8").locator("b")).to_have_text("30")
        click("Поровну времени всем")
        p.locator("dialog.ask").get_by_role("button", name="Заменить").click()
        expect(p.locator(".subs li").nth(1)).to_be_visible()
        expect(p.locator(".subs .warn")).to_have_count(0)
        assert len(m()["subs"]) > 1
        p.get_by_label("Задание на матч").fill("Прессинг после потери 5 секунд.\nВратарь начинает коротко.")
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        p.evaluate("scrollTo(0, 0)")
        shot("page", full_page=True)

        with p.expect_download() as d:
            click("Скачать картинкой")
        d.value.save_as(f"/tmp/match-sheet-{width}.png")
        assert d.value.suggested_filename.endswith(".png")
        p.pdf(path=f"/tmp/match-{width}.pdf", prefer_css_page_size=True, print_background=True)

        # Names stay out of the plan link and everything survives a reload.
        p.reload()
        assert m()["opponent"] == "Синие <U9> & Ко"
        assert "matches" not in saved()["draft"]
        # A removed player does not break the line-up.
        if width < 500:
            click("Ещё")
        click("Группы")
        p.get_by_role("button", name="Синие <U9> & Ко").click()
        expect(p.locator(".lineup")).to_be_visible()
        click("Удалить матч")
        p.locator("dialog.ask").get_by_role("button", name="Удалить").click()
        expect(p.get_by_role("button", name="Состав на матч")).to_be_visible()
        assert saved()["matches"] == []
        c.close()
    assert not errors, errors
    b.close()
print("PASS")

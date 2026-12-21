"""Run a session on a phone: clock, overtime, reload, journal."""
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    p = b.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.clock.install(time="2026-03-03T10:00:00")
    click = lambda name: p.get_by_role("button", name=name, exact=True).first.click()
    timer = p.get_by_role("timer")
    saved = lambda: p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    p.goto("http://127.0.0.1:43219/?studio=1")
    p.locator(".planTab").click()
    click("Пример на 60 минут →")
    plan = saved()["draft"]
    # Freeze real time, so a slow machine cannot shift the seconds.
    p.clock.pause_at("2026-03-03T10:05:00")
    click("Начать")
    expect(timer).to_have_text("4:00")
    p.clock.run_for(60_000)
    expect(timer).to_have_text("3:00")
    click("Пауза")
    p.clock.run_for(60_000)
    expect(timer).to_have_text("3:00")
    click("Продолжить")
    p.clock.run_for(185_000)
    expect(timer).to_have_text("+0:05")
    expect(p.get_by_text("Время блока вышло")).to_be_visible()
    click("+1 мин")
    expect(timer).to_have_text("0:55")
    click("Следующий")
    expect(timer).to_have_text("9:00")
    p.screenshot(path="/tmp/live.png")
    # Controls stay on screen and nothing overflows sideways.
    box = p.get_by_role("button", name="Следующий").bounding_box()
    assert box["y"] + box["height"] <= 844, box
    assert p.evaluate("document.querySelector('dialog').scrollWidth <= innerWidth")
    p.clock.run_for(120_000)
    # A reload comes back to the running clock.
    p.reload()
    expect(timer).to_have_text("7:00")
    # Closing keeps it running in the background.
    click("Close")
    expect(p.locator("dialog")).to_be_hidden()
    p.clock.run_for(60_000)
    p.locator(".planTab").click()
    click("Вернуться")
    expect(timer).to_have_text("6:00")
    click("Закончить раньше")
    times = p.locator("dialog input[type=number]")
    expect(times.nth(0)).to_have_value("4")
    expect(times.nth(1)).to_have_value("3")
    expect(times.nth(2)).to_have_value("0")
    click("В журнал")
    expect(p.locator("main article")).to_have_count(1)
    assert [x["min"] for x in saved()["log"][0]["blocks"]] == [4, 3]
    # The plan itself is untouched, and the session is over.
    assert saved()["draft"] == plan
    assert p.evaluate("localStorage['touchline.live'] === undefined")
    p.locator(".planTab").click()
    click("Начать")
    click("Сбросить тренировку")
    p.locator("dialog.ask .danger").click()
    expect(p.locator("dialog").first).to_be_hidden()
    assert len(saved()["log"]) == 1
    # A damaged record is ignored.
    p.evaluate("localStorage['touchline.live'] = '{\"index\":9}'")
    p.reload()
    p.locator(".planTab").click()
    expect(p.get_by_role("button", name="Начать", exact=True)).to_be_visible()
    assert not errors, errors
    b.close()
print("live: OK")

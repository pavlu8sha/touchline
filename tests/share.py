"""Build a plan in a minute, send it as a link, open it as a newcomer."""
import shutil
from playwright.sync_api import sync_playwright, expect

HOME = "http://127.0.0.1:43219/?studio=1"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    errors = []

    def phone(**kw):
        c = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, **kw)
        p = c.new_page()
        p.set_default_timeout(6000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        return p

    def click(p, name):
        p.get_by_role("button", name=name, exact=True).first.click()

    saved = lambda p: p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    fits = lambda p: p.evaluate("document.querySelector('dialog').scrollWidth <= innerWidth")

    coach = phone(permissions=["clipboard-read", "clipboard-write"])
    # What the phone's share sheet would receive.
    coach.add_init_script("navigator.share = async (x) => { window.sent = x }")
    coach.goto(HOME)
    expect(coach.get_by_role("button", name="Витрина")).to_have_count(0)
    coach.locator(".quick").click()
    for _ in range(3):
        click(coach, "Младше")
    click(coach, "Длиннее")
    coach.locator(".themes").get_by_role("button", name="Оборона").click()
    rows = coach.locator(".compose li")
    expect(rows).to_have_count(6)
    first = rows.nth(1).inner_text()
    click(coach, "Другой вариант")
    before = rows.nth(1).inner_text()
    coach.get_by_role("button", name="Заменить упражнение").nth(1).click()
    expect(rows.nth(1)).not_to_have_text(before)
    coach.wait_for_timeout(300)
    coach.screenshot(path="/tmp/compose.png")
    assert fits(coach)
    click(coach, "Взять в план")
    expect(coach.locator("aside .block")).to_have_count(6)
    expect(coach.locator("dialog").first).to_be_hidden()
    plan = saved(coach)["draft"]
    assert (plan["age"], plan["time"]) == (9, 65)
    assert sum(x["min"] for x in plan["blocks"]) == 65

    coach.locator("aside .shareButton").click()
    # Every link names its author; the plan has not left the device before that.
    expect(coach.get_by_label("Ссылка на план")).to_have_count(0)
    coach.get_by_label("Автор").fill("Тренер Тест")
    expect(coach.get_by_label("Ссылка на план")).not_to_have_value("")
    click(coach, "Отправить")
    assert saved(coach)["draft"]["credit"]["version"] == 1
    link = coach.evaluate("window.sent.url")
    assert coach.evaluate("window.sent.title") == plan["title"]
    assert len(link) < 1500, len(link)
    coach.wait_for_timeout(300)
    coach.screenshot(path="/tmp/share.png")
    click(coach, "Скопировать ссылку")
    expect(coach.get_by_text("Ссылка скопирована")).to_be_visible()
    assert coach.evaluate("navigator.clipboard.readText()") == link
    assert fits(coach)

    helper = phone()
    asked = []
    helper.on("request", lambda r: asked.append(r.url))
    helper.goto(link)
    expect(helper.locator(".shared article")).to_have_count(6)
    expect(helper.locator("dialog h2").first).to_have_text(plan["title"])
    helper.wait_for_timeout(300)
    helper.screenshot(path="/tmp/shared.png")
    expect(helper.locator("dialog .origin").first).to_contain_text("Тренер Тест · v1")
    assert fits(helper)
    # Still there after a reload, and offline once the app is cached.
    helper.wait_for_function("navigator.serviceWorker.controller")
    helper.context.set_offline(True)
    helper.reload()
    expect(helper.locator(".shared article")).to_have_count(6)
    helper.context.set_offline(False)
    click(helper, "Забрать себе")
    expect(helper.locator("main article")).to_have_count(1)
    assert "#" not in helper.url, helper.url
    mine = saved(helper)["plans"][0]
    assert mine["id"] != plan["id"]
    assert mine["credit"] == {"author": "", "version": 0, "from": "Тренер Тест · v1"}
    assert [x["exercise"]["name"] for x in mine["blocks"] if "exercise" in x] == [
        x["exercise"]["name"] for x in plan["blocks"] if "exercise" in x]
    # Closing without keeping leaves nothing behind.
    helper.goto("about:blank")
    helper.goto(link)
    click(helper, "Close")
    expect(helper.locator("dialog").first).to_be_hidden()
    helper.wait_for_function("!location.hash")
    assert len(saved(helper)["plans"]) == 1
    # A cut link explains itself, also when pasted into an open tab.
    helper.evaluate("h => { location.hash = h }", "#plan=" + link.split("#plan=")[1][:200])
    expect(helper.get_by_text("Ссылка на план повреждена")).to_be_visible()
    helper.wait_for_function("!location.hash")
    assert not errors, errors
    b.close()
print("share: OK")

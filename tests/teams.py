"""Create a team, mark who came, fit the plan, log and read turnout."""
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    p = b.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    p.set_default_timeout(6000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    click = lambda name: p.get_by_role("button", name=name, exact=True).first.click()
    saved = lambda: p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    settled = lambda: p.wait_for_function("document.querySelector('dialog').getAnimations().length === 0")

    # The generated plan is random by design; the check should not be.
    p.add_init_script("Math.random = () => 0.3")
    p.goto("http://127.0.0.1:43219/?studio=1")
    click("Ещё")
    click("Группы")
    p.screenshot(path="/tmp/team-new.png")
    p.get_by_label("Название группы").fill("U10 Тест")
    p.get_by_label("Игроки, каждый с новой строки").fill("\n".join(f"Игрок {i}" for i in range(1, 13)))
    click("Создать группу · 12")
    expect(p.locator(".team li")).to_have_count(12)
    p.get_by_label("Название группы").fill("u10 тест")
    click("Создать группу")
    expect(p.get_by_text("Группа с таким названием уже есть.")).to_be_visible()

    p.locator(".planTab").click()
    p.locator(".teamPicker .chip").click()
    draft = saved()["draft"]
    assert (draft["team"], draft["age"], draft["players"]) == ("U10 Тест", 10, 12)
    p.evaluate("scrollTo(0, 300)")
    click("Собрать за минуту")
    click("Взять в план")
    expect(p.locator("aside .block")).to_have_count(6)
    assert saved()["draft"]["team"] == "U10 Тест"
    # The new plan opens from its top.
    p.wait_for_timeout(400)
    assert p.evaluate("scrollY") == 0

    click("Отметить пришедших")
    roll = p.locator(".rollCall .rollList button")
    expect(roll).to_have_count(12)
    for i in range(5):
        roll.nth(i).click()
    expect(p.locator(".uneven")).to_be_visible()
    # Take the first suggestion for the first uneven drill.
    row = p.locator(".uneven > div").filter(has=p.locator("button:nth-child(2)")).first
    choice = row.locator("button").nth(1)
    wanted = choice.inner_text().rsplit(" · ", 1)[0]
    choice.click()
    settled()
    p.screenshot(path="/tmp/roll.png")
    assert p.evaluate("document.querySelector('dialog').scrollWidth <= innerWidth")
    before = saved()["draft"]
    click("Готово · 7")
    expect(p.get_by_role("button", name="Пришли 7 из 12")).to_be_visible()
    after = saved()["draft"]
    assert after["players"] == 7
    names = [x["exercise"]["name"].split("|")[0] for x in after["blocks"] if "exercise" in x]
    assert wanted in names, (wanted, names)
    p.locator(".toast").get_by_role("button", name="Отменить").click()
    assert saved()["draft"] == before
    click("Отметить пришедших")
    for i in range(3):
        roll.nth(i).click()
    click("Больше гостей")
    click("Готово · 10")

    # Attendance travels to the journal, where a late player can be added.
    click("Записать в журнал")
    p.locator("dialog .rollList button").first.click()
    click("В журнал")
    expect(p.locator("main article")).to_contain_text("пришли 10 из 12 + 1")
    entry = saved()["log"][0]
    assert entry["players"] == 11 and len(entry["attendance"]["here"]) == 10
    click("Ещё")
    click("Группы")
    expect(p.locator(".team li").nth(0)).to_contain_text("1 из 1")
    expect(p.locator(".team li").nth(1)).to_contain_text("0 из 1")
    p.wait_for_timeout(300)
    p.screenshot(path="/tmp/team.png")
    click("Убрать из группы Игрок 12")
    expect(p.locator(".team li")).to_have_count(11)
    p.locator(".toast").get_by_role("button", name="Отменить").click()
    expect(p.locator(".team li")).to_have_count(12)
    p.get_by_label("Новый игрок").fill("Игрок 13")
    click("Добавить игрока")
    expect(p.locator(".team li")).to_have_count(13)
    p.get_by_text("Настройки группы").click()
    p.get_by_label("Переименовать группу").fill("Львы")
    click("Переименовать")
    assert saved()["draft"]["team"] == "Львы" and saved()["log"][0]["team"] == "U10 Тест"
    p.reload()
    click("Ещё")
    click("Группы")
    expect(p.locator(".team h2")).to_have_text("Львы")
    assert p.evaluate("document.body.scrollWidth <= innerWidth")
    # Names never enter a shared link.
    p.locator(".planTab").click()
    p.locator("aside .shareButton").click()
    p.get_by_label("Автор").fill("Тренер Тест")
    p.wait_for_function("document.querySelector('.shareBox input[readonly]')?.value")
    text = p.evaluate("""async () => {
        const code = document.querySelector('.shareBox input[readonly]').value.split('#plan=')[1];
        const raw = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
        const s = new Blob([Uint8Array.from(raw, c => c.charCodeAt(0))]).stream();
        return new Response(s.pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }""")
    assert "attendance" not in text and "Игрок" not in text
    click("Close")
    click("Ещё")
    click("Группы")
    p.get_by_text("Настройки группы").click()
    click("Удалить группу")
    p.locator("dialog.ask .danger").click()
    expect(p.locator(".team")).to_have_count(0)
    assert len(saved()["log"]) == 1
    assert not errors, errors
    b.close()
print("teams: OK")

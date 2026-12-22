"""Exercise library, private links and non-destructive editing."""
import json
import os
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"])
    p = b.new_page(viewport={"width": 1440, "height": 990})
    p.set_default_timeout(7000)
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219/?studio=1"))
    def click(name):
        p.get_by_role("button",name=name,exact=True).first.click()
    click("Из конспектов")
    expect(p.locator(".card .view")).to_have_count(16)
    if os.getenv("SCREEN_DIR"):
        p.screenshot(path=os.environ["SCREEN_DIR"]+"/Fieldwork.png")
    p.locator(".card .view").nth(3).click()
    click("Анимация")
    click("Стоп")
    click("3D")
    expect(p.locator("dialog[open] canvas").first).to_be_visible()
    click("Кадр 3")
    expect(p.get_by_label("3D time")).to_have_value("0.5")
    click("Кадр 5")
    click("Кадр 3")
    expect(p.get_by_label("3D time")).to_have_value("0.5")
    if os.getenv("SCREEN_DIR"):
        p.locator("dialog[open] canvas").first.screenshot(path=os.environ["SCREEN_DIR"]+"/Motion-3D.png")
    click("2D")
    click("Мой вариант")
    p.get_by_label("Название", exact=True).fill("Synthetic 4v2")
    click("В каталог и план")
    p.wait_for_function("JSON.parse(localStorage['touchline.v2']).own.length === 1")
    p.reload()
    data = p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    assert data["draft"]["blocks"][-1]["exercise"]["name"] == "Synthetic 4v2"
    assert len(data["own"][0]["frames"]) == 5
    click("Методика")
    p.locator(".planner>summary").click()
    p.locator(".planner details summary").click()
    row = dict(file="demo.pdf",part=1,kind="demo",age=9,minutes=60,tags=[1],key="",id="demo",examples=["unknown","fieldwork-break"])
    p.get_by_label("Club index").set_input_files({"name":"demo.json","mimeType":"application/json","buffer":json.dumps({"format":"touchline.index/1","records":[row]}).encode()})
    p.get_by_label("Только с анимацией").check()
    p.locator(".sourceRow .lime").click()
    expect(p.locator("dialog[open]").first).to_contain_text("4×2 с выходом")
    p.keyboard.press("Escape")
    p.set_viewport_size({"width":360,"height":810})
    assert p.evaluate("document.body.scrollWidth")<=360
    click("English")
    expect(p.locator(".sourceRow .lime")).to_contain_text("4v2 escape")
    assert p.evaluate("document.body.scrollWidth")<=360
    b.close()
    print("PASS")

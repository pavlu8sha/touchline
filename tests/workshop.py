import json
import shutil
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which('chromium'))
    p = b.new_page(viewport={"width":375,"height":800})
    p.set_default_timeout(6000)
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.goto(os.getenv('TOUCHLINE_URL','http://127.0.0.1:43219'))
    def click(label):
        p.get_by_text(label,exact=True).first.click()
    def state():
        return p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    click("Практикум")
    assert p.locator(".card").count()>=12
    click("Нарисовать")
    click("Расстановка и сетка")
    click("Расставить синих")
    click("Расставить красных")
    click("Привязка к сетке")
    click("↔ Все кадры")
    assert p.locator(".snapGrid").count()==1
    assert p.locator(".snapGrid circle[fill]").count()==14
    p.go_back()
    p.wait_for_selector("dialog",state="hidden")
    click("Ещё")
    click("Методика")
    click("В план")
    p.locator("summary").filter(has_text="Мои шаблоны").click()
    p.get_by_placeholder("Имя шаблона").fill("U10 · pilot")
    p.locator(".workshop input[type=checkbox]").first.check()
    click("Создать шаблон")
    assert state()["templates"][0]["plan"]["design"]["focus"]
    click("Coach App")
    def upload(obj):
        p.get_by_label("Coach JSON").set_input_files({"name":"slot.json","mimeType":"application/json","buffer":json.dumps(obj).encode()})
    upload({})
    p.locator(".workshop [role=alert]").wait_for()
    upload(dict(format="coach.session/1",team="U10",date="2026-03-03",time="15:00",players=3))
    with p.expect_download() as f:
        click("Вернуть план в Coach App")
    plan=json.loads(f.value.path().read_text())
    assert plan["team"]=="U10" and plan["players"]==3 and len(plan["blocks"])==4
    p.reload()
    click("English")
    p.locator(".planTab").click()
    p.locator("summary").filter(has_text="My templates").click()
    click("U10 · pilot · 4")
    p.locator("aside h2").click()
    assert not state()["draft"].get("kickoff")
    click("More")
    click("Guides")
    p.get_by_label("Consecutive weeks").select_option("2")
    click("Schedule · 6")
    p.locator(".week").wait_for()
    p.locator("h1").click()
    assert len(state()["plans"])==6
    assert len(set(q["date"] for q in state()["plans"]))==6
    p.locator("summary").filter(has_text="Month").click()
    assert p.locator(".monthGrid button").count()>=28
    assert p.evaluate("document.body.scrollWidth")<=375
    b.close()

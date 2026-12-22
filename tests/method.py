"""Build, log and progress a session. The private index is synthetic."""
import json
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"))
    p=b.new_page(viewport={"width":1440,"height":1060})
    p.on("dialog",lambda d:d.accept())
    p.set_default_timeout(6000)
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219"))
    def click(label):
        p.get_by_role("button",name=label,exact=True).first.click()
    def guides():
        click("Методика")
        p.locator(".planner>summary").click()
    guides()
    click("Предложить план")
    p.locator(".planner [role=alert]").wait_for()
    p.locator(".planner details summary").click()
    def upload(obj):
        p.get_by_label("Club index").set_input_files({"name":"index.json","mimeType":"application/json","buffer":json.dumps(obj).encode()})
    upload({})
    p.locator(".planner details [role=alert]").wait_for()
    upload({"format":"touchline.index/1","records":[dict(file="synthetic-index.pdf",kind="Занятие",age=9,minutes=60,tags=[1],part=1,key="k",id="demo")]})
    click("Пас и поддержка")
    assert p.get_by_label("Method age").input_value()=="9"
    p.locator(".planner details summary").click()
    p.get_by_label("Method team").fill("U9")
    p.get_by_label("Method date").fill("2026-01-01")
    click("Предложить план")
    assert p.locator(".proposal .sourceRow").count()==5
    p.locator(".planner").screenshot(path=str(Path(os.getenv("SCREEN_DIR","/tmp"))/"Touchline-Method.png"))
    click("Открыть как черновик")
    click("Записать в журнал")
    p.get_by_label("Transfer",exact=True).select_option("ready")
    click("В журнал")
    p.wait_for_selector("dialog",state="hidden")
    assert p.evaluate("!localStorage['touchline.v2'].includes('synthetic-index.pdf')")
    guides()
    p.get_by_label("Method date").fill("2026-01-02")
    assert p.locator(".planner .pair select").input_value()=="1"
    assert "1" in p.locator(".planner details summary").inner_text()
    click("Предложить план")
    assert "Под давлением" in p.locator(".proposal h2").inner_text()
    p.set_viewport_size({"width":360,"height":810})
    assert p.evaluate("document.body.scrollWidth")<=360
    click("English")
    click("Suggest session")
    assert "Under pressure" in p.locator(".proposal h2").inner_text()
    assert p.evaluate("document.body.scrollWidth")<=360
    b.close()
    print("PASS")

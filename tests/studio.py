"""Edit a timed run and shot, switch camera, save and reopen in English."""
import json
import os
import shutil
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"])
    p = b.new_page(viewport={"width": 1440, "height": 1850})
    p.set_default_timeout(7000)
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219/?studio=1"))
    def click(name):
        p.get_by_role("button",name=name,exact=True).first.click()
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    click("Из конспектов")
    p.locator(".card .view").nth(14).click()
    click("Мой вариант")
    studio=p.locator(".director")
    studio.locator("summary").click()
    studio.locator(".cuts button").last.click()
    def adjust(label,value):
        studio.get_by_label(label,exact=True).fill(str(value))
    adjust("start",20)
    adjust("end",85)
    adjust("curve",10)
    studio.locator(".lanes button").filter(has_text="Мяч").click()
    studio.get_by_label("Ball action").select_option("shot")
    studio.get_by_label("Aim").select_option(index=1)
    adjust("start",25)
    adjust("curve",-15)
    adjust("Scrub",61)
    if os.getenv("SCREEN_DIR"):
        studio.screenshot(path=os.environ["SCREEN_DIR"]+"/Studio-tracks.png")
    p.set_viewport_size({"width":360,"height":810})
    assert studio.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    p.set_viewport_size({"width":1440,"height":990})
    click("3D")
    click("Глазами игрока")
    p.get_by_label("Camera",exact=True).select_option("bluea4")
    p.get_by_label("Следить за мячом").uncheck()
    p.get_by_label("Следить за мячом").check()
    click("Кадр 5")
    expect(p.get_by_label("3D time")).to_have_value("0.8")
    if os.getenv("SCREEN_DIR"):
        p.locator("dialog[open] canvas").first.screenshot(path=os.environ["SCREEN_DIR"]+"/Studio-eye.png")
    click("2D")
    click("В каталог и план")
    p.wait_for_function("JSON.parse(localStorage['touchline.v2']).own.length===1")
    p.reload()
    data=p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    frame=data["own"][0]["frames"][-1]
    assert frame==data["draft"]["blocks"][-1]["exercise"]["frames"][-1]
    assert frame[0]["motion"]["end"]==85
    assert next(q for q in frame if q["type"]=="ball")["motion"]==dict(start=25,end=100,curve=-15,action="shot")
    click("English")
    click("Mine")
    p.locator(".card .view").first.click()
    click("Adapt")
    studio.locator("summary").click()
    studio.locator(".cuts button").last.click()
    expect(studio.get_by_label("curve",exact=True)).to_have_value("10")
    assert not errors, errors
    print("PASS")
    b.close()

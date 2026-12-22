"""Compare both player models at a fixed instant and exercise video export."""
import os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1440,"height":1100})
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda msg: errors.append(msg.text) if "Shader Error" in msg.text else None)
    page.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219/?studio=1"))
    def click(name):
        page.get_by_role("button", name=name,exact=True).first.click()
    click("Рондо 3×1")
    panel = page.locator(".rondoLab")
    canvas = panel.locator("canvas").first
    slider = panel.get_by_label("3D time")
    click("Прессинг")
    expect(slider).to_have_value("0.2")
    click("Разворот")
    expect(slider).to_have_value("0.292")
    click("Приём 1")
    expect(slider).to_have_value("0.167")
    click("Пас 3")
    expect(slider).to_have_value("0.417")
    slider.fill("0.333")
    dest = Path(os.getenv("SCREEN_DIR","/tmp"))
    def shot(name):
        page.wait_for_timeout(750)
        canvas.screenshot(path=dest/name)
    shot("Rondo.png")
    click("У поля")
    shot("Rondo-close.png")
    click("Прежняя модель")
    expect(slider).to_have_value("0.333")
    shot("Rondo-old.png")
    click("Скелетная модель")
    expect(slider).to_have_value("0.333")
    if os.getenv("RONDO_VIDEO"):
        panel.get_by_label("Video format").select_option("16")
        with page.expect_download(timeout=480000) as clip:
            click("Скачать MP4 · 3D")
        clip.value.save_as(dest/"Rondo.mp4")
    page.set_viewport_size({"width":375,"height":812})
    click("Трансляция")
    assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    panel.get_by_role("button",name="← Упражнения").click()
    click("English")
    click("Rondo 3v1")
    click("First touch 5")
    expect(slider).to_have_value("0.833")
    click("Pass 5")
    expect(slider).to_have_value("0.75")
    click("Classic model")
    click("Skeletal model")
    expect(canvas).to_be_visible()
    assert not errors,errors
    browser.close()
    print("PASS")

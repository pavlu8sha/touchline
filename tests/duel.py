"""Local production build and synthetic duel."""
import os,shutil,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=["--enable-unsafe-swiftshader"])
    p=b.new_page(viewport={"width":1600,"height":1300})
    p.set_default_timeout(15000)
    dest=Path(os.getenv("SCREEN_DIR","/tmp"))
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219/?studio=1"))
    def click(name):
        p.get_by_role("button",name=name,exact=True).first.click()
    click("Дуэль у ворот")
    lab=p.locator(".goalLab")
    expect(lab).to_contain_text("Вратарь отбил мяч")
    click("За мячом")
    p.get_by_label("3D time").fill("0.67")
    p.wait_for_timeout(1200)
    lab.locator("canvas").screenshot(path=dest/"Duel-save.png")
    lab.screenshot(path=dest/"Duel-lab.png")
    if os.getenv("DUEL_VIDEO"):
        p.get_by_label("Video format").select_option("16")
        with p.expect_download(timeout=300000) as clip:
            click("Скачать MP4 · 3D")
        clip.value.save_as(dest/"Goal-duel.mp4")
    click("Штанга")
    lab.get_by_role("button",name="Штанга").last.click()
    expect(lab.locator(".pitch")).to_be_visible()
    click("Вернуться в 3D")
    click("Отбор")
    expect(lab).not_to_contain_text("· Удар")
    click("Дальний угол")
    expect(lab).to_contain_text("· Гол")
    lab.get_by_label("delay",exact=True).fill("700")
    expect(lab.get_by_role("button",name="В план")).to_be_disabled()
    click("Разыграть эпизод")
    lab.get_by_role("button",name="В план").click()
    p.wait_for_function("JSON.parse(localStorage['touchline.v2']).draft.blocks.length===1")
    p.reload()
    data=p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    assert data["draft"]["blocks"][0]["exercise"]["duel"]["delay"]==700
    click("English")
    p.set_viewport_size({"width":360,"height":830})
    click("Goal duel")
    expect(lab).to_contain_text("Parried")
    assert p.evaluate("document.body.scrollWidth")<=360
    click("Save to library")
    p.wait_for_function("JSON.parse(localStorage['touchline.v2']).own.length===1")
    assert not errors,errors
    print("PASS")
    b.close()

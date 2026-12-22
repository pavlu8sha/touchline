"""Compare tactics, undo generation and save an editable small-sided game."""
from playwright.sync_api import sync_playwright,expect
import os,shutil
from pathlib import Path
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={"width":1440,"height":1550})
    dest=Path(os.getenv("SCREEN_DIR","/tmp"))
    p.set_default_timeout(12000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219/?studio=1"))
    def click(text):
        p.get_by_role("button",name=text,exact=True).first.click()
    click("Нарисовать")
    panel=p.locator(".teamPlay")
    panel.locator("summary").first.click()
    expect(panel).to_contain_text("один мяч")
    click("3×2")
    click("Разыграть")
    first=panel.locator(".playEvents").inner_text()
    panel.get_by_label("red defence").select_option("press")
    click("Разыграть")
    assert panel.locator(".playEvents").inner_text()!=first
    click("Предыдущий")
    assert panel.locator(".playEvents").inner_text()==first
    panel.locator(".playEvents button").last.click()
    click("Смотреть в 2D")
    p.wait_for_function("document.querySelector('[aria-label=\"Team play frame\"]').value > 0.5")
    click("Пауза 2D")
    panel.locator(".playEvents button").nth(2).click()
    panel.screenshot(path=dest/"Team-play.png")
    click("Смотреть в 3D")
    expect(panel.locator("canvas")).to_be_visible()
    panel.get_by_role("button",name="2D",exact=True).click()
    panel.locator("button.lime").last.click()
    assert p.locator(".frameBar button").count()>5
    p.get_by_label("Undo",exact=True).click()
    assert p.locator(".frameBar button").count()==2
    p.get_by_label("Redo",exact=True).click()
    click("4×4")
    p.locator("dialog.ask button").first.click()
    assert p.locator(".frameBar button").count()>5
    click("В каталог и план")
    p.wait_for_function("JSON.parse(localStorage['touchline.v2']).own.length===1")
    p.reload()
    data=p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    drill=data["own"][0]
    assert drill["tactics"]["red"]["defence"]=="cover"
    assert drill["size"]==5 and drill["frames"]==data["draft"]["blocks"][0]["exercise"]["frames"]
    click("English")
    click("Mine")
    p.locator(".card .view").first.click()
    if os.getenv("TEAM_VIDEO"):
        click("3D")
        p.get_by_label("Video format").select_option("16")
        with p.expect_download(timeout=300000) as clip:
            click("Download MP4 · 3D")
        clip.value.save_as(dest/"Team-play.mp4")
    click("Adapt")
    panel.locator("summary").first.click()
    p.set_viewport_size({"width":360,"height":800})
    click("4×4")
    p.locator("dialog.ask button").last.click()
    panel.get_by_label("red keeper").select_option("red3")
    panel.get_by_text("Player attributes").last.click()
    panel.locator("fieldset").last.locator("details details summary").last.click()
    panel.get_by_label("red 4 reaction").press("End")
    expect(panel).to_contain_text("Reaction · 5/5")
    panel.get_by_label("red 4 reaction").press("Home")
    click("Simulate")
    panel.locator(".playEvents button").filter(has_text="Parry").first.click()
    click("Watch in 3D")
    slider=panel.get_by_label("3D time")
    expect(slider).to_have_value("0.824")
    panel.locator(".playEvents button").last.click()
    expect(slider).to_have_value("1")
    panel.get_by_role("button",name="2D",exact=True).click()
    expect(panel).to_contain_text("Blue · 4")
    assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
    assert not errors,errors
    b.close()
    print("PASS")

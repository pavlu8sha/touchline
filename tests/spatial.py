from playwright.sync_api import sync_playwright
import shutil,os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=["--enable-unsafe-swiftshader"])
    p=b.new_page(viewport={"width":1440,"height":1100})
    p.set_default_timeout(9000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219"))
    def click(label):
        p.get_by_role("button",name=label,exact=True).first.click()
    click("Академия")
    p.locator(".view").first.click()
    click("3D")
    canvas=p.locator(".cinema canvas")
    canvas.wait_for()
    p.wait_for_timeout(600)
    p.locator(".cinema").screenshot(path=os.path.join(os.getenv("SCREEN_DIR","/tmp"),"Touchline-3D.png"))
    p.get_by_label("Speed").select_option("2")
    # Movement starts by itself, repeats, and stops on a tap.
    time=p.get_by_label("3D time")
    p.wait_for_function("+document.querySelector('[aria-label=\"3D time\"]').value>.5")
    p.wait_for_function("+document.querySelector('[aria-label=\"3D time\"]').value<.4")
    click("Пауза 3D")
    at=time.input_value(); p.wait_for_timeout(300); assert time.input_value()==at
    click("Пуск"); click("Пауза 3D")
    shot=lambda: canvas.screenshot()
    for name in ["Трибуна","За воротами","Сверху","За мячом","У поля","Трансляция"]:
        before=shot(); click(name); p.wait_for_timeout(1500)
        assert p.get_by_role("button",name=name,exact=True).get_attribute("aria-pressed")=="true"
        assert name=="Трибуна" or shot()!=before,name
    click("Глазами игрока")
    p.get_by_text("Глазами синего 1").wait_for()
    click("Глазами игрока")
    p.get_by_text("Глазами синего 2").wait_for()
    # A tap on the pitch goes back to the stand.
    canvas.click(position={"x":30,"y":200})
    p.locator(".whose").wait_for(state="detached")
    click("На весь экран")
    box=canvas.bounding_box(); assert box["width"]==1440 and box["height"]>800,box
    p.keyboard.press("Escape")
    p.get_by_role("button",name="На весь экран",exact=True).wait_for()
    assert p.locator("dialog").first.is_visible()
    click("За воротами")
    p.get_by_label("3D time").fill("0.45")
    p.set_viewport_size({"width":375,"height":820})
    assert p.evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth")
    click("В план")
    p.wait_for_selector("dialog",state="hidden")
    assert p.locator(".block").count()==1
    # The whole session in 3D, then during training.
    p.locator(".planTab").click()
    click("Показать в 3D")
    p.locator(".show3 canvas").wait_for()
    p.get_by_text("1 / 1").first.wait_for()
    p.go_back(); p.wait_for_selector("dialog",state="hidden")
    click("Начать"); click("3D")
    p.locator(".session .cinema canvas").wait_for()
    assert p.evaluate("document.querySelector('dialog').scrollWidth<=innerWidth")
    click("Сбросить тренировку"); p.locator("dialog.ask .danger").click()
    p.wait_for_selector("dialog",state="hidden")
    click("Упражнения")
    click("English")
    p.locator(".view").first.click()
    click("Adapt")
    click("3D")
    canvas.wait_for()
    click("Pitchside")
    click("Broadcast")
    assert p.evaluate("document.querySelector('dialog').scrollWidth<=innerWidth")
    click("2D")
    assert not errors,errors
    b.close()
    print("PASS")

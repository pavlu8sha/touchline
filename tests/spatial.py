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
    click("Пуск")
    p.get_by_role("button",name="Повтор",exact=True).wait_for()
    click("За воротами")
    p.get_by_label("3D time").fill("0.45")
    p.set_viewport_size({"width":375,"height":820})
    assert p.evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth")
    click("В план")
    p.wait_for_selector("dialog",state="hidden")
    assert p.locator(".block").count()==1
    click("English")
    p.locator(".view").first.click()
    click("Adapt")
    click("3D")
    canvas.wait_for()
    click("2D")
    assert not errors,errors
    b.close()
    print("PASS")

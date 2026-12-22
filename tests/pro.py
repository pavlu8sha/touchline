"""Run against the production build served locally."""
from playwright.sync_api import sync_playwright
import os
import shutil
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'))
    p=b.new_page(viewport={"width":1440,"height":980})
    errors=[]
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(6000)
    p.goto(os.getenv('TOUCHLINE_URL','http://127.0.0.1:43219'))
    def click(s):
        p.get_by_role('button',name=s,exact=True).first.click()
    click('Малыши U5–U7')
    assert p.locator('.card').count()==22
    p.get_by_text('Акула',exact=True).first.wait_for()
    click('Академия')
    p.evaluate("document.fonts.ready")
    p.screenshot(path=os.path.join(os.getenv('SCREEN_DIR','/tmp'),'Touchline-Academy.png'))
    assert p.locator('.card').count()==24
    p.locator('.more').click()
    assert p.locator('.card').count()==48
    p.locator('.academy select').select_option("1")
    p.locator('.view').first.click()
    click("Отсчёт")
    click("Мой вариант")
    click("Кадр")
    p.locator('.timeline input').fill("2")
    click("← Раньше")
    click("Удалить кадр")
    click("Undo")
    click("Redo")
    click("Undo")
    p.get_by_text("Скачать схему и видео",exact=True).click()
    with p.expect_download() as dl:
        click("Анимация SVG")
    assert 'dur="4s"' in dl.value.path().read_text()
    p.go_back()
    p.wait_for_selector("dialog",state="hidden")
    click("Компактно")
    for lang in ["English","Русский"]:
        click(lang)
        for width in [320,375,768]:
            p.set_viewport_size({"width":width,"height":820})
            assert p.evaluate("document.body.scrollWidth")<=width,width
    assert not errors,errors
    b.close()
    print("PASS")

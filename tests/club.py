"""Check both club layouts on a production build with Playwright."""
import os
import shutil
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

out = Path(os.getenv("SCREEN_DIR", "/tmp"))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    page = browser.new_page(viewport={"width":1440, "height":920})
    page.set_default_timeout(6000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219"))
    def click(label):
        page.get_by_role("button",name=label,exact=True).first.click()

    click("Методика")
    for i in range(6):
        page.locator(".sessionPick").nth(i).get_by_text("Просмотр").click()
        page.wait_for_selector("dialog[open]")
        page.evaluate("document.fonts.ready")
        blocks=3 if i==4 else 4
        assert page.locator("dialog .drawing").count()==blocks
        page.pdf(path=str(out/f"Session-{i+1}.pdf"),print_background=True,prefer_css_page_size=True)
        if i==5:
            with page.expect_download() as download:
                click("PowerPoint")
            file=out/"Touchline-U10.pptx"
            download.value.save_as(file)
            with ZipFile(file) as z:
                assert len([n for n in z.namelist() if n.startswith('ppt/media/') and n.endswith('.png')])==4
                assert 'Два рондо' in z.read('ppt/slides/slide3.xml').decode()
        page.set_viewport_size({"width":375,"height":812})
        assert page.evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth")
        click("Close")
        page.wait_for_selector("dialog",state="hidden")
        page.set_viewport_size({"width":1440,"height":920})
    click("В план")
    page.get_by_text("Клуб и тренеры",exact=True).click()
    page.locator("aside details input").first.fill("Test club")
    click("Сохранить")
    page.reload()
    click("English")
    click("Outline")
    click("Club")
    assert "Test club" in page.inner_text("dialog")
    click("Slides")
    assert page.locator("dialog .slide").count()==5
    assert not errors,errors
    print("Club tests passed")
    browser.close()

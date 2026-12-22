"""Replay the demonstration from the touchline and verify H.264 export."""
from playwright.sync_api import sync_playwright,expect
import shutil,os,json,subprocess
from pathlib import Path
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=["--enable-unsafe-swiftshader"])
    p=b.new_page(viewport={"width":1440,"height":1200})
    p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219/?studio=1"))
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    def click(name):
        p.get_by_role("button",name=name,exact=True).first.click()
    click("Из конспектов")
    p.locator(".view").filter(has_text="4×2 с переводом").first.click()
    click("3D")
    click("За мячом")
    click("Кадр 4")
    p.get_by_label("Speed").select_option("0.5")
    p.wait_for_timeout(1400)
    dest=Path(os.getenv("SCREEN_DIR","/tmp"))
    p.locator(".cinema canvas").screenshot(path=dest/"Sim-reception.png")
    if os.getenv("EXPORT_SIM"):
        p.get_by_label("Video format").select_option("16")
        with p.expect_download(timeout=300000) as download:
            click("Скачать MP4 · 3D")
        path=dest/"Sim-drill.mp4"
        download.value.save_as(path)
        info=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-of","json",str(path)]))["streams"][0]
        assert (info["codec_name"],info["width"],info["height"],int(info["nb_frames"]))==("h264",1280,720,360)
    click("Мой вариант")
    studio=p.locator(".director")
    studio.locator("summary").click()
    studio.locator(".cuts button").nth(2).click()
    studio.locator(".lanes button").filter(has_text="Мяч").click()
    expect(studio.get_by_label("Ball action")).to_have_value("loft")
    studio.locator(".cuts button").nth(3).click()
    expect(studio).to_contain_text("С мячом")
    studio.get_by_role("button",name="Вести с игроком",exact=False).click()
    expect(studio.get_by_label("Scrub")).to_have_value("50")
    assert not errors,errors
    print("PASS")
    b.close()

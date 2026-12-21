"""Export both video formats and verify decoded streams on a synthetic drill."""
import os,shutil,json,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which("chromium"),args=["--enable-unsafe-swiftshader"])
 p=b.new_page(viewport={"width":1280,"height":960})
 p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219"))
 def click(label):
    p.get_by_role("button",name=label,exact=True).first.click()
 click("Академия")
 p.locator(".view").first.click()
 for mode,width,height in [("2D",1280,720),("3D",720,1280)]:
    click(mode)
    p.get_by_label("Video format").select_option("16" if mode=="2D" else "9")
    with p.expect_download(timeout=180000) as download:
        click("Скачать MP4 · "+mode)
        p.wait_for_function("!document.querySelector('dialog .videoExport button').textContent.includes('%')",timeout=180000)
        assert not p.locator(".videoExport [role=alert]").count()
    path=Path(os.getenv("SCREEN_DIR","/tmp"))/download.value.suggested_filename
    download.value.save_as(path)
    info=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-of","json",str(path)]))["streams"][0]
    assert (info["codec_name"],info["width"],info["height"],info["nb_frames"])==("h264",width,height,"198")
    print(path,flush=True)
 b.close()

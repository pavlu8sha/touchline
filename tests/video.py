"""Export both video formats and verify decoded streams on a synthetic drill."""
import os,shutil,json,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 # Playwright's open-source Chromium build may omit proprietary H.264 codecs.
 # GitHub's standard Ubuntu image includes branded Google Chrome. Keep the
 # existing local Chromium path for developers; only the MP4 test uses Chrome in CI.
 browser_options = {"channel": "chrome"} if os.getenv("GITHUB_ACTIONS") == "true" else {"executable_path": shutil.which("chromium")}
 b=pw.chromium.launch(**browser_options,args=["--enable-unsafe-swiftshader"])
 p=b.new_page(viewport={"width":1280,"height":960})
 p.goto(os.getenv("TOUCHLINE_URL","http://127.0.0.1:43219"))
 capabilities=p.evaluate("""async () => {
    const result={secure:isSecureContext, encoder:typeof VideoEncoder === "function", ua:navigator.userAgent, profiles:[]};
    if (!result.encoder) return result;
    for (const [width,height] of [[1280,720],[720,1280]]) {
        for (const codec of ["avc1.42401f","avc1.4d001f","avc1.64001f","avc1.640028"]) {
            const config={codec,width,height,bitrate:4500000,framerate:30,avc:{format:"avc"}};
            try {result.profiles.push({...config,supported:(await VideoEncoder.isConfigSupported(config)).supported});}
            catch (error) {result.profiles.push({...config,error:String(error)});}
        }
    }
    return result;
 }""")
 print("H.264 preflight:",json.dumps(capabilities),flush=True)
 assert capabilities["secure"] and capabilities["encoder"], capabilities
 # Profiles are diagnostics only; the actual app's encoder choice and both
 # decoded MP4 exports below remain the authoritative pass/fail checks.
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
        alerts=p.locator(".videoExport [role=alert]")
        assert not alerts.count(), f"{mode} export: {alerts.all_text_contents()}"
    path=Path(os.getenv("SCREEN_DIR","/tmp"))/download.value.suggested_filename
    download.value.save_as(path)
    info=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-of","json",str(path)]))["streams"][0]
    assert (info["codec_name"],info["width"],info["height"],info["nb_frames"])==("h264",width,height,"198")
    print(path,flush=True)
 b.close()

"""Drill voice-over: app voice (speech stubbed for determinism) and own recording
through Chromium's fake microphone. Needs Python Playwright and Chromium."""
import os, shutil
from playwright.sync_api import sync_playwright

speech = """
window.__spoken = [];
const voices = [{name:'Ru', lang:'ru-RU', localService:true, default:true},
                {name:'En', lang:'en-US', localService:true, default:false}];
Object.defineProperty(window, 'speechSynthesis', { value: {
  getVoices: () => voices, addEventListener(){}, removeEventListener(){},
  cancel(){}, speak(u){ window.__spoken.push({text:u.text, lang:u.lang, rate:u.rate}); setTimeout(() => u.onend && u.onend(), 200); }
}});
window.SpeechSynthesisUtterance = function (text) { this.text = text; };
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"),
        args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    ctx = b.new_context(viewport={"width": 1440, "height": 1000}, permissions=["microphone"])
    ctx.add_init_script(speech)
    p = ctx.new_page()
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(8000)
    p.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219"))
    def click(label):
        p.get_by_role("button", name=label, exact=True).first.click()
    click("Упражнения")
    p.locator(".view").first.click()
    p.wait_for_selector("dialog .voice")
    p.get_by_label("Скорость речи").select_option("0.8")
    click("Голос приложения")
    spoken = p.evaluate("window.__spoken")
    assert spoken[-1]["lang"] == "ru-RU" and spoken[-1]["rate"] == 0.8
    assert "Цель." in spoken[-1]["text"], spoken
    click("Записать свою")
    p.wait_for_timeout(2300)
    p.get_by_role("button", name="Остановить запись").click()
    p.wait_for_selector("dialog .voice audio")
    p.screenshot(path=os.path.join(os.getenv("SCREEN_DIR", "/tmp"), "Touchline-voice.png"))
    size = p.evaluate("""new Promise(r => { const q = indexedDB.open('touchline.voice');
        q.onsuccess = () => { const g = q.result.transaction('clips').objectStore('clips').getAll();
        g.onsuccess = () => r(g.result.map(x => x.size)) } })""")
    assert len(size) == 1 and size[0] > 1000, size
    assert "touchline.voice" not in p.evaluate("localStorage['touchline.v2'] || ''")
    p.reload()
    click("Упражнения")
    p.locator(".view").first.click()
    p.wait_for_selector("dialog .voice audio")
    p.set_viewport_size({"width": 360, "height": 800})
    assert p.evaluate("document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth")
    click("Удалить запись")
    p.wait_for_selector("dialog .voice audio", state="detached")
    p.go_back()
    p.wait_for_selector("dialog", state="hidden")
    click("English")
    click("Drills")
    p.locator(".view").first.click()
    click("App voice")
    assert p.evaluate("window.__spoken")[-1]["lang"] == "en-US"
    assert "Goal." in p.evaluate("window.__spoken")[-1]["text"]
    assert not errors, errors
    b.close()
    print("PASS")

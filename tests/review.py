"""Video review on a synthetic clip. Needs ffmpeg, Python Playwright and Chromium.
YouTube is replaced by a local stub of the IFrame API, so the check runs offline."""
import os, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright

clip = os.path.join(tempfile.mkdtemp(), "match.webm")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
                "testsrc=size=320x180:rate=10", "-t", "30", "-c:v", "libvpx", clip], check=True)
stub = """
window.YT = { Player: function (el, o) {
  const f = document.createElement('iframe'); f.title = 'stub ' + o.videoId; el.replaceWith(f);
  let t = o.playerVars.start || 0, playing = false;
  setInterval(() => { if (playing) t += 0.25 }, 250);
  this.getCurrentTime = () => t; this.seekTo = (s) => { t = s };
  this.playVideo = () => { playing = true }; this.pauseVideo = () => { playing = false };
  this.destroy = () => {};
  setTimeout(() => o.events.onReady(), 50);
} };
window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady();
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 1440, "height": 1000})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(8000)
    p.route("https://www.youtube.com/iframe_api", lambda r: r.fulfill(body=stub, content_type="text/javascript"))
    p.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219"))
    def click(label):
        p.get_by_role("button", name=label, exact=True).first.click()
    def store():
        return p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    click("Разбор видео")
    # YouTube link with a start time
    p.get_by_label("Ссылка YouTube").fill("vimeo.com/123")
    click("Разобрать")
    assert "Не похоже" in p.inner_text("main")
    p.get_by_label("Название разбора").fill("U12 · финал")
    p.get_by_label("Ссылка YouTube").fill("https://youtu.be/dQw4w9WgXcQ?t=95")
    click("Разобрать")
    p.wait_for_selector("iframe[title='stub dQw4w9WgXcQ']")
    click("Ошибка")
    p.get_by_label("Заметка к метке").fill("Поздний прессинг")
    click("Метка")
    p.locator("body").click(position={"x": 5, "y": 5})
    p.keyboard.press("m")
    r = store()["reviews"][0]
    assert r["source"] == {"kind": "youtube", "video": "dQw4w9WgXcQ"}
    assert len(r["marks"]) == 2 and r["marks"][0]["at"] >= 95 and r["marks"][0]["tag"] == 1
    assert r["marks"][0]["note"] == "Поздний прессинг"
    p.get_by_label("Фильтр меток").select_option(label="Ошибка")
    assert p.locator(".marks li").count() == 2
    p.get_by_label("Выводы и задачи на тренировку").fill("Прессинг тройкой")
    click("В план занятия")
    block = store()["draft"]["blocks"][-1]
    assert "Прессинг тройкой" in block["note"] and "youtu.be/dQw4w9WgXcQ?t=" in block["note"]
    click("Эпизоды подряд")
    click("Стоп")
    p.screenshot(path=os.path.join(os.getenv("SCREEN_DIR", "/tmp"), "Touchline-review-youtube.png"))
    click("← Все разборы")
    # Local file: nothing but metadata is stored
    p.get_by_label("Или видео с устройства").set_input_files(clip)
    p.wait_for_selector("text=Видео хранится только на вашем устройстве")
    p.get_by_label("Время").fill("0:12")
    p.get_by_label("Заметка к метке").fill("Смена фланга")
    click("Метка")
    p.get_by_label("Файл видео").set_input_files(clip)
    p.wait_for_function("document.querySelector('video.screen')?.readyState >= 1")
    p.evaluate("document.querySelector('video.screen').currentTime = 20")
    p.wait_for_function("document.querySelector('video.screen').currentTime >= 20")
    click("Удачно")
    click("Метка")
    p.locator(".marks .at").first.click()
    p.wait_for_function("Math.abs(document.querySelector('video.screen').currentTime - 9) < 1")
    data = store()
    f = data["reviews"][0]
    assert f["source"]["kind"] == "file" and f["source"]["name"] == "match.webm"
    assert [round(m["at"]) for m in f["marks"]] == [12, 20]
    assert len(p.evaluate("localStorage['touchline.v2']")) < 20000
    p.screenshot(path=os.path.join(os.getenv("SCREEN_DIR", "/tmp"), "Touchline-review-file.png"))
    p.reload()
    click("Разбор видео")
    assert p.locator(".reviewItem").count() == 2
    for width in [360, 768]:
        p.set_viewport_size({"width": width, "height": 800})
        p.locator(".reviewItem button").first.click()
        assert p.evaluate("document.body.scrollWidth") <= width, width
        click("← Все разборы")
    click("English")
    click("Video review")
    p.locator(".reviewItem button").last.click()
    assert "Play episodes" in p.inner_text("main")
    p.screenshot(path=os.path.join(os.getenv("SCREEN_DIR", "/tmp"), "Touchline-review-phone.png"))
    assert not errors, errors
    b.close()
    print("PASS")

"""Following a player through a local video, metres, the board and the view cone. Needs ffmpeg."""
import os, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright, expect

folder = tempfile.mkdtemp()
clip = os.path.join(folder, "match.webm")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=0x2f7d4f:size=640x360:rate=10", "-t", "12",
                "-c:v", "libvpx", "-b:v", "1M", "-g", "5", clip], check=True)
shots = os.getenv("SCREEN_DIR", "/tmp")
def see(x, y):
    """A camera in the stand, the same as in calibration.test.ts."""
    depth = 40 + (68 - y)
    return .5 + (x - 52.5) * .4 / depth, .1 + 26 / depth
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    p = b.new_page(viewport={"width": 1440, "height": 1300})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(8000)
    p.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219"))
    click = lambda label: p.get_by_role("button", name=label, exact=True).first.click()
    review = lambda: p.evaluate("JSON.parse(localStorage['touchline.v2']).reviews[0]")
    now = lambda: p.evaluate("document.querySelector('video.screen').currentTime")
    settled = lambda s: p.wait_for_function("s => (v => !v.seeking && Math.abs(v.currentTime - s) < .06)(document.querySelector('video.screen'))", arg=s)
    def tap(x, y):
        q = p.evaluate("""([x, y]) => {
          const s = document.querySelector('.tracks'), v = s.viewBox.baseVal;
          s.scrollIntoView({ block: 'nearest' });
          const q = new DOMPoint(x * v.width, y * v.height).matrixTransform(s.getScreenCTM());
          return [q.x, q.y] }""", see(x, y))
        p.mouse.click(*q)
    click("Разбор видео")
    p.get_by_label("Или видео с устройства").set_input_files(clip)
    follow = p.get_by_role("button", name="Следить за игроком", exact=True)
    expect(follow).to_be_disabled()
    p.get_by_label("Файл видео").set_input_files(clip)
    expect(follow).to_be_enabled()
    p.evaluate("document.querySelector('video.screen').currentTime = 2"); settled(2)
    follow.click()
    assert p.locator("video.screen").evaluate("v => v.controls") is False
    for i in range(9):
        settled(2 + i / 2)
        tap(20 + 2.5 * i, 34)
    settled(6.5)
    assert [x[0] for x in review()["tracks"][0]["points"]] == [2 + i / 2 for i in range(9)]
    expect(p.locator(".trackBar")).to_contain_text("Без разметки поля метров нет")
    click("Разметка поля")
    for name, x, y in [("Угол штрафной вверху, левая", 16.5, 13.84), ("Угол штрафной внизу, левая", 16.5, 54.16),
                       ("Средняя линия вверху", 52.5, 0), ("Средняя линия внизу", 52.5, 68)]:
        p.get_by_role("group", name="Точки поля").get_by_role("button", name=name, exact=True).click()
        tap(x, y)
    assert "Поле найдено" in p.inner_text(".matching")
    assert p.get_by_role("button", name="Открыть на доске").count() == 0
    assert p.locator(".tracks .lines").count() > 4
    p.locator(".matching").get_by_role("button", name="Готово").click()
    expect(p.locator(".trackBar")).to_contain_text("20 м · 4.0 с")
    # Keys step along the video, a point can be corrected and removed.
    p.keyboard.press("ArrowLeft"); settled(6)
    p.keyboard.press("Backspace")
    assert len(review()["tracks"][0]["points"]) == 8
    tap(40, 34); settled(6.5)
    assert len(review()["tracks"][0]["points"]) == 9
    p.keyboard.press("ArrowLeft"); settled(6); p.keyboard.press("ArrowLeft"); settled(5.5)
    expect(p.locator(".tracks text")).to_contain_text("км/ч")
    p.screenshot(path=os.path.join(shots, "Touchline-track.png"))
    for width in [360, 768]:
        p.set_viewport_size({"width": width, "height": 800})
        assert p.evaluate("document.body.scrollWidth") <= width, width
        p.screenshot(path=os.path.join(shots, f"Touchline-track-{width}.png"), full_page=True)
    p.set_viewport_size({"width": 1440, "height": 1300})
    p.locator(".trackBar").get_by_role("button", name="Готово").click()
    expect(p.locator(".trackList article")).to_contain_text("18")
    # An empty path leaves nothing behind; a second player gets the same lines.
    follow.click()
    assert len(review()["tracks"]) == 2 and review()["tracks"][1]["pitch"]["points"]
    p.locator(".trackBar").get_by_role("button", name="Готово").click()
    assert len(review()["tracks"]) == 1
    # A saved path plays with the video.
    p.locator(".trackList .at").click()
    p.wait_for_function("document.querySelector('.tracks path') && document.querySelector('video.screen').currentTime > 2.5")
    p.evaluate("document.querySelector('video.screen').pause()")
    p.screenshot(path=os.path.join(shots, "Touchline-track-list.png"))
    # To the board: an animated drawing with a view cone.
    p.locator(".trackList").get_by_role("button", name="На доску").click()
    p.wait_for_selector("dialog[open] .editor")
    expect(p.locator(".frameBar button")).to_have_count(5 + 2)
    click("Перенос")
    spot = p.locator(".board g[transform] circle").first.bounding_box()
    p.mouse.click(spot["x"] + spot["width"] / 2, spot["y"] + spot["height"] / 2)
    click("Обзор игрока")
    p.get_by_label("Куда смотрит").fill("40")
    expect(p.locator(".board .look")).to_have_count(1)
    p.screenshot(path=os.path.join(shots, "Touchline-look.png"))
    click("В каталог")
    own = p.evaluate("JSON.parse(localStorage['touchline.v2']).own[0]")
    assert len(own["frames"]) == 5 and own["frames"][0][0]["look"] == 40 and own["frames"][1][0]["look"] == 0, own["frames"][:2]
    assert own["tempo"] == 1
    # The path is burnt into the MP4 cut.
    click("Разбор видео")
    p.locator(".reviewItem button").click()
    p.get_by_label("Файл видео").set_input_files(clip)
    expect(follow).to_be_enabled()
    p.evaluate("document.querySelector('video.screen').currentTime = 4"); settled(4)
    p.locator(".markBar .lime").first.click()
    with p.expect_download(timeout=60000) as d:
        click("Нарезка MP4")
    out = os.path.join(shots, "track.mp4"); d.value.save_as(out)
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", "4", "-i", out, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         check=True, capture_output=True).stdout
    lime = sum(1 for i in range(0, 1280 * 660 * 3, 3) if raw[i] > 150 and raw[i + 1] > 200 and raw[i + 2] < 140)
    assert lime > 300, lime
    p.get_by_label("Удалить путь").click()
    expect(p.locator(".trackList article")).to_have_count(0)
    assert "tracks" not in review()
    assert not errors, errors
    b.close()
print("PASS")

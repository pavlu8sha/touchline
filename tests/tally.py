"""Own mark types, players, halves, CSV and the MP4 cut. Needs ffmpeg, Python Playwright and Chromium."""
import json, os, shutil, subprocess, tempfile
from playwright.sync_api import sync_playwright

folder = tempfile.mkdtemp()
clip = os.path.join(folder, "match.webm")
# Every second has its own brightness, so the cut can be checked by its frames.
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
                "color=black:size=320x180:rate=10,geq=lum='16+5*floor(T)':cb=128:cr=128", "-t", "40",
                "-c:v", "libvpx", "-b:v", "1M", "-g", "20", clip], check=True)
shots = os.getenv("SCREEN_DIR", "/tmp")
def probe(path, entry):
    return subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", entry, "-of", "csv=p=0", path],
                          check=True, capture_output=True, text=True).stdout.strip()
def light(path, second):
    """Average brightness of the picture above the caption."""
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(second), "-i", path, "-frames:v", "1", "-vf",
                          "crop=iw/3:ih/3:20:20,scale=1:1,format=rgb24", "-f", "rawvideo", "-"], check=True, capture_output=True).stdout
    return raw[0]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"))
    p = b.new_page(viewport={"width": 1440, "height": 1300})
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(8000)
    p.goto(os.getenv("TOUCHLINE_URL", "http://127.0.0.1:43219"))
    p.evaluate("""() => { const k = 'touchline.v2', d = JSON.parse(localStorage[k] || 'null') || { version: 2, own: [], favorites: [], plans: [], log: [],
        draft: { id: 'd', title: '', team: '', date: '', age: 12, players: 12, time: 60, goal: '', blocks: [], review: '' } };
      d.teams = [{ id: 'g', name: 'U12', age: 12, players: [{ id: 'p1', name: 'Игрок 7' }, { id: 'p2', name: 'Игрок 9' }] }];
      localStorage[k] = JSON.stringify(d) }""")
    p.reload()
    def click(label):
        p.get_by_role("button", name=label, exact=True).first.click()
    def store():
        return p.evaluate("JSON.parse(localStorage['touchline.v2'])")
    def seek(s):
        p.evaluate("s => { document.querySelector('video.screen').currentTime = s }", s)
        p.wait_for_function("s => (v => !v.seeking && Math.abs(v.currentTime - s) < .1)(document.querySelector('video.screen'))", arg=s)
    click("Разбор видео")
    p.get_by_label("Или видео с устройства").set_input_files(clip)
    assert p.get_by_role("button", name="Нарезка MP4").is_disabled()
    p.get_by_label("Файл видео").set_input_files(clip)
    p.wait_for_function("document.querySelector('video.screen')?.readyState >= 1")
    p.get_by_label("Название разбора").fill("U12 финал")
    p.get_by_label("Группа", exact=True).first.fill("U12")
    # Halves
    seek(2); click("Начался 1-й тайм")
    seek(20); click("Начался 2-й тайм")
    assert store()["reviews"][0]["kickoff"] == {"first": 2, "second": 20}
    # Own type, refused twice
    click("Свои типы")
    p.get_by_label("Название типа").fill("Потеря")
    p.get_by_label("Категория").select_option(label="Ошибка")
    click("Добавить тип")
    p.get_by_label("Название типа").fill("потеря")
    click("Добавить тип")
    assert "ещё не должно быть" in p.inner_text(".markBar")
    assert store()["labels"] == [{"name": "Потеря", "tag": 1}]
    click("Свои типы")
    # A number key marks at once, with the chosen player
    p.get_by_label("Игрок для новых меток").select_option(label="Игрок 7")
    seek(8)
    p.locator("h1").first.click()
    p.keyboard.press("7")
    m = store()["reviews"][0]["marks"]
    assert [(x["at"], x["tag"], x["label"], x["player"]) for x in m] == [(8, 1, "Потеря", "p1")], m
    # One tap on a type
    p.get_by_label("Игрок для новых меток").select_option(label="Игрок 9")
    p.get_by_label("Метить одним касанием").check()
    seek(30)
    p.locator(".markBar").get_by_role("button", name="Удачно").click()
    m = store()["reviews"][0]["marks"]
    assert len(m) == 2 and m[1]["tag"] == 0 and "label" not in m[1] and m[1]["player"] == "p2"
    # Typing digits into a note adds no marks
    p.get_by_label("Заметка", exact=True).first.fill("")
    p.get_by_label("Заметка", exact=True).first.press_sequentially("12")
    assert len(store()["reviews"][0]["marks"]) == 2
    assert "1Т 1′" in p.inner_text(".marks") and "2Т 1′" in p.inner_text(".marks")
    # Counts, and a filter from the table
    p.locator(".tally summary").click()
    rows = [r.split("\t") for r in p.locator(".tally tbody tr").all_inner_texts()]
    assert sorted(rows) == sorted([["Потеря", "1", "0", "1"], ["Удачно", "0", "1", "1"], ["Игрок 7", "0", "1", "1"], ["Игрок 9", "1", "0", "1"]]), rows
    p.screenshot(path=os.path.join(shots, "Touchline-tally.png"), full_page=True)
    p.locator(".tally").get_by_role("button", name="Игрок 9").click()
    assert p.locator(".marks li").count() == 1
    p.get_by_label("Фильтр по игроку").select_option("")
    with p.expect_download() as d:
        click("Скачать таблицу CSV")
    text = open(d.value.path(), encoding="utf-8").read()
    assert text.startswith("\ufeffВремя;Секунда") and "0:08;8;1;1;Потеря;Ошибка;Игрок 7;12;" in text, text
    # Names stay out of the plan, which can be sent as a link
    click("В план занятия")
    note = store()["draft"]["blocks"][-1]["note"]
    assert "Потеря" in note and "Игрок" not in note
    # The cut: 3-16 with a 4 s stop on the drawing at 8, then 25-38
    p.locator(".marks").get_by_role("button", name="Рисунок", exact=True).first.click()
    p.wait_for_selector(".sketch.editing")
    p.locator(".sketch").click(position={"x": 300, "y": 300})
    click("Готово")
    with p.expect_download(timeout=60000) as d:
        click("Нарезка MP4")
    mp4 = os.path.join(shots, "Touchline-cut.mp4")
    shutil.copy(d.value.path(), mp4)
    assert probe(mp4, "stream=codec_name,width,height") == "h264,1280,720"
    assert abs(float(probe(mp4, "format=duration")) - 30) < .2
    # Before, during and after the stop, then the second episode. Steps are 5 levels a second.
    seen = [light(mp4, s) for s in [1.5, 5.5, 8.5, 10.5, 18.5, 28.5]]
    want = [4, 8, 8, 9, 26, 36]
    real = [light(clip, s + .5) for s in want]
    assert all(abs(a - b_) <= 3 for a, b_ in zip(seen, real)), (seen, real)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "6", "-i", mp4, "-frames:v", "1", os.path.join(shots, "Touchline-cut.png")], check=True)
    # Removing a type keeps its marks
    click("Свои типы")
    p.get_by_role("button", name="Убрать тип Потеря").click()
    s = store()
    assert s["labels"] == [] and s["reviews"][0]["marks"][0]["label"] == "Потеря"
    assert p.locator(".marks li").first.get_by_label("Тип", exact=True).input_value() == "l:Потеря"
    click("Свои типы")
    for width in [360, 768]:
        p.set_viewport_size({"width": width, "height": 800})
        assert p.evaluate("document.body.scrollWidth") <= width, width
        p.screenshot(path=os.path.join(shots, f"Touchline-tally-{width}.png"), full_page=True)
    click("English")
    assert "Event count" in p.inner_text(".tally") and "Own types" in p.inner_text(".markBar")
    assert not errors, errors
    b.close()
    print("PASS")

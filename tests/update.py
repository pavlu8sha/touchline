"""A new release reaches a phone that already has the app cached."""
import functools, http.server, pathlib, re, shutil, tempfile, threading
from playwright.sync_api import sync_playwright, expect

site = pathlib.Path(tempfile.mkdtemp())
shutil.copytree("dist", site, dirs_exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        # GitHub Pages lets browsers keep files for ten minutes.
        self.send_header("Cache-Control", "max-age=600")
        super().end_headers()

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=site))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=shutil.which("google-chrome"), args=["--enable-unsafe-swiftshader"])
    p = b.new_page(viewport={"width": 390, "height": 844})
    p.set_default_timeout(8000)
    p.goto(f"http://127.0.0.1:{server.server_port}/?studio=1")
    p.wait_for_function("navigator.serviceWorker.controller")
    p.reload()
    banner = p.get_by_text("Вышла новая версия")
    expect(banner).to_have_count(0)
    html = site / "index.html"
    html.write_text(html.read_text().replace("<title>", "<title>NEW ", 1))
    sw = site / "sw.js"
    sw.write_text(sw.read_text().replace('key="touchline-', 'key="touchline-9'))
    # The new release no longer has the 3D part the open page would ask for.
    stage = next((site / "assets").glob("stage-*.js"))
    stage.unlink()
    sw.write_text(re.sub(r'"./assets/stage-[^"]+",?', "", sw.read_text()))
    p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(banner).to_be_visible()
    def show3d():
        p.locator(".card .view").first.click()
        p.get_by_role("button", name="3D", exact=True).first.click()
        expect(p.locator(".cinema canvas")).to_be_visible()
        expect(p.get_by_text("Загружаем 3D…")).to_have_count(0, timeout=20000)
        expect(p.get_by_role("alert")).to_have_count(0)
        p.keyboard.press("Escape")
    show3d()
    p.get_by_role("button", name="Обновить", exact=True).click()
    p.wait_for_function("document.title.startsWith('NEW')")
    p.context.set_offline(True)
    p.reload()
    p.wait_for_selector(".card")
    show3d()
    b.close()
shutil.rmtree(site)
print("update: OK")

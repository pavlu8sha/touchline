"""Build with VITE_SUPABASE_URL=https://synthetic.invalid and a synthetic publishable key. All API calls intercepted."""
import json
import shutil
import time
from playwright.sync_api import sync_playwright

user = {"id":"00000000-0000-4000-8000-000000000001","email":"demo@example.invalid"}
session = {"user":user,"access_token":"fake","refresh_token":"fake","expires_at":int(time.time())+3600}
db = {}
def mock(route):
    req=route.request
    if req.method=="OPTIONS":
        return route.fulfill(status=204,headers={"access-control-allow-origin":"*","access-control-allow-methods":"POST, GET, PATCH","access-control-allow-headers":"*"})
    if "/auth/v1/user" in req.url:
        body=user
    else:
        assert "touchline_backups" in req.url
        if req.method=="GET":
            body=[db] if db else []
        else:
            db.update(req.post_data_json)
            body={"revision":db["revision"]}
    route.fulfill(json=body,headers={"access-control-allow-origin":"*"})

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which("chromium"))
    p=b.new_page()
    p.route("https://synthetic.invalid/**",mock)
    p.add_init_script("localStorage.setItem('sb-synthetic-auth-token',"+json.dumps(json.dumps(session))+")")
    p.on("dialog",lambda d:d.accept())
    p.set_default_timeout(5000)
    p.goto("http://127.0.0.1:43228")
    def click(s):
        p.get_by_role("button",name=s,exact=True).first.click()
    click("Мои данные")
    click("Включить синхронизацию")
    p.get_by_text("Синхронизировано",exact=True).wait_for()
    click("Упражнения")
    p.get_by_label("Title",exact=True).fill("Local")
    click("Мои данные")
    click("Обновить сейчас")
    def revision(n):
        for _ in range(50):
            p.wait_for_timeout(100)
            if db["revision"]==n:return
        raise AssertionError(n)
    revision(2)
    assert db["payload"]["draft"]["title"]=="Local"
    db["revision"]=3
    db["payload"]["draft"]["title"]="Remote"
    click("Обновить сейчас")
    p.wait_for_function("JSON.parse(localStorage['touchline.v2']).draft.title==='Remote'")
    p.get_by_label("Title",exact=True).fill("Offline")
    db["revision"]=4
    db["payload"]["draft"]["title"]="Other"
    click("Обновить сейчас")
    p.get_by_text("Версии различаются",exact=False).wait_for()
    assert p.get_by_label("Title",exact=True).input_value()=="Offline"
    assert db["payload"]["draft"]["title"]=="Other"
    p.close()
    p=b.new_page()
    p.route("https://synthetic.invalid/**",mock)
    p.add_init_script("localStorage.setItem('sb-synthetic-auth-token',"+json.dumps(json.dumps(session))+")")
    p.on("dialog",lambda d:d.accept())
    p.set_default_timeout(6000)
    p.goto("http://127.0.0.1:43228")
    click("Мои данные")
    click("Проверить")
    click("Восстановить")
    with p.expect_download():
        click("Заменить библиотеку")
    assert p.get_by_label("Title",exact=True).input_value()=="Other"
    b.close()
    print("PASS")

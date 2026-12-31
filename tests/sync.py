"""Build with VITE_SUPABASE_URL=https://synthetic.invalid and a synthetic publishable key. All API calls intercepted."""
import json
import os
import shutil
import time
from playwright.sync_api import sync_playwright

user = {"id":"00000000-0000-4000-8000-000000000001","email":"demo@example.invalid"}
other_user = {"id":"00000000-0000-4000-8000-000000000002","email":"second@example.invalid"}
session = {"user":user,"access_token":"fake","refresh_token":"fake","expires_at":int(time.time())+3600}
db = {}
records = {}
def mock(route):
    req=route.request
    if req.method=="OPTIONS":
        return route.fulfill(status=204,headers={"access-control-allow-origin":"*","access-control-allow-methods":"POST, GET, PATCH","access-control-allow-headers":"*"})
    if "/auth/v1/user" in req.url:
        body=other_user if req.headers.get("authorization","").endswith("fake-other") else user
    elif any(key in req.url for key in ("touchline_profiles","touchline_trials","touchline_checkpoints")):
        table=req.url.split("?")[0].split("/")[-1]
        if req.method=="GET":
            body=[records[table]] if table in records else []
        else:
            body=req.post_data_json
            if table=="touchline_trials":
                body["expires_at"]="2099-01-01T00:00:00Z"
            records[table]=body
    else:
        assert "touchline_backups" in req.url
        if req.method=="GET":
            body=[db] if db else []
        else:
            db.update(req.post_data_json)
            body={"revision":db["revision"]}
    route.fulfill(json=body,headers={"access-control-allow-origin":"*"})

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE") or shutil.which("chromium"))
    p=b.new_page()
    p.route("https://synthetic.invalid/**",mock)
    p.add_init_script("localStorage.setItem('sb-synthetic-auth-token',"+json.dumps(json.dumps(session))+")")
    p.add_locator_handler(p.locator("dialog.ask"), lambda box: box.locator("button").last.click())
    p.set_default_timeout(5000)
    p.goto("http://127.0.0.1:43228")
    def click(s):
        p.get_by_role("button",name=s,exact=True).first.click()
    click("Мои данные")
    p.get_by_label("Имя",exact=True).fill("Trial Coach")
    click("Сохранить профиль")
    click("Попробовать 14 дней без карты")
    click("Записать контрольную копию")
    p.get_by_text("Открыть контрольную копию",exact=True).wait_for()
    assert records["touchline_profiles"]["display_name"]=="Trial Coach"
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
    p.set_default_timeout(6000)
    p.goto("http://127.0.0.1:43228")
    click("Мои данные")
    click("Проверить")
    click("Восстановить")
    with p.expect_download():
        click("Заменить библиотеку")
        p.locator("dialog.ask .lime").click(no_wait_after=True)
    p.wait_for_function("document.querySelector('[aria-label=Title]').value === 'Other'")
    assert p.get_by_label("Title",exact=True).input_value()=="Other"
    b.close()
    print("PASS")

# Registration must opt in to account creation. No email leaves this test.
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE") or shutil.which("chromium"))
    p = b.new_page()
    p.set_default_timeout(8000)
    calls = []
    def auth(route):
        if route.request.method == "OPTIONS":
            return mock(route)
        assert "/auth/v1/otp" in route.request.url
        calls.append(route.request.post_data_json["create_user"])
        route.fulfill(json={},headers={"access-control-allow-origin":"*"})
    p.route("https://synthetic.invalid/**",auth)
    p.goto("http://127.0.0.1:43228/?welcome=1")
    p.get_by_text("Регистрация или вход").click()
    p.get_by_placeholder("Email").fill("coach@example.invalid")
    for label in ["Создать аккаунт по почте","Получить ссылку для входа"]:
        p.get_by_text(label).click()
        p.get_by_text("Откройте ссылку в почте.").wait_for()
    assert calls==[True,False],calls
    b.close()
    print("Registration PASS")

# Supabase broadcasts a new session from another tab. Both panels must remount.
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE") or shutil.which("chromium"))
    p = b.new_page()
    p.set_default_timeout(8000)
    p.route("https://synthetic.invalid/**", mock)
    p.add_init_script("localStorage.setItem('sb-synthetic-auth-token',"+json.dumps(json.dumps(session))+")")
    p.goto("http://127.0.0.1:43228/?studio=1&account=1")
    field = p.get_by_label("Имя", exact=True)
    field.fill("Private draft A")
    other = {**session, "user":other_user, "access_token":"fake-other"}
    p.evaluate("""s => {
      localStorage.setItem('sb-synthetic-auth-token', JSON.stringify(s));
      new BroadcastChannel('sb-synthetic-auth-token').postMessage({event:'SIGNED_IN',session:s});
    }""",other)
    p.get_by_text(other["user"]["email"],exact=True).wait_for()
    assert field.count()==1 and field.input_value()!="Private draft A"
    assert p.get_by_role("button",name="Включить синхронизацию",exact=True).count()==1
    b.close()
    print("Account switch PASS")

"""Synthetic actor/late-response regressions. All URLs intercepted; no cloud or actual identity."""
import json, os, shutil, time
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

actors = {k: {"id":f"00000000-0000-4000-8000-00000000000{i}","email":f"{k}@example.invalid"}
          for i,k in enumerate(("A","B"),1)}
def session(k):
    return {"user":actors[k],"access_token":"fake-"+k,"refresh_token":"fake-"+k,"expires_at":int(time.time())+3600}
assets=Path(os.getenv("TOUCHLINE_ACCOUNT_DIST","dist-account"))
headers={"access-control-allow-origin":"*","access-control-allow-methods":"POST, GET, PATCH, DELETE","access-control-allow-headers":"*"}
hold=[]; reads=[]; writes=[]; pending=[]; backups={}; snapshots={}
def mock(route):
    req=route.request; u=urlparse(req.url)
    if u.hostname=="127.0.0.1":
        path=assets/(u.path.lstrip("/") or "index.html")
        if path.is_file(): return route.fulfill(path=str(path))
        return route.abort()
    if u.hostname!="synthetic.invalid": return route.abort()
    if req.method=="OPTIONS": return route.fulfill(status=204,headers=headers)
    actor=req.headers.get("authorization","").split("fake-")[-1]
    assert actor in actors, (req.url,actor)
    if u.path=="/auth/v1/user": return route.fulfill(json=actors[actor],headers=headers)
    query=parse_qs(u.query); table=u.path.rsplit("/",1)[-1]; owner=query.get("owner",[""])[0]
    assert req.method in ("GET","POST","PATCH"),(req.method,u.path)
    if req.method!="GET":
        payload=req.post_data_json; writes.append((actor,table,payload))
        assert owner in ("",f"eq.{actors[actor]['id']}"),(actor,owner)
        if table=="touchline_backups":
            backups[actor]={**backups.get(actor,{}),**payload,"saved_at":"2027-01-01T00:00:00Z"}
            return route.fulfill(json={"revision":backups[actor]["revision"],"saved_at":backups[actor]["saved_at"]},headers=headers)
        raise AssertionError((actor,table))
    assert owner==f"eq.{actors[actor]['id']}",(actor,owner)
    cols=query.get("select",[""])[0]; reads.append((actor,table,cols))
    if table=="touchline_profiles":
        body=[{"display_name":f"Coach {actor}","club":"","team":""}]
    elif table=="touchline_trials": body=[]
    elif table=="touchline_checkpoints":
        if cols=="owner": body=[{"owner":actors[actor]["id"]}]
        elif cols=="payload": body={"payload":snapshots[actor]}
        else: raise AssertionError(cols)
    elif table=="touchline_backups": body=[backups[actor]] if actor in backups else []
    else: raise AssertionError(table)
    if hold and hold[0]==(actor,table,cols):
        hold.pop(0);pending.append((route,body));return
    return route.fulfill(json=body,headers=headers)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE") or shutil.which("chromium"))
    p=b.new_page(viewport={"width":1200,"height":950},accept_downloads=True,service_workers="block")
    p.set_default_timeout(10000);p.route("**/*",mock)
    errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda msg:errors.append(msg.text) if "same key" in msg.text else None)
    p.add_init_script("localStorage.setItem('sb-synthetic-auth-token',"+json.dumps(json.dumps(session("A")))+")")
    p.goto("http://127.0.0.1:43228/?studio=1&account=1")
    def button(text): return p.get_by_role("button",name=text,exact=True).first
    def switch(k):
        p.evaluate("""s=>{ localStorage.setItem('sb-synthetic-auth-token',JSON.stringify(s)); const c=new BroadcastChannel('sb-synthetic-auth-token'); c.postMessage({event:'SIGNED_IN',session:s}); setTimeout(()=>c.close(),100) }""",session(k))
        expect(p.get_by_text(actors[k]["email"],exact=True)).to_be_attached()
        expect(p.get_by_label("Имя",exact=True)).to_have_value("Coach "+k)
    def title(): return p.evaluate("JSON.parse(localStorage['touchline.v2']).draft.title")
    def state(name):
        d=p.evaluate("JSON.parse(localStorage['touchline.v2'])")
        d["draft"]["title"]=name
        return d
    def confirm(): p.locator("dialog.ask .lime").click()
    def wait_pending():
        for _ in range(100):
            p.wait_for_timeout(100)
            if pending:return
        raise AssertionError("synthetic delayed request never arrived")
    def release():
        route,body=pending.pop(0);route.fulfill(json=body,headers=headers);p.wait_for_timeout(350)
    def off(): expect(button("Включить синхронизацию")).to_be_visible()
    expect(p.get_by_label("Имя",exact=True)).to_have_value("Coach A")
    p.get_by_label("Title",exact=True).fill("LOCAL")
    snapshots["A"]=state("A recovery");snapshots["B"]=state("B recovery")
    # Original P1: old A confirmation after A→B must not enable B.
    button("Включить синхронизацию").click();p.locator("dialog.ask[open]").wait_for()
    switch("B");confirm();off();p.wait_for_timeout(350)
    assert not writes and title()=="LOCAL"
    # Even A→B→A cannot reuse a previously authorized generation.
    switch("A");button("Включить синхронизацию").click();p.locator("dialog.ask[open]").wait_for()
    switch("B");switch("A");confirm();off();p.wait_for_timeout(350)
    assert not writes and title()=="LOCAL"
    print("Stale sync confirmation A→B and A→B→A PASS",flush=True)
    # A fresh B operation is not silently disabled. An already-launched B pull
    # returns after switching to A; callback may not overwrite the local draft.
    switch("B");button("Включить синхронизацию").click();confirm()
    expect(p.get_by_text("Синхронизировано",exact=True)).to_be_visible()
    assert len(writes)==1 and writes[0][:2]==("B","touchline_backups")
    backups["B"]["revision"]=2;backups["B"]["payload"]=state("B newer remote")
    hold.append(("B","touchline_backups","revision,payload"))
    button("Обновить сейчас").click();wait_pending()
    switch("A");release();off()
    assert title()=="LOCAL" and len(writes)==1
    print("Late sync pull after owner change PASS",flush=True)
    # A delayed recovery point must not create a preview in B.
    hold.append(("A","touchline_checkpoints","payload"))
    button("Открыть контрольную копию").click();wait_pending()
    switch("B");release()
    expect(button("Заменить библиотеку")).to_have_count(0)
    assert title()=="LOCAL"
    # A valid preview that was already shown becomes invalid during confirmation.
    button("Открыть контрольную копию").click()
    button("Заменить библиотеку").click();p.locator("dialog.ask[open]").wait_for()
    switch("A");confirm()
    expect(button("Заменить библиотеку")).to_have_count(0)
    assert title()=="LOCAL" and len(writes)==1
    print("Late and already-visible recovery preview invalidation PASS",flush=True)
    # An old check/restore response is likewise discarded.
    hold.append(("A","touchline_backups","revision,payload,saved_at"))
    button("Проверить").click();wait_pending()
    switch("B");release()
    # B's check remains explicit; no extra write or stale revision.
    expect(button("В облако")).to_be_disabled()
    assert title()=="LOCAL" and len(writes)==1
    assert not errors,errors
    print("Late manual backup response and distinct React keys PASS",flush=True)
    b.close()

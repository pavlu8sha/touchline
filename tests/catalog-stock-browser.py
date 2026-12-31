"""Synthetic UI checks for #69, from local OFF/ON builds only; no external network."""
from pathlib import Path
from urllib.parse import urlparse
import json, os, subprocess
from playwright.sync_api import sync_playwright, expect

fixture_script = """
import { fresh, empty } from "./src/data.ts";
import { library } from "./src/program.ts";
const draft={...empty(), title:"Synthetic U7", team:"QA-U7", teamId:"qa-team", age:7, players:4, blocks:[{exercise:library.find(d=>d.id==="target"),min:10,note:""}],stock:{balls:2,cones:4,bibs:2,goals:0}};
const history={...draft,id:"old-log",date:"2026-12-20",attendance:{team:"qa-team",here:["qa1","qa2","qa3","qa4"],of:4,guests:0}};
console.log(JSON.stringify({...fresh(),draft,log:[history],teams:[{id:"qa-team",name:"QA-U7",age:7,players:[1,2,3,4].map(n=>({id:"qa"+n,name:"Synthetic "+n}))}]}));
"""
fixture=json.loads(subprocess.check_output(["node","--experimental-strip-types","--input-type=module","-e",fixture_script],text=True))
def test(browser,width,lang,pilot,partial=False):
    # Fresh per-case fixture; all players/plans synthetic and stored only in mock browser.
    data=json.loads(json.dumps(fixture))
    if partial: data["draft"]["stock"]={"balls":4,"cones":16,"bibs":2}
    context=browser.new_context(viewport={"width":width,"height":900})
    page=context.new_page()
    page.set_default_timeout(8000)
    build=Path("dist" if pilot else "dist-off")
    def local(route):
        path=build/(urlparse(route.request.url).path.lstrip("/") or "index.html")
        if urlparse(route.request.url).hostname=="127.0.0.1" and path.is_file(): route.fulfill(path=str(path))
        else: route.abort()
    page.route("**/*", local)
    page.add_init_script("if(!localStorage.getItem('touchline.v2'))localStorage.setItem('touchline.v2',"+json.dumps(json.dumps(data))+")")
    page.goto("http://127.0.0.1:43219/?studio=1&lang="+lang)
    ru=lang=="ru"
    text=lambda a,b:a if ru else b
    page.locator(".card").first.wait_for()
    review=page.get_by_role("button",name=text("На проверке U7–U13","Review U7–U13"),exact=True)
    if pilot:
        expect(review).to_have_count(1)
    else:
        expect(review).to_have_count(0)
        assert not any("pilot66" in x for x in page.locator(".card").all_text_contents())
    state=lambda:page.evaluate("JSON.parse(localStorage.getItem('touchline.v2'))")
    if width<=760: page.locator(".mobile .planTab").click()
    page.locator("aside .rollButton").click()
    dialog=page.locator("dialog.roll[open]")
    dialog.wait_for()
    quiet=dialog.get_by_text(text("Тихий гол","Quiet goal"),exact=False)
    if pilot and partial:
        expect(quiet).to_have_count(1)
        expect(dialog.get_by_text(text("Запас неизвестен: Ворота","Stock unknown: Goals"),exact=False).first).to_be_visible()
    else: expect(quiet).to_have_count(0)
    # Keep current exercise; recommendations never auto-replace it.
    page.locator("dialog.roll button[aria-label=Close]").click()
    dialog.wait_for(state="hidden")
    assert state()==data
    if width<=760: page.locator(".mobile .tabButton").first.click()
    if pilot:
        review.click()
        expect(page.locator(".card")).to_have_count(20)
        card=page.locator(".card").filter(has_text=text("Тихий гол","Quiet goal"))
        expect(card).to_have_count(1)
        expect(card.get_by_text(text("Запас неизвестен","Stock unknown") if partial else text("Не хватает","Short"),exact=False).first).to_be_visible()
        if width<=760: page.get_by_role("button",name=text("Фильтры","Filters"),exact=True).click()
        stock_filter=page.get_by_label(text("По заданному запасу","Use entered equipment"),exact=True)
        stock_filter.check()
        expect(card).to_have_count(1 if partial else 0)
        # Squad filter must remain independent.
        expect(page.get_by_label(text("Под мой состав","Fits squad"),exact=True)).not_to_be_checked()
        stock_filter.uncheck()
        expect(page.locator(".card")).to_have_count(20)
        # Explicit manual selection remains available with the warning BEFORE click.
        card.locator(".view").click()
        page.locator("dialog.view[open]").wait_for()
        expect(page.locator("dialog.view").get_by_text(text("Запас неизвестен","Stock unknown") if partial else text("Не хватает","Short"),exact=False).first).to_be_visible()
        page.get_by_role("button",name=text("В план","Add to plan"),exact=True).click()
        page.locator("dialog[open]").wait_for(state="hidden")
        assert state()["draft"]["blocks"][-1]["exercise"]["id"]=="pilot66-roll"
        assert state()["draft"]["stock"]==data["draft"]["stock"]
        assert state()["draft"]["teamId"]=="qa-team" and state()["log"]==data["log"]
        if width<=760: page.locator(".mobile .planTab").click()
        if not partial:
            expect(page.locator("aside .shortage")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth") <= width+1
    print(width,lang,"ON" if pilot else "OFF","unknown goals" if partial else "limited stock","PASS",flush=True)
    context.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for width,lang,pilot,partial in [(390,"ru",False,False),(1200,"en",False,False),(320,"en",True,False),(390,"ru",True,False),(390,"en",True,True),(1200,"ru",True,True)]:
        test(browser,width,lang,pilot,partial)
    browser.close()

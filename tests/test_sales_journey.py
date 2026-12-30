"""Run the sales-admin workflow at real Chromium zoom levels on the release bundle."""
import argparse
import json
import math
import shutil
from functools import partial
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from test_workspace import Handler, ROOT, StaticServer


def sales_journey(page, url, artifact=None):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    page.goto(url)
    page.wait_for_selector("#search-list")

    def visible(selector):
        return page.locator(selector).filter(visible=True).first

    def click(selector):
        visible(selector).click()

    def open_chat(cid):
        if visible(".back-list").is_visible():
            click(".back-list")
        click(f'.chatrow[data-id="{cid}"]')

    def nav(module):
        selector = f'[data-act=nav][data-id={module}]'
        if not visible(selector).is_visible() and visible(".back-list").is_visible():
            click(".back-list")
        if visible(selector).is_visible():
            click(selector)
        else:
            click("[data-w=mobileMenu]")
            click(f'[data-w=popRun][data-id=module-{module}]')

    def capture(state):
        width = page.evaluate("innerWidth")
        for selector in [".thread", ".task-inspector", "#modal", ".task-source-bar", ".toolpane"]:
            locator = visible(selector)
            if locator.is_visible():
                assert locator.evaluate(
                    "el=>el.getBoundingClientRect().left>=-1&&el.getBoundingClientRect().right<=innerWidth+1"
                ), (state, selector, width)
        if artifact:
            page.screenshot(path=artifact / f"{state}.png", animations="disabled")

    open_chat("c11")
    click(".work-owner")
    expect(page.get_by_role("menuitem", name="Dimas Prasetyo")).to_be_disabled()
    page.keyboard.press("Escape")
    open_chat("c0")

    click(".reply-identity")
    click("[data-desk=senderAcc][data-id=pj]")
    expect(visible(".sendbtn")).to_have_text("Send via Penjualan")
    expect(visible(".sendbtn span")).to_be_visible()
    page.fill("#composer", "I will check with our warehouse.")
    capture("sender")
    click(".sendbtn")
    expect(page.locator(".message.out").last).to_contain_text("via Penjualan")
    click(".reply-identity")
    click("[data-desk=senderAcc][data-id=cs]")

    source = page.locator('[data-msg="parcel-followup"]')
    source.scroll_into_view_if_needed()
    source.hover()
    source.locator(".message-dropdown").click()
    click("#desk-popup [data-id=select-set]")
    page.locator('[data-msg=m3] .message-check').check()
    click("[data-desk=pickSave]")
    page.fill("#pick-name [name=name]", "NS-1042 shipping proof")
    click("#pick-name .primary")
    page.keyboard.press("Alt+j")
    page.fill("#jump-search", "NS-1042 shipping proof")
    click('[data-w=jumpType][data-id="Kelompok pesan"]')
    expect(visible("#jump-results")).to_contain_text("Message group")
    click("[data-w=openSet]")
    expect(page.locator(".saved-set details[open] img")).to_be_visible()
    capture("group")

    click("[data-desk=taskFromSet]")
    page.fill("#workspace-form [name=text]", "Verify courier pickup")
    page.locator('.task-msg-opt input[value="m1"]').check()
    page.locator('.task-msg-opt input[value="m1"]').uncheck()
    expect(visible(".task-linked-group")).to_contain_text("NS-1042 shipping proof")
    page.locator("#task-evidence-chat").select_option("c1")
    page.fill(".source-filter input", "Resi NS-1042.pdf")
    click(".source-filter button")
    expect(page.locator(".task-msg-opt:visible")).to_have_count(1)
    page.locator(".task-msg-opt:visible input").check()
    expect(visible(".task-msg-count")).to_have_text("3 selected · 2 chats")
    capture("task-editor")
    click("#workspace-form .primary")

    nav("tasks")
    click('.task-views [data-id=mine]')
    page.fill("#task-search", "NS-1042 shipping proof")
    expect(visible("#task-results")).to_contain_text("Verify courier pickup")
    click("#task-results [data-act=taskView]")
    expect(visible(".task-inspector")).to_contain_text("Resi NS-1042.pdf")
    expect(visible(".task-inspector")).to_contain_text("Dispatch receipt.webp")
    click('[data-desk=taskMsg][data-id="c1|demo-receipt"]')
    expect(visible(".thread-title")).to_contain_text("Tim Gudang")
    expect(visible("[data-msg=demo-receipt]")).to_be_in_viewport()
    expect(visible(".task-source-bar")).to_contain_text("Back to task")
    if page.evaluate("innerWidth>900"):
        expect(visible(".task-inspector")).to_be_visible()
    capture("task-source")
    click("[data-act=returnToTask]")
    expect(visible(".task-inspector")).to_contain_text("Verify courier pickup")
    click("[data-w=closeTaskInspector]")
    expect(visible("#task-search")).to_have_value("NS-1042 shipping proof")
    expect(visible(".task-views .on")).to_have_text("Mine")
    click("#task-results [data-act=taskRowSource]")
    click("[data-act=returnToTask]")
    click("[data-w=closeTaskInspector]")
    nav("inbox")
    open_chat("c0")

    click("[data-w=scheduleMessage]")
    page.fill('#schedule-form [name="body"]', "Please confirm the pickup address.")
    click("#schedule-form .primary")
    click(".work-owner")
    click("#desk-popup [data-id=handover]")
    expect(visible(".transfer-summary")).to_contain_text("Verify courier pickup")
    page.locator('#workspace-form [name=to]').select_option("Rani Wulandari")
    page.fill('#workspace-form [name=text]', "Warehouse PDF linked. Confirm pickup with the courier.")
    capture("handover-request")
    click("#workspace-form .primary")
    click(".work-owner")
    click("#desk-popup [data-id=handover]")
    expect(visible(".handover-tabs .on")).to_contain_text("Sent")
    if visible(".rail-profile").is_visible():
        click(".rail-profile")
    else:
        click("[data-w=mobileMenu]")
        click("#desk-popup [data-id=wsMenu]")
    page.get_by_role("menuitem", name="Rani Wulandari").click()
    expect(visible(".handover-tabs .on")).to_contain_text("Incoming")
    click("[data-act=notices]")
    click('[data-act=noticeScope][data-id=mine]')
    expect(visible(".notice-row.is-unseen")).to_be_visible()
    page.keyboard.press("Escape")
    click("[data-act=notices]")
    expect(visible(".notice-scope .on")).to_have_text("For me")
    click('.notice-row[data-act=showShift]')
    click('[data-act=acceptShift]')
    expect(visible(".transfer-note")).to_contain_text("Warehouse PDF linked")
    expect(visible(".transfer-tasks")).to_contain_text("Verify courier pickup")
    page.locator("[name=decision0]").select_option("pause")
    capture("handover-review")
    click("#workspace-form .primary")
    expect(visible(".handover-tabs .on")).to_contain_text("Completed")
    click("[data-act=notices]")
    click('.notice-row[data-act=reviewPaused]')
    expect(visible("#schedule-form [name=body]")).to_have_value("Please confirm the pickup address.")
    page.keyboard.press("Escape")
    expect(visible(".work-owner")).to_contain_text("Rani Wulandari")
    expect(visible(".scheduled-card")).to_contain_text("Paused")
    nav("tasks")
    click('.task-views [data-id=mine]')
    page.fill("#task-search", "Resi NS-1042.pdf")
    expect(visible("#task-results")).to_contain_text("Verify courier pickup")
    assert not errors, errors


def check_long_sender(page, artifact=None):
    page.set_viewport_size({"width": 320, "height": 640})
    # Exercise a line name long enough to wrap on a real compact layout.
    page.evaluate("""() => {
        account('cs').name='Layanan Pelanggan Jakarta dan Cabang Kalimantan';
        account('pj').name='Penjualan Regional Jakarta dan Cabang Kalimantan';
        openChat('c0');
    }""")
    page.locator(".reply-identity").click()
    page.locator("[data-desk=senderAcc][data-id=pj]").click()
    expect(page.locator(".sendbtn span")).to_have_text("Send via Penjualan Regional Jakarta dan Cabang Kalimantan")
    widths = page.locator(".composer,.composebottom,.send-controls,.sendbtn").evaluate_all(
        "(nodes)=>nodes.map(el=>[el.className,el.clientWidth,el.scrollWidth,el.getBoundingClientRect().right])"
    )
    assert all(scroll <= width + 1 and right <= 320 for _, width, scroll, right in widths), widths
    if artifact:
        page.screenshot(path=artifact / "long-sender.png", animations="disabled")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zoom", type=int, nargs="*", default=[80, 90, 100, 110, 125, 150, 175, 200])
    parser.add_argument("--mobile", action="store_true", help="Also test a 375 CSS pixel touch layout")
    parser.add_argument("--artifacts", type=Path)
    args = parser.parse_args()
    server = StaticServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/sela-standalone.html"
    with sync_playwright() as pw:
        for zoom in args.zoom:
            with TemporaryDirectory() as profile:
                chromium_preferences = Path(profile) / "Default" / "Preferences"
                chromium_preferences.parent.mkdir()
                chromium_preferences.write_text(json.dumps({
                    "partition": {"default_zoom_level": {"x": math.log(zoom / 100, 1.2)}}
                }))
                context = pw.chromium.launch_persistent_context(
                    profile, executable_path=shutil.which("chromium"), no_viewport=True,
                    args=["--window-size=1158,1034"],
                )
                page = context.pages[0]
                artifact = args.artifacts / str(zoom) if args.artifacts else None
                if artifact:
                    artifact.mkdir(parents=True, exist_ok=True)
                try:
                    sales_journey(page, url, artifact)
                    ratio, width = page.evaluate("[devicePixelRatio,innerWidth]")
                    assert abs(ratio - zoom / 100) < .03, (zoom, ratio)
                    print(f"{zoom}% · {width} CSS px · passed", flush=True)
                except Exception:
                    if artifact:
                        page.screenshot(path=artifact / "failure.png")
                    raise
                finally:
                    context.close()
        if args.mobile:
            browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
            page = browser.new_page(viewport={"width": 375, "height": 780}, has_touch=True)
            artifact = args.artifacts / "mobile" if args.artifacts else None
            if artifact:
                artifact.mkdir(parents=True, exist_ok=True)
            try:
                sales_journey(page, url, artifact)
                print("375 CSS px touch layout · passed", flush=True)
                check_long_sender(page, artifact)
                print("320 CSS px long sender · passed", flush=True)
            except Exception:
                if artifact:
                    page.screenshot(path=artifact / "failure.png")
                raise
            finally:
                browser.close()
    server.shutdown()


if __name__ == "__main__":
    main()

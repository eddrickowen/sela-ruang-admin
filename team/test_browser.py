"""Two independently authenticated employees, each in their own browser context."""

import argparse
import json
import math
import shutil
import socket
import tempfile
import threading
import time
from pathlib import Path

import uvicorn
from playwright.sync_api import expect, sync_playwright

from team.server import create_app
from team.store import provision


def walkthrough(browser, url, users, pictures):
    pages = []
    errors = []
    for login, width in [("alya", 1250), ("rani", 375)]:
        p = browser.new_page(
            viewport={"width": width, "height": 830}, has_touch=width == 375
        )
        p.set_default_timeout(6500)
        p.on("pageerror", lambda e: errors.append(str(e)))
        pages.append(p)
        p.goto(url)
        p.fill("[name=login]", login)
        p.fill("[name=password]", "test-only credential")
        p.click("#credentials button")
        expect(p.locator("#app")).to_be_visible()
    a, b = pages

    def click(page, key):
        page.locator('[data-act="' + key + '"]:visible').first.click()

    def shot(page, name):
        for selector in [
            "nav",
            ".conversation",
            "aside",
            "#timeline",
            "#panel",
            "#compose",
            "#headline",
            "body",
        ]:
            for node in page.locator(selector + ":visible").all():
                assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (
                    name,
                    selector,
                )
        if pictures:
            page.screenshot(path=pictures / (name + ".png"))

    try:
        click(a, "accounts")
        a.fill("#line [name=name]", "Sales · Jakarta")
        a.click("#line button")
        a.select_option("#grant [name=employee]", users["rani"])
        a.select_option("#grant [name=permission]", "draft")
        a.click("#grant button")
        expect(a.locator("#panel .row").filter(has_text="Rani")).to_contain_text(
            "Prepare replies"
        )
        click(a, "new-chat")
        a.fill("[name=phone]", "6281200000000")
        a.fill("#new [name=name]", "Nadia Putri")
        a.click("#new button")
        expect(a.locator("#headline")).to_contain_text("Nadia")
        a.select_option("#compose select", "shared")
        a.set_input_files(
            "#compose input[type=file]",
            str(Path(__file__).parents[1] / "assets/dispatch-ns-1042.webp"),
        )
        a.fill("#compose textarea", "Can you confirm the pickup for NS-1042?")
        a.click("#compose button")
        expect(a.locator(".bubble img")).to_be_visible()
        a.fill("#compose textarea", "Courier requested delivery by 4 pm.")
        a.select_option("#compose select", "draft")
        expect(a.locator("#compose textarea")).to_have_value("")
        a.fill("#compose textarea", "Unsent private draft")
        a.select_option("#compose select", "note")
        expect(a.locator("#compose textarea")).to_have_value(
            "Courier requested delivery by 4 pm."
        )
        a.click("#compose button")
        expect(a.locator(".bubble")).to_have_count(2)
        for box in a.locator("[data-message]").all():
            box.check()
        click(a, "bundle")
        a.fill("#group input", "Pickup · NS-1042")
        a.click("#group button.primary")
        click(a, "from-group")
        a.fill("#follow [name=title]", "Verify pickup with warehouse")
        a.locator("#follow summary").first.click()
        expect(a.locator("#follow details[open]")).to_contain_text("confirm the pickup")
        expect(a.locator("#follow [name=title]")).to_have_value(
            "Verify pickup with warehouse"
        )
        a.click("#follow button.primary")
        expect(a.locator("#panel")).to_contain_text("Verify pickup")
        shot(a, "team")
        a.select_option("#compose select", "draft")
        expect(a.locator("#compose textarea")).to_have_value("Unsent private draft")
        a.select_option("#compose select", "note")
        expect(a.locator("#compose textarea")).to_have_value("")
        click(a, "handover")
        a.select_option("#transfer select", users["rani"])
        a.fill("#transfer textarea", "Check with courier before preparing a reply.")
        a.click("#transfer button")
        expect(a.locator("#panel")).to_contain_text("Handover · pending")
        expect(b.locator("#chats")).to_contain_text("Nadia", timeout=11000)
        click(b, "incoming")
        click(b, "chat")
        click(b, "work")
        expect(b.locator("#panel")).to_contain_text("Verify pickup")
        shot(b, "incoming")
        click(b, "accepted")
        expect(b.locator("#panel")).to_contain_text("Handover · accepted")
        click(b, "complete")
        expect(b.locator("#panel")).to_contain_text("Done ·")
        click(b, "close")
        b.select_option("#compose select", "draft")
        b.fill(
            "#compose textarea",
            "Pickup confirmed. Your parcel will be collected by 4 pm.",
        )
        b.click("#compose button")
        expect(b.locator(".draft")).to_be_visible()
        expect(b.locator("[data-act=review-draft]")).to_have_count(0)
        shot(b, "phone")
        expect(a.locator("[data-act=review-draft]")).to_be_visible(timeout=11000)
        expect(a.locator("#panel")).to_contain_text("Done ·")
        click(a, "review-draft")
        # Inspect destination only. No external request, clipboard write or live message.
        expect(a.locator("#panel a")).to_have_attribute(
            "href", "https://wa.me/6281200000000"
        )
        shot(a, "owner")
        click(a, "failed")
        expect(a.locator(".draft")).to_contain_text("Owner reported · failed")
        click(a, "review-draft")
        click(a, "sent")
        expect(a.locator(".draft")).to_contain_text("Owner reported · sent manually")
        for width in [1158, 926, 772, 711, 579, 375, 320]:
            a.set_viewport_size({"width": width, "height": 730 if width < 400 else 590})
            shot(a, "chat-" + str(width))
            if width <= 1040:
                click(a, "work")
            shot(a, "panel-" + str(width))
            if width <= 1040:
                click(a, "close")
        a.set_viewport_size({"width": 1250, "height": 830})
        tid = a.locator("#panel [data-act=copy-task]").get_attribute("data-id")
        b.goto(a.url + "/task/" + tid)
        expect(b.locator(".card.highlight")).to_contain_text("Verify pickup")
        a.fill("#search", "warehouse")
        expect(a.locator(".hit")).to_contain_text("Verify pickup")
        click(a, "match")
        expect(a.locator(".card.highlight")).to_contain_text("Verify pickup")
        a.fill("#search", "dispatch-ns")
        click(a, "match")
        expect(a.locator(".entry.highlight")).to_contain_text("dispatch-ns")
        a.fill("#search", "")
        click(a, "accounts")
        a.select_option("#grant [name=employee]", users["rani"])
        a.select_option("#grant [name=permission]", "none")
        a.click("#grant button")
        expect(b.locator("#timeline")).to_contain_text(
            "Chat unavailable", timeout=11000
        )
        expect(b.get_by_text("Chat unavailable", exact=True)).to_be_visible()
        expect(b.locator(".bubble")).to_have_count(0)
        assert not errors, errors
    except Exception:
        if pictures:
            for i, p in enumerate(pages):
                p.screenshot(path=pictures / f"failure-{i}.png")
        raise


def zoom_checks(pw, url, pictures):
    """Exercise seeded work at the actual browser zoom, including the pane breakpoints."""
    for percent in (80, 90, 100, 110, 125, 150, 175, 200):
        with tempfile.TemporaryDirectory() as profile:
            settings = Path(profile) / "Default" / "Preferences"
            settings.parent.mkdir()
            settings.write_text(
                json.dumps(
                    {
                        "partition": {
                            "default_zoom_level": {"x": math.log(percent / 100, 1.2)}
                        }
                    }
                )
            )
            context = pw.chromium.launch_persistent_context(
                profile,
                executable_path=shutil.which("chromium"),
                no_viewport=True,
                args=["--window-size=1158,1034"],
            )
            try:
                page = context.pages[0]
                page.set_default_timeout(8000)
                page.goto(url)
                page.fill("[name=login]", "alya")
                page.fill("[name=password]", "test-only credential")
                page.click("#credentials button")
                page.click("[data-act=chat]")
                expect(page.locator("#compose")).to_be_visible()
                ratio, width = page.evaluate("[devicePixelRatio,innerWidth]")
                assert abs(ratio - percent / 100) < 0.03, (percent, ratio)
                page.select_option("#compose select", "shared")
                expect(page.locator("#compose button")).to_be_in_viewport()
                if width <= 1040:
                    page.click("[data-act=work]")
                expect(page.locator("#panel")).to_contain_text("Verify pickup")
                expect(page.locator("#panel")).to_contain_text("Handover · accepted")
                expect(page.locator("#panel")).to_contain_text("Pickup · NS-1042")
                if pictures:
                    page.screenshot(path=pictures / f"zoom-{percent}.png")
                for node in page.locator(
                    "nav:visible,aside:visible,.conversation:visible,#panel:visible,#compose:visible,body"
                ).all():
                    assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (
                        percent,
                        node,
                    )
                page.locator(".source").first.click()
                expect(page.locator("article.highlight img")).to_be_in_viewport()
                print(f"{percent}% · {width} CSS px · passed", flush=True)
            finally:
                context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--artifacts", type=Path)
    parser.add_argument("--zoom", action="store_true")
    args = parser.parse_args()
    pictures = args.artifacts
    if pictures:
        pictures.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, socket.socket() as sock:
        path = Path(tmp) / "team.sqlite"
        sock.bind(("127.0.0.1", 0))
        url = f"http://127.0.0.1:{sock.getsockname()[1]}"
        app = create_app(path, url)
        users = {
            k: provision(path, k, k.title(), "test-only credential")
            for k in ("alya", "rani")
        }
        server = uvicorn.Server(uvicorn.Config(app, log_level="error"))
        thread = threading.Thread(
            target=server.run, kwargs={"sockets": [sock]}, daemon=True
        )
        thread.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(0.05)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
                walkthrough(browser, url, users, pictures)
                browser.close()
                if args.zoom:
                    zoom_checks(pw, url, pictures)
            print("Team workflow passed")
        finally:
            server.should_exit = True
            thread.join(timeout=5)


if __name__ == "__main__":
    main()

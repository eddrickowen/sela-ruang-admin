"""Two independently authenticated employees, each in their own browser context."""

import argparse
import base64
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
from team.store import connection, provision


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
        a.click("#compose button.primary")
        expect(a.locator(".bubble img")).to_be_visible()
        a.fill("#compose textarea", "Courier requested delivery by 4 pm.")
        a.select_option("#compose select", "draft")
        expect(a.locator("#compose textarea")).to_have_value("")
        a.fill("#compose textarea", "Unsent private draft")
        a.select_option("#compose select", "note")
        expect(a.locator("#compose textarea")).to_have_value(
            "Courier requested delivery by 4 pm."
        )
        a.click("#compose button.primary")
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
        b.click("#compose button.primary")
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
    finally:
        for page in pages:
            page.close()


EXCERPT = """31/12/26, 09.00 - Messages and calls are end-to-end encrypted
31/12/26, 09.01 - Rani: Please check pickup for order NS-1042.
[09:02, 31/12/2026] Aldo: Private lunch plans
[31/12/2026, 09:03:10] Raka: Here is the shipping label.
Pickup before 4 pm, please."""


def import_walkthrough(browser, url, users, pictures):
    a = browser.new_page(viewport={"width": 1250, "height": 850})
    b = browser.new_page(viewport={"width": 375, "height": 810}, has_touch=True)
    requests = []
    errors = []
    for p, login in [(a, "alya"), (b, "rani")]:
        p.set_default_timeout(8000)
        p.on("pageerror", lambda error: errors.append(str(error)))
        p.on("request", lambda req: requests.append((req.url, req.post_data or "")))
        p.goto(url)
        p.fill("[name=login]", login)
        p.fill("[name=password]", "test-only credential")
        p.click("#credentials button")
        expect(p.locator("#app")).to_be_visible()

    def click(p, key):
        p.locator(f'[data-act="{key}"]:visible').first.click()

    def capture(p, name):
        for el in p.locator(
            "#panel:visible,.import-flow:visible,#headline:visible"
        ).all():
            assert el.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), name
        if pictures:
            p.screenshot(path=pictures / (name + ".png"))

    try:
        click(a, "accounts")
        a.select_option("#grant [name=employee]", users["rani"])
        a.select_option("#grant [name=permission]", "draft")
        a.click("#grant button")
        expect(a.locator("#panel .row").filter(has_text="Rani")).to_contain_text(
            "Prepare replies"
        )
        click(a, "new-chat")
        a.select_option("[name=chatType]", "group")
        expect(a.locator("[name=phone]")).to_be_hidden()
        a.fill("#new [name=name]", "Warehouse · Jakarta")
        a.click("#new button")
        expect(a.locator("#headline")).to_contain_text("WhatsApp group")
        click(a, "import")
        a.set_input_files(
            "#export-file",
            {
                "name": "private-export.txt",
                "mimeType": "text/plain",
                "buffer": EXCERPT.encode(),
            },
        )
        a.click("[data-step=preview]")
        expect(a.locator(".entry-choice")).to_have_count(3)
        expect(a.locator("[data-step=review]")).to_be_disabled()
        a.fill("#find-export", "Rani")
        a.locator(".entry-choice").click()
        a.fill("#find-export", "Raka")
        a.locator(".entry-choice").click()
        a.fill("#find-export", "")
        a.check("#only-selected")
        expect(a.locator(".entry-choice")).to_have_count(2)
        capture(a, "choose")
        a.click("[data-step=review]")
        expect(a.locator(".audience")).to_contain_text("Rani")
        a.fill("#batch-name", "Pickup · NS-1042")
        a.set_input_files(
            '[data-attach="2"]',
            str(Path(__file__).parents[1] / "assets/dispatch-ns-1042.webp"),
        )
        a.click("[data-step=edit]")
        a.click("[data-step=review]")
        expect(a.locator("#batch-name")).to_have_value("Pickup · NS-1042")
        expect(a.locator(".attach-slot").last).to_contain_text("dispatch-ns-1042.webp")
        expect(a.locator(".attach-slot canvas")).to_be_visible()
        a.locator(".review-row").last.scroll_into_view_if_needed()
        capture(a, "review")
        assert not any("/imports" in u for u, _ in requests)
        a.click("[data-step=share]")
        expect(a.locator("#panel .card.highlight")).to_contain_text("Pickup · NS-1042")
        expect(a.locator(".from-export")).to_have_count(2)
        expect(a.locator("#timeline")).not_to_contain_text("Aldo")
        expect(a.locator(".from-export").last).to_contain_text("09:03:10")
        capture(a, "shared")
        posts = [body for u, body in requests if "/imports" in u]
        assert len(posts) == 1 and len(json.loads(posts[0])["items"]) == 2
        click(a, "from-group")
        a.fill("#follow [name=title]", "Confirm courier pickup")
        a.click("#follow button.primary")
        expect(a.locator("#panel")).to_contain_text("Confirm courier pickup")
        capture(a, "linked")
        b.goto(a.url)
        expect(b.locator(".from-export")).to_have_count(2, timeout=11000)
        expect(b.locator("#timeline img")).to_be_visible()
        b.select_option("#compose select", "draft")
        b.fill("#compose textarea", "Ready for pickup.")
        b.click("#compose button.primary")
        expect(b.locator(".draft")).to_be_visible()
        expect(a.locator("[data-act=review-draft]")).to_be_visible(timeout=11000)
        click(a, "review-draft")
        expect(a.locator("#panel a")).to_have_count(0)
        expect(a.locator("#panel")).to_contain_text("group manually")
        click(b, "work")
        click(b, "import")
        b.fill(
            "#excerpt", EXCERPT + '\n31/12/26, 09.04 - Dewi: <img src="/private-leak">'
        )
        b.click("[data-step=preview]")
        expect(b.locator(".entry-choice")).to_have_count(4)
        expect(b.locator(".choices img")).to_have_count(0)
        b.locator(".entry-choice").first.click()
        b.click("[data-step=review]")
        b.set_viewport_size({"width": 320, "height": 680})
        capture(b, "review-mobile")
        b.click("[data-step=share]")
        expect(b.locator("#notice")).to_contain_text("already in this chat")
        expect(b.locator(".from-export")).to_have_count(2)
        click(b, "work")
        click(b, "import")
        b.fill("#excerpt", EXCERPT)
        b.click("[data-step=preview]")
        click(b, "close")
        expect(b.locator(".entry-choice")).to_have_count(0)
        for url_seen, body in requests:
            assert all(
                word not in url_seen + body
                for word in ["Aldo", "lunch", "private-export", "private-leak"]
            )
        assert not errors, errors
    except Exception:
        if pictures:
            a.screenshot(path=pictures / "group-a-failure.png")
            b.screenshot(path=pictures / "group-b-failure.png")
        raise
    finally:
        a.close()
        b.close()


def queue_walkthrough(browser, url, users, pictures):
    """Alya delegates a linked task. Rani sees it from her own phone-sized session."""
    a = browser.new_page(viewport={"width": 1320, "height": 950})
    b = browser.new_page(viewport={"width": 320, "height": 700}, has_touch=True)
    errors = []
    for p, login in ((a, "alya"), (b, "rani")):
        p.on("pageerror", lambda error: errors.append(str(error)))
        p.set_default_timeout(8000)
        p.goto(url)
        p.fill("[name=login]", login)
        p.fill("[name=password]", "test-only credential")
        p.click("#credentials button")
        try:
            expect(p.locator("#app")).to_be_visible(timeout=8000)
            p.click("[data-act=show-tasks]")
        except Exception:
            if pictures:
                p.screenshot(path=pictures / ("login-" + login + ".png"))
            print(errors)
            raise

    def capture(page, name):
        for node in page.locator(
            "body,nav:visible,.queue-row:visible,.filters:visible,#panel:visible,aside:visible,#follow:visible"
        ).all():
            assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (name, node)
        if pictures:
            page.screenshot(path=pictures / (name + ".png"))

    try:
        a.fill("#search", "dispatch-ns-1042.webp")
        expect(a.locator(".queue-row")).to_have_count(1)
        a.click(".queue-row")
        expect(a.locator(".card.highlight")).to_contain_text("Confirm courier pickup")
        a.click("[data-act=edit-task]")
        a.fill("#follow [name=title]", "Confirm warehouse pickup")
        a.select_option("#follow [name=assignee]", users["rani"])
        yesterday = time.strftime(
            "%Y-%m-%dT15:00", time.gmtime(time.time() + 7 * 3600 - 86400)
        )
        a.fill("#follow [name=deadline]", yesterday)
        a.click("#follow button.primary")
        expect(a.locator("#panel")).to_contain_text("Confirm warehouse pickup")
        expect(a.locator(".queue-row")).to_have_count(0)
        a.select_option("#task-owner", "team")
        expect(a.locator(".queue-row")).to_have_count(1)
        expect(b.locator("#queue-count")).to_have_text("1 overdue", timeout=11500)
        b.select_option("#task-period", "overdue")
        expect(b.locator(".queue-row")).to_contain_text("Confirm warehouse pickup")
        capture(b, "tasks-mobile")
        b.click(".queue-row")
        expect(b.locator(".card.highlight")).to_contain_text("Rani")
        b.click("[data-act=edit-task]")
        expect(b.locator("#follow details")).to_have_count(2)
        b.fill("#follow [name=title]", "Rani edit")
        a.click("[data-act=edit-task]")
        a.fill("#follow [name=title]", "Confirm courier pickup with warehouse")
        a.click("#follow button.primary")
        expect(b.locator("#new-version")).to_be_visible(timeout=11500)
        expect(b.locator("#follow button.primary")).to_be_disabled()
        expect(b.locator("#follow [name=title]")).to_have_value("Rani edit")
        capture(b, "task-conflict")
        b.click("[data-act=review-task]")
        expect(b.locator("#panel")).to_contain_text(
            "Confirm courier pickup with warehouse"
        )
        a.fill("#search", "")
        a.select_option("#task-period", "overdue")
        expect(a.locator(".queue-row")).to_have_count(1)
        a.locator("#search").blur()
        capture(a, "tasks")
        b.click("[data-act=return-tasks]")
        expect(b.locator("#task-period")).to_have_value("overdue")
        b.click(".queue-row")
        b.click("[data-act=complete]")
        expect(b.locator("#panel")).to_contain_text("Done ·")
        b.click("[data-act=return-tasks]")
        expect(b.locator(".queue-row")).to_have_count(0)
        b.select_option("#task-period", "done")
        expect(b.locator(".queue-row")).to_have_count(2)
        b.locator(".queue-row").filter(has_text="Confirm courier").click()
        b.click("[data-act=complete]")
        expect(b.locator("#panel")).to_contain_text("Overdue")
        b.locator(".card .source").first.click()
        expect(b.locator(".entry.highlight")).to_be_visible()
        assert not errors, errors
    except Exception:
        if pictures:
            a.screenshot(path=pictures / "queue-a-failure.png")
            b.screenshot(path=pictures / "queue-b-failure.png")
        raise
    finally:
        a.close()
        b.close()


def employee_walkthrough(browser, url, pictures):
    admin = browser.new_page(viewport={"width": 1158, "height": 900})
    worker = browser.new_page(viewport={"width": 320, "height": 700}, has_touch=True)
    errors = []
    for page in (admin, worker):
        page.set_default_timeout(8000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)

    def sign_in(page, login, password):
        page.fill("#credentials [name=login]", login)
        page.fill("#credentials [name=password]", password)
        page.click("#credentials button.primary")
        expect(page.locator("#app")).to_be_visible(timeout=8000)

    def enter_code(code, password):
        worker.click("[data-act=show-activation]")
        worker.fill("#activate-employee [name=code]", code)
        worker.fill("#activate-employee [name=password]", password)
        worker.fill("#activate-employee [name=repeat]", password)
        worker.click("#activate-employee button.primary")
        expect(worker.locator("#credentials")).to_be_visible()
        expect(worker.locator("#notice")).to_contain_text("Passphrase set")

    try:
        sign_in(admin, "dimas", "test-only credential")
        admin.locator("nav footer [data-act=accounts]").click()
        admin.click("[data-act=employees]")
        admin.fill("#invite-employee [name=name]", "Nina Administrasi")
        admin.fill("#invite-employee [name=login]", "nina")
        admin.click("#invite-employee button")
        code = admin.locator("#issued-code").input_value()
        admin.click("[data-act=hide-employee-code]")
        enter_code(code, "test passphrase for Nina")
        sign_in(worker, "nina", "test passphrase for Nina")
        expect(worker.locator("#chats")).to_contain_text(
            "Create a private account space"
        )
        worker.locator("nav footer [data-act=accounts]").click()
        expect(worker.locator("[data-act=employees]")).to_have_count(0)
        admin.click("#panel-title [data-act=close]")
        admin.click("[data-act=employees]")
        row = admin.locator(".employee").filter(has_text="Nina Administrasi")
        expect(row).to_contain_text("1 active session")
        admin.set_viewport_size({"width": 320, "height": 700})
        for node in admin.locator("#panel, #panel-title, .employee, body").all():
            assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        if pictures:
            admin.screenshot(path=pictures / "employee-admin-phone.png")
        admin.set_viewport_size({"width": 1158, "height": 900})
        if pictures:
            admin.screenshot(path=pictures / "employee-admin-desktop.png")
        row.locator("[data-act=employee-code]").click()
        admin.locator("#reset-employee button.danger").click()
        reset = admin.locator("#issued-code").input_value()
        admin.click("[data-act=hide-employee-code]")
        expect(worker.locator("#credentials")).to_be_visible(timeout=11500)
        enter_code(reset, "replacement passphrase for Nina")
        sign_in(worker, "nina", "replacement passphrase for Nina")
        row.locator("[data-act=review-offboard]").click()
        admin.locator("#offboard button.danger").click()
        expect(row).to_contain_text("Offboarded")
        expect(worker.locator("#credentials")).to_be_visible(timeout=11500)
        assert not errors, errors
    finally:
        admin.close()
        worker.close()


def daily_walkthrough(browser, url, users, pictures):
    owner = browser.new_page(viewport={"width": 1250, "height": 860})
    staff = browser.new_page(viewport={"width": 1100, "height": 810})
    other_device = browser.new_page(viewport={"width": 1150, "height": 810})
    errors = []
    for page, login in ((owner, "alya"), (staff, "rani"), (other_device, "rani")):
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(8000)
        page.goto(url)
        page.fill("#credentials [name=login]", login)
        page.fill("#credentials [name=password]", "test-only credential")
        page.click("#credentials button.primary")
        expect(page.locator("#app")).to_be_visible()

    def post(page, path, data):
        return page.evaluate("([path,body]) => api(path,body)", [path, data])

    def click(page, action):
        page.locator(f"[data-act='{action}']:visible").first.click()

    def frame(page, name):
        for node in page.locator(
            "body, nav:visible,#panel:visible,.card:visible"
        ).all():
            assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), name
        if pictures:
            page.screenshot(path=pictures / (name + ".png"))

    try:
        lid = post(owner, "/api/lines", {"name": "Daily orders"})["id"]
        line = "/api/lines/" + lid
        post(
            owner, line + "/access", {"employee": users["rani"], "permission": "draft"}
        )
        cid = post(owner, line + "/chats", {"name": "Order desk", "phone": None})["id"]
        path = "/api/chats/" + cid
        post(
            owner,
            path + "/messages",
            {"kind": "shared", "body": "Confirm courier pickup", "nonce": "6a" * 16},
        )
        post(
            owner,
            path + "/transfers",
            {"recipient": users["rani"], "note": "Check the label before replying."},
        )
        owner.evaluate("() => refresh()")
        click(owner, "handovers")
        owner.locator("[data-act=handover-view][data-id=sent]").click()
        expect(owner.locator("#panel")).to_contain_text("Check the label")
        staff.evaluate("() => refresh()")
        staff.select_option("#chat-view", "unread")
        expect(staff.locator(".chat").filter(has_text="Order desk")).to_contain_text(
            "1 unread"
        )
        click(staff, "updates")
        expect(staff.locator("#panel")).to_contain_text("Handover requested")
        frame(staff, "duty-updates")
        click(staff, "open-update")
        expect(staff.locator(".card.highlight")).to_contain_text("Check the label")
        click(staff, "accepted")
        expect(staff.locator("#panel")).to_contain_text("Handover · accepted")
        staff.select_option("#compose select", "draft")
        editor = staff.locator("#compose textarea")
        editor.fill("Initial reply kept private")
        expect(staff.locator("#draft-status")).to_contain_text("Saved privately")
        expect(owner.locator(".draft")).to_have_count(0)
        other_device.goto(url + "/#chat/" + cid)
        other_device.select_option("#compose select", "draft")
        expect(other_device.locator("#compose textarea")).to_have_value(
            "Initial reply kept private"
        )

        staff.context.set_offline(True)
        editor.fill("Local reply after losing Wi-Fi")
        expect(staff.locator("#draft-status")).to_contain_text("Couldn’t save")
        other_device.locator("#compose textarea").fill("Reply saved on another device")
        expect(other_device.locator("#draft-status")).to_contain_text("Saved privately")
        staff.context.set_offline(False)
        staff.evaluate("() => poll()")
        expect(staff.locator("#draft-status")).to_contain_text(
            "edited on another device"
        )
        expect(editor).to_have_value("Local reply after losing Wi-Fi")
        staff.locator("#draft-compare summary").click()
        expect(staff.locator("#draft-compare")).to_contain_text(
            "Reply saved on another device"
        )
        frame(staff, "duty-draft-conflict")
        click(staff, "draft-keep")
        expect(staff.locator("#draft-status")).to_contain_text("Saved privately")
        other_device.evaluate("() => poll()")
        expect(other_device.locator("#compose textarea")).to_have_value(
            "Local reply after losing Wi-Fi"
        )
        staff.locator("#compose button.primary").click()
        expect(staff.locator(".draft")).to_contain_text(
            "Local reply after losing Wi-Fi"
        )

        staff.locator("[data-act=preference][data-id=archived]").click()
        staff.select_option("#chat-view", "archived")
        expect(staff.locator(".chat").filter(has_text="Order desk")).to_be_visible()
        expect(owner.locator(".chat").filter(has_text="Order desk")).to_be_visible()
        staff.set_viewport_size({"width": 320, "height": 740})
        staff.goto(url)
        click(staff, "handovers")
        staff.locator("[data-act=handover-view][data-id=history]").click()
        expect(staff.locator("#panel")).to_contain_text("Order desk")
        frame(staff, "duty-handover-phone")
        assert not errors, errors
    except Exception:
        if pictures:
            owner.screenshot(path=pictures / "duty-owner-failure.png")
            staff.screenshot(path=pictures / "duty-staff-failure.png")
        raise
    finally:
        owner.close()
        staff.close()
        other_device.close()


def evidence_walkthrough(browser, url, users, pictures):
    a = browser.new_page(viewport={"width": 1260, "height": 920})
    b = browser.new_page(viewport={"width": 320, "height": 740}, has_touch=True)
    errors = []
    for page, login in ((a, "alya"), (b, "rani")):
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(9000)
        page.goto(url)
        page.fill("#credentials [name=login]", login)
        page.fill("#credentials [name=password]", "test-only credential")
        page.click("#credentials button.primary")
        expect(page.locator("#app")).to_be_visible()

    def post(page, path, fields):
        return page.evaluate("([path,fields])=>api(path,fields)", [path, fields])

    def click(page, action):
        page.locator(f"[data-act='{action}']:visible").first.click()

    def capture(page, name):
        for node in page.locator(
            "body,#panel,#evidence-view:visible,.evidence-card:visible,#headline:visible"
        ).all():
            assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), name
        if pictures:
            page.screenshot(path=pictures / (name + ".png"))

    try:
        first = post(a, "/api/lines", {"name": "Evidence orders"})["id"]
        second = post(b, "/api/lines", {"name": "Evidence warehouse"})["id"]
        post(
            a,
            f"/api/lines/{first}/access",
            {"employee": users["rani"], "permission": "work"},
        )
        post(
            b,
            f"/api/lines/{second}/access",
            {"employee": users["alya"], "permission": "read"},
        )
        order = post(
            a, f"/api/lines/{first}/chats", {"name": "Order 231", "phone": None}
        )["id"]
        warehouse = post(
            b, f"/api/lines/{second}/chats", {"name": "Label desk", "phone": None}
        )["id"]
        post(
            a,
            f"/api/chats/{order}/messages",
            {
                "kind": "shared",
                "body": "Invoice for collection",
                "nonce": "8a" * 16,
                "filename": "invoice-231.pdf",
                "file": base64.b64encode(b"%PDF-collection sample").decode(),
            },
        )
        asset = Path(__file__).parents[1] / "assets" / "dispatch-ns-1042.webp"
        post(
            b,
            f"/api/chats/{warehouse}/messages",
            {
                "kind": "shared",
                "body": "Shipping label for collection",
                "nonce": "8b" * 16,
                "filename": "warehouse-231.webp",
                "file": base64.b64encode(asset.read_bytes()).decode(),
            },
        )
        post(
            a,
            f"/api/chats/{order}/tasks",
            {
                "title": "Send order follow-up",
                "assignee": users["rani"],
                "deadline": int(time.time()) - 1,
                "refs": [],
            },
        )
        a.goto(url + "/#chat/" + order)
        a.locator("#timeline [data-message]").check()
        click(a, "evidence-save-selected")
        a.fill("#save-to-collection input[name=name]", "Order check")
        a.click("#save-to-collection button.primary")
        expect(a.locator("#notice")).to_contain_text("Saved to Order check")

        a.locator(".daily-actions [data-act=evidence]").click()
        a.locator("[data-act=evidence-tab][data-id=collections]").click()
        a.select_option("#evidence-collection", label="Order check")
        expect(a.locator(".evidence-card")).to_contain_text("invoice-231.pdf")
        click(a, "evidence-edit")
        a.select_option("#edit-collection [name=rule_line]", second)
        a.fill("#edit-collection [name=rule_term]", "shipping label")
        a.select_option("#edit-collection [name=rule_kind]", "images")
        a.click("#edit-collection button.primary")
        expect(a.locator(".evidence-count")).to_have_text("2 results")
        photo = a.locator(".evidence-card").filter(has_text="warehouse-231.webp")
        expect(photo).to_contain_text("Matched your rule")
        photo.locator("img").scroll_into_view_if_needed()
        expect(photo.locator("img")).to_be_visible()
        photo.locator("img").evaluate("(el)=>el.decode()")
        capture(a, "evidence-collection")
        a.click("#evidence-options summary")
        a.select_option("#evidence-filter [name=kind]", "images")
        a.click("#evidence-filter button")
        expect(a.locator(".evidence-count")).to_have_text("1 result")
        photo.locator("[data-act=evidence-source]").press("Enter")
        expect(a.locator(".entry.highlight")).to_contain_text("Shipping label")
        click(a, "evidence-return")
        expect(a.locator("#evidence-filter [name=kind]")).to_have_value("images")
        expect(photo).to_be_visible()
        expect(photo.locator("[data-act=evidence-source]")).to_be_focused()
        a.select_option("#evidence-filter [name=kind]", "all")
        a.click("#evidence-filter button")
        expect(a.locator(".evidence-count")).to_have_text("2 results")

        b.evaluate("()=>refresh()")
        b.locator(".daily-actions [data-act=updates]").click()
        reminder = (
            b.locator(".update-card")
            .filter(has_text="Task due")
            .filter(has_text="Order 231")
        )
        expect(reminder).to_be_visible()
        capture(b, "task-reminder-phone")
        reminder.locator("[data-act=open-update]").click()
        expect(b.locator(".card.highlight")).to_contain_text("Send order follow-up")
        b.locator(".card.highlight [data-act=complete]").click()
        post(
            b,
            f"/api/lines/{second}/access",
            {"employee": users["alya"], "permission": "none"},
        )
        a.evaluate("()=>poll()")
        expect(a.locator(".evidence-count")).to_have_text("1 result")
        expect(photo).to_have_count(0)
        expect(a.locator("#panel")).to_contain_text("account is unavailable")
        assert not errors, errors
    except Exception:
        if pictures:
            a.screenshot(path=pictures / "evidence-failure-a.png")
            b.screenshot(path=pictures / "evidence-failure-b.png")
        raise
    finally:
        a.close()
        b.close()


def audience_walkthrough(browser, url, users, pictures):
    a = browser.new_page(viewport={"width": 375, "height": 810}, has_touch=True)
    errors = []
    a.on("pageerror", lambda error: errors.append(str(error)))

    def post(path, fields):
        return a.evaluate("([path, fields]) => api(path, fields)", [path, fields])

    try:
        a.goto(url)
        a.fill("#credentials [name=login]", "alya")
        a.fill("#credentials [name=password]", "test-only credential")
        a.click("#credentials button.primary")
        expect(a.locator("#app")).to_be_visible()
        line = post("/api/lines", {"name": "Sample audience"})["id"]
        path = f"/api/lines/{line}"
        post(path + "/access", {"employee": users["rani"], "permission": "work"})
        cid = post(path + "/chats", {"name": "Invoice sample", "phone": None})["id"]
        a.goto(url + "/#chat/" + cid)
        composer = a.locator("#compose")
        composer.locator("select").select_option("shared")
        composer.locator("textarea").fill("Only share after I review the new audience")
        file = Path(__file__).parents[1] / "assets" / "dispatch-ns-1042.webp"
        composer.locator("[type=file]").set_input_files(file)
        post(path + "/access", {"employee": users["dimas"], "permission": "read"})
        a.evaluate("() => poll()")
        expect(a.locator("#review-readers")).to_be_visible()
        expect(composer.locator("button.primary")).to_be_disabled()
        expect(composer.locator("textarea")).to_have_value(
            "Only share after I review the new audience"
        )
        expect(a.locator("#audience")).to_contain_text("Dimas")
        expect(composer.locator("select")).to_have_value("shared")
        assert (
            composer.locator("[type=file]").evaluate("el=>el.files[0].name")
            == file.name
        )
        assert composer.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        if pictures:
            a.locator("#review-readers").scroll_into_view_if_needed()
            a.screenshot(path=pictures / "audience-review-phone.png")
        a.click("[data-act=confirm-readers]")
        expect(a.locator("#review-readers")).to_be_hidden()
        expect(composer.locator("button.primary")).to_be_enabled()
        composer.locator("button.primary").click()
        expect(a.locator("#timeline .bubble")).to_contain_text(
            "Only share after I review"
        )
        expect(a.locator("#timeline .bubble img")).to_be_visible()
        assert not errors, errors
    finally:
        a.close()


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
                cdp = context.new_cdp_session(page)

                def capture_view(name, cdp=cdp, percent=percent):
                    # Chromium's native zoom changes the CSS viewport. Avoid the
                    # default screenshot clip which can omit the right/bottom.
                    if pictures:
                        snap = cdp.send("Page.captureScreenshot", {"format": "png"})
                        (pictures / f"{name}-{percent}.png").write_bytes(
                            base64.b64decode(snap["data"])
                        )

                page.set_default_timeout(8000)
                page.goto(url)
                page.fill("[name=login]", "alya")
                page.fill("[name=password]", "test-only credential")
                page.click("#credentials button")
                page.click("[data-act=show-tasks]")
                page.select_option("#task-owner", "team")
                page.select_option("#task-period", "overdue")
                page.fill("#search", "dispatch-ns-1042.webp")
                expect(page.locator(".queue-row")).to_contain_text(
                    "Confirm courier pickup with warehouse"
                )
                for node in page.locator(
                    "nav,.filters,.queue-row,#task-filters,body"
                ).all():
                    assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (
                        percent,
                        node,
                    )
                expect(page.locator(".queue-row")).to_be_in_viewport()
                capture_view("tasks")
                page.click(".queue-row")
                expect(page.locator(".card.highlight")).to_contain_text(
                    "Confirm courier pickup with warehouse"
                )
                page.click("[data-act=edit-task]")
                expect(page.locator("#follow button.primary")).to_be_visible()
                for node in page.locator("#panel,#panel-title,#follow,body").all():
                    assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (
                        percent,
                        node,
                    )
                title = page.locator("#follow [name=title]")
                assert title.evaluate(
                    "el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1"
                ), percent
                capture_view("edit")
                page.locator("#follow button.primary").scroll_into_view_if_needed()
                expect(page.locator("#follow button.primary")).to_be_in_viewport()
                page.click("[data-act=close]")
                if page.locator("[data-act=return-tasks]").is_visible():
                    page.click("[data-act=return-tasks]")
                page.click("[data-act=show-chats]")
                expect(page.locator("#search")).to_have_value("")
                page.locator("[data-act=chat]").filter(has_text="Nadia").click()
                expect(page.locator("#compose")).to_be_visible()
                ratio, width = page.evaluate("[devicePixelRatio,innerWidth]")
                assert abs(ratio - percent / 100) < 0.03, (percent, ratio)
                page.select_option("#compose select", "shared")
                expect(page.locator("#compose button.primary")).to_be_in_viewport()
                if width <= 1040:
                    page.click("[data-act=work]")
                expect(page.locator("#panel")).to_contain_text("Verify pickup")
                expect(page.locator("#panel")).to_contain_text("Handover · accepted")
                expect(page.locator("#panel")).to_contain_text("Pickup · NS-1042")
                capture_view("zoom")
                for node in page.locator(
                    "nav:visible,aside:visible,.conversation:visible,#panel:visible,#compose:visible,body"
                ).all():
                    assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (
                        percent,
                        node,
                    )
                page.locator(".source").first.click()
                expect(page.locator("article.highlight img")).to_be_in_viewport()
                if width <= 1040:
                    page.click("[data-act=work]")
                page.click(".import-link")
                page.fill("#excerpt", EXCERPT)
                page.click("[data-step=preview]")
                page.locator(".entry-choice").first.click()
                page.click("[data-step=review]")
                expect(page.locator("[data-step=share]")).to_be_in_viewport()
                for node in page.locator("#panel,.import-flow,.review-row").all():
                    assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (
                        percent
                    )
                capture_view("import")
                page.click("#panel-title [data-act=close]")
                if width <= 710:
                    page.click("#back")
                page.click(".daily-actions [data-act=evidence]")
                page.fill("#evidence-filter [name=term]", "dispatch-ns-1042")
                page.click("#evidence-options summary")
                page.select_option("#evidence-filter [name=kind]", "images")
                page.click("#evidence-filter button")
                expect(page.locator(".evidence-file").first).to_be_visible()
                for node in page.locator(
                    "body,#panel,#evidence-filter,.evidence-card"
                ).all():
                    assert node.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (
                        percent,
                        node,
                    )
                capture_view("evidence")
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
            for k in ("alya", "rani", "dimas")
        }
        with connection(path, True) as db:
            db.execute("INSERT INTO administrators VALUES(?)", (users["dimas"],))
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
                import_walkthrough(browser, url, users, pictures)
                queue_walkthrough(browser, url, users, pictures)
                employee_walkthrough(browser, url, pictures)
                daily_walkthrough(browser, url, users, pictures)
                evidence_walkthrough(browser, url, users, pictures)
                audience_walkthrough(browser, url, users, pictures)
                browser.close()
                if args.zoom:
                    zoom_checks(pw, url, pictures)
            print("Team workflow passed")
        finally:
            server.should_exit = True
            thread.join(timeout=5)


if __name__ == "__main__":
    main()

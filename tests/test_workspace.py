"""Run with python3 tests/test_workspace.py (Playwright and Chromium required)."""
import json
import shutil
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class StaticServer(ThreadingHTTPServer):
    request_queue_size = 64


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def setUpModule():
    global server, browser, playwright
    server = StaticServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    playwright = sync_playwright().start()
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))


def tearDownModule():
    browser.close()
    playwright.stop()
    server.shutdown()
    server.server_close()


class WorkspaceTests(unittest.TestCase):
    path = "index.html"

    def setUp(self):
        self.context = browser.new_context(viewport={"width": 1500, "height": 900})
        self.context.set_default_timeout(10000)
        self.addCleanup(self.context.close)
        self.errors = []
        self.context.on("weberror", lambda event: self.errors.append(str(event.error)))
        self.page = self.context.new_page()
        self.url = f"http://127.0.0.1:{server.server_port}/{self.path}"
        self.page.goto(self.url, wait_until="domcontentloaded")
        self.page.wait_for_selector("#composer")

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def test_paused_sender_needs_explicit_replacement(self):
        p = self.page
        p.evaluate("scheduleEditor(active())")
        p.select_option('#schedule-form [name=senderAcc]', 'gd')
        expect(p.locator('[data-schedule-sender]')).to_have_text('Gudang')
        p.fill('#schedule-form [name=body]', 'Pengiriman')
        p.click('#schedule-form .primary')
        expect(p.locator('.scheduled-card p')).to_have_text('Pengiriman')
        p.evaluate("runAction('newShift','c0')")
        p.select_option('#workspace-form [name=to]', 'Rani Wulandari')
        p.fill('#workspace-form [name=text]', 'Pengiriman')
        p.click('#workspace-form .primary')
        p.evaluate("runAction('switchAdmin','Rani Wulandari');go('shift')")
        expect(p.locator('.transfer-record p')).to_have_text('Pengiriman')
        p.click('[data-act=acceptShift]')
        expect(p.locator('.transfer-job p')).to_have_text('Pengiriman')
        p.select_option('[name=decision0]', 'pause')
        p.click('#workspace-form .primary')
        p.click('.rail-notices')
        p.click('[data-act=reviewPaused]')
        expect(p.locator('#schedule-form [name=senderAcc]')).to_have_value('')
        expect(p.locator('#schedule-form .primary')).to_be_disabled()
        self.assertEqual(p.evaluate('active().outbox[0].state'),'paused')
        p.select_option('#schedule-form [name=senderAcc]', 'pj')
        expect(p.locator('#schedule-form .primary')).to_contain_text('Penjualan')
        p.click('#schedule-form .primary')
        self.assertEqual(p.evaluate('active().outbox[0].account'),'pj')

    def test_source_preview_reply_and_cleanup(self):
        p = self.page
        p.evaluate("D.tasks[0].evidence=[{chat:'c1',mid:'demo-receipt'}];go('tasks');openTaskInspector(D.tasks[0].id)")
        p.click('[data-desk=taskMsg]')
        self.assertEqual(p.evaluate("chat('c1').unread"),3)
        expect(p.locator('#composer')).to_have_count(0)
        p.locator('[data-msg="demo-receipt"] .message-dropdown').click()
        p.get_by_role('menuitem',name='Open chat to reply').click()
        expect(p.locator('#composer')).to_be_focused()
        expect(p.locator('.reply-slot')).to_contain_text('PDF')
        self.assertEqual(p.evaluate("chat('c1').unread"),0)
        p.click('[data-act=returnToTask]')
        p.click('[data-desk=taskMsg]')
        p.click('[data-act=deleteTask]')
        expect(p.locator('.task-source-bar')).to_have_count(0)
        expect(p.locator('#task-search')).to_be_visible()

    def test_group_search_and_completed_tasks(self):
        p = self.page
        p.evaluate("""D.tasks[0].due='2020-01-01T14:00';active().messageSets=[{id:'group01',name:'Dispatch NS-1042',ids:['m3','parcel-followup'],createdAt:Date.now()}];render()""")
        p.fill('#search-list','Dispatch NS-1042')
        p.click('.matched-group')
        expect(p.locator('.saved-set details[open] img')).to_be_visible()
        p.evaluate("openInspector('Work')")
        expect(p.locator('.shelf-section .deadline-late')).to_be_visible()
        p.click('.shelf-section [data-act=taskView]')
        p.click('.task-actions [data-act=toggleTask]')
        p.click('[data-w=closeTaskInspector]')
        expect(p.locator('.past-tasks summary')).to_contain_text('Completed tasks (1)')

    def test_private_composers_and_notice_badges(self):
        p = self.page
        p.click('.reply-identity')
        p.click('[data-desk=senderAcc][data-id=pj]')
        p.fill('#composer','Alya draft')
        p.evaluate("active().replyTo='m1';active().pendingFile={type:'text/plain',name:'memo.txt'}")
        p.click('[data-id=Catatan][data-act=composeTab]')
        p.fill('#composer','Private note draft')
        p.click('.rail-notices')
        p.click('[data-act=noticeScope][data-id=mine]')
        expect(p.locator('.notice-row[data-id=t2]')).to_have_count(0)
        expect(p.locator('.rail-notices .rail-badge')).to_be_visible()
        p.click('[data-act=noticeScope][data-id=team]')
        p.click('[data-act=markNotices]')
        p.keyboard.press('Escape')
        p.evaluate("runAction('switchAdmin','Rani Wulandari')")
        expect(p.locator('.rail-notices .rail-badge')).to_be_visible()
        expect(p.locator('#composer')).to_have_value('')
        self.assertEqual(p.evaluate('[active().noteDraft,active().replyTo,active().pendingFile,replyAccount(active()).id]'),
                         ['',None,None,'cs'])
        p.fill('#composer','Rani draft')
        p.reload()
        p.evaluate("runAction('switchAdmin','Alya Ramadhan')")
        expect(p.locator('.rail-notices .rail-badge')).to_have_count(0)
        expect(p.locator('#composer')).to_have_value('Private note draft')
        p.click('[data-id=Balasan][data-act=composeTab]')
        expect(p.locator('#composer')).to_have_value('Alya draft')
        self.assertEqual(p.evaluate('[active().replyTo,active().pendingFile.name,replyAccount(active()).id]'),
                         ['m1','memo.txt','pj'])
        p.evaluate("runAction('switchAdmin','Rani Wulandari')")
        expect(p.locator('#composer')).to_have_value('Rani draft')

    def test_transfer_permissions_and_scheduled_replies(self):
        p = self.page
        p.evaluate("runAction('newShift','c11')")
        expect(p.locator('[name=to] option[value="Dimas Prasetyo"]')).to_have_js_property("disabled", True)
        p.select_option('#workspace-form [name=chat]', 'c0')
        expect(p.locator('[name=to] option[value="Dimas Prasetyo"]')).to_have_js_property("disabled", False)
        for msg in ['Keep this','Pause this']:
            p.evaluate("closeModal();scheduleEditor(active())")
            p.fill('#schedule-form [name=body]',msg)
            p.click('#schedule-form .primary')
        p.evaluate("runAction('newShift','c0')")
        p.select_option('#workspace-form [name=to]', 'Rani Wulandari')
        p.fill('#workspace-form [name=text]','Check with courier')
        p.click('#workspace-form .primary')
        p.evaluate("runAction('switchAdmin','Rani Wulandari');go('shift')")
        self.assertFalse(p.evaluate("""()=>{const a=account('cs'),allowed=a.allowedStaff;
            a.allowedStaff=[];const ok=canAcceptHandover(D.handovers[0]);a.allowedStaff=allowed;return ok}"""))
        p.click('[data-act=acceptShift]')
        expect(p.locator('.transfer-job')).to_have_count(2)
        p.click('#workspace-form .primary')
        self.assertFalse(p.evaluate('D.handovers[0].done'))
        p.select_option('[name=decision0]', 'keep')
        p.select_option('[name=decision1]', 'pause')
        p.click('#workspace-form .primary')
        self.assertEqual(p.evaluate('active().owner'), 'Rani Wulandari')
        self.assertEqual(p.evaluate('active().outbox.map(j=>j.state)'), ['queued','paused'])
        p.evaluate('processQueue(active().outbox[0].due+1)')
        self.assertEqual(p.evaluate('active().messages.at(-1).by'),'Alya Ramadhan')
        self.assertEqual(p.evaluate('active().outbox[1].state'),'paused')

    def test_hidden_message_and_missing_task_source(self):
        p = self.page
        p.evaluate("""D.tasks[0].messageIds=['parcel-followup'];
            whatsCommand('removeMessage','parcel-followup',active());openTaskInspector('t1')""")
        expect(p.locator('.missing-source')).to_be_visible()
        p.click('[data-act=editTask]')
        p.fill('#workspace-form [name=text]', 'Review file')
        p.click('#workspace-form .primary')
        p.evaluate("runAction('switchAdmin','Rani Wulandari');openTaskInspector('t1')")
        expect(p.locator('[data-desk=taskMsg] .source-thumb')).to_be_visible()
        p.evaluate("active().messages.at(-1).revoked=true;render()")
        expect(p.locator('.missing-source')).to_be_visible()
        expect(p.locator('[data-desk=taskMsg]')).to_have_count(0)

    def test_link_safety_and_switching_in_small_tool_view(self):
        p = self.page
        p.fill('#composer','Keep this unsent')
        p.evaluate("openNotices()")
        p.click('.notice-row[data-id=t2]')
        expect(p.locator('.task-destination')).to_contain_text('Tim Gudang')
        expect(p.locator('#composer')).to_have_count(0)
        p.keyboard.press('Escape')
        expect(p.locator('#composer')).to_have_value('Keep this unsent')
        p.set_viewport_size({'width':662,'height':541})
        p.evaluate("go('tasks')")
        p.click('.tool-split-btn')
        p.click('.switch-name')
        p.click('[data-desk=chooseChat][data-id=c2]')
        expect(p.locator('.thread-title')).to_contain_text('Bima')
        expect(p.locator('#composer')).to_be_visible()
        p.click('.return-tool')
        expect(p.locator('.toolpane')).to_be_visible()
        p.evaluate("location.hash='#chat/not-available'")
        expect(p.locator('.missing-link')).to_be_in_viewport()
        expect(p.locator('#composer')).to_have_count(0)

    def test_task_and_group_retrieval(self):
        p = self.page
        p.evaluate("addTask('c0')")
        p.fill('.source-filter input','dispatch')
        p.click('.source-filter button')
        expect(p.locator('.task-msg-opt:visible')).to_have_count(1)
        p.locator('.task-msg-opt:visible input').check()
        p.fill('.source-filter input','no matches')
        p.fill('#workspace-form [name=text]','Verify photo')
        p.click('#workspace-form .primary')
        self.assertEqual(p.evaluate("D.tasks[0].messageIds"),['parcel-followup'])
        p.click('.thread-task')
        expect(p.locator('#desk-popup')).to_contain_text('Other open tasks')
        p.keyboard.press('Escape')
        p.evaluate("go('tasks')")
        p.click('.task-views [data-id=mine]')
        expect(p.locator('#task-results')).to_contain_text('Verify photo')
        p.evaluate("""active().messageSets=[{id:'example',name:'Shipping receipts',ids:['parcel-followup']}];
                      openJump('Semua','Shipping receipts')""")
        p.click('[data-w=openSet]')
        expect(p.locator('.saved-set details[open] img')).to_be_visible()

    def test_inbox_menus_and_editor(self):
        p = self.page
        p.click(".work-owner")
        expect(p.locator("#desk-popup")).to_be_visible()
        expect(p.locator("#modal")).to_be_hidden()
        p.keyboard.press("ArrowDown")
        p.keyboard.press("Escape")
        expect(p.locator(".work-owner")).to_be_focused()
        p.click(".work-status")
        p.locator("#desk-popup button").last.click()
        expect(p.locator("#desk-popup")).to_have_count(0)
        p.click("[data-act=emoji]")
        p.keyboard.press("ArrowRight")
        p.keyboard.press("Enter")
        expect(p.locator("#composer")).to_have_value("😊")
        p.click(".reply-identity")
        p.locator("[data-desk=senderAcc]:enabled").last.click()
        expect(p.locator(".reply-identity.alternate")).to_be_visible()
        expect(p.locator("#composer")).to_have_value("😊")
        p.click(".work-actions [data-act=addTask]")
        editor = p.locator("#modal.work-editor")
        expect(editor).to_be_visible()
        box = editor.bounding_box()
        self.assertAlmostEqual(box["x"] + box["width"], p.viewport_size["width"], delta=1)
        p.keyboard.press("Escape")
        expect(editor).to_be_hidden()

    def test_sidebar_alignment_queue_and_sender(self):
        p = self.page
        p.set_viewport_size({"width": 1158, "height": 947})
        p.evaluate("openTaskInspector(D.tasks[0].id)")
        header = p.locator(".task-inspector-head")
        self.assertTrue(header.evaluate("""node=>{
          const center=n=>n.getBoundingClientRect().top+n.offsetHeight/2;
          return Math.abs(center(node.querySelector('h2'))-center(node.querySelector('button')))<2
        }"""))
        expect(p.locator(".task-actions")).to_be_in_viewport()
        expect(p.locator(".list-switch svg")).to_have_count(1)
        expect(p.locator("#work-view small")).to_have_text("12")
        p.click("#work-view")
        expect(p.locator("#desk-popup.work-menu [role=menuitem]")).to_have_count(9)
        p.keyboard.press("Escape")
        expect(p.locator("#work-view")).to_be_focused()
        sender = p.locator(".reply-identity")
        style = """n=>{const s=getComputedStyle(n);
            return [s.color,s.backgroundColor,s.borderWidth,s.padding,s.height]}"""
        before = sender.evaluate(style)
        sender.click()
        option = p.locator("[data-desk=senderAcc]:enabled").last
        name = option.locator(".ui-row-copy b").inner_text()
        option.click()
        p.mouse.move(0, 0)
        expect(sender).to_contain_text(name)
        self.assertEqual(before, sender.evaluate(style))
        for width in [220, 302, 380]:
            p.evaluate("w=>{D.prefs.paneWidths={list:w};render()}", width)
            for item in [".inbox-categories", ".filtertabs", "#work-view", ".account-switch"]:
                self.assertTrue(p.locator(item).evaluate("n=>n.scrollWidth<=n.clientWidth+1"), item)

    def test_interrupt_and_discard_work_drafts(self):
        p = self.page
        p.evaluate("openChat('c0');addTask('c0')")
        text = p.locator("#workspace-form [name=text]")
        text.fill("Keep this task with Nadia")
        linked = p.locator("#task-msg-picker [name=messageIds]").first
        linked.check()
        p.click(".chatrow[data-id=c1]")
        p.evaluate("addTask('c1')")
        expect(text).to_have_value("")
        p.evaluate("closeModal();openChat('c0');addTask('c0')")
        expect(text).to_have_value("Keep this task with Nadia")
        expect(linked).to_be_checked()
        p.click(".formfoot [data-act=close]")
        p.evaluate("addTask('c0')")
        expect(text).to_have_value("")
        expect(linked).not_to_be_checked()
        p.evaluate("closeModal();runAction('newShift')")
        text.fill("Awaiting pickup")
        p.evaluate("openNotices();closeModal();runAction('newShift')")
        expect(text).to_have_value("Awaiting pickup")

    def test_resumed_schedule_preserves_new_composer(self):
        p = self.page
        p.fill("#composer", "Original")
        p.evaluate("scheduleEditor(active())")
        body = p.locator("#schedule-form [name=body]")
        body.fill("Send tomorrow")
        p.evaluate("openNotices();closeModal()")
        p.fill("#composer", "New unsent reply")
        p.evaluate("scheduleEditor(active())")
        expect(body).to_have_value("Send tomorrow")
        p.click("#schedule-form .primary")
        expect(p.locator("#composer")).to_have_value("New unsent reply")
        self.assertEqual(p.evaluate("active().outbox.at(-1).text"), "Send tomorrow")

    def test_zoomed_chat_and_tool_roundtrip(self):
        p = self.page
        for width in [772, 662, 579]:
            p.set_viewport_size({"width": width, "height": round(width * 947 / 1158)})
            p.evaluate("D.prefs.railExpanded=true;go('inbox');openChat('c0')")
            for selector in [".reply-identity", ".work-actions [data-act=addTask]",
                             ".sendbtn", ".header-acc-pill"]:
                expect(p.locator(selector)).to_be_in_viewport()
            p.evaluate("go('tasks')")
            p.click(".tool-split-btn")
            expect(p.locator(".thread")).to_be_in_viewport()
            p.click(".return-tool")
            expect(p.locator(".toolpane")).to_be_in_viewport()
        p.evaluate("smartEditor(active())")
        expect(p.locator("#modal .formfoot .primary")).to_be_in_viewport()
        self.assertTrue(p.locator("#modal select").first.evaluate(
            "n=>getComputedStyle(n).backgroundImage.startsWith('url(')"))

    def test_contacts_split_has_compact_inbox_filter(self):
        p = self.page
        p.evaluate("go('contacts');desk.toolMax=false;render()")
        expect(p.locator(".chatlist .list-switch svg")).to_have_count(1)
        expect(p.locator(".toolpane .list-switch span")).to_be_visible()

    def test_split_editors_and_mobile_actions(self):
        p = self.page
        p.set_viewport_size({"width": 1158, "height": 947})
        panel = p.locator(".panes > #modal.work-editor")
        for action in ["addTask(active().id)", "editTask(D.tasks[0].id)",
                       "scheduleEditor(active())", "runAction('newShift')"]:
            p.evaluate(action)
            expect(panel).to_be_visible()
            self.assertFalse(panel.evaluate("n=>n.matches(':modal')"))
            thread = p.locator(".thread").bounding_box()
            self.assertLessEqual(thread["x"] + thread["width"], panel.bounding_box()["x"] + 1)
            self.assertLess(panel.locator(".formfoot .primary").bounding_box()["height"], 50)
            p.keyboard.press("Escape")
            expect(panel).to_have_count(0)
        p.evaluate("openInspector('Detail');addTask(active().id)")
        panel.locator("[name=text]").fill("Dispatch follow-up")
        p.evaluate("render()")
        expect(panel.locator("[name=text]")).to_have_value("Dispatch follow-up")
        expect(p.locator(".inspector:visible")).to_have_count(1)
        p.set_viewport_size({"width": 320, "height": 568})
        expect(panel.locator(".formfoot .primary")).to_be_in_viewport()
        expect(p.locator(".thread")).to_be_hidden()
        panel.locator(".formfoot .primary").click()
        self.assertEqual(p.evaluate("D.tasks[0].text"), "Dispatch follow-up")
        expect(p.locator(".inspector:visible")).to_have_count(1)

    def test_group_and_list_sidebar_selection(self):
        p = self.page
        for action in ["pickSave", "pickList"]:
            p.evaluate("startPicking(active(),null,active().messages[0].id)")
            p.locator(f"[data-desk={action}]").click()
            panel = p.locator(".panes > .work-editor")
            expect(panel.locator(".selection-preview")).to_contain_text("1 selected")
            p.locator(".message-check").nth(1).click()
            expect(panel.locator(".selection-preview")).to_contain_text("2 selected")
            panel.locator("input[name=name]").fill("Dispatch notes")
            panel.locator(".formfoot .primary").click()
            expect(panel).to_have_count(0)
        self.assertEqual(p.evaluate("active().messageSets.at(-1).ids.length"), 2)
        self.assertEqual(p.evaluate("D.collections[0].saved.length"), 2)

    def test_compact_composer_and_latest_message(self):
        p = self.page
        p.set_viewport_size({"width": 320, "height": 600})
        p.evaluate("D.prefs.language='id';render()")
        p.locator(".chatrow").first.click()
        expect(p.locator("#composer")).to_be_visible()
        for selector in [".work-actions", ".composer-wrap", ".composebottom", ".composerline"]:
            self.assertTrue(p.locator(selector).evaluate("n=>n.scrollWidth<=n.clientWidth"), selector)
        p.wait_for_function("readThreadPosition()===null")
        p.locator(".thread-scroll").evaluate("n=>n.scrollTop=0")
        expect(p.locator(".latest-message")).to_be_visible()
        p.click(".latest-message")
        expect(p.locator(".latest-message")).to_be_hidden()

    def test_matching_chat_link_opens_visible_thread(self):
        p = self.page
        p.set_viewport_size({"width": 375, "height": 720})
        p.goto(self.url + "?mobile#chat/c0")
        expect(p.locator(".thread")).to_be_visible()
        self.assertEqual(p.evaluate("U.chat"), "c0")
        p.evaluate("U.work='reply';saveUIState()")
        p.reload()
        expect(p.locator(".thread")).to_be_visible()
        self.assertEqual(p.evaluate("U.work"), "reply")
        p.set_viewport_size({"width": 1158, "height": 947})
        p.evaluate("go('tasks')")
        self.assertEqual(p.evaluate("location.hash"), "")
        p.reload()
        expect(p.locator(".page-tasks")).to_be_visible()
        p.goto(self.url + "?direct#chat/c0")
        expect(p.locator(".thread")).to_be_visible()
        self.assertEqual(p.evaluate("[U.page,U.chat]"), ["inbox", "c0"])

    def test_archive_location_survives_reload(self):
        p = self.page
        p.evaluate("chat('c2').archived=true;save();openChat('c0')")
        p.click(".archive-row")
        self.assertEqual(p.evaluate("location.hash"), "#chat/c2")
        p.reload()
        expect(p.locator(".archive-back")).to_be_visible()
        p.click(".archive-back")
        self.assertTrue(p.evaluate("location.hash===jumpAnchor(active())&&!archived(active())"))
        p.reload()
        expect(p.locator("#work-view")).to_be_visible()
        p.evaluate("chat('c2').archived=false;save();render()")
        p.click(".archive-row")
        self.assertEqual(p.evaluate("[U.chat,location.hash]"), ["", ""])
        p.reload()
        expect(p.locator(".archive-back")).to_be_visible()

    def test_palette_queue_exits_focus(self):
        p = self.page
        p.evaluate("D.handovers=[];toggleFocus();openPalette()")
        p.fill("#cmd-query", "Handovers to me")
        p.click('[data-result-key="work-handover"]')
        expect(p.locator("#work-view")).to_be_visible()
        self.assertEqual(p.evaluate("[U.work,U.chat,desk.focus]"), ["handover", "", False])
        p.click("#work-view")
        p.click('#desk-popup [data-id=team]')
        expect(p.locator(".chatrow").first).to_be_visible()

    def test_archived_unread_chats_and_saved_lists(self):
        p = self.page
        p.evaluate("Object.assign(D.chats[2],{archived:true,unread:4});render()")
        expect(p.locator(".archive-row .unread")).to_have_text("1")
        expect(p.locator(".chatrow[data-id=c2]")).to_have_count(0)
        p.click(".archive-row")
        expect(p.locator(".listtitle h1")).to_have_text("Archived")
        p.click(".chatrow[data-id=c2]")
        self.assertEqual(p.evaluate("chat('c2').unread"), 0)
        expect(p.locator(".chatrow[data-id=c2] .unread")).to_have_count(0)
        p.click(".archive-back")
        expect(p.locator(".archive-row .unread")).to_have_count(0)
        p.click(".chatlist .list-switch")
        expect(p.locator("#desk-popup")).to_contain_text("Saved lists")
        p.locator('#desk-popup [data-id="shipping"]').click()
        expect(p.locator(".active-list-filter")).to_contain_text("Shipping")
        self.assertTrue(p.evaluate("filtered().every(c=>listChatIds(savedList('shipping')).includes(c.id))"))

    def test_overdue_task_and_notification_panel(self):
        p = self.page
        p.evaluate("""D.tasks[0].chat=U.chat;D.tasks[0].text='Check dispatch deadline';
            D.tasks[0].due='2020-01-01T10:00';render()""")
        reminder = p.locator(".thread-task.is-overdue")
        expect(reminder).to_have_attribute("aria-label", "Task overdue · Check dispatch deadline")
        expect(reminder.locator("+ [data-act=addTask]")).to_have_count(1)
        p.click(".rail-notices")
        expect(p.locator("#modal.notifications-dialog")).to_contain_text("Overdue tasks")
        expect(p.locator(".rail-notices .rail-badge")).to_be_visible()
        p.click('[data-act=markNotices]')
        expect(p.locator(".rail-notices .rail-badge")).to_have_count(0)
        p.keyboard.press("Escape")
        expect(p.locator(".rail-notices")).to_be_focused()
        reminder.click()
        preview = p.locator("#desk-popup.task-preview")
        expect(preview).to_contain_text("Check dispatch deadline")
        expect(preview).to_contain_text("Assignee")
        expect(preview).to_contain_text("10.00 WIB")
        expect(p.locator(".task-inspector")).to_have_count(0)
        preview.get_by_role("menuitem", name="Open task details").click()
        sidebar = p.locator(".task-inspector")
        expect(sidebar).to_contain_text("Check dispatch deadline")
        expect(sidebar).to_contain_text("Overdue")
        expect(p.locator("#modal")).to_be_hidden()
        expect(p.locator(".thread")).to_be_visible()
        sidebar.locator("[data-act=toggleTask]").click()
        expect(sidebar).to_contain_text("Done")
        expect(reminder).to_have_count(0)

    def test_rail_density_and_inbox_row_actions(self):
        p = self.page
        p.click(".rail-expand")
        expect(p.locator(".rail")).to_have_class("rail expanded")
        def rail_geometry():
            return p.evaluate("""() => {
                const nav=getComputedStyle(document.querySelector('.railnav'));
                const button=document.querySelector('.rail-btn').getBoundingClientRect();
                return [nav.gap, button.width, button.height];
            }""")
        dimensions = rail_geometry()
        p.set_viewport_size({"width": 890, "height": 580})
        expect(p.locator(".rail")).to_have_class("rail expanded")
        self.assertEqual(rail_geometry(), dimensions)
        row = p.locator(".chatitem").first
        more = row.locator(".rowmore")
        p.mouse.move(0, 0)
        expect(more).to_have_css("opacity", "0")
        row.hover()
        expect(more).to_have_css("opacity", "1")
        expect(more).to_have_css("width", "24px")
        expect(more).to_have_css("bottom", "7px")
        expect(more).to_have_css("right", "6px")
        expect(row.locator("time")).to_be_visible()
        more.click()
        expect(p.locator("#desk-popup")).to_be_visible()
        p.keyboard.press("Escape")
        expect(more).to_be_focused()

    def test_creation_pane_keeps_conversation_visible(self):
        p = self.page
        trigger = p.locator(".listtitle [data-act=newChat]")
        active = p.evaluate("U.chat")
        trigger.click()
        form = p.locator("#creation-form")
        expect(p.locator("#creation-title")).to_have_text("New conversation")
        expect(p.locator("#modal")).to_be_hidden()
        expect(p.locator(".thread-scroll")).to_be_visible()
        expect(p.locator(".chatlist")).to_have_count(0)
        form.locator("[name=name]").fill("Sample conversation")
        p.evaluate("render()")
        expect(form.locator("[name=name]")).to_have_value("Sample conversation")
        self.assertEqual(p.evaluate("U.chat"), active)
        p.keyboard.press("Escape")
        expect(trigger).to_be_focused()
        p.click(".rail [data-act=nav][data-id=contacts]")
        p.click(".page-contacts [data-act=newContact]")
        expect(p.locator("#creation-title")).to_have_text("New contact")
        p.set_viewport_size({"width": 320, "height": 640})
        expect(p.locator(".thread")).to_be_hidden()
        expect(form.locator("[name=name]")).to_be_focused()
        form.locator("[name=name]").fill("Sample contact")
        form.locator("button[type=submit]").click()
        expect(form).to_have_count(0)
        expect(p.locator(".thread-title")).to_contain_text("Sample contact")

    def test_group_creation_reports_errors_in_pane(self):
        p = self.page
        p.click(".listtitle [data-w=inboxMenu]")
        p.get_by_role("menuitem", name="New group").click()
        form = p.locator("#creation-form")
        expect(p.locator("#creation-title")).to_have_text("New group")
        form.locator("[name=name]").fill("Sample team")
        numbers = form.locator("[name=phones]")
        numbers.fill("invalid")
        form.locator("button[type=submit]").click()
        expect(form.locator("[role=alert]")).to_contain_text("7–15 digits")
        expect(p.locator("#modal")).to_be_hidden()
        numbers.fill("+62 812 5550 1024, +62 812 5551 1024")
        form.locator("button[type=submit]").click()
        expect(form).to_have_count(0)
        expect(p.locator(".thread-title")).to_contain_text("Sample team")
        self.assertEqual(p.evaluate("active().members.length"), 2)

    def test_reply_queue_and_reopening(self):
        p = self.page
        p.click("#work-view")
        p.click('#desk-popup [data-id=reply]')
        p.click('[data-act=composeTab][data-id=Catatan]')
        p.fill("#composer", "Keep this open")
        p.click(".sendbtn")
        self.assertTrue(p.evaluate("filtered().includes(chat('c0'))"))
        p.click('[data-act=composeTab][data-id=Balasan]')
        p.fill("#composer", "Received")
        p.click(".sendbtn")
        self.assertFalse(p.evaluate("filtered().includes(chat('c0'))"))
        self.assertTrue(p.evaluate("active().messages.at(-1).by===currentAdmin()"))
        p.click("#work-view")
        p.click('#desk-popup [data-id=waiting]')
        self.assertTrue(p.evaluate("filtered().includes(chat('c0'))"))
        p.click('.work-actions [data-act=setStatus]')
        self.assertEqual(p.evaluate("replyState(chat('c0'))"), "resolved")
        p.evaluate("runAction('simulate')")
        p.select_option('#workspace-form [name=chat]', "c0")
        p.select_option('#workspace-form [name=mode]', "apply")
        p.click('#workspace-form [type=submit]')
        p.evaluate("closeModal()")
        p.click("#work-view")
        p.click('#desk-popup [data-id=reply]')
        self.assertTrue(p.evaluate("filtered().includes(chat('c0'))"))
        self.assertEqual(p.evaluate("chat('c0').unread"), 0)

    def test_ownership_deadlines_and_handover(self):
        p = self.page
        p.click("#work-view")
        p.click('#desk-popup [data-id=unassigned]')
        p.click(".work-actions [data-act=claimChat]")
        p.click("#work-view")
        p.click('#desk-popup [data-id=mine]')
        self.assertTrue(p.evaluate("filtered().includes(active())"))
        p.click(".work-actions [data-act=addTask]")
        p.fill("#workspace-form [name=text]", "Review request")
        p.fill("#workspace-form [name=due]", p.evaluate("localInput(Date.now())"))
        p.click("#workspace-form [type=submit]")
        self.assertTrue(p.evaluate("workIndex().today.has(U.chat)"))
        self.assertTrue(p.evaluate("workIndex(Date.now()+60000).overdue.has(U.chat)"))
        p.evaluate("runAction('newShift',U.chat)")
        p.select_option("#workspace-form [name=to]", "Rani Wulandari")
        p.fill("#workspace-form [name=text]", "Confirm the next step")
        p.click("#workspace-form [type=submit]")
        p.evaluate("runAction('acceptShift',D.handovers[0].id)")
        self.assertFalse(p.evaluate("D.handovers[0].done"))
        p.evaluate("runAction('removeStaff',D.handovers[0].to)")
        self.assertTrue(p.evaluate("!!handoverRecipient(D.handovers[0])"))
        p.evaluate("runAction('switchAdmin',D.handovers[0].to)")
        p.click("#work-view")
        p.click('#desk-popup [data-id=handover]')
        p.click(".work-actions .pending-transfer")
        p.click('[data-act=acceptShift]')
        p.click('#workspace-form [type=submit]')
        self.assertTrue(p.evaluate("D.handovers[0].done && active().owner===currentAdmin() && D.tasks[0].owner===currentAdmin()"))

    def test_cross_account_list_and_task_search(self):
        p = self.page
        p.locator(".message-dropdown").last.click()
        p.click('#desk-popup [data-id=save-list]')
        p.fill('#workspace-form [name=name]', 'Team updates')
        p.click('#workspace-form [type=submit]')
        list_id = p.evaluate("D.collections[0].id")
        p.evaluate("navigateToChat('c1')")
        p.locator(".message-dropdown").last.click()
        p.click('#desk-popup [data-id=save-list]')
        p.select_option('#workspace-form [name=list]', list_id)
        p.click('#workspace-form [type=submit]')
        p.reload()
        p.evaluate("go('lists')")
        p.click(f'[data-w="col:choose"][data-id="{list_id}"]')
        expect(p.locator('.feed-card')).to_have_count(2)
        expect(p.locator('.feed-card[data-cid=c1]')).to_contain_text('Gudang')
        p.click('[data-feed=taskFromSaved]')
        expect(p.locator('.task-msg-count')).to_have_text('2 selected · 2 chats')
        expect(p.locator('#workspace-form .primary')).to_be_disabled()
        p.select_option('#workspace-form [name=chat]','c0')
        expect(p.locator('#workspace-form [name=owner]')).to_have_value('Alya Ramadhan')
        p.click('#workspace-form .primary')
        self.assertEqual(p.evaluate("taskEvidence(D.tasks[0]).map(ref=>ref.chat).sort()"),['c0','c1'])
        p.select_option('#feed-kind','images')
        expect(p.locator('.feed-card')).to_have_count(1)
        p.click('[data-feed=taskFromFiltered]')
        expect(p.locator('.task-msg-count')).to_have_text('1 selected · 1 chat')
        expect(p.locator('#workspace-form [name=chat]')).to_have_value('c0')
        p.click('.formfoot [data-act=close]')
        p.click('[data-feed=preview]')
        expect(p.locator('.photo-stage img')).to_be_visible()
        p.evaluate('closeModal()')
        p.click('[data-feed=task]')
        expect(p.locator('#task-msg-picker input[type=checkbox]:checked')).to_have_count(1)
        p.fill('#workspace-form [name=text]', 'Review attachment')
        p.click('#workspace-form [type=submit]')
        p.select_option('#feed-kind','tasks')
        expect(p.locator('.feed-task').filter(has_text='Review attachment')).to_have_count(1)
        p.evaluate("go('tasks')")
        p.fill('#task-search','dispatch review')
        expect(p.locator('#task-results tbody tr')).to_have_count(1)
        p.fill('#task-search','nonsense')
        expect(p.locator('#task-results tbody tr')).to_have_count(0)
        p.evaluate("go('lists')")
        p.click('[data-feed=clear]')
        p.fill('#feed-search','dispatch')
        p.click('[data-feed=source]')
        self.assertEqual(p.evaluate('active().id'), 'c0')
        self.assertTrue(p.evaluate("validBackup(D)"))
        p.evaluate("active().messages.at(-1).removed=true; go('lists')")
        expect(p.locator('.feed-card')).to_have_count(0)

    def test_automatic_list_filters_and_mobile(self):
        p = self.page
        p.evaluate("go('lists')")
        p.click('[data-w="col:edit"]')
        p.fill('#workspace-form [name=word]', 'dispatch, nadia')
        p.click('#workspace-form [type=submit]')
        expect(p.locator('.feed-card')).to_have_count(3)
        p.fill('#feed-day','2001-01-01')
        expect(p.locator('.feed-card')).to_have_count(0)
        p.click('[data-feed=clear]')
        p.evaluate("""chat('c1').messages.push({id:'today',text:'Dispatch this',kind:'in',time:'10.00',sentAt:Date.now()});render()""")
        expect(p.locator('.feed-card')).to_have_count(4)
        p.set_viewport_size({"width": 375, "height": 750})
        p.select_option('#feed-kind','files')
        expect(p.locator('.feed-card')).to_have_count(2)
        self.assertTrue(p.evaluate("document.querySelector('.feed').getBoundingClientRect().right<=innerWidth"))
        p.evaluate("go('tasks')")
        self.assertTrue(p.evaluate("Array.from(document.querySelectorAll('#task-results td')).every(td=>td.getBoundingClientRect().right<=innerWidth)"))
        p.evaluate("D.collections=[];go('lists')")
        expect(p.locator('[data-w="col:new"]')).to_be_visible()

    def test_saved_messages_scope_and_cleanup(self):
        p = self.page
        p.locator(".message-dropdown").last.click()
        p.click('#desk-popup [data-id=select-set]')
        p.click('[data-msg=m3] .message-check')
        p.click('[data-desk=pickList]')
        p.fill('#workspace-form [name=name]', 'Proof only')
        p.click('#workspace-form [type=submit]')
        p.evaluate("openList(D.collections[0].id)")
        self.assertEqual(p.evaluate('filtered().map(c=>c.id)'), ['c0'])
        p.evaluate("go('lists')")
        expect(p.locator('.feed-card')).to_have_count(2)
        p.evaluate("D.team[2].role='viewer';runAction('switchAdmin',D.team[2].name)")
        expect(p.locator('[data-feed=task], [data-feed=remove]')).to_have_count(0)
        p.evaluate("runAction('switchAdmin',D.team[0].name);D.aiHistory.c0=[{text:'delete'}];runAction('confirmDeleteChat','c0')")
        self.assertTrue(p.evaluate("!D.aiHistory.c0 && !D.collections[0].saved.length"))
        p.click("#toast button")
        self.assertTrue(p.evaluate("D.aiHistory.c0.length===1 && D.collections[0].saved.length===2"))
        p.evaluate("runAction('connectAccount','cs')")
        expect(p.locator('#modal')).to_contain_text('Local demo only')
        expect(p.locator('#modal input')).to_have_count(0)

    def test_note_and_reply_drafts(self):
        p = self.page
        p.fill("#composer", "Customer reply")
        p.click('[data-act=composeTab][data-id=Catatan]')
        expect(p.locator("#composer")).to_have_value("")
        p.fill("#composer", "Internal only")
        p.locator(".message-dropdown").last.click()
        p.click("#desk-popup [data-id=quote]")
        expect(p.locator("#composer")).to_have_value("Customer reply")
        p.click(".sendbtn")
        self.assertEqual(p.evaluate("active().messages.at(-1).text"), "Customer reply")
        p.reload()
        p.click('[data-act=composeTab][data-id=Catatan]')
        expect(p.locator("#composer")).to_have_value("Internal only")
        p.click(".sendbtn")
        self.assertEqual(p.evaluate("active().notes[0].text"), "Internal only")
        self.assertFalse(p.evaluate("active().messages.some(m=>m.text==='Internal only')"))
        # Migrate an old single-field note draft without leaking it on reload.
        p.evaluate("active().draft='Old note';delete active().noteDraft;save()")
        p.reload()
        expect(p.locator("#composer")).to_have_value("Old note")
        p.click('[data-act=composeTab][data-id=Balasan]')
        expect(p.locator("#composer")).to_have_value("")

    def test_viewer_and_sender_permissions(self):
        p = self.page
        p.evaluate("""D.team[2].role='viewer';runAction('switchAdmin',D.team[2].name)""")
        p.locator(".message-dropdown").last.click()
        expect(p.locator("#desk-popup [data-id=forward]")).to_have_count(0)
        p.evaluate("closePopup();whatsCommand('forward','m1')")
        expect(p.locator("[data-kind=waForward]")).to_have_count(0)
        self.assertFalse(p.evaluate("D.chats.some(c=>c.messages.some(m=>m.forwarded))"))
        tasks = p.evaluate("D.tasks")
        p.evaluate("go('tasks')")
        expect(p.locator("[data-act=toggleTask]")).to_have_count(0)
        p.locator("[data-act=taskView]").first.click()
        expect(p.locator("[data-act=deleteTask]")).to_have_count(0)
        p.evaluate("runAction('toggleTask','t1');runAction('deleteTask','t1')")
        self.assertEqual(p.evaluate("D.tasks"), tasks)
        self.assertEqual(p.evaluate("JSON.parse(localStorage.getItem(KEY)).tasks"), tasks)
        p.evaluate("closeModal();go('inbox')")
        p.click('[data-act=composeTab][data-id=Catatan]')
        p.fill("#composer", "Permitted note")
        p.click(".sendbtn")
        self.assertEqual(p.evaluate("active().notes[0].text"), "Permitted note")
        # Recheck actual sender authorization even with a form already open.
        p.evaluate("""runAction('switchAdmin',D.team[0].name);whatsCommand('forward','m1')""")
        target = p.locator("select[name=to]").input_value()
        count = p.evaluate("id=>chat(id).messages.length", target)
        p.evaluate("""D.prefs.activeAdmin=D.team[1].name;account('cs').allowedStaff=[D.team[0].name]""")
        p.click("#workspace-form [type=submit]")
        self.assertEqual(p.evaluate("id=>chat(id).messages.length", target), count)
        count_before = p.evaluate("active().messages.length")
        p.evaluate('''() => {
            for(const kind of ['waContact','waLocation','waPoll']){
              handleChatForm({dataset:{kind}}, {name:'Example',lat:'1',lon:'2',
                phone:'1234567890',option1:'Yes',option2:'No'});
            }
        }''')
        self.assertEqual(p.evaluate("active().messages.length"), count_before)
        p.evaluate("D.prefs.activeAdmin=D.team[0].name")
        p.click("#workspace-form [type=submit]")
        self.assertTrue(p.evaluate("id=>chat(id).messages.at(-1).forwarded", target))

    def upload(self, backup):
        with self.page.expect_file_chooser() as fc:
            self.page.evaluate("runAction('importWorkspace')")
        fc.value.set_files({"name": "backup.json", "mimeType": "application/json",
                            "buffer": json.dumps(backup).encode()})

    def test_backup_validation_and_restore(self):
        p = self.page
        before = p.evaluate("localStorage.getItem(KEY)")
        broken = json.loads(before)
        del broken["chats"][0]["notes"]
        self.upload(broken)
        expect(p.locator("#toast")).to_contain_text("Invalid backup")
        self.assertEqual(p.evaluate("localStorage.getItem(KEY)"), before)
        p.reload()
        p.wait_for_selector("#composer")
        self.assertTrue(p.evaluate("Array.isArray(active().notes)"))
        backup = json.loads(before)
        backup["prefs"]["workspace"] = "Restored workspace"
        # A valid file still must not replace anything if the write fails.
        self.upload(backup)
        p.evaluate('''() => {
            const original = Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value){
                if (key===KEY) {
                    Storage.prototype.setItem=original;
                    throw new DOMException('Full','QuotaExceededError');
                }
                return original.call(this,key,value);
            };
        }''')
        p.click("[data-act=confirmImportWorkspace]")
        expect(p.locator(".modal-error")).to_contain_text("Import failed")
        self.assertEqual(p.evaluate("D.prefs.workspace"), json.loads(before)["prefs"]["workspace"])
        self.assertEqual(p.evaluate("localStorage.getItem(KEY)"), before)
        p.evaluate("closeModal()")
        self.upload(backup)
        p.click("[data-act=confirmImportWorkspace]")
        p.wait_for_function("D.prefs.workspace==='Restored workspace'&&!modal.open")
        p.reload()
        p.wait_for_selector("#composer")
        self.assertEqual(p.evaluate("D.prefs.workspace"), "Restored workspace")

    def test_second_tab_waits_and_reads_latest(self):
        p = self.page
        other = self.context.new_page()
        other.goto(self.url, wait_until="domcontentloaded")
        expect(other.locator("#app")).to_contain_text("Waiting for the other Sela tab")
        p.fill("#composer", "Message from first tab")
        p.click(".sendbtn")
        p.close()
        other.wait_for_selector("#composer")
        self.assertEqual(other.evaluate("active().messages.at(-1).text"), "Message from first tab")
        other.fill("#composer", "New draft")
        other.wait_for_function("JSON.parse(localStorage.getItem(KEY)).chats[0].draft==='New draft'")
        self.assertEqual(other.evaluate("JSON.parse(localStorage.getItem(KEY)).chats[0].messages.at(-1).text"),
                         "Message from first tab")

    def test_scheduled_operator_access(self):
        p = self.page
        p.evaluate("runAction('switchAdmin',D.team[1].name);scheduleEditor(active())")
        p.fill("#schedule-form textarea", "Queued by supervisor")
        p.click("#schedule-form [type=submit]")
        p.evaluate("runAction('switchAdmin',D.team[0].name)")
        self.assertEqual(p.evaluate("active().outbox[0].operatorId"), p.evaluate("D.team[1].id"))
        p.reload()
        p.wait_for_selector("#composer")
        p.evaluate("""runAction('toggleStaffAcc','cs|'+D.team[1].name);
                      processQueue(active().outbox[0].due)""")
        self.assertEqual(p.evaluate("active().outbox[0].state"), "paused")
        self.assertFalse(p.evaluate("active().messages.some(m=>m.scheduledFor)"))
        p.evaluate('''() => {
            const job=active().outbox[0];
            delete job.operatorId;
            job.state='queued';
            processQueue(job.due);
        }''')
        self.assertEqual(p.evaluate("active().outbox[0].state"), "paused")
        p.evaluate("scheduleEditor(active(),'',active().outbox[0])")
        p.click("#schedule-form [type=submit]")
        p.evaluate("processQueue(active().outbox[0].due);processQueue(active().outbox[0].due)")
        self.assertEqual(p.evaluate("active().messages.filter(m=>m.scheduledFor).length"), 1)

    def test_storage_error_and_retry(self):
        p = self.page
        p.evaluate("""() => {go('tasks');
            window.originalSet=Storage.prototype.setItem;
            Storage.prototype.setItem=function(key,value){
              if(this===localStorage)throw new DOMException('Full','QuotaExceededError');
              return window.originalSet.call(this,key,value);
            };}""")
        before = p.evaluate("localStorage.getItem(KEY)")
        p.locator("[data-act=toggleTask]").first.click()
        expect(p.locator("#toast")).to_contain_text("Changes not saved")
        self.assertEqual(p.evaluate("localStorage.getItem(KEY)"), before)
        p.evaluate("() => {Storage.prototype.setItem=window.originalSet}")
        p.click("#toast button")
        expect(p.locator("#toast")).to_contain_text("Saved")
        self.assertEqual(p.evaluate("D.tasks"), p.evaluate("JSON.parse(localStorage.getItem(KEY)).tasks"))
        self.assertNotEqual(p.evaluate("localStorage.getItem(KEY)"), before)


class StandaloneTests(WorkspaceTests):
    path = "sela-standalone.html"


if __name__ == "__main__":
    unittest.main(verbosity=2)

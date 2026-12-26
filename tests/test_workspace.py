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

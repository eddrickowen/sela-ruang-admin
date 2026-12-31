import base64
import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from team.recovery import snapshot, verify
from team.server import create_app
from team.store import connection, disable, initialize, now, provision, uid
from team.work_queue import day_start


class SharedWorkspace(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        path = Path(tmp.name) / "test.sqlite"
        self.path = path
        origin = "https://team.test"
        self.app = create_app(path, origin)
        self.clients = []
        for who in ("alya", "rani", "dimas"):
            mid = provision(path, who, who.title(), "test-only credential")
            client = TestClient(
                self.app,
                base_url=origin,
                headers={"Origin": origin, "X-Sela-Employee": mid},
            )
            self.addCleanup(client.close)
            self.clients.append(client)
            login = client.post(
                "/api/login", json={"login": who, "password": "test-only credential"}
            )
            self.assertIn("HttpOnly", login.headers["set-cookie"])
            self.assertIn("Secure", login.headers["set-cookie"])
        self.a, self.b, self.c = self.clients
        self.me, self.other, self.third = [
            p.get("/api/workspace").json()["me"] for p in self.clients
        ]
        self.line = self.post(self.a, "/api/lines", name="Sales")
        self.room = self.post(
            self.a, f"/api/lines/{self.line}/chats", name="Nadia", phone="6281200000000"
        )
        self.url = "/api/chats/" + self.room

    def post(self, client, url, **body):
        response = client.post(url, json=body)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json().get("id")

    def grant(self, permission):
        self.post(
            self.a,
            f"/api/lines/{self.line}/access",
            employee=self.other,
            permission=permission,
        )

    def task(self):
        return self.post(
            self.a,
            self.url + "/tasks",
            title="Check invoice",
            assignee=self.me,
            deadline=now() + 3600,
            refs=[],
        )

    def request(self):
        return self.post(
            self.a,
            self.url + "/transfers",
            recipient=self.other,
            note="Check invoice before sending",
        )

    def sample(self, **fields):
        return {
            "sender": "Dewi",
            "phone_time": "2026-12-31T09:30:00",
            "body": "Check shipping",
            **fields,
        }

    def test_queue_permissions_edits_and_evidence(self):
        self.grant("work")
        path = "/api/tasks/query"
        mid = self.post(
            self.a,
            self.url + "/messages",
            kind="shared",
            body="Package ready",
            nonce=uid(),
            filename="LABEL-42.pdf",
            file=base64.b64encode(b"%PDF-test").decode(),
        )
        tid = self.post(
            self.a,
            self.url + "/tasks",
            title="Collect parcel",
            assignee=self.me,
            deadline=now() - 50,
            refs=[mid],
        )
        self.assertEqual(
            self.a.get("/api/workspace").json()["chats"][0]["my_overdue"], 1
        )
        self.assertEqual(self.b.post(path, json={}).json()["total"], 0)
        result = self.b.post(
            path, json={"query": "label-42", "mine": False, "view": "overdue"}
        ).json()
        self.assertEqual([r["id"] for r in result["items"]], [tid])
        self.assertEqual(result["items"][0]["sources"], 1)
        self.assertEqual(
            self.c.post(path, json={"mine": False, "line": self.line}).json()["total"],
            0,
        )
        second = self.post(self.a, "/api/lines", name="Store")
        self.assertFalse(self.a.post(path, json={"line": second}).json()["items"])
        edit = "/api/tasks/" + tid + "/edit"
        fields = {
            "title": "Deliver parcel",
            "version": 1,
            "deadline": now() + 7200,
            "assignee": self.other,
        }
        self.assertEqual(self.b.post(edit, json=fields).status_code, 403)
        self.assertEqual(
            self.a.post(edit, json={**fields, "assignee": self.third}).status_code, 404
        )
        self.post(self.a, edit, **fields)
        self.assertEqual(self.a.post(edit, json=fields).status_code, 409)
        self.assertEqual(self.a.post(path, json={}).json()["total"], 0)
        self.assertEqual(
            self.b.post(path, json={}).json()["items"][0]["title"], "Deliver parcel"
        )
        self.assertEqual(self.b.get(self.url).json()["tasks"][0]["refs"], [mid])
        self.post(self.b, "/api/tasks/" + tid, version=2, done=True)
        self.assertEqual(
            self.b.post(edit, json={**fields, "version": 3}).status_code, 409
        )
        self.assertEqual(self.b.post(path, json={"view": "done"}).json()["total"], 1)
        self.grant("none")
        self.assertFalse(
            self.b.post(path, json={"mine": False, "view": "done"}).json()["items"]
        )

    def test_queue_wib_midnight_and_paging(self):
        day = day_start(now())
        self.assertEqual(day % 86400, 17 * 3600)
        with connection(self.path, True) as db:
            for i, deadline in enumerate(
                [day - 1, day, day + 86399, day + 86400] + [day + 90000] * 30
            ):
                db.execute(
                    "INSERT INTO tasks(id,chat,title,assignee,deadline,refs) VALUES(?,?,?,?,?,?)",
                    (uid(), self.room, str(i), self.me, deadline, "[]"),
                )
        path = "/api/tasks/query"
        with patch("team.server.now", return_value=day):
            today = self.a.post(path, json={"view": "today"}).json()
            self.assertEqual([r["title"] for r in today["items"]], ["1", "2"])
            self.assertEqual(
                self.a.post(path, json={"view": "overdue"}).json()["total"], 1
            )
        first = self.a.post(path, json={}).json()
        second = self.a.post(path, json={"page": 2}).json()
        self.assertEqual(first["pages"], 2)
        self.assertEqual(len({r["id"] for r in first["items"] + second["items"]}), 34)
        self.assertEqual(self.a.post(path, json={"page": 0}).status_code, 422)

    def test_readiness_fails_without_recreating_missing_workspace(self):
        self.assertEqual(self.a.get("/health/ready").status_code, 204)
        self.path.rename(self.path.with_suffix(".offline"))
        self.assertEqual(self.a.get("/health/ready").status_code, 503)
        self.assertFalse(self.path.exists())

    def test_recover_live_work_without_replaying_sessions(self):
        self.grant("work")
        payload = b"%PDF-sample"
        mid = self.post(
            self.a,
            self.url + "/messages",
            kind="shared",
            body="Dispatch",
            nonce=uid(),
            filename="label.pdf",
            file=base64.b64encode(payload).decode(),
        )
        group = self.post(self.a, self.url + "/groups", name="Shipping", refs=[mid])
        tid = self.post(
            self.a,
            self.url + "/tasks",
            title="Check",
            assignee=self.me,
            deadline=now(),
            refs=[mid],
        )
        ticket = self.request()
        target = self.path.with_name("cold.sqlite3")
        restored = self.path.with_name("restored.sqlite3")
        with closing(sqlite3.connect(self.path)) as live:
            live.execute("PRAGMA wal_autocheckpoint=0")
            live.execute("UPDATE tasks SET title='From WAL' WHERE id=?", (tid,))
            live.commit()
            snapshot(self.path, target)
            self.assertEqual(
                live.execute("SELECT COUNT(*) FROM sessions").fetchone()[0], 3
            )
        self.assertEqual(target.stat().st_mode & 0o777, 0o600)
        with self.assertRaises(FileExistsError):
            snapshot(target, self.path)
        with self.assertRaises(FileExistsError):
            snapshot(self.path, target)
        self.grant("none")
        snapshot(target, restored)
        with connection(restored) as db:
            self.assertFalse(db.execute("SELECT * FROM sessions").fetchall())
        with TestClient(
            create_app(restored, "https://team.test"),
            base_url="https://team.test",
            headers={"Origin": "https://team.test", "X-Sela-Employee": self.me},
        ) as client:
            self.assertEqual(client.get("/health/ready").status_code, 204)
            client.cookies.update(self.a.cookies)
            self.assertEqual(client.get("/api/workspace").status_code, 401)
            self.post(
                client, "/api/login", login="alya", password="test-only credential"
            )
            chat = client.get(self.url).json()
            self.assertEqual(chat["tasks"][0]["title"], "From WAL")
            self.assertEqual(chat["tasks"][0]["refs"], [mid])
            self.assertEqual(chat["bundles"][0]["id"], group)
            self.assertEqual(chat["transfers"][0]["id"], ticket)
            self.assertEqual(client.get("/api/files/" + mid).content, payload)
        self.assertEqual(self.b.get(self.url).status_code, 404)
        with connection(restored, True) as db:
            db.execute("UPDATE tasks SET refs='[\"invalid\"]'")
        with self.assertRaises(ValueError):
            verify(restored)
        damaged = self.path.with_name("invalid.sqlite3")
        damaged.write_bytes(b"invalid")
        destination = self.path.with_name("copy.sqlite3")
        with self.assertRaises(sqlite3.DatabaseError):
            snapshot(damaged, destination)
        self.assertFalse(destination.exists())

    def test_employee_administration_and_recovery(self):
        path = "/api/admin"
        update = path + "/employee"
        with connection(self.path, True) as db:
            db.execute("INSERT INTO administrators VALUES(?)", (self.third,))
        self.assertEqual(self.a.get(path).status_code, 403)
        self.assertEqual(self.c.get(self.url).status_code, 404)
        self.assertEqual(
            self.c.post(
                f"/api/lines/{self.line}/access",
                json={"employee": self.third, "permission": "draft"},
            ).status_code,
            404,
        )
        self.assertEqual(
            self.a.post(
                path + "/invite",
                json={"name": "Nina", "login": "Nina"},
            ).status_code,
            403,
        )
        invite = {"name": "Nina", "login": "Nina"}
        code = self.c.post(path + "/invite", json=invite).json()["code"]
        self.assertEqual(self.c.post(path + "/invite", json=invite).status_code, 409)
        directory = self.c.get(path).json()
        nina = next(e["id"] for e in directory["employees"] if e["login"] == "nina")
        self.assertNotIn(code, str(directory))
        origin = "https://team.test"
        with TestClient(
            self.app, base_url=origin, headers={"Origin": origin}
        ) as recruit:
            fields = {"code": code, "password": "fictional credential for Nina"}
            with patch("team.employee_admin.now", return_value=now() + 86401):
                self.assertEqual(
                    recruit.post("/api/activate", json=fields).status_code, 400
                )
            replacement = self.c.post(
                update, json={"employee": nina, "action": "code"}
            ).json()["code"]
            self.assertEqual(
                recruit.post("/api/activate", json=fields).status_code, 400
            )
            self.post(recruit, "/api/activate", **{**fields, "code": replacement})
            self.assertEqual(
                recruit.post(
                    "/api/activate", json={**fields, "code": replacement}
                ).status_code,
                400,
            )
            login = {"login": "nina", "password": fields["password"]}
            self.post(recruit, "/api/login", **login)
            self.assertEqual(recruit.get(self.url).status_code, 404)
            self.assertEqual(recruit.get(path).status_code, 403)
            with TestClient(
                self.app, base_url=origin, headers={"Origin": origin}
            ) as device:
                self.post(device, "/api/login", **login)
                self.post(self.c, update, employee=nina, action="sign-out")
                for client in (recruit, device):
                    self.assertEqual(client.get("/api/workspace").status_code, 401)
            self.post(recruit, "/api/login", **login)
            reset = self.c.post(
                update, json={"employee": nina, "action": "code"}
            ).json()["code"]
            self.assertEqual(recruit.get("/api/workspace").status_code, 401)
            self.assertEqual(recruit.post("/api/login", json=login).status_code, 401)
            self.grant("work")
            attach = self.post(
                self.a,
                self.url + "/messages",
                kind="shared",
                body="Package ready",
                nonce=uid(),
                filename="label.pdf",
                file=base64.b64encode(b"%PDF-test").decode(),
            )
            backup = self.path.with_name("access-backup.sqlite3")
            snapshot(self.path, backup)
            self.post(self.c, update, employee=self.other, action="disable")
            self.assertEqual(self.b.get("/api/files/" + attach).status_code, 401)
            restored = self.path.with_name("access-restored.sqlite3")
            snapshot(backup, restored)
            restored_app = create_app(restored, origin)
            with TestClient(
                restored_app, base_url=origin, headers={"Origin": origin}
            ) as cold:
                self.assertEqual(
                    cold.post(
                        "/api/activate", json={**fields, "code": reset}
                    ).status_code,
                    400,
                )
                self.assertEqual(cold.post("/api/login", json=login).status_code, 401)
                # Reapply the known offboarding before allowing anyone onto the restored service.
                with connection(restored, True) as db:
                    disable(db, self.other)
                self.assertEqual(
                    cold.post(
                        "/api/login",
                        json={"login": "rani", "password": "test-only credential"},
                    ).status_code,
                    401,
                )
                self.post(
                    cold, "/api/login", login="alya", password="test-only credential"
                )
                self.assertEqual(cold.get("/api/files/" + attach).content, b"%PDF-test")
                self.assertEqual(cold.get(self.url).json()["messages"][0]["id"], attach)
            self.post(
                recruit,
                "/api/activate",
                code=reset,
                password="replacement passphrase for Nina",
            )
            self.assertEqual(recruit.post("/api/login", json=login).status_code, 401)
            self.post(
                recruit,
                "/api/login",
                login="nina",
                password="replacement passphrase for Nina",
            )
            self.post(self.c, update, employee=nina, action="disable")
            self.assertEqual(recruit.get("/api/workspace").status_code, 401)
        event_actions = {e["action"] for e in self.c.get(path).json()["events"]}
        self.assertTrue(
            {
                "Issued invite code",
                "Set passphrase",
                "Required passphrase reset",
                "Signed out all sessions",
                "Offboarded employee",
                "Set space access to work",
            }
            <= event_actions
        )
        self.assertEqual(
            self.c.post(
                update, json={"employee": self.third, "action": "disable"}
            ).status_code,
            403,
        )

    def test_space_roles_and_upload_switch(self):
        payload = {"body": "Ready", "kind": "draft", "nonce": uid()}
        file = {
            "kind": "shared",
            "body": "Label",
            "nonce": uid(),
            "filename": "label.pdf",
            "file": base64.b64encode(b"%PDF-test").decode(),
        }
        self.grant("read")
        self.assertEqual(self.b.get(self.url).status_code, 200)
        self.assertEqual(
            self.b.post(
                self.url + "/messages", json={**payload, "kind": "note"}
            ).status_code,
            403,
        )
        self.grant("work")
        self.assertEqual(
            self.b.post(self.url + "/messages", json=payload).status_code, 403
        )
        self.post(
            self.b,
            self.url + "/messages",
            **{**payload, "kind": "note", "nonce": uid()},
        )
        self.grant("draft")
        draft = self.post(self.b, self.url + "/messages", **payload)
        self.assertEqual(
            self.b.post(
                f"/api/drafts/{draft}/confirm", json={"result": "sent manually"}
            ).status_code,
            403,
        )
        self.post(self.a, f"/api/drafts/{draft}/confirm", result="sent manually")
        accepted = self.post(self.a, self.url + "/messages", **file)
        origin = "https://team.test"
        with patch.dict("os.environ", {"SELA_UPLOADS": "off"}):
            paused_app = create_app(self.path, origin)
        with TestClient(
            paused_app,
            base_url=origin,
            headers={"Origin": origin, "X-Sela-Employee": self.me},
            cookies=self.a.cookies,
        ) as paused:
            self.assertFalse(paused.get("/api/workspace").json()["uploads"])
            self.assertEqual(
                paused.post(
                    self.url + "/messages", json={**file, "nonce": uid()}
                ).status_code,
                403,
            )
            self.assertEqual(
                paused.post(
                    self.url + "/imports",
                    json={
                        "items": [
                            self.sample(filename=file["filename"], file=file["file"])
                        ],
                        "audience": [self.me, self.other],
                    },
                ).status_code,
                403,
            )
            self.assertEqual(paused.get("/api/files/" + accepted).content, b"%PDF-test")
            self.post(
                paused,
                self.url + "/messages",
                kind="shared",
                body="Text still works",
                nonce=uid(),
            )
        self.grant("none")
        self.assertEqual(self.b.get("/api/files/" + accepted).status_code, 404)
        with connection(self.path, True) as db:
            db.execute("UPDATE messages SET content=NULL WHERE id=?", (accepted,))
        with self.assertRaisesRegex(ValueError, "attachment"):
            verify(self.path)

    def test_daily_inbox_and_updates_are_private_and_permission_checked(self):
        self.grant("draft")
        messages = self.url + "/messages"
        first = self.post(
            self.a, messages, kind="shared", body="Delivery label", nonce=uid()
        )
        second = self.post(
            self.a, messages, kind="shared", body="Delivery confirmation", nonce=uid()
        )
        self.assertEqual(self.b.get("/api/workspace").json()["chats"][0]["unread"], 2)
        self.assertEqual(self.a.get("/api/workspace").json()["chats"][0]["unread"], 0)
        self.post(self.b, self.url + "/seen", message=second)
        self.post(self.b, self.url + "/seen", message=first)
        self.assertEqual(self.b.get("/api/workspace").json()["chats"][0]["unread"], 0)
        self.post(self.b, self.url + "/preferences", setting="favorite", enabled=True)
        self.post(self.b, self.url + "/preferences", setting="pinned", enabled=True)
        self.post(self.b, self.url + "/preferences", setting="archived", enabled=True)
        self.assertEqual(self.a.get("/api/workspace").json()["chats"][0]["archived"], 0)
        self.assertEqual(self.b.get("/api/workspace").json()["chats"][0]["pinned"], 1)
        for view, count in [("archived", 2), ("all", 0), ("favorites", 0)]:
            hits = self.b.post(
                "/api/search", json={"query": "Delivery", "view": view}
            ).json()["items"]
            self.assertEqual(len(hits), count)

        task = self.post(
            self.a,
            self.url + "/tasks",
            title="Verify label",
            deadline=now() + 3600,
            assignee=self.other,
            refs=[first],
        )
        transfer = self.request()
        self.assertEqual(self.b.get("/api/workspace").json()["updates"], 2)
        self.assertEqual(self.a.get("/api/workspace").json()["updates"], 0)
        notices = self.b.get("/api/updates").json()
        self.assertEqual({n["target"] for n in notices}, {task, transfer})
        ticket = next(n for n in notices if n["target"] == transfer)
        self.assertEqual(
            self.a.post(
                "/api/updates/state", json={"action": "dismiss", "id": ticket["id"]}
            ).status_code,
            404,
        )
        self.assertEqual(self.a.get("/api/handovers").json()[0]["id"], transfer)
        self.assertEqual(self.b.get("/api/handovers").json()[0]["status"], "pending")
        self.assertEqual(self.c.get("/api/handovers").json(), [])
        self.post(self.b, f"/api/transfers/{transfer}", outcome="accepted")
        self.assertEqual(
            self.a.get("/api/updates").json()[0]["kind"], "handover accepted"
        )
        self.assertEqual(self.b.get("/api/workspace").json()["updates"], 1)
        self.post(self.b, "/api/updates/state", action="dismiss", id=ticket["id"])
        self.post(self.b, "/api/updates/state", action="read-all")
        self.assertEqual(len(self.b.get("/api/updates").json()), 1)
        self.assertEqual(self.b.get("/api/workspace").json()["updates"], 0)
        self.grant("none")
        self.assertEqual(self.b.get("/api/updates").json(), [])
        self.assertEqual(self.b.get("/api/handovers").json(), [])
        self.assertEqual(
            self.b.post(self.url + "/seen", json={"message": second}).status_code, 404
        )

    def test_reply_buffer_survives_another_session_and_rejects_stale_publication(self):
        self.grant("draft")
        path = self.url + "/reply-buffer"
        initial = {"body": "Private work in progress", "version": 0}
        self.assertEqual(self.b.post(path, json=initial).json()["version"], 1)
        self.assertEqual(self.a.get(self.url).json()["reply_buffer"]["body"], "")
        self.assertEqual(self.c.get(self.url).status_code, 404)
        restored = self.path.with_name("draft-snapshot.sqlite3")
        snapshot(self.path, restored)
        verify(restored)
        origin = "https://team.test"
        with TestClient(
            create_app(restored, origin),
            base_url=origin,
            headers={"Origin": origin, "X-Sela-Employee": self.other},
        ) as other_device:
            self.post(
                other_device,
                "/api/login",
                login="rani",
                password="test-only credential",
            )
            self.assertEqual(
                other_device.get(self.url).json()["reply_buffer"]["body"],
                initial["body"],
            )
        self.assertEqual(self.b.post(path, json=initial).json()["version"], 1)
        self.assertEqual(
            self.b.post(path, json={"body": "A new version", "version": 1}).json()[
                "version"
            ],
            2,
        )
        payload = {
            "body": "A new version",
            "kind": "draft",
            "nonce": uid(),
            "buffer_version": 1,
        }
        self.assertEqual(
            self.b.post(self.url + "/messages", json=payload).status_code, 409
        )
        self.assertEqual(self.a.get(self.url).json()["messages"], [])
        payload["buffer_version"] = 2
        mid = self.post(self.b, self.url + "/messages", **payload)
        self.assertEqual(
            self.b.get(self.url).json()["reply_buffer"], {"body": "", "version": 3}
        )
        self.assertEqual(self.post(self.b, self.url + "/messages", **payload), mid)
        self.assertEqual(len(self.a.get("/api/updates").json()), 1)
        self.post(self.a, f"/api/drafts/{mid}/confirm", result="failed")
        self.assertEqual(self.b.get("/api/updates").json()[0]["kind"], "reply failed")
        self.post(self.b, path, body="Keep this private", version=3)
        self.grant("work")
        chat = self.b.get(self.url).json()
        self.assertNotIn("reply_buffer", chat)
        self.assertEqual(self.b.post(path, json=initial).status_code, 403)
        self.grant("draft")
        self.assertEqual(self.b.get(self.url).json()["reply_buffer"]["body"], "")
        self.assertEqual(
            self.b.post(
                path, json={"body": "Keep this private", "version": 4}
            ).status_code,
            409,
        )

    def test_collections_and_gallery_filter_sources_before_counting(self):
        self.grant("read")
        line = self.post(self.c, "/api/lines", name="Second account")
        url = f"/api/lines/{line}"
        other = self.post(self.c, url + "/chats", name="Warehouse", phone=None)
        self.post(self.c, url + "/access", employee=self.other, permission="read")
        sample = self.post(
            self.a,
            self.url + "/messages",
            kind="shared",
            body="Invoice for order 1042",
            nonce=uid(),
            filename="invoice.pdf",
            file=base64.b64encode(b"%PDF-test").decode(),
        )
        path = Path(__file__).parents[1] / "assets" / "dispatch-ns-1042.webp"
        photo = self.post(
            self.c,
            f"/api/chats/{other}/messages",
            kind="shared",
            body="Label for order 1042",
            nonce=uid(),
            filename=path.name,
            file=base64.b64encode(path.read_bytes()).decode(),
        )
        query = "/api/evidence/query"
        save = "/api/evidence/save"
        thumb = f"/api/files/{photo}/thumbnail"
        thumbnail = self.b.get(thumb)
        self.assertEqual(thumbnail.headers["content-type"], "image/png")
        image = Image.open(BytesIO(thumbnail.content))
        self.assertLessEqual(image.width, 420)
        self.assertLessEqual(image.height, 320)
        self.assertEqual(self.b.get(f"/api/files/{sample}/thumbnail").status_code, 404)
        self.assertEqual(self.a.get(thumb).status_code, 404)

        cid = self.post(
            self.b,
            "/api/collections",
            name="Order 1042",
            rule_line=line,
            rule_kind="images",
            rule_term="label",
        )
        fields = {"collection": cid, "messages": [sample, photo]}
        self.assertEqual(self.b.post(save, json=fields).json()["added"], 2)
        self.assertEqual(self.b.post(save, json=fields).json()["added"], 0)
        response = self.b.post(query, json={"collection": cid}).json()
        self.assertEqual(response["total"], 2)
        self.assertEqual({m["id"] for m in response["items"]}, {sample, photo})
        seen_photo = next(m for m in response["items"] if m["id"] == photo)
        self.assertTrue(seen_photo["saved"] and seen_photo["matched"])
        self.assertEqual(
            self.b.post(
                query,
                json={
                    "collection": cid,
                    "term": "DISPATCH",
                    "kind": "images",
                    "day": seen_photo["day"],
                },
            ).json()["total"],
            1,
        )
        self.assertEqual(
            self.b.post(query, json={"day": "2025-02-30"}).status_code, 422
        )
        self.assertEqual(self.a.post(query, json={"collection": cid}).status_code, 404)
        self.assertEqual(self.a.post(save, json=fields).status_code, 404)
        self.assertEqual(self.a.get("/api/collections").json(), [])
        self.post(self.b, f"/api/collections/{cid}/remove", message=photo)
        self.assertEqual(
            self.b.post(query, json={"collection": cid, "kind": "images"}).json()[
                "total"
            ],
            1,
        )
        self.post(self.c, url + "/access", employee=self.other, permission="none")
        self.assertEqual(self.b.get(thumb).status_code, 404)
        self.assertEqual(self.b.get(f"/api/files/{photo}").status_code, 404)
        result = self.b.post(query, json={"collection": cid}).json()
        self.assertEqual(result["total"], 1)
        self.assertNotIn("Label for order", str(result))
        self.assertNotIn("Second account", str(result))
        self.assertEqual(
            self.b.post(
                save, json={"name": "Invalid", "messages": [sample, photo]}
            ).status_code,
            404,
        )
        self.assertEqual(len(self.b.get("/api/collections").json()), 1)

        with connection(self.path, True) as db:
            for i in range(25):
                db.execute(
                    "INSERT INTO messages(id,chat,author,body,kind,created,nonce) VALUES(?,?,?,?,'note',?,?)",
                    (uid(), self.room, self.me, f"Batch note {i}", now(), uid()),
                )
        second_page = self.b.post(
            query, json={"kind": "messages", "term": "Batch", "page": 2}
        ).json()
        self.assertEqual(second_page["total"], 25)
        self.assertEqual(second_page["pages"], 2)
        self.assertEqual(len(second_page["items"]), 1)
        self.post(
            self.b, f"/api/collections/{cid}/edit", name="Checked order", version=1
        )
        self.assertEqual(
            self.b.post(
                f"/api/collections/{cid}/delete", json={"version": 1}
            ).status_code,
            409,
        )
        self.post(self.b, f"/api/collections/{cid}/delete", version=2)
        self.assertEqual(self.b.get(f"/api/files/{sample}").content, b"%PDF-test")

    def test_due_reminder_tracks_assignee_deadline_and_dismissal(self):
        self.grant("work")
        start = now()
        deadline = start + 300
        tid = self.post(
            self.a,
            self.url + "/tasks",
            title="Confirm pickup",
            assignee=self.other,
            deadline=deadline,
            refs=[],
        )
        updates = "/api/updates"
        state = updates + "/state"
        reminder = f"{tid}/{deadline}"
        with patch("team.daily_work.now", return_value=deadline - 1):
            self.post(self.b, state, action="read-all")
            self.assertEqual(self.b.get("/api/workspace").json()["updates"], 0)
            self.assertEqual(
                self.b.post(state, json={"action": "read", "id": reminder}).status_code,
                404,
            )
        with patch("team.daily_work.now", return_value=deadline):
            self.assertEqual(self.b.get("/api/workspace").json()["updates"], 1)
            self.assertEqual(self.a.get("/api/workspace").json()["updates"], 0)
            self.assertEqual(
                sum(u["id"] == reminder for u in self.b.get(updates).json()), 1
            )
            self.assertEqual(
                self.a.post(
                    state, json={"action": "dismiss", "id": reminder}
                ).status_code,
                404,
            )
            self.post(self.b, state, action="read-all")
            self.assertEqual(self.b.get("/api/workspace").json()["updates"], 0)
            self.post(self.b, state, action="dismiss", id=reminder)
            self.assertFalse(
                any(u["id"] == reminder for u in self.b.get(updates).json())
            )
        self.post(
            self.a,
            f"/api/tasks/{tid}/edit",
            title="Confirm pickup",
            assignee=self.other,
            deadline=deadline + 60,
            version=1,
        )
        with patch("team.daily_work.now", return_value=deadline + 60):
            self.assertEqual(self.b.get("/api/workspace").json()["updates"], 1)
            self.assertTrue(
                any(
                    u["id"] == f"{tid}/{deadline + 60}"
                    for u in self.b.get(updates).json()
                )
            )
            self.post(self.b, f"/api/tasks/{tid}", version=2, done=True)
            self.assertFalse(
                any(u["kind"] == "task due" for u in self.b.get(updates).json())
            )
            self.post(self.b, f"/api/tasks/{tid}", version=3, done=False)
            self.assertEqual(self.b.get("/api/workspace").json()["updates"], 1)
            self.grant("none")
            self.assertEqual(self.b.get(updates).json(), [])
            self.assertEqual(self.b.get("/api/workspace").json()["updates"], 0)

    def test_composer_rechecks_the_reviewed_audience_in_the_message_transaction(self):
        self.grant("work")
        path = self.url + "/messages"
        audience = [self.me, self.other]
        payload = {
            "body": "Sample invoice note",
            "kind": "note",
            "nonce": uid(),
            "audience": audience,
        }
        self.post(
            self.a,
            f"/api/lines/{self.line}/access",
            employee=self.third,
            permission="read",
        )
        stale = self.b.post(path, json=payload)
        self.assertEqual(stale.status_code, 409)
        self.assertIn("Review who can see", stale.json()["detail"])
        self.assertEqual(self.c.get(self.url).json()["messages"], [])
        payload["audience"] = audience + [self.third]
        shared = self.post(self.b, path, **payload)
        self.assertEqual(self.c.get(self.url).json()["messages"][0]["id"], shared)
        self.post(
            self.a,
            f"/api/lines/{self.line}/access",
            employee=self.third,
            permission="none",
        )
        self.assertEqual(self.post(self.b, path, **payload), shared)
        self.assertEqual(self.c.get(self.url).status_code, 404)

    def test_selection_is_atomic_and_scoped(self):
        url = self.url + "/imports"
        item = self.sample()
        payload = {"items": [item], "audience": [self.me], "group": "Pickup"}
        self.grant("work")
        self.assertEqual(self.a.post(url, json=payload).status_code, 409)
        payload["audience"].append(self.other)
        self.assertEqual(self.c.post(url, json=payload).status_code, 404)
        for invalid in (
            self.sample(file="AAAA", filename="bad.pdf"),
            self.sample(phone_time="2026-02-31T00:01:00"),
        ):
            self.assertEqual(
                self.b.post(
                    url, json={**payload, "items": [item, invalid]}
                ).status_code,
                422,
            )
        self.assertFalse(self.a.get(self.url).json()["messages"])
        with ThreadPoolExecutor(2) as pool:
            responses = list(
                pool.map(
                    lambda client: client.post(url, json=payload).json(),
                    [self.a, self.b],
                )
            )
        self.assertEqual(sorted(r["added"] for r in responses), [0, 1])
        self.assertEqual(responses[0]["ids"], responses[1]["ids"])
        self.assertEqual(responses[0]["group"], responses[1]["group"])
        chat = self.a.get(self.url).json()
        self.assertEqual(len(chat["messages"]), 1)
        self.assertEqual(len(chat["bundles"]), 1)
        self.assertEqual(chat["messages"][0]["phone_time"], item["phone_time"])
        self.assertEqual(
            len(self.b.post("/api/search", json={"query": "DEWI"}).json()["items"]), 1
        )
        self.grant("read")
        self.assertEqual(self.b.post(url, json=payload).status_code, 403)
        self.grant("none")
        self.assertEqual(self.b.post(url, json=payload).status_code, 404)
        self.assertFalse(
            self.b.post("/api/search", json={"query": "DEWI"}).json()["items"]
        )

    def test_group_sources_and_media(self):
        groups = f"/api/lines/{self.line}/chats"
        group = self.post(self.a, groups, name="Warehouse", phone=None)
        self.assertEqual(
            self.a.post(groups, json={"name": "warehouse", "phone": None}).status_code,
            409,
        )
        url = "/api/chats/" + group
        self.grant("work")
        attachment = b"%PDF-sample"
        item = self.sample(
            filename="order.pdf", file=base64.b64encode(attachment).decode()
        )
        data = {
            "items": [item, item, self.sample(sender="Raka")],
            "audience": [self.me, self.other],
            "group": "Order",
        }
        result = self.b.post(url + "/imports", json=data).json()
        self.assertEqual((result["added"], result["skipped"]), (2, 1))
        chat = self.a.get(url).json()
        self.assertIsNone(chat["phone"])
        self.assertEqual(chat["bundles"][0]["refs"], result["ids"])
        fid = "/api/files/" + result["ids"][0]
        self.assertEqual(self.a.get(fid).content, attachment)
        self.assertEqual(
            self.a.post(self.url + "/imports", json=data).json()["added"], 2
        )
        self.assertEqual(
            self.a.post(
                self.url + "/tasks",
                json={
                    "title": "Pick up",
                    "assignee": self.me,
                    "deadline": now() + 100,
                    "refs": result["ids"],
                },
            ).status_code,
            404,
        )
        self.grant("none")
        self.assertEqual(self.b.get(fid).status_code, 404)

    def test_upgrade_keeps_old_chat_and_links(self):
        # Recreate the previous constraint even when the test database started on 0.8.
        task = self.task()
        with sqlite3.connect(self.path) as db:
            db.executescript("""
            CREATE TABLE old_chats(id TEXT PRIMARY KEY,line TEXT NOT NULL REFERENCES lines,
              name TEXT NOT NULL,phone TEXT NOT NULL,owner TEXT NOT NULL REFERENCES employees,
              version INTEGER NOT NULL DEFAULT 1,UNIQUE(line,phone));
            INSERT INTO old_chats SELECT * FROM chats;
            DROP TABLE chats;
            ALTER TABLE old_chats RENAME TO chats;
            """)
        initialize(self.path)
        initialize(self.path)
        self.assertEqual(self.a.get(self.url).json()["tasks"][0]["id"], task)
        self.post(self.a, f"/api/lines/{self.line}/chats", name="Team", phone=None)
        with connection(self.path) as db:
            self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())

    def test_access_and_session_boundaries(self):
        self.assertEqual(self.b.get("/api/workspace").json()["chats"], [])
        self.assertEqual(self.c.get(self.url).status_code, 404)
        self.grant("read")
        self.assertEqual(self.b.get(self.url).json()["name"], "Nadia")
        self.assertEqual(
            self.b.post(
                self.url + "/messages",
                json={"body": "test", "kind": "note", "nonce": uid()},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.b.post(
                f"/api/lines/{self.line}/access",
                json={"employee": self.third, "permission": "work"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.a.post(
                "/api/lines",
                json={"name": "X"},
                headers={"Origin": "https://other.test"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.a.post(
                "/api/lines",
                json={"name": "X"},
                headers={"X-Sela-Employee": self.other},
            ).status_code,
            409,
        )
        self.a.post("/api/logout", json={})
        self.assertEqual(self.a.get(self.url).status_code, 401)

    def test_handover_is_atomic_and_conflicts_are_visible(self):
        self.grant("work")
        task = self.task()
        closed = self.task()
        self.post(self.a, "/api/tasks/" + closed, version=1, done=True)
        path = "/api/transfers/" + self.request()
        self.assertEqual(
            self.a.post(path, json={"outcome": "accepted"}).status_code, 403
        )
        self.assertEqual(self.b.get(self.url).json()["owner"], self.me)
        with ThreadPoolExecutor(2) as pool:
            result = list(
                pool.map(
                    lambda _: (
                        self.b.post(path, json={"outcome": "accepted"}).status_code
                    ),
                    range(2),
                )
            )
        self.assertEqual(sorted(result), [200, 409])
        state = self.a.get(self.url).json()
        self.assertEqual(state["owner"], self.other)
        self.assertEqual(
            {t["id"]: t["assignee"] for t in state["tasks"]},
            {closed: self.me, task: self.other},
        )
        self.assertEqual(
            self.b.post(
                "/api/tasks/" + task, json={"version": 1, "done": True}
            ).status_code,
            409,
        )
        self.post(self.b, "/api/tasks/" + task, version=2, done=True)
        self.assertTrue(self.a.get(self.url).json()["tasks"][1]["done"])
        self.assertEqual(
            self.b.get("/api/workspace").json()["activity"][0]["actor"], self.other
        )

    def test_explicit_share_and_revocation(self):
        self.grant("work")
        content = b"%PDF-1.4\n%%EOF"
        mid = self.post(
            self.a,
            self.url + "/messages",
            body="Invoice",
            kind="shared",
            nonce=uid(),
            file=base64.b64encode(content).decode(),
            filename="invoice.pdf",
        )
        self.post(self.b, self.url + "/groups", name="Invoices", refs=[mid])
        file = "/api/files/" + mid
        self.assertEqual(self.b.get(file).content, content)
        search = {"query": "INVOICE", "line": self.line}
        hits = self.b.post("/api/search", json=search).json()["items"]
        self.assertEqual({item["kind"] for item in hits}, {"message", "group"})
        self.assertFalse(self.c.post("/api/search", json=search).json()["items"])
        self.assertFalse(
            self.b.post("/api/search", json={**search, "view": "mine"}).json()["items"]
        )
        self.assertEqual(self.c.get(file).status_code, 404)
        self.assertEqual(
            self.b.post(
                self.url + "/groups", json={"name": "Missing", "refs": [uid()]}
            ).status_code,
            404,
        )
        ticket = self.request()
        self.grant("none")
        self.assertEqual(self.b.get(file).status_code, 404)
        self.assertFalse(self.b.post("/api/search", json=search).json()["items"])
        self.assertEqual(self.b.get(self.url).status_code, 404)
        self.assertFalse(self.b.get("/api/workspace").json()["activity"])
        self.grant("draft")
        self.assertEqual(
            self.b.post(
                "/api/transfers/" + ticket, json={"outcome": "accepted"}
            ).status_code,
            409,
        )

    def test_offboarding_closes_access_and_returns_work(self):
        self.grant("work")
        tid = self.task()
        self.post(self.b, "/api/transfers/" + self.request(), outcome="accepted")
        self.assertEqual(self.b.get("/api/workspace").json()["chats"][0]["my_tasks"], 1)
        private = self.post(self.b, "/api/lines", name="Purchasing")
        self.post(
            self.b,
            f"/api/lines/{private}/access",
            employee=self.third,
            permission="work",
        )
        with connection(self.path, True) as db:
            disable(db, self.other)
        self.assertEqual(self.b.get("/api/workspace").status_code, 401)
        self.assertEqual(self.c.get("/api/workspace").json()["lines"], [])
        info = self.a.get(self.url).json()
        self.assertEqual(info["owner"], self.me)
        self.assertEqual(info["tasks"][0]["id"], tid)
        self.assertEqual(info["tasks"][0]["assignee"], self.me)

    def test_reopen_after_downgrade(self):
        self.grant("work")
        task = self.post(
            self.a,
            self.url + "/tasks",
            title="Follow up",
            assignee=self.other,
            deadline=now() + 60,
            refs=[],
        )
        self.post(self.b, "/api/tasks/" + task, version=1, done=True)
        self.grant("read")
        self.post(self.a, "/api/tasks/" + task, version=2, done=False)
        self.assertEqual(self.a.get(self.url).json()["tasks"][0]["assignee"], self.me)

    def test_personal_sender_and_concurrent_updates(self):
        self.grant("work")
        msg = {"body": "Your order is ready", "kind": "draft", "nonce": uid()}
        url = self.url + "/messages"
        self.assertEqual(self.b.post(url, json=msg).status_code, 403)
        self.grant("draft")
        mid = self.post(self.b, url, **msg)
        self.assertEqual(self.post(self.b, url, **msg), mid)
        confirmation = "/api/drafts/" + mid + "/confirm"
        self.assertEqual(
            self.b.post(confirmation, json={"result": "sent manually"}).status_code, 403
        )
        self.post(self.a, confirmation, result="failed")
        self.post(self.a, confirmation, result="sent manually", previous="failed")
        with ThreadPoolExecutor(2) as pool:
            list(
                pool.map(
                    lambda p: self.post(
                        p, url, kind="note", body="Checking", nonce=uid()
                    ),
                    [self.a, self.b],
                )
            )
        messages = self.a.get(self.url).json()["messages"]
        self.assertEqual(len(messages), 3)
        self.assertEqual(messages[0]["receipt"], "sent manually")


if __name__ == "__main__":
    unittest.main()

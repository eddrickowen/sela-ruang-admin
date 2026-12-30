import base64
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi.testclient import TestClient

from team.server import create_app
from team.store import connection, disable, now, provision, uid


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

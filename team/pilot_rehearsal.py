"""Exercise a disposable sample workspace through the running HTTP service."""

import argparse
import base64
import json
import math
import secrets
import socket
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, contextmanager
from datetime import UTC, datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier, Thread

import httpx
import uvicorn

from .recovery import private_path, snapshot
from .server import create_app
from .store import BASE, connection, initialize, now, provision, uid

HISTORIES = 4
CHATS_PER_HISTORY = 50
MESSAGES_PER_CHAT = 30
TARGET_P95_MS = 1000
TARGET_FRESHNESS_SECONDS = 10


def check(condition, description):
    if not condition:
        raise RuntimeError(description)


@contextmanager
def serve(db_path):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        origin = f"http://127.0.0.1:{listener.getsockname()[1]}"
        # Use the same router and middleware as staging. The subprocess environment
        # is never used to select a database or an external host.
        app = create_app(db_path, origin)
        server = uvicorn.Server(
            uvicorn.Config(app, access_log=False, log_level="error")
        )
        thread = Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
        thread.start()
        try:
            deadline = time.monotonic() + 10
            while (
                not server.started and thread.is_alive() and time.monotonic() < deadline
            ):
                time.sleep(0.05)
            check(server.started, "The sample service failed to start")
            with httpx.Client(base_url=origin, trust_env=False, timeout=5) as probe:
                check(
                    probe.get("/health/ready").status_code == 204,
                    "Sample service readiness failed",
                )
            yield origin
        finally:
            server.should_exit = True
            thread.join(timeout=10)


def client(origin):
    return httpx.Client(
        base_url=origin, trust_env=False, headers={"Origin": origin}, timeout=12
    )


def response_status(response, status, label):
    check(
        response.status_code == status,
        f"{label} returned HTTP {response.status_code}, expected {status}",
    )
    return response


def get(device, path, status=200):
    return response_status(device.get(path), status, path)


def post(device, path, status=200, **data):
    response = response_status(device.post(path, json=data), status, path)
    return response.json()


def sign_in(device, login, password):
    post(device, "/api/login", login=login, password=password)
    identity = get(device, "/api/workspace").json()["me"]
    device.headers["X-Sela-Employee"] = identity
    return identity


def seed(db_path, staff, password):
    db_path = initialize(db_path)
    employees = [
        provision(db_path, f"sample-{idx + 1}", f"Sample employee {idx + 1}", password)
        for idx in range(staff)
    ]
    primary_chat = None
    with connection(db_path, True) as db:
        for group in range(HISTORIES):
            line, lead = uid(), employees[group % staff]
            db.execute(
                "INSERT INTO lines VALUES(?,?,?)",
                (line, f"Sample account {group + 1}", lead),
            )
            db.executemany(
                "INSERT INTO grants VALUES(?,?,'work')",
                [(line, member) for member in employees if member != lead],
            )
            at = now()
            for i in range(CHATS_PER_HISTORY):
                chat = uid()
                primary_chat = primary_chat or chat
                db.execute(
                    "INSERT INTO chats(id,line,name,owner) VALUES(?,?,?,?)",
                    (chat, line, f"Sample order {group + 1}-{i + 1}", lead),
                )
                db.executemany(
                    """INSERT INTO messages(id,chat,author,body,kind,created,nonce)
                       VALUES(?,?,?,?,'note',?,?)""",
                    [
                        (
                            uid(),
                            chat,
                            employees[j % staff],
                            f"Sample pickup and invoice note {j + 1} for order {i + 1}.",
                            at - (MESSAGES_PER_CHAT - j) * 60,
                            uid(),
                        )
                        for j in range(MESSAGES_PER_CHAT)
                    ],
                )
                db.execute(
                    """INSERT INTO tasks(id,chat,title,assignee,deadline,refs)
                       VALUES(?,?,?,?,?,'[]')""",
                    (
                        uid(),
                        chat,
                        "Verify sample invoice",
                        employees[i % staff],
                        at + i * 3600 - 60,
                    ),
                )
    return primary_chat


def percentile(samples, fraction):
    ordered = sorted(samples)
    return round(ordered[math.ceil(len(ordered) * fraction) - 1] * 1000, 1)


def benchmark(devices, shared_chat, rounds):
    def task(device, index):
        key = f"{index}-{time.monotonic_ns()}"
        post(
            device,
            f"/api/chats/{shared_chat}/messages",
            kind="note",
            body=f"Sample load note {key}",
            nonce=uid(),
            audience=audience,
        )

    audience = sorted(device.headers["X-Sela-Employee"] for device in devices)
    operations = {
        "inbox": lambda device, index: get(device, "/api/workspace").json(),
        "task_queue": lambda device, index: post(
            device, "/api/tasks/query", mine=False
        ),
        "evidence_search": lambda device, index: post(
            device, "/api/evidence/query", term="sample pickup"
        ),
        "shared_note_write": task,
    }

    def measure(device, index, operation, start):
        start.wait(timeout=15)
        began = time.perf_counter()
        operation(device, index)
        return time.perf_counter() - began

    metrics = {}
    with ThreadPoolExecutor(max_workers=len(devices)) as pool:
        for label, operation in operations.items():
            samples = []
            for _ in range(rounds):
                start = Barrier(len(devices))
                requests = [
                    pool.submit(measure, device, index, operation, start)
                    for index, device in enumerate(devices)
                ]
                samples.extend(request.result(timeout=30) for request in requests)
            metrics[label] = {
                "requests": len(samples),
                "p50_ms": percentile(samples, 0.50),
                "p95_ms": percentile(samples, 0.95),
                "max_ms": percentile(samples, 1),
            }
    return metrics


def measure_freshness(owner, worker, chat, audience):
    marker = "Sample order ready for pickup"
    started = time.monotonic()
    post(
        owner,
        f"/api/chats/{chat}/messages",
        kind="note",
        body=marker,
        nonce=uid(),
        audience=audience,
    )
    while time.monotonic() - started <= TARGET_FRESHNESS_SECONDS:
        current = get(worker, "/api/workspace").json()["chats"]
        if any(item["id"] == chat and item["preview"] == marker for item in current):
            return round(time.monotonic() - started, 2)
        time.sleep(1)
    raise RuntimeError(
        "The sample note did not appear on the colleague's device within the rehearsal target"
    )


def exercise_workflow(owner, worker, observer):
    owner_id, worker_id, observer_id = (
        device.headers["X-Sela-Employee"] for device in (owner, worker, observer)
    )
    members = [owner_id, worker_id]
    line = post(owner, "/api/lines", name="Sample shift handover")["id"]
    path = f"/api/lines/{line}"
    post(owner, path + "/access", employee=worker_id, permission="draft")
    chat = post(owner, path + "/chats", name="Fictional order A104", phone=None)["id"]
    room = f"/api/chats/{chat}"
    moments = ("2026-12-31T08:00:00", "2026-12-31T08:03:00")
    photo = (BASE.parent / "assets" / "dispatch-ns-1042.webp").read_bytes()
    imported = post(
        owner,
        room + "/imports",
        audience=members,
        group="Sample pickup evidence",
        items=[
            {
                "sender": "Sample customer",
                "phone_time": moments[0],
                "body": "Please confirm sample order A104.",
            },
            {
                "sender": "Sample warehouse",
                "phone_time": moments[1],
                "body": "Pickup label for A104.",
                "filename": "sample-a104.webp",
                "file": base64.b64encode(photo).decode(),
            },
        ],
    )
    message = imported["ids"][-1]
    file_url = f"/api/files/{message}"
    check(
        get(worker, file_url).content == photo,
        "The colleague could not retrieve the original attachment",
    )
    get(observer, file_url, 404)
    get(observer, file_url + "/thumbnail", 404)
    check(
        not post(observer, "/api/evidence/query", term="sample-a104")["total"],
        "Evidence search exposed a file",
    )
    due = now() - 1
    task = post(
        owner,
        room + "/tasks",
        title="Fictional order A104 follow-up",
        assignee=owner_id,
        deadline=due,
        refs=[message],
    )["id"]
    ticket = post(
        owner,
        room + "/transfers",
        recipient=worker_id,
        note="Check the pickup label before sending.",
    )["id"]
    check(
        any(row["id"] == ticket for row in get(worker, "/api/handovers").json()),
        "Handover was missing from Incoming",
    )
    post(worker, f"/api/transfers/{ticket}", outcome="accepted")
    post(worker, f"/api/transfers/{ticket}", 409, outcome="accepted")
    check(
        any(row["id"] == f"{task}/{due}" for row in get(worker, "/api/updates").json()),
        "Due task reminder was missing",
    )
    follow_up = post(worker, "/api/tasks/query", query="sample-a104")["items"]
    check(
        [row["id"] for row in follow_up] == [task],
        "Transferred task could not be found by linked filename",
    )
    post(owner, f"/api/tasks/{task}", 409, version=1, done=True)
    post(worker, f"/api/tasks/{task}", version=2, done=True)
    saved = post(
        worker, "/api/evidence/save", name="Sample dispatch", messages=[message]
    )
    check(saved["added"] == 1, "Saving the sample evidence did not create one link")
    buff = post(
        worker,
        room + "/reply-buffer",
        body="Pickup is ready for sample A104",
        version=0,
    )
    check(
        not get(owner, room).json()["reply_buffer"]["body"],
        "A private reply was exposed to another employee",
    )
    draft = post(
        worker,
        room + "/messages",
        kind="draft",
        body=buff["body"],
        nonce=uid(),
        buffer_version=buff["version"],
        audience=members,
    )["id"]
    post(worker, f"/api/drafts/{draft}/confirm", 403, result="sent manually")
    post(owner, f"/api/drafts/{draft}/confirm", result="sent manually")

    post(owner, path + "/access", employee=observer_id, permission="read")
    post(
        owner,
        room + "/messages",
        409,
        kind="note",
        body="Stale audience test",
        nonce=uid(),
        audience=members,
    )
    detail = get(owner, room).json()
    check(
        not any(row["body"] == "Stale audience test" for row in detail["messages"]),
        "An unreviewed audience received a message",
    )
    post(owner, path + "/access", employee=observer_id, permission="none")
    get(observer, room, 404)
    get(observer, file_url, 404)
    freshness = measure_freshness(owner, worker, chat, members)
    return line, room, file_url, task, photo, freshness


def run_rehearsal(root, staff, rounds):
    password = secrets.token_urlsafe(24)
    database, backup, restored = (
        root / name
        for name in ("workspace.sqlite", "snapshot.sqlite", "restored.sqlite")
    )
    history_chat = seed(database, staff, password)
    with serve(database) as origin, ExitStack() as stack:
        devices = [stack.enter_context(client(origin)) for _ in range(staff)]
        for idx, device in enumerate(devices, start=1):
            sign_in(device, f"sample-{idx}", password)
        owner, worker, observer = devices[:3]
        line, room, file_url, task, content, freshness = exercise_workflow(
            owner, worker, observer
        )
        metrics = benchmark(devices, history_chat, rounds)
        start = time.perf_counter()
        snapshot(database, backup)
        snapshot(backup, restored)
        snapshot_restore_seconds = round(time.perf_counter() - start, 2)
        old_cookie = worker.cookies.get("sela_local")
        worker_id = worker.headers["X-Sela-Employee"]
        post(owner, f"/api/lines/{line}/access", employee=worker_id, permission="none")
        get(worker, file_url, 404)

    with serve(restored) as origin, client(origin) as owner, client(origin) as worker:
        worker.cookies.set("sela_local", old_cookie)
        get(worker, "/api/workspace", 401)
        sign_in(owner, "sample-1", password)
        # Reapply the change recorded after the snapshot while the copy is isolated.
        post(owner, f"/api/lines/{line}/access", employee=worker_id, permission="none")
        sign_in(worker, "sample-2", password)
        get(worker, room, 404)
        get(worker, file_url, 404)
        recovered = get(owner, room).json()
        check(
            get(owner, file_url).content == content,
            "The restored attachment differs from the original",
        )
        check(
            any(t["id"] == task and t["done"] for t in recovered["tasks"]),
            "The restored task is missing or open",
        )
        check(
            recovered["bundles"]
            and any(t["status"] == "accepted" for t in recovered["transfers"]),
            "The restored group or handover is missing",
        )

    target_met = all(
        metrics[label]["p95_ms"] <= TARGET_P95_MS for label in ("inbox", "task_queue")
    )
    return {
        "report_version": 1,
        "scope": "synthetic sample-data rehearsal on loopback",
        "recorded_at_utc": datetime.now(UTC).isoformat(timespec="seconds"),
        "simulated_employees": staff,
        "history_fixture": {
            "accounts": HISTORIES,
            "chats": HISTORIES * CHATS_PER_HISTORY,
            "messages": HISTORIES * CHATS_PER_HISTORY * MESSAGES_PER_CHAT,
            "tasks": HISTORIES * CHATS_PER_HISTORY,
        },
        "functional_checks": [
            "selected import and original attachment",
            "cross-employee evidence access",
            "handover and transferred task",
            "overdue reminder",
            "stale task edit rejected",
            "private draft and owner-only manual reply confirmation",
            "changed audience rejected",
            "access revoked before and after restore",
            "recovered group, attachment, task and handover",
        ],
        "parallel_requests_per_round": staff,
        "rounds_per_endpoint": rounds,
        "timing": metrics,
        "inbox_and_task_p95_within_one_second": target_met,
        "shared_note_visible_seconds": freshness,
        "local_snapshot_and_copy_restore_seconds": snapshot_restore_seconds,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--staff", type=int, default=15, help="Number of simulated employees, 3–30"
    )
    parser.add_argument(
        "--rounds", type=int, default=4, help="Concurrent bursts per endpoint, 1–20"
    )
    parser.add_argument(
        "--scratch",
        type=Path,
        required=True,
        help="Existing private directory outside the repository",
    )
    parser.add_argument(
        "--report",
        type=Path,
        required=True,
        help="New JSON report path outside the repository",
    )
    args = parser.parse_args()
    if not 3 <= args.staff <= 30 or not 1 <= args.rounds <= 20:
        parser.error("Choose 3–30 staff and 1–20 rounds")
    try:
        scratch, report_path = private_path(args.scratch), private_path(args.report)
        check(not report_path.exists(), "Choose a new report path")
        with TemporaryDirectory(prefix="sela-pilot-", dir=scratch) as root:
            report = run_rehearsal(Path(root), args.staff, args.rounds)
        with report_path.open("x", encoding="utf-8") as out:
            json.dump(report, out, indent=2)
            out.write("\n")
    except (OSError, ValueError, RuntimeError, httpx.HTTPError) as error:
        parser.exit(1, message=f"Rehearsal failed: {error}\n")
    print(f"Sample rehearsal report saved to {report_path}")
    if not report["inbox_and_task_p95_within_one_second"]:
        parser.exit(
            1, message="The sample inbox or task queue exceeded the p95 target.\n"
        )


if __name__ == "__main__":
    main()

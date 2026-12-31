# Sela v0.9.5 · Team workspace

[Read the product plan](../PRODUCT_PLAN.md) · [Pilot runbook](./PILOT.md) · [Run the shared service](#run-a-local-review) · [Practice recovery](./RECOVERY.md)

**Private review build for one company. Use sample data.** Employees sign in separately and work on the same shared records. This branch runs a small Python server with SQLite. The [v0.6.4 browser demo](https://eddrickowen.github.io/sela-ruang-admin/v0.6.4/) stays available separately on GitHub Pages.

[Try the selective import](./IMPORT.md) · [See the two-employee walkthrough](./WALKTHROUGH.md) · [Review the source](./web) · [Run the checks](#testing)

## Using personal numbers

Each account space is a label for work associated with a personal number. Sela does not connect to the account or read phone data. The employee manually chooses which text and work files belong in the space. The space owner controls access to **all shared chats in that space, including existing history**. Use separate spaces for different audiences.

1. In **Accounts**, create a private space. Choose a teammate and grant the lowest access level they need.
2. Choose **New chat**. For a contact, enter their international number with country code and digits only. For a WhatsApp group, enter the group name. Check the audience.
3. Choose **Import from WhatsApp** in Work to preview and share selected messages. Choose **Shared from WhatsApp** to paste selected text or add a caption and attach a PNG, JPEG, WebP or PDF up to 3 MiB. Choose **Internal note** for staff context. Everyone with access can read saved entries, including notes and shared drafts. If the audience changes while you compose, review and confirm the updated audience before sharing. The server checks the recipients again when it saves your message.
4. Select several messages. In **Work**, choose **Group messages**, name the group, then **Create linked task**. Times use Jakarta time (WIB). The source links take you back to each original message.
5. Use **Hand over** and add instructions. The recipient checks **Incoming**, then accepts or declines in **Work**. Acceptance transfers responsibility and the previous assignee's open tasks for that chat. The personal number stays with its owner.
6. A teammate with **Prepare replies** can save a suggested reply. Only the owner gets **Review reply**. For individual contacts, choose **Copy reply** and **Open WhatsApp**, verify both the active account and recipient, then paste and send there. The link gives WhatsApp the recipient number. It omits the text. Locate group chats manually. Clipboard contents may persist on the device.
7. The owner can record a manual send or failure. A failed attempt can be reviewed again. These are self-reports. Sela cannot verify delivery or prevent duplicate manual sends on different devices.

Search covers contacts, account names, messages, imported sender names, filenames, tasks, group titles and handover notes. Search respects the current account and inbox filters and returns up to 50 work matches. Chat and task links require sign-in and current access. Use **Activity** for the last 100 account events and filter by employee.

## Run a shift

- In **Chat work**, favorite, pin or archive a conversation for your own inbox. **More views** includes unread, favorites and archived chats. The archive count shows the number of chats with unread messages. A handover can still appear in **Incoming** when you’ve archived the chat. Conversations from earlier versions start without a saved read position.
- **Updates** shows task assignments, handover decisions, replies for review and failed reply reports. Open, dismiss or mark updates read for your own account. Links recheck current access. The panel shows up to 100 updates.
- **Handovers** shows your incoming and sent requests and history. Open a request to check its note, open tasks and any shared replies still waiting for the account owner. Acceptance transfers the work. A personal reply draft stays with its author.
- In **Reply draft**, **Saved privately** means your text is available on your other signed-in devices. Use **Share for review** to make it visible to colleagues. When two devices edit a reply, compare the saved version before choosing one. If you go offline, keep the tab open until it can reconnect and save. The number owner still sends the reply in WhatsApp.

## Find and save evidence

- Open **Evidence → Browse** to search shared messages and filenames across the accounts you can access. Filter by account, image or PDF, and the date the item was shared in Sela in Jakarta time. Use **Open chat** to jump to the source and **Evidence** in the chat header to return to the same filters.
- Save items from search results or select multiple messages in a chat and choose **Save selected** in **Chat work**. **My collections** can reference messages from several accounts. Collections are personal. The original file and chat permissions still apply to each item, including its preview.
- Edit a collection to set an automatic rule for one account using optional text and file type. The rule matches message text, imported sender names and filenames. Removing a saved item leaves any automatic match in the collection. Delete a collection to remove the collection and its bookmarks while keeping the original messages.
- Image previews are resized on the server for the gallery. Open the filename to get the original. PDFs appear as document links.

## Manage employee access

Grant the first administrator role from the server with `python -m team.store grant-admin alya` after creating the employee. In **Accounts → Manage employees**, issue invite codes, begin password resets, sign out employees across devices and review recent access changes. Codes expire after 24 hours. The employee enters the code at sign-in to set a passphrase. Issuing a new code invalidates the previous one. Resetting a passphrase revokes every session immediately.

Administrators manage employee accounts. The owner of each space grants access to that space. Review how many spaces an employee owns before offboarding. Disabling an owner freezes those spaces and removes their grants.

## Work from the task queue

1. Choose **Tasks**. The badge counts your overdue tasks in the selected accounts. When none are late it shows your open count. Choose **Team tasks** to see other employees’ work within the spaces you can access.
2. Filter by account and **Open**, **Today · WIB**, **Overdue** or **Completed**. Today includes unfinished tasks due earlier today. Search for an order, title, assignee, chat, account, linked text or filename. Each page contains up to 30 results.
3. Open a task to see its chat and linked messages. On narrow screens use **Tasks** to return with the same filters, or **Back** to read the chat.
4. The assignee and the space owner can edit the title, assignee and deadline of an open task. Reopen a completed task before editing. If another person saves first, your unsaved text stays visible. Copy anything you want to keep before choosing **Review latest**.

![A sample overdue task with the conversation and its original messages](./docs/task-queue.png)

[Phone task list](./docs/tasks-mobile.png) · [Conflicting edits on a phone](./docs/task-conflict.png)

When an open task reaches its deadline, **Updates** shows a reminder to its current assignee. Read or dismiss it independently of other employees. A new deadline has its own reminder. Completing the task removes the reminder from Updates. Reminders appear inside the app.

## Permissions

| Role | Additional actions |
| --- | --- |
| View only | Read shared chats, files, drafts, tasks and activity in the space |
| Coordinate | Create chats, share selected work, write notes, group messages, manage assigned tasks and hand over work |
| Prepare replies | Save a proposed customer reply for review |
| Account owner | Manage access, update any task, review proposed replies and record manual outcomes |

Removing work access cancels affected pending transfers and returns open responsibilities to the owner. Revoked links and attachment requests are rejected by the server. Already copied or downloaded content cannot be recalled. The employee directory is visible to signed-in employees. Unsaved notes and pasted messages stay in the tab until shared. Only the reply composer autosaves across devices.

## Standalone import preview

[Download the earlier v0.8.0 import exercise](./docs/Sela-v0.8.0-preview.html) with GitHub’s **Download raw file** button. Only the server has the shared task queue.

Run `python3 -m team.preview Sela-preview.html` from the repository root and open the generated page. It uses the same import component, a sample chat and a local result screen. It does not save work or call a server. Use the team service below to check permissions, persistence and handover.

## Run a local review

Before upgrading, make a backup with the version that is currently running. If upgrading from v0.7.0, stop the service and back up the SQLite database before starting this version. Initialization upgrades the chats table to allow group chats without phone numbers. Keep a copy of the old database for rollback.

Use Python 3.12 with SQLite and OpenSSL scrypt support. From the repository root on `review/v0.9.5` run the following commands.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r team/requirements.txt
python -m team.store add alya --name "Alya Ramadhan"
python -m team.store add rani --name "Rani Wijaya"
python -m team.store grant-admin alya
SELA_ORIGIN=http://127.0.0.1:8109 python -m uvicorn team.server:create_app --factory --host 127.0.0.1 --port 8109
```

Choose individual passphrases of 12–256 characters when prompted. Open [the team inbox](http://127.0.0.1:8109/) in two different browser profiles. Tabs in one profile share a session. Sign in as Alya in one and Rani in the other. Active tabs refresh every five seconds and when they regain focus.

### Administration

The default database is `~/.local/share/sela/workspace.sqlite3`. Set `SELA_DB` to a private absolute path outside the repository before using any of the commands to select a different database. Use one database per company. The server machine and its administrators have access to stored content.

```sh
python -m team.store reset rani
python -m team.store disable rani
```

Resetting a passphrase ends the employee's sessions. Disabling an employee also removes their grants, returns open responsibilities in teammates' spaces to those owners, and freezes the disabled employee's own spaces. **Disable is permanent in this build.** Review open work first.

### Service health and recovery

The readiness endpoint `GET /health/ready` returns 204 when the core database tables, including collections and reminders, can be read, or 503 on a database error. This check does not measure write availability. Use the [backup, verification and restore commands](./RECOVERY.md) before upgrades. Set up encrypted storage and off-host backups separately.

## Deployment limits

Use the [private staging instructions](./STAGING.md) for the TLS proxy, service and hourly backup timer.

GitHub Pages serves static files only. A cross-device test needs a private server reachable by both devices. Set `SELA_ORIGIN` to the exact HTTPS origin without a trailing slash and use a TLS reverse proxy preserving the original Host header. Keep Uvicorn on loopback. The service uses hashed passphrases and session tokens, eight-hour HTTP-only cookies, secure cookies on HTTPS, same-origin checks and server-side membership checks.

This is a limited pilot implementation. The server reads whole chat histories and polls for updates. It needs load testing, backup and restore drills, deletion and retention controls, upload scanning, security review and real-device testing before company rollout. Protect the database and backups with encrypted storage. The static demo's scheduling, cross-chat collections and simulated account connections are separate from this service.

### Live integration gate

Only personal numbers are available. Validate an authorized provider's account eligibility, supported group history, consent and per-number access before adding any automatic connection. Test message and media synchronization, duplicate prevention, reconnection and delivery failures with consenting employees. This branch has no automatic import, synchronization, sending or delivery receipts.

## Testing

```sh
node --test team/test_import.js
python -m unittest team.test_server team.test_deploy -v
python -m pip install playwright
python -m playwright install chromium
python -m team.test_browser --zoom --artifacts /tmp/sela-team-review
```

The tests create disposable employees and a temporary database. Browser checks use separate desktop and touch sessions, exercise handover, access revocation, task search, editing conflicts, offline reply recovery, evidence search and reopening, and inspect the WhatsApp link without opening it. The zoom pass uses Chromium profiles at 80%, 90%, 100%, 110%, 125%, 150%, 175% and 200%.

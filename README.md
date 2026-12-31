# Sela Ruang Admin · v0.9.5 pilot deployment candidate

[Production plan and feature inventory](./PRODUCT_PLAN.md) · [Roadmap PDF from v0.9.0](./team/docs/Sela-v0.9.0-production-plan.pdf) · [Pilot runbook](./team/PILOT.md) · [Run the shared app](./team/README.md) · [Backup and recovery](./team/RECOVERY.md)

The authenticated service in `team/` is the basis for the company app. This candidate packages the pilot app with verified files, pinned dependencies and a reversible release switch. Start with two employee sessions and sample orders. Live personal WhatsApp synchronization and direct sending remain unavailable. Employees select what to share and the number owner sends replies manually.

[See a sample task](./team/docs/task-queue.png) · [Review the selective import](./team/IMPORT.md) · [Open the team walkthrough](./team/WALKTHROUGH.md)

The static demo below runs separately and uses simulated data. Its features have individual acceptance checks in the production plan.

## v0.6.4 browser demo

Sela brings work from several WhatsApp-style accounts into one inbox. Team members can group related messages and files, assign follow-ups and return to the original conversations.

**Use sample data only.** Account connections, messages and team members are simulated. This build cannot link a personal WhatsApp number, import an employee’s chat history or share work between computers. Data lives in the current browser profile. Switching the acting team member demonstrates permissions without authenticating anyone.

## Try the static demo

Download [sela-standalone.html](./sela-standalone.html) with GitHub’s **Download raw file** button and open it in a desktop browser. For a stable local origin, run `python3 -m http.server 8000 --bind 127.0.0.1` in the repository and visit [the workspace](http://127.0.0.1:8000/). The standalone file and the hosted site have separate browser storage.

### Grouped Chat

Group messages by any topic your team chooses.

1. Within a chat, choose **Select messages**, select the related messages and choose **Group messages**.
2. To collect messages across chats or accounts, choose **Save to list**. Name the list or select an existing one. Saving messages does not forward them.
3. Open your list in **Lists** to browse by day (WIB), filter images and files, or search by filename. Each item shows its original chat and account.
4. Choose **+ Task** to assign a follow-up with a deadline. In **Tasks**, search by task name or linked filename.
5. Choose **Go to message** to return to the original conversation.

### Collect matching messages automatically

Choose **Configure list** and enter `dispatch, resi` as alternative matches. Optionally narrow the results to images or documents. Choose **Add source chats** and select the chats to follow. Matches include current and future messages in those chats.

- The filter checks text and filenames. It cannot read text printed inside a photo.
- With empty filters, source chats contribute their complete visible history and linked tasks. With filters, tasks appear when linked to a matching message. Manually saved messages appear regardless of the automatic filters.
- Messages are grouped by their sent day and tasks by their due day. The same message appears only once. Unsaving a message leaves it visible if an automatic rule still matches.
- These lists organize work inside Sela. They never create WhatsApp groups or forward messages. This local demo has no private list permissions.

### Link a task to evidence

Give the task a primary conversation for ownership and use **Browse messages from** to add evidence from other chats. To start from a Saved list, choose **Task with all saved messages** or **Use filtered saved messages**. When the evidence spans chats, pick the primary chat and confirm who will work on the task. A task keeps its link to the message group separately from its message selections. Open a linked source and use **Back to task** to return to the same task and queue.

### Hand over a conversation

Use **Unassigned → Take chat** to claim a conversation. Add a follow-up, then request a handover from **Work**. Switch the acting team member to the recipient, open **Handovers to me** and accept. The previous owner’s open tasks move with the chat. Completed tasks and work assigned to other people keep their owners. Sender access is configured separately in Settings.

**Needs reply** follows the direction of the last available message and the case status. Opening a chat or adding a team note leaves it in the queue. An outgoing reply moves it to **Waiting for customer**. **Resolve** closes the conversation. Simulated incoming messages reopen it. Follow-ups stay open until completed separately.

### Review a transfer with pending replies

Schedule a test reply in Nadia’s chat as Alya. Request a handover to Rani. Switch to Rani and open **Handover → Incoming → Review handover**. Choose **Pause for review** or **Keep original sender and time** for each scheduled reply. The original owner stays responsible until acceptance. Queued replies can still run while the transfer is pending.

New handovers require sending access to the original number. Assign an internal task when a teammate only needs to check information. **For me** filters notifications by responsibility and stays selected during your session. Open an alert to mark it read or use **Mark shown as read** for the current view.

Each demo operator has separate composer drafts and personal message visibility within this browser. Switching demo roles and exporting the workspace can expose local data. These controls are for testing the workflow only. Keep using sample data.

## Version plan

| Version | Scope |
| --- | --- |
| v0.9.5 | [Verified deployment bundle and rollback](./team/STAGING.md) for the private staff pilot. |
| v0.9.4 | [Pilot rehearsal and rollout checklist](./team/PILOT.md), with audience-change protection in the composer. |
| v0.9.3 | [Evidence library](./team/README.md#find-and-save-evidence), personal collections, matching rules and due-task reminders. |
| v0.9.2 | Personal inbox preferences, private reply drafts, updates and handover queues. |
| v0.9.1 | [Private staging](./team/STAGING.md), employee administration, audit and recovery rehearsal. |
| v0.9.0 | Work through shared tasks by deadline, handle conflicts and rehearse recovery. See the [production plan](./PRODUCT_PLAN.md). |
| v0.8.0 | Preview selected messages from personal WhatsApp text exports, add work files and link tasks. |
| v0.7.0 | Review shared chats, linked tasks, handovers and manual reply preparation on the private team server. |
| v0.6.4 | Confirm senders, preview task sources safely and choose who owns work from multiple chats. |
| v0.6.3 | Add a charcoal and green Deep dark theme under Settings → Appearance. |
| v0.6.2 | Review cross-account task evidence, task-to-chat navigation and handover queues. |
| v0.6.1 | Review account-safe handovers, queued replies and linked tasks in the local demo. |
| v0.6.0 | Review responsive panels and recovery of interrupted editor drafts. |
| v0.5.3 | Review the new chat, contact and group forms beside the conversation. |
| v0.5.2 | Review the inbox categories, archive, notifications and chat spacing. |
| v0.5.1 | Review the updated interface using separate demo data. |
| v0.5.0 | Review the local inbox, lists, task and handover experience on a separate branch. |
| Live integration proposal | Pilot a supported WhatsApp connection with consented test numbers. Verify which account types, group workflows and history are available, then test message delivery, retries and disconnects. |
| v1.0 decision | Require successful daily use by a pilot team, confirmed privacy boundaries and tested backup and recovery before company rollout. |

Verify personal-number and group support with the provider before committing to an integration. A WhatsApp Business API connection does not grant access to employees’ personal inboxes. The pilot must allow a colleague to work on shared evidence without exposing unrelated personal messages or requiring another employee’s password, phone or PC. AI and CSV improvements can follow the core workflow.

GitHub Pages serves the earlier static demonstrations. The v0.9.5 service runs on a private server. Follow the [team checks](./team/README.md#testing) to test the shared app.

## Static demo checks

With Python Playwright and Chromium installed, run the following commands from the repository root.

```sh
python3 build-standalone.py
python3 tests/test_workspace.py
```

The browser tests cover both the source page and the generated standalone file. See the [changelog](CHANGELOG.md) for details.

Run `python3 tests/test_sales_journey.py --mobile` after bundling to exercise the sales workflow at eight Chromium zoom levels and at 375 CSS pixels.

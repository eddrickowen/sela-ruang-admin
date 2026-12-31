# Sela | From prototype to daily work

**Product direction.** Build one authenticated web app from `team/`. Use the v0.6.4 prototype as a reference for interaction design and the feature checklist. Keep existing Pages links as demonstrations. Do not copy demo identities, permissions, local storage or simulated delivery records into a company workspace.

The first success is straightforward. A sales admin picks up an unfinished order from a colleague, checks the original photo, finds the next deadline and finishes the work without the colleague's phone, PC, password or explanation.

## 1. What the first release must prove

**Working assumption.** One company, 5–15 employees in sales, warehouse and administration, with separate employee logins and personal WhatsApp numbers. Start with sample orders. The estimates below assume one experienced full-time engineer, part-time product and operations support, and a company administrator who can arrange private hosting. The pilot date depends on these resources and the release checks below.

| Step | Employee action | Evidence of success |
| --- | --- | --- |
| Receive | Alya selects two work messages from a personal chat, checks the audience and adds a shipping label. | The server receives the chosen entries and file. Excluded messages stay local. |
| Organize | Alya creates a named message group and a task with a deadline. | The task links to the original evidence. A colleague finds it by filename or order number. |
| Transfer | Rani checks the request and accepts the handover. | The chat and Alya’s open tasks in it change owner once. The personal number remains with Alya. |
| Finish | Rani verifies pickup, completes the task and prepares a reply. | The queue updates for both users. Alya sends in WhatsApp and records the outcome manually. |
| Revoke | Alya removes access. An administrator disables a departing employee. | Search, task lists, direct links and attachment requests enforce current access. Already downloaded copies require a company device policy. |

**The business decision.** If working without the original phone owner also means sending messages from that person's number, the manual workflow is insufficient. Require a supported connection before treating that scenario as solved. If the owner is unavailable, internal coordination can continue on work that has already been shared.

## 2. Delivery order and ownership

| Target | Work and accountable lead | Exit condition |
| --- | --- | --- |
| v0.9.0 · review now | Engineering. Task queue, evidence search, deadlines, task edits and recovery tooling on top of the v0.8.0 server. | Review with fictional orders. No live customer data. |
| v0.9.1 · weeks 1–2 | Engineering and IT. Private staging, employee onboarding, access reviews, audit records, recovery and file controls. | Two actual devices pass the full workflow, including revocation and rollback. |
| v0.9.2 · weeks 3–4 | Engineering and sales lead. Daily inbox, per-user activity, reliable drafts, reply safety and handover queues. | Two employees complete a shift with conflicting edits, a lost connection and a returning user. |
| v0.9.3 · weeks 5–6 | Engineering and design. Cross-chat collections, media, search, group rules, responsive navigation and task reminders. | Users retrieve the right evidence quickly without gaining access to another account. |
| v0.9.4 · weeks 7–8 | Product owner and IT. Limited pilot after the privacy, security and recovery checks. Measure real work and fix failures. | Five consecutive working days meet the agreed pilot criteria. |
| v1.0 · decision after pilot | Product owner, engineering and company administrator. Decide whether to expand, repeat the pilot or keep the old process. | Release only the capabilities that passed. Publish support, rollback and incident ownership. |
| Following releases | Operations lead. Contact pipeline, reports, case workflows, rules, then CSV and agent features. | Each workflow passes its own permissions and acceptance tests before it appears to staff. |

**Parallel work from week 1.** Validate WhatsApp eligibility and group history with an authorized provider. This has no dependable completion date yet. If live sync is mandatory, it becomes a launch dependency regardless of the calendar above.

## 3. What exists and what must be built

The middle column describes the authenticated review build. Prototype-only features have no production status. Every row needs a server permission check, persistence across restart, useful empty and error states, an audit decision and an automated browser test where applicable.

| Area | Working in review | Next acceptance test |
| --- | --- | --- |
| Identity and access | Individual sessions, CLI account management, per-space roles, revocation and employee disablement | Admin can invite, reset, suspend and review sessions without shell access. Supervisor access is explicit. A departing owner can preserve approved company work without transferring a personal number. |
| Accounts and privacy | Labeled spaces with membership and selected history | Clearly distinguish a space from a connected line. Show the audience before sharing. Prevent a membership change from silently broadening the audience. |
| Inbox | Account scope, chat search, My work and incoming handovers | Independent unread positions, favorites, pin, archive with unread indicator, labels, bulk selection, status and owner queues survive sign-out. |
| Communication | Shared work entries, staff notes, prepared replies and manual outcomes | Staff replies, mentions, quotes, reactions, stars, quick replies and drafts survive a device change. A note can never become a customer message by switching modes. |
| Message tools | Links, selected files and source navigation | Edit, delete, hide, forward, expiry, contact cards, location, polls, stickers, voice and video each need a permission and retention decision. Separate Sela actions from external WhatsApp actions. |
| Grouped Chat | Named, same-chat selections with linked tasks | Rename, add or remove evidence, search, combine permitted chats across spaces and browse by day, image or file. Losing access removes the source from results and counts. |
| Saved lists | Prototype only | Separate lists of chats from groups of evidence. Preview automatic matching by sender, text, date and file type. Make bulk changes reversible. |
| Contacts and groups | Named contacts and WhatsApp group records | Edit contact details, deduplicate phone numbers, tag and link orders. Group records must never imply real group membership changes. |
| Media | Captioned JPEG, PNG, WebP and PDF attachments | Gallery, thumbnails, download authorization, quotas, scanning, revoked access, missing files and deletion tests. |

## 4. Finish the operating workflows

| Area | Working in review | Next acceptance test |
| --- | --- | --- |
| Tasks and reminders | Create, edit, assign, reopen, finish and filter by account, assignee scope, date or evidence | Add recurring and personal tasks, multiple chat sources, reminders and explicit cancellation. Complete a task from its source and return to the same filtered list. |
| Handover | Request, accept, decline, cancel and transfer open work atomically | Separate sent, incoming and completed queues. Show pending drafts, deadlines and blocked work. Only the named recipient can accept. |
| Notifications | Incoming count, task counts and account activity | Individual unread and dismissal states for assignments, mentions, failed replies and handovers. Deep links must recheck access. Test suppression of duplicates and private lock-screen previews. |
| Search and navigation | Contact, sender, evidence, task and handover search, chat and task links | Add paged results, saved filters, command palette, keyboard shortcuts and return-to-source behavior. Ensure no unauthorized snippets, counts or thumbnails. |
| Scheduling and sending | Owner review, copy and manual outcome | Start with a reminder to send. Automated sending requires provider support, explicit sender identity, retry rules, cancellation, handover review and verified receipts. |
| Kanban and CRM | Demo contact and conversation boards | Stage changes update the shared record once. Provide keyboard and mobile stage controls, history and conflict handling. |
| Operations | Demo cases, returns, incidents, quality reviews and routines | Authorized staff can link orders and conversations, approve exceptions, assign owners, close cases and audit changes. |
| Reports and rules | Demo analytics and automation | Define metrics and their source events. Reconcile against an approved dataset. Preview rules, log actions and prevent loops or duplicate effects. |
| Appearance and accessibility | Deep dark team workspace and adaptive panes | Carry over light, dark, system and accent settings, English and Indonesian, keyboard navigation, readable contrast and consistent responsive controls. |
| CSV and agent | Demo import, AI, SOP, OCR, voice and MCP tools | After core adoption, validate CSV with preview and rollback. Use consented, access-scoped sources and require approval before an agent changes data or sends anything. |


## 5. Architecture and operating decisions

**Keep one deployable application.** Use the existing FastAPI service, its responsive browser UI and the shared theme. Split large modules by feature as they change. Keep identity, roles, task updates, links and visibility checks on the server. Avoid a second write path from demo JavaScript. The static app can stay online for design reviews with sample data.

| Decision | Initial implementation | Required before expansion |
| --- | --- | --- |
| Hosting | Private staging hostname, TLS proxy, one application service and persistent private storage. Keep production separate. | Deployment automation, audited secrets, rollback, monitoring, data location and incident contacts agreed with IT. |
| Identity | One company per database, individual logins. Separate company administrator, space owner, coordinator, draft preparer and viewer responsibilities. | Company identity provider or MFA, session inventory, sign-out everywhere, invitation expiry, access history and tested offboarding. |
| Data | SQLite on a single persistent host for the small evaluation. Add versioned migrations and verify backups before every upgrade. | Benchmark with representative history. Move to managed PostgreSQL before multiple application hosts or sustained write contention. Rehearse row counts, file checks and link preservation. |
| Files | Server checks access on each read. Restrict type and size. | Quarantine, malware scanning and approved retention before customer uploads. Use private object storage as volume grows. Deny access after revocation. |
| Freshness | Five-second checks in active tabs today. | Page long histories. Use an incremental change feed with reconnect and missed-event recovery. Require idempotent create requests and version checks on updates. |
| Privacy | Explicit selection and visible audience. All space members can see existing shared history. | Introduce company-owned work records, purpose-limited sharing and review of historical access. Log grants and downloads without logging message content. Test deletion across files, indexes and backup expiry. |
| Reliability | Snapshot, verify and restore commands, plus a readiness check. | Schedule encrypted off-host copies. Alert on failures, disk pressure, stale synchronization and application errors. Prove recovery on another machine. |

**Deployment boundary.** GitHub hosts the review branch and static demonstrations. A normal server is required for shared work. Never put customer data, upload directories, API tokens or a live database on GitHub Pages. Build deployment artifacts from an explicit list of runtime files.

## 6. Personal WhatsApp decision

Personal numbers are the known constraint. The current import reads text in the browser and sends selected entries only. A personal account label identifies a workspace. It gives Sela no access to WhatsApp. Manual owner confirmation cannot prove delivery.

| Path | What the customer experiences | Release rule |
| --- | --- | --- |
| Employee selects work | A colleague can organize shared information, own tasks, leave notes and prepare a reply. The number owner still sends it. | Proceed with the shared-work pilot only when this boundary is acceptable. |
| Live personal number | Incoming messages, media, group history, direct replies and delivery events would come from an authorized connector. | No connection is verified. Require written eligibility and a device test for the exact account type. Do not treat a Business Platform example as evidence. |
| Internal Sela messaging | A staff conversation stays within the company and uses Sela identities. | Separate permission and retention rules. Provide explicit internal labels, delivery state and private notifications. Never imply the customer received it. |

### Evidence required from a provider

- Demonstrate onboarding and revocation for two consenting employees without sharing their device login. Confirm account type, history window, media and group permissions separately.
- Show how the employee limits private content **before** it becomes available to the company. Stop the integration if it exposes unrelated personal conversations.
- Test disconnect, missed messages, duplicate events, out-of-order delivery, retry and wrong-number prevention. Verify signed callbacks and an explicit sender on every outbound request.
- Confirm supported retention, geography, cost, data processing terms and account recovery. Record unsupported controls as unavailable in the UI. No unofficial WhatsApp Web session automation.
- If the provider fails these checks, keep the personal workflow manual. Consider a company-managed channel only after an explicit company decision to change the personal-only requirement.

## 7. Launch checks and first pilot

**Proposed thresholds for planning.** These are acceptance targets to agree with the pilot team. No live deployment, customer-data clearance or performance result is implied.

| Check | Evidence needed before expansion |
| --- | --- |
| Real use | Five or more staff on at least two shifts complete 30 representative follow-ups over five working days. Record missing context, workarounds, repeated requests and time to find evidence. |
| Independence | At least 9 of 10 sampled handovers finish without asking the previous employee to resend information or lend a phone. Measure owner-only sending separately. |
| Safety | Zero unauthorized record or file exposures, wrong-number sends, silent edit overwrites or lost confirmed tasks. Any incident pauses expansion. |
| Speed | At the agreed pilot load, 95% of inbox and task requests finish within one second. New work appears within ten seconds in an active session. Benchmark with representative history. |
| Usability | Complete the order scenario on a phone, laptop and wide desktop, at 80–200% zoom and with the keyboard. Test Indonesian names, large counts, long text and inaccessible links. |
| Recovery | Restore an encrypted off-host copy in isolation. Proposed limits are one hour of lost work and a four-hour recovery window. Reapply revocations and deletion requests before restart. |
| Support | Assign on-call ownership, establish a private support channel and record how to disable access, stop imports, reconcile tasks and roll back. |

### First ten working days

1. **Days 1–2.** The product lead selects two real workflows, names pilot users and confirms whether manual sending is sufficient. IT selects a private host, retention policy and identity approach. Engineering opens the provider check in parallel.
2. **Days 3–7.** Engineering makes a reproducible staging deployment with sample data, a repeatable test run, scoped access and monitored backups. Design observes two staff attempting the scenario without coaching.
3. **Days 8–10.** IT rehearses invitation, role change, device loss, offboarding and restoration. Engineering fixes blockers. Product lead records which capabilities passed and which remain unavailable.

**Fallback.** Keep the current process available during the pilot. On a release failure, stop writes, preserve the current database, reconcile work and return to the last verified service and database pair. Never restore a backup over an active database.

**Release owner.** The company product owner makes the release decision with the engineering and privacy leads. Keep deferred capabilities out of the staff interface until each has passed its own acceptance tests.


## 8. Expanding to a large company

**Roll out one department at a time.** Begin with the people who handle the same orders on successive shifts. Record the baseline number of manual lookups, missing photos, late follow-ups and requests to borrow a colleague’s phone. Compare those measures with the pilot before funding a wider release.

| Sequence | Owner and deliverable | Check before expanding |
| --- | --- | --- |
| 1. Department | Sales lead and IT choose a second team and map which conversations, files and handovers may cross teams. | A new employee sees only assigned spaces. A manager can resolve a stalled handover. Offboarding preserves approved company records. |
| 2. Company | Engineering and IT benchmark concurrent sign-ins, searches, media, task edits and reconnects using realistic history. | Test the expected peak and twice that load in staging. Verify permissions under load, storage headroom, restoration and rollback. Record the supported capacity. |
| 3. Operations | Sales and warehouse leads specify the customer record, stages, order reference and exception process. | Introduce contacts and boards first, then cases, returns and approvals. Confirm every transition against a real example with the responsible employee. |
| 4. Reporting | Operations defines which events count toward response time, completion, reassignment and overdue work. | Reconcile individual records with totals. Test read permissions on reports and exports. Enable automation only with preview, a log and a way to stop it. |
| 5. Extensions | An administrator tests bulk CSV updates. A privacy lead approves the data sources and vendors for each agent feature. | Require a dry run, review and rollback for imports. Keep agent suggestions read-only until action permissions, human confirmation and monitoring pass. |

### A practical migration rule

Start with open orders that staff explicitly select. For each order, record a responsible person, the next action, deadline, source and sharing audience. Check totals with the shift lead. Agree on the day Sela becomes the source of truth for follow-ups so employees can stop maintaining duplicate task lists.

**Costs to estimate before the pilot.** IT owns hosting, storage, backup, monitoring and support costs. Product owns training time, any provider fees and the cost of manual owner replies. Measure daily file volume and staff time during the pilot. Use those numbers to price the next department. Re-estimate each later release when its workflow and staffing are agreed.

# Sela v0.9.4 pilot runbook

The pilot measures whether one shift can finish the next action on an order using Sela’s shared chat, original evidence and task history. The WhatsApp number owner sends any customer reply manually. Start with fictional orders in private staging, then use approved work records after the company’s launch checks pass.

## Prepare the pilot

| Owner | Before inviting staff |
| --- | --- |
| Pilot lead | Choose two workflows that cross shifts, such as a pickup confirmation and a missing invoice. Identify 5–15 staff across sales, warehouse and administration. Assign a lead for each shift and confirm that manual owner sending works for these orders. |
| IT | Prepare the private host and TLS. Verify employee access, controlled file uploads, off-host backup and recovery. Agree on retention and who can see existing history in each account space. |
| Shift leads | Establish the baseline for evidence lookups, late follow-ups and requests for a colleague to resend information. Practice with sample orders on two actual devices. Keep the current process available during the pilot. |
| Support owner | Tell participants where to report a blocked order or incident. Record who can revoke access, pause work and decide when to reopen the workspace. |

Follow the [private staging setup](STAGING.md) and [recovery runbook](RECOVERY.md).

## Run the sample rehearsal

From the repository root, use the team Python environment. Choose an existing private scratch directory outside the checkout and a new report path within it.

```sh
SELA_PILOT_DIR="$HOME/sela-pilot"
mkdir -p -m 700 "$SELA_PILOT_DIR"
SELA_UPLOADS=on python -m team.pilot_rehearsal \
  --staff 15 --rounds 4 --scratch "$SELA_PILOT_DIR" \
  --report "$SELA_PILOT_DIR/rehearsal-$(date -u +%Y%m%dT%H%M%SZ).json"
```

The command starts a loopback server with a disposable SQLite database. It exercises selected import, original evidence, cross-employee task handover, reply review, an audience change, revocation and recovery to a separate database. The report times parallel requests for the inbox, task queue, evidence search and shared notes using 200 sample chats and 6,000 messages.

Timing reflects the machine running the rehearsal. Repeat on hardware representative of staging. Use real devices on the pilot network to measure end-to-end response and update visibility. The command does not sign in to WhatsApp or send any customer messages.

## Run the five-day pilot

1. **Day 1.** Start with the two agreed workflows. Share only approved work messages and files. Check the number owner, the employee handling the order, and the deadline for each assignment.
2. **Days 2–4.** Hand over open work between shifts. Review overdue tasks and unresolved replies daily. For a sampled handover, watch whether the receiving employee finds the original evidence without coaching. Ask what information was missing.
3. **Day 5.** Reconcile task outcomes against the existing process. Review missed deadlines, manual workarounds, unmatched replies and support issues. Record the evidence for each exit criterion.

Use a company-held copy of the table below. Record an internal order alias and timing rather than copying message text, phone numbers or attachments into the pilot notes.

| Day and shift | Order alias | Follow-up completed | Evidence lookup seconds | Needed prior employee or device | Owner sent reply manually | Issue and owner |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |

## Decide whether to expand

| Check | Pilot evidence | Recorded result |
| --- | --- | --- |
| Habitual use | At least five staff across two shifts complete 30 representative follow-ups over five working days. | Pending staff pilot |
| Independent handover | At least 9 of 10 sampled handovers finish without asking for missing information or borrowing a phone. Count manual sending separately. | Pending staff pilot |
| Safety | Zero unauthorized exposures, wrong-number sends, silent overwrites or lost confirmed tasks. | Pending staff pilot |
| Speed | With representative workload, inbox and task p95 at or below one second and new work visible in an active session within ten seconds. | Pending staging and device measurements |
| Usability | Complete an order on phones and laptops. Exercise keyboard navigation, zoom and inaccessible links. | Pending staff devices |
| Recovery | Restore an encrypted off-host copy. Measure the data gap and recovery time against the agreed objectives. The roadmap proposes one hour and four hours. Reapply access changes before reopening. | Pending staging recovery drill |
| Support | Shift leads know who owns blocked work, security issues and rollback. | Pending named owners |

The product owner, IT and shift leads record the decision and date after checking the evidence. They can expand, repeat the pilot with fixes, or return to the existing process.

For suspected exposure, a wrong-number send or confirmed lost work, pause the pilot and use the existing workflow. For a recovery or rollback, stop writes first, preserve the database and logs, and reconcile changes before reopening. Follow the [cutover steps](RECOVERY.md#recovery-drill-and-cutover).

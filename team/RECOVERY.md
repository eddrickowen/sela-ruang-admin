# Sela backup and recovery

Use the server shell under the workspace service account. Run commands from the repository root with the team environment activated. The examples assume a POSIX filesystem and one company per database.

## Before putting any customer records on a server

- Set `SELA_DB` to the correct absolute path. Use a private directory outside every checkout and web root. Give the service user exclusive file access.
- Use encrypted disks and an encrypted, separately administered destination for backups. These commands create a plain SQLite snapshot containing work messages, contact details, attachments and password verifiers. Never commit, email or serve a copy.
- Keep the matching application revision and schema information. Test the entire process on sample data, including application login and retrieval of a linked attachment. The snapshot also contains employees’ private reply drafts. The [staging timer](STAGING.md) schedules local snapshots. Encrypted storage and off-host transfer use the company backup service.

## Take and check a snapshot

```sh
set -eu
: "${SELA_DB:?Set SELA_DB to the company database}"
: "${SELA_BACKUPS:?Set SELA_BACKUPS to a private backup directory}"
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
file="$SELA_BACKUPS/sela-$stamp.sqlite3"
python -m team.recovery backup --to "$file"
python -m team.recovery verify "$file"
```

The online SQLite backup includes committed data in the write-ahead log. The tool checks schema shape, SQLite integrity, foreign keys, message links, inbox read positions, update links and attachment envelopes. It clears sessions and failed-login entries and invalidates invite and reset codes in the **copy**. It preserves pending reset requirements, so an employee waiting to reset their passphrase still needs a new code. A verified snapshot appears at a new path. Existing files and database sidecars block publication. Run the command with a unique path each time.

Ship the verified file to encrypted off-host storage using the company backup service. Check completion and alert on failure. Proposed pilot targets are at most one hour of lost work and a four-hour recovery window. Agree on these and on retention with the business owner, then measure them in a drill. Set an expiry policy for every backup location.

## Recovery drill and cutover

1. Identify the incident time. For an actual cutover, stop writes, preserve the existing database and sidecars separately, and record the application revision. Do not overwrite the affected database.
2. Retrieve a trusted snapshot and use the matching release. For example, use v0.9.2 to verify and restore a v0.9.2 snapshot before upgrading the restored database to v0.9.3. Check that you have space for a separate copy. Restore to a new private path. An isolated drill can run alongside the current service.

```sh
: "${SELA_SNAPSHOT:?Set SELA_SNAPSHOT to the verified backup}"
: "${SELA_RESTORED:?Set SELA_RESTORED to a new private path}"
python -m team.recovery verify "$SELA_SNAPSHOT"
python -m team.recovery restore "$SELA_SNAPSHOT" --to "$SELA_RESTORED"
python -m team.recovery verify "$SELA_RESTORED"
```

3. **Keep access private during reconciliation.** Backup contents reflect the snapshot date. Reapply subsequent employee disables, administrator changes, password resets, access revocations and deletions from an independent change record. Earlier passphrases and grants can be valid again if these changes are missed. Reissue required invite and reset codes after the administrator checks membership. If the record is incomplete, restrict access until the company administrator has reviewed the restored membership. Treat the company access record as sensitive and keep it separately from this database. Test that a revoked employee stays out of the restored host.
4. Test a separate instance. Pick an unused loopback port. Keep this instance inaccessible to the public and use authorized test accounts.

```sh
SELA_DB="$SELA_RESTORED" SELA_ORIGIN=http://127.0.0.1:8109 \
  python -m uvicorn team.server:create_app --factory --host 127.0.0.1 --port 8109
```

5. Check `GET /health/ready` for HTTP 204. Check the latest expected record, an original attachment, task references, pending handover and denied employee access. Reconcile activity since the snapshot before anyone sends a reply. Record the data gap and elapsed recovery time.
6. For real recovery, switch the private service's database path only after the owner signs off. Restart it with the approved HTTPS origin and check readiness and sign-in. If verification fails, keep writes paused and return to the last verified database and application pair. Preserve anything written after cutover for reconciliation.
7. For a drill, leave the live configuration untouched. Record results, protect logs from customer data and dispose of test copies under the retention policy.

# Private pilot staging

Use the [pilot runbook](PILOT.md) with a private Linux host reachable through the company VPN or private network. The deployment bundle packages committed app files and a locked Python environment configuration. Sela uses one application service and one SQLite database per company.

## Prepare a verified release

### Build the bundle

Use the matching Git checkout and Python 3.12. The builder reads files from the chosen Git commit and prints the archive checksum.

```sh
revision=$(git rev-parse HEAD)
python3.12 -B team/deploy/release.py build \
  --commit "$revision" --version v0.9.5 --out "$HOME/sela-v0.9.5.tar.gz"
```

Keep the revision and SHA-256 value from a trusted copy of the release. On the host, use the release tool from that same trusted checkout to unpack. Run these steps as an operator with deployment access.

```sh
release="/opt/sela-staging/releases/$revision"
sudo install -d -m 0755 /opt/sela-staging/releases
sudo python3.12 -B team/deploy/release.py unpack "$bundle" \
  --revision "$revision" --sha256 "$checksum" --to "$release"
sudo python3.12 -m venv "$release/.venv"
sudo "$release/.venv/bin/python" -m pip install \
  --only-binary=:all: --require-hashes -r "$release/team/deploy/requirements.lock"
sudo "$release/.venv/bin/python" -m pip check
sudo -u sela test -x "$release/.venv/bin/python"
```

Set `bundle` to the transferred archive, `revision` to the full Git commit and `checksum` to its SHA-256. The lock was tested on Linux x86-64 with Python 3.12. Keep each release directory read-only for the `sela` service account. Install dependencies in its own `.venv`. Run maintenance commands with `python -B` to keep compiled files out of the verified source tree.

### Configure the first host

1. Use a service account named `sela` and create `/var/lib/sela-staging` with mode `0700` owned by that account. Use [staging.env.example](deploy/staging.env.example) as a starting point for `/etc/sela/staging.env`. Keep the workspace database and backups in this private state directory. The bundle contains neither.
2. Set the exact HTTPS origin in the app and Caddy. Set `SELA_BIND` to the private interface address and restrict inbound HTTPS to the pilot network. Uvicorn listens on loopback port `8109`. Use a certificate the pilot devices trust. The supplied [Caddyfile](deploy/Caddyfile) uses Caddy’s local CA, which IT can distribute through device management. Keep the CA private key on the proxy.
3. During first setup, select the release and initialize the first database and administrator. Skip the account commands when deploying against an existing workspace.

```sh
sudo python3.12 -B team/deploy/release.py activate \
  --root /opt/sela-staging --revision "$revision"
cd /opt/sela-staging/current
sudo -u sela env SELA_DB=/var/lib/sela-staging/workspace.sqlite3 \
  .venv/bin/python -B -m team.store add admin --name "Pilot administrator"
sudo -u sela env SELA_DB=/var/lib/sela-staging/workspace.sqlite3 \
  .venv/bin/python -B -m team.store grant-admin admin
```

4. Install the service and timer files. The app service checks for an initialized database before starting, so a missing database path will fail at startup.

```sh
sudo install -m 0644 team/deploy/sela-staging*.service /etc/systemd/system/
sudo install -m 0644 team/deploy/sela-staging-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now sela-staging.service
```

5. Start Caddy with the supplied configuration. Verify `GET /health/ready` returns HTTP 204 from a pilot device that trusts the certificate. Verify sign-in and one permitted chat before enabling the hourly `sela-staging-backup.timer`. Use sample orders when testing uploads. Set `SELA_UPLOADS=off` for a text-only run.

## Switch an existing host and keep a rollback point

1. Prepare the new release directory and dependencies first. Record the previous application revision and configured SQLite path. Stop the backup timer, allow a running backup to finish, then stop the app for maintenance.
2. While writes are stopped, take and verify a snapshot with the **previous** release tool on the configured database. Keep the snapshot separately and record the time. For a first conversion from a flat checkout, preserve that checkout and its service units as the previous version.
3. Run `release.py activate` for the new Git revision. The command rechecks the installed application and changes only the `current` symlink. Start the service and verify readiness, sign-in, an existing task and an attachment. Restart the backup timer when these pass.
4. If the smoke check fails, stop the service again. For schema-compatible releases, switch `current` back to the previous revision and reopen the same database after checking readiness and a recent record. For an incompatible schema or damaged database, use the [recovery runbook](RECOVERY.md#recovery-drill-and-cutover). Restore to a new path, reapply post-snapshot access changes, and reconcile work before reopening.

The v0.9.5 bundle can also package the v0.9.4 application using the tested deployment tooling. This gives a clean rollback slot for a fresh installation. Build it with `--version v0.9.4 --commit <v0.9.4-commit> --tools-commit <v0.9.5-commit>`. The manifest records both commits.

## Rehearse access and recovery

- Invite staff through **Accounts → Manage employees**. Give each employee their code and login name privately. Space owners grant access to shared histories independently of administrator access.
- Test an order and access revocation on two devices. Check the inbox, task queue, copied chat link and original attachment from the affected device.
- Run the backup service manually once. Confirm it produces a verified copy, then enable the hourly timer. Connect encrypted off-host storage, backup failure monitoring and retention before customer use.
- Restore a copy in isolation and check access changes since the snapshot before reopening. Use the [pilot runbook](PILOT.md) to record device results and the company’s expansion decision.

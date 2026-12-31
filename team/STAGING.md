# Private staging

Use the v0.9.4 review branch and sample records for the pilot rehearsal. The service uses one SQLite database on one host. Deploy the [systemd units and Caddy config](deploy/) on a Linux staging machine reachable through the company VPN or private network.

## Prepare the service

1. Install Python 3.12, SQLite support, Caddy 2.10 or later and the pinned [Python dependencies](requirements.txt) in `/opt/sela-staging/.venv`. The service account `sela` needs read access to the checkout and virtual environment. Supply `team/`, `theme-tokens.css` and `assets/sela.svg` at the repository paths. Keep the checkout read-only for that account.
2. Create `/var/lib/sela-staging` with mode `0700` owned by `sela`. Install [staging.env.example](deploy/staging.env.example) as `/etc/sela/staging.env`. Set the real staging origin. Leave `SELA_UPLOADS=off` when sharing text alone. Set it to `on` when testing sample attachments. The switch prevents new uploads from both the composer and the import flow. Employees with access can still open previously shared files.
3. Set the service location in the Caddy process’s environment. Set `SELA_ORIGIN` to the same HTTPS origin and `SELA_BIND` to the host’s private interface address. On loopback it defaults to `127.0.0.1`. Point private DNS at that interface and restrict inbound HTTPS to the pilot’s network. The Uvicorn listener stays on loopback port `8109`. Caddy forwards the original Host header.
4. Use a certificate accepted by the pilot devices. The supplied Caddy config uses its local CA. Distribute the CA certificate through your IT device management process, or configure your organization’s issued TLS certificate. Verify the hostname and certificate from the client. Keep the CA’s private key on the proxy.
5. Start the app and proxy, then validate the origin from the pilot network. The readiness URL should return HTTP 204. Sign-in and administration use secure, HTTP-only cookies on HTTPS.

```sh
sudo install -m 0644 team/deploy/sela-staging*.service /etc/systemd/system/
sudo install -m 0644 team/deploy/sela-staging-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now sela-staging.service sela-staging-backup.timer
```

Run Caddy under the staging proxy’s existing service manager. For a loopback smoke test, set the app’s `SELA_ORIGIN` to the same origin and start the proxy in a staging shell.

```sh
export SELA_ORIGIN=https://127.0.0.1:8443
caddy validate --config team/deploy/Caddyfile --adapter caddyfile
caddy run --config team/deploy/Caddyfile --adapter caddyfile
```

Configure the proxy service to own a persistent Caddy data directory for the local CA. Verify the client trusts that CA before sending any passphrases.

## Rehearse access and recovery

Use the [pilot runbook](PILOT.md) to run the sample workload and record staff results.

Create the first employee and grant administrator access from the server shell, using the same database path as the service.

```sh
sudo -u sela env SELA_DB=/var/lib/sela-staging/workspace.sqlite3 \
  /opt/sela-staging/.venv/bin/python -m team.store add admin --name "Pilot administrator"
sudo -u sela env SELA_DB=/var/lib/sela-staging/workspace.sqlite3 \
  /opt/sela-staging/.venv/bin/python -m team.store grant-admin admin
```

- Use **Accounts → Manage employees** to invite two people. Give each code and login name privately. Each employee uses the code once to set their own passphrase. A workspace owner grants **View only**, **Coordinate**, or **Prepare replies** independently of administrator access.
- Test on two separate devices. Run a sample order through shared chat, Grouped Chat, a linked task and a handover. Revoke a grant and check the inbox, search, task queue, copied chat link and attachment from the affected device. Then use **Sign out all** and confirm the previous sessions are rejected.
- Check the first scheduled job manually with `systemctl start sela-staging-backup.service` and read its exit status with `systemctl status sela-staging-backup.service`. The timer writes a verified local snapshot hourly. Connect encrypted off-host storage, log monitoring and retention before customer use.
- Follow the [recovery runbook](RECOVERY.md) to restore into a separate database and test sign-in, access, files and handovers. The app and reportable review data stay private while access changes made after the backup are reconciled.

The sample service uses form-based employee sign-in. Company identity provider integration, upload scanning and contracted retention are future deployment work.

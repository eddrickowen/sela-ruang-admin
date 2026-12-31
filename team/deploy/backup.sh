#!/bin/sh
set -eu

: "${SELA_DB:?Set the active database path}"
: "${SELA_BACKUPS:?Set the private backup directory}"
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
destination="$SELA_BACKUPS/sela-$stamp.sqlite3"
"$1" -m team.recovery backup --to "$destination"
"$1" -m team.recovery verify "$destination"

"""Build, verify and select Sela pilot bundles without touching company data."""

import argparse
import gzip
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

MANIFEST = "RELEASE.json"
MAX_BUNDLE_BYTES = 8 * 1024 * 1024
RUNTIME_FILES = frozenset(
    [
        "assets/sela.svg",
        "theme-tokens.css",
        "team/__init__.py",
        "team/attachments.py",
        "team/daily_work.py",
        "team/employee_admin.py",
        "team/evidence.py",
        "team/recovery.py",
        "team/requirements.txt",
        "team/schema.sql",
        "team/server.py",
        "team/store.py",
        "team/work_queue.py",
        "team/web/app.js",
        "team/web/daily.js",
        "team/web/employees.js",
        "team/web/evidence.js",
        "team/web/import.js",
        "team/web/index.html",
        "team/web/queue.js",
        "team/web/team.css",
        "team/deploy/Caddyfile",
        "team/deploy/backup.sh",
        "team/deploy/release.py",
        "team/deploy/requirements.lock",
        "team/deploy/sela-staging-backup.service",
        "team/deploy/sela-staging-backup.timer",
        "team/deploy/sela-staging.service",
        "team/deploy/staging.env.example",
    ]
)
TOOLING_FILES = frozenset(
    name for name in RUNTIME_FILES if name.startswith("team/deploy/")
)
EXPECTED_PATHS = RUNTIME_FILES | {MANIFEST}
REVISION = re.compile(r"[0-9a-f]{40}")
VERSION = re.compile(r"v[0-9]+\.[0-9]+\.[0-9]+")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def git(*args):
    return subprocess.check_output(["git", *args])


def make_manifest(files, version, revision, tooling_revision):
    return {
        "format": 1,
        "version": version,
        "revision": revision,
        "tooling_revision": tooling_revision,
        "sha256": {path: digest(data) for path, data in sorted(files.items())},
    }


def resolve_commit(ref):
    return (
        git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}")
        .decode()
        .strip()
    )


def committed_files(revision, paths):
    committed = {}
    for entry in git("ls-tree", "-r", "-z", revision).split(b"\0"):
        if entry:
            details, name = entry.decode().split("\t", 1)
            mode, kind, oid = details.split()
            if kind == "blob" and mode in ("100644", "100755"):
                committed[name] = oid
    if missing := paths - committed.keys():
        raise ValueError(
            "The selected commit is missing runtime files: "
            + ", ".join(sorted(missing))
        )
    return {path: git("cat-file", "blob", committed[path]) for path in paths}


def build(version, ref, tooling_ref=None):
    if not VERSION.fullmatch(version):
        raise ValueError("Use a release version such as v0.9.5")
    revision = resolve_commit(ref)
    tooling_revision = resolve_commit(tooling_ref) if tooling_ref else revision
    files = committed_files(revision, RUNTIME_FILES - TOOLING_FILES)
    tooling = committed_files(
        tooling_revision, TOOLING_FILES | {"team/requirements.txt"}
    )
    if files["team/requirements.txt"] != tooling.pop("team/requirements.txt"):
        raise ValueError(
            "The application and deployment tooling declare different dependencies"
        )
    files.update(tooling)
    files[MANIFEST] = (
        json.dumps(make_manifest(files, version, revision, tooling_revision), indent=2)
        + "\n"
    ).encode()
    archive = io.BytesIO()
    with (
        gzip.GzipFile(fileobj=archive, mode="wb", mtime=0) as compressed,
        tarfile.open(
            fileobj=compressed, mode="w", format=tarfile.USTAR_FORMAT
        ) as bundle,
    ):
        for name, data in sorted(files.items()):
            entry = tarfile.TarInfo(name)
            entry.mode = 0o644
            entry.size = len(data)
            bundle.addfile(entry, io.BytesIO(data))
    return archive.getvalue()


def verify_files(files, expected_revision=None):
    if files.keys() != EXPECTED_PATHS:
        raise ValueError(
            "The bundle does not contain exactly the expected runtime files"
        )
    try:
        manifest = json.loads(files[MANIFEST])
        version, revision = manifest["version"], manifest["revision"]
        tooling_revision = manifest["tooling_revision"]
        if not (
            VERSION.fullmatch(version)
            and REVISION.fullmatch(revision)
            and REVISION.fullmatch(tooling_revision)
        ):
            raise ValueError
    except (KeyError, TypeError, ValueError, UnicodeError):
        raise ValueError("The release manifest is invalid") from None
    expected = make_manifest(
        {path: data for path, data in files.items() if path != MANIFEST},
        version,
        revision,
        tooling_revision,
    )
    if manifest != expected:
        raise ValueError("A release file does not match the manifest")
    if expected_revision and revision != expected_revision:
        raise ValueError("The release revision differs from the trusted Git commit")
    return manifest


def read_bundle(path, expected_revision=None, expected_digest=None):
    with path.open("rb") as stream:
        archive = stream.read(MAX_BUNDLE_BYTES + 1)
    if len(archive) > MAX_BUNDLE_BYTES:
        raise ValueError("The archive exceeds the release size limit")
    archive_digest = digest(archive)
    if expected_digest and archive_digest != expected_digest:
        raise ValueError("The archive checksum differs from the trusted checksum")
    with gzip.GzipFile(fileobj=io.BytesIO(archive)) as compressed:
        tar_bytes = compressed.read(MAX_BUNDLE_BYTES + 1)
    if len(tar_bytes) > MAX_BUNDLE_BYTES:
        raise ValueError("The unpacked bundle exceeds the release size limit")
    files = {}
    with tarfile.open(fileobj=io.BytesIO(tar_bytes), mode="r:") as bundle:
        for entry in bundle:
            if (
                not entry.isfile()
                or entry.name in files
                or entry.name not in EXPECTED_PATHS
            ):
                raise ValueError(
                    "The archive contains an unexpected or duplicate entry"
                )
            with bundle.extractfile(entry) as stream:
                files[entry.name] = stream.read()
    return verify_files(files, expected_revision), files, archive_digest


def unpack(files, destination):
    verify_files(files)
    # Create a clean, unused release directory. The active release is a separate link.
    destination.mkdir(mode=0o755)
    try:
        destination.chmod(0o755)
        for name, data in sorted(files.items()):
            path = destination / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            path.chmod(0o644)
            for parent in Path(name).parents:
                (destination / parent).chmod(0o755)
    except Exception:
        shutil.rmtree(destination)
        raise


def installed_files(target):
    # The per-release Python environment is installed separately from the immutable source.
    directories = {
        parent.as_posix() for name in EXPECTED_PATHS for parent in Path(name).parents
    }
    for here, subdirectories, names in os.walk(target):
        relative = Path(here).relative_to(target)
        if relative == Path(".") and ".venv" in subdirectories:
            subdirectories.remove(".venv")
        if any(
            (relative / name).as_posix() not in directories for name in subdirectories
        ) or any((relative / name).as_posix() not in EXPECTED_PATHS for name in names):
            raise ValueError("The selected release has an unexpected file or directory")
    files = {}
    for name in EXPECTED_PATHS:
        path = target / name
        if path.resolve() != target.resolve() / name or not path.is_file():
            raise ValueError(
                "The selected release has an unavailable or redirected file"
            )
        with path.open("rb") as stream:
            files[name] = stream.read(MAX_BUNDLE_BYTES + 1)
        if len(files[name]) > MAX_BUNDLE_BYTES:
            raise ValueError("The selected release has an oversized file")
    return files


def activate(root, revision):
    if not REVISION.fullmatch(revision):
        raise ValueError("Supply the complete Git revision for activation")
    target = root / "releases" / revision
    if target.is_symlink() or not target.is_dir():
        raise ValueError("The selected release directory is unavailable")
    verify_files(installed_files(target), revision)
    if (target / ".venv").is_symlink() or not (target / ".venv/bin/python").is_file():
        raise ValueError(
            "Install the locked dependencies for the selected release first"
        )

    current = root / "current"
    if current.exists() and not current.is_symlink():
        raise ValueError(
            "The current release path is a directory or file, not a release link"
        )
    previous = os.readlink(current) if current.is_symlink() else None
    relative = f"releases/{revision}"
    with TemporaryDirectory(prefix=".activate-", dir=root) as scratch:
        replacement = Path(scratch) / "current"
        replacement.symlink_to(relative, target_is_directory=True)
        replacement.replace(current)
    return {"current": relative, "previous": previous}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    assemble = commands.add_parser(
        "build", help="Write a bundle from committed Git files"
    )
    assemble.add_argument("--version", required=True)
    assemble.add_argument("--commit", default="HEAD")
    assemble.add_argument(
        "--tools-commit",
        help="Compatible deployment tooling for an earlier application commit",
    )
    assemble.add_argument("--out", type=Path, required=True)
    verify = commands.add_parser("verify", help="Read and validate a bundle")
    install = commands.add_parser(
        "unpack", help="Verify and unpack into a new directory"
    )
    for operation in (verify, install):
        operation.add_argument("archive", type=Path)
        operation.add_argument("--revision", help="Expected Git commit")
        operation.add_argument("--sha256", help="Expected archive checksum")
    install.add_argument("--to", type=Path, required=True)
    switch = commands.add_parser(
        "activate", help="Switch the release symlink during maintenance"
    )
    switch.add_argument("--root", type=Path, required=True)
    switch.add_argument("--revision", required=True)
    args = parser.parse_args()
    try:
        if args.command == "build":
            archive = build(args.version, args.commit, args.tools_commit)
            with args.out.open("xb") as stream:
                stream.write(archive)
            print(
                json.dumps(
                    {"archive": str(args.out), "sha256": digest(archive)}, indent=2
                )
            )
        elif args.command == "activate":
            print(json.dumps(activate(args.root, args.revision), indent=2))
        else:
            manifest, files, checksum = read_bundle(
                args.archive, args.revision, args.sha256
            )
            if args.command == "unpack":
                unpack(files, args.to)
            print(
                json.dumps(
                    {
                        "version": manifest["version"],
                        "revision": manifest["revision"],
                        "tooling_revision": manifest["tooling_revision"],
                        "archive_sha256": checksum,
                        "runtime_files": len(manifest["sha256"]),
                    },
                    indent=2,
                )
            )
    except (
        OSError,
        ValueError,
        tarfile.TarError,
        subprocess.CalledProcessError,
    ) as error:
        parser.exit(1, f"Release operation failed: {error}\n")


if __name__ == "__main__":
    main()

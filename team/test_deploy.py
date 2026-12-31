import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path

from team.deploy.release import (
    MANIFEST,
    RUNTIME_FILES,
    activate,
    digest,
    make_manifest,
    read_bundle,
    unpack,
)


class ReleaseFiles(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.root = Path(workspace.name)
        (self.root / "releases").mkdir()
        self.old = "a" * 40
        self.new = "b" * 40

    def files(self, revision):
        files = {name: name.encode() for name in RUNTIME_FILES}
        files[MANIFEST] = json.dumps(
            make_manifest(files, "v0.9.5", revision, self.new)
        ).encode()
        return files

    def archive(self, files):
        path = self.root / "release.tar.gz"
        with tarfile.open(path, "w:gz") as bundle:
            for name, data in files.items():
                entry = tarfile.TarInfo(name)
                entry.size = len(data)
                bundle.addfile(entry, io.BytesIO(data))
        return path

    def install(self, revision):
        destination = self.root / "releases" / revision
        unpack(self.files(revision), destination)
        virtualenv = destination / ".venv/bin"
        virtualenv.mkdir(parents=True)
        (virtualenv / "python").touch()
        return destination

    def test_bundle_matches_trusted_checksum_and_commit(self):
        files = self.files(self.new)
        path = self.archive(files)
        checksum = digest(path.read_bytes())
        self.assertEqual(read_bundle(path, self.new, checksum)[1], files)
        with self.assertRaisesRegex(ValueError, "checksum"):
            read_bundle(path, expected_digest="0" * 64)
        with self.assertRaisesRegex(ValueError, "revision"):
            read_bundle(path, expected_revision=self.old)
        files["theme-tokens.css"] += b"altered"
        with self.assertRaisesRegex(ValueError, "manifest"):
            read_bundle(self.archive(files))

    def test_bundle_rejects_extra_and_duplicate_entries(self):
        files = self.files(self.new)
        with self.assertRaisesRegex(ValueError, "unexpected"):
            read_bundle(self.archive({**files, ".env": b"sample"}))
        path = self.archive(files)
        with tarfile.open(path, "w:gz") as bundle:
            for _ in range(2):
                bundle.addfile(tarfile.TarInfo(MANIFEST), io.BytesIO(b""))
        with self.assertRaisesRegex(ValueError, "duplicate"):
            read_bundle(path)

    def test_activation_rolls_back_without_touching_the_database(self):
        self.install(self.old)
        destination = self.install(self.new)
        database = self.root / "workspace.sqlite3"
        database.write_bytes(b"untouched")
        self.assertIsNone(activate(self.root, self.old)["previous"])
        self.assertEqual(
            activate(self.root, self.new)["previous"], f"releases/{self.old}"
        )
        self.assertEqual(
            activate(self.root, self.old)["previous"], f"releases/{self.new}"
        )
        (destination / "team/server.py").write_bytes(b"unverified version")
        with self.assertRaisesRegex(ValueError, "manifest"):
            activate(self.root, self.new)
        self.assertEqual((self.root / "current").resolve().name, self.old)
        self.assertEqual(database.read_bytes(), b"untouched")
        with self.assertRaises(FileExistsError):
            unpack(self.files(self.old), self.root / "releases" / self.old)

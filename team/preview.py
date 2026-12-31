"""Build an offline, sample-only walkthrough using the real import component."""

import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def build():
    template = (ROOT / "preview.html.in").read_text()
    for key, path in {
        "tokens": ROOT.parent / "theme-tokens.css",
        "style": ROOT / "web/team.css",
        "logo": ROOT.parent / "assets/sela.svg",
        "reader": ROOT / "web/import.js",
    }.items():
        template = template.replace("<!--" + key + "-->", path.read_text())
    return template


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.write_text(build(), encoding="utf-8")

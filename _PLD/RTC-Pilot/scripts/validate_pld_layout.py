#!/usr/bin/env python3
"""Ensure PLD layout control is embedded in published HTML."""

from __future__ import annotations

import sys
from pathlib import Path

DIST = Path(__file__).resolve().parent.parent / "dist"
MARKERS = (
    "pld-layout-control",
    "pld-layout-width",
    "--pld-body-width-px",
    "--pld-font-size-px",
    "pld-layout-font-slider",
    "Copy layout settings",
    "pld-layout-copy",
)


def main() -> None:
    if not DIST.is_dir():
        raise SystemExit(f"Missing dist: {DIST}")
    html_files = sorted(DIST.glob("*.html"))
    issues: list[str] = []
    for path in html_files:
        text = path.read_text(encoding="utf-8", errors="replace")
        for marker in MARKERS:
            if marker not in text:
                issues.append(f"{path.name}: missing {marker!r}")
    if issues:
        for item in issues:
            print(item, file=sys.stderr)
        raise SystemExit(len(issues))
    print(f"OK: PLD layout control embedded in {len(html_files)} HTML file(s).")


if __name__ == "__main__":
    main()
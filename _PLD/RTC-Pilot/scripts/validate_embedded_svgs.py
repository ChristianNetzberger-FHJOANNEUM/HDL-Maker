#!/usr/bin/env python3
"""Validate data-URI embedded SVG payloads in dist/lab01.html (post-render)."""

from __future__ import annotations

import base64
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DIST = PROJECT_ROOT / "dist"


def validate_html(path: Path) -> int:
    text = path.read_text(encoding="utf-8")
    pattern = re.compile(r'src="data:image/svg\+xml;base64,([^"]+)"')
    matches = pattern.findall(text)
    if not matches:
        return 0
    for index, payload in enumerate(matches, start=1):
        try:
            raw = base64.b64decode(payload, validate=True)
        except Exception as exc:
            raise SystemExit(f"{path.name} embedded SVG #{index}: invalid base64 ({exc})") from exc
        try:
            ET.fromstring(raw)
        except ET.ParseError as exc:
            raise SystemExit(f"{path.name} embedded SVG #{index}: XML parse error\n  {exc}") from exc
        print(f"OK: {path.name} embedded SVG #{index} ({len(raw)} bytes)")
    return len(matches)


def main() -> None:
    if not DIST.is_dir():
        raise SystemExit(f"Missing dist: {DIST}")
    html_files = sorted(DIST.glob("*.html"))
    if not html_files:
        raise SystemExit("No HTML files in dist/")
    total = 0
    for html in html_files:
        total += validate_html(html)
    if total == 0:
        raise SystemExit("No embedded SVG data URIs found in dist/*.html")
    print(f"Validated {total} embedded SVG payload(s) across {len(html_files)} HTML file(s).")


if __name__ == "__main__":
    main()
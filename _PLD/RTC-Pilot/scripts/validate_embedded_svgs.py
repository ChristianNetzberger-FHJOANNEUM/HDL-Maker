#!/usr/bin/env python3
"""Validate data-URI embedded SVG payloads in dist/lab01.html (post-render)."""

from __future__ import annotations

import base64
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
HTML = PROJECT_ROOT / "dist" / "lab01.html"


def main() -> None:
    if not HTML.is_file():
        raise SystemExit(f"Missing HTML output: {HTML}")

    text = HTML.read_text(encoding="utf-8")
    pattern = re.compile(r'src="data:image/svg\+xml;base64,([^"]+)"')
    matches = pattern.findall(text)
    if not matches:
        raise SystemExit(f"No embedded SVG data URIs found in {HTML}")

    for index, payload in enumerate(matches, start=1):
        try:
            raw = base64.b64decode(payload, validate=True)
        except Exception as exc:
            raise SystemExit(f"Embedded SVG #{index}: invalid base64 ({exc})") from exc
        try:
            ET.fromstring(raw)
        except ET.ParseError as exc:
            raise SystemExit(f"Embedded SVG #{index}: XML parse error\n  {exc}") from exc
        print(f"OK: embedded SVG #{index} ({len(raw)} bytes)")

    print(f"Validated {len(matches)} embedded SVG payload(s) in {HTML.name}.")


if __name__ == "__main__":
    main()
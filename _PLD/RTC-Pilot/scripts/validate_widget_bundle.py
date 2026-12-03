#!/usr/bin/env python3
"""Ensure the widget IIFE has no unresolved Node process references."""

from __future__ import annotations

import re
import sys
from pathlib import Path

BUNDLE = Path(__file__).resolve().parent.parent / "assets" / "scientific-widgets.js"

FORBIDDEN = (
    re.compile(r"\bprocess\.env\b"),
    re.compile(r"\bprocess\s*\.\s*env\b"),
)


def main() -> None:
    if not BUNDLE.is_file():
        raise SystemExit(f"Missing bundle: {BUNDLE}")
    text = BUNDLE.read_text(encoding="utf-8", errors="replace")
    for pattern in FORBIDDEN:
        match = pattern.search(text)
        if match:
            start = max(0, match.start() - 40)
            end = min(len(text), match.end() + 40)
            snippet = text[start:end].replace("\n", " ")
            raise SystemExit(f"Bundle still contains Node reference: ...{snippet}...")
    if "customElements.define" not in text and "pld-plot-v-of-b" not in text:
        raise SystemExit("Bundle does not appear to register PLD custom elements.")
    print(f"OK: widget bundle ({BUNDLE.stat().st_size} bytes) has no process.env references.")


if __name__ == "__main__":
    main()
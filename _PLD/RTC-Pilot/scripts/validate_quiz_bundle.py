#!/usr/bin/env python3
"""Gate: quiz IIFE must exist and must not reference process.env."""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / "assets" / "quiz-widgets.js"


def main() -> int:
    if not BUNDLE.is_file():
        print(f"MISSING: {BUNDLE}")
        return 1
    text = BUNDLE.read_text(encoding="utf-8", errors="replace")
    size = BUNDLE.stat().st_size
    if "process.env" in text:
        print("FAIL: quiz bundle contains process.env references")
        return 1
    if "Save And Start Quiz" not in text:
        print("FAIL: quiz bundle missing Quiz.vue shell text (Quiz likely not linked)")
        return 1
    if re.search(r"usebasin\.com", text):
        print("WARN: quiz bundle mentions usebasin (expected only in guarded fetch shim)")
    print(f"OK: {BUNDLE} ({size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
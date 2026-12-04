#!/usr/bin/env python3
"""Validate SVG XML under diagrams/ (stdlib only). Used before Quarto render."""

from __future__ import annotations

import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DIAGRAMS = PROJECT_ROOT / "diagrams"
SVG_SUFFIX = ".svg"


def referenced_svgs_from_qmd() -> set[Path]:
    found: set[Path] = set()
    for qmd in sorted(PROJECT_ROOT.glob("*.qmd")):
        text = qmd.read_text(encoding="utf-8")
        for match in re.finditer(r"\]\(([^)\s]+\.svg)", text):
            candidate = (PROJECT_ROOT / match.group(1)).resolve()
            if candidate.is_file():
                found.add(candidate)
    return found


def all_diagram_svgs() -> list[Path]:
    if not DIAGRAMS.is_dir():
        return []
    return sorted(DIAGRAMS.glob(f"*{SVG_SUFFIX}"))


def validate_svg(path: Path) -> None:
    try:
        tree = ET.parse(path)
    except ET.ParseError as exc:
        raise SystemExit(f"SVG XML validation failed: {path}\n  {exc}") from exc
    root = tree.getroot()
    if root.tag.rsplit("}", 1)[-1] != "svg":
        raise SystemExit(f"SVG root element missing in: {path}")


def main() -> None:
    paths = sorted(set(all_diagram_svgs()) | referenced_svgs_from_qmd())
    if not paths:
        print("No SVG files to validate.")
        return
    for path in paths:
        validate_svg(path)
        print(f"OK: {path.relative_to(PROJECT_ROOT)}")
    print(f"Validated {len(paths)} SVG file(s).")


if __name__ == "__main__":
    main()
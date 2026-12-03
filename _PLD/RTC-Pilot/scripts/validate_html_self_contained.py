#!/usr/bin/env python3
"""Flag external runtime script/link hrefs in published HTML (post-render)."""

from __future__ import annotations

import re
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DIST = PROJECT_ROOT / "dist"

EXTERNAL = re.compile(
    r"""(?:src|href)\s*=\s*["'](https?:)?//[^"']+["']""",
    re.IGNORECASE,
)


def check_file(path: Path) -> list[str]:
    text = path.read_text(encoding="utf-8", errors="replace")
    issues: list[str] = []
    for match in EXTERNAL.finditer(text):
        snippet = match.group(0)
        if "w3.org" in snippet or "www.w3.org" in snippet:
            continue
        issues.append(f"{path.name}: {snippet[:120]}")
    if "src=\"assets/scientific-widgets.js\"" in text or "scientific-widgets.js" in text:
        if 'src="assets/' in text and "embed-resources" in text:
            # Quarto inlines with embed-resources; bare relative src is OK if also embedded as data URI elsewhere
            pass
    return issues


def main() -> None:
    if not DIST.is_dir():
        raise SystemExit(f"Missing dist: {DIST}")
    html_files = sorted(DIST.glob("*.html"))
    if not html_files:
        raise SystemExit("No HTML files in dist/")
    all_issues: list[str] = []
    widget_markers = (
        "pld-plot-v-of-b",
        "pld-banner-matrix",
        "customElements.define",
        "scientific-widgets",
    )

    for path in html_files:
        text = path.read_text(encoding="utf-8")
        all_issues.extend(check_file(path))
        if path.name == "widget-demo.html":
            if not any(marker in text for marker in widget_markers):
                all_issues.append(f"{path.name}: expected embedded widget bundle markers missing")
        if path.name == "lab01.html" and "<pld-banner-matrix>" in text:
            if not any(marker in text for marker in widget_markers):
                all_issues.append(f"{path.name}: widget section present but bundle not embedded")
    if all_issues:
        for item in all_issues:
            print(item, file=sys.stderr)
        raise SystemExit(f"Self-contained HTML check failed ({len(all_issues)} issue(s))")
    for path in html_files:
        size = path.stat().st_size
        print(f"OK: {path.name} ({size} bytes)")
    print(f"Checked {len(html_files)} HTML file(s).")


if __name__ == "__main__":
    main()